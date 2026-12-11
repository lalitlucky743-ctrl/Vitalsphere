import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { StudioEnvironment } from '../anatomy/StudioEnvironment';
import { useWebGLSupport } from '../../shared/lib/webgl';
import type { LabelCountItem } from '../../shared/types/api';

const PALETTE = ['#38BDF8', '#3B82F6', '#06B6D4', '#8B5CF6', '#10B981', '#F59E0B'];

function CityColumn({
  x,
  targetHeight,
  color,
  selected,
  hovered,
  onSelect,
  onHover,
}: {
  x: number;
  targetHeight: number;
  color: string;
  selected: boolean;
  hovered: boolean;
  onSelect: () => void;
  onHover: (active: boolean) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const currentHeight = useRef(0.05);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    currentHeight.current = THREE.MathUtils.damp(currentHeight.current, targetHeight, 8, dt);
    if (groupRef.current) {
      groupRef.current.scale.y = Math.max(0.05, currentHeight.current);
    }
  });

  return (
    <group position={[x, 0, 0]}>
      {/* Base socket on plinth */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.46, 0.04, 0.46]} />
        <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.5} />
      </mesh>

      {/* Scaled column anchored at y = 0.04 */}
      <group ref={groupRef} position={[0, 0.04, 0]}>
        <mesh
          position={[0, 0.5, 0]}
          castShadow
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHover(true);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'default';
            onHover(false);
          }}
        >
          <boxGeometry args={[0.38, 1, 0.38]} />
          <meshStandardMaterial
            color={color}
            roughness={0.28}
            metalness={0.25}
            emissive={color}
            emissiveIntensity={selected ? 0.5 : hovered ? 0.3 : 0.08}
          />
        </mesh>
      </group>
    </group>
  );
}

export function CityAnalytics3D({ data }: { data: LabelCountItem[] }) {
  const { supported, isSoftwareGl, prefersReducedMotion } = useWebGLSupport();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dpr, setDpr] = useState(() => (isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)));

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default';
    };
  }, []);

  const topCities = useMemo(() => data.slice(0, 8), [data]);
  const totalCount = useMemo(
    () => topCities.reduce((acc, item) => acc + item.count, 0),
    [topCities]
  );
  const maxCount = useMemo(
    () => Math.max(1, ...topCities.map((item) => item.count)),
    [topCities]
  );

  const activeIdx = hoveredIndex ?? selectedIndex;
  const activeCity = topCities[activeIdx] ?? topCities[0] ?? null;

  if (topCities.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-slate-500">
        No city data available for 3D column projection.
      </div>
    );
  }

  if (!supported || contextLost || prefersReducedMotion) {
    return (
      <div className="h-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 flex flex-col justify-between text-slate-100">
        <p className="text-[11px] text-slate-400">
          Accessible bar summary (WebGL unavailable or reduced motion preferred)
        </p>
        <div className="space-y-2 overflow-y-auto pr-1">
          {topCities.map((item, idx) => {
            const pct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
            return (
              <div key={item.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((item.count / maxCount) * 100)}%`,
                      backgroundColor: PALETTE[idx % PALETTE.length],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const spacing = 0.72;
  const offset = ((topCities.length - 1) * spacing) / 2;

  return (
    <div className="relative h-64 w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#070D19]">
      {/* Semantic DOM Readout */}
      {activeCity && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-lg border border-slate-700/80 bg-[#0B1325]/92 px-3 py-1.5 text-xs text-slate-100">
          <span className="font-semibold">{activeCity.label}</span>
          <span className="mx-2 text-slate-500">·</span>
          <span className="font-mono tabular-nums text-cyan-300">
            {activeCity.count} patients (
            {totalCount > 0 ? Math.round((activeCity.count / totalCount) * 100) : 0}%)
          </span>
        </div>
      )}

      <Canvas
        shadows={!isSoftwareGl}
        dpr={dpr}
        camera={{ position: [0, 2.3, 4.4], fov: 38, near: 0.1, far: 30 }}
        gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#070D19']} />
        <fog attach="fog" args={['#070D19', 5.5, 14]} />

        <StudioEnvironment
          onContextLost={() => setContextLost(true)}
          onContextRestored={() => setContextLost(false)}
        />

        <PerformanceMonitor
          onIncline={() =>
            setDpr(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2))
          }
          onDecline={() => setDpr(1)}
        />

        <hemisphereLight args={['#93C5FD', '#0F172A', 0.65]} />
        <directionalLight position={[3, 5, 4]} intensity={1.3} color="#FFF7ED" />
        <directionalLight position={[-3, 2, -3]} intensity={0.6} color="#38BDF8" />

        <gridHelper args={[8, 16, '#1E293B', '#0F172A']} position={[0, 0, 0]} />

        {topCities.map((city, idx) => (
          <CityColumn
            key={city.label}
            x={idx * spacing - offset}
            targetHeight={0.25 + (city.count / maxCount) * 1.65}
            color={PALETTE[idx % PALETTE.length]}
            selected={selectedIndex === idx}
            hovered={hoveredIndex === idx}
            onSelect={() => setSelectedIndex(idx)}
            onHover={(active) => setHoveredIndex(active ? idx : null)}
          />
        ))}

        <OrbitControls
          makeDefault
          enableDamping={!isSoftwareGl}
          enablePan={false}
          minDistance={2.5}
          maxDistance={7.5}
          minPolarAngle={0.35}
          maxPolarAngle={Math.PI * 0.46}
          target={[0, 0.75, 0]}
        />
      </Canvas>
    </div>
  );
}
