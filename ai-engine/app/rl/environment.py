from __future__ import annotations

from dataclasses import dataclass
from typing import Dict

import torch
from torch import nn
from torch.nn import functional as F
from torch.optim import Adam

from app.rl.model import CodeOptimizationActorCritic
from app.rl.model import STATE_DIM


CPU_BASELINE_MICROS = 10_000
MEMORY_BASELINE_BYTES = 32 * 1024 * 1024
COMPLEXITY_BASELINE_SCORE = 70.0
COMPLEXITY_LEVEL_BASELINE = 2.0
MEMORY_REDUCTION_REFERENCE_BYTES = 256 * 1024 * 1024

WEIGHT_CPU_IMPROVEMENT = 0.28
WEIGHT_MEMORY_IMPROVEMENT = 0.22
WEIGHT_COMPLEXITY_REDUCTION = 0.28
WEIGHT_SCORE_LEVEL = 0.14
WEIGHT_CORRECTNESS = 0.08

PENALTY_NESTING_3 = 0.5
PENALTY_NESTING_4 = 1.5
PENALTY_CPU_OVER_MILLION = 1.0
PENALTY_MEMORY_OVER_256MB = 1.0

REWARD_MIN = -5.0
REWARD_MAX = 5.0

A2C_VALUE_LOSS_COEF = 0.5
A2C_ENTROPY_COEF = 0.02
A2C_MAX_GRAD_NORM = 0.5
OPTIMIZER_LR = 3e-4
OPTIMIZER_EPS = 1e-5
OPTIMIZER_WEIGHT_DECAY = 1e-4

GAMMA = 0.99
GAE_LAMBDA = 0.95


@dataclass
class TelemetryState:
    cpu_time_micros: float
    memory_bytes_used: float
    complexity_score: float
    time_complexity_numeric: float
    space_complexity_numeric: float
    line_count: float
    loop_count: float
    max_nesting_depth: float

    def to_tensor(self, dtype: torch.dtype = torch.float32) -> torch.Tensor:
        values = [
            self.cpu_time_micros,
            self.memory_bytes_used,
            self.complexity_score,
            self.time_complexity_numeric,
            self.space_complexity_numeric,
            self.line_count,
            self.loop_count,
            self.max_nesting_depth,
        ]
        return torch.tensor(values, dtype=dtype)

    def as_dict(self) -> Dict[str, float]:
        return {
            "cpu_time_micros": self.cpu_time_micros,
            "memory_bytes_used": self.memory_bytes_used,
            "complexity_score": self.complexity_score,
            "time_complexity_numeric": self.time_complexity_numeric,
            "space_complexity_numeric": self.space_complexity_numeric,
            "line_count": self.line_count,
            "loop_count": self.loop_count,
            "max_nesting_depth": self.max_nesting_depth,
        }


def complexity_label_to_numeric(label: str) -> float:
    text = str(label).upper().strip()
    if "O(1)" in text:
        return 1.0
    if "O(LOG" in text:
        return 1.5
    if "O(N LOG" in text:
        return 2.5
    if "O(N)" in text and "LOG" not in text and "^" not in text and "2" not in text and "3" not in text and "4" not in text:
        return 2.0
    if "O(N^2)" in text or "O(N2)" in text:
        return 3.0
    if "O(N^3)" in text or "O(N3)" in text:
        return 4.0
    if "O(N^4)" in text or "O(N4)" in text:
        return 5.0
    if "O(2^N)" in text or "O(2**N)" in text:
        return 6.0
    if "O(N!" in text:
        return 7.0
    return 2.5


def cpu_improvement_ratio(current_micros: float) -> float:
    current = max(1.0, float(current_micros))
    baseline = float(CPU_BASELINE_MICROS)
    delta = baseline - current
    improvement = delta / baseline
    clamped = max(0.0, min(1.0, improvement))
    return clamped


def memory_improvement_ratio(current_bytes: float) -> float:
    current = max(1.0, float(current_bytes))
    reference = float(MEMORY_REDUCTION_REFERENCE_BYTES)
    saved = reference - current
    improvement = saved / reference
    clamped = max(0.0, min(1.0, improvement))
    return clamped


def complexity_reduction_gain(time_numeric: float, space_numeric: float) -> float:
    worst = max(float(time_numeric), float(space_numeric))
    baseline = float(COMPLEXITY_LEVEL_BASELINE)
    if worst <= baseline:
        return 1.0
    ratio = baseline / worst
    return max(0.0, min(1.0, ratio))


def score_level_component(score: float) -> float:
    s = float(score)
    baseline = float(COMPLEXITY_BASELINE_SCORE)
    if s >= baseline:
        ratio = s / 100.0
    else:
        delta = s - baseline
        ratio = 0.5 + delta / (2.0 * 100.0)
    return max(0.0, min(1.0, ratio))


def compute_deterministic_reward(
    state: TelemetryState,
    all_test_cases_passed: bool,
) -> float:
    cpu_imp = cpu_improvement_ratio(state.cpu_time_micros)
    mem_imp = memory_improvement_ratio(state.memory_bytes_used)
    comp_gain = complexity_reduction_gain(
        state.time_complexity_numeric, state.space_complexity_numeric
    )
    score_lvl = score_level_component(state.complexity_score)
    correctness = 1.0 if bool(all_test_cases_passed) else 0.0

    reward = 0.0
    reward = reward + WEIGHT_CPU_IMPROVEMENT * cpu_imp
    reward = reward + WEIGHT_MEMORY_IMPROVEMENT * mem_imp
    reward = reward + WEIGHT_COMPLEXITY_REDUCTION * comp_gain
    reward = reward + WEIGHT_SCORE_LEVEL * score_lvl
    reward = reward + WEIGHT_CORRECTNESS * correctness

    worst_complexity = max(state.time_complexity_numeric, state.space_complexity_numeric)
    nesting = float(state.max_nesting_depth)
    if nesting >= 4.0:
        reward = reward - PENALTY_NESTING_4
    elif nesting >= 3.0:
        reward = reward - PENALTY_NESTING_3
    if worst_complexity >= 4.0:
        reward = reward - 0.8
    elif worst_complexity >= 3.0:
        reward = reward - 0.35
    if state.cpu_time_micros >= 1_000_000.0:
        reward = reward - PENALTY_CPU_OVER_MILLION
    if state.memory_bytes_used >= 256.0 * 1024.0 * 1024.0:
        reward = reward - PENALTY_MEMORY_OVER_256MB

    if reward < REWARD_MIN:
        reward = REWARD_MIN
    if reward > REWARD_MAX:
        reward = REWARD_MAX
    return reward


def generalized_advantage_estimation(
    values: torch.Tensor,
    rewards: torch.Tensor,
    dones: torch.Tensor,
    gamma: float = GAMMA,
    lam: float = GAE_LAMBDA,
) -> tuple[torch.Tensor, torch.Tensor]:
    length = rewards.size(0)
    advantages = torch.zeros_like(rewards)
    last_advantage = 0.0
    for t in range(length - 1, -1, -1):
        if t == length - 1:
            next_non_terminal = 1.0 - dones[t].float()
            next_value = 0.0
        else:
            next_non_terminal = 1.0 - dones[t].float()
            next_value = values[t + 1]
        delta = rewards[t] + gamma * next_value * next_non_terminal - values[t]
        last_advantage = delta + gamma * lam * next_non_terminal * last_advantage
        advantages[t] = last_advantage
    returns = advantages + values
    return advantages, returns


class A2COptimizer:
    def __init__(self, model: CodeOptimizationActorCritic, learning_rate: float = OPTIMIZER_LR) -> None:
        self.model = model
        self.optimizer = Adam(
            list(model.parameters()),
            lr=learning_rate,
            eps=OPTIMIZER_EPS,
            weight_decay=OPTIMIZER_WEIGHT_DECAY,
        )
        self.value_loss_coef = A2C_VALUE_LOSS_COEF
        self.entropy_coef = A2C_ENTROPY_COEF
        self.max_grad_norm = A2C_MAX_GRAD_NORM

    def step(
        self,
        states: torch.Tensor,
        actions: torch.Tensor,
        old_action_log_probs: torch.Tensor,
        returns: torch.Tensor,
        advantages: torch.Tensor,
        value_loss_function: str = "mse",
    ) -> Dict[str, float]:
        if states.dim() == 1:
            states = states.unsqueeze(0)
        expected_rows = states.size(0)

        if actions.dim() == 0:
            actions = actions.unsqueeze(0)
        if returns.dim() == 0:
            returns = returns.unsqueeze(0)
        if advantages.dim() == 0:
            advantages = advantages.unsqueeze(0)

        if actions.size(0) != expected_rows:
            actions = actions[:expected_rows]
        if returns.size(0) != expected_rows:
            returns = returns[:expected_rows]
        if advantages.size(0) != expected_rows:
            advantages = advantages[:expected_rows]

        batch_size = max(1, advantages.size(0))
        adv_mean = advantages.mean()
        adv_std = advantages.std(unbiased=False)
        if adv_std < 1e-6:
            normalized_adv = advantages - adv_mean
        else:
            normalized_adv = (advantages - adv_mean) / (adv_std + 1e-8)

        self.optimizer.zero_grad(set_to_none=True)

        values, action_log_probs, dist_entropy, logits, probs = self.model.evaluate_actions(
            states, actions
        )

        actor_objective = normalized_adv.detach() * action_log_probs
        actor_loss = -actor_objective.mean()

        values_flat = values.reshape(-1)
        returns_flat = returns.reshape(-1)
        if value_loss_function == "huber":
            value_loss = F.smooth_l1_loss(values_flat, returns_flat)
        else:
            value_loss = F.mse_loss(values_flat, returns_flat)

        entropy_mean = dist_entropy.mean()
        total_loss = (
            actor_loss
            + self.value_loss_coef * value_loss
            - self.entropy_coef * entropy_mean
        )

        total_loss.backward()
        grad_norm = torch.nn.utils.clip_grad_norm_(
            list(self.model.parameters()), self.max_grad_norm
        )
        self.optimizer.step()

        kl_tensor = (
            (torch.exp(old_action_log_probs) * (old_action_log_probs - action_log_probs))
            .sum()
            .detach()
        )
        kl_estimate = float(kl_tensor.item()) / float(batch_size)

        entropy_value = float(entropy_mean.detach().item())
        action_prob_std = float(probs.std().detach().item())

        return {
            "total_loss": float(total_loss.detach().item()),
            "actor_loss": float(actor_loss.detach().item()),
            "critic_loss": float(value_loss.detach().item()),
            "entropy": entropy_value,
            "grad_norm": float(grad_norm),
            "approx_kl": kl_estimate,
            "action_prob_std": action_prob_std,
            "batch_size": int(batch_size),
            "mean_return": float(returns.detach().mean().item()),
            "mean_advantage": float(advantages.detach().mean().item()),
        }

    def learning_rate(self) -> float:
        rate = float("nan")
        for group in self.optimizer.param_groups:
            rate = float(group["lr"])
            break
        return rate

    def set_learning_rate(self, new_rate: float) -> None:
        for group in self.optimizer.param_groups:
            group["lr"] = float(new_rate)


def build_rollout_tensor(states_list) -> torch.Tensor:
    stacked_rows = []
    for entry in states_list:
        if isinstance(entry, TelemetryState):
            row = entry.to_tensor()
        elif isinstance(entry, torch.Tensor):
            row = entry.view(STATE_DIM).to(torch.float32)
        else:
            row = torch.tensor(list(entry), dtype=torch.float32)
        stacked_rows.append(row)
    if len(stacked_rows) == 0:
        empty = torch.zeros(0, STATE_DIM, dtype=torch.float32)
        return empty
    return torch.stack(stacked_rows, dim=0)


def train_single_step_a2c(
    model: CodeOptimizationActorCritic,
    optimizer: A2COptimizer,
    state: TelemetryState,
    action_index: int,
    old_log_prob: float,
    reward: float,
    bootstrap_value: float,
    done: bool = True,
) -> Dict[str, float]:
    state_tensor = state.to_tensor().unsqueeze(0)
    action_tensor = torch.tensor([int(action_index)], dtype=torch.long)
    old_log_prob_tensor = torch.tensor([float(old_log_prob)], dtype=torch.float32)
    reward_tensor = torch.tensor([float(reward)], dtype=torch.float32)
    done_tensor = torch.tensor([1.0 if bool(done) else 0.0], dtype=torch.float32)
    value_tensor = torch.tensor([float(bootstrap_value)], dtype=torch.float32)

    advantages, returns = generalized_advantage_estimation(
        value_tensor,
        reward_tensor,
        done_tensor,
    )
    stats = optimizer.step(
        state_tensor,
        action_tensor,
        old_log_prob_tensor,
        returns,
        advantages,
    )
    return stats
