import { useCallback, useEffect, useImperativeHandle, forwardRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Code2, Box, BookOpen, ChevronDown } from 'lucide-react'
import CodeEditor from './CodeEditor'
import Canvas3D from './Canvas3D'
import ExecutionDrawer from './ExecutionDrawer'
import { useWorkspace } from '../context/useWorkspace'
import { executeCode, extractApiMessage } from '../services/api'

const TABS = [
  { id: 'editor', label: 'Code Editor', Icon: Code2 },
  { id: 'visualizer', label: '3D Visualizer', Icon: Box },
]

// Maps the RL "numeric" complexity value back to a clean Big-O label.
const COMPLEXITY_BY_NUMERIC = {
  1: 'O(1)',
  1.5: 'O(log N)',
  2: 'O(N)',
  2.5: 'O(N log N)',
  3: 'O(N^2)',
  4: 'O(N^3)',
  5: 'O(N^4)',
  6: 'O(2^N)',
  7: 'O(N!)',
}

// The backend appends " [numeric: X]" and may return a bare "None" label when AST
// parsing fails — turn both back into a professional, human-readable string.
function formatComplexity(raw) {
  if (raw === null || raw === undefined) return '—'
  const text = String(raw)
  const numericMatch = text.match(/numeric:\s*(-?\d+(?:\.\d+)?)/i)
  const numeric = numericMatch ? parseFloat(numericMatch[1]) : null
  const label = text.replace(/\s*\[numeric:\s*-?\d+(?:\.\d+)?\]\s*/i, '').trim()

  if (label.length > 0 && !/^none$/i.test(label)) return label
  if (numeric === null) return 'Unknown'

  const keys = Object.keys(COMPLEXITY_BY_NUMERIC).map(Number)
  const nearest = keys.reduce((a, b) => (Math.abs(b - numeric) < Math.abs(a - numeric) ? b : a))
  return COMPLEXITY_BY_NUMERIC[nearest]
}

// Section markers consumed by the ai-engine `split_sections()` parser. They let
// the backend isolate the student's own source from the shims and the dataset's
// test driver, so AST analysis never sees (or penalizes) injected code.
const SECTION = {
  studentBegin: '# @@EVOM_STUDENT_BEGIN@@',
  studentEnd: '# @@EVOM_STUDENT_END@@',
  testBegin: '# @@EVOM_TEST_BEGIN@@',
  testEnd: '# @@EVOM_TEST_END@@',
  entryBegin: '# @@EVOM_ENTRY_BEGIN@@',
  entryEnd: '# @@EVOM_ENTRY_END@@',
}

const LEETCODE_SHIM = `
import collections, itertools, math, heapq, bisect, functools
from typing import *

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def list_node(lst):
    if not lst: return None
    dummy = ListNode()
    curr = dummy
    for val in lst:
        curr.next = ListNode(val)
        curr = curr.next
    return dummy.next

def is_same_list(l1, l2):
    while l1 and l2:
        if l1.val != l2.val: return False
        l1, l2 = l1.next, l2.next
    return l1 is None and l2 is None

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
    
def tree_node(values):
    if not values: return None
    root = TreeNode(values[0])
    queue = [root]
    i = 1
    while queue and i < len(values):
        node = queue.pop(0)
        if i < len(values) and values[i] is not None:
            node.left = TreeNode(values[i])
            queue.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = TreeNode(values[i])
            queue.append(node.right)
        i += 1
    return root

def is_same_tree(p, q):
    if not p and not q: return True
    if not p or not q or p.val != q.val: return False
    return is_same_tree(p.left, q.left) and is_same_tree(p.right, q.right)
`;

// LeetCode starter templates only declare the class/function, so nothing executes.
// Wrap the payload in the shims + marker-delimited sections; the backend probe
// injects the test driver and instrumented entry-point invocation itself.
function buildExecutableSource(source, problem) {
  // Preamble = imports + shims (kept outside the student markers so the AST
  // analyzer never counts the shim helper's own `while`/`for` loops).
  let finalCode = `${LEETCODE_SHIM}\n`;
  finalCode += `\n${SECTION.studentBegin}\n${source}\n${SECTION.studentEnd}\n`;

  if (problem && problem.test && problem.entry_point) {
    finalCode += `\n${SECTION.testBegin}\n${problem.test}\n${SECTION.testEnd}\n`;
    finalCode += `\n${SECTION.entryBegin}\n${problem.entry_point}\n${SECTION.entryEnd}\n`;
  }
  return finalCode;
}

function ProblemDetails({ problem, open, onToggle }) {
  return (
    <div className="shrink-0 rounded-xl overflow-hidden
                    border border-light-border dark:border-dark-border
                    bg-light-surface-alt/60 dark:bg-dark-surface-alt/60">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left
                   hover:bg-gray-500/5 transition-colors duration-150"
      >
        <span className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 shrink-0 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.3} />
          <span className="truncate text-sm font-semibold text-light-text dark:text-dark-text">
            {problem.title}
          </span>
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="shrink-0 text-light-text-muted dark:text-dark-text-muted"
        >
          <ChevronDown className="w-4 h-4" strokeWidth={2.3} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="problem-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <p className="px-3.5 pb-3 max-h-44 overflow-y-auto
                          text-xs leading-relaxed whitespace-pre-wrap
                          text-light-text-muted dark:text-dark-text-muted">
              {problem.problem_description ?? 'No description available.'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const WorkspacePanel = forwardRef(function WorkspacePanel(
  { drawerOpen, setDrawerOpen, drawerMode, setDrawerMode, drawHighlight, setDrawHighlight, onDrawerTriggerRun },
  ref,
) {
  const {
    code,
    telemetry,
    setTelemetry,
    analysis,
    setAnalysis,
    setTotalScore,
    activeProblem,
  } = useWorkspace()

  const [activeTab, setActiveTab] = useState('editor')
  const [problemOpen, setProblemOpen] = useState(true)
  const [drawerMinimized, setDrawerMinimized] = useState(false)
  const [, forceEditorRefresh] = useState(0)

  useImperativeHandle(ref, () => ({
    scrollIntoWorkspace: () => {
      const el = document.getElementById('evom-workspace-panel')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },
    triggerHighlight: () => {
      setDrawerMinimized(false)
      if (drawerMode === 'idle') {
        setDrawerOpen(true)
      }
      if (setDrawHighlight) setDrawHighlight((h) => h + 1)
    },
  }), [drawerMode, setDrawerOpen, setDrawHighlight])

  const runSequence = useCallback(async (payload) => {
    const currentCode = payload?.code ?? code ?? ''
    const codeToRun = buildExecutableSource(currentCode, activeProblem)
    if (setDrawerOpen) setDrawerOpen(true)
    setDrawerMinimized(false)
    if (setDrawerMode) setDrawerMode('loading')
    setAnalysis(null)
    setTelemetry(null)
    forceEditorRefresh((n) => n + 1)
    console.log("--- INJECTED PYTHON CODE ---", codeToRun)
    try {
      const result = await executeCode({
        language: 'python',
        code: codeToRun,
        filename: 'main.py',
        stdin: '',
      })
      console.log("--- EXECUTION RESULT ---", result)
      setTelemetry({
        runtimeMicros: typeof result?.cpuTimeMicros === 'number' ? result.cpuTimeMicros : 0,
        runtimeMs:
          typeof result?.cpuTimeMicros === 'number'
            ? Math.round(result.cpuTimeMicros / 1000)
            : result?.cpuTimeMicros ?? 0,
        cpuTicks: result?.cpuTimeMicros ?? 0,
        memoryBytes: result?.memoryBytesUsed ?? 0,
        testCases: {
          total: result?.totalTestCases ?? 0,
          passed: result?.passedTestCases ?? 0,
        },
        returnValue: result?.executionOutput ?? result?.actualOutput ?? '',
        exitCode: result?.exitCode ?? null,
        errorMessage: result?.errorMessage ?? null,
        optimizationScore: result?.optimizationScore ?? null,
        efficiencyRating: result?.efficiencyRating ?? null,
        pointsAwarded: result?.pointsAwarded ?? null,
      })
      const recommendations =
        typeof result?.aiGuidance === 'string' && result.aiGuidance.trim().length > 0
          ? result.aiGuidance
              .split('\n')
              .map((l) => l.trim())
              .filter((l) => l.length > 0)
          : []
      
      const isFailed = result?.status === 'FAILED'
      const timeComplexity = isFailed ? null : formatComplexity(result?.timeComplexity)
      const spaceComplexity = isFailed ? null : formatComplexity(result?.spaceComplexity)
      
      setAnalysis({
        status: result?.status ?? 'Evaluated',
        timeComplexity,
        spaceComplexity,
        optimalityScore:
          typeof result?.optimizationScore === 'number'
            ? Math.round(result.optimizationScore)
            : 0,
        headline: result?.feedbackSummary ?? 'Execution feedback available.',
        aiGuidance: result?.aiGuidance ?? null,
        recommendations: isFailed ? [] : recommendations,
        timeBreakdown:
          !isFailed && (result?.timeComplexity || result?.spaceComplexity)
            ? [
                result.timeComplexity
                  ? {
                      label: 'Time complexity',
                      note:
                        'Big-O asymptotic classification produced by the harness + RL policy numeric.',
                      weight: timeComplexity,
                    }
                  : null,
                result.spaceComplexity
                  ? {
                      label: 'Space complexity',
                      note:
                        'Peak memory footprint classification relative to input size.',
                      weight: spaceComplexity,
                    }
                  : null,
              ].filter(Boolean)
            : [],
      })
      if (typeof result?.pointsAwarded === 'number') {
        setTotalScore((prev) => prev + result.pointsAwarded)
      }
      if (setDrawerMode) setDrawerMode('results')
    } catch (err) {
      console.error('[EVOM] runSequence executeCode failed:', err)
      const msg = extractApiMessage(err, 'Execution failed — sandbox unreachable.')
      setTelemetry({
        runtimeMicros: 0,
        runtimeMs: 0,
        cpuTicks: 0,
        memoryBytes: 0,
        testCases: { total: 0, passed: 0 },
        returnValue: '',
        errorMessage: msg,
      })
      setAnalysis({
        status: 'Error',
        timeComplexity: '—',
        spaceComplexity: '—',
        optimalityScore: 0,
        headline: msg,
        recommendations: [
          'Check that the FastAPI AI Engine is running on http://localhost:8000.',
          'Confirm Docker Desktop is started and the sandbox image built.',
          'Inspect the browser Network tab for the /api/execute request.',
        ],
        timeBreakdown: [],
      })
      if (setDrawerMode) setDrawerMode('results')
    }
  }, [setDrawerOpen, setDrawerMode, code, activeProblem, setTelemetry, setAnalysis, setTotalScore])

  useEffect(() => {
    if (!onDrawerTriggerRun || !onDrawerTriggerRun.id) return
    runSequence(onDrawerTriggerRun.payload ?? {})
  }, [onDrawerTriggerRun, runSequence])

  const drawerOpenEffective = !!drawerOpen

  return (
    <motion.div
      id="evom-workspace-panel"
      className="flex flex-col h-full w-full
                 bg-light-surface dark:bg-dark-surface
                 border border-light-border dark:border-dark-border
                 rounded-2xl overflow-hidden shadow-lg
                 relative"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1], delay: 0.2 }}
    >
      <div className="flex items-center justify-between px-3 py-2.5
                      border-b border-light-border dark:border-dark-border
                      bg-light-surface-alt/60 dark:bg-dark-surface-alt/60
                      backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-xl
                        bg-gray-warm/60 dark:bg-dark-bg/50
                        border border-light-border/50 dark:border-dark-border/50">
          {TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-lg
                           text-sm font-medium
                           transition-all duration-200
                           focus:outline-none focus:ring-2 focus:ring-cyan-vivid/40
                           ${isActive
                             ? 'text-light-text dark:text-dark-text'
                             : 'text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text'
                           }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-workspace-tab"
                    className="absolute inset-0 rounded-lg
                               bg-light-surface dark:bg-dark-surface
                               shadow-[0_1px_3px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.06)]
                               dark:shadow-[0_1px_3px_rgba(0,0,0,0.3),0_1px_2px_rgba(0,0,0,0.2)]
                               border border-light-border dark:border-dark-border"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 500, damping: 38, mass: 0.7 }}
                    style={{ zIndex: -1 }}
                  />
                )}
                <Icon
                  className={`w-4 h-4 transition-colors duration-200
                    ${isActive ? 'text-cyan-vivid dark:text-dark-cyan' : ''}`}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 pr-2 text-xs text-light-text-muted dark:text-dark-text-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-mint-fresh animate-pulse" />
          {activeTab === 'editor' ? 'Ready to compile' : 'Memory visualizer'}
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden p-4
                      bg-light-bg/40 dark:bg-dark-bg/20 min-h-0">
        {activeTab === 'editor' ? (
          <div className="flex flex-col h-full min-h-0 gap-3">
            {activeProblem && (
              <ProblemDetails
                problem={activeProblem}
                open={problemOpen}
                onToggle={() => setProblemOpen((v) => !v)}
              />
            )}
            <div className="flex-1 min-h-0">
              <CodeEditor onRun={runSequence} />
            </div>
          </div>
        ) : (
          <Canvas3D analysis={analysis} />
        )}
      </div>

      {drawerOpenEffective && (
        <div className="shrink-0 z-10
                        border-t border-light-border/50 dark:border-dark-border/50
                        bg-light-bg/60 dark:bg-dark-bg/40">
          <ExecutionDrawer
            open
            onClose={() => setDrawerOpen(false)}
            highlight={drawHighlight}
            mode={drawerMode}
            onRequestRun={() => runSequence({})}
            telemetry={telemetry}
            analysis={analysis}
            minimized={drawerMinimized}
            onToggleMinimized={() => setDrawerMinimized((value) => !value)}
          />
        </div>
      )}
    </motion.div>
  )
})

export default WorkspacePanel
