from __future__ import annotations

import math

import torch
from torch import nn
from torch.nn import functional as F


STATE_DIM = 8
ACTION_COUNT = 5

ACTION_LABELS = [
    "ALGORITHMIC_SHIFT",
    "SPACE_TIME_TRADEOFF",
    "LOOP_OPTIMIZATION",
    "MEMORY_REDUCTION",
    "CACHE_LOCALITY",
]

ACTION_GUIDANCE = {
    "ALGORITHMIC_SHIFT": (
        "Algorithmic shift recommended: current structure exhibits superlinear behavior. "
        "Replace brute-force nested iteration with a sorting + two-pointer sweep, or convert "
        "repeated lookups to a hash map / dictionary. For example, O(N^2) pair-sum searches "
        "drop to O(N log N) after sorting, or O(N) with a seen-set."
    ),
    "SPACE_TIME_TRADEOFF": (
        "Space-time tradeoff recommended: the implementation recomputes identical subproblems "
        "many times. Materialize intermediate results in a memo table (list or dict) indexed "
        "by the parameter tuple, or precompute prefix-sum / suffix arrays once and query in O(1)."
    ),
    "LOOP_OPTIMIZATION": (
        "Loop optimization recommended: hoist invariant expressions out of inner loops, replace "
        "recursive descent with iterative BFS/DFS using an explicit stack, unroll short fixed-bound "
        "loops, and combine multiple passes over the same collection into a single pass."
    ),
    "MEMORY_REDUCTION": (
        "Memory reduction recommended: materialized intermediate containers dominate the footprint. "
        "Stream values with generators instead of building full lists, drop unused auxiliary data "
        "structures, reuse buffers, and shrink sliding windows exactly as tight as the problem allows."
    ),
    "CACHE_LOCALITY": (
        "Cache locality recommended: memory access pattern is scattered. Iterate in row-major order "
        "for 2D layouts, use contiguous arrays instead of lists-of-objects, coalesce small random "
        "accesses into prefetching batches, and reuse hot data before it leaves L1 cache."
    ),
}

STATE_STAT_MEAN = torch.tensor([
    5000.0,
    4.0 * 1024 * 1024,
    70.0,
    2.0,
    1.5,
    120.0,
    3.0,
    1.5,
], dtype=torch.float32)

STATE_STAT_STD = torch.tensor([
    25000.0,
    32.0 * 1024 * 1024,
    25.0,
    1.2,
    1.0,
    180.0,
    2.5,
    1.0,
], dtype=torch.float32)

MIN_STD_EPSILON = 1e-6

ENCODER_HIDDEN_DIM = 128
ENCODER_SECOND_DIM = 64
ACTOR_HIDDEN_DIM = 64
CRITIC_HIDDEN_DIM = 64


def _xavier_init_linear(layer: nn.Linear) -> None:
    nn.init.xavier_uniform_(layer.weight, gain=math.sqrt(2.0))
    if layer.bias is not None:
        fan_in, _ = nn.init._calculate_fan_in_and_fan_out(layer.weight)
        bound = 1.0 / math.sqrt(max(1, fan_in))
        nn.init.uniform_(layer.bias, -bound, bound)


def _orthogonal_init_linear(layer: nn.Linear, gain: float = 1.0) -> None:
    nn.init.orthogonal_(layer.weight, gain=gain)
    if layer.bias is not None:
        nn.init.zeros_(layer.bias)


class CodeOptimizationActorCritic(nn.Module):
    def __init__(self) -> None:
        super().__init__()

        self.state_dim = STATE_DIM
        self.action_count = ACTION_COUNT

        mean = STATE_STAT_MEAN.clone()
        std = STATE_STAT_STD.clone()
        std = torch.where(std < MIN_STD_EPSILON, torch.full_like(std, 1.0), std)
        self.register_buffer("state_mean", mean)
        self.register_buffer("state_std", std)

        self.encoder_layer1 = nn.Linear(STATE_DIM, ENCODER_HIDDEN_DIM)
        self.encoder_layer2 = nn.Linear(ENCODER_HIDDEN_DIM, ENCODER_SECOND_DIM)

        self.actor_hidden = nn.Linear(ENCODER_SECOND_DIM, ACTOR_HIDDEN_DIM)
        self.actor_logits = nn.Linear(ACTOR_HIDDEN_DIM, ACTION_COUNT)

        self.critic_hidden = nn.Linear(ENCODER_SECOND_DIM, CRITIC_HIDDEN_DIM)
        self.critic_value = nn.Linear(CRITIC_HIDDEN_DIM, 1)

        _xavier_init_linear(self.encoder_layer1)
        _xavier_init_linear(self.encoder_layer2)
        _orthogonal_init_linear(self.actor_hidden, gain=math.sqrt(2.0))
        _orthogonal_init_linear(self.actor_logits, gain=0.01)
        _orthogonal_init_linear(self.critic_hidden, gain=math.sqrt(2.0))
        _orthogonal_init_linear(self.critic_value, gain=1.0)

    def normalize_state(self, state_tensor: torch.Tensor) -> torch.Tensor:
        if state_tensor.dim() == 1:
            state_tensor = state_tensor.unsqueeze(0)
        centered = state_tensor - self.state_mean
        normalized = centered / self.state_std
        clipped = torch.clamp(normalized, min=-5.0, max=5.0)
        return clipped

    def encode(self, state_tensor: torch.Tensor) -> torch.Tensor:
        normalized = self.normalize_state(state_tensor)
        h1 = self.encoder_layer1(normalized)
        h1 = F.gelu(h1)
        h2 = self.encoder_layer2(h1)
        encoded = F.gelu(h2)
        return encoded

    def forward(self, state_tensor: torch.Tensor):
        encoded = self.encode(state_tensor)

        actor_h = self.actor_hidden(encoded)
        actor_h = F.relu(actor_h)
        logits = self.actor_logits(actor_h)

        critic_h = self.critic_hidden(encoded)
        critic_h = F.relu(critic_h)
        value_flat = self.critic_value(critic_h)
        value = value_flat.squeeze(-1)

        log_probs = F.log_softmax(logits, dim=-1)
        probs = torch.exp(log_probs)
        return logits, log_probs, probs, value

    def act(self, state_tensor: torch.Tensor, deterministic: bool = False):
        with torch.no_grad():
            logits, log_probs, probs, value = self.forward(state_tensor)
            if deterministic:
                action_index = torch.argmax(logits, dim=-1)
            else:
                dist = torch.distributions.Categorical(probs=probs)
                action_index = dist.sample()
            action_log_prob = log_probs.gather(dim=-1, index=action_index.unsqueeze(-1)).squeeze(-1)
        return action_index, action_log_prob, value, probs, logits

    def evaluate_actions(self, states: torch.Tensor, actions: torch.Tensor):
        logits, log_probs, probs, values = self.forward(states)
        action_log_probs = log_probs.gather(dim=-1, index=actions.unsqueeze(-1)).squeeze(-1)
        dist_entropy = -(probs * log_probs).sum(dim=-1)
        return values, action_log_probs, dist_entropy, logits, probs
