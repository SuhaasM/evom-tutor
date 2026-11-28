import { useState } from 'react'
import { motion } from 'framer-motion'
import { Cpu, Activity, TrendingUp, Zap, Trophy, Code2, ListChecks, Bot } from 'lucide-react'
import ChatPanel from './ChatPanel'
import WorkspacePanel from './WorkspacePanel'
import ProblemExplorer from './ProblemExplorer'
import { useTheme } from '../context/useTheme'
import { useWorkspace } from '../context/useWorkspace'

const VIEWS = [
  { id: 'editor', label: 'Code Workspace', Icon: Code2 },
  { id: 'problems', label: 'Problem Library', Icon: ListChecks },
]

const BASE_STATS = [
  { label: 'Sessions', value: '12', Icon: Activity, accent: 'from-cyan-vivid to-blue-bright' },
  { label: 'Avg Runtime', value: '2.4ms', Icon: Zap, accent: 'from-mint-fresh to-mint-fresh/70' },
  { label: 'Problems Solved', value: '34', Icon: TrendingUp, accent: 'from-rose-blush to-rose-blush/80' },
  { label: 'CPU Savings', value: '68%', Icon: Cpu, accent: 'from-sky-soft to-cyan-vivid' },
]

export default function Dashboard() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const [activeView, setActiveView] = useState('editor')

  const {
    workspaceRef,
    drawerOpen,
    setDrawerOpen,
    drawerMode,
    setDrawerMode,
    drawHighlight,
    setDrawHighlight,
    drawerTriggerRun,
    setDrawerTriggerRun,
    totalScore,
    activeProblem,
  } = useWorkspace()

  const stats = [
    {
      label: 'Total Score',
      value: totalScore,
      Icon: Trophy,
      accent: 'from-amber-400 to-orange-500',
    },
    ...BASE_STATS,
  ]

  return (
    <div className="relative mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 py-5 lg:py-7 min-h-screen flex flex-col">
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <motion.div
          className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full blur-3xl opacity-30"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(79,175,212,0.35) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(120,192,224,0.28) 0%, transparent 60%)'
          }}
          animate={{
            x: [0, 20, 0],
            y: [0, 15, 0],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/3 -right-40 w-[600px] h-[600px] rounded-full blur-3xl opacity-25"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(127,196,154,0.28) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(179,222,193,0.3) 0%, transparent 60%)'
          }}
          animate={{
            x: [0, -25, 0],
            y: [0, -20, 0],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
        <motion.div
          className="absolute -bottom-32 left-1/4 w-[480px] h-[480px] rounded-full blur-3xl opacity-20"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(184,138,144,0.3) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(219,171,177,0.25) 0%, transparent 60%)'
          }}
          animate={{
            x: [0, 18, 0],
            y: [0, -15, 0],
          }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        />
      </div>

      <motion.section
        className="grid grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-5 mb-6 lg:mb-8"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut', delay: 0.08 }}
      >
        {stats.map(({ label, value, Icon, accent }, idx) => (
          <motion.div
            key={label}
            className="relative group p-4 lg:p-5 rounded-2xl
                       bg-light-surface/80 dark:bg-dark-surface/80
                       backdrop-blur-sm
                       border border-light-border dark:border-dark-border
                       shadow-sm hover:shadow-md
                       transition-all duration-300
                       overflow-hidden"
            whileHover={{ y: -3, scale: 1.01 }}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: idx * 0.06, ease: 'easeOut' }}
          >
            <div className={`absolute -top-12 -right-12 w-32 h-32 rounded-full
                             bg-gradient-to-br ${accent} opacity-10 group-hover:opacity-20
                             blur-2xl transition-opacity duration-500`} />
            <div className="flex items-start justify-between relative">
              <div>
                <p className="text-[11px] lg:text-xs font-medium uppercase tracking-wider
                              text-light-text-muted dark:text-dark-text-muted mb-1.5">
                  {label}
                </p>
                <motion.p
                  className="text-2xl lg:text-3xl font-bold tracking-tight"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3 + idx * 0.05, type: 'spring', stiffness: 300 }}
                >
                  {value}
                </motion.p>
              </div>
              <motion.div
                className={`w-10 h-10 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center
                            bg-gradient-to-br ${accent} shadow-md`}
                whileHover={{ rotate: 8, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              >
                <Icon className="w-5 h-5 lg:w-[22px] lg:h-[22px] text-white" strokeWidth={2.2} />
              </motion.div>
            </div>
          </motion.div>
        ))}
      </motion.section>

      <motion.header
        className="flex items-center justify-between gap-4 mb-5 lg:mb-6 shrink-0"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <h1 className="text-lg lg:text-xl font-bold tracking-tight text-light-text dark:text-dark-text">
          {activeView === 'editor' ? 'Code Workspace' : 'Problem Library'}
        </h1>

        <div className="flex items-center gap-1 p-1 rounded-xl
                        bg-gray-warm/60 dark:bg-dark-bg/50
                        border border-light-border/50 dark:border-dark-border/50">
          {VIEWS.map(({ id, label, Icon }) => {
            const isActive = activeView === id
            return (
              <button
                key={id}
                onClick={() => setActiveView(id)}
                className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg
                           text-sm font-medium whitespace-nowrap
                           transition-all duration-200
                           focus:outline-none focus:ring-2 focus:ring-cyan-vivid/40
                           ${isActive
                             ? 'text-light-text dark:text-dark-text'
                             : 'text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text'
                           }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-view-pill"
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
                  className={`w-4 h-4 ${isActive ? 'text-cyan-vivid dark:text-dark-cyan' : ''}`}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </motion.header>

      <motion.main
        className={`flex-1 gap-4 lg:gap-6 min-h-[640px]
                   ${activeView === 'editor' ? 'grid grid-cols-1 xl:grid-cols-[380px_1fr]' : 'flex flex-col'}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.3, ease: 'easeOut' }}
      >
        {activeView === 'editor' ? (
          <>
            <div className="h-[520px] lg:h-[620px] xl:h-[calc(100vh-12rem)] min-h-0">
              {activeProblem ? (
                <ChatPanel />
              ) : (
                <div
                  className="flex flex-col h-full min-h-0 w-full items-center justify-center text-center gap-5 px-6
                             rounded-2xl overflow-hidden
                             bg-light-surface/70 dark:bg-dark-surface/70
                             backdrop-blur-xl backdrop-saturate-150
                             border border-light-border dark:border-dark-border
                             ring-1 ring-inset ring-white/50 dark:ring-white/5
                             shadow-lg"
                >
                  <div className="relative">
                    <div className="absolute -inset-3 rounded-3xl blur-2xl opacity-60
                                    bg-gradient-to-br from-cyan-vivid/25 to-blue-bright/25" />
                    <div className="relative w-16 h-16 rounded-2xl flex items-center justify-center
                                    bg-light-surface-alt/80 dark:bg-dark-surface-alt/80
                                    border border-light-border dark:border-dark-border
                                    shadow-sm">
                      <Bot className="w-7 h-7 text-light-text-muted dark:text-dark-text-muted" strokeWidth={2} />
                    </div>
                  </div>

                  <div className="space-y-2 max-w-[260px]">
                    <p className="text-sm font-semibold tracking-tight
                                  text-light-text dark:text-dark-text">
                      Socratic AI Tutor
                    </p>
                    <p className="text-xs leading-relaxed
                                  text-light-text-muted dark:text-dark-text-muted">
                      Select a problem from the library to activate your Socratic AI Tutor.
                    </p>
                  </div>

                  <button
                    onClick={() => setActiveView('problems')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl
                               text-xs font-semibold
                               bg-gradient-to-r from-cyan-vivid to-blue-bright
                               dark:from-dark-cyan dark:to-dark-blue
                               text-white shadow-sm shadow-cyan-vivid/25
                               hover:brightness-110 transition-all duration-200
                               focus:outline-none focus:ring-2 focus:ring-cyan-vivid/40"
                  >
                    <ListChecks className="w-3.5 h-3.5" strokeWidth={2.3} />
                    Browse Problems
                  </button>
                </div>
              )}
            </div>
            <div className="h-[520px] lg:h-[620px] xl:h-[calc(100vh-12rem)] min-h-0">
              <WorkspacePanel
                ref={workspaceRef}
                drawerOpen={drawerOpen}
                setDrawerOpen={setDrawerOpen}
                drawerMode={drawerMode}
                setDrawerMode={setDrawerMode}
                drawHighlight={drawHighlight}
                setDrawHighlight={setDrawHighlight}
                onDrawerTriggerRun={drawerTriggerRun}
                setOnDrawerTriggerRun={setDrawerTriggerRun}
              />
            </div>
          </>
        ) : (
          <div className="flex-1 h-[600px] xl:h-[calc(100vh-12rem)] min-h-0">
            <ProblemExplorer onSelectProblem={() => setActiveView('editor')} />
          </div>
        )}
      </motion.main>
    </div>
  )
}
