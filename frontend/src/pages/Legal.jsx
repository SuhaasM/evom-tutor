import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  ArrowLeft,
  FileText,
  Shield,
  HandCoins,
  Cookie,
  CheckCircle2,
} from 'lucide-react'
import { useTheme } from '../context/useTheme'

const sections = [
  { key: 'privacy', label: 'Privacy Policy', Icon: Shield },
  { key: 'terms', label: 'Terms of Service', Icon: HandCoins },
  { key: 'security', label: 'Security', Icon: ShieldCheck },
  { key: 'cookies', label: 'Cookies', Icon: Cookie },
]

const content = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated September 21, 2026',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'EVOM Tutor is built for learning. We only collect the minimum information necessary to provide the service: an email (if you sign up), your submitted source code, the execution traces produced by the sandbox, and the Socratic AI dialogue history associated with each run.',
          'We do not sell personal information, and we do not share raw source code with any third party outside the Docker sandbox.',
        ],
      },
      {
        heading: 'How we use it',
        body: [
          'Your code is evaluated solely to produce complexity analysis and Socratic feedback. Aggregated, anonymized run statistics may be used to improve the Actor-Critic engine. No individual submission is ever disclosed in published metrics.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'You may export, modify, or permanently delete your account and all associated submissions at any time from the upcoming settings panel. For GDPR / CCPA requests, contact privacy@evom.ai.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated September 21, 2026',
    sections: [
      {
        heading: 'Acceptance',
        body: [
          'By using EVOM Tutor, you agree to these Terms, our Privacy Policy, and the responsible use of the shared sandbox environment. Abuse of compute resources — including submitting workloads unrelated to algorithmic learning — may result in temporary or permanent suspension.',
        ],
      },
      {
        heading: 'Service description',
        body: [
          'EVOM Tutor provides an educational code execution and tutoring service. We intentionally run on best-effort capacity; there are no uptime SLAs during the prototype phase.',
        ],
      },
      {
        heading: 'Intellectual property',
        body: [
          'You retain ownership of any code you submit. You grant EVOM Tutor a limited license to execute that code in the Docker sandbox and to use anonymized traces for engine improvement.',
        ],
      },
      {
        heading: 'Limitation of liability',
        body: [
          'To the maximum extent permitted by law, EVOM Tutor is provided "as-is" without warranties of any kind, and the total cumulative liability for any claim is capped at the amount (if any) you paid for the service in the preceding 12 months.',
        ],
      },
    ],
  },
  security: {
    title: 'Security',
    updated: 'Last updated September 21, 2026',
    sections: [
      {
        heading: 'Sandbox guarantees',
        body: [
          'Every submission runs inside an unprivileged Docker container with read-only filesystem (except /tmp), no outbound networking, a 4 s wall-clock budget, 512 MB memory cap, and one vCPU. Containers are torn down after every run; nothing persists between submissions.',
        ],
      },
      {
        heading: 'Authentication & secrets',
        body: [
          'Session tokens are short-lived JWTs issued over HTTPS only. Credentials are never logged or serialized into telemetry. No backend component stores passwords in plaintext — only Argon2id hashes with a per-user salt.',
        ],
      },
      {
        heading: 'Reporting a vulnerability',
        body: [
          'If you find a security issue — including sandbox escapes or cross-run data leaks — please disclose it to security@evom.ai before any public posting. We respond to valid reports within 48 hours and credit responsible researchers in our changelog.',
        ],
      },
    ],
  },
  cookies: {
    title: 'Cookies',
    updated: 'Last updated September 21, 2026',
    sections: [
      {
        heading: 'Strictly necessary',
        body: [
          'We set exactly one first-party cookie to preserve your light/dark theme preference across sessions, keyed to the same identifier used by ThemeProvider. This cookie cannot be used to track you across sites.',
        ],
      },
      {
        heading: 'Authentication cookies',
        body: [
          'When signed in, we set a secure, HttpOnly, SameSite=Strict session cookie tied to your JWT. It expires with the session or after 7 days of inactivity, whichever comes first.',
        ],
      },
      {
        heading: 'Analytics & third parties',
        body: [
          'During the prototype phase, no tracking, advertising, or analytics cookies are set. Any future analytics will be opt-in and clearly labeled in an upcoming cookie consent banner.',
        ],
      },
    ],
  },
}

function hashToKey() {
  const key = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
  return key || 'privacy'
}

export default function Legal() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const location = useLocation()
  const navigate = useNavigate()
  const [active, setActive] = useState(() => hashToKey())

  const onPick = (key) => {
    setActive(key)
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `${location.pathname}#${key}`)
    }
  }

  const current = content[active] || content.privacy

  const panelBg =
    'bg-light-surface/70 dark:bg-dark-surface/70 backdrop-blur-xl border-light-border/60 dark:border-dark-border/60'

  return (
    <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <motion.div
          className="absolute -top-32 left-1/3 w-[520px] h-[520px] rounded-full blur-3xl opacity-22"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(79,175,212,0.35) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(120,192,224,0.28) 0%, transparent 60%)',
          }}
          animate={{ x: [0, 20, 0], y: [0, 15, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-0 right-1/4 w-[520px] h-[520px] rounded-full blur-3xl opacity-16"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(184,138,144,0.28) 0%, transparent 60%)'
              : 'radial-gradient(circle, rgba(219,171,177,0.22) 0%, transparent 60%)',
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
        className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 lg:gap-6"
      >
        <aside className={`rounded-3xl border shadow-sm ${panelBg} p-4 h-fit lg:sticky lg:top-28`}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center
                            bg-gradient-to-br from-cyan-vivid to-blue-bright
                            dark:from-dark-cyan dark:to-dark-blue
                            shadow-md shadow-cyan-vivid/25 dark:shadow-dark-cyan/20">
              <FileText className="w-4.5 h-4.5 text-white" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-light-text dark:text-dark-text">Legal</div>
              <div className="text-[11px] text-light-text-muted dark:text-dark-text-muted">Policies & disclosures</div>
            </div>
          </div>

          <ul className="space-y-0.5">
            {sections.map(({ key, label, Icon }) => {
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
                    {selected && (
                      <CheckCircle2 className="w-4 h-4 text-cyan-vivid dark:text-dark-cyan" strokeWidth={2.2} />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-4 pt-4 border-t border-light-border/40 dark:border-dark-border/40">
            <Link
              to="/docs"
              className="flex items-center justify-between px-2.5 py-2 rounded-xl text-sm
                         text-light-text-muted dark:text-dark-text-muted
                         hover:text-cyan-vivid dark:hover:text-dark-cyan
                         hover:bg-light-surface-alt/60 dark:hover:bg-dark-surface-alt/60
                         transition-all duration-200"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" strokeWidth={2} />
                Documentation & API
              </span>
            </Link>
          </div>
        </aside>

        <section className={`rounded-3xl border shadow-sm ${panelBg} p-6 sm:p-8 lg:p-10`}>
          <motion.article
            key={active}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="prose-custom max-w-none"
          >
            <div className="mb-6">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-light-text-muted/80 dark:text-dark-text-muted/80 mb-2">
                {current.updated}
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-light-text dark:text-dark-text">
                {current.title}
              </h2>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-cyan-vivid/30 dark:via-dark-cyan/30 to-transparent mb-8" />

            <div className="space-y-8">
              {current.sections.map((s, idx) => (
                <div key={idx}>
                  <h3 className="mb-3 text-lg lg:text-xl font-semibold tracking-tight text-light-text dark:text-dark-text">
                    {s.heading}
                  </h3>
                  <div className="space-y-3 text-sm lg:text-[15px] leading-7 text-light-text/90 dark:text-dark-text/90">
                    {s.body.map((para, pidx) => (
                      <p key={pidx} className="whitespace-pre-line">
                        {para}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 p-4 sm:p-5 rounded-2xl
                            bg-mint-fresh/10 dark:bg-dark-mint/8
                            border border-mint-fresh/25 dark:border-dark-mint/20
                            flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 mt-0.5 text-mint-fresh dark:text-dark-mint shrink-0" strokeWidth={2.2} />
              <p className="text-sm text-light-text-muted dark:text-dark-text-muted leading-relaxed">
                Placeholder policies. Replace with real legal text before any public launch.
              </p>
            </div>
          </motion.article>
        </section>
      </motion.div>
    </div>
  )
}
