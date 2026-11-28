import torch
import pytest
from app.rl.model import CodeOptimizationActorCritic, STATE_DIM, ACTION_COUNT
from app.rl.environment import TelemetryState, compute_deterministic_reward
from app.schemas.execution import ExecutionResult, TaskStatus
from uuid import uuid4

def test_actor_critic_tensor_shapes():
    model = CodeOptimizationActorCritic()
    dummy_state = torch.randn(1, STATE_DIM)
    logits, log_probs, probs, value = model.forward(dummy_state)
    
    assert logits.shape == (1, ACTION_COUNT), "Logits shape mismatch"
    assert probs.shape == (1, ACTION_COUNT), "Probability distribution shape mismatch"
    assert value.shape == (1,), "Critic state-value shape mismatch"
    assert torch.isclose(probs.sum(), torch.tensor(1.0)), "Probabilities must sum to 1.0"

def test_deterministic_reward_calculation():
    state = TelemetryState(
        cpu_time_micros=120_000.0,
        memory_bytes_used=130 * 1024 * 1024,
        complexity_score=45.0,
        time_complexity_numeric=3.0,
        space_complexity_numeric=2.0,
        line_count=25.0,
        loop_count=2.0,
        max_nesting_depth=3.0,
    )
    reward = compute_deterministic_reward(state, all_test_cases_passed=True)
    assert -5.0 <= reward <= 5.0, "Reward outside bounded range [-5, 5]"
    assert reward < 0.0, "Sub-optimal O(N^2) nesting should yield negative reward"

def test_pydantic_schema_integrity():
    result = ExecutionResult(
        taskId=uuid4(),
        status=TaskStatus.COMPLETED,
        exitCode=0,
        cpuTimeMicros=1500,
        memoryBytesUsed=14680064,
        pointsAwarded=45
    )
    assert result.status == TaskStatus.COMPLETED
    assert result.pointsAwarded == 45