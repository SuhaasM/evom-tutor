import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useTheme } from '../context/useTheme'

// Deterministic PRNG so the memory layout is stable across re-renders.
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Accepts either a clean label ("O(N^2)") or the backend's "O(N^2) [numeric: 3.0]"
// and normalises it into a single comparable magnitude level.
function complexityToLevel(raw) {
  if (raw === null || raw === undefined) return 0
  const text = String(raw).toUpperCase()
  const numeric = text.match(/NUMERIC:\s*(-?\d+(?:\.\d+)?)/)
  if (numeric) return parseFloat(numeric[1])
  // Placeholders from failed/unknown runs ("—", "Unknown", "Error") must not
  // be rendered as a real complexity classification.
  if (!text.includes('O(')) return 0
  if (text.includes('O(N!)')) return 7
  if (text.includes('O(2^N)') || text.includes('O(2**N)')) return 6
  if (text.includes('O(N^4)') || text.includes('O(N4)')) return 5
  if (text.includes('O(N^3)') || text.includes('O(N3)')) return 4
  if (text.includes('O(N^2)') || text.includes('O(N²)') || text.includes('O(N2)')) return 3
  if (text.includes('O(N LOG') || text.includes('O(N² LOG')) return 2.5
  if (text.includes('O(LOG')) return 1.5
  if (text.includes('O(1)')) return 1
  if (text.includes('O(N)')) return 2
  return 2
}

// ---------------------------------------------------------------------------
// Space complexity → heap topology
// ---------------------------------------------------------------------------
const SPACE_SCALAR = 'scalar' // O(1)            → one stable glowing cube
const SPACE_LINEAR = 'linear' // O(log N) / O(N) → sparse row of spheres
const SPACE_MATRIX = 'matrix' // O(N^2)+         → dense 3D cube matrix

const MATRIX_SIDE_COUNT = 125 // 5 * 5 * 5, the "dense" footprint (>100+ cells)
const LINEAR_ACTIVE_COUNT = 26
const LINEAR_IDLE_COUNT = 12

function spaceModeForLevel(level) {
  if (level <= 0) return SPACE_LINEAR
  if (level <= 1.2) return SPACE_SCALAR
  if (level <= 2.6) return SPACE_LINEAR
  return SPACE_MATRIX
}

function heapPaletteForMode(mode) {
  if (mode === SPACE_SCALAR) {
    return { color: '#0891b2', emissive: '#22d3ee', intensity: 0.9 }
  }
  if (mode === SPACE_MATRIX) {
    return { color: '#0d9488', emissive: '#2dd4bf', intensity: 0.55 }
  }
  return { color: '#10b981', emissive: '#34d399', intensity: 0.5 }
}

function buildScalarLayout() {
  return [{ x: 0, y: 0.95, z: 0, scale: 0.66, phase: 0 }]
}

function buildLinearLayout(count) {
  const items = []
  const span = 3.6
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1)
    items.push({
      x: -span / 2 + t * span,
      z: Math.sin(i * 1.2) * 0.28,
      y: 0.6 + (i % 3) * 0.22,
      scale: 0.17,
      phase: (i / count) * Math.PI * 2,
    })
  }
  return items
}

function buildMatrixLayout(count) {
  const side = Math.max(2, Math.ceil(Math.cbrt(count)))
  const gap = 0.42
  const rand = mulberry32(9001)
  const items = []
  for (let i = 0; i < count; i++) {
    const cx = i % side
    const cy = Math.floor(i / side) % side
    const cz = Math.floor(i / (side * side))
    items.push({
      x: (cx - (side - 1) / 2) * gap,
      y: 0.45 + cy * gap,
      z: (cz - (side - 1) / 2) * gap,
      scale: 0.14 + rand() * 0.05,
      phase: rand() * Math.PI * 2,
    })
  }
  return items
}

// ---------------------------------------------------------------------------
// Time complexity → call-stack motion profile (speed + agitation + colour)
// ---------------------------------------------------------------------------
function stackProfileForLevel(level) {
  if (level < 1.8) {
    // O(1) / O(log N) — calm, smooth vertical float.
    return {
      speed: 0.5,
      swing: 0.05,
      bob: 0.05,
      spin: 0,
      baseGlow: 0.22,
      pulse: 0.22,
      color: '#0284c7',
      emissive: '#22d3ee',
    }
  }
  if (level < 2.8) {
    // O(N) / O(N log N) — moderate rotation and bounce.
    return {
      speed: 1.15,
      swing: 0.12,
      bob: 0.1,
      spin: 0.6,
      baseGlow: 0.3,
      pulse: 0.5,
      color: '#0369a1',
      emissive: '#38bdf8',
    }
  }
  // O(N^2) and beyond — rapid spin, agitated pulse, amber/rose CPU-strain glow.
  return {
    speed: 2.9,
    swing: 0.28,
    bob: 0.16,
    spin: 2.4,
    baseGlow: 0.45,
    pulse: 1,
    color: '#b45309',
    emissive: '#fb7185',
  }
}

function CallStack({ level, active }) {
  const groupRef = useRef()
  const frames = useMemo(() => Array.from({ length: 7 }, (_, i) => i), [])
  const profile = active ? stackProfileForLevel(level) : stackProfileForLevel(0)

  useFrame((state) => {
    if (!groupRef.current) return
    const t = state.clock.getElapsedTime() * profile.speed
    groupRef.current.children.forEach((child, i) => {
      const wave = Math.sin(t + i * 0.6)
      const waveB = Math.cos(t * 0.7 + i * 0.45)
      child.position.x = THREE.MathUtils.lerp(child.position.x, wave * profile.swing, 0.18)
      child.position.y = i * 0.52 - 1.6 + waveB * profile.bob
      child.rotation.y += profile.spin * 0.02
      child.rotation.x += profile.spin * 0.01
      if (child.material) {
        child.material.emissiveIntensity = profile.baseGlow + Math.abs(wave) * profile.pulse
      }
    })
  })

  return (
    <group ref={groupRef} position={[-1.95, 0, 0]}>
      {frames.map((i) => (
        <mesh key={i} position={[0, i * 0.52 - 1.6, 0]}>
          <boxGeometry args={[1.25, 0.4, 1.25]} />
          <meshStandardMaterial
            color={profile.color}
            emissive={profile.emissive}
            emissiveIntensity={profile.baseGlow}
            transparent
            opacity={0.9}
            roughness={0.22}
            metalness={0.35}
          />
        </mesh>
      ))}
    </group>
  )
}

function HeapMemory({ mode, active }) {
  const ref = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const layout = useMemo(() => {
    if (mode === SPACE_SCALAR) return buildScalarLayout()
    if (mode === SPACE_MATRIX) return buildMatrixLayout(MATRIX_SIDE_COUNT)
    return buildLinearLayout(active ? LINEAR_ACTIVE_COUNT : LINEAR_IDLE_COUNT)
  }, [mode, active])
  const palette = heapPaletteForMode(mode)
  const useCube = mode !== SPACE_LINEAR

  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.getElapsedTime()
    const amp = active ? 1 : 0.3
    layout.forEach((p, i) => {
      if (mode === SPACE_SCALAR) {
        // A single, stable, slowly rotating glowing cube.
        dummy.position.set(p.x, p.y, p.z)
        dummy.scale.setScalar(p.scale)
        dummy.rotation.set(t * 0.22, t * 0.3, 0)
      } else {
        const bob = Math.sin(t * 1.2 + p.phase) * (mode === SPACE_MATRIX ? 0.045 : 0.09) * amp
        dummy.position.set(p.x, p.y + bob, p.z)
        dummy.scale.setScalar(p.scale * (1 + Math.sin(t * 2 + p.phase) * 0.06 * amp))
        dummy.rotation.set(t * 0.25 + p.phase, t * 0.32 + p.phase, 0)
      }
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      key={`${mode}-${layout.length}`}
      ref={ref}
      args={[undefined, undefined, Math.max(1, layout.length)]}
      position={[1.8, 0, 0]}
    >
      {useCube ? <boxGeometry args={[1, 1, 1]} /> : <sphereGeometry args={[1, 18, 18]} />}
      <meshStandardMaterial
        color={palette.color}
        emissive={palette.emissive}
        emissiveIntensity={palette.intensity}
        roughness={0.24}
        metalness={0.3}
      />
    </instancedMesh>
  )
}

function Scene({ timeLevel, spaceLevel, active }) {
  const groupRef = useRef()
  const heapMode = spaceModeForLevel(spaceLevel)

  useFrame((state) => {
    if (!groupRef.current) return
    const t = state.clock.getElapsedTime()
    // Slow, continuous presentation auto-rotation of the whole sandbox.
    groupRef.current.rotation.y = t * 0.09
    groupRef.current.rotation.x = Math.sin(t * 0.15) * 0.035
  })

  return (
    <group ref={groupRef}>
      <hemisphereLight color="#bae6fd" groundColor="#082f49" intensity={0.55} />
      <ambientLight intensity={0.28} />
      <directionalLight position={[4, 6, 5]} intensity={1.15} color="#e0f2fe" />
      {/* High-intensity point lights + low-roughness materials cast sharp highlights. */}
      <pointLight position={[-4.5, 3.5, -2]} intensity={55} color="#22d3ee" distance={20} />
      <pointLight position={[4.5, -1.5, 3]} intensity={30} color="#3b82f6" distance={18} />

      <CallStack level={timeLevel} active={active} />
      <HeapMemory mode={heapMode} active={active} />

      {/* Faint grid grounding the visualiser in a "virtual sandbox" aesthetic. */}
      <gridHelper
        args={[16, 32, '#0e7490', '#0b3a4a']}
        position={[0, -2, 0]}
        material-transparent
        material-opacity={0.28}
      />
    </group>
  )
}

function HudLabel({ className, title, subtitle, align }) {
  return (
    <div className={`absolute pointer-events-none ${className}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${align}`}>{title}</p>
      <p className="text-[10px] font-mono text-cyan-200/70">{subtitle}</p>
    </div>
  )
}

function stackLabelForLevel(level) {
  if (level < 1.8) return 'calm · O(1) / O(log N)'
  if (level < 2.8) return 'moderate · O(N)'
  return 'agitated · O(N²)+'
}

export default function Canvas3D({ analysis }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const timeLevel = complexityToLevel(analysis?.timeComplexity)
  const spaceLevel = complexityToLevel(analysis?.spaceComplexity)
  // Engagement is driven by real Big-O data only, so failed / unknown runs fall
  // back to the idle sandbox instead of fabricating a topology.
  const active = timeLevel > 0 || spaceLevel > 0
  const heapMode = spaceModeForLevel(spaceLevel)
  const heapCount =
    heapMode === SPACE_SCALAR
      ? 1
      : heapMode === SPACE_MATRIX
        ? MATRIX_SIDE_COUNT
        : active
          ? LINEAR_ACTIVE_COUNT
          : LINEAR_IDLE_COUNT

  const heapLabel = !active
    ? 'idle'
    : heapMode === SPACE_SCALAR
      ? 'O(1) · scalar cube'
      : heapMode === SPACE_MATRIX
        ? `${heapCount} dense cells`
        : `${heapCount} allocations`

  const shell = isDark
    ? 'bg-[#050b14] border-dark-border'
    : 'bg-gradient-to-br from-slate-50 to-cyan-50/60 border-light-border'

  return (
    <div className={`relative w-full h-full min-h-0 rounded-xl overflow-hidden border ${shell}`}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.6, 6.6], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene timeLevel={timeLevel} spaceLevel={spaceLevel} active={active} />
      </Canvas>

      {/* Overlay HUD — avoids loading 3D fonts while still labelling the scene. */}
      <div className="absolute inset-0 pointer-events-none p-3.5">
        <HudLabel
          className="left-16 top-1/2 -translate-y-1/2"
          align="text-sky-300"
          title="Call Stack"
          subtitle={active ? stackLabelForLevel(timeLevel) : 'idle'}
        />
        <HudLabel
          className="right-14 top-1/3"
          align="text-cyan-300"
          title="Heap Memory"
          subtitle={heapLabel}
        />

        <div className="absolute left-3.5 top-3.5 flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-500/80 dark:text-cyan-300/80">
            Memory Model
          </span>
          <span className="text-[10px] font-mono text-light-text-muted dark:text-dark-text-muted">
            {active ? 'live execution topology' : 'awaiting execution'}
          </span>
        </div>

        {active && (
          <div className="absolute left-3.5 bottom-3.5 flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold
                             bg-sky-500/15 text-sky-600 dark:text-sky-300
                             border border-sky-500/25 backdrop-blur-sm">
              time: {analysis?.timeComplexity ?? '—'}
            </span>
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold
                             bg-cyan-500/15 text-cyan-600 dark:text-cyan-300
                             border border-cyan-500/25 backdrop-blur-sm">
              space: {analysis?.spaceComplexity ?? '—'}
            </span>
          </div>
        )}

        {!active && (
          <div className="absolute inset-x-0 bottom-6 text-center">
            <p className="text-xs text-light-text-muted dark:text-dark-text-muted">
              Run your code to populate the call stack and heap allocations.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
