import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Bone,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  HeartPulse,
  Info,
  Layers,
  MapPin,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Wind,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { listPatientVitals } from '../patients/clinicalApi';
import { listPatients } from '../patients/patientsApi';
import { Button } from '../../shared/components/Button';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { cn } from '../../shared/lib/cn';
import { useWebGLSupport } from '../../shared/lib/webgl';
import {
  ANATOMY_DISCLAIMER,
  ANATOMY_PRESETS,
  ANATOMY_REGIONS,
  ANATOMY_STRUCTURES,
  ANATOMY_STRUCTURE_LIST,
  CAMERA_ANGLE_PRESETS,
  DEFAULT_CAMERA_POSITION,
  DEFAULT_CAMERA_TARGET,
  type AnatomyCameraAngleId,
  type AnatomyLayerId,
  type AnatomyLayersState,
  type AnatomyPresetId,
  type AnatomyRegionId,
  type AnatomyStructureId,
} from './anatomyData';
import { AnatomyFallback2D } from './AnatomyFallback2D';
import { HumanAnatomyRig } from './HumanAnatomyRig';
import { StudioEnvironment } from './StudioEnvironment';

const _goalPos = new THREE.Vector3();
const _goalTarget = new THREE.Vector3();

function CameraRig({
  presetPos,
  presetTarget,
  transitionActive,
  onTransitionEnd,
  autoRotate,
  isSoftwareGl,
}: {
  presetPos: [number, number, number];
  presetTarget: [number, number, number];
  transitionActive: boolean;
  onTransitionEnd: () => void;
  autoRotate: boolean;
  isSoftwareGl: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (transitionActive) {
      const dt = Math.min(delta, 0.05);
      _goalPos.set(...presetPos);
      _goalTarget.set(...presetTarget);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _goalPos.x, 7, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _goalPos.y, 7, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _goalPos.z, 7, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, _goalTarget.x, 7, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _goalTarget.y, 7, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _goalTarget.z, 7, dt);

      controls.update();

      if (
        camera.position.distanceToSquared(_goalPos) < 0.0005 &&
        controls.target.distanceToSquared(_goalTarget) < 0.0005
      ) {
        onTransitionEnd();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enablePan={false}
      minDistance={0.72}
      maxDistance={5.2}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate={autoRotate && !isSoftwareGl}
      autoRotateSpeed={0.85}
      target={DEFAULT_CAMERA_TARGET}
      onStart={onTransitionEnd}
    />
  );
}

type DockTab = 'explore' | 'layers';

export function AnatomyPage() {
  const { supported, isSoftwareGl, prefersReducedMotion } = useWebGLSupport();

  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedRegion, setSelectedRegion] = useState<AnatomyRegionId>('chest');
  const [selectedStructure, setSelectedStructure] = useState<AnatomyStructureId | null>('heart');
  const [hoveredRegion, setHoveredRegion] = useState<AnatomyRegionId | null>(null);
  const [hoveredStructure, setHoveredStructure] = useState<AnatomyStructureId | null>(null);

  // Interactive anatomy layer & simulation state
  const [layers, setLayers] = useState<AnatomyLayersState>({
    shell: true,
    skeletal: true,
    organs: true,
    vascular: true,
  });
  const [activePreset, setActivePreset] = useState<AnatomyPresetId | 'custom'>('full');
  const [xrayMode, setXrayMode] = useState(false);
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [showPins, setShowPins] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [simulatedBpm, setSimulatedBpm] = useState<number | null>(null);
  const [breathingRateRpm, setBreathingRateRpm] = useState<number>(16);

  const [dockTab, setDockTab] = useState<DockTab>('explore');
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [force2D, setForce2D] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [dpr, setDpr] = useState(() => (isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)));

  const [cameraGoal, setCameraGoal] = useState<{
    pos: [number, number, number];
    target: [number, number, number];
    active: boolean;
  }>({
    pos: DEFAULT_CAMERA_POSITION,
    target: DEFAULT_CAMERA_TARGET,
    active: false,
  });

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default';
    };
  }, []);

  const patientsQuery = useQuery({
    queryKey: ['patients', 'anatomy-selector'],
    queryFn: () => listPatients({ page: 1, page_size: 50, sort_by: 'name', sort_dir: 'asc' }),
  });

  const patients = patientsQuery.data?.items ?? [];

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  const activePatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const vitalsQuery = useQuery({
    queryKey: ['patient-vitals', selectedPatientId, 'anatomy'],
    queryFn: () => listPatientVitals(selectedPatientId),
    enabled: Boolean(selectedPatientId),
  });

  const latestVital = vitalsQuery.data && vitalsQuery.data.length > 0 ? vitalsQuery.data[0] : null;
  const recordedHeartRate = latestVital?.heart_rate ?? null;
  const baselineOrRecordedHr = recordedHeartRate ?? 72;
  const effectiveHeartRate = simulatedBpm ?? baselineOrRecordedHr;

  const handleSelectRegion = useCallback((region: AnatomyRegionId) => {
    setSelectedRegion(region);
    setSelectedStructure(null);
    const info = ANATOMY_REGIONS[region];
    setCameraGoal({
      pos: info.cameraPosition,
      target: info.cameraTarget,
      active: true,
    });
  }, []);

  const handleSelectStructure = useCallback((structureId: AnatomyStructureId) => {
    const info = ANATOMY_STRUCTURES[structureId];
    setSelectedStructure(structureId);
    setSelectedRegion(info.region);
    // Automatically ensure the target organ's layer is visible
    setLayers((prev) => (prev[info.layer] ? prev : { ...prev, [info.layer]: true }));
    setCameraGoal({
      pos: info.cameraPosition,
      target: info.cameraTarget,
      active: true,
    });
  }, []);

  const handleApplyPreset = useCallback((presetId: AnatomyPresetId) => {
    const preset = ANATOMY_PRESETS[presetId];
    setActivePreset(presetId);
    setLayers({ ...preset.layers });
    setXrayMode(preset.xrayMode);
    setExplodeAmount(preset.explode);
  }, []);

  const handleToggleLayer = useCallback((layerId: AnatomyLayerId) => {
    setActivePreset('custom');
    setLayers((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  }, []);

  const handleCameraAngle = useCallback((angleId: AnatomyCameraAngleId) => {
    const preset = CAMERA_ANGLE_PRESETS[angleId];
    setCameraGoal({
      pos: preset.pos,
      target: preset.target,
      active: true,
    });
  }, []);

  const handleResetCamera = useCallback(() => {
    setSelectedStructure(null);
    setCameraGoal({
      pos: DEFAULT_CAMERA_POSITION,
      target: DEFAULT_CAMERA_TARGET,
      active: true,
    });
  }, []);

  const activeDetails = selectedStructure
    ? ANATOMY_STRUCTURES[selectedStructure]
    : ANATOMY_REGIONS[selectedRegion];

  const activeHighlightVital = selectedStructure
    ? ANATOMY_STRUCTURES[selectedStructure].vitalHighlight
    : undefined;

  const show2DFallback = !supported || contextLost || force2D || prefersReducedMotion;
  const fallbackReason = !supported
    ? 'WebGL unavailable on this browser — showing accessible 2D anatomy'
    : contextLost
      ? 'WebGL context interrupted — showing 2D fallback'
      : prefersReducedMotion
        ? 'Reduced motion preference detected — showing accessible 2D anatomy'
        : '2D accessible mode active';

  return (
    <div className="space-y-5">
      {/* Header + Patient Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive 3D Anatomy & Vitals
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Click any organ, bone, vessel, or 3D pin to inspect layers, explode internal systems, and simulate cardiac pacing.
          </p>
        </div>

        <div className="w-full lg:w-72">
          {patientsQuery.isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Select
              label="Selected Patient"
              value={selectedPatientId}
              onChange={(e) => {
                setSelectedPatientId(e.target.value);
                setSimulatedBpm(null);
              }}
              options={
                patients.length === 0
                  ? [{ value: '', label: 'No patients in clinic yet' }]
                  : patients.map((p) => ({
                      value: p.id,
                      label: `${p.code} · ${p.name}`,
                    }))
              }
            />
          )}
        </div>
      </div>

      {/* Prominent non-diagnostic disclaimer */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-200">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{ANATOMY_DISCLAIMER}</span>
      </div>

      {/* Viewport + Side Inspector Grid */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* 3D Viewport Container */}
        <div className="lg:col-span-8 relative h-[600px] sm:h-[670px] rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070D19] overflow-hidden">
          {/* Minimal Top-Left Status Strip (Static, no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-lg border border-slate-700/80 bg-[#0B1325]/92 px-3 py-1.5 text-xs text-slate-100">
                <span className="font-semibold">{activeDetails.label}</span>
                <span className="mx-2 text-slate-500">·</span>
                <span className="text-slate-300">{activeDetails.system}</span>
              </div>
              <div className="rounded-lg border border-slate-700/80 bg-[#0B1325]/92 px-3 py-1.5 text-xs font-mono tabular-nums text-rose-300 flex items-center gap-1.5">
                <HeartPulse className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                <span>
                  {effectiveHeartRate} bpm{' '}
                  {simulatedBpm != null
                    ? '(sim)'
                    : recordedHeartRate != null
                      ? '(recorded)'
                      : '(baseline)'}
                </span>
              </div>
              <div className="hidden sm:flex rounded-lg border border-slate-700/80 bg-[#0B1325]/92 px-2.5 py-1.5 text-xs font-mono tabular-nums text-sky-300 items-center gap-1.5">
                <Wind className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span>{breathingRateRpm} rpm</span>
              </div>
            </div>
          </div>

          {/* Main 3D Canvas or Accessible 2D Fallback */}
          {show2DFallback ? (
            <AnatomyFallback2D
              selectedRegion={selectedRegion}
              selectedStructure={selectedStructure}
              onSelectRegion={handleSelectRegion}
              onSelectStructure={handleSelectStructure}
              heartRateBpm={effectiveHeartRate}
              reasonLabel={fallbackReason}
            />
          ) : (
            <Canvas
              shadows={!isSoftwareGl}
              dpr={dpr}
              camera={{ position: DEFAULT_CAMERA_POSITION, fov: 39, near: 0.1, far: 40 }}
              gl={{
                antialias: !isSoftwareGl,
                powerPreference: 'high-performance',
              }}
              onPointerMissed={() => {
                setHoveredRegion(null);
                setHoveredStructure(null);
              }}
            >
              <color attach="background" args={['#070D19']} />
              <fog attach="fog" args={['#070D19', 6.5, 16]} />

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

              {/* Three-Point Clinical Studio Lighting */}
              <hemisphereLight args={['#93C5FD', '#0F172A', 0.65]} />
              <directionalLight
                position={[3.5, 5, 4]}
                intensity={1.45}
                color="#FFF7ED"
                castShadow={!isSoftwareGl}
                shadow-mapSize-width={1024}
                shadow-mapSize-height={1024}
                shadow-bias={-0.0005}
                shadow-normalBias={0.02}
              />
              <directionalLight position={[-3.2, 2.8, -3.5]} intensity={0.85} color="#38BDF8" />
              <pointLight position={[0, 1.8, 1.8]} intensity={0.45} color="#F8FAFC" />

              {/* Ground reference grid plane slightly below pedestal */}
              <gridHelper args={[8, 16, '#1E293B', '#0F172A']} position={[0, -0.005, 0]} />

              <HumanAnatomyRig
                selectedRegion={selectedRegion}
                selectedStructure={selectedStructure}
                hoveredRegion={hoveredRegion}
                hoveredStructure={hoveredStructure}
                onSelectRegion={handleSelectRegion}
                onSelectStructure={handleSelectStructure}
                onHoverRegion={setHoveredRegion}
                onHoverStructure={setHoveredStructure}
                heartRateBpm={effectiveHeartRate}
                breathingRateRpm={breathingRateRpm}
                layers={layers}
                xrayMode={xrayMode}
                explodeAmount={explodeAmount}
                showPins={showPins}
                reducedMotion={prefersReducedMotion}
              />

              <CameraRig
                presetPos={cameraGoal.pos}
                presetTarget={cameraGoal.target}
                transitionActive={cameraGoal.active}
                onTransitionEnd={() =>
                  setCameraGoal((prev) => (prev.active ? { ...prev, active: false } : prev))
                }
                autoRotate={autoRotate}
                isSoftwareGl={isSoftwareGl}
              />
            </Canvas>
          )}

          {/* Collapsible Bottom Control Dock (Zero Center Occlusion, Zero backdrop-blur) */}
          <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(780px,calc(100%-1.5rem))] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setHudCollapsed((v) => !v)}
              className="mb-1.5 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0B1325] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              {hudCollapsed ? (
                <>
                  <ChevronUp className="h-3 w-3" />
                  <span>Show Anatomy Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>

            {!hudCollapsed && (
              <div className="w-full rounded-xl border border-slate-700/90 bg-[#0B1325]/96 p-2.5 space-y-2.5">
                {/* Dock Header Tabs + Quick Mode Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDockTab('explore')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors',
                        dockTab === 'explore'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800'
                      )}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>Organs & Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDockTab('layers')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors',
                        dockTab === 'layers'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800'
                      )}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Layers, Explode & Pulse</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!show2DFallback && (
                      <>
                        <button
                          type="button"
                          onClick={() => setXrayMode((v) => !v)}
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer',
                            xrayMode
                              ? 'border-cyan-500 bg-cyan-950/70 text-cyan-200'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          )}
                        >
                          <Eye className="h-3 w-3" />
                          <span>X-Ray</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPins((v) => !v)}
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer',
                            showPins
                              ? 'border-cyan-500 bg-cyan-950/70 text-cyan-200'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          )}
                        >
                          <MapPin className="h-3 w-3" />
                          <span>Pins</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAutoRotate((v) => !v)}
                          className={cn(
                            'px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer',
                            autoRotate
                              ? 'border-cyan-500 bg-cyan-950/70 text-cyan-200'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          )}
                        >
                          Auto-Orbit
                        </button>
                        <button
                          type="button"
                          onClick={handleResetCamera}
                          title="Reset camera view"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      </>
                    )}
                    {supported && !prefersReducedMotion && !contextLost && (
                      <button
                        type="button"
                        onClick={() => setForce2D((v) => !v)}
                        className="px-2 py-1 rounded-md text-[11px] font-medium border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        {force2D ? '3D View' : '2D Mode'}
                      </button>
                    )}
                  </div>
                </div>

                {dockTab === 'explore' ? (
                  <div className="space-y-2">
                    {/* Organ / Substructure Focus Chips */}
                    <div className="flex flex-wrap items-center gap-1">
                      {ANATOMY_STRUCTURE_LIST.map((item) => {
                        const active = selectedStructure === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectStructure(item.id)}
                            className={cn(
                              'px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer border',
                              active
                                ? 'bg-blue-600 border-blue-500 text-white'
                                : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                            )}
                          >
                            {item.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    {/* Camera Angles & Region Quick Jumps */}
                    {!show2DFallback && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-slate-400 mr-1">Camera:</span>
                          {(Object.keys(CAMERA_ANGLE_PRESETS) as AnatomyCameraAngleId[]).map(
                            (angle) => (
                              <button
                                key={angle}
                                type="button"
                                onClick={() => handleCameraAngle(angle)}
                                className="px-2 py-0.5 rounded border border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                              >
                                {CAMERA_ANGLE_PRESETS[angle].label}
                              </button>
                            )
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-slate-400 mr-1">Region:</span>
                          {(Object.keys(ANATOMY_REGIONS) as AnatomyRegionId[]).map((rid) => (
                            <button
                              key={rid}
                              type="button"
                              onClick={() => handleSelectRegion(rid)}
                              className={cn(
                                'px-2 py-0.5 rounded capitalize cursor-pointer',
                                selectedRegion === rid && !selectedStructure
                                  ? 'bg-slate-700 text-white'
                                  : 'text-slate-400 hover:text-white'
                              )}
                            >
                              {rid}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {/* Presets & Individual Layer Toggles */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {(Object.keys(ANATOMY_PRESETS) as AnatomyPresetId[]).map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => handleApplyPreset(pid)}
                            className={cn(
                              'px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer',
                              activePreset === pid
                                ? 'border-blue-500 bg-blue-600 text-white'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            )}
                          >
                            {ANATOMY_PRESETS[pid].label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {(
                          [
                            ['shell', 'Skin Shell'],
                            ['skeletal', 'Skeleton'],
                            ['organs', 'Organs'],
                            ['vascular', 'Vessels'],
                          ] as Array<[AnatomyLayerId, string]>
                        ).map(([layerId, label]) => (
                          <button
                            key={layerId}
                            type="button"
                            onClick={() => handleToggleLayer(layerId)}
                            className={cn(
                              'px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer',
                              layers[layerId]
                                ? 'border-emerald-500/80 bg-emerald-950/60 text-emerald-200'
                                : 'border-slate-700 text-slate-400 hover:bg-slate-800'
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Explode, Heart Rate Sim, Breathing Sliders */}
                    <div className="grid gap-3 sm:grid-cols-3 pt-1">
                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <SlidersHorizontal className="h-3 w-3 text-cyan-400" />
                            Explode Layers
                          </span>
                          <span className="font-mono tabular-nums text-cyan-300">
                            {Math.round(explodeAmount * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(explodeAmount * 100)}
                          onChange={(e) => {
                            setActivePreset('custom');
                            setExplodeAmount(Number(e.target.value) / 100);
                          }}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <HeartPulse className="h-3 w-3 text-rose-400" />
                            Pulse Sim
                          </span>
                          <span className="font-mono tabular-nums text-rose-300">
                            {effectiveHeartRate} bpm
                            {simulatedBpm != null && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  setSimulatedBpm(null);
                                }}
                                className="ml-1.5 text-[10px] underline text-slate-300 hover:text-white cursor-pointer"
                              >
                                Sync
                              </button>
                            )}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={45}
                          max={160}
                          value={effectiveHeartRate}
                          onChange={(e) => setSimulatedBpm(Number(e.target.value))}
                          className="w-full accent-rose-500 cursor-pointer"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <Wind className="h-3 w-3 text-sky-400" />
                            Breathing Pace
                          </span>
                          <span className="font-mono tabular-nums text-sky-300">
                            {breathingRateRpm} rpm
                          </span>
                        </div>
                        <input
                          type="range"
                          min={8}
                          max={30}
                          value={breathingRateRpm}
                          onChange={(e) => setBreathingRateRpm(Number(e.target.value))}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Educational Inspector & Selected Patient Vitals Card */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-blue-600 dark:text-cyan-400">
                  {activeDetails.system}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                  {activeDetails.label}
                </h2>
              </div>
              <span
                className="h-3 w-3 rounded-full shrink-0 mt-1.5"
                style={{ backgroundColor: activeDetails.accentHex }}
                aria-hidden="true"
              />
            </div>

            {selectedStructure && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Region: <strong className="text-slate-700 dark:text-slate-200">{ANATOMY_REGIONS[selectedRegion].label}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectRegion(selectedRegion)}
                  className="text-blue-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
                >
                  Zoom to region
                </button>
              </div>
            )}

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeDetails.summary}
            </p>

            <div className="rounded-lg bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
                <span>Educational Vitals Context</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {activeDetails.vitalsContext}
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
              {activeDetails.educationalPoints.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>

            {/* Quick Interactive Structure Directory inside Inspector */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Bone className="h-3.5 w-3.5" />
                <span>Quick Organ & System Focus</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ANATOMY_STRUCTURE_LIST.map((item) => {
                  const active = selectedStructure === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectStructure(item.id)}
                      className={cn(
                        'px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer',
                        active
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      )}
                    >
                      {item.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1322] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                <span>Latest Recorded Vitals</span>
              </h3>
              {activePatient && (
                <Link to={`/patients/${activePatient.id}`}>
                  <Button size="sm" variant="secondary">
                    Open Record
                  </Button>
                </Link>
              )}
            </div>

            {!activePatient ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select or register a patient to link recorded vitals to the 3D cardiac pulse.
              </p>
            ) : vitalsQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : !latestVital ? (
              <div className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <p>
                  No vitals recorded yet for <strong className="text-slate-800 dark:text-slate-200">{activePatient.name}</strong>.
                  The 3D heart uses a 72 bpm educational baseline until vitals are logged.
                </p>
                <p className="font-mono tabular-nums">
                  Profile BMI: {activePatient.bmi != null ? activePatient.bmi.toFixed(1) : '—'} ·
                  Weight: {activePatient.weight_kg ?? '—'} kg
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div
                    className={cn(
                      'rounded-lg border p-2.5 transition-colors',
                      activeHighlightVital === 'heart_rate'
                        ? 'border-rose-400 dark:border-rose-500 bg-rose-50/60 dark:bg-rose-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    )}
                  >
                    <p className="text-slate-500 dark:text-slate-400">Heart Rate</p>
                    <p className="mt-0.5 text-base font-semibold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {latestVital.heart_rate ?? '—'} bpm
                    </p>
                  </div>
                  <div
                    className={cn(
                      'rounded-lg border p-2.5 transition-colors',
                      activeHighlightVital === 'bp'
                        ? 'border-blue-400 dark:border-cyan-500 bg-blue-50/60 dark:bg-cyan-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    )}
                  >
                    <p className="text-slate-500 dark:text-slate-400">Blood Pressure</p>
                    <p className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {latestVital.systolic ?? '—'}/{latestVital.diastolic ?? '—'}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'rounded-lg border p-2.5 transition-colors',
                      activeHighlightVital === 'blood_sugar'
                        ? 'border-amber-400 dark:border-amber-500 bg-amber-50/60 dark:bg-amber-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    )}
                  >
                    <p className="text-slate-500 dark:text-slate-400">Blood Sugar</p>
                    <p className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {latestVital.blood_sugar ?? '—'} mg/dL
                    </p>
                  </div>
                  <div
                    className={cn(
                      'rounded-lg border p-2.5 transition-colors',
                      activeHighlightVital === 'cholesterol'
                        ? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    )}
                  >
                    <p className="text-slate-500 dark:text-slate-400">Cholesterol</p>
                    <p className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {latestVital.cholesterol ?? '—'} mg/dL
                    </p>
                  </div>
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Recorded {new Date(latestVital.recorded_at).toLocaleString()} · Profile BMI{' '}
                  {activePatient.bmi != null ? activePatient.bmi.toFixed(1) : '—'}
                </p>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
