import { createContext, useCallback, useMemo, useRef, useState } from 'react'

const WorkspaceContext = createContext(null)

const DEFAULT_CODE = `# Select a problem from the Problem Explorer to begin.`

export function WorkspaceProvider({ children }) {
  const workspaceRef = useRef(null)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerMode, setDrawerMode] = useState('idle')
  const [drawHighlight, setDrawHighlight] = useState(0)
  const [drawerTriggerRun, setDrawerTriggerRun] = useState({ id: 0, payload: null })

  const [code, setCode] = useState(DEFAULT_CODE)
  const [telemetry, setTelemetry] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [totalScore, setTotalScore] = useState(0)
  const [activeProblem, setActiveProblem] = useState(null)

  const navigateToWorkspace = useCallback((focus = 'scroll') => {
    if (workspaceRef.current?.scrollIntoWorkspace) {
      workspaceRef.current.scrollIntoWorkspace()
    }
    if (focus === 'analysis') {
      if (workspaceRef.current?.triggerHighlight) {
        workspaceRef.current.triggerHighlight()
      } else {
        setDrawerOpen(true)
        setDrawHighlight((h) => h + 1)
      }
    }
    if (focus === 'telemetry') {
      setDrawerOpen(true)
      setDrawHighlight((h) => h + 1)
      setDrawerTriggerRun((t) => ({ id: (t?.id ?? 0) + 1, payload: {} }))
    }
  }, [])

  const value = useMemo(() => ({
    workspaceRef,
    drawerOpen,
    setDrawerOpen,
    drawerMode,
    setDrawerMode,
    drawHighlight,
    setDrawHighlight,
    drawerTriggerRun,
    setDrawerTriggerRun,
    navigateToWorkspace,
    code,
    setCode,
    telemetry,
    setTelemetry,
    analysis,
    setAnalysis,
    totalScore,
    setTotalScore,
    activeProblem,
    setActiveProblem,
    DEFAULT_CODE,
  }), [
    drawerOpen,
    drawerMode,
    drawHighlight,
    drawerTriggerRun,
    navigateToWorkspace,
    code,
    telemetry,
    analysis,
    totalScore,
    activeProblem,
  ])

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  )
}

export default WorkspaceContext
