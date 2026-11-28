"""Semantic AST analysis of a student submission.

This module replaces the previous "count the substring 'for ' " heuristic. It
understands *what* a container is (hash map vs. sequence) before deciding
whether a membership test costs O(1) or O(N), and it measures nesting depth
relative to the graded function instead of the whole concatenated file.

The numeric levels intentionally mirror ``app/rl/environment.py`` so that a
structural label and the RL model's numeric view never drift apart.
"""

from __future__ import annotations

import ast
from dataclasses import dataclass, field
from typing import List, Optional, Sequence, Set, Tuple

# ---------------------------------------------------------------------------
# Numeric complexity scale (shared with the RL environment)
# ---------------------------------------------------------------------------
LEVEL_O_1 = 1.0
LEVEL_O_LOG_N = 1.5
LEVEL_O_N = 2.0
LEVEL_O_N_LOG_N = 2.5
LEVEL_O_N2 = 3.0
LEVEL_O_N3 = 4.0
LEVEL_O_N4 = 5.0
LEVEL_O_2N = 6.0
LEVEL_O_NFACT = 7.0

NUMERIC_TO_LABEL = {
    LEVEL_O_1: "O(1)",
    LEVEL_O_LOG_N: "O(log N)",
    LEVEL_O_N: "O(N)",
    LEVEL_O_N_LOG_N: "O(N log N)",
    LEVEL_O_N2: "O(N^2)",
    LEVEL_O_N3: "O(N^3)",
    LEVEL_O_N4: "O(N^4)",
    LEVEL_O_2N: "O(2^N)",
    LEVEL_O_NFACT: "O(N!)",
}

_SCALE_KEYS = tuple(sorted(NUMERIC_TO_LABEL))

#: Constructors that build a hash-backed container (average O(1) membership).
HASH_CONSTRUCTORS = frozenset(
    {
        "dict",
        "set",
        "frozenset",
        "Counter",
        "defaultdict",
        "OrderedDict",
        "ChainMap",
    }
)

#: Calls that impose at least an O(N log N) sorting bound.
SORT_CALLS = frozenset({"sort", "sorted", "heapify", "nlargest", "nsmallest"})

#: Calls that materialise a new sequence of the same order as their input.
MATERIALISING_CALLS = frozenset(
    {"list", "tuple", "set", "dict", "sorted", "deque", "Counter", "reverse"}
)

#: Methods that grow an existing container.
GROWTH_METHODS = frozenset({"append", "add", "extend", "update", "insert", "setdefault", "put"})


def label_for_numeric(value: float) -> str:
    """Snap an arbitrary numeric level to the nearest canonical Big-O label."""
    best = _SCALE_KEYS[0]
    best_gap = abs(best - value)
    for key in _SCALE_KEYS:
        gap = abs(key - value)
        if gap < best_gap:
            best = key
            best_gap = gap
    return NUMERIC_TO_LABEL[best]


def level_for_loop_depth(depth: int) -> float:
    """Map a multiplicative loop depth onto the numeric scale."""
    if depth <= 0:
        return LEVEL_O_1
    if depth == 1:
        return LEVEL_O_N
    if depth == 2:
        return LEVEL_O_N2
    if depth == 3:
        return LEVEL_O_N3
    return LEVEL_O_N4


def level_for_space_depth(depth: int) -> float:
    """Map an allocation nesting depth onto the numeric scale."""
    if depth <= 0:
        return LEVEL_O_1
    if depth == 1:
        return LEVEL_O_N
    return LEVEL_O_N2


# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------
@dataclass
class StructuralReport:
    """Structural (AST-derived) verdict for one submission."""

    ok: bool = False
    time_numeric: float = LEVEL_O_N
    time_label: str = "O(N)"
    space_numeric: float = LEVEL_O_1
    space_label: str = "O(1)"
    loop_count: int = 0
    max_loop_depth: int = 0
    max_effective_depth: int = 0
    hash_membership_count: int = 0
    linear_membership_count: int = 0
    uses_sort: bool = False
    recursive: bool = False
    self_call_count: int = 0
    comprehension_depth: int = 0
    space_growth_depth: int = 0
    target_name: Optional[str] = None
    notes: List[str] = field(default_factory=list)

    def with_notes(self, extra: Sequence[str]) -> "StructuralReport":
        for item in extra:
            if item not in self.notes:
                self.notes.append(item)
        return self


# ---------------------------------------------------------------------------
# Container ("hash vs sequence") tracking
# ---------------------------------------------------------------------------
def _call_name(node: ast.AST) -> Optional[str]:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return node.attr
    return None


def _is_hash_value(node: Optional[ast.AST]) -> bool:
    if node is None:
        return False
    if isinstance(node, (ast.Dict, ast.DictComp, ast.Set, ast.SetComp)):
        return True
    if isinstance(node, ast.Call):
        name = _call_name(node.func)
        return name is not None and name in HASH_CONSTRUCTORS
    if isinstance(node, ast.Name):
        return False
    return False


def _annotation_names(node: Optional[ast.AST]) -> Set[str]:
    names: Set[str] = set()
    if node is None:
        return names
    for child in ast.walk(node):
        if isinstance(child, ast.Name):
            names.add(child.id)
        elif isinstance(child, ast.Attribute):
            names.add(child.attr)
    return names


class _ContainerTracker(ast.NodeVisitor):
    """Collects the names bound to dict/set-like objects anywhere in a scope.

    The pass is intentionally flow-insensitive: ``seen = {}`` followed by a
    later ``if x in seen`` must resolve even when the two live in different
    branches.
    """

    def __init__(self) -> None:
        self.hash_names: Set[str] = set()
        self.sequence_names: Set[str] = set()
        self.containers_created: Set[str] = set()

    # -- binding ---------------------------------------------------------
    def _bind(self, target: ast.AST, is_hash: bool) -> None:
        for name in _target_names(target):
            self.containers_created.add(name)
            if is_hash:
                self.hash_names.add(name)
                self.sequence_names.discard(name)
            else:
                self.sequence_names.add(name)
                self.hash_names.discard(name)

    def visit_Assign(self, node: ast.Assign) -> None:
        is_hash = _is_hash_value(node.value)
        for target in node.targets:
            self._bind(target, is_hash)
        self.generic_visit(node)

    def visit_AnnAssign(self, node: ast.AnnAssign) -> None:
        is_hash = _is_hash_value(node.value)
        if not is_hash:
            for annotation_name in _annotation_names(node.annotation):
                if annotation_name in HASH_CONSTRUCTORS:
                    is_hash = True
                    break
        self._bind(node.target, is_hash)
        self.generic_visit(node)

    def visit_AugAssign(self, node: ast.AugAssign) -> None:
        self.generic_visit(node)


def _target_names(target: ast.AST) -> List[str]:
    names: List[str] = []
    if isinstance(target, ast.Name):
        names.append(target.id)
    elif isinstance(target, ast.Attribute):
        names.append(_attribute_path(target))
    elif isinstance(target, (ast.Tuple, ast.List)):
        for element in target.elts:
            names.extend(_target_names(element))
    return names


def _attribute_path(node: ast.Attribute) -> str:
    parts: List[str] = [node.attr]
    current: ast.AST = node.value
    while isinstance(current, ast.Attribute):
        parts.append(current.attr)
        current = current.value
    if isinstance(current, ast.Name):
        parts.append(current.id)
    parts.reverse()
    return ".".join(parts)


def _is_hash_lookup(node: Optional[ast.AST], hash_names: Set[str]) -> bool:
    """True when an ``in`` operand is resolved to a hash-backed object."""
    if node is None:
        return False
    if isinstance(node, ast.Name):
        return node.id in hash_names
    if isinstance(node, ast.Attribute):
        return _attribute_path(node) in hash_names
    if isinstance(node, ast.Call):
        return _is_hash_lookup(node.func, hash_names)
    if isinstance(node, ast.Subscript):
        return _is_hash_lookup(node.value, hash_names)
    return False


def _collect_membership_targets(node: ast.AST) -> List[ast.AST]:
    """Every container operand of an ``x in y`` / ``x not in y`` test.

    For ``ast.Compare`` the *left* operand is the value being looked up; the
    container is the matching entry in ``comparators``. Scoring the left side
    (as a naive walker does) is what made ``n in seen`` look like a list scan.
    """
    targets: List[ast.AST] = []
    stack: List[ast.AST] = [node]
    while stack:
        current = stack.pop()
        if current is None:
            continue
        if isinstance(
            current,
            (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda),
        ):
            continue
        if isinstance(current, ast.Compare):
            for index, operator in enumerate(current.ops):
                if isinstance(operator, (ast.In, ast.NotIn)) and index < len(current.comparators):
                    targets.append(current.comparators[index])
        stack.extend(ast.iter_child_nodes(current))
    return targets


# ---------------------------------------------------------------------------
# Time complexity
# ---------------------------------------------------------------------------
_COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)


class _TimeAnalyzer:
    def __init__(self, hash_names: Set[str], target_name: Optional[str]) -> None:
        self.hash_names = hash_names
        self.target_name = target_name
        self.loop_count = 0
        self.max_loop_depth = 0
        self.max_effective_depth = 0
        self.comprehension_depth = 0
        self.hash_hits = 0
        self.linear_hits = 0
        self.uses_sort = False
        self.self_calls = 0
        self.halving_hint = False

    # -- entry -----------------------------------------------------------
    def run(self, body: Sequence[ast.stmt]) -> None:
        self._walk_body(body, 0)

    # -- helpers ---------------------------------------------------------
    def _account(self, node: ast.AST, depth: int) -> None:
        penalty = 0
        for target in _collect_membership_targets(node):
            if _is_hash_lookup(target, self.hash_names):
                self.hash_hits += 1
            else:
                self.linear_hits += 1
                penalty = 1
        effective = depth + penalty
        if effective > self.max_effective_depth:
            self.max_effective_depth = effective

    def _walk_body(self, body: Sequence[ast.stmt], depth: int) -> None:
        for statement in body:
            self._walk_stmt(statement, depth)

    def _walk_stmt(self, statement: ast.stmt, depth: int) -> None:
        if isinstance(statement, (ast.For, ast.While)):
            self.loop_count += 1
            inner = depth + 1
            if inner > self.max_loop_depth:
                self.max_loop_depth = inner
            # Membership tests inside the loop are accounted for by
            # ``_walk_expr`` at the depth they actually execute at, so we never
            # re-scan the whole subtree (which double-counted nested tests).
            if isinstance(statement, ast.For):
                self._walk_expr(statement.iter, depth)
            else:
                self._walk_expr(statement.test, depth)
            self._walk_body(statement.body, inner)
            self._walk_body(statement.orelse, depth)
            return

        # Fix #2: a nested definition starts its own scope at depth 0, so
        # `class Solution` / `def twoSum` never inflate the graded depth.
        if isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef)):
            self._walk_body(statement.body, 0)
            return
        if isinstance(statement, ast.ClassDef):
            self._walk_body(statement.body, 0)
            return

        if isinstance(statement, ast.If):
            self._walk_expr(statement.test, depth)
            self._walk_body(statement.body, depth)
            self._walk_body(statement.orelse, depth)
            return

        if isinstance(statement, (ast.With, ast.AsyncWith)):
            self._walk_body(statement.body, depth)
            return

        if isinstance(statement, ast.Try):
            self._walk_body(statement.body, depth)
            for handler in statement.handlers:
                self._walk_body(handler.body, depth)
            self._walk_body(statement.orelse, depth)
            self._walk_body(statement.finalbody, depth)
            return

        if hasattr(ast, "Match") and isinstance(statement, ast.Match):
            for case in statement.cases:
                self._walk_body(case.body, depth)
            return

        for child in ast.iter_child_nodes(statement):
            if isinstance(child, ast.stmt):
                self._walk_stmt(child, depth)
            else:
                self._walk_expr(child, depth)

    def _walk_expr(self, expression: Optional[ast.AST], depth: int) -> None:
        if expression is None:
            return

        if isinstance(expression, _COMPREHENSIONS):
            generators = len(expression.generators)
            inner = depth + max(1, generators)
            self.loop_count += max(1, generators)
            if inner > self.max_loop_depth:
                self.max_loop_depth = inner
            if (inner - depth) > self.comprehension_depth:
                self.comprehension_depth = inner - depth
            for generator in expression.generators:
                self._walk_expr(generator.iter, depth)
                for condition in generator.ifs:
                    self._walk_expr(condition, inner)
            if isinstance(expression, ast.DictComp):
                self._walk_expr(expression.key, inner)
                self._walk_expr(expression.value, inner)
            else:
                self._walk_expr(expression.elt, inner)
            return

        if isinstance(expression, ast.Lambda):
            self._walk_expr(expression.body, depth)
            return

        if isinstance(expression, ast.Compare):
            self._account(expression, depth)

        if isinstance(expression, ast.Call):
            name = _call_name(expression.func)
            if name in SORT_CALLS:
                self.uses_sort = True
            if (
                self.target_name is not None
                and name == self.target_name
                and isinstance(expression.func, ast.Name)
            ):
                self.self_calls += 1

        if isinstance(expression, ast.BinOp) and isinstance(expression.op, ast.FloorDiv):
            self.halving_hint = True
        if isinstance(expression, ast.Constant) and expression.value == 2:
            pass

        for child in ast.iter_child_nodes(expression):
            self._walk_expr(child, depth)


# ---------------------------------------------------------------------------
# Space complexity
# ---------------------------------------------------------------------------
_GROWTH_METHOD_CALLS = GROWTH_METHODS


class _SpaceAnalyzer:
    def __init__(
        self,
        containers_created: Set[str],
        recursive: bool,
        self_calls: int,
        halving_hint: bool,
    ) -> None:
        self.containers_created = containers_created
        self.recursive = recursive
        self.self_calls = self_calls
        self.halving_hint = halving_hint
        self.comprehension_depth = 0
        self.growth_in_loop = False
        self.new_sequence = False
        self.notes: List[str] = []

    def run(self, body: Sequence[ast.stmt]) -> None:
        self._walk_body(body, 0)

    def _walk_body(self, body: Sequence[ast.stmt], depth: int) -> None:
        for statement in body:
            self._walk_stmt(statement, depth)

    def _walk_stmt(self, statement: ast.stmt, depth: int) -> None:
        if isinstance(statement, (ast.For, ast.While)):
            self._walk_body(statement.body, depth + 1)
            self._walk_body(statement.orelse, depth)
            return
        if isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef)):
            self._walk_body(statement.body, 0)
            return
        if isinstance(statement, ast.ClassDef):
            self._walk_body(statement.body, 0)
            return
        if isinstance(statement, ast.If):
            self._walk_body(statement.body, depth)
            self._walk_body(statement.orelse, depth)
            return
        if isinstance(statement, (ast.With, ast.AsyncWith)):
            self._walk_body(statement.body, depth)
            return
        if isinstance(statement, ast.Try):
            self._walk_body(statement.body, depth)
            for handler in statement.handlers:
                self._walk_body(handler.body, depth)
            self._walk_body(statement.orelse, depth)
            self._walk_body(statement.finalbody, depth)
            return
        if isinstance(statement, ast.Assign):
            for child in ast.walk(statement.value):
                self._inspect_expr(child, depth)
            for target in statement.targets:
                self._inspect_target(target, depth)
            return
        if isinstance(statement, ast.AugAssign):
            self._inspect_expr(statement.value, depth)
            self._inspect_target(statement.target, depth)
            return
        for child in ast.iter_child_nodes(statement):
            if isinstance(child, ast.stmt):
                self._walk_stmt(child, depth)
            else:
                self._inspect_expr(child, depth)

    def _inspect_expr(self, expression: Optional[ast.AST], depth: int) -> None:
        if expression is None:
            return
        if isinstance(expression, _COMPREHENSIONS):
            generators = max(1, len(expression.generators))
            if generators > self.comprehension_depth:
                self.comprehension_depth = generators
            self.new_sequence = True
            return
        if isinstance(expression, ast.Call):
            name = _call_name(expression.func)
            if name in _GROWTH_METHOD_CALLS:
                receiver = expression.func.value if isinstance(expression.func, ast.Attribute) else None
                receiver_names = _target_names(receiver) if receiver is not None else []
                tracked = any(item in self.containers_created for item in receiver_names)
                if depth >= 1 and (tracked or not receiver_names):
                    self.growth_in_loop = True
            elif name in MATERIALISING_CALLS:
                self.new_sequence = True
        if isinstance(expression, ast.Subscript) and isinstance(expression.slice, ast.Slice):
            self.new_sequence = True
        if isinstance(expression, ast.BinOp) and isinstance(expression.op, ast.Mult):
            if isinstance(expression.left, (ast.List, ast.Tuple, ast.Set)):
                self.new_sequence = True

    def _inspect_target(self, target: Optional[ast.AST], depth: int) -> None:
        """Detect auxiliary growth via writes into a tracked container.

        ``seen[k] = v`` / ``d[k] += 1`` allocate one entry per loop iteration,
        so they are O(N) auxiliary space even though no materialising call is
        present.
        """
        if target is None:
            return
        if isinstance(target, (ast.Tuple, ast.List)):
            for element in target.elts:
                self._inspect_target(element, depth)
            return
        if isinstance(target, ast.Subscript):
            names = _target_names(target.value)
            tracked = any(item in self.containers_created for item in names)
            if depth >= 1 and (tracked or not names):
                self.growth_in_loop = True

    def level(self) -> Tuple[float, int]:
        depth = 0
        if self.new_sequence:
            depth = max(depth, 1)
        if self.growth_in_loop:
            depth = max(depth, 1)
        if self.comprehension_depth > 0:
            depth = max(depth, self.comprehension_depth)
        numeric = level_for_space_depth(depth)
        if self.recursive:
            if self.halving_hint:
                numeric = max(numeric, LEVEL_O_LOG_N)
            else:
                numeric = max(numeric, LEVEL_O_N)
        return numeric, depth


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------
def _find_target(body: Sequence[ast.stmt], target_name: Optional[str]) -> Optional[ast.AST]:
    """Locate the graded function, preferring a method on ``Solution``."""
    classes: List[ast.ClassDef] = []
    functions: List[ast.AST] = []
    for statement in body:
        if isinstance(statement, ast.ClassDef):
            classes.append(statement)
        elif isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef)):
            functions.append(statement)

    if target_name is not None:
        for klass in classes:
            if klass.name == "Solution":
                for item in klass.body:
                    if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)) and item.name == target_name:
                        return item
        for klass in classes:
            for item in klass.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)) and item.name == target_name:
                    return item
        for function in functions:
            if function.name == target_name:
                return function

    for klass in classes:
        if klass.name == "Solution":
            for item in klass.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    return item
    if functions:
        return functions[0]
    return None


def entry_point_function_name(entry_point: Optional[str]) -> Optional[str]:
    """``"Solution().twoSum"`` -> ``"twoSum"``."""
    if not entry_point:
        return None
    text = str(entry_point).strip()
    if "(" in text:
        text = text[text.find("(") + 1 :]
        text = text.replace(")", "")
    text = text.replace("()", "")
    if "." in text:
        text = text.split(".")[-1]
    text = text.strip()
    return text or None


def analyze_student_source(
    source: str,
    entry_point: Optional[str] = None,
) -> StructuralReport:
    """Analyze only the student's own source (never the test driver)."""
    report = StructuralReport()
    report.target_name = entry_point_function_name(entry_point)

    if not source or not source.strip():
        report.with_notes(["empty source"])
        return report

    try:
        module = ast.parse(source)
    except SyntaxError as error:
        report.with_notes(["syntax error: " + str(error.msg)])
        return report

    tracker = _ContainerTracker()
    tracker.visit(module)

    target = _find_target(module.body, report.target_name)
    if target is None:
        report.with_notes(["no target function located"])
        return report

    body = target.body
    target_name = target.name if isinstance(target, (ast.FunctionDef, ast.AsyncFunctionDef)) else None
    report.target_name = target_name or report.target_name

    time_analyzer = _TimeAnalyzer(tracker.hash_names, target_name)
    time_analyzer.run(body)

    report.ok = True
    report.loop_count = time_analyzer.loop_count
    report.max_loop_depth = time_analyzer.max_loop_depth
    # The effective nesting depth is the loop nesting, pushed one level deeper
    # by any membership test that is not backed by a hash container.
    report.max_effective_depth = max(
        time_analyzer.max_loop_depth, time_analyzer.max_effective_depth
    )
    report.comprehension_depth = time_analyzer.comprehension_depth
    report.hash_membership_count = time_analyzer.hash_hits
    report.linear_membership_count = time_analyzer.linear_hits
    report.uses_sort = time_analyzer.uses_sort
    report.self_call_count = time_analyzer.self_calls
    report.recursive = time_analyzer.self_calls > 0

    numeric = level_for_loop_depth(report.max_effective_depth)

    if time_analyzer.uses_sort:
        numeric = max(numeric, LEVEL_O_N_LOG_N)

    if report.recursive:
        if time_analyzer.self_calls >= 2:
            if time_analyzer.halving_hint:
                numeric = max(numeric, LEVEL_O_N_LOG_N)
            else:
                numeric = max(numeric, LEVEL_O_2N)
        else:
            numeric = max(numeric, LEVEL_O_N)

    report.time_numeric = numeric
    report.time_label = label_for_numeric(numeric)

    space_analyzer = _SpaceAnalyzer(
        tracker.containers_created,
        report.recursive,
        report.self_call_count,
        time_analyzer.halving_hint,
    )
    space_analyzer.run(body)
    space_numeric, space_depth = space_analyzer.level()
    report.space_numeric = space_numeric
    report.space_label = label_for_numeric(space_numeric)
    report.space_growth_depth = space_depth

    if time_analyzer.linear_hits > 0:
        report.with_notes(
            [
                "linear membership: "
                + str(time_analyzer.linear_hits)
                + " `in` test(s) on a non-hash container"
            ]
        )
    if time_analyzer.hash_hits > 0:
        report.with_notes(
            [
                "hash membership: "
                + str(time_analyzer.hash_hits)
                + " `in` test(s) resolved to dict/set"
            ]
        )
    if report.recursive:
        report.with_notes(["recursive calls: " + str(report.self_call_count)])
    if report.uses_sort:
        report.with_notes(["comparison sort detected"])

    return report
