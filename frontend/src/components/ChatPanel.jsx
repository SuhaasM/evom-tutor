import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Bot, User, Sparkles, Lightbulb, AlertCircle, KeyRound } from 'lucide-react'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { useWorkspace } from '../context/useWorkspace'

const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const SYSTEM_PROMPT_SOCRATIC = `Act as the EVOM Socratic Tutor. Use the provided hardware telemetry and PyTorch Actor-Critic strategy to guide the user. DO NOT provide the direct code solution. Ask guiding questions. Focus on Big-O analysis, memory hierarchy, algorithmic paradigms, and the specific optimization strategy recommended by the RL policy (ALGORITHMIC_SHIFT, SPACE_TIME_TRADEOFF, LOOP_OPTIMIZATION, MEMORY_REDUCTION, CACHE_LOCALITY). Keep responses concise, pithy, and intellectually stimulating — one to three short paragraphs plus a targeted follow-up question.`

const SYSTEM_PROMPT_SOLUTION = `The user has requested the direct solution. Provide the optimal Python code and explain mathematically why it is superior based on the CPU/Memory telemetry. Format code inside triple-backtick Python Markdown blocks. Structure your answer: 1) Optimal code block, 2) Time-complexity derivation with asymptotic notation, 3) Space-complexity analysis with concrete byte estimates, 4) Telemetry delta: compare CPU ticks / memory bytes against the user's measurements and explain the gap.`

const initialMessages = [
  {
    id: 1,
    role: 'assistant',
    content: "Welcome! I'm your Socratic AI tutor. Instead of giving you direct answers, I'll guide you with thoughtful questions. Run your code in the editor to the right — I'll pick up the telemetry automatically. What optimization challenge would you like to explore today?",
    timestamp: Date.now() - 60000,
  },
]

const bubbleVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 400, damping: 28 },
  },
}

function formatBytes(b) {
  if (b == null) return 'N/A'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}

function formatTicks(t) {
  if (t == null) return 'N/A'
  if (t < 1000) return `${t} µs`
  if (t < 1_000_000) return `${(t / 1000).toFixed(1)} ms`
  return `${(t / 1_000_000).toFixed(2)} s`
}

function renderMarkdownSegments(content) {
  if (!content) return null
  const parts = []
  const regex = /```(\w+)?\n([\s\S]*?)```/g
  let lastIndex = 0
  let match
  let segmentId = 0
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const prose = content.slice(lastIndex, match.index)
      if (prose.trim().length > 0) {
        parts.push(
          <div key={`prose-${segmentId++}`} className="whitespace-pre-wrap leading-relaxed">
            {prose}
          </div>,
        )
      }
    }
    const lang = match[1] || 'python'
    const code = match[2]
    parts.push(
      <pre
        key={`code-${segmentId++}`}
        className="my-2 rounded-xl overflow-x-auto
                   bg-slate-950/95 text-slate-100
                   border border-slate-700/60 shadow-inner
                   text-[12.5px] leading-5"
      >
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-700/60 bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-400 font-mono">
          <KeyRound className="w-3 h-3" />
          <span>{lang}</span>
        </div>
        <code className="block p-3 font-mono">{code}</code>
      </pre>,
    )
    lastIndex = regex.lastIndex
  }
  if (lastIndex < content.length) {
    const prose = content.slice(lastIndex)
    if (prose.trim().length > 0) {
      parts.push(
        <div key={`prose-${segmentId++}`} className="whitespace-pre-wrap leading-relaxed">
          {prose}
        </div>,
      )
    }
  }
  return parts.length > 0 ? parts : <div className="whitespace-pre-wrap leading-relaxed">{content}</div>
}

export default function ChatPanel() {
  const { code, telemetry, analysis } = useWorkspace()

  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [apiError, setApiError] = useState(null)
  const scrollRef = useRef(null)
  const nextIdRef = useRef(100)

  const genAI = useMemo(() => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || !apiKey.trim().length) {
      return null
    }
    try {
      return new GoogleGenerativeAI(apiKey)
    } catch {
      return null
    }
  }, [])

  const geminiReady = !!genAI

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isTyping])

  const buildContextBlock = useCallback(() => {
    const lines = []
    lines.push('--- CURRENT CONTEXT SNAPSHOT ---')
    lines.push('[Active code in Monaco Editor]:')
    lines.push('```python')
    lines.push(code || '(empty)')
    lines.push('```')
    if (telemetry) {
      lines.push('[Execution Telemetry from Execution Drawer]:')
      lines.push(
        typeof telemetry.runtimeMicros === 'number' &&
          telemetry.runtimeMicros > 0 &&
          telemetry.runtimeMicros < 1000
          ? `- Runtime: ${telemetry.runtimeMicros} µs`
          : `- Runtime: ${telemetry.runtimeMs ?? 'N/A'} ms`,
      )
      lines.push(`- CPU ticks: ${formatTicks(telemetry.cpuTicks)}`)
      lines.push(`- Memory: ${formatBytes(telemetry.memoryBytes)}`)
      if (telemetry.testCases) {
        lines.push(
          `- Test cases: ${telemetry.testCases.passed}/${telemetry.testCases.total} passed`,
        )
      }
      if (telemetry.returnValue) {
        lines.push(`- Return value: ${telemetry.returnValue}`)
      }
    } else {
      lines.push('[Execution Telemetry]: Not yet available — user has not run the code.')
    }
    if (analysis) {
      lines.push('[RL-Augmented Analysis]:')
      lines.push(`- Status: ${analysis.status}`)
      lines.push(`- Time complexity: ${analysis.timeComplexity}`)
      lines.push(`- Space complexity: ${analysis.spaceComplexity}`)
      lines.push(`- Optimality score: ${analysis.optimalityScore}/100`)
      lines.push(`- Headline: ${analysis.headline}`)
      if (analysis.recommendations && analysis.recommendations.length) {
        lines.push('- Recommendations:')
        analysis.recommendations.forEach((r, i) => lines.push(`  ${i + 1}. ${r}`))
      }
      if (analysis.timeBreakdown && analysis.timeBreakdown.length) {
        lines.push('- Time complexity breakdown:')
        analysis.timeBreakdown.forEach((b) =>
          lines.push(`  • [${b.weight}] ${b.label} — ${b.note}`),
        )
      }
      const labels = ['ALGORITHMIC_SHIFT', 'SPACE_TIME_TRADEOFF', 'LOOP_OPTIMIZATION', 'MEMORY_REDUCTION', 'CACHE_LOCALITY']
      const score = analysis.optimalityScore ?? 50
      const recommendedAction =
        score >= 90
          ? labels[4]
          : score >= 75
            ? labels[2]
            : score >= 55
              ? labels[1]
              : score >= 35
                ? labels[3]
                : labels[0]
      lines.push(`- RL Actor-Critic recommended action: ${recommendedAction}`)
    } else {
      lines.push('[RL-Augmented Analysis]: Not yet computed — user has not run the code.')
    }
    lines.push('--- END CONTEXT SNAPSHOT ---')
    return lines.join('\n')
  }, [code, telemetry, analysis])

  const sendToGemini = useCallback(
    async (userContent, systemPromptOverride) => {
      if (!genAI) {
        setApiError(
          'VITE_GEMINI_API_KEY is not configured. Add your key to frontend/.env.local and restart the dev server.',
        )
        return null
      }
      setApiError(null)
      try {
        const model = genAI.getGenerativeModel({ model: GEMINI_MODEL })
        const contextBlock = buildContextBlock()
        const systemPrompt = systemPromptOverride || SYSTEM_PROMPT_SOCRATIC
        const fullPrompt = `${systemPrompt}\n\n${contextBlock}\n\nUser message:\n${userContent}`
        const result = await model.generateContent(fullPrompt)
        const response = await result.response
        const text = response.text()
        return text
      } catch (err) {
        console.error('[EVOM] Gemini request failed:', err)
        const msg =
          err?.message ||
          (err?.toString ? err.toString() : 'Unknown Gemini error. Check console for details.')
        setApiError(msg.length > 120 ? msg.slice(0, 120) + '…' : msg)
        return null
      }
    },
    [genAI, buildContextBlock],
  )

  const appendAssistant = useCallback((assistantText) => {
    nextIdRef.current += 1
    const id = nextIdRef.current
    setMessages((prev) => [
      ...prev,
      {
        id,
        role: 'assistant',
        content: assistantText,
        timestamp: Date.now(),
      },
    ])
  }, [])

  const appendUser = useCallback((userText) => {
    nextIdRef.current += 1
    const id = nextIdRef.current
    setMessages((prev) => [
      ...prev,
      {
        id,
        role: 'user',
        content: userText,
        timestamp: Date.now(),
      },
    ])
    return id
  }, [])

  const handleSendMessage = async () => {
    if (!input.trim()) return
    const text = input
    setInput('')
    appendUser(text)
    setIsTyping(true)
    try {
      const reply = await sendToGemini(text, null)
      if (reply) appendAssistant(reply)
    } catch (err) {
      console.error('[EVOM] handleSendMessage fatal error:', err)
      const msg =
        err?.message ||
        (err?.toString ? err.toString() : 'Chat request failed unexpectedly.')
      setApiError(msg.length > 120 ? msg.slice(0, 120) + '…' : msg)
    } finally {
      setIsTyping(false)
    }
  }

  const handleRevealSolution = async () => {
    appendUser('[REQUEST] Please reveal the optimal solution for the current code and telemetry.')
    setIsTyping(true)
    try {
      const prompt =
        analysis?.headline && analysis?.timeComplexity
          ? `User's current code analysis headline: ${analysis.headline}. Current complexity: T=${analysis.timeComplexity}, S=${analysis.spaceComplexity}. Optimality score: ${analysis.optimalityScore}/100.`
          : 'The user is working on a Python optimization problem. Produce the canonical optimal solution for the pattern observed in their code (sorting, searching, two-pointer, DP, hash-map, etc.).'
      const reply = await sendToGemini(prompt, SYSTEM_PROMPT_SOLUTION)
      if (reply) appendAssistant(reply)
    } catch (err) {
      console.error('[EVOM] handleRevealSolution fatal error:', err)
      const msg =
        err?.message ||
        (err?.toString ? err.toString() : 'Solution request failed unexpectedly.')
      setApiError(msg.length > 120 ? msg.slice(0, 120) + '…' : msg)
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const contextBadge = useMemo(() => {
    if (telemetry && analysis) return 'Live telemetry active'
    if (code && code.length > 0) return 'Code context synced'
    return 'Awaiting first run'
  }, [code, telemetry, analysis])

  return (
    <motion.div
      className="flex flex-col h-full min-h-0 bg-light-surface dark:bg-dark-surface
                 border border-light-border dark:border-dark-border
                 rounded-2xl overflow-hidden shadow-lg"
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1], delay: 0.1 }}
    >
      <div className="flex items-center justify-between px-5 py-4
                      border-b border-light-border dark:border-dark-border
                      bg-gradient-to-r from-sky-soft/10 to-mint-fresh/10
                      dark:from-dark-sky/10 dark:to-dark-mint/10">
        <div className="flex items-center gap-3">
          <motion.div
            className="w-10 h-10 rounded-xl flex items-center justify-center
                       bg-gradient-to-br from-cyan-vivid to-blue-bright
                       shadow-lg shadow-cyan-vivid/25"
            animate={{
              boxShadow: [
                '0 4px 14px rgba(45, 199, 255, 0.25)',
                '0 4px 20px rgba(45, 199, 255, 0.4)',
                '0 4px 14px rgba(45, 199, 255, 0.25)',
              ],
            }}
            transition={{ duration: 2.5, repeat: Infinity }}
          >
            <Sparkles className="w-5 h-5 text-white" />
          </motion.div>
          <div>
            <h2 className="font-semibold text-light-text dark:text-dark-text text-sm">
              Socratic AI Tutor
            </h2>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${geminiReady ? 'bg-mint-fresh animate-pulse' : 'bg-amber-400'}`}
              />
              <span className="text-xs text-light-text-muted dark:text-dark-text-muted">
                {geminiReady ? 'Gemini 3 Flash · ' + contextBadge : 'API key missing'}
              </span>
            </div>
          </div>
        </div>

        <motion.button
          onClick={handleRevealSolution}
          whileHover={{ scale: 1.04, y: -1 }}
          whileTap={{ scale: 0.96 }}
          disabled={isTyping || !geminiReady}
          className={`group relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl
                      text-xs font-semibold whitespace-nowrap
                      transition-all duration-200
                      backdrop-blur-md
                      ${geminiReady && !isTyping
                        ? 'bg-white/70 dark:bg-slate-900/60 text-light-text dark:text-dark-text border border-cyan-vivid/30 dark:border-dark-cyan/40 shadow-[0_2px_14px_rgba(45,199,255,0.18)] hover:bg-white dark:hover:bg-slate-800/70'
                        : 'bg-gray-warm/50 dark:bg-dark-surface-alt/60 text-light-text-muted dark:text-dark-text-muted border border-light-border/70 dark:border-dark-border/70 cursor-not-allowed'}
                      `}
          title={geminiReady ? 'Generate the canonical optimal solution with mathematical justification' : 'Configure VITE_GEMINI_API_KEY to unlock'}
        >
          <div
            className={`w-6 h-6 rounded-lg flex items-center justify-center
                        ${geminiReady && !isTyping
                          ? 'bg-gradient-to-br from-amber-300 to-orange-400 shadow-md shadow-amber-300/30'
                          : 'bg-slate-300/60 dark:bg-slate-700/60'}`}
          >
            <Lightbulb
              className={`w-3.5 h-3.5 ${geminiReady && !isTyping ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}
              strokeWidth={2.5}
            />
          </div>
          Reveal Solution
        </motion.button>
      </div>

      {apiError && (
        <motion.div
          initial={{ opacity: 0, y: -4, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -4, height: 0 }}
          className="flex items-start gap-2 px-4 py-2.5 border-b border-rose-200/60 dark:border-rose-900/40
                     bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" strokeWidth={2.2} />
          <span className="text-xs leading-relaxed">{apiError}</span>
        </motion.div>
      )}

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto min-h-0 px-5 py-6 space-y-5
                   bg-light-bg/50 dark:bg-dark-bg/30"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              variants={bubbleVariants}
              initial="hidden"
              animate="visible"
              className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center
                  ${msg.role === 'user'
                    ? 'bg-gradient-to-br from-rose-blush to-rose-blush/80 dark:from-dark-rose dark:to-dark-rose/80'
                    : 'bg-gradient-to-br from-sky-soft to-cyan-vivid dark:from-dark-sky dark:to-dark-cyan'
                  }`}
              >
                {msg.role === 'user' ? (
                  <User className="w-4 h-4 text-white" strokeWidth={2.5} />
                ) : (
                  <Bot className="w-4 h-4 text-white" strokeWidth={2.5} />
                )}
              </div>

              <div
                className={`flex flex-col gap-1 max-w-[88%]
                  ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <motion.div
                  layout
                  className={`px-4 py-3 rounded-2xl text-sm
                    ${msg.role === 'user'
                      ? 'bg-gradient-to-br from-cyan-vivid to-blue-bright text-white rounded-br-md shadow-md shadow-cyan-vivid/20 leading-relaxed whitespace-pre-wrap'
                      : 'bg-light-surface dark:bg-dark-surface-alt text-light-text dark:text-dark-text border border-light-border dark:border-dark-border rounded-bl-md shadow-sm'
                    }`}
                >
                  {msg.role === 'assistant' ? renderMarkdownSegments(msg.content) : msg.content}
                </motion.div>
              </div>
            </motion.div>
          ))}

          {isTyping && (
            <motion.div
              variants={bubbleVariants}
              initial="hidden"
              animate="visible"
              className="flex gap-3"
            >
              <div className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center
                              bg-gradient-to-br from-sky-soft to-cyan-vivid dark:from-dark-sky dark:to-dark-cyan">
                <Bot className="w-4 h-4 text-white" strokeWidth={2.5} />
              </div>
              <div className="px-5 py-4 rounded-2xl rounded-bl-md
                              bg-light-surface dark:bg-dark-surface-alt
                              border border-light-border dark:border-dark-border shadow-sm">
                <motion.div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="w-2 h-2 rounded-full bg-sky-soft dark:bg-dark-sky"
                      animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        delay: i * 0.15,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="p-4 border-t border-light-border dark:border-dark-border
                      bg-light-surface dark:bg-dark-surface">
        <div className="flex items-end gap-3">
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                geminiReady
                  ? 'Ask about optimization patterns… (auto-injects code + telemetry)'
                  : 'Set VITE_GEMINI_API_KEY in .env.local to activate the tutor'
              }
              rows={1}
              disabled={!geminiReady}
              className="w-full px-4 py-3 pr-12 rounded-xl resize-none
                         bg-light-surface-alt dark:bg-dark-surface-alt
                         border border-light-border dark:border-dark-border
                         text-light-text dark:text-dark-text
                         placeholder:text-light-text-muted dark:placeholder:text-dark-text-muted
                         focus:outline-none focus:ring-2 focus:ring-cyan-vivid/40 dark:focus:ring-dark-cyan/40
                         focus:border-transparent
                         transition-all duration-200
                         text-sm leading-relaxed
                         disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ minHeight: '48px', maxHeight: '120px' }}
            />
          </div>
          <motion.button
            onClick={handleSendMessage}
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95 }}
            disabled={!input.trim() || !geminiReady || isTyping}
            className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center
                       transition-all duration-200
                       ${input.trim() && geminiReady && !isTyping
                         ? 'bg-gradient-to-br from-cyan-vivid to-blue-bright text-white shadow-lg shadow-cyan-vivid/30 hover:shadow-cyan-vivid/40'
                         : 'bg-gray-warm dark:bg-dark-surface-alt text-light-text-muted dark:text-dark-text-muted cursor-not-allowed'
                       }`}
          >
            <Send className="w-5 h-5" strokeWidth={2.5} />
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}
