import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Activity,
  Cpu,
  Database,
  Sparkles,
  BrainCircuit,
  TrendingDown,
  AlertTriangle,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react'

// Sub-millisecond runs round to 0ms — surface the raw microsecond reading instead.
function formatRuntimeLabel(telemetry) {
  const micros = typeof telemetry?.runtimeMicros === 'number' ? telemetry.runtimeMicros : null
  if (micros !== null && micros > 0 && micros < 1000) return `${micros} µs`
  return `${telemetry?.runtimeMs ?? 0}ms`
}

const CODING_TIPS = [
  'Tip: Using a Hash Map reduces lookup time from O(N) to O(1).',
  'Tip: Consider space-time trade-offs when caching intermediate results.',
  'Tip: Bubble Sort is rarely practical — switch to Timsort (sorted()) or QuickSort for N>20.',
  'Tip: Prefer itertools in Python for lazy evaluation and lower memory pressure.',
  'Tip: Early termination in inner loops cuts constant factors dramatically.',
  'Tip: Sort first, then two-pointer — many "pair sum" problems drop from O(N²) to O(N log N).',
  'Tip: Watch for repeated sub-computations — memoize or use dynamic programming.',
  'Tip: A well-named variable is worth 5 lines of comment.',
  'Tip: CPython list access is O(1), but list.pop(0) is O(N). Prefer deque for queues.',
  'Tip: Profile before optimizing — the bottleneck is almost never where you guess.',
]

export default function ExecutionDrawer({
  open,
  onClose,
  highlight: highlightProp = false,
  mode = 'idle',
  onRequestRun,
  telemetry,
  analysis,
  minimized = false,
  onToggleMinimized,
}) {
  const [tipIndex, setTipIndex] = useState(0)
  const [highlightFlash, setHighlightFlash] = useState(0)

  useEffect(() => {
    if (!highlightProp) return
    const runId = window.setTimeout(() => {
      setHighlightFlash((h) => (h === Number(highlightProp) ? h : Number(highlightProp) || (h + 1)))
    }, 0)
    const clearId = window.setTimeout(() => setHighlightFlash(0), 1600)
    return () => {
      window.clearTimeout(runId)
      window.clearTimeout(clearId)
    }
  }, [highlightProp])

  useEffect(() => {
    if (mode !== 'loading') return
    const resetId = window.setTimeout(() => setTipIndex(0), 0)
    const intervalId = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % CODING_TIPS.length)
    }, 1500)
    return () => {
      window.clearTimeout(resetId)
      window.clearInterval(intervalId)
    }
  }, [mode])

  const displayTelemetry = telemetry ?? {
    runtimeMs: 450,
    memoryBytes: 42 * 1024 * 1024,
    cpuTicks: 1_800_000,
    testCases: { total: 47, passed: 47 },
    returnValue: '[[11, 12, 22, 25, 34, 64, 90]]',
  }

  const displayAnalysis = analysis ?? {
    status: 'Sub-optimal',
    timeComplexity: 'O(N²)',
    spaceComplexity: 'O(1) in-place',
    optimalityScore: 52,
    headline: 'Quadratic loops detected on lines 4–8: bubble_sort uses nested for-loops.',
    timeBreakdown: [
      { label: 'Outer loop', note: 'Runs N times (line 4).', weight: 'O(N)' },
      { label: 'Inner loop', note: 'Runs ~N/2 times on average (line 5).', weight: 'O(N)' },
      { label: 'Net', note: 'Loop-nesting multiplies: N × N.', weight: 'O(N²)' },
    ],
    recommendations: [
      'Replace with Python\'s built-in sorted(arr) → Timsort, O(N log N) worst case.',
      'If input is nearly sorted, try a short-circuiting insertion sort for the hot path.',
      'Swap via tuple unpacking is already optimal here — great use of Python semantics.',
    ],
  }

  const statusAccent =
    displayAnalysis.status.toLowerCase().includes('optimal')
      ? { chip: 'bg-mint-fresh/15 text-mint-fresh dark:text-emerald-300 dark:bg-emerald-400/10', bar: 'from-mint-fresh to-emerald-400', icon: CheckCircle2 }
      : displayAnalysis.status.toLowerCase().includes('sub')
        ? { chip: 'bg-amber-400/15 text-amber-500 dark:text-amber-300 dark:bg-amber-300/10', bar: 'from-amber-400 via-orange-400 to-rose-400', icon: AlertTriangle }
        : { chip: 'bg-cyan-vivid/15 text-cyan-vivid dark:text-dark-cyan', bar: 'from-cyan-vivid to-blue-bright', icon: Sparkles }

  const StatusIcon = statusAccent.icon

  const progress =
    mode === 'loading'
      ? null
      : Math.max(0, Math.min(100, Number(displayAnalysis.optimalityScore ?? 0)))

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ y: 520, opacity: 0.2 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 520, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 38, mass: 0.85 }}
          className={`relative mx-auto w-full
                     ${minimized ? 'max-h-[72px] min-h-[64px]' : 'max-h-[460px] min-h-[300px]'}
                     flex flex-col
                     rounded-t-3xl
                     bg-light-surface/95 dark:bg-dark-surface/95
                     backdrop-blur-2xl backdrop-saturate-150
                     border border-b-0 border-light-border/60 dark:border-dark-border/60
                     shadow-[0_-12px_40px_rgba(34,211,238,0.08)] dark:shadow-[0_-16px_56px_rgba(8,145,178,0.2)]
                     ring-1 ring-inset ring-white/60 dark:ring-white/5
                     overflow-hidden`}
        >
          {highlightFlash && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.45, 0] }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0
                         bg-gradient-to-b from-cyan-vivid/35 via-cyan-vivid/10 to-transparent
                         dark:from-dark-cyan/40 dark:via-dark-cyan/10"
            />
          )}

          <div className="relative flex items-center justify-between px-5 pt-3 pb-2
                          border-b border-light-border/40 dark:border-dark-border/40">
            <div className="flex items-center gap-3">
              <button
                onClick={onToggleMinimized}
                className="flex items-center justify-center w-8 h-8 rounded-lg
                           text-light-text-muted dark:text-dark-text-muted
                           hover:bg-light-surface-alt/80 dark:hover:bg-dark-surface-alt/80
                           hover:text-light-text dark:hover:text-dark-text
                           transition-colors"
                aria-label={minimized ? 'Expand analysis panel' : 'Minimize analysis panel'}
                aria-expanded={!minimized}
                title={minimized ? 'Expand analysis panel' : 'Minimize analysis panel'}
              >
                {minimized
                  ? <ChevronUp className="w-4 h-4" strokeWidth={2.4} />
                  : <ChevronDown className="w-4 h-4" strokeWidth={2.4} />}
              </button>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  {mode === 'loading' ? (
                    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em]
                                     text-cyan-vivid dark:text-dark-cyan">
                      <span className="relative flex w-2 h-2">
                        <span className="absolute inline-flex w-full h-full rounded-full bg-cyan-vivid dark:bg-dark-cyan opacity-70 animate-ping" />
                        <span className="relative inline-flex w-2 h-2 rounded-full bg-cyan-vivid dark:bg-dark-cyan" />
                      </span>
                      Evaluating
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em]
                                     text-light-text dark:text-dark-text">
                      <span className="inline-flex w-2 h-2 rounded-full bg-mint-fresh shadow-[0_0_8px_rgba(74,222,128,0.6)]" />
                      Analysis Complete
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.12em]
                                   ${statusAccent.chip}`}>
                    <StatusIcon className="w-3 h-3" strokeWidth={2.4} />
                    {mode === 'loading'
                      ? 'Actor-Critic Model'
                      : `${displayAnalysis.status} · ${displayAnalysis.timeComplexity}`}
                  </span>
                </div>
                <span className="text-[11px] text-light-text-muted dark:text-dark-text-muted mt-0.5">
                  EVOM Execution Engine · deterministic sandboxed feedback
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {onRequestRun && (
                <button
                  onClick={onRequestRun}
                  disabled={mode === 'loading'}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold
                              bg-gradient-to-r from-cyan-vivid to-blue-bright
                              dark:from-dark-cyan dark:to-dark-blue
                              text-white
                              shadow-sm shadow-cyan-vivid/25
                              hover:brightness-110 transition-all
                              ${mode === 'loading' ? 'opacity-60 cursor-wait' : ''}`}
                >
                  <ChevronUp className="w-3.5 h-3.5" strokeWidth={2.2} />
                  Re-run
                </button>
              )}
              <button
                onClick={onClose}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg
                           text-light-text-muted dark:text-dark-text-muted
                           hover:bg-light-surface-alt/80 dark:hover:bg-dark-surface-alt/80
                           hover:text-light-text dark:hover:text-dark-text
                           transition-colors"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {!minimized && <div className="relative flex-1 overflow-y-auto px-5 py-4">
            {mode === 'loading' ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-5">
                <div className="relative w-20 h-20">
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, rgba(34,211,238,0) 0%, #22d3ee 45%, #3b82f6 75%, rgba(34,211,238,0) 100%)',
                      maskImage: 'radial-gradient(circle, transparent 60%, black 61%)',
                      WebkitMaskImage: 'radial-gradient(circle, transparent 60%, black 61%)',
                    }}
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                  />
                  <motion.div
                    className="absolute inset-0 rounded-full opacity-60"
                    style={{
                      background:
                        'conic-gradient(from 120deg, rgba(74,222,128,0) 0%, #4ade80 40%, #22d3ee 80%, rgba(74,222,128,0) 100%)',
                      maskImage: 'radial-gradient(circle, transparent 64%, black 65%)',
                      WebkitMaskImage: 'radial-gradient(circle, transparent 64%, black 65%)',
                    }}
                    animate={{ rotate: -360 }}
                    transition={{ duration: 1.9, repeat: Infinity, ease: 'linear' }}
                  />
                  <div className="absolute inset-[10px] rounded-full
                                  flex items-center justify-center
                                  bg-light-surface dark:bg-dark-surface
                                  border border-light-border/60 dark:border-dark-border/60
                                  shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]
                                  dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                    <BrainCircuit className="w-7 h-7 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.1} />
                  </div>
                </div>

                <div className="space-y-1.5 max-w-md">
                  <p className="text-sm font-semibold tracking-tight
                                text-light-text dark:text-dark-text">
                    Evaluating via PyTorch Actor-Critic Model…
                  </p>
                  <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
                    Fusing execution telemetry with value-estimator weights to produce optimization guidance.
                  </p>
                </div>

                <div className="w-full max-w-md">
                  <div className="h-1.5 w-full rounded-full
                                  bg-light-surface-alt dark:bg-dark-surface-alt
                                  overflow-hidden">
                    <motion.div
                      className="h-full rounded-full
                                 bg-gradient-to-r from-cyan-vivid via-sky-soft to-blue-bright
                                 dark:from-dark-cyan via-sky-400/80 dark:to-dark-blue"
                      initial={{ x: '-60%', width: '55%' }}
                      animate={{ x: '110%', width: '40%' }}
                      transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={tipIndex}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="max-w-md flex items-start gap-3 px-3.5 py-3 rounded-2xl
                               bg-gradient-to-br from-cyan-vivid/8 via-white/0 to-blue-bright/8
                               dark:from-dark-cyan/10 dark:via-transparent dark:to-dark-blue/10
                               border border-cyan-vivid/20 dark:border-dark-cyan/20"
                  >
                    <Lightbulb className="w-4 h-4 mt-0.5 shrink-0 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                    <p className="text-[12px] leading-relaxed font-medium
                                  text-light-text dark:text-dark-text">
                      {CODING_TIPS[tipIndex]}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <section className="lg:col-span-5 space-y-3">
                  <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]
                                 text-light-text-muted dark:text-dark-text-muted">
                    <Activity className="w-3.5 h-3.5 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                    Live Telemetry
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <TelemetryCard Icon={Activity} label="Runtime" value={formatRuntimeLabel(displayTelemetry)} accent="cyan" />
                    <TelemetryCard Icon={Database} label="Memory" value={`${Math.round(displayTelemetry.memoryBytes / 1024 / 1024)}MB`} accent="sky" />
                    <TelemetryCard Icon={Cpu} label="CPU Ticks" value={displayTelemetry.cpuTicks.toLocaleString()} accent="mint" />
                    <TelemetryCard
                      Icon={CheckCircle2}
                      label="Tests"
                      value={`${displayTelemetry.testCases.passed}/${displayTelemetry.testCases.total}`}
                      accent={displayTelemetry.testCases.passed === displayTelemetry.testCases.total ? 'mint' : 'rose'}
                    />
                  </div>

                  <div className="p-3.5 rounded-2xl
                                  bg-light-surface-alt/70 dark:bg-dark-surface-alt/70
                                  border border-light-border/50 dark:border-dark-border/50">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.13em]
                                    text-light-text-muted dark:text-dark-text-muted">
                        Optimality Score
                      </p>
                      <p className="text-xs font-bold tabular-nums
                                    text-light-text dark:text-dark-text">
                        {progress}%
                      </p>
                    </div>
                    <div className="h-2 w-full rounded-full bg-light-bg dark:bg-dark-bg overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.9, ease: 'easeOut', delay: 0.1 }}
                        className={`h-full rounded-full bg-gradient-to-r ${statusAccent.bar}`}
                      />
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-light-text-muted dark:text-dark-text-muted">
                      {displayAnalysis.headline}
                    </p>
                  </div>
                </section>

                <section className="lg:col-span-7 space-y-3.5">
                  {displayAnalysis.status === 'FAILED' ? (
                    <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center p-6
                                    bg-rose-500/5 dark:bg-rose-500/10 rounded-2xl border border-rose-500/20">
                      <AlertTriangle className="w-8 h-8 text-rose-500 mb-3" strokeWidth={2} />
                      <p className="text-sm font-semibold text-light-text dark:text-dark-text mb-1">
                        Execution failed
                      </p>
                      <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
                        Fix syntax or runtime errors to view algorithmic analysis.
                      </p>
                      {displayTelemetry.errorMessage && (
                        <pre className="text-xs text-red-100 mt-2 p-3 bg-red-950/60 rounded-md overflow-x-auto whitespace-pre-wrap">
                          {displayTelemetry.errorMessage}
                        </pre>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <ComplexityCard
                          label="Time Complexity"
                          value={displayAnalysis.timeComplexity}
                          badge={
                            displayAnalysis.timeComplexity?.includes('2') || displayAnalysis.timeComplexity?.includes('²')
                              ? 'Sub-optimal'
                              : 'Good'
                          }
                          tone={
                            displayAnalysis.timeComplexity?.includes('2') || displayAnalysis.timeComplexity?.includes('²')
                              ? 'warm'
                              : 'cool'
                          }
                        />
                        <ComplexityCard
                          label="Space Complexity"
                          value={displayAnalysis.spaceComplexity}
                          badge="Good"
                          tone="cool"
                        />
                      </div>

                      <div className="p-4 rounded-2xl
                                      bg-light-surface-alt/60 dark:bg-dark-surface-alt/60
                                      border border-light-border/50 dark:border-dark-border/50">
                        <h4 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]
                                       text-light-text-muted dark:text-dark-text-muted mb-2.5">
                          <TrendingDown className="w-3.5 h-3.5 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                          Time Complexity Breakdown
                        </h4>
                        <ul className="space-y-2">
                          {displayAnalysis.timeBreakdown.map((row, i) => {
                            const widthPct = 40 + ((i * 137 + row.label.length * 17) % 56)
                            return (
                              <li
                                key={row.label}
                                className="grid grid-cols-[92px_1fr_auto] items-center gap-3
                                           px-2.5 py-2 rounded-xl
                                           hover:bg-light-surface/80 dark:hover:bg-dark-surface/80
                                           transition-colors"
                              >
                                <span className="text-xs font-bold text-cyan-vivid dark:text-dark-cyan">
                                  {row.weight}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-light-text dark:text-dark-text">
                                    {row.label}
                                  </p>
                                  <p className="text-[11px] text-light-text-muted dark:text-dark-text-muted truncate">
                                    {row.note}
                                  </p>
                                </div>
                                <div className="w-16 h-1.5 rounded-full bg-light-bg dark:bg-dark-bg overflow-hidden">
                                  <div className="h-full rounded-full
                                                  bg-gradient-to-r from-cyan-vivid to-blue-bright
                                                  dark:from-dark-cyan dark:to-dark-blue"
                                       style={{ width: `${widthPct}%` }} />
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl
                                      bg-gradient-to-br from-cyan-vivid/8 via-transparent to-blue-bright/8
                                      dark:from-dark-cyan/10 dark:via-transparent dark:to-dark-blue/10
                                      border border-cyan-vivid/20 dark:border-dark-cyan/20">
                        <h4 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]
                                       text-cyan-vivid dark:text-dark-cyan mb-2.5">
                          <Sparkles className="w-3.5 h-3.5" strokeWidth={2.2} />
                          Actor-Critic Recommendations
                        </h4>
                        <ul className="space-y-2">
                          {displayAnalysis.recommendations.map((rec, i) => (
                            <li key={rec} className="flex items-start gap-2.5">
                              <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full
                                               text-[10px] font-bold tabular-nums
                                               bg-cyan-vivid/15 text-cyan-vivid
                                               dark:bg-dark-cyan/20 dark:text-dark-cyan
                                               ring-1 ring-cyan-vivid/25 dark:ring-dark-cyan/30">
                                {i + 1}
                              </span>
                              <p className="text-xs leading-relaxed font-medium
                                            text-light-text dark:text-dark-text">
                                {rec}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </section>
              </div>
            )}
          </div>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function TelemetryCard({ Icon, label, value, accent = 'cyan' }) {
  const accents = {
    cyan: 'from-cyan-vivid/15 to-cyan-vivid/5 text-cyan-vivid dark:text-dark-cyan ring-cyan-vivid/20 dark:ring-dark-cyan/25',
    sky: 'from-sky-500/15 to-sky-500/5 text-sky-600 dark:text-sky-300 ring-sky-500/20',
    mint: 'from-mint-fresh/15 to-mint-fresh/5 text-emerald-600 dark:text-emerald-300 ring-mint-fresh/25',
    rose: 'from-rose-400/15 to-rose-400/5 text-rose-500 dark:text-rose-300 ring-rose-400/20',
  }[accent]
  return (
    <div className="relative p-3 rounded-2xl
                    bg-light-surface/80 dark:bg-dark-surface/80
                    border border-light-border/50 dark:border-dark-border/50
                    shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-between mb-1.5">
        <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg
                         bg-gradient-to-br ${accents} ring-1`}>
          <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em]
                         text-light-text-muted dark:text-dark-text-muted">
          {label}
        </span>
      </div>
      <p className="text-lg font-bold tabular-nums tracking-tight
                    text-light-text dark:text-dark-text">
        {value}
      </p>
    </div>
  )
}

function ComplexityCard({ label, value, badge, tone = 'cool' }) {
  const toneClasses =
    tone === 'warm'
      ? 'bg-gradient-to-br from-amber-400/10 via-transparent to-rose-400/10 dark:from-amber-300/10 dark:to-rose-400/10 border-amber-400/20 dark:border-amber-300/20'
      : 'bg-gradient-to-br from-cyan-vivid/10 via-transparent to-blue-bright/10 dark:from-dark-cyan/10 dark:to-dark-blue/10 border-cyan-vivid/20 dark:border-dark-cyan/20'
  const badgeTone =
    tone === 'warm'
      ? 'bg-amber-400/15 text-amber-500 dark:text-amber-300 dark:bg-amber-300/10'
      : 'bg-mint-fresh/15 text-emerald-600 dark:text-emerald-300 dark:bg-emerald-400/10'
  return (
    <div className={`relative p-3.5 rounded-2xl ${toneClasses} border`}>
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em]
                      text-light-text-muted dark:text-dark-text-muted">
          {label}
        </p>
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full
                         text-[9px] font-bold uppercase tracking-[0.12em] ${badgeTone}`}>
          {badge}
        </span>
      </div>
      <p className="text-xl font-black tracking-tight font-mono
                    text-light-text dark:text-dark-text">
        {value}
      </p>
    </div>
  )
}
