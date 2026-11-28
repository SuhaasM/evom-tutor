import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import {
  Cpu,
  Mail,
  Lock,
  UserRound,
  ArrowRight,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
  LogIn,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { useTheme } from '../context/useTheme'
import { useAuth } from '../context/AuthContext'
import { extractApiMessage } from '../services/api'

export default function Auth() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const navigate = useNavigate()
  const { login, register } = useAuth()

  const [mode, setMode] = useState('signin')
  const isSignIn = mode === 'signin'

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
  })

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isLoading) return
    setErrorMessage('')
    setIsLoading(true)
    try {
      if (isSignIn) {
        await login({ email: form.email, password: form.password })
      } else {
        if (form.password !== form.confirm) {
          throw new Error('Passwords do not match. Please re-enter and try again.')
        }
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
        })
      }
      navigate('/dashboard')
    } catch (err) {
      const message = extractApiMessage(
        err,
        isSignIn
          ? 'Sign in failed. Please check your credentials and try again.'
          : 'We could not create your account. Please try again.',
      )
      setErrorMessage(message)
    } finally {
      setIsLoading(false)
    }
  }

  const inputBase =
    'peer relative w-full rounded-xl border text-sm transition-all duration-200 outline-none placeholder:text-light-text-muted dark:placeholder:text-dark-text-muted focus:ring-2'
  const inputDefault =
    'bg-light-surface/80 dark:bg-dark-surface/80 border-light-border dark:border-dark-border text-light-text dark:text-dark-text focus:border-cyan-vivid dark:focus:border-dark-cyan focus:ring-cyan-vivid/25 dark:focus:ring-dark-cyan/25'
  const inputFilled = 'bg-light-surface dark:bg-dark-surface border-cyan-vivid/40 dark:border-dark-cyan/40'

  const makeField = (field) =>
    [inputBase, form[field] ? inputFilled : inputDefault].join(' ')

  return (
    <div className="relative min-h-[calc(100vh-7rem)] flex items-center justify-center px-4 sm:px-6 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <motion.div
          className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full blur-3xl opacity-25"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(79,175,212,0.4) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(120,192,224,0.32) 0%, transparent 60%)',
          }}
          animate={{ x: [0, 25, 0], y: [0, 20, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-0 -right-20 w-[600px] h-[600px] rounded-full blur-3xl opacity-20"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(127,196,154,0.3) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(179,222,193,0.32) 0%, transparent 60%)',
          }}
          animate={{ x: [0, -30, 0], y: [0, -20, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
      </div>

      <div className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="mb-7 text-center"
        >
          <Link to="/" className="inline-flex items-center gap-3 group">
            <motion.div
              whileHover={{ scale: 1.05, rotate: -3 }}
              className="w-12 h-12 rounded-2xl flex items-center justify-center
                         bg-gradient-to-br from-cyan-vivid via-blue-bright to-sky-soft
                         shadow-xl shadow-cyan-vivid/30 dark:shadow-dark-cyan/25
                         ring-1 ring-white/20 dark:ring-white/5"
            >
              <Cpu className="w-6 h-6 text-white" strokeWidth={2.3} />
            </motion.div>
            <div className="leading-tight text-left">
              <span className="block text-xl font-bold tracking-tight
                               bg-gradient-to-r from-light-text via-cyan-vivid to-blue-bright
                               dark:from-dark-text dark:via-dark-cyan dark:to-dark-blue
                               bg-clip-text text-transparent">
                EVOM Tutor
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.14em]
                               text-light-text-muted/80 dark:text-dark-text-muted/80">
                Execution-Verified Optimization Modeling
              </span>
            </div>
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1], delay: 0.08 }}
          className="relative rounded-3xl overflow-hidden
                     bg-light-surface/70 dark:bg-dark-surface/70
                     backdrop-blur-2xl backdrop-saturate-150
                     border border-light-border/60 dark:border-dark-border/60
                     shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]"
        >
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-vivid/40 dark:via-dark-cyan/40 to-transparent" />
          <div
            className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-gradient-to-br from-cyan-vivid/20 via-blue-bright/10 to-transparent blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative p-7 sm:p-8">
            <div className="relative mb-6">
              <div className="grid grid-cols-2 p-1 rounded-2xl
                              bg-light-surface-alt/70 dark:bg-dark-surface-alt/70
                              border border-light-border/50 dark:border-dark-border/50">
                {(['signin', 'signup']).map((m) => {
                  const active = mode === m
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className="relative py-2.5 text-sm font-semibold tracking-tight rounded-xl"
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-tab-pill"
                          className="absolute inset-0 rounded-xl
                                     bg-gradient-to-r from-cyan-vivid to-blue-bright
                                     dark:from-dark-cyan dark:to-dark-blue
                                     shadow-lg shadow-cyan-vivid/25 dark:shadow-dark-cyan/20
                                     ring-1 ring-white/20 dark:ring-white/5"
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        />
                      )}
                      <span
                        className={`relative z-10 flex items-center justify-center gap-1.5 transition-colors duration-200
                          ${active ? 'text-white' : 'text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text'}`}
                      >
                        {m === 'signin' ? <LogIn className="w-4 h-4" strokeWidth={2.2} /> : <Sparkles className="w-4 h-4" strokeWidth={2.2} />}
                        {m === 'signin' ? 'Sign In' : 'Create Account'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.form
                key={mode}
                onSubmit={handleSubmit}
                initial={{ opacity: 0, x: isSignIn ? -12 : 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: isSignIn ? 12 : -12 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
                className="space-y-4"
              >
                {!isSignIn && (
                  <div>
                  <label className="block mb-1.5 text-xs font-semibold uppercase tracking-wider text-light-text-muted dark:text-dark-text-muted">
                    Full Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-light-text-muted dark:text-dark-text-muted">
                      <UserRound className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <input
                      type="text"
                      value={form.name}
                      onChange={update('name')}
                      placeholder="Ada Lovelace"
                      className={`${makeField('name')} pl-10 pr-3.5 py-3`}
                      autoComplete="name"
                    />
                  </div>
                </div>
                )}

                <div>
                  <label className="block mb-1.5 text-xs font-semibold uppercase tracking-wider text-light-text-muted dark:text-dark-text-muted">
                    Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-light-text-muted dark:text-dark-text-muted">
                      <Mail className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <input
                      type="email"
                      value={form.email}
                      onChange={update('email')}
                      placeholder="you@university.edu"
                      className={`${makeField('email')} pl-10 pr-3.5 py-3`}
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div>
                  <label className="block mb-1.5 text-xs font-semibold uppercase tracking-wider text-light-text-muted dark:text-dark-text-muted">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-light-text-muted dark:text-dark-text-muted">
                      <Lock className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={update('password')}
                      placeholder={isSignIn ? 'Enter your password' : 'At least 8 characters'}
                      className={`${makeField('password')} pl-10 pr-11 py-3`}
                      autoComplete={isSignIn ? 'current-password' : 'new-password'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={2} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>

                {!isSignIn && (
                  <div>
                    <label className="block mb-1.5 text-xs font-semibold uppercase tracking-wider text-light-text-muted dark:text-dark-text-muted">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-light-text-muted dark:text-dark-text-muted">
                        <Lock className="w-4 h-4" strokeWidth={2} />
                      </div>
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        value={form.confirm}
                        onChange={update('confirm')}
                        placeholder="Re-enter your password"
                        className={`${makeField('confirm')} pl-10 pr-11 py-3`}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-light-text-muted dark:text-dark-text-muted hover:text-light-text dark:hover:text-dark-text transition-colors"
                        aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      >
                        {showConfirm ? (
                          <EyeOff className="w-4 h-4" strokeWidth={2} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={2} />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {isSignIn ? (
                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label className="flex items-center gap-2 text-light-text-muted dark:text-dark-text-muted cursor-pointer select-none">
                      <input
                        type="checkbox"
                        className="w-3.5 h-3.5 rounded border-light-border dark:border-dark-border
                                   bg-light-surface dark:bg-dark-surface
                                   text-cyan-vivid dark:text-dark-cyan focus:ring-cyan-vivid/40 dark:focus:ring-dark-cyan/40"
                      />
                      Remember me
                    </label>
                    <a href="#" className="font-medium text-cyan-vivid dark:text-dark-cyan hover:underline underline-offset-2">
                      Forgot password?
                    </a>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 pt-0.5 text-xs text-light-text-muted dark:text-dark-text-muted">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 text-mint-fresh dark:text-dark-mint shrink-0" strokeWidth={2.2} />
                  <span>
                    By creating an account, you agree to our{' '}
                    <Link to="/legal#terms" className="font-medium text-cyan-vivid dark:text-dark-cyan hover:underline underline-offset-2">
                      Terms
                    </Link>{' '}
                    and{' '}
                    <Link to="/legal#privacy" className="font-medium text-cyan-vivid dark:text-dark-cyan hover:underline underline-offset-2">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </div>
                )}

                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileHover={isLoading ? {} : { scale: 1.015 }}
                  whileTap={isLoading ? {} : { scale: 0.98 }}
                  className={`group relative w-full mt-1.5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl
                             text-sm font-semibold tracking-tight text-white
                             bg-gradient-to-r from-cyan-vivid to-blue-bright
                             dark:from-dark-cyan dark:to-dark-blue
                             shadow-xl shadow-cyan-vivid/30 dark:shadow-dark-cyan/25
                             hover:shadow-2xl hover:shadow-cyan-vivid/40 dark:hover:shadow-dark-cyan/35
                             ring-1 ring-white/20 dark:ring-white/10
                             transition-all duration-300 ease-out
                             ${isLoading ? 'opacity-80 cursor-wait hover:brightness-100' : 'hover:brightness-110'}`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.2} />
                      <span>{isSignIn ? 'Authenticating…' : 'Creating account…'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isSignIn ? 'Sign In' : 'Create Account'}</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={2.2} />
                    </>
                  )}
                </motion.button>

                <AnimatePresence>
                  {errorMessage ? (
                    <motion.div
                      key="auth-error"
                      role="alert"
                      initial={{ opacity: 0, y: -4, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -4, height: 0 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="mt-4"
                    >
                      <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl
                                      bg-rose-blush/10 dark:bg-rose-blush/10
                                      border border-rose-blush/30 dark:border-rose-blush/25">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-blush" strokeWidth={2.2} />
                        <p className="text-xs leading-5 text-rose-blush dark:text-rose-blush">
                          {errorMessage}
                        </p>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </motion.form>
            </AnimatePresence>

            <div className="relative mt-6 pt-5 border-t border-light-border/50 dark:border-dark-border/50">
              <p className="text-center text-sm text-light-text-muted dark:text-dark-text-muted">
              {isSignIn ? "Don't have an account?" : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMessage('')
                  setMode(isSignIn ? 'signup' : 'signin')
                }}
                className="font-semibold text-cyan-vivid dark:text-dark-cyan hover:underline underline-offset-2"
              >
                {isSignIn ? 'Create one' : 'Sign In instead'}
              </button>
            </p>
            </div>
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="mt-6 text-center text-xs text-light-text-muted dark:text-dark-text-muted"
        >
          Secured by deterministic sandbox execution · Powered by PyTorch Actor-Critic RL
        </motion.p>
      </div>
    </div>
  )
}
