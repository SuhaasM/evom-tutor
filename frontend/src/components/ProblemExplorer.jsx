import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2, AlertCircle, ListChecks, ChevronRight } from 'lucide-react'
import { useWorkspace } from '../context/useWorkspace'

const DIFFICULTY_OPTIONS = ['All', 'Easy', 'Medium', 'Hard']

const DIFFICULTY_BADGE = {
  easy: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/30',
  hard: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/30',
}

const BADGE_FALLBACK =
  'bg-slate-500/12 text-light-text-muted dark:text-dark-text-muted border-light-border dark:border-dark-border'

function formatTitle(taskId) {
  if (!taskId) return 'Untitled Problem'
  return String(taskId)
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

// Handles both real arrays and Python-repr strings like "['Array', 'Hash Table']".
function parseTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean)
  }
  if (typeof tags !== 'string') return []
  return tags
    .trim()
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((t) => t.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean)
}

function DifficultyBadge({ difficulty }) {
  const styles = DIFFICULTY_BADGE[(difficulty ?? '').toLowerCase()] ?? BADGE_FALLBACK
  return (
    <span
      className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wide ${styles}`}
    >
      {difficulty ?? 'Unknown'}
    </span>
  )
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2">
      <span className="hidden sm:inline text-[11px] uppercase tracking-wider
                       text-light-text-muted dark:text-dark-text-muted">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 rounded-xl text-sm cursor-pointer
                   bg-light-surface-alt dark:bg-dark-surface-alt
                   border border-light-border dark:border-dark-border
                   text-light-text dark:text-dark-text
                   focus:outline-none focus:ring-2 focus:ring-cyan-vivid/40 focus:border-transparent
                   transition-all duration-200"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function ProblemExplorer({ onSelectProblem }) {
  const { setCode, setActiveProblem } = useWorkspace()

  const [problems, setProblems] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [difficulty, setDifficulty] = useState('All')
  const [topic, setTopic] = useState('All')

  useEffect(() => {
    let active = true
    fetch('/data/problems.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load dataset (HTTP ${res.status})`)
        return res.json()
      })
      .then((data) => {
        if (!active) return
        setProblems(Array.isArray(data) ? data : [])
        setStatus('ready')
      })
      .catch((err) => {
        if (!active) return
        setError(err?.message || 'Failed to load problems.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [])

  const topics = useMemo(() => {
    const unique = new Set()
    problems.forEach((p) => parseTags(p.tags).forEach((t) => unique.add(t)))
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))]
  }, [problems])

  const filtered = useMemo(
    () =>
      problems.filter((p) => {
        const difficultyMatch =
          difficulty === 'All' || (p.difficulty ?? '').toLowerCase() === difficulty.toLowerCase()
        const topicMatch = topic === 'All' || parseTags(p.tags).includes(topic)
        return difficultyMatch && topicMatch
      }),
    [problems, difficulty, topic],
  )

  const handleSelect = (problem) => {
    // The dataset exposes `task_id` but no `title`, so derive a readable one.
    setActiveProblem({ ...problem, title: formatTitle(problem?.task_id) })
    setCode(problem?.starter_code ?? '')
    onSelectProblem?.(problem)
  }

  return (
    <div
      className="flex flex-col h-full min-h-0 w-full rounded-2xl overflow-hidden
                 border border-light-border dark:border-dark-border
                 bg-light-surface dark:bg-dark-surface shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 shrink-0
                      border-b border-light-border dark:border-dark-border
                      bg-gradient-to-r from-sky-soft/10 to-mint-fresh/10
                      dark:from-dark-sky/10 dark:to-dark-mint/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center
                          bg-gradient-to-br from-cyan-vivid to-blue-bright
                          shadow-lg shadow-cyan-vivid/25">
            <ListChecks className="w-5 h-5 text-white" strokeWidth={2.4} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-light-text dark:text-dark-text">
              Problem Library
            </h2>
            <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
              {status === 'ready'
                ? `${filtered.length} of ${problems.length} problems`
                : status === 'error'
                  ? 'Dataset unavailable'
                  : 'Loading dataset…'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <FilterSelect
            label="Difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={DIFFICULTY_OPTIONS}
          />
          <FilterSelect label="Topic" value={topic} onChange={setTopic} options={topics} />
        </div>
      </div>

      <div className="hidden md:grid grid-cols-[56px_1fr_auto_120px] items-center gap-4
                      px-5 py-2.5 shrink-0
                      border-b border-light-border dark:border-dark-border
                      bg-light-surface-alt/50 dark:bg-dark-surface-alt/50
                      text-[11px] font-medium uppercase tracking-wider
                      text-light-text-muted dark:text-dark-text-muted">
        <span>#</span>
        <span>Title</span>
        <span>Topics</span>
        <span className="text-right">Difficulty</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-light-border dark:divide-dark-border">
        {status === 'loading' && (
          <div className="flex items-center justify-center gap-2 py-16
                          text-light-text-muted dark:text-dark-text-muted">
            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.2} />
            <span className="text-sm">Loading dataset…</span>
          </div>
        )}

        {status === 'error' && (
          <div className="flex items-start gap-2 m-4 px-4 py-3 rounded-xl
                          bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300
                          border border-rose-200/60 dark:border-rose-900/40">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" strokeWidth={2.2} />
            <span className="text-sm leading-relaxed">{error}</span>
          </div>
        )}

        {status === 'ready' && filtered.length === 0 && (
          <div className="py-16 text-center text-sm
                          text-light-text-muted dark:text-dark-text-muted">
            No problems match your filters.
          </div>
        )}

        {status === 'ready' &&
          filtered.map((problem, idx) => (
            <motion.button
              key={`${problem.task_id ?? 'problem'}-${idx}`}
              onClick={() => handleSelect(problem)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.01, 0.15) }}
              className="group w-full grid grid-cols-[40px_1fr_auto] md:grid-cols-[56px_1fr_auto_120px]
                         items-center gap-4 px-5 py-3 text-left
                         transition-colors duration-150
                         hover:bg-light-surface-alt dark:hover:bg-dark-surface-alt"
            >
              <span className="text-xs font-mono text-light-text-muted dark:text-dark-text-muted">
                {idx + 1}
              </span>
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-sm font-medium text-light-text dark:text-dark-text">
                  {formatTitle(problem.task_id)}
                </span>
                <ChevronRight
                  className="w-3.5 h-3.5 shrink-0 text-cyan-vivid dark:text-dark-cyan
                             opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                  strokeWidth={2.4}
                />
              </span>
              <span className="hidden md:flex items-center gap-1.5 flex-wrap">
                {parseTags(problem.tags)
                  .slice(0, 3)
                  .map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium
                                 bg-gray-500/10 dark:bg-white/5
                                 text-light-text-muted dark:text-dark-text-muted"
                    >
                      {tag}
                    </span>
                  ))}
              </span>
              <span className="flex justify-end">
                <DifficultyBadge difficulty={problem.difficulty} />
              </span>
            </motion.button>
          ))}
      </div>
    </div>
  )
}
