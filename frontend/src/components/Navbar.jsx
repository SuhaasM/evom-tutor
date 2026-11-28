import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Cpu,
  Activity,
  BarChart3,
  BrainCircuit,
  LogIn,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  ChevronsRight,
} from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { useAuth } from '../context/AuthContext'
import { useWorkspace } from '../context/useWorkspace'

const navLinks = [
  { label: 'Algorithmic Analysis', to: '/dashboard', Icon: BarChart3, focus: 'analysis' },
  { label: 'Live Telemetry', to: '/dashboard', Icon: Activity, focus: 'telemetry' },
  { label: 'Socratic AI', to: '/dashboard', Icon: BrainCircuit, focus: 'scroll' },
]

function deriveInitials(name, email) {
  const src = (name || email || 'U').toString().trim()
  if (!src) return 'U'
  if (src.includes(' ')) {
    return src
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0]?.toUpperCase() ?? '')
      .join('')
  }
  if (src.includes('@')) return src.split('@')[0].slice(0, 2).toUpperCase()
  return src.slice(0, 2).toUpperCase()
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuth()
  const { navigateToWorkspace } = useWorkspace()

  const goToAuth = () => navigate('/auth')

  const handleLogout = () => {
    logout()
    setProfileOpen(false)
    setMobileOpen(false)
    navigate('/', { replace: true })
  }

  const handleNavActivate = (link, routerIsActive) => {
    const focus = link.focus ?? 'scroll'
    if (window.location.pathname === link.to) {
      window.setTimeout(() => navigateToWorkspace(focus), 0)
    } else {
      navigate(link.to)
      window.setTimeout(() => navigateToWorkspace(focus), 120)
    }
    return routerIsActive
  }

  useEffect(() => {
    if (!profileOpen) return
    const onClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false)
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [profileOpen])

  const initials = deriveInitials(user?.name, user?.email)
  const displayName = user?.name || user?.email || 'My Account'
  const displayEmail = user?.email || ''

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="fixed top-0 left-0 right-0 z-50"
    >
      <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 mt-4">
        <div className="relative rounded-2xl
                        bg-light-surface/70 dark:bg-dark-surface/70
                        backdrop-blur-xl backdrop-saturate-150
                        border border-light-border/60 dark:border-dark-border/60
                        shadow-[0_8px_32px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)]
                        transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]">
          <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-vivid/30 dark:via-dark-cyan/30 to-transparent" />
          </div>

          <div className="relative flex items-center justify-between h-16 px-4 sm:px-5 lg:h-18 lg:px-6">
            <Link to="/" className="flex items-center gap-3 group">
              <motion.div
                whileHover={{ scale: 1.05, rotate: -2 }}
                whileTap={{ scale: 0.97 }}
                className="relative"
              >
                <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center
                                bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                                shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                                ring-1 ring-white/20 dark:ring-white/5">
                  <Cpu className="w-5 h-5 lg:w-[22px] lg:h-[22px] text-white" strokeWidth={2.3} />
                </div>
                <motion.div
                  className="absolute -inset-1 rounded-xl bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft opacity-0 group-hover:opacity-30 blur-md transition-opacity duration-500"
                  aria-hidden="true"
                />
              </motion.div>
              <div className="leading-tight">
                <span className="block text-lg lg:text-xl font-bold tracking-tight
                                 bg-gradient-to-r from-light-text via-cyan-vivid to-blue-bright
                                 dark:from-dark-text dark:via-dark-cyan dark:to-dark-blue
                                 bg-clip-text text-transparent">
                  EVOM Tutor
                </span>
                <span className="block text-[10px] lg:text-[11px] font-medium uppercase tracking-[0.14em]
                                 text-light-text-muted/80 dark:text-dark-text-muted/80">
                  Execution-Verified Optimization Modeling
                </span>
              </div>
            </Link>

            <div className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => {
                const { label, to, Icon } = link
                return (
                  <NavLink
                    key={label}
                    to={to}
                    onClick={() => handleNavActivate(link)}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium
                       transition-all duration-300 ease-out
                       ${isActive
                         ? 'text-cyan-vivid dark:text-dark-cyan bg-cyan-vivid/8 dark:bg-dark-cyan/8'
                         : 'text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text hover:bg-light-surface-alt/70 dark:hover:bg-dark-surface-alt/70'
                       }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`w-4 h-4 transition-all duration-300 ${isActive ? 'text-cyan-vivid dark:text-dark-cyan' : 'group-hover:scale-110'}`}
                          strokeWidth={2}
                        />
                        <span>{label}</span>
                        {isActive && (
                          <motion.span
                            layoutId="nav-active-underline"
                            className="absolute -bottom-0.5 left-4 right-4 h-0.5 rounded-full
                                       bg-gradient-to-r from-cyan-vivid to-blue-bright
                                       dark:from-dark-cyan dark:to-dark-blue"
                            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle />

              {!isAuthenticated ? (
                <motion.button
                  onClick={goToAuth}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  className="hidden sm:inline-flex items-center gap-2 px-4 lg:px-5 py-2 lg:py-2.5 rounded-xl
                             text-sm font-semibold tracking-tight
                             text-white
                             bg-gradient-to-r from-cyan-vivid to-blue-bright
                             dark:from-dark-cyan dark:to-dark-blue
                             shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                             hover:shadow-xl hover:shadow-cyan-vivid/35 dark:hover:shadow-dark-cyan/30
                             ring-1 ring-white/20 dark:ring-white/10
                             transition-all duration-300 ease-out
                             hover:brightness-110"
                >
                  <LogIn className="w-4 h-4" strokeWidth={2.2} />
                  <span>Sign In</span>
                </motion.button>
              ) : (
                <div className="hidden sm:block relative" ref={profileRef}>
                  <motion.button
                    onClick={() => setProfileOpen(v => !v)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 lg:pl-2 lg:pr-3.5 lg:py-1.5 rounded-full
                               bg-light-surface/80 dark:bg-dark-surface/80
                               backdrop-blur-xl backdrop-saturate-150
                               border border-cyan-vivid/25 dark:border-dark-cyan/25
                               shadow-[0_2px_16px_rgba(34,211,238,0.08)] dark:shadow-[0_2px_16px_rgba(8,145,178,0.18)]
                               hover:border-cyan-vivid/50 dark:hover:border-dark-cyan/50
                               hover:shadow-[0_6px_24px_rgba(34,211,238,0.18)] dark:hover:shadow-[0_6px_24px_rgba(8,145,178,0.3)]
                               transition-all duration-300 ease-out"
                    aria-haspopup="menu"
                    aria-expanded={profileOpen}
                  >
                    <span className="relative flex items-center justify-center w-8 h-8 lg:w-9 lg:h-9 rounded-full
                                     bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                                     shadow-md shadow-cyan-vivid/30 dark:shadow-dark-cyan/25
                                     ring-1 ring-white/30 dark:ring-white/10">
                      <span className="text-[11px] lg:text-xs font-bold tracking-wide text-white">
                        {initials}
                      </span>
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full
                                       bg-emerald-400 dark:bg-emerald-300
                                       ring-2 ring-light-surface dark:ring-dark-surface"
                            aria-hidden="true" />
                    </span>
                    <span className="hidden md:block text-sm font-semibold tracking-tight
                                     text-light-text dark:text-dark-text max-w-[8.5rem] truncate">
                      {displayName}
                    </span>
                  </motion.button>

                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        role="menu"
                        className="absolute right-0 mt-2.5 w-72 origin-top-right rounded-2xl
                                   bg-light-surface/90 dark:bg-dark-surface/90
                                   backdrop-blur-2xl backdrop-saturate-150
                                   border border-light-border/60 dark:border-dark-border/60
                                   shadow-[0_16px_48px_rgba(0,0,0,0.12)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.55)]
                                   overflow-hidden"
                      >
                        <div className="relative px-4 py-3.5 border-b border-light-border/50 dark:border-dark-border/50">
                          <div className="absolute inset-0 bg-gradient-to-br from-cyan-vivid/5 via-transparent to-blue-bright/5 dark:from-dark-cyan/8 dark:via-transparent dark:to-dark-blue/8" />
                          <div className="relative flex items-start gap-3">
                            <div className="flex items-center justify-center w-11 h-11 rounded-xl
                                            bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                                            shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                                            ring-1 ring-white/20 dark:ring-white/10 shrink-0">
                              <span className="text-sm font-bold tracking-wide text-white">
                                {initials}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <p className="text-sm font-semibold tracking-tight
                                            text-light-text dark:text-dark-text truncate">
                                {displayName}
                              </p>
                              {displayEmail && (
                                <p className="text-xs text-light-text-muted dark:text-dark-text-muted truncate">
                                  {displayEmail}
                                </p>
                              )}
                              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]
                                            text-cyan-vivid dark:text-dark-cyan">
                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-vivid dark:bg-dark-cyan shadow-[0_0_6px] shadow-cyan-vivid/60 dark:shadow-dark-cyan/60" />
                                Signed in
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-2">
                          <button
                            onClick={() => navigate('/dashboard')}
                            className="w-full group flex items-center gap-3 px-3 py-2 rounded-xl
                                       text-sm font-medium
                                       text-light-text-muted dark:text-dark-text-muted
                                       hover:text-light-text dark:hover:text-dark-text
                                       hover:bg-cyan-vivid/8 dark:hover:bg-dark-cyan/8
                                       transition-colors duration-200"
                            role="menuitem"
                          >
                            <span className="flex items-center justify-center w-8 h-8 rounded-lg
                                             bg-light-surface-alt/80 dark:bg-dark-surface-alt/80
                                             text-cyan-vivid dark:text-dark-cyan
                                             group-hover:bg-cyan-vivid/12 dark:group-hover:bg-dark-cyan/12
                                             transition-colors duration-200">
                              <UserIcon className="w-4 h-4" strokeWidth={2} />
                            </span>
                            <span className="flex-1 text-left">Dashboard</span>
                            <ChevronsRight className="w-4 h-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200" strokeWidth={2} />
                          </button>

                          <div className="my-1 h-px bg-light-border/40 dark:bg-dark-border/40" />

                          <button
                            onClick={handleLogout}
                            className="w-full group flex items-center gap-3 px-3 py-2 rounded-xl
                                       text-sm font-semibold
                                       text-rose-500 dark:text-rose-400
                                       hover:bg-rose-500/10 dark:hover:bg-rose-500/10
                                       transition-colors duration-200"
                            role="menuitem"
                          >
                            <span className="flex items-center justify-center w-8 h-8 rounded-lg
                                             bg-rose-500/10 dark:bg-rose-500/10
                                             group-hover:bg-rose-500/15 dark:group-hover:bg-rose-500/15
                                             transition-colors duration-200">
                              <LogOut className="w-4 h-4" strokeWidth={2.2} />
                            </span>
                            <span className="flex-1 text-left">Log Out</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <button
                onClick={() => setMobileOpen(v => !v)}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl
                           text-light-text-muted dark:text-dark-text-muted
                           hover:bg-light-surface-alt/70 dark:hover:bg-dark-surface-alt/70
                           hover:text-light-text dark:hover:text-dark-text
                           transition-colors duration-200"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileOpen ? (
                  <X className="w-5 h-5" strokeWidth={2.2} />
                ) : (
                  <Menu className="w-5 h-5" strokeWidth={2.2} />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="lg:hidden overflow-hidden border-t border-light-border/40 dark:border-dark-border/40"
              >
                <div className="px-4 py-4 space-y-1">
                  {navLinks.map((link) => {
                    const { label, to, Icon } = link
                    return (
                      <NavLink
                        key={label}
                        to={to}
                        onClick={() => {
                          setMobileOpen(false)
                          handleNavActivate(link)
                        }}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
                           ${isActive
                             ? 'text-cyan-vivid dark:text-dark-cyan bg-cyan-vivid/8 dark:bg-dark-cyan/8'
                             : 'text-light-text-muted dark:text-dark-text-muted hover:bg-light-surface-alt/70 dark:hover:bg-dark-surface-alt/70 hover:text-light-text dark:hover:text-dark-text'
                           }`
                        }
                      >
                        <Icon className="w-4 h-4" strokeWidth={2} />
                        <span>{label}</span>
                      </NavLink>
                    )
                  })}

                  <div className="pt-2">
                    {!isAuthenticated ? (
                      <button
                        onClick={() => {
                          setMobileOpen(false)
                          goToAuth()
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
                                   text-sm font-semibold tracking-tight text-white
                                   bg-gradient-to-r from-cyan-vivid to-blue-bright
                                   dark:from-dark-cyan dark:to-dark-blue
                                   shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                                   ring-1 ring-white/20 dark:ring-white/10"
                      >
                        <LogIn className="w-4 h-4" strokeWidth={2.2} />
                        <span>Sign In</span>
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="relative rounded-2xl
                                        bg-light-surface/75 dark:bg-dark-surface/75
                                        backdrop-blur-xl backdrop-saturate-150
                                        border border-cyan-vivid/25 dark:border-dark-cyan/25
                                        overflow-hidden">
                          <div className="absolute inset-0 bg-gradient-to-br from-cyan-vivid/5 via-transparent to-blue-bright/5 dark:from-dark-cyan/8 dark:via-transparent dark:to-dark-blue/8" />
                          <div className="relative flex items-center gap-3 px-3.5 py-3">
                            <div className="flex items-center justify-center w-11 h-11 rounded-xl
                                            bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                                            shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                                            ring-1 ring-white/20 dark:ring-white/10 shrink-0">
                              <span className="text-sm font-bold tracking-wide text-white">
                                {initials}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold tracking-tight
                                            text-light-text dark:text-dark-text truncate">
                                {displayName}
                              </p>
                              {displayEmail && (
                                <p className="text-xs text-light-text-muted dark:text-dark-text-muted truncate">
                                  {displayEmail}
                                </p>
                              )}
                              <p className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]
                                            text-cyan-vivid dark:text-dark-cyan">
                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-vivid dark:bg-dark-cyan shadow-[0_0_6px] shadow-cyan-vivid/60 dark:shadow-dark-cyan/60" />
                                Signed in
                              </p>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setMobileOpen(false)
                            navigate('/dashboard')
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
                                     text-sm font-medium
                                     bg-light-surface/80 dark:bg-dark-surface/80
                                     border border-light-border/50 dark:border-dark-border/50
                                     text-light-text dark:text-dark-text
                                     hover:bg-light-surface dark:hover:bg-dark-surface
                                     transition-colors duration-200"
                        >
                          <UserIcon className="w-4 h-4" strokeWidth={2} />
                          <span>Dashboard</span>
                        </button>

                        <button
                          onClick={handleLogout}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
                                     text-sm font-semibold
                                     text-rose-500 dark:text-rose-400
                                     bg-rose-500/8 dark:bg-rose-500/10
                                     border border-rose-500/15 dark:border-rose-500/20
                                     hover:bg-rose-500/12 dark:hover:bg-rose-500/15
                                     transition-colors duration-200"
                        >
                          <LogOut className="w-4 h-4" strokeWidth={2.2} />
                          <span>Log Out</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.nav>
  )
}
