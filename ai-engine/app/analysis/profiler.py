"""Empirical (runtime) complexity estimation and AST/telemetry reconciliation.

Two things live here:

1. ``PROBE_SOURCE`` - a small trampoline that the sandbox injects around the
   graded entry point so every test-case invocation is recorded as
   ``(input_size, cpu_micros, auxiliary_bytes)``. Because the LeetCode-style
   datasets ship dozens of assertions with *varying* input sizes, replaying
   them already gives us a real scaling series - no synthetic input generation
   required.

2. Slope fitting / snapping / reconciliation - a log-log least-squares fit
   whose slope is snapped to a Big-O level using deliberately wide bands, so
   that constant-factor noise from small N (and CPython's dict overhead) does
   not get promoted into a spurious ``O(N log N)``.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple

from app.analysis.analyzer import (
    LEVEL_O_1,
    LEVEL_O_2N,
    LEVEL_O_LOG_N,
    LEVEL_O_N,
    LEVEL_O_N2,
    LEVEL_O_N3,
    LEVEL_O_N4,
    LEVEL_O_N_LOG_N,
    label_for_numeric,
)

# ---------------------------------------------------------------------------
# Section markers shared with the frontend payload builder
# ---------------------------------------------------------------------------
STUDENT_BEGIN = "# @@EVOM_STUDENT_BEGIN@@"
STUDENT_END = "# @@EVOM_STUDENT_END@@"
TEST_BEGIN = "# @@EVOM_TEST_BEGIN@@"
TEST_END = "# @@EVOM_TEST_END@@"
ENTRY_BEGIN = "# @@EVOM_ENTRY_BEGIN@@"
ENTRY_END = "# @@EVOM_ENTRY_END@@"

#: Minimum number of distinct input sizes before a slope is considered sound.
MIN_DISTINCT_SIZES = 3

# ---------------------------------------------------------------------------
# Probe trampoline (executed inside the sandbox)
# ---------------------------------------------------------------------------
PROBE_SOURCE = '''
import time as _evom_time
import tracemalloc as _evom_tracemalloc

_EVOM_SAMPLES = []
_EVOM_MAX_NODES = 4096


def _evom_size_of(_evom_value):
    try:
        return len(_evom_value)
    except TypeError:
        pass
    if _evom_value is None:
        return 0
    if isinstance(_evom_value, (int, float)):
        # Scalar-input problems (e.g. climbStairs(n), fib(n)) have no length, so
        # the magnitude of the number *is* the input size that scales the work.
        return int(abs(_evom_value))
    _evom_is_node = hasattr(_evom_value, "next") or (
        hasattr(_evom_value, "left") and hasattr(_evom_value, "right")
    )
    if not _evom_is_node:
        return 0
    _evom_count = 0
    _evom_stack = [_evom_value]
    _evom_seen = set()
    while _evom_stack and len(_evom_seen) < _EVOM_MAX_NODES:
        _evom_node = _evom_stack.pop()
        if _evom_node is None or id(_evom_node) in _evom_seen:
            continue
        _evom_seen.add(id(_evom_node))
        _evom_count += 1
        if hasattr(_evom_node, "left"):
            _evom_stack.append(_evom_node.left)
        if hasattr(_evom_node, "right"):
            _evom_stack.append(_evom_node.right)
        if hasattr(_evom_node, "next"):
            _evom_stack.append(_evom_node.next)
    return _evom_count


def _evom_probe(_evom_func):
    def _evom_wrapper(*_evom_args, **_evom_kwargs):
        _evom_size = 0
        for _evom_value in list(_evom_args) + list(_evom_kwargs.values()):
            _evom_measured = _evom_size_of(_evom_value)
            if _evom_measured > _evom_size:
                _evom_size = _evom_measured
        _evom_tracing = _evom_tracemalloc.is_tracing()
        _evom_before = 0
        if _evom_tracing:
            # reset_peak() drops the high-water mark back to the *current*
            # traced size, which scopes the peak we read below to this single
            # invocation. Without it the peak is monotonic for the whole
            # process and every sample after the first would read as zero.
            _evom_tracemalloc.reset_peak()
            _evom_before = _evom_tracemalloc.get_traced_memory()[0]
        _evom_start = _evom_time.perf_counter_ns()
        _evom_result = _evom_func(*_evom_args, **_evom_kwargs)
        _evom_end = _evom_time.perf_counter_ns()
        _evom_aux = 0
        if _evom_tracing:
            # Peak, not current: a populated hash map or DP table is freed at
            # the return statement, so a post-return reading would miss it.
            _evom_current, _evom_peak = _evom_tracemalloc.get_traced_memory()
            _evom_aux = _evom_peak - _evom_before
            if _evom_aux < 0:
                _evom_aux = 0
        _EVOM_SAMPLES.append(
            (_evom_size, (_evom_end - _evom_start) / 1000.0, _evom_aux)
        )
        return _evom_result

    return _evom_wrapper
'''


# ---------------------------------------------------------------------------
# Payload section handling
# ---------------------------------------------------------------------------
def split_sections(code: str) -> Optional[Dict[str, str]]:
    """Split a marked payload into preamble / student / test / entry-point."""
    if STUDENT_BEGIN not in code or ENTRY_END not in code:
        return None

    def _slice(start_marker: str, end_marker: str) -> Optional[str]:
        start = code.find(start_marker)
        if start < 0:
            return None
        start = start + len(start_marker)
        end = code.find(end_marker, start)
        if end < 0:
            return None
        return code[start:end]

    student = _slice(STUDENT_BEGIN, STUDENT_END)
    test = _slice(TEST_BEGIN, TEST_END)
    entry = _slice(ENTRY_BEGIN, ENTRY_END)
    if student is None or test is None or entry is None:
        return None

    preamble = code[: code.find(STUDENT_BEGIN)]
    entry_text = entry.strip()
    if not entry_text:
        return None
    return {
        "preamble": preamble,
        "student": student.strip("\n"),
        "test": test.strip("\n"),
        "entry": entry_text,
    }


def build_probe_run_source(sections: Dict[str, str], tracing: bool) -> str:
    """Assemble the instrumented script used for empirical sampling."""
    chunks: List[str] = [sections["preamble"], PROBE_SOURCE]
    if tracing:
        chunks.append("import tracemalloc as _evom_tracemalloc_boot\n_evom_tracemalloc_boot.start()\n")
    chunks.append(sections["student"])
    chunks.append(sections["test"])
    chunks.append(
        "\nif __name__ == '__main__':\n"
        "    check(_evom_probe(" + sections["entry"] + "))\n"
    )
    return "\n".join(chunks)


# ---------------------------------------------------------------------------
# Sampling + statistics
# ---------------------------------------------------------------------------
@dataclass
class Sample:
    n: int
    cpu_micros: float
    aux_bytes: int


def _median(values: Sequence[float]) -> float:
    ordered = sorted(values)
    count = len(ordered)
    if count == 0:
        return 0.0
    middle = count // 2
    if count % 2 == 1:
        return float(ordered[middle])
    return float(ordered[middle - 1] + ordered[middle]) / 2.0


def aggregate_series(
    samples: Sequence[Sample],
    value: str,
) -> List[Tuple[int, float]]:
    """Collapse repeated input sizes into one median sample per size."""
    buckets: Dict[int, List[float]] = {}
    for sample in samples:
        size = int(sample.n)
        if size <= 1:
            continue
        if value == "cpu":
            magnitude = float(sample.cpu_micros)
        else:
            magnitude = float(sample.aux_bytes)
        if magnitude <= 0.0:
            continue
        buckets.setdefault(size, []).append(magnitude)
    series: List[Tuple[int, float]] = []
    for size in sorted(buckets):
        series.append((size, _median(buckets[size])))
    return series


def fit_log_log_slope(series: Sequence[Tuple[int, float]]) -> Optional[float]:
    """Least-squares slope of ``ln(value)`` against ``ln(size)``."""
    if len(series) < MIN_DISTINCT_SIZES:
        return None
    xs = [math.log(float(size)) for size, _ in series]
    ys = [math.log(float(value)) for _, value in series]
    count = len(xs)
    mean_x = sum(xs) / count
    mean_y = sum(ys) / count
    variance = 0.0
    covariance = 0.0
    for index in range(count):
        deviation_x = xs[index] - mean_x
        variance += deviation_x * deviation_x
        covariance += deviation_x * (ys[index] - mean_y)
    if variance <= 1e-12:
        return None
    return covariance / variance


# ---------------------------------------------------------------------------
# Slope -> Big-O snapping (widened bands absorb small-N noise)
# ---------------------------------------------------------------------------
SLOPE_BANDS: Tuple[Tuple[float, float], ...] = (
    (0.2, LEVEL_O_1),
    (0.8, LEVEL_O_LOG_N),
    (1.2, LEVEL_O_N),
    (1.6, LEVEL_O_N_LOG_N),
    (2.5, LEVEL_O_N2),
    (3.5, LEVEL_O_N3),
)


def slope_to_level(slope: float) -> float:
    for ceiling, level in SLOPE_BANDS:
        if slope < ceiling:
            return level
    return LEVEL_O_N4


@dataclass
class EmpiricalReport:
    ok_time: bool = False
    ok_space: bool = False
    time_numeric: float = LEVEL_O_N
    time_label: str = "O(N)"
    space_numeric: float = LEVEL_O_1
    space_label: str = "O(1)"
    time_slope: Optional[float] = None
    space_slope: Optional[float] = None
    time_sizes: int = 0
    space_sizes: int = 0
    samples: int = 0
    notes: List[str] = field(default_factory=list)


def build_empirical_report(
    time_samples: Sequence[Sample],
    space_samples: Sequence[Sample],
) -> EmpiricalReport:
    report = EmpiricalReport()
    report.samples = len(time_samples) + len(space_samples)

    time_series = aggregate_series(time_samples, "cpu")
    report.time_sizes = len(time_series)
    time_slope = fit_log_log_slope(time_series)
    if time_slope is not None:
        report.time_slope = time_slope
        report.time_numeric = slope_to_level(time_slope)
        report.time_label = label_for_numeric(report.time_numeric)
        report.ok_time = True
    else:
        report.notes.append(
            "time slope unavailable (distinct sizes=" + str(report.time_sizes) + ")"
        )

    space_series = aggregate_series(space_samples, "aux")
    report.space_sizes = len(space_series)
    space_slope = fit_log_log_slope(space_series)
    if space_slope is not None:
        report.space_slope = space_slope
        report.space_numeric = slope_to_level(space_slope)
        report.space_label = label_for_numeric(report.space_numeric)
        report.ok_space = True
    else:
        report.notes.append(
            "space slope unavailable (distinct sizes=" + str(report.space_sizes) + ")"
        )

    return report


# ---------------------------------------------------------------------------
# Reconciliation (Fix #5)
# ---------------------------------------------------------------------------
#: A full polynomial order (O(N) -> O(N^2)) is the smallest gap we treat as a
#: genuine hidden-cost signal rather than measurement noise.
ESCALATION_GAP = 1.0


def reconcile(
    ast_numeric: float,
    ast_ok: bool,
    empirical_numeric: float,
    empirical_ok: bool,
) -> Tuple[float, str]:
    """Trust the semantic AST; let the empirical fit only *escalate*.

    The AST encodes the structural bound (hash lookups, loop nesting). The
    runtime fit is noisy at small N, so it is never allowed to downgrade the
    structural verdict - it can only promote it when it detects a hidden cost
    an order of magnitude worse (e.g. an O(N) scan buried inside a helper).
    """
    if not ast_ok and not empirical_ok:
        return LEVEL_O_N, "ast=unavailable empirical=unavailable"
    if not ast_ok:
        return empirical_numeric, "ast=unavailable, empirical accepted"
    if not empirical_ok:
        return ast_numeric, "empirical=unavailable, ast accepted"

    if empirical_numeric > ast_numeric + ESCALATION_GAP:
        combined = min(empirical_numeric, LEVEL_O_2N)
        return combined, (
            "escalated by empirical (ast="
            + label_for_numeric(ast_numeric)
            + " empirical="
            + label_for_numeric(empirical_numeric)
            + ")"
        )

    return ast_numeric, "ast precedence over noisy empirical fit"


def describe(report: EmpiricalReport) -> str:
    parts = [
        "samples=" + str(report.samples),
        "timeSlope=" + ("n/a" if report.time_slope is None else str(round(report.time_slope, 3))),
        "spaceSlope=" + ("n/a" if report.space_slope is None else str(round(report.space_slope, 3))),
        "timeSizes=" + str(report.time_sizes),
        "spaceSizes=" + str(report.space_sizes),
    ]
    return " ".join(parts)
