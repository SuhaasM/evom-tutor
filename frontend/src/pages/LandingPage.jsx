import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Cpu, Activity, BrainCircuit, ArrowRight, BarChart3, ShieldCheck, Sparkles, TerminalSquare, Zap, CheckCircle2 } from 'lucide-react'
import HeroBackground from '../components/HeroBackground'

const heroFeatures = [
  {
    title: 'Algorithmic Analysis',
    description: 'Real-time time & space complexity analysis powered by deterministic execution traces.',
    Icon: BarChart3,
    accent: 'from-cyan-vivid to-blue-bright',
    shadowAccent: 'shadow-cyan-vivid/25',
  },
  {
    title: 'Live Telemetry',
    description: 'Interactive runtime dashboards with CPU, memory, and instruction-level profiling.',
    Icon: Activity,
    accent: 'from-mint-fresh to-mint-fresh/70',
    shadowAccent: 'shadow-mint-fresh/20',
  },
  {
    title: 'Socratic AI Tutor',
    description: 'Actor-Critic RL engine guides you with questions, not answers, for deep mastery.',
    Icon: BrainCircuit,
    accent: 'from-rose-blush to-sky-soft',
    shadowAccent: 'shadow-rose-blush/20',
  },
]

const stackItems = [
  { label: 'React · Vite', Icon: Sparkles },
  { label: 'Spring Boot', Icon: Server },
  { label: 'FastAPI Sandbox', Icon: TerminalSquare },
  { label: 'PyTorch RL Engine', Icon: Zap },
]

function Server(props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
      <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
      <line x1="6" x2="6.01" y1="6" y2="6" />
      <line x1="6" x2="6.01" y1="18" y2="18" />
    </svg>
  )
}

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 pb-20">
      <section className="relative py-14 lg:py-24 overflow-visible">
        <div className="absolute -inset-x-8 -top-10 bottom-0">
          <HeroBackground />
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut', delay: 0.05 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-6
                       bg-cyan-vivid/15 dark:bg-dark-cyan/15
                       border border-cyan-vivid/25 dark:border-dark-cyan/25
                       backdrop-blur-md
                       shadow-[0_0_0_1px_rgba(255,255,255,0.02)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-vivid dark:bg-dark-cyan animate-pulse" />
            <span className="text-xs font-semibold tracking-wide uppercase
                             text-cyan-vivid dark:text-dark-cyan">
              RL-Powered Learning Platform
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1], delay: 0.1 }}
          >
            <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold tracking-tight leading-[1.05]">
              <span className="block text-light-text dark:text-dark-text">Master</span>
              <motion.span
                className="block mt-1
                                 bg-gradient-to-r from-cyan-vivid via-blue-bright to-sky-soft
                                 dark:from-dark-cyan dark:via-dark-blue dark:to-dark-sky
                                 bg-clip-text text-transparent
                                 bg-[length:200%_200%] bg-center"
                animate={{ backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
              >
                Efficient Algorithms
              </motion.span>
              <span className="block mt-1 text-light-text dark:text-dark-text">Through Execution Feedback</span>
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1], delay: 0.18 }}
            className="mt-6 lg:mt-8 text-base lg:text-xl leading-relaxed max-w-2xl mx-auto
                       text-light-text-muted dark:text-dark-text-muted"
          >
            EVOM Tutor combines a Docker sandbox, Actor-Critic reinforcement learning,
            and Socratic dialogue to teach you how to write code that runs faster and leaner.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1], delay: 0.26 }}
            className="mt-8 lg:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 lg:gap-4"
          >
            <Link
              to="/dashboard"
              className="group relative inline-flex items-center gap-2 px-6 lg:px-7 py-3 lg:py-3.5 rounded-2xl
                         text-sm lg:text-base font-semibold tracking-tight text-white
                         bg-gradient-to-r from-cyan-vivid to-blue-bright
                         dark:from-dark-cyan dark:to-dark-blue
                         shadow-xl shadow-cyan-vivid/30 dark:shadow-dark-cyan/25
                         hover:shadow-2xl hover:shadow-cyan-vivid/40 dark:hover:shadow-dark-cyan/35
                         ring-1 ring-white/20 dark:ring-white/10
                         transition-all duration-300 ease-out hover:brightness-110"
            >
              <TerminalSquare className="w-[18px] h-[18px] lg:w-5 lg:h-5" strokeWidth={2.2} />
              Launch Workspace
              <ArrowRight className="w-4 h-4 lg:w-[18px] lg:h-[18px] transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2.2} />
            </Link>
            <Link
              to="/docs"
              className="group inline-flex items-center gap-2 px-6 lg:px-7 py-3 lg:py-3.5 rounded-2xl
                         text-sm lg:text-base font-semibold tracking-tight
                         text-light-text dark:text-dark-text
                         bg-light-surface/75 dark:bg-dark-surface/75
                         backdrop-blur-md
                         border border-light-border dark:border-dark-border
                         hover:border-cyan-vivid/40 dark:hover:border-dark-cyan/40
                         hover:bg-light-surface dark:hover:bg-dark-surface
                         shadow-sm hover:shadow-md
                         transition-all duration-300 ease-out"
            >
              <ShieldCheck className="w-[18px] h-[18px] lg:w-5 lg:h-5 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
              Read the Docs
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1], delay: 0.38 }}
            className="mt-10 lg:mt-14 flex flex-wrap items-center justify-center gap-3 lg:gap-4"
          >
            {stackItems.map(({ label, Icon }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.03, y: -1 }}
                transition={{ type: 'spring', stiffness: 350, damping: 20 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl
                           bg-light-surface/60 dark:bg-dark-surface/60
                           border border-light-border/50 dark:border-dark-border/50
                           backdrop-blur-sm shadow-sm"
              >
                <Icon className="w-3.5 h-3.5 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                <span className="text-xs font-medium text-light-text-muted dark:text-dark-text-muted">
                  {label}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-10 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {heroFeatures.map(({ title, description, Icon, accent, shadowAccent }, idx) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.65, ease: [0.4, 0, 0.2, 1], delay: idx * 0.09 }}
              whileHover={{ y: -6, scale: 1.015 }}
              className="group relative p-6 lg:p-7 rounded-3xl
                         bg-light-surface/70 dark:bg-dark-surface/70
                         backdrop-blur-sm
                         border border-light-border/60 dark:border-dark-border/60
                         hover:border-cyan-vivid/30 dark:hover:border-dark-cyan/30
                         shadow-sm hover:shadow-xl
                         transition-all duration-400 ease-out
                         overflow-hidden"
            >
              <div className={`absolute -top-20 -right-20 w-56 h-56 rounded-full
                               bg-gradient-to-br ${accent} opacity-10
                               blur-3xl transition-opacity duration-500 group-hover:opacity-25`} />

              <div className="relative">
                <motion.div
                  whileHover={{ rotate: -5, scale: 1.06 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  className={`w-12 h-12 lg:w-14 lg:h-14 rounded-2xl flex items-center justify-center
                              bg-gradient-to-br ${accent} ${shadowAccent} shadow-lg ring-1 ring-white/20 dark:ring-white/10 mb-5`}
                >
                  <Icon className="w-6 h-6 lg:w-7 lg:h-7 text-white" strokeWidth={2.2} />
                </motion.div>

                <h3 className="text-lg lg:text-xl font-bold tracking-tight
                               text-light-text dark:text-dark-text mb-2">
                  {title}
                </h3>
                <p className="text-sm lg:text-[15px] leading-relaxed text-light-text-muted dark:text-dark-text-muted">
                  {description}
                </p>

                <div className="mt-5 pt-5 border-t border-light-border/40 dark:border-dark-border/40">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold
                               text-cyan-vivid dark:text-dark-cyan
                               hover:gap-2.5 transition-all duration-300 ease-out"
                  >
                    Try in workspace
                    <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="py-10 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
          className="relative overflow-hidden rounded-3xl
                        bg-gradient-to-br from-cyan-vivid/5 via-light-surface/80 to-sky-soft/5
                        dark:from-dark-cyan/5 dark:via-dark-surface/80 dark:to-dark-sky/5
                        border border-light-border/60 dark:border-dark-border/60
                        p-8 lg:p-14"
        >
          <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full
                          bg-gradient-to-br from-cyan-vivid/20 to-blue-bright/10
                          dark:from-dark-cyan/20 dark:to-dark-blue/10
                          blur-3xl" />
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full
                          bg-gradient-to-br from-mint-fresh/15 to-sky-soft/10
                          dark:from-dark-mint/15 dark:to-dark-sky/10
                          blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto] items-center gap-8 lg:gap-12">
            <div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, ease: 'easeOut', delay: 0.05 }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-4
                           bg-mint-fresh/15 dark:bg-dark-mint/10
                           border border-mint-fresh/30 dark:border-dark-mint/20"
              >
                <Cpu className="w-3.5 h-3.5 text-mint-fresh dark:text-dark-mint" strokeWidth={2.2} />
                <span className="text-[11px] font-semibold uppercase tracking-wide
                                 text-mint-fresh dark:text-dark-mint">
                  Three-Tier Architecture
                </span>
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, ease: 'easeOut', delay: 0.1 }}
                className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight
                           text-light-text dark:text-dark-text"
              >
                A decoupled system built for{' '}
                <span className="bg-gradient-to-r from-cyan-vivid to-blue-bright
                                 dark:from-dark-cyan dark:to-dark-blue
                                 bg-clip-text text-transparent">
                  determinism and speed
                </span>
              </motion.h2>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, ease: 'easeOut', delay: 0.16 }}
                className="mt-4 lg:mt-5 text-sm lg:text-lg leading-relaxed max-w-2xl
                           text-light-text-muted dark:text-dark-text-muted"
              >
                React Vite frontend, Java Spring Boot async dispatcher, and a Python FastAPI Docker sandbox
                running a PyTorch Actor-Critic engine. Every submission is evaluated against real execution traces.
              </motion.p>

              <motion.ul
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, ease: 'easeOut', delay: 0.24 }}
                className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                {[
                  'Deterministic sandbox runs',
                  'Execution-trace complexity',
                  'Socratic RL feedback',
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-sm font-medium
                               text-light-text/90 dark:text-dark-text/90"
                  >
                    <CheckCircle2 className="w-4 h-4 text-cyan-vivid dark:text-dark-cyan shrink-0" strokeWidth={2.2} />
                    {item}
                  </li>
                ))}
              </motion.ul>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.55, ease: 'easeOut', delay: 0.2 }}
              className="flex flex-col gap-3 w-full lg:w-auto"
            >
              <Link
                to="/dashboard"
                className="group inline-flex items-center justify-center gap-3 px-7 py-4 rounded-2xl
                           text-base font-semibold tracking-tight text-white
                           bg-gradient-to-r from-cyan-vivid to-blue-bright
                           dark:from-dark-cyan dark:to-dark-blue
                           shadow-xl shadow-cyan-vivid/30 dark:shadow-dark-cyan/25
                           hover:shadow-2xl hover:shadow-cyan-vivid/40 dark:hover:shadow-dark-cyan/35
                           ring-1 ring-white/20 dark:ring-white/10
                           transition-all duration-300 ease-out hover:brightness-110"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2.2} />
              </Link>
              <Link
                to="/docs"
                className="group inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl
                           text-sm font-semibold tracking-tight
                           text-light-text dark:text-dark-text
                           bg-light-surface/80 dark:bg-dark-surface/80
                           border border-light-border dark:border-dark-border
                           hover:border-cyan-vivid/30 dark:hover:border-dark-cyan/30
                           hover:bg-light-surface dark:hover:bg-dark-surface
                           transition-all duration-300 ease-out"
              >
                Explore the docs
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2.2} />
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </section>
    </div>
  )
}
