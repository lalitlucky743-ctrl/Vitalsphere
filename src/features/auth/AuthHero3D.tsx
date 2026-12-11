import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useWebGLSupport } from '../../shared/lib/webgl';

const PARTICLE_COUNT = 56;
const _dummy = new THREE.Object3D();

function AmbientLattice() {
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const instancedRef = useRef<THREE.InstancedMesh>(null);

  const seeds = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2;
      const radius = 1.6 + ((i * 37) % 100) / 50;
      items.push({
        x: Math.cos(angle) * radius,
        y: (((i * 23) % 100) / 100 - 0.5) * 3.2,
        z: Math.sin(angle) * radius - 0.6,
        s: 0.02 + ((i * 13) % 10) * 0.0025,
        phase: i * 0.35,
      });
    }
    return items;
  }, []);

  useEffect(() => {
    const mesh = instancedRef.current;
    if (!mesh) return;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = seeds[i];
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seeds]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (ringARef.current) {
      ringARef.current.rotation.y += dt * 0.08;
      ringARef.current.rotation.x = Math.sin(t * 0.18) * 0.22 + 0.4;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y -= dt * 0.06;
      ringBRef.current.rotation.z = Math.cos(t * 0.14) * 0.25 - 0.35;
    }
    if (instancedRef.current) {
      instancedRef.current.rotation.y += dt * 0.035;
    }
  });

  return (
    <group position={[0.4, 0, -0.6]}>
      <mesh ref={ringARef}>
        <torusGeometry args={[1.45, 0.012, 12, 64]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.28} roughness={0.3} />
      </mesh>
      <mesh ref={ringBRef}>
        <torusGeometry args={[1.95, 0.01, 12, 64]} />
        <meshStandardMaterial color="#3B82F6" transparent opacity={0.22} roughness={0.3} />
      </mesh>
      <instancedMesh ref={instancedRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#7DD3FC" transparent opacity={0.45} />
      </instancedMesh>
    </group>
  );
}

export function AuthHero3D() {
  const { supported, isSoftwareGl, prefersReducedMotion } = useWebGLSupport();
  const [contextLost, setContextLost] = useState(false);

  if (!supported || prefersReducedMotion || contextLost) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(circle at 75% 35%, rgba(56, 189, 248, 0.16), transparent 55%), radial-gradient(circle at 30% 75%, rgba(59, 130, 246, 0.14), transparent 55%)',
        }}
      />
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60">
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.5]}
        camera={{ position: [0, 0, 4.8], fov: 42 }}
        gl={{ antialias: !isSoftwareGl, alpha: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 4]} intensity={1.1} color="#93C5FD" />
        <AmbientLattice />
      </Canvas>
    </div>
  );
}
