from __future__ import annotations

import asyncio
import os
import json
import time
import shutil
import subprocess
import tempfile
from datetime import datetime
from uuid import UUID

from app.schemas.execution import AiEngineExecutionRequest
from app.schemas.execution import ExecutionResult
from app.schemas.execution import TaskStatus
from app.services import metrics


SANDBOX_IMAGE_NAME = "code-tutor-sandbox:latest"
SANDBOX_WORKDIR = "/sandbox"
HARNESS_PATH = SANDBOX_WORKDIR + "/harness.py"

HOST_SANDBOX_DIR = os.environ.get(
    "HOST_SANDBOX_DIR",
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sandbox"),
)

#: Root of the `app` package, used to mirror the analysis modules into the sandbox.
HOST_APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

MAX_WALL_SECONDS = int(os.environ.get("SANDBOX_MAX_WALL_SECONDS", "60"))
MAX_WALL_MICROS = MAX_WALL_SECONDS * 1_000_000
MAX_CONTAINER_MEMORY_BYTES = int(os.environ.get("SANDBOX_MEMORY_BYTES", str(512 * 1024 * 1024)))
MAX_CONTAINER_CPU_QUOTA = int(os.environ.get("SANDBOX_CPU_QUOTA_MICROS", str(200_000)))
CONTAINER_CPU_PERIOD = 1_000_000
STDIO_BUFFER_BYTES = 1024 * 1024
MAX_STDOUT_BYTES = 64 * 1024 * 1024
MAX_PAYLOAD_BYTES = 32 * 1024 * 1024

DEADLINE_MICROS_FROM_NOW = MAX_WALL_MICROS + 10_000_000


def build_image_if_needed():
    dockerfile_path = os.path.join(HOST_SANDBOX_DIR, "Dockerfile.sandbox")
    harness_source = os.path.join(HOST_SANDBOX_DIR, "harness.py")
    context_exists = os.path.isfile(dockerfile_path) and os.path.isfile(harness_source)
    if not context_exists:
        return

    result = subprocess.run(
        ["docker", "images", "--format", "{{.Repository}}:{{.Tag}}", SANDBOX_IMAGE_NAME],
        capture_output=True,
        text=True,
        timeout=30,
    )
    output = result.stdout.strip()
    if output == SANDBOX_IMAGE_NAME:
        return

    subprocess.run(
        [
            "docker",
            "build",
            "-f",
            dockerfile_path,
            "-t",
            SANDBOX_IMAGE_NAME,
            HOST_SANDBOX_DIR,
        ],
        capture_output=True,
        text=True,
        timeout=300,
    )


def prepare_workdir(task_id: UUID, code: str, language: str) -> str:
    root = tempfile.gettempdir()
    task_path = os.path.join(root, "tutor_sandbox_" + str(task_id).replace("-", ""))
    if os.path.isdir(task_path):
        shutil.rmtree(task_path)
    os.makedirs(task_path, exist_ok=True)

    ext_map = {
        "PYTHON": "py",
        "JAVA": "java",
        "C": "c",
        "CPP": "cpp",
        "JAVASCRIPT": "js",
        "RUST": "rs",
        "GO": "go",
    }
    ext = ext_map.get(language, "txt")
    code_path = os.path.join(task_path, "submission." + ext)
    with open(code_path, "w", encoding="utf-8") as fh:
        fh.write(code)

    harness_src = os.path.join(HOST_SANDBOX_DIR, "harness.py")
    harness_dst = os.path.join(task_path, "harness.py")
    with open(harness_src, "r", encoding="utf-8") as src:
        content = src.read()
    with open(harness_dst, "w", encoding="utf-8") as dst:
        dst.write(content)

    # The harness imports the shared `app.analysis` package (AST analyzer +
    # empirical profiler), so mirror it into the workdir that gets bind-mounted
    # at /sandbox. PYTHONPATH=/sandbox is already set by the image.
    app_dst = os.path.join(task_path, "app")
    os.makedirs(app_dst, exist_ok=True)
    app_init_src = os.path.join(HOST_APP_DIR, "__init__.py")
    if os.path.isfile(app_init_src):
        shutil.copyfile(app_init_src, os.path.join(app_dst, "__init__.py"))
    analysis_src = os.path.join(HOST_APP_DIR, "analysis")
    if os.path.isdir(analysis_src):
        shutil.copytree(
            analysis_src,
            os.path.join(app_dst, "analysis"),
            ignore=shutil.ignore_patterns("__pycache__"),
            dirs_exist_ok=True,
        )

    return task_path


def encode_payload_for_stdin(request: AiEngineExecutionRequest) -> bytes:
    payload_dict = {
        "taskId": str(request.taskId),
        "studentId": str(request.studentId) if request.studentId else None,
        "challengeId": request.challengeId,
        "challengeTitle": request.challengeTitle,
        "language": request.language.value,
        "submittedCode": request.submittedCode,
        "submittedAt": request.submittedAt.isoformat() if request.submittedAt else None,
    }
    body = json.dumps(payload_dict)
    header = str(len(body))
    frame = header + "\n" + body + "\n"
    return frame.encode("utf-8")


def parse_stdout_frame(stdout_bytes: bytes) -> dict:
    text = stdout_bytes.decode("utf-8", errors="replace")
    lines = text.splitlines()
    if len(lines) < 2:
        return {"error": "no_frame", "raw": text[:1000]}
    header_line_index = -1
    for idx, candidate in enumerate(lines):
        candidate = candidate.strip()
        if len(candidate) == 0:
            continue
        if candidate.isdigit():
            header_line_index = idx
            break
    if header_line_index < 0:
        return {"error": "bad_header", "raw": text[:1000]}
    header_text = lines[header_line_index].strip()
    length = int(header_text)
    body_source = "\n".join(lines[header_line_index + 1 :])
    if len(body_source) < length:
        return {
            "error": "short_body expected=" + str(length) + " got=" + str(len(body_source)),
            "raw": text[:1000],
        }
    trimmed = body_source[:length]
    try:
        parsed = json.loads(trimmed)
    except json.JSONDecodeError as exc:
        return {
            "error": "json_decode msg=" + str(exc),
            "raw": trimmed[:500] if len(trimmed) <= 500 else trimmed[:500] + "…",
        }
    return parsed


async def launch_container(host_workdir: str, container_name: str) -> list[str]:
    memory_bytes = str(MAX_CONTAINER_MEMORY_BYTES)
    cpu_quota = str(MAX_CONTAINER_CPU_QUOTA)
    cpu_period = str(CONTAINER_CPU_PERIOD)
    command = [
        "docker",
        "run",
        "--rm",
        "--name",
        container_name,
        "--network",
        "none",
        "--read-only",
        "--memory",
        memory_bytes,
        "--memory-swap",
        memory_bytes,
        "--cpu-quota",
        cpu_quota,
        "--cpu-period",
        cpu_period,
        "--pids-limit",
        "256",
        "--ulimit",
        "nofile=4096:4096",
        "--ulimit",
        "nproc=256:256",
        "-i",
        "--interactive",
        "--attach",
        "stdin",
        "--attach",
        "stdout",
        "--attach",
        "stderr",
        "-v",
        host_workdir + ":" + SANDBOX_WORKDIR + ":ro",
        "--workdir",
        SANDBOX_WORKDIR,
        "--user",
        "1000:1000",
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges:true",
        SANDBOX_IMAGE_NAME,
        "python3",
        HARNESS_PATH,
    ]
    return command


async def communicate_with_limits(
    command: list[str],
    input_bytes: bytes,
    deadline_micros: int,
) -> tuple[bytes, bytes, int]:
    process = subprocess.Popen(
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    try:
        # Popen.communicate() is thread-safe and deadlock-proof for stdio.
        # We run it in a thread to keep the FastAPI event loop unblocked.
        stdout_bytes, stderr_bytes = await asyncio.to_thread(
            process.communicate,
            input=input_bytes,
            timeout=deadline_micros / 1_000_000.0
        )
        return stdout_bytes, stderr_bytes, process.returncode
    except subprocess.TimeoutExpired:
        try:
            process.kill()
        except OSError:
            pass
        return b"", b"Execution timed out.", 124
    except Exception as exc:
        try:
            process.kill()
        except OSError:
            pass
        return b"", str(exc).encode("utf-8"), 1


def kill_and_cleanup(container_name: str, host_workdir: str):
    subprocess.run(
        ["docker", "kill", container_name],
        capture_output=True,
        timeout=10,
    )
    subprocess.run(
        ["docker", "rm", "-f", container_name],
        capture_output=True,
        timeout=10,
    )
    if os.path.isdir(host_workdir):
        shutil.rmtree(host_workdir, ignore_errors=True)


async def execute_in_sandbox(request: AiEngineExecutionRequest) -> ExecutionResult:
    started_at = datetime.utcnow()
    task_id = request.taskId
    container_name = "tutor-sandbox-" + str(task_id).replace("-", "")

    build_image_if_needed()

    host_workdir = prepare_workdir(task_id, request.submittedCode, request.language.value)
    input_payload = encode_payload_for_stdin(request)

    wall_deadline_micros = DEADLINE_MICROS_FROM_NOW

    command = await launch_container(host_workdir, container_name)

    stdout_bytes, stderr_bytes, exit_code = await communicate_with_limits(
        command,
        input_payload,
        wall_deadline_micros,
    )

    cpu_micros_observed = metrics.docker_inspect_cpu(container_name)
    memory_observed = metrics.docker_inspect_memory(container_name)

    subprocess.run(
        ["docker", "rm", "-f", container_name],
        capture_output=True,
        timeout=10,
    )
    if os.path.isdir(host_workdir):
        shutil.rmtree(host_workdir, ignore_errors=True)

    completed_at = datetime.utcnow()

    if exit_code == -1:
        return ExecutionResult(
            taskId=task_id,
            status=TaskStatus.TIMEOUT,
            exitCode=-1,
            errorMessage="Execution exceeded wall-clock deadline (" + str(MAX_WALL_SECONDS) + "s).",
            cpuTimeMicros=cpu_micros_observed,
            memoryBytesUsed=memory_observed,
            executionStartedAt=started_at,
            executionCompletedAt=completed_at,
        )

    if len(stdout_bytes) == 0:
        return ExecutionResult(
            taskId=task_id,
            status=TaskStatus.FAILED,
            exitCode=exit_code,
            errorMessage="No output from harness. Stderr: " + stderr_bytes.decode("utf-8", errors="replace")[:2000],
            cpuTimeMicros=cpu_micros_observed,
            memoryBytesUsed=memory_observed,
            executionStartedAt=started_at,
            executionCompletedAt=completed_at,
        )

    parsed = parse_stdout_frame(stdout_bytes)

    if "error" in parsed:
        return ExecutionResult(
            taskId=task_id,
            status=TaskStatus.FAILED,
            exitCode=exit_code,
            errorMessage="Harness output malformed: " + parsed.get("raw", "")[:2000],
            cpuTimeMicros=cpu_micros_observed,
            memoryBytesUsed=memory_observed,
            executionStartedAt=started_at,
            executionCompletedAt=completed_at,
        )

    harness_cpu = int(parsed.get("cpuTimeMicros", 0))
    harness_mem = int(parsed.get("memoryBytesUsed", 0))
    if harness_cpu < cpu_micros_observed:
        harness_cpu = cpu_micros_observed
    if harness_mem < memory_observed:
        harness_mem = memory_observed

    status_name = parsed.get("status", "FAILED")
    final_status = TaskStatus.COMPLETED
    if status_name != "COMPLETED":
        final_status = TaskStatus.FAILED
    if exit_code != 0:
        final_status = TaskStatus.FAILED

    return ExecutionResult(
        taskId=task_id,
        status=final_status,
        exitCode=exit_code,
        executionOutput=parsed.get("executionOutput"),
        errorMessage=parsed.get("errorMessage"),
        cpuTimeMicros=harness_cpu,
        memoryBytesUsed=harness_mem,
        timeComplexity=parsed.get("timeComplexity"),
        spaceComplexity=parsed.get("spaceComplexity"),
        optimizationScore=parsed.get("optimizationScore"),
        efficiencyRating=parsed.get("efficiencyRating"),
        expectedOutput=parsed.get("expectedOutput"),
        actualOutput=parsed.get("actualOutput"),
        allTestCasesPassed=parsed.get("allTestCasesPassed"),
        totalTestCases=parsed.get("totalTestCases"),
        passedTestCases=parsed.get("passedTestCases"),
        feedbackSummary=parsed.get("feedbackSummary"),
        aiGuidance=parsed.get("aiGuidance"),
        loopCount=parsed.get("loopCount"),
        nestingDepth=parsed.get("nestingDepth"),
        complexityEvidence=parsed.get("complexityEvidence"),
        containerId=container_name,
        executionStartedAt=started_at,
        executionCompletedAt=completed_at,
    )
