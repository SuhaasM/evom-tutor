import { useRef, useCallback, useState } from 'react'
import { Editor } from '@monaco-editor/react'
import { motion } from 'framer-motion'
import { Play, Copy, RotateCcw, FileCode, Loader2 } from 'lucide-react'
import { useTheme } from '../context/useTheme'
import { useWorkspace } from '../context/useWorkspace'

export default function CodeEditor({ onRun }) {
  const { theme } = useTheme()
  const monacoTheme = theme === 'dark' ? 'vs-dark' : 'light'

  const { code, setCode, DEFAULT_CODE, drawerMode } = useWorkspace()

  const [cursor, setCursor] = useState({ ln: 1, col: 1 })
  const editorRef = useRef(null)

  // Execution status is owned by WorkspacePanel.runSequence (single source of truth).
  const executing = drawerMode === 'loading'
  const statusText = executing ? 'Python · Dispatching to sandbox…' : 'Python · UTF-8'

  const handleEditorMount = (editor) => {
    editorRef.current = editor
    editor.onDidChangeCursorPosition((e) => {
      setCursor({ ln: e.position.lineNumber, col: e.position.column })
    })
  }

  const handleReset = () => {
    setCode(DEFAULT_CODE)
    if (editorRef.current) {
      editorRef.current.setValue(DEFAULT_CODE)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      /* silently ignore */
    }
  }

  const handleRun = useCallback(() => {
    if (executing) return
    // Delegate to WorkspacePanel.runSequence — the single source of truth for execution.
    if (onRun) onRun({ code, language: 'python', filename: 'main.py' })
  }, [executing, code, onRun])

  return (
    <motion.div
      className="flex flex-col h-full rounded-2xl overflow-hidden
                 border border-light-border dark:border-dark-border
                 shadow-[0_1px_3px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.2)]"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <div className="flex items-center justify-between px-4 py-2.5
                      bg-light-surface-alt dark:bg-dark-surface-alt
                      border-b border-light-border dark:border-dark-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
            <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
            <span className="w-3 h-3 rounded-full bg-[#28c840]" />
          </div>
          <div className="h-4 w-px bg-light-border dark:bg-dark-border" />
          <div className="flex items-center gap-2 text-light-text-muted dark:text-dark-text-muted">
            <FileCode className="w-4 h-4" />
            <span className="text-xs font-medium font-mono">main.py</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <motion.button
            onClick={handleReset}
            whileHover={{ backgroundColor: 'rgba(107,114,128,0.1)' }}
            whileTap={{ scale: 0.92 }}
            disabled={executing}
            className={`p-2 rounded-lg transition-colors duration-150
                       ${executing ? 'opacity-40 cursor-not-allowed text-light-text-muted/60 dark:text-dark-text-muted/60' : 'text-light-text-muted dark:text-dark-text-muted'}`}
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </motion.button>
          <motion.button
            onClick={handleCopy}
            whileHover={{ backgroundColor: 'rgba(107,114,128,0.1)' }}
            whileTap={{ scale: 0.92 }}
            disabled={executing}
            className={`p-2 rounded-lg transition-colors duration-150
                       ${executing ? 'opacity-40 cursor-not-allowed text-light-text-muted/60 dark:text-dark-text-muted/60' : 'text-light-text-muted dark:text-dark-text-muted'}`}
            title="Copy"
          >
            <Copy className="w-4 h-4" />
          </motion.button>
          <div className="h-6 w-px bg-light-border dark:bg-dark-border mx-1" />
          <motion.button
            onClick={handleRun}
            whileHover={executing ? {} : { scale: 1.03 }}
            whileTap={executing ? {} : { scale: 0.95 }}
            disabled={executing}
            aria-busy={executing}
            className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-lg shadow-sm text-xs font-semibold text-white transition-all duration-150
                       bg-gradient-to-r from-cyan-vivid to-blue-bright
                       dark:from-dark-cyan dark:to-dark-blue
                       ${executing ? 'opacity-80 cursor-wait' : 'hover:brightness-110'}`}
          >
            {executing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2.2} />
                Running…
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Run
              </>
            )}
          </motion.button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden
                      bg-light-surface dark:bg-dark-surface">
        <Editor
          height="100%"
          defaultLanguage="python"
          language="python"
          value={code}
          theme={monacoTheme}
          onMount={handleEditorMount}
          onChange={(value) => setCode(value ?? DEFAULT_CODE)}
          options={{
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
            fontLigatures: true,
            fontSize: 13,
            lineHeight: 22,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorSmoothCaretAnimation: 'on',
            cursorBlinking: 'smooth',
            renderLineHighlight: 'all',
            renderWhitespace: 'selection',
            automaticLayout: true,
            tabSize: 4,
            insertSpaces: true,
            wordWrap: 'off',
            padding: { top: 14, bottom: 14 },
            glyphMargin: false,
            folding: true,
            links: false,
            mouseWheelZoom: false,
            readOnly: executing,
            overviewRulerLanes: 0,
            hideCursorInOverviewRuler: true,
          }}
          loading={
            <div className="flex items-center justify-center h-full text-light-text-muted dark:text-dark-text-muted">
              <Loader2 className="w-5 h-5 animate-spin mr-2" strokeWidth={2} />
              <span className="text-sm font-medium">Loading editor…</span>
            </div>
          }
        />
      </div>

      <div className="flex items-center justify-between px-4 py-1.5
                      bg-light-surface-alt dark:bg-dark-surface-alt
                      border-t border-light-border dark:border-dark-border
                      text-[11px] font-mono
                      text-light-text-muted dark:text-dark-text-muted">
        <div className="flex items-center gap-4">
          <span>{statusText}</span>
          <span>LF</span>
          <span>UTF-8</span>
          <span>Spaces: 4</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Ln {cursor.ln}, Col {cursor.col}</span>
          <span>{code.split('\n').length} lines</span>
        </div>
      </div>
    </motion.div>
  )
}
