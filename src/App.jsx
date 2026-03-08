import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useRef, useState, useEffect, Suspense } from 'react'
import { Stars, OrbitControls, useTexture, Loader } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import gsap from 'gsap'

const originalWarn = console.warn
console.warn = (...args) => {
  if (args[0]?.includes?.('THREE.THREE.Clock')) return
  originalWarn.apply(console, args)
}

function CameraController({ selectedMeshRef, zoomDistance }) {
  const { camera, controls } = useThree()
  const homePosition = useRef(new THREE.Vector3(0, 0, 20))
  const isFollowing = useRef(false)

  useEffect(() => {
    if (!selectedMeshRef?.current) {
      isFollowing.current = false
      gsap.to(camera.position, {
        x: homePosition.current.x,
        y: homePosition.current.y,
        z: homePosition.current.z,
        duration: 1.5,
        ease: 'power2.inOut',
      })
      if (controls) {
        gsap.to(controls.target, {
          x: 0, y: 0, z: 0,
          duration: 1.5,
          ease: 'power2.inOut',
        })
      }
    } else {
      isFollowing.current = true
    }
  }, [selectedMeshRef, camera, controls])

  useFrame(() => {
    if (!selectedMeshRef?.current || !isFollowing.current) return
    const worldPos = new THREE.Vector3()
    selectedMeshRef.current.getWorldPosition(worldPos)
    const dist = zoomDistance ?? 3
    const desiredCamPos = new THREE.Vector3(
      worldPos.x + dist,
      worldPos.y + dist * 0.4,
      worldPos.z + dist
    )

    camera.position.lerp(desiredCamPos, 0.05)

    if (controls) {
      controls.target.lerp(worldPos, 0.1)
      controls.update()
    }
  })

  return null
}

function OrbitRing({ radius }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius - 0.03, radius + 0.03, 128]} />
      <meshBasicMaterial color="white" side={2} transparent opacity={0.25} />
    </mesh>
  )
}

function Sun({ onClick }) {
  const sunRef = useRef()

  useFrame(() => {
    if (sunRef.current) sunRef.current.rotation.y += 0.002
  })

  return (
    <mesh
      ref={sunRef}
      onClick={(e) => {
        e.stopPropagation()
        onClick(sunRef, 6)
      }}
    >
      <sphereGeometry args={[2, 64, 64]} />
      <meshBasicMaterial color="#FDB813" />
    </mesh>
  )
}

function Moon({ onMoonClick, isPaused }) {
  const moonRef = useRef()

  useFrame(() => {
    if (moonRef.current) moonRef.current.rotation.y += 0.02
  })

  return (
    <mesh
      ref={moonRef}
      position={[1.5, 0, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onMoonClick(moonRef, 1)
      }}
    >
      <sphereGeometry args={[0.2, 32, 32]} />
      <meshStandardMaterial color="#CCCCCC" roughness={0.9} metalness={0.1} />
    </mesh>
  )
}

function MoonOrbit({ onMoonClick, isMoonSelected }) {
  const orbitRef = useRef()

  useFrame(() => {
    if (orbitRef.current && !isMoonSelected) {
      orbitRef.current.rotation.y += 0.02
    }
  })

  return (
    <group ref={orbitRef}>
      <Moon onMoonClick={onMoonClick} isPaused={isMoonSelected} />
    </group>
  )
}

function Earth({ onEarthClick, onMoonClick, isEarthSelected, isMoonSelected }) {
  const earthRef = useRef()
  const [colorMap, topologyMap] = useTexture(['/earth.jpg', '/earth-topology.png'])

  useFrame(() => {
    if (earthRef.current) earthRef.current.rotation.y += 0.005
  })

  return (
    <group position={[5, 0, 0]}>
      <mesh
        ref={earthRef}
        onClick={(e) => {
          e.stopPropagation()
          onEarthClick(earthRef, 2)
        }}
      >
        <sphereGeometry args={[0.7, 64, 64]} />
        <meshStandardMaterial
          map={colorMap}
          displacementMap={topologyMap}
          displacementScale={0.05}
        />
      </mesh>

      <MoonOrbit onMoonClick={onMoonClick} isMoonSelected={isMoonSelected} />
    </group>
  )
}

function EarthOrbit({ onEarthClick, onMoonClick, isEarthSelected, isMoonSelected }) {
  const orbitRef = useRef()

  useFrame(() => {
    if (orbitRef.current && !isEarthSelected && !isMoonSelected) {
      orbitRef.current.rotation.y += 0.01
    }
  })

  return (
    <group ref={orbitRef}>
      <Earth
        onEarthClick={onEarthClick}
        onMoonClick={onMoonClick}
        isEarthSelected={isEarthSelected}
        isMoonSelected={isMoonSelected}
      />
    </group>
  )
}

function Planet({ id, size, color, distance, speed, onPlanetClick, isSelected }) {
  const planetRef = useRef()
  const orbitRef = useRef()

  useFrame(() => {
    if (orbitRef.current && !isSelected) {
      orbitRef.current.rotation.y += speed
    }
    if (planetRef.current) {
      planetRef.current.rotation.y += 0.01
    }
  })

  return (
    <group ref={orbitRef}>
      <mesh
        ref={planetRef}
        position={[distance, 0, 0]}
        onClick={(e) => {
          e.stopPropagation()
          onPlanetClick(id, planetRef, size * 3.5)
        }}
      >
        <sphereGeometry args={[size, 64, 64]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  )
}

export default function App() {
  const [selectedId, setSelectedId] = useState(null)
  const [focusMeshRef, setFocusMeshRef] = useState(null)
  const [focusZoom, setFocusZoom] = useState(3)

  const selectObject = (id, meshRef, zoom) => {
    setSelectedId(id)
    setFocusMeshRef(meshRef)
    setFocusZoom(zoom)
  }

  const deselect = () => {
    setSelectedId(null)
    setFocusMeshRef(null)
  }

  return (
    <div style={{ width: '100vw', height: '100vh', background: 'black', position: 'relative' }}>
      {/* Overlay: show selected object name */}
      {selectedId && (
        <div style={{
          position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)',
          color: 'white', fontFamily: 'monospace', fontSize: 14,
          background: 'rgba(255,255,255,0.1)', padding: '6px 18px',
          borderRadius: 20, backdropFilter: 'blur(6px)', zIndex: 10,
          letterSpacing: 2, textTransform: 'uppercase',
          border: '1px solid rgba(255,255,255,0.2)'
        }}>
          {selectedId} — <span
            onClick={deselect}
            style={{ cursor: 'pointer', opacity: 0.7 }}
          >✕ deselect</span>
        </div>
      )}

      <Canvas camera={{ position: [0, 8, 20], fov: 60 }} onPointerMissed={deselect}>
        <Suspense fallback={null}>
          <CameraController selectedMeshRef={focusMeshRef} zoomDistance={focusZoom} />

          <OrbitControls
            enablePan={true}
            enableZoom={true}
            enableRotate={true}
            maxDistance={60}
            minDistance={1}
          />

          <ambientLight intensity={0.3} />
          <pointLight position={[0, 0, 0]} intensity={80} distance={150} decay={2} />
          <Sun onClick={(ref, zoom) => selectObject('sun', ref, zoom)} />

          <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
          <OrbitRing radius={5} />
          <OrbitRing radius={8} />
          <OrbitRing radius={11} />
          <EarthOrbit
            isEarthSelected={selectedId === 'earth'}
            isMoonSelected={selectedId === 'moon'}
            onEarthClick={(ref, zoom) => selectObject('earth', ref, zoom)}
            onMoonClick={(ref, zoom) => selectObject('moon', ref, zoom)}
          />

          {/* Mars — FIX: stable string ID, not ref comparison */}
          <Planet
            id="mars"
            size={0.5}
            color="#FF4422"
            distance={8}
            speed={0.008}
            onPlanetClick={selectObject}
            isSelected={selectedId === 'mars'}
          />

          {/* Jupiter — FIX: stable string ID, not ref comparison */}
          <Planet
            id="jupiter"
            size={1.2}
            color="#D4A574"
            distance={11}
            speed={0.006}
            onPlanetClick={selectObject}
            isSelected={selectedId === 'jupiter'}
          />

        </Suspense>

        <EffectComposer>
          <Bloom intensity={1.5} luminanceThreshold={0.9} luminanceSmoothing={0.05} />
        </EffectComposer>
      </Canvas>

      <Loader />
    </div>
  )
}
