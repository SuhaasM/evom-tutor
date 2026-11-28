import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Float, Points, PointMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { useTheme } from '../context/useTheme'

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function useStablePositions() {
  return useMemo(() => {
    const rand = mulberry32(42)
    const N = 320
    const arr = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const radius = 2.4 + rand() * 3.2
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      arr[i * 3 + 0] = radius * Math.sin(phi) * Math.cos(theta)
      arr[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.75
      arr[i * 3 + 2] = radius * Math.cos(phi)
    }
    return arr
  }, [])
}

function NodeCloud({ positions, core }) {
  const pointsRef = useRef()
  const { pointer } = useThree()

  useFrame((state) => {
    if (!pointsRef.current) return
    const t = state.clock.getElapsedTime()
    pointsRef.current.rotation.y = t * 0.04
    pointsRef.current.rotation.x = Math.sin(t * 0.08) * 0.08
    pointsRef.current.position.x = THREE.MathUtils.lerp(
      pointsRef.current.position.x,
      pointer.x * 0.6,
      0.05,
    )
    pointsRef.current.position.y = THREE.MathUtils.lerp(
      pointsRef.current.position.y,
      pointer.y * 0.35,
      0.05,
    )
  })

  return (
    <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.6}>
      <Points ref={pointsRef} positions={positions} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          vertexColors={false}
          color={core}
          size={0.05}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </Points>
    </Float>
  )
}

function ConnectionLines({ positions, core }) {
  const ref = useRef()
  const { pointer } = useThree()

  const { geometry } = useMemo(() => {
    const rand = mulberry32(7)
    const N = positions.length / 3
    const maxEdges = 900
    const linePositions = new Float32Array(maxEdges * 6)
    let edgeCount = 0
    const maxDist = 1.2

    outer: for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const dx = positions[i * 3] - positions[j * 3]
        const dy = positions[i * 3 + 1] - positions[j * 3 + 1]
        const dz = positions[i * 3 + 2] - positions[j * 3 + 2]
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 < maxDist * maxDist && rand() < 0.55) {
          const o = edgeCount * 6
          linePositions[o + 0] = positions[i * 3]
          linePositions[o + 1] = positions[i * 3 + 1]
          linePositions[o + 2] = positions[i * 3 + 2]
          linePositions[o + 3] = positions[j * 3]
          linePositions[o + 4] = positions[j * 3 + 1]
          linePositions[o + 5] = positions[j * 3 + 2]
          edgeCount++
          if (edgeCount >= maxEdges) break outer
        }
      }
    }

    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.BufferAttribute(linePositions, 3))
    geom.setDrawRange(0, edgeCount * 2)
    return { geometry: geom }
  }, [positions])

  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.getElapsedTime()
    ref.current.rotation.y = t * 0.04
    ref.current.rotation.x = Math.sin(t * 0.08) * 0.08
    ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, pointer.x * 0.6, 0.05)
    ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, pointer.y * 0.35, 0.05)
  })

  return (
    <lineSegments ref={ref} geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial
        color={core}
        transparent
        opacity={0.18}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </lineSegments>
  )
}

function Scene() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const positions = useStablePositions()
  const core = isDark ? '#4FAFD4' : '#78C0E0'
  const edge = isDark ? '#1FA8DB' : '#2DC7FF'

  return (
    <group>
      <ambientLight intensity={0.6} />
      <NodeCloud positions={positions} core={core} />
      <ConnectionLines positions={positions} core={edge} />
    </group>
  )
}

export default function HeroBackground() {
  return (
    <div className="absolute inset-0 pointer-events-none select-none">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6], fov: 55 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Scene />
      </Canvas>
    </div>
  )
}
