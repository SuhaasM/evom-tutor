import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ArrowLeft,
  ChevronRight,
  Search,
  Server,
  FileCode,
  Wifi,
  Package,
  FileText,
  Cpu,
  Gauge,
  Sparkles,
} from 'lucide-react'
import { useTheme } from '../context/useTheme'

const sections = {
  Documentation: [
    { key: 'getting-started', label: 'Getting Started', Icon: Sparkles },
    { key: 'user-guide', label: 'User Guide', Icon: BookOpen },
    { key: 'algorithms', label: 'Algorithms', Icon: Cpu },
    { key: 'changelog', label: 'Changelog', Icon: FileText },
  ],
  API: [
    { key: 'rest-endpoints', label: 'REST Endpoints', Icon: Server },
    { key: 'websocket-streams', label: 'WebSocket Streams', Icon: Wifi },
    { key: 'sandbox-spec', label: 'Sandbox Spec', Icon: FileCode },
    { key: 'sdk-examples', label: 'SDK Examples', Icon: Package },
  ],
}

const content = {
  'getting-started': {
    title: 'Getting Started',
    subtitle: 'Set up your environment and run your first optimization in under five minutes.',
    body: [
      'EVOM Tutor evaluates every submission against deterministic execution traces produced by our Python FastAPI Docker sandbox. Before your first run, ensure you have the frontend dev server running and that the Spring Boot dispatcher can reach the sandbox on the configured port.',
      'To try a first experiment, open the Workspace and paste the default Bubble Sort template into main.py. Click "Run" — within a few seconds the Socratic AI Tutor will ask you a targeted question about the algorithm\'s asymptotic time complexity.',
    ],
  },
  'user-guide': {
    title: 'User Guide',
    subtitle: 'A walkthrough of the dashboard, telemetry, and Socratic dialogue features.',
    body: [
      'The dashboard is organized into three panels: telemetry stats (top), the AI tutor conversation (left), and the Python workspace with live execution output (right). Every click of Run triggers the three-tier pipeline.',
      'Use the Theme toggle in the top-right to swap between light and dark palettes. Link previews for documentation are anchored on the footer of every page.',
    ],
  },
  algorithms: {
    title: 'Algorithms',
    subtitle: 'The catalog of algorithm families supported for analysis and tutoring.',
    body: [
      'Sorting: Bubble, Insertion, Selection, Merge, Quick, Heap, Counting, Radix, Bucket.',
      'Graphs: BFS, DFS, Dijkstra, Bellman-Ford, Floyd-Warshall, Kruskal, Prim.',
      'Dynamic Programming: LCS, LIS, Knapsack, Matrix Chain, Edit Distance, Coin Change.',
      'Strings: KMP, Rabin-Karp, Z-algorithm, Suffix Arrays.',
      'Numerical: Karatsuba, FFT, Sieve of Eratosthenes, Matrix exponentiation.',
    ],
  },
  changelog: {
    title: 'Changelog',
    subtitle: 'v1.0.0-dev · Release notes for the current prototype.',
    body: [
      '2026-09-21 · Phase 1: Routing, global Layout, Navbar, Footer, Landing placeholders, Dashboard shell.',
      '2026-09-21 · Phase 2: 3D R3F hero background, scroll reveals, Docs + Legal pages, Footer link routing.',
      '2026-09-21 · Phase 3: Glass-morphism Auth flow with Sign In / Create Account tabs and loading states.',
      'Upcoming: Real Spring Boot dispatcher, PyTorch Actor-Critic feedback loop, per-user progress tracking.',
    ],
  },
  'rest-endpoints': {
    title: 'REST Endpoints',
    subtitle: 'Synchronous HTTP surface for submitting code and retrieving historic runs.',
    body: [
      'POST   /api/v1/submissions       → Queue a Python submission for evaluation.',
      'GET    /api/v1/submissions/:id   → Fetch telemetry, complexity, and tutor hints.',
      'GET    /api/v1/users/:id/runs    → Paginated list of runs for a given user.',
      'POST   /api/v1/auth/token        → Exchange credentials for a JWT session cookie.',
      'All endpoints accept and emit application/json. Rate limits are 120 req/min for anonymous traffic.',
    ],
  },
  'websocket-streams': {
    title: 'WebSocket Streams',
    subtitle: 'Real-time telemetry channels for CPU, memory, and Socratic dialogue events.',
    body: [
      'Connect to /ws/v1/telemetry/:runId to receive a frame-by-frame trace of instruction counts and peak memory deltas.',
      'Connect to /ws/v1/tutor/:runId to stream the Socratic turn-by-turn conversation as the Actor-Critic engine produces critiques and questions.',
      'All frames are JSON with a monotonically increasing sequence number for client-side reordering.',
    ],
  },
  'sandbox-spec': {
    title: 'Sandbox Spec',
    subtitle: 'The Docker-based Python execution sandbox — input, output, and security guarantees.',
    body: [
      'Image: python:3.12-slim with read-only FS except for an isolated /tmp workspace directory.',
      'Resources per run: 1 vCPU, 512 MB memory, 4 s wall-clock budget, no outbound networking.',
      'stdin is delivered as UTF-8 bytes, stdout + stderr are captured together with wall time, peak RSS, and syscall counts.',
      'Complexity analysis is derived from execution traces rather than static AST heuristics, guaranteeing deterministic feedback.',
    ],
  },
  'sdk-examples': {
    title: 'SDK Examples',
    subtitle: 'Language bindings and example integrations for EVOM Tutor.',
    body: [
      'Python SDK: pip install evom-tutor and call evom.submit(code) to run against the sandbox.',
      'Node.js SDK: npm i @evom/sdk — exposes Client and TelemetryStream primitives.',
      'Java bindings: Published to Maven Central as ai.evom:evom-client:1.0.0 — mirrors the Spring Boot dispatcher types.',
      'Every SDK ships with sample Bubble Sort, Merge Sort, and Dijkstra submissions to validate setup.',
    ],
  },
}

function hashToKey() {
  const key = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
  return key || 'getting-started'
}

export default function Docs() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const location = useLocation()
  const navigate = useNavigate()
  const [active, setActive] = useState(() => hashToKey())
  const [query, setQuery] = useState('')

  const onPick = (key) => {
    setActive(key)
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `${location.pathname}#${key}`)
    }
  }

  const current = content[active] || content['getting-started']

  const sidebarBg =
    'bg-light-surface/75 dark:bg-dark-surface/75 backdrop-blur-xl border-light-border/60 dark:border-dark-border/60'
  const panelBg =
    'bg-light-surface/70 dark:bg-dark-surface/70 backdrop-blur-xl border-light-border/60 dark:border-dark-border/60'

  return (
    <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <motion.div
          className="absolute -top-32 left-1/3 w-[520px] h-[520px] rounded-full blur-3xl opacity-25"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(79,175,212,0.4) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(120,192,224,0.3) 0%, transparent 60%)',
          }}
          animate={{ x: [0, 20, 0], y: [0, 15, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-0 right-1/4 w-[520px] h-[520px] rounded-full blur-3xl opacity-18"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(127,196,154,0.3) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(179,222,193,0.3) 0%, transparent 60%)',
          }}
          animate={{ x: [0, -20, 0], y: [0, -15, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
      </div>

      <div className="mb-6">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm text-light-text-muted dark:text-dark-text-muted hover:text-cyan-vivid dark:hover:text-dark-cyan transition-colors"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={2} />
          Go back
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center
                          bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                          shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                          ring-1 ring-white/20 dark:ring-white/5">
            <BookOpen className="w-6 h-6 text-white" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight
                           bg-gradient-to-r from-light-text via-cyan-vivid to-blue-bright
                           dark:from-dark-text dark:via-dark-cyan dark:to-dark-blue
                           bg-clip-text text-transparent">
              Documentation & API
            </h1>
            <p className="text-sm text-light-text-muted dark:text-dark-text-muted">
              Explore the guides, endpoints, and sandbox specification.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5 lg:gap-6">
          <aside className={`rounded-3xl border shadow-sm ${sidebarBg} p-4 h-fit lg:sticky lg:top-28`}>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-light-text-muted dark:text-dark-text-muted" strokeWidth={2} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search docs…"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm
                           bg-light-bg/70 dark:bg-dark-bg/70
                           border border-light-border/60 dark:border-dark-border/60
                           text-light-text dark:text-dark-text
                           placeholder:text-light-text-muted dark:placeholder:text-dark-text-muted
                           focus:outline-none focus:ring-2 focus:ring-cyan-vivid/25 dark:focus:ring-dark-cyan/25
                           focus:border-cyan-vivid/40 dark:focus:border-dark-cyan/40
                           transition-all duration-200"
              />
            </div>

            {Object.entries(sections).map(([group, items]) => (
              <div key={group} className="mb-4 last:mb-1">
                <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]
                                text-light-text-muted/80 dark:text-dark-text-muted/80">
                  {group}
                </div>
                <ul className="space-y-0.5">
                  {items
                    .filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()))
                    .map(({ key, label, Icon }) => {
                      const selected = active === key
                      return (
                        <li key={key}>
                          <button
                            onClick={() => onPick(key)}
                            className={`group relative w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-sm transition-all duration-200
                              ${selected
                                ? 'text-cyan-vivid dark:text-dark-cyan bg-cyan-vivid/10 dark:bg-dark-cyan/10'
                                : 'text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text hover:bg-light-surface-alt/60 dark:hover:bg-dark-surface-alt/60'
                              }`}
                          >
                            <span className="flex items-center gap-2">
                              <Icon className="w-4 h-4" strokeWidth={2} />
                              {label}
                            </span>
                            <ChevronRight
                              className={`w-4 h-4 transition-all duration-200 ${selected ? 'text-cyan-vivid dark:text-dark-cyan translate-x-0' : 'opacity-0 -translate-x-1 group-hover:opacity-70 group-hover:translate-x-0'}`}
                              strokeWidth={2}
                            />
                          </button>
                        </li>
                      )
                    })}
                </ul>
              </div>
            ))}

            <div className="mt-4 pt-4 border-t border-light-border/40 dark:border-dark-border/40">
              <Link
                to="/legal"
                className="flex items-center justify-between px-2.5 py-2 rounded-xl text-sm
                           text-light-text-muted dark:text-dark-text-muted
                           hover:text-cyan-vivid dark:hover:text-dark-cyan
                           hover:bg-light-surface-alt/60 dark:hover:bg-dark-surface-alt/60
                           transition-all duration-200"
              >
                <span className="flex items-center gap-2">
                  <Gauge className="w-4 h-4" strokeWidth={2} />
                  Legal & Policies
                </span>
                <ChevronRight className="w-4 h-4" strokeWidth={2} />
              </Link>
            </div>
          </aside>

          <section className={`rounded-3xl border shadow-sm ${panelBg} p-6 sm:p-8 lg:p-10`}>
            <motion.article
              key={active}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <div className="mb-6">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cyan-vivid dark:text-dark-cyan mb-2">
                  {active.includes('rest') || active.includes('ws') || active.includes('sandbox') || active.includes('sdk')
                    ? 'API Reference'
                    : 'Guide'}
                </div>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-light-text dark:text-dark-text">
                  {current.title}
                </h2>
                <p className="mt-2 text-sm lg:text-base text-light-text-muted dark:text-dark-text-muted">
                  {current.subtitle}
                </p>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-cyan-vivid/30 dark:via-dark-cyan/30 to-transparent mb-6" />

              <div className="space-y-4 text-sm lg:text-[15px] leading-7 text-light-text/90 dark:text-dark-text/90">
                {current.body.map((para, idx) => (
                  <p key={idx} className="whitespace-pre-line">
                    {para}
                  </p>
                ))}
              </div>

              <div className="mt-8 p-4 sm:p-5 rounded-2xl
                              bg-cyan-vivid/8 dark:bg-dark-cyan/8
                              border border-cyan-vivid/20 dark:border-dark-cyan/20
                              flex items-start gap-3">
                <Sparkles className="w-5 h-5 mt-0.5 text-cyan-vivid dark:text-dark-cyan shrink-0" strokeWidth={2.2} />
                <p className="text-sm text-light-text-muted dark:text-dark-text-muted leading-relaxed">
                  These are prototype placeholders. Once the Java Spring Boot dispatcher is live,
                  this page will be auto-generated from the OpenAPI spec and SDK source files.
                </p>
              </div>
            </motion.article>
          </section>
        </div>
      </motion.div>
    </div>
  )
}
