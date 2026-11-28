from __future__ import annotations

from datetime import datetime
from enum import Enum
from uuid import UUID
from typing import Optional

from pydantic import BaseModel, Field


class Language(str, Enum):
    JAVA = "JAVA"
    PYTHON = "PYTHON"
    C = "C"
    CPP = "CPP"
    JAVASCRIPT = "JAVASCRIPT"
    RUST = "RUST"
    GO = "GO"


class TaskStatus(str, Enum):
    PENDING = "PENDING"
    QUEUED = "QUEUED"
    EXECUTING = "EXECUTING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    TIMEOUT = "TIMEOUT"


class AiEngineExecutionRequest(BaseModel):
    taskId: UUID
    studentId: Optional[UUID] = None
    challengeId: str
    challengeTitle: Optional[str] = None
    language: Language
    submittedCode: str
    submittedAt: Optional[datetime] = None


class ExecutionResult(BaseModel):
    taskId: UUID
    status: TaskStatus
    exitCode: int = 0
    executionOutput: Optional[str] = None
    errorMessage: Optional[str] = None
    cpuTimeMicros: int = 0
    memoryBytesUsed: int = 0
    timeComplexity: Optional[str] = None
    spaceComplexity: Optional[str] = None
    optimizationScore: Optional[float] = None
    efficiencyRating: Optional[float] = None
    expectedOutput: Optional[str] = None
    actualOutput: Optional[str] = None
    allTestCasesPassed: Optional[bool] = None
    totalTestCases: Optional[int] = None
    passedTestCases: Optional[int] = None
    feedbackSummary: Optional[str] = None
    aiGuidance: Optional[str] = None
    loopCount: Optional[int] = None
    nestingDepth: Optional[int] = None
    complexityEvidence: Optional[str] = None
    pointsAwarded: Optional[int] = None
    containerId: Optional[str] = None
    executionStartedAt: Optional[datetime] = None
    executionCompletedAt: Optional[datetime] = None
