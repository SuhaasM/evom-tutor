import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Cpu, BookOpen, Server, ShieldCheck, ExternalLink, Mail } from 'lucide-react'

const footerLinks = {
  Documentation: [
    { label: 'Getting Started', to: '/docs#getting-started' },
    { label: 'User Guide', to: '/docs#user-guide' },
    { label: 'Algorithms', to: '/docs#algorithms' },
    { label: 'Changelog', to: '/docs#changelog' },
  ],
  API: [
    { label: 'REST Endpoints', to: '/docs#rest-endpoints' },
    { label: 'WebSocket Streams', to: '/docs#websocket-streams' },
    { label: 'Sandbox Spec', to: '/docs#sandbox-spec' },
    { label: 'SDK Examples', to: '/docs#sdk-examples' },
  ],
  Privacy: [
    { label: 'Privacy Policy', to: '/legal#privacy' },
    { label: 'Terms of Service', to: '/legal#terms' },
    { label: 'Security', to: '/legal#security' },
    { label: 'Cookies', to: '/legal#cookies' },
  ],
}

const sectionIcons = {
  Documentation: BookOpen,
  API: Server,
  Privacy: ShieldCheck,
}

export default function Footer() {
  return (
    <footer className="relative mt-auto border-t border-light-border/60 dark:border-dark-border/60
                       bg-light-bg/50 dark:bg-dark-bg/50
                       backdrop-blur-sm">
      <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          <div className="lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <motion.div
                whileHover={{ scale: 1.05, rotate: -2 }}
                className="w-10 h-10 rounded-xl flex items-center justify-center
                           bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                           shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                           ring-1 ring-white/20 dark:ring-white/5"
              >
                <Cpu className="w-5 h-5 text-white" strokeWidth={2.3} />
              </motion.div>
              <div className="leading-tight">
                <span className="block text-lg font-bold tracking-tight
                                 bg-gradient-to-r from-light-text via-cyan-vivid to-blue-bright
                                 dark:from-dark-text dark:via-dark-cyan dark:to-dark-blue
                                 bg-clip-text text-transparent">
                  EVOM Tutor
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-[0.14em]
                                 text-light-text-muted/80 dark:text-dark-text-muted/80">
                  Code Optimization & RL Tutor
                </span>
              </div>
            </Link>
            <p className="mt-5 text-sm leading-relaxed text-light-text-muted dark:text-dark-text-muted max-w-sm">
              Learn efficient algorithms through execution-verified feedback and Socratic reinforcement learning guidance.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <Link
                to="/dashboard"
                aria-label="Workspace"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl
                           text-light-text-muted dark:text-dark-text-muted
                           bg-light-surface-alt/70 dark:bg-dark-surface-alt/70
                           border border-light-border/50 dark:border-dark-border/50
                           hover:text-light-text dark:hover:text-dark-text
                           hover:bg-light-surface dark:hover:bg-dark-surface
                           hover:border-cyan-vivid/40 dark:hover:border-dark-cyan/40
                           transition-all duration-200"
              >
                <ExternalLink className="w-4 h-4" strokeWidth={2} />
              </Link>
              <Link
                to="/auth"
                aria-label="Contact / Sign In"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl
                           text-light-text-muted dark:text-dark-text-muted
                           bg-light-surface-alt/70 dark:bg-dark-surface-alt/70
                           border border-light-border/50 dark:border-dark-border/50
                           hover:text-light-text dark:hover:text-dark-text
                           hover:bg-light-surface dark:hover:bg-dark-surface
                           hover:border-cyan-vivid/40 dark:hover:border-dark-cyan/40
                           transition-all duration-200"
              >
                <Mail className="w-4 h-4" strokeWidth={2} />
              </Link>
            </div>
          </div>

          {Object.entries(footerLinks).map(([section, links]) => {
            const SectionIcon = sectionIcons[section]
            return (
              <div key={section}>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center
                                  bg-cyan-vivid/10 dark:bg-dark-cyan/10">
                    <SectionIcon className="w-3.5 h-3.5 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                  </div>
                  <h3 className="text-sm font-semibold tracking-tight
                                 text-light-text dark:text-dark-text">
                    {section}
                  </h3>
                </div>
                <ul className="space-y-2.5">
                  {links.map(({ label, to }) => (
                    <li key={label}>
                      <Link
                        to={to}
                        className="group inline-flex items-center gap-1.5 text-sm
                                   text-light-text-muted dark:text-dark-text-muted
                                   hover:text-cyan-vivid dark:hover:text-dark-cyan
                                   transition-colors duration-200"
                      >
                        <span className="w-1 h-1 rounded-full bg-light-text-muted/40 dark:bg-dark-text-muted/40
                                         group-hover:bg-cyan-vivid dark:group-hover:bg-dark-cyan
                                         group-hover:scale-150 transition-all duration-200" />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <div className="mt-10 lg:mt-12 pt-6 border-t border-light-border/40 dark:border-dark-border/40
                        flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
            © {new Date().getFullYear()} EVOM Tutor. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-light-text-muted dark:text-dark-text-muted">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-mint-fresh dark:bg-dark-mint animate-pulse" />
              Engine Online
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-vivid dark:bg-dark-cyan" />
              v1.0.0-dev
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
