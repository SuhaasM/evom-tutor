from __future__ import annotations

import io
import json
import resource
import sys
import time
import gc

from resource import RLIMIT_CPU
from resource import RLIMIT_AS
from resource import RLIMIT_NPROC
from resource import RLIMIT_FSIZE
from resource import RLIMIT_CORE

from app.analysis import analyze_student_source
from app.analysis import build_empirical_report
from app.analysis import build_probe_run_source
from app.analysis import describe as describe_empirical
from app.analysis import label_for_numeric
from app.analysis import reconcile
from app.analysis import split_sections
from app.analysis.profiler import Sample

MAX_CPU_SECONDS = 30
MAX_MEMORY_BYTES = 512 * 1024 * 1024
MAX_PROCESSES = 16
MAX_FILESIZE_BYTES = 64 * 1024 * 1024
MAX_INPUT_SIZE = 10 * 1024 * 1024
MAX_OUTPUT_LINES = 10000
MAX_OUTPUT_CHARS = 10 * 1024 * 1024

#: Skip the (second) instrumented pass when the submission already costs a lot.
PROFILE_CPU_BUDGET_MICROS = 8_000_000


def apply_limits():
    resource.setrlimit(RLIMIT_CPU, (MAX_CPU_SECONDS, MAX_CPU_SECONDS))
    resource.setrlimit(RLIMIT_AS, (MAX_MEMORY_BYTES, MAX_MEMORY_BYTES))
    resource.setrlimit(RLIMIT_NPROC, (MAX_PROCESSES, MAX_PROCESSES))
    resource.setrlimit(RLIMIT_FSIZE, (MAX_FILESIZE_BYTES, MAX_FILESIZE_BYTES))
    resource.setrlimit(RLIMIT_CORE, (0, 0))


def measure_rss_bytes():
    gc.collect()
    with open("/proc/self/status", "r") as status:
        for line in status:
            if line.startswith("VmRSS:"):
                parts = line.split()
                value_kb = int(parts[1])
                return value_kb * 1024
    return 0


def read_input_frame():
    header_line = sys.stdin.readline()
    if header_line is None or len(header_line) == 0:
        raise ValueError("Harness stdin closed before frame header.")
    header_line = header_line.strip()
    if not header_line.isdigit():
        raise ValueError("Harness frame header is not numeric: " + repr(header_line[:64]))
    header_len = int(header_line)
    if header_len < 0 or header_len > MAX_INPUT_SIZE:
        raise ValueError("Harness frame header out of allowed range: " + str(header_len))
    raw_payload = sys.stdin.read(header_len)
    if len(raw_payload) < header_len:
        raise ValueError(
            "Harness frame body truncated. Expected="
            + str(header_len)
            + " got="
            + str(len(raw_payload))
        )
    sys.stdin.read(1)
    return raw_payload


def execute_source(code):
    """Execute `code` in a throwaway namespace with captured stdio."""
    user_stdout = io.StringIO()
    user_stderr = io.StringIO()
    real_stdout = sys.stdout
    real_stderr = sys.stderr
    namespace = {"__name__": "__main__"}
    exit_code = 0
    traceback_info = None
    try:
        sys.stdout = user_stdout
        sys.stderr = user_stderr
        compiled = compile(code, "<submission>", "exec")
        exec(compiled, namespace)
    except BaseException as exc:  # noqa: BLE001 - the sandbox must never die here
        exit_code = 1
        import traceback as _tb
        formatted = _tb.format_exc()
        traceback_info = formatted if formatted else repr(exc)
    finally:
        sys.stdout = real_stdout
        sys.stderr = real_stderr
    output_text = user_stdout.getvalue()
    error_text = user_stderr.getvalue()
    user_stdout.close()
    user_stderr.close()
    return output_text, error_text, exit_code, traceback_info, namespace


def collect_samples(namespace):
    raw = namespace.get("_EVOM_SAMPLES")
    samples = []
    if not isinstance(raw, list):
        return samples
    for item in raw:
        try:
            size, cpu_micros, aux_bytes = item
        except (TypeError, ValueError):
            continue
        samples.append(Sample(int(size), float(cpu_micros), int(aux_bytes)))
    return samples


def main():
    apply_limits()

    raw_payload = read_input_frame()
    request = json.loads(raw_payload)
    language = request.get("language", "PYTHON")
    code = request.get("submittedCode", "")
    challenge_id = request.get("challengeId", "")

    start_cpu_ns = time.process_time_ns()
    start_rss = measure_rss_bytes()
    start_wall = time.perf_counter()

    output_text = ""
    error_text = ""
    exit_code = 0
    traceback_info = None
    time_samples = []
    space_samples = []
    sections = None

    if language == "PYTHON":
        sections = split_sections(code)
        if sections is not None:
            source = build_probe_run_source(sections, tracing=False)
        else:
            source = code
        output_text, error_text, exit_code, traceback_info, namespace = execute_source(source)
        if sections is not None:
            time_samples = collect_samples(namespace)

    end_wall = time.perf_counter()
    end_rss = measure_rss_bytes()
    end_cpu_ns = time.process_time_ns()

    cpu_micros = (end_cpu_ns - start_cpu_ns) // 1000
    if cpu_micros < 0:
        cpu_micros = 0
    start_delta = end_rss - start_rss
    peak_memory_bytes = end_rss if start_delta < 0 else start_delta + end_rss
    if peak_memory_bytes < 0:
        peak_memory_bytes = 0

    wall_ms = int((end_wall - start_wall) * 1000)
    if wall_ms < 0:
        wall_ms = 0

    # ------------------------------------------------------------------
    # Second (instrumented) pass: tracemalloc on, per-call auxiliary bytes.
    # Runs only for a passing submission so we never pay for analysis the UI
    # is going to hide anyway.
    # ------------------------------------------------------------------
    if language == "PYTHON" and sections is not None and exit_code == 0:
        if cpu_micros <= PROFILE_CPU_BUDGET_MICROS:
            trace_source = build_probe_run_source(sections, tracing=True)
            _, _, _, _, trace_namespace = execute_source(trace_source)
            space_samples = collect_samples(trace_namespace)

    # ------------------------------------------------------------------
    # Structural (AST) analysis of the student's own source only.
    # ------------------------------------------------------------------
    if language == "PYTHON":
        student_source = sections["student"] if sections is not None else code
        entry_point = sections["entry"] if sections is not None else None
        structural = analyze_student_source(student_source, entry_point)
    else:
        structural = analyze_student_source("", None)

    empirical = build_empirical_report(time_samples, space_samples)

    time_numeric, time_reason = reconcile(
        structural.time_numeric,
        structural.ok,
        empirical.time_numeric,
        empirical.ok_time,
    )
    space_numeric, space_reason = reconcile(
        structural.space_numeric,
        structural.ok,
        empirical.space_numeric,
        empirical.ok_space,
    )

    time_label = label_for_numeric(time_numeric)
    space_label = label_for_numeric(space_numeric)

    if time_numeric >= 5.0:
        time_label = time_label + " -- ALARM"

    raw_output_chars = len(output_text)
    if raw_output_chars > MAX_OUTPUT_CHARS:
        stdout_text = output_text[:MAX_OUTPUT_CHARS] + "\n...[output truncated]"
    else:
        stdout_text = output_text

    if traceback_info is not None and len(error_text) == 0:
        error_text = traceback_info

    loops_count = structural.loop_count
    nested_depth = structural.max_loop_depth

    # ------------------------------------------------------------------
    # Heuristic efficiency score (unchanged semantics, but now driven by the
    # structural metrics instead of a substring count).
    # ------------------------------------------------------------------
    raw_score = 100.0
    penalty = 0.0
    if nested_depth >= 3:
        penalty = penalty + 40.0
    elif nested_depth == 2:
        penalty = penalty + 20.0
    if loops_count > 5:
        penalty = penalty + 10.0
    if cpu_micros > 100000:
        penalty = penalty + 15.0
    if peak_memory_bytes > 128 * 1024 * 1024:
        penalty = penalty + 15.0
    if exit_code != 0:
        penalty = penalty + 60.0
    raw_score = raw_score - penalty
    if raw_score < 0:
        raw_score = 0.0
    if raw_score > 100:
        raw_score = 100.0

    efficiency = raw_score / 100.0

    points = 0
    if raw_score >= 90:
        points = 100
    elif raw_score >= 75:
        points = 75
    elif raw_score >= 50:
        points = 50
    elif raw_score >= 25:
        points = 25

    all_passed = exit_code == 0
    total_cases = 1
    passed_cases = 1
    if not all_passed:
        passed_cases = 0

    if raw_score >= 90:
        feedback = "Excellent! Sublinear behavior detected. Minimal resource footprint."
    elif raw_score >= 75:
        feedback = "Very good efficiency. Consider reducing loop nesting for top marks."
    elif raw_score >= 50:
        feedback = "Moderate. Reducing nested iteration will improve score significantly."
    else:
        feedback = "Suboptimal. Convert nested loops to hash-based lookups or divide-and-conquer."

    guidance_lines = []
    if structural.linear_membership_count > 0:
        guidance_lines.append(
            "Detected "
            + str(structural.linear_membership_count)
            + " membership test(s) on a list. Convert the container to a set/dict to reach O(1) lookup."
        )
    if nested_depth >= 2:
        guidance_lines.append("Refactor nested loops (depth " + str(nested_depth) + ") into hashmap lookups or sorting.")
    if loops_count > 3:
        guidance_lines.append("Consolidate " + str(loops_count) + " loops into a single pass or set comprehension.")
    if cpu_micros > 50000:
        guidance_lines.append("CPU time exceeded 50ms. Profile hot path with a profiler to identify wasted work.")
    if peak_memory_bytes > 64 * 1024 * 1024:
        guidance_lines.append("Memory usage is high. Stream data instead of materializing full lists.")
    if exit_code != 0 and len(error_text) > 0:
        stripped_error = error_text.strip()
        first_error_line = stripped_error.splitlines()[-1] if stripped_error else "Runtime exception."
        guidance_lines.append("Fix runtime error first: " + first_error_line[:120])
    if len(guidance_lines) == 0:
        guidance_lines.append("Implementation is efficient. Experiment with alternative algorithms.")
    guidance = "\n".join(guidance_lines)

    evidence_parts = [
        "time: " + time_reason,
        "space: " + space_reason,
        "ast=" + ("ok" if structural.ok else "unavailable"),
        "target=" + str(structural.target_name),
        "loopDepth=" + str(structural.max_loop_depth),
        "effectiveDepth=" + str(structural.max_effective_depth),
        "hashIn=" + str(structural.hash_membership_count),
        "listIn=" + str(structural.linear_membership_count),
        "sort=" + str(structural.uses_sort),
        describe_empirical(empirical),
    ]

    response = {
        "taskId": request.get("taskId"),
        "status": "COMPLETED" if exit_code == 0 else "FAILED",
        "exitCode": exit_code,
        "executionOutput": stdout_text,
        "errorMessage": error_text if exit_code != 0 else None,
        "cpuTimeMicros": int(cpu_micros),
        "memoryBytesUsed": int(peak_memory_bytes),
        "timeComplexity": time_label,
        "spaceComplexity": space_label,
        "optimizationScore": round(raw_score, 4),
        "efficiencyRating": round(efficiency, 4),
        "expectedOutput": None,
        "actualOutput": stdout_text,
        "allTestCasesPassed": bool(all_passed),
        "totalTestCases": int(total_cases),
        "passedTestCases": int(passed_cases),
        "feedbackSummary": feedback,
        "aiGuidance": guidance,
        "wallTimeMs": wall_ms,
        "loopCount": loops_count,
        "nestingDepth": nested_depth,
        "complexityEvidence": " | ".join(evidence_parts),
        "timeComplexityNumeric": round(time_numeric, 3),
        "spaceComplexityNumeric": round(space_numeric, 3),
        "challengeId": challenge_id,
    }
    serialized = json.dumps(response)
    sys.stdout.write(str(len(serialized)) + "\n")
    sys.stdout.write(serialized + "\n")
    sys.stdout.flush()


main()
