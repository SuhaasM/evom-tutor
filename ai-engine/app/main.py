from __future__ import annotations

import asyncio
import sys

import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional

from fastapi import FastAPI
from fastapi import Request
from fastapi.middleware.cors import CORSMiddleware

from app.analysis import analyze_student_source
from app.analysis import split_sections
from app.rl.rl_service import RlInferenceResult
from app.rl.rl_service import RlInferenceService
from app.schemas.execution import AiEngineExecutionRequest
from app.schemas.execution import ExecutionResult
from app.services.sandbox_service import execute_in_sandbox


if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())


logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("ai-engine")

APP_TITLE = "Code Optimization Tutor — AI & Execution Engine"
APP_VERSION = "0.2.0"

_rl_service_instance: Optional[RlInferenceService] = None


def get_rl_service() -> RlInferenceService:
    global _rl_service_instance
    if _rl_service_instance is None:
        _rl_service_instance = RlInferenceService(
            enable_training_updates=True,
        )
        logger.info(
            "Initialized RlInferenceService device=%s weights_dir=%s",
            _rl_service_instance.device,
            _rl_service_instance.weights_directory,
        )
    return _rl_service_instance


@asynccontextmanager
async def _app_lifespan(application: FastAPI) -> AsyncIterator[None]:
    service = get_rl_service()
    logger.info(
        "RL engine ready on startup — inferences=%s updates=%s",
        service.inference_count,
        service.update_count,
    )
    yield
    logger.info(
        "RL engine shutdown — inferences=%s updates=%s",
        service.inference_count,
        service.update_count,
    )


app = FastAPI(
    title=APP_TITLE,
    version=APP_VERSION,
    description="FastAPI service that executes student submissions inside isolated Docker sandboxes, then applies a PyTorch Actor-Critic (A2C) reinforcement learning policy over execution telemetry to compute CPU/memory rewards, state values, and Socratic AI guidance.",
    lifespan=_app_lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["meta"])
def read_root():
    return {
        "service": APP_TITLE,
        "version": APP_VERSION,
        "status": "ok",
        "time": datetime.utcnow().isoformat() + "Z",
    }


@app.get("/health", tags=["meta"])
def health_check():
    service_status = "initializing"
    if _rl_service_instance is not None:
        service_status = "ready"
    return {
        "status": "healthy",
        "rl_engine": service_status,
        "time": datetime.utcnow().isoformat() + "Z",
    }


@app.post(
    "/api/execute",
    tags=["execution"],
    response_model=ExecutionResult,
    summary="Execute submitted code in an isolated Docker sandbox, then run the RL policy",
    description="Accepts a submission payload from the Spring Boot core-backend, runs it inside a stateless, isolated Docker container with strict resource limits (CPU time in microseconds, memory in bytes, wall-clock deadline, pids-limit, no network, read-only filesystem), then feeds the 8-dimensional execution telemetry state through the PyTorch CodeOptimizationActorCritic A2C policy. Returns the execution result including RL-augmented reward-based optimization score, state-value adjusted efficiency rating, and Socratic AI guidance selected by the Actor head.",
)
async def execute_submission(request: AiEngineExecutionRequest, raw_request: Request):
    logger.info(
        "Received execution request taskId=%s challengeId=%s language=%s codeBytes=%s",
        request.taskId,
        request.challengeId,
        request.language.value,
        len(request.submittedCode),
    )

    result = await execute_in_sandbox(request)

    logger.info(
        "Execution finished taskId=%s status=%s cpuMicros=%s memBytes=%s score=%s",
        result.taskId,
        result.status.value,
        result.cpuTimeMicros,
        result.memoryBytesUsed,
        result.optimizationScore,
    )

    rl_service = get_rl_service()

    # Derive the structural loop/nesting metrics from the student's own source
    # (never the injected shims or test driver) so the RL telemetry state uses
    # real AST evidence instead of the naive indentation fallback.
    sections = split_sections(request.submittedCode)
    if sections is not None:
        structural = analyze_student_source(sections["student"], sections["entry"])
    else:
        structural = analyze_student_source(request.submittedCode, None)
    structural_loop_count = structural.loop_count if structural.ok else None
    structural_nesting_depth = structural.max_loop_depth if structural.ok else None

    telemetry_state = rl_service.build_telemetry_state(
        cpu_time_micros=result.cpuTimeMicros,
        memory_bytes_used=result.memoryBytesUsed,
        optimization_score=result.optimizationScore,
        time_complexity_label=result.timeComplexity,
        space_complexity_label=result.spaceComplexity,
        code_text=request.submittedCode,
        loop_count=structural_loop_count,
        max_nesting_depth=structural_nesting_depth,
    )
    rl_output: RlInferenceResult = rl_service.run_inference_and_learn(
        state=telemetry_state,
        all_test_cases_passed=result.allTestCasesPassed,
        deterministic=True,
    )

    baseline_score = float(result.optimizationScore) if result.optimizationScore is not None else 50.0
    value_adjustment = float(rl_output.state_value) * 20.0
    blended_score = 0.7 * baseline_score + 0.3 * (50.0 + value_adjustment + (rl_output.reward_score * 10.0))
    if blended_score < 0.0:
        blended_score = 0.0
    if blended_score > 100.0:
        blended_score = 100.0
    result.optimizationScore = round(blended_score, 4)

    baseline_efficiency = float(result.efficiencyRating) if result.efficiencyRating is not None else 0.5
    blended_efficiency = 0.6 * baseline_efficiency + 0.4 * (blended_score / 100.0)
    if blended_efficiency < 0.0:
        blended_efficiency = 0.0
    if blended_efficiency > 1.0:
        blended_efficiency = 1.0
    result.efficiencyRating = round(blended_efficiency, 4)

    points_delta = int(round(rl_output.reward_score * 25.0))
    if points_delta < 0:
        points_delta = 0
    current_points = int(result.pointsAwarded) if result.pointsAwarded is not None else 0
    new_points = current_points + points_delta
    if new_points < 0:
        new_points = 0
    if new_points > 150:
        new_points = 150
    result.pointsAwarded = new_points

    if result.aiGuidance is None or len(str(result.aiGuidance)) == 0:
        result.aiGuidance = rl_output.guidance_text
    else:
        merged = rl_output.guidance_text + "\n\n-- Details --\n" + str(result.aiGuidance)
        result.aiGuidance = merged

    result.timeComplexity = (
        str(result.timeComplexity)
        + " [numeric: "
        + str(round(rl_output.time_complexity_numeric, 3))
        + "]"
    )
    result.spaceComplexity = (
        str(result.spaceComplexity)
        + " [numeric: "
        + str(round(rl_output.space_complexity_numeric, 3))
        + "]"
    )

    if result.feedbackSummary is None or len(str(result.feedbackSummary)) == 0:
        level = "excellent"
        if blended_score < 90:
            level = "very good"
        if blended_score < 75:
            level = "moderate"
        if blended_score < 50:
            level = "suboptimal"
        state_value_text = str(round(rl_output.state_value, 3))
        reward_text = str(round(rl_output.reward_score, 3))
        strategy = rl_output.action_label
        result.feedbackSummary = (
            "Efficiency rated "
            + level
            + " (score "
            + str(int(round(blended_score)))
            + "/100, RL state-value V(s)="
            + state_value_text
            + ", reward="
            + reward_text
            + "). Strategy recommended: "
            + strategy
            + "."
        )

    logger.info(
        "RL policy applied taskId=%s action=%s reward=%s value=%s score=%s",
        result.taskId,
        rl_output.action_label,
        round(rl_output.reward_score, 4),
        round(rl_output.state_value, 4),
        result.optimizationScore,
    )
    return result
