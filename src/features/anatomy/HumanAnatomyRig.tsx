import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ANATOMY_REGIONS,
  ANATOMY_STRUCTURES,
  ANATOMY_STRUCTURE_LIST,
  type AnatomyLayersState,
  type AnatomyRegionId,
  type AnatomyStructureId,
} from './anatomyData';
import { createAnatomyTextureSet } from './anatomyTextures';

interface HumanAnatomyRigProps {
  selectedRegion: AnatomyRegionId;
  selectedStructure: AnatomyStructureId | null;
  hoveredRegion: AnatomyRegionId | null;
  hoveredStructure: AnatomyStructureId | null;
  onSelectRegion: (region: AnatomyRegionId) => void;
  onSelectStructure: (structure: AnatomyStructureId) => void;
  onHoverRegion: (region: AnatomyRegionId | null) => void;
  onHoverStructure: (structure: AnatomyStructureId | null) => void;
  heartRateBpm: number;
  breathingRateRpm: number;
  layers: AnatomyLayersState;
  xrayMode: boolean;
  explodeAmount: number;
  showPins: boolean;
  reducedMotion: boolean;
}

const REGION_BASE_COLOR = new THREE.Color('#254268');
const REGION_HOVER_COLOR = new THREE.Color('#38BDF8');
const REGION_CORE_BASE = new THREE.Color('#0B1325');
const _tmpColor = new THREE.Color();
const _pulsePos = new THREE.Vector3();
const _pulseQuat = new THREE.Quaternion();
const _pulseScale = new THREE.Vector3();
const _pulseMatrix = new THREE.Matrix4();

function createContouredLathe(points: Array<[number, number]>, segments = 32): THREE.LatheGeometry {
  const vecs = points.map(([x, y]) => new THREE.Vector2(Math.max(0.001, x), y));
  const curve = new THREE.SplineCurve(vecs);
  const sampled = curve.getPoints(44);
  const geom = new THREE.LatheGeometry(sampled, segments);
  geom.computeVertexNormals();
  return geom;
}

function createTube(points: Array<[number, number, number]>, radius: number, tubularSegments = 36, radialSegments = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return { curve, geom };
}

export function HumanAnatomyRig({
  selectedRegion,
  selectedStructure,
  hoveredRegion,
  hoveredStructure,
  onSelectRegion,
  onSelectStructure,
  onHoverRegion,
  onHoverStructure,
  heartRateBpm,
  breathingRateRpm,
  layers,
  xrayMode,
  explodeAmount,
  showPins,
  reducedMotion,
}: HumanAnatomyRigProps) {
  const { gl } = useThree();

  // Animated sub-group refs (zero React re-renders inside useFrame)
  const heartGroupRef = useRef<THREE.Group>(null);
  const leftLungRef = useRef<THREE.Group>(null);
  const rightLungRef = useRef<THREE.Group>(null);
  const ribLeftRef = useRef<THREE.Group>(null);
  const ribRightRef = useRef<THREE.Group>(null);
  const sternumRef = useRef<THREE.Group>(null);
  const liverGroupRef = useRef<THREE.Group>(null);
  const kidneysGroupRef = useRef<THREE.Group>(null);
  const headShellRef = useRef<THREE.Group>(null);
  const chestShellRef = useRef<THREE.Group>(null);
  const abdomenShellRef = useRef<THREE.Group>(null);
  const leftArmShellRef = useRef<THREE.Group>(null);
  const rightArmShellRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const pulseRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const pulseBeadsRef = useRef<THREE.InstancedMesh>(null);
  const smoothedExplode = useRef(explodeAmount);

  const shellRefs = useRef<Record<AnatomyRegionId, THREE.MeshPhysicalMaterial | null>>({
    head: null,
    chest: null,
    abdomen: null,
    arms: null,
    legs: null,
  });

  // Procedural CanvasTexture set (disposed cleanly on unmount)
  const textures = useMemo(() => {
    const maxAniso = gl?.capabilities?.getMaxAnisotropy?.() ?? 4;
    return createAnatomyTextureSet(maxAniso);
  }, [gl]);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  // Sculpted procedural anatomical geometries (disposed cleanly on unmount)
  const geo = useMemo(() => {
    // Outer silhouette lathes
    const torsoShell = createContouredLathe(
      [
        [0.16, -0.52],
        [0.19, -0.34],
        [0.17, -0.14],
        [0.185, 0.05],
        [0.215, 0.25],
        [0.23, 0.42],
        [0.16, 0.54],
        [0.085, 0.62],
      ],
      36
    );
    const upperArm = createContouredLathe(
      [
        [0.044, -0.18],
        [0.052, -0.06],
        [0.064, 0.08],
        [0.072, 0.16],
        [0.045, 0.21],
      ],
      22
    );
    const forearm = createContouredLathe(
      [
        [0.032, -0.16],
        [0.042, -0.04],
        [0.052, 0.08],
        [0.046, 0.16],
      ],
      20
    );
    const thigh = createContouredLathe(
      [
        [0.062, -0.22],
        [0.078, -0.04],
        [0.094, 0.12],
        [0.098, 0.22],
      ],
      24
    );
    const calf = createContouredLathe(
      [
        [0.04, -0.2],
        [0.046, -0.06],
        [0.068, 0.07],
        [0.062, 0.2],
      ],
      22
    );

    // Vertebral column curve (cervical -> thoracic -> lumbar -> sacrum)
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.24, -0.045),
      new THREE.Vector3(0, 2.06, -0.07),
      new THREE.Vector3(0, 1.84, -0.105),
      new THREE.Vector3(0, 1.56, -0.095),
      new THREE.Vector3(0, 1.32, -0.065),
      new THREE.Vector3(0, 1.14, -0.09),
    ]);
    const vertebraePositions = Array.from({ length: 18 }, (_, i) => {
      const t = i / 17;
      const p = spineCurve.getPoint(t);
      const scale = 0.72 + t * 0.45;
      return { pos: [p.x, p.y, p.z] as [number, number, number], scale };
    });

    // Ribcage arcs (left and right symmetric costal curves with natural downward tilt)
    const ribConfigs = [
      { y: 2.04, width: 0.15, depth: 0.115, drop: 0.03 },
      { y: 1.98, width: 0.185, depth: 0.135, drop: 0.04 },
      { y: 1.92, width: 0.205, depth: 0.145, drop: 0.045 },
      { y: 1.855, width: 0.215, depth: 0.15, drop: 0.05 },
      { y: 1.79, width: 0.212, depth: 0.146, drop: 0.052 },
      { y: 1.725, width: 0.198, depth: 0.135, drop: 0.048 },
      { y: 1.665, width: 0.175, depth: 0.118, drop: 0.04 },
    ];
    const leftRibs = ribConfigs.map((r) =>
      createTube(
        [
          [0.025, r.y, -0.095],
          [r.width * 0.65, r.y - r.drop * 0.25, -0.075],
          [r.width, r.y - r.drop * 0.6, 0.005],
          [r.width * 0.72, r.y - r.drop * 0.9, 0.095],
          [0.024, r.y - r.drop, 0.118],
        ],
        0.011,
        24,
        8
      ).geom
    );
    const rightRibs = ribConfigs.map((r) =>
      createTube(
        [
          [-0.025, r.y, -0.095],
          [-r.width * 0.65, r.y - r.drop * 0.25, -0.075],
          [-r.width, r.y - r.drop * 0.6, 0.005],
          [-r.width * 0.72, r.y - r.drop * 0.9, 0.095],
          [-0.024, r.y - r.drop, 0.118],
        ],
        0.011,
        24,
        8
      ).geom
    );

    // Clavicles (S-curve)
    const clavicleLeft = createTube(
      [
        [0.02, 2.09, 0.105],
        [0.14, 2.11, 0.08],
        [0.29, 2.07, 0.01],
      ],
      0.013,
      20,
      8
    ).geom;
    const clavicleRight = createTube(
      [
        [-0.02, 2.09, 0.105],
        [-0.14, 2.11, 0.08],
        [-0.29, 2.07, 0.01],
      ],
      0.013,
      20,
      8
    ).geom;

    // Heart great vessels & coronary arteries
    const aorticArch = createTube(
      [
        [0.015, 0.035, 0.01],
        [0.01, 0.095, 0.018],
        [0.022, 0.125, -0.01],
        [0.015, 0.085, -0.055],
        [0.005, -0.04, -0.07],
      ],
      0.014,
      28,
      10
    ).geom;
    const pulmonaryTrunk = createTube(
      [
        [-0.01, 0.025, 0.035],
        [0.005, 0.082, 0.022],
        [0.06, 0.08, -0.02],
      ],
      0.012,
      20,
      8
    ).geom;
    const coronaryLeft = createTube(
      [
        [0.01, 0.045, 0.048],
        [0.035, 0.01, 0.056],
        [0.055, -0.045, 0.036],
      ],
      0.0042,
      16,
      6
    ).geom;
    const coronaryRight = createTube(
      [
        [-0.01, 0.04, 0.048],
        [-0.042, -0.005, 0.042],
        [-0.02, -0.055, 0.03],
      ],
      0.0038,
      16,
      6
    ).geom;

    // Trachea & bronchi
    const trachea = createTube(
      [
        [0, 2.22, 0.025],
        [0, 2.04, 0.022],
        [0, 1.95, 0.01],
      ],
      0.014,
      18,
      10
    ).geom;
    const bronchusLeft = createTube(
      [
        [0, 1.96, 0.01],
        [0.06, 1.91, 0.005],
        [0.11, 1.88, -0.005],
      ],
      0.01,
      14,
      8
    ).geom;
    const bronchusRight = createTube(
      [
        [0, 1.96, 0.01],
        [-0.055, 1.92, 0.005],
        [-0.1, 1.89, -0.005],
      ],
      0.01,
      14,
      8
    ).geom;

    // Stomach J-curve & Ureters
    const stomachCurve = createTube(
      [
        [0.015, 1.61, 0.015],
        [0.075, 1.54, 0.04],
        [0.095, 1.46, 0.055],
        [0.05, 1.41, 0.055],
        [-0.01, 1.43, 0.04],
      ],
      0.034,
      24,
      12
    ).geom;
    const ureterLeft = createTube(
      [
        [0.075, 1.39, -0.03],
        [0.06, 1.25, -0.015],
        [0.03, 1.13, 0.025],
      ],
      0.0045,
      16,
      6
    ).geom;
    const ureterRight = createTube(
      [
        [-0.075, 1.36, -0.03],
        [-0.06, 1.24, -0.015],
        [-0.03, 1.13, 0.025],
      ],
      0.0045,
      16,
      6
    ).geom;

    // Full Arterial & Venous Tree + Pulse Curves
    const aortaDescending = createTube(
      [
        [0.025, 1.92, -0.02],
        [0.01, 1.72, -0.032],
        [0.005, 1.48, -0.025],
        [0.0, 1.26, -0.015],
      ],
      0.014,
      28,
      10
    );
    const carotidLeft = createTube(
      [
        [0.025, 1.96, 0.01],
        [0.042, 2.15, 0.012],
        [0.045, 2.38, 0.005],
      ],
      0.0075,
      20,
      8
    );
    const carotidRight = createTube(
      [
        [-0.015, 1.96, 0.01],
        [-0.042, 2.15, 0.012],
        [-0.045, 2.38, 0.005],
      ],
      0.0075,
      20,
      8
    );
    const armArteryLeft = createTube(
      [
        [0.03, 1.96, 0.008],
        [0.22, 2.02, 0.005],
        [0.37, 1.94, 0.005],
        [0.415, 1.66, 0.018],
        [0.445, 1.32, 0.048],
      ],
      0.0075,
      32,
      8
    );
    const armArteryRight = createTube(
      [
        [-0.02, 1.96, 0.008],
        [-0.22, 2.02, 0.005],
        [-0.37, 1.94, 0.005],
        [-0.415, 1.66, 0.018],
        [-0.445, 1.32, 0.048],
      ],
      0.0075,
      32,
      8
    );
    const legArteryLeft = createTube(
      [
        [0.0, 1.26, -0.015],
        [0.095, 1.12, 0.02],
        [0.135, 0.86, 0.025],
        [0.135, 0.56, 0.005],
        [0.138, 0.16, 0.015],
      ],
      0.009,
      34,
      8
    );
    const legArteryRight = createTube(
      [
        [0.0, 1.26, -0.015],
        [-0.095, 1.12, 0.02],
        [-0.135, 0.86, 0.025],
        [-0.135, 0.56, 0.005],
        [-0.138, 0.16, 0.015],
      ],
      0.009,
      34,
      8
    );

    // Major Venous Return Pathways (offset slightly laterally/anteriorly)
    const venaCava = createTube(
      [
        [-0.032, 2.02, 0.015],
        [-0.028, 1.82, 0.01],
        [-0.03, 1.52, -0.015],
        [-0.028, 1.26, -0.01],
      ],
      0.013,
      26,
      10
    ).geom;
    const armVeinLeft = createTube(
      [
        [0.46, 1.33, 0.04],
        [0.43, 1.67, 0.012],
        [0.39, 1.95, -0.005],
        [0.22, 2.04, 0.0],
        [-0.02, 1.98, 0.014],
      ],
      0.0068,
      28,
      8
    ).geom;
    const armVeinRight = createTube(
      [
        [-0.46, 1.33, 0.04],
        [-0.43, 1.67, 0.012],
        [-0.39, 1.95, -0.005],
        [-0.22, 2.04, 0.0],
        [-0.03, 1.98, 0.014],
      ],
      0.0068,
      28,
      8
    ).geom;
    const legVeinLeft = createTube(
      [
        [0.155, 0.18, 0.022],
        [0.155, 0.58, 0.012],
        [0.15, 0.88, 0.03],
        [0.095, 1.13, 0.022],
        [-0.028, 1.26, -0.01],
      ],
      0.0082,
      30,
      8
    ).geom;
    const legVeinRight = createTube(
      [
        [-0.155, 0.18, 0.022],
        [-0.155, 0.58, 0.012],
        [-0.15, 0.88, 0.03],
        [-0.095, 1.13, 0.022],
        [-0.028, 1.26, -0.01],
      ],
      0.0082,
      30,
      8
    ).geom;

    const pulseCurves = [
      aortaDescending.curve,
      carotidLeft.curve,
      carotidRight.curve,
      armArteryLeft.curve,
      armArteryRight.curve,
      legArteryLeft.curve,
      legArteryRight.curve,
    ];

    return {
      torsoShell,
      upperArm,
      forearm,
      thigh,
      calf,
      vertebraePositions,
      leftRibs,
      rightRibs,
      clavicleLeft,
      clavicleRight,
      aorticArch,
      pulmonaryTrunk,
      coronaryLeft,
      coronaryRight,
      trachea,
      bronchusLeft,
      bronchusRight,
      stomachCurve,
      ureterLeft,
      ureterRight,
      aortaDescending: aortaDescending.geom,
      carotidLeft: carotidLeft.geom,
      carotidRight: carotidRight.geom,
      armArteryLeft: armArteryLeft.geom,
      armArteryRight: armArteryRight.geom,
      legArteryLeft: legArteryLeft.geom,
      legArteryRight: legArteryRight.geom,
      venaCava,
      armVeinLeft,
      armVeinRight,
      legVeinLeft,
      legVeinRight,
      pulseCurves,
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.torsoShell.dispose();
      geo.upperArm.dispose();
      geo.forearm.dispose();
      geo.thigh.dispose();
      geo.calf.dispose();
      geo.leftRibs.forEach((g) => g.dispose());
      geo.rightRibs.forEach((g) => g.dispose());
      geo.clavicleLeft.dispose();
      geo.clavicleRight.dispose();
      geo.aorticArch.dispose();
      geo.pulmonaryTrunk.dispose();
      geo.coronaryLeft.dispose();
      geo.coronaryRight.dispose();
      geo.trachea.dispose();
      geo.bronchusLeft.dispose();
      geo.bronchusRight.dispose();
      geo.stomachCurve.dispose();
      geo.ureterLeft.dispose();
      geo.ureterRight.dispose();
      geo.aortaDescending.dispose();
      geo.carotidLeft.dispose();
      geo.carotidRight.dispose();
      geo.armArteryLeft.dispose();
      geo.armArteryRight.dispose();
      geo.legArteryLeft.dispose();
      geo.legArteryRight.dispose();
      geo.venaCava.dispose();
      geo.armVeinLeft.dispose();
      geo.armVeinRight.dispose();
      geo.legVeinLeft.dispose();
      geo.legVeinRight.dispose();
    };
  }, [geo]);

  // Animation & smooth layer/explode/highlight damping (zero GC inside loop)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const beatHz = Math.max(40, Math.min(180, heartRateBpm)) / 60;
    const phase = (state.clock.elapsedTime * beatHz) % 1;

    // Physiological double-peak (lub-dub) systolic pulse envelope
    const lub = Math.exp(-Math.pow((phase - 0.12) / 0.055, 2));
    const dub = 0.62 * Math.exp(-Math.pow((phase - 0.28) / 0.065, 2));
    const pulseIntensity = reducedMotion ? 0.15 : Math.min(1, lub + dub);

    // Respiratory cycle (smooth sinusoidal inhalation/exhalation)
    const breathHz = Math.max(8, Math.min(32, breathingRateRpm)) / 60;
    const breathPhase = reducedMotion
      ? 0
      : (Math.sin(state.clock.elapsedTime * Math.PI * 2 * breathHz) + 1) * 0.5;

    // Smoothly damp exploded view separation
    smoothedExplode.current = THREE.MathUtils.damp(smoothedExplode.current, explodeAmount, 9, dt);
    const exp = smoothedExplode.current;

    if (heartGroupRef.current) {
      const targetScale = 1 + pulseIntensity * 0.15;
      const nextScale = THREE.MathUtils.damp(heartGroupRef.current.scale.x, targetScale, 18, dt);
      heartGroupRef.current.scale.setScalar(nextScale);
      heartGroupRef.current.position.set(0.036 + exp * 0.08, 1.84 + exp * 0.02, 0.045 + exp * 0.34);
    }

    if (leftLungRef.current && rightLungRef.current) {
      const lungExpandX = 1 + breathPhase * 0.055;
      const lungExpandY = 1 + breathPhase * 0.035;
      const lungExpandZ = 1 + breathPhase * 0.06;
      leftLungRef.current.scale.set(lungExpandX, lungExpandY, lungExpandZ);
      rightLungRef.current.scale.set(lungExpandX, lungExpandY, lungExpandZ);
      leftLungRef.current.position.set(0.115 + exp * 0.26, 1.87, 0.005 + exp * 0.04);
      rightLungRef.current.position.set(-0.115 - exp * 0.26, 1.87, 0.005 + exp * 0.04);
    }

    if (ribLeftRef.current && ribRightRef.current && sternumRef.current) {
      const ribBreath = 1 + breathPhase * 0.025;
      ribLeftRef.current.position.set(exp * 0.22, 0, exp * 0.06);
      ribRightRef.current.position.set(-exp * 0.22, 0, exp * 0.06);
      ribLeftRef.current.scale.set(ribBreath, 1, ribBreath);
      ribRightRef.current.scale.set(ribBreath, 1, ribBreath);
      sternumRef.current.position.set(0, 0, exp * 0.28);
    }

    if (liverGroupRef.current) {
      liverGroupRef.current.position.set(0, exp * -0.02, exp * 0.24);
    }
    if (kidneysGroupRef.current) {
      kidneysGroupRef.current.position.set(0, 0, -exp * 0.18);
    }

    if (headShellRef.current) {
      headShellRef.current.position.set(0, 2.42 + exp * 0.14, exp * 0.14);
    }
    if (chestShellRef.current) {
      chestShellRef.current.position.set(0, 1.62, exp * 0.18);
    }
    if (abdomenShellRef.current) {
      abdomenShellRef.current.position.set(0, 1.24, exp * 0.12);
    }
    if (leftArmShellRef.current && rightArmShellRef.current) {
      leftArmShellRef.current.position.set(exp * 0.14, 0, 0);
      rightArmShellRef.current.position.set(-exp * 0.14, 0, 0);
    }

    // Pulse ring around heart
    if (pulseRingRef.current && pulseRingMatRef.current) {
      pulseRingRef.current.position.set(0.036 + exp * 0.08, 1.84, 0.045 + exp * 0.34);
      if (reducedMotion) {
        pulseRingRef.current.scale.setScalar(1);
        pulseRingMatRef.current.opacity = 0.22;
      } else {
        const ringScale = 0.72 + phase * 0.88;
        pulseRingRef.current.scale.setScalar(ringScale);
        pulseRingMatRef.current.opacity = Math.max(0, (1 - phase) * 0.44);
      }
    }

    // Arterial blood-flow pulse beads along curves (21 instanced beads, zero GC)
    if (pulseBeadsRef.current && layers.vascular) {
      const beadsPerCurve = 3;
      let idx = 0;
      for (let c = 0; c < geo.pulseCurves.length; c++) {
        const curve = geo.pulseCurves[c];
        for (let b = 0; b < beadsPerCurve; b++) {
          const u = reducedMotion
            ? (b + 0.5) / beadsPerCurve
            : (state.clock.elapsedTime * beatHz * 0.65 + b / beadsPerCurve + c * 0.11) % 1;
          curve.getPointAt(u, _pulsePos);
          const s = (0.75 + pulseIntensity * 0.45) * (c === 0 ? 1.15 : 0.9);
          _pulseScale.setScalar(s);
          _pulseQuat.identity();
          _pulseMatrix.compose(_pulsePos, _pulseQuat, _pulseScale);
          pulseBeadsRef.current.setMatrixAt(idx++, _pulseMatrix);
        }
      }
      pulseBeadsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Smooth shell material color, opacity & hover highlight
    const regions: AnatomyRegionId[] = ['head', 'chest', 'abdomen', 'arms', 'legs'];
    for (const region of regions) {
      const mat = shellRefs.current[region];
      if (!mat) continue;

      const isSelected = selectedRegion === region;
      const isHovered = hoveredRegion === region;
      const baseOpacity = xrayMode
        ? isSelected
          ? 0.24
          : 0.13
        : exp > 0.15
          ? 0.32
          : isSelected
            ? 0.52
            : 0.38;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, baseOpacity, 10, dt);

      _tmpColor.copy(REGION_BASE_COLOR);
      if (isSelected && !selectedStructure) {
        _tmpColor.set(ANATOMY_REGIONS[region].accentHex);
      } else if (isHovered) {
        _tmpColor.lerp(REGION_HOVER_COLOR, 0.72);
      }
      mat.color.lerp(_tmpColor, 1 - Math.exp(-10 * dt));

      const targetEmissive = isSelected && !selectedStructure ? 0.25 : isHovered ? 0.18 : 0.04;
      mat.emissive.copy(isSelected && !selectedStructure ? _tmpColor : REGION_CORE_BASE);
      mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, targetEmissive, 10, dt);
    }
  });

  const bindRegionEvents = (region: AnatomyRegionId) => ({
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      onSelectRegion(region);
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      document.body.style.cursor = 'pointer';
      onHoverRegion(region);
    },
    onPointerOut: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      document.body.style.cursor = 'default';
      onHoverRegion(null);
    },
  });

  const bindStructureEvents = (structure: AnatomyStructureId) => ({
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      onSelectStructure(structure);
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      document.body.style.cursor = 'pointer';
      onHoverStructure(structure);
    },
    onPointerOut: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      document.body.style.cursor = 'default';
      onHoverStructure(null);
    },
  });

  const structureEmissive = (id: AnatomyStructureId, base = 0.08, selected = 0.65, hovered = 0.38) =>
    selectedStructure === id ? selected : hoveredStructure === id ? hovered : base;

  const isSelectedStruct = (id: AnatomyStructureId) => selectedStructure === id;
  const isHoveredStruct = (id: AnatomyStructureId) => hoveredStructure === id;

  return (
    <group position={[0, 0, 0]}>
      {/* Grounded surgical diagnostic pedestal at y = 0 */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[0.8, 0.88, 0.06, 56]} />
          <meshStandardMaterial color="#131F35" metalness={0.78} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.061, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.58, 0.63, 64]} />
          <meshBasicMaterial
            color="#38BDF8"
            transparent
            opacity={0.45}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <mesh position={[0, 0.0615, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.32, 0.34, 64]} />
          <meshBasicMaterial
            color="#94A3B8"
            transparent
            opacity={0.26}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        {/* Grounding contact shadow disc */}
        <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.34, 48]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.48} depthWrite={false} />
        </mesh>
      </group>

      {/* ==================== LAYER 1: SKELETAL SYSTEM ==================== */}
      {layers.skeletal && (
        <group>
          {/* Cranium & Mandible */}
          <group {...bindStructureEvents('cranium')}>
            <mesh position={[0, 2.47, -0.015]} scale={[0.88, 1.02, 1.04]} castShadow>
              <sphereGeometry args={[0.135, 32, 24]} />
              <meshStandardMaterial
                map={textures.boneColor}
                bumpMap={textures.boneBump}
                bumpScale={0.004}
                color={isSelectedStruct('cranium') ? '#FEF08A' : '#E7E1D4'}
                emissive="#CBD5E1"
                emissiveIntensity={structureEmissive('cranium', 0.04, 0.45, 0.25)}
                roughness={0.58}
                metalness={0.06}
              />
            </mesh>
            {/* Cheek / Facial bridge */}
            <mesh position={[0, 2.41, 0.072]} scale={[0.92, 0.72, 0.65]}>
              <boxGeometry args={[0.145, 0.11, 0.1]} />
              <meshStandardMaterial
                map={textures.boneColor}
                color={isSelectedStruct('cranium') ? '#FEF08A' : '#DFD8C8'}
                roughness={0.62}
                metalness={0.05}
              />
            </mesh>
            {/* Mandible Jaw */}
            <mesh position={[0, 2.325, 0.055]} scale={[0.86, 0.68, 0.88]} castShadow>
              <sphereGeometry args={[0.088, 22, 16]} />
              <meshStandardMaterial
                map={textures.boneColor}
                color={isSelectedStruct('cranium') ? '#FEF08A' : '#DED6C4'}
                roughness={0.6}
                metalness={0.06}
              />
            </mesh>
          </group>

          {/* Vertebral Column & Pelvis */}
          <group {...bindStructureEvents('spine')}>
            {geo.vertebraePositions.map((v, i) => (
              <group key={i} position={v.pos}>
                <mesh scale={[v.scale, 1, v.scale]}>
                  <cylinderGeometry args={[0.028, 0.03, 0.032, 14]} />
                  <meshStandardMaterial
                    map={textures.boneColor}
                    color={isSelectedStruct('spine') ? '#7DD3FC' : '#E5DEC9'}
                    emissive="#38BDF8"
                    emissiveIntensity={structureEmissive('spine', 0.02, 0.42, 0.22)}
                    roughness={0.55}
                    metalness={0.06}
                  />
                </mesh>
                {/* Intervertebral cartilage disc */}
                <mesh position={[0, -0.02, 0]} scale={[v.scale * 0.94, 1, v.scale * 0.94]}>
                  <cylinderGeometry args={[0.026, 0.026, 0.01, 12]} />
                  <meshStandardMaterial color="#64748B" roughness={0.42} metalness={0.12} />
                </mesh>
                {/* Posterior spinous process */}
                <mesh position={[0, -0.005, -0.035]} rotation={[0.45, 0, 0]} scale={[0.45, 1, 1.3]}>
                  <boxGeometry args={[0.018, 0.018, 0.026]} />
                  <meshStandardMaterial color="#D6CFC0" roughness={0.6} />
                </mesh>
              </group>
            ))}

            {/* Sacrum & Iliac Pelvic Wings */}
            <mesh position={[0, 1.12, -0.075]} rotation={[0.25, 0, 0]} scale={[1.1, 1.25, 0.65]}>
              <coneGeometry args={[0.065, 0.14, 12]} />
              <meshStandardMaterial
                map={textures.boneColor}
                color={isSelectedStruct('spine') ? '#7DD3FC' : '#DFD7C5'}
                roughness={0.58}
              />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.115, 1.14, -0.01]}
                rotation={[0.25, side * -0.45, side * 0.35]}
                scale={[0.85, 1.1, 0.42]}
                castShadow
              >
                <sphereGeometry args={[0.105, 18, 14]} />
                <meshStandardMaterial
                  map={textures.boneColor}
                  color={isSelectedStruct('spine') ? '#7DD3FC' : '#E2DAC8'}
                  emissive="#38BDF8"
                  emissiveIntensity={structureEmissive('spine', 0.02, 0.36, 0.2)}
                  roughness={0.58}
                  metalness={0.05}
                />
              </mesh>
            ))}
          </group>

          {/* Ribcage, Sternum & Clavicles */}
          <group {...bindStructureEvents('ribcage')}>
            <group ref={ribLeftRef}>
              {geo.leftRibs.map((ribGeom, idx) => (
                <mesh key={idx} geometry={ribGeom} castShadow>
                  <meshStandardMaterial
                    map={textures.boneColor}
                    color={isSelectedStruct('ribcage') ? '#BAE6FD' : '#EAE3D2'}
                    emissive="#38BDF8"
                    emissiveIntensity={structureEmissive('ribcage', 0.02, 0.4, 0.22)}
                    roughness={0.52}
                    metalness={0.06}
                  />
                </mesh>
              ))}
              <mesh geometry={geo.clavicleLeft} castShadow>
                <meshStandardMaterial map={textures.boneColor} color="#ECE6D8" roughness={0.5} />
              </mesh>
            </group>

            <group ref={ribRightRef}>
              {geo.rightRibs.map((ribGeom, idx) => (
                <mesh key={idx} geometry={ribGeom} castShadow>
                  <meshStandardMaterial
                    map={textures.boneColor}
                    color={isSelectedStruct('ribcage') ? '#BAE6FD' : '#EAE3D2'}
                    emissive="#38BDF8"
                    emissiveIntensity={structureEmissive('ribcage', 0.02, 0.4, 0.22)}
                    roughness={0.52}
                    metalness={0.06}
                  />
                </mesh>
              ))}
              <mesh geometry={geo.clavicleRight} castShadow>
                <meshStandardMaterial map={textures.boneColor} color="#ECE6D8" roughness={0.5} />
              </mesh>
            </group>

            {/* Manubrium & Sternum Body */}
            <group ref={sternumRef}>
              <mesh position={[0, 2.04, 0.118]} rotation={[0.14, 0, 0]} scale={[1.2, 1, 0.45]}>
                <boxGeometry args={[0.048, 0.065, 0.028]} />
                <meshStandardMaterial
                  map={textures.boneColor}
                  color={isSelectedStruct('ribcage') ? '#BAE6FD' : '#EDE6D6'}
                  roughness={0.48}
                />
              </mesh>
              <mesh position={[0, 1.85, 0.125]} rotation={[0.05, 0, 0]} scale={[0.95, 1, 0.42]}>
                <capsuleGeometry args={[0.018, 0.25, 8, 12]} />
                <meshStandardMaterial
                  map={textures.boneColor}
                  color={isSelectedStruct('ribcage') ? '#BAE6FD' : '#ECE5D5'}
                  emissive="#38BDF8"
                  emissiveIntensity={structureEmissive('ribcage', 0.02, 0.4, 0.22)}
                  roughness={0.48}
                />
              </mesh>
            </group>
          </group>

          {/* Appendicular Limb Bones (Humerus, Radius/Ulna, Femur, Patella, Tibia/Fibula) */}
          {[-1, 1].map((side) => (
            <group key={side}>
              {/* Humerus */}
              <mesh position={[side * 0.37, 1.86, 0]} rotation={[0, 0, side * -0.14]} castShadow>
                <capsuleGeometry args={[0.017, 0.29, 8, 14]} />
                <meshStandardMaterial map={textures.boneColor} color="#E6DFCE" roughness={0.56} />
              </mesh>
              {/* Radius & Ulna */}
              <mesh position={[side * 0.425, 1.48, 0.032]} rotation={[-0.14, 0, side * -0.05]} castShadow>
                <capsuleGeometry args={[0.011, 0.27, 6, 12]} />
                <meshStandardMaterial map={textures.boneColor} color="#E4DDCB" roughness={0.58} />
              </mesh>
              <mesh position={[side * 0.405, 1.48, 0.016]} rotation={[-0.14, 0, side * -0.05]}>
                <capsuleGeometry args={[0.01, 0.27, 6, 12]} />
                <meshStandardMaterial map={textures.boneColor} color="#DCD4C2" roughness={0.6} />
              </mesh>

              {/* Femur & Neck */}
              <mesh position={[side * 0.142, 0.84, 0]} rotation={[0, 0, side * 0.04]} castShadow>
                <capsuleGeometry args={[0.024, 0.38, 10, 16]} />
                <meshStandardMaterial map={textures.boneColor} color="#E8E1D0" roughness={0.54} />
              </mesh>
              {/* Patella */}
              <mesh position={[side * 0.138, 0.56, 0.036]} scale={[0.9, 1.1, 0.55]}>
                <sphereGeometry args={[0.025, 14, 12]} />
                <meshStandardMaterial color="#EAE3D2" roughness={0.5} />
              </mesh>
              {/* Tibia & Fibula */}
              <mesh position={[side * 0.136, 0.33, 0.005]} castShadow>
                <capsuleGeometry args={[0.019, 0.35, 8, 14]} />
                <meshStandardMaterial map={textures.boneColor} color="#E4DCCA" roughness={0.56} />
              </mesh>
              <mesh position={[side * 0.158, 0.33, -0.01]}>
                <capsuleGeometry args={[0.009, 0.34, 6, 10]} />
                <meshStandardMaterial color="#D8D0BE" roughness={0.62} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ==================== LAYER 2: INTERNAL VITAL ORGANS ==================== */}
      {layers.organs && (
        <group>
          {/* 1. Brain (Bilateral Cerebral Hemispheres, Cerebellum, Brainstem) */}
          <group position={[0, 2.49, -0.015]} {...bindStructureEvents('brain')}>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * 0.042, 0.01, 0.01]}
                scale={[0.88, 0.96, 1.24]}
                castShadow
              >
                <sphereGeometry args={[0.068, 28, 22]} />
                <meshStandardMaterial
                  map={textures.brainColor}
                  bumpMap={textures.brainBump}
                  bumpScale={0.012}
                  color={isSelectedStruct('brain') ? '#7DD3FC' : '#F4B6C2'}
                  emissive={isSelectedStruct('brain') ? '#0EA5E9' : '#EC4899'}
                  emissiveIntensity={structureEmissive('brain', 0.12, 0.72, 0.42)}
                  roughness={0.44}
                  metalness={0.05}
                />
              </mesh>
            ))}
            {/* Cerebellum */}
            <mesh position={[0, -0.065, -0.055]} scale={[1.3, 0.72, 0.8]}>
              <sphereGeometry args={[0.048, 20, 16]} />
              <meshStandardMaterial
                map={textures.brainColor}
                color="#DB8A9E"
                emissive="#0EA5E9"
                emissiveIntensity={structureEmissive('brain', 0.08, 0.5, 0.3)}
                roughness={0.52}
              />
            </mesh>
            {/* Brainstem */}
            <mesh position={[0, -0.11, -0.025]} rotation={[0.18, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.014, 0.11, 14]} />
              <meshStandardMaterial color="#E9D5D8" roughness={0.46} />
            </mesh>
          </group>

          {/* 2. Trachea, Bronchi & Bilateral Breathing Lungs */}
          <group {...bindStructureEvents('lungs')}>
            <mesh geometry={geo.trachea}>
              <meshStandardMaterial color="#CBD5E1" roughness={0.42} metalness={0.08} />
            </mesh>
            <mesh geometry={geo.bronchusLeft}>
              <meshStandardMaterial color="#94A3B8" roughness={0.46} />
            </mesh>
            <mesh geometry={geo.bronchusRight}>
              <meshStandardMaterial color="#94A3B8" roughness={0.46} />
            </mesh>

            {/* Patient Left Lung (+X, 2 lobes with cardiac notch) */}
            <group ref={leftLungRef} position={[0.115, 1.87, 0.005]}>
              <mesh position={[0.008, 0.045, 0]} scale={[0.78, 1.15, 0.85]} rotation={[0, 0, -0.14]} castShadow>
                <sphereGeometry args={[0.082, 24, 18]} />
                <meshPhysicalMaterial
                  map={textures.lungColor}
                  color={isSelectedStruct('lungs') ? '#93C5FD' : '#E598AA'}
                  emissive="#3B82F6"
                  emissiveIntensity={structureEmissive('lungs', 0.06, 0.55, 0.3)}
                  roughness={0.46}
                  clearcoat={0.25}
                  transparent
                  opacity={xrayMode ? 0.65 : 0.9}
                />
              </mesh>
              <mesh position={[0.015, -0.055, -0.005]} scale={[0.82, 1.05, 0.88]} castShadow>
                <sphereGeometry args={[0.084, 24, 18]} />
                <meshPhysicalMaterial
                  map={textures.lungColor}
                  color={isSelectedStruct('lungs') ? '#93C5FD' : '#DC8A9E'}
                  emissive="#3B82F6"
                  emissiveIntensity={structureEmissive('lungs', 0.06, 0.55, 0.3)}
                  roughness={0.48}
                  clearcoat={0.25}
                  transparent
                  opacity={xrayMode ? 0.65 : 0.9}
                />
              </mesh>
            </group>

            {/* Patient Right Lung (-X, 3 lobes) */}
            <group ref={rightLungRef} position={[-0.115, 1.87, 0.005]}>
              <mesh position={[0, 0.065, 0]} scale={[0.78, 0.95, 0.82]} rotation={[0, 0, 0.14]} castShadow>
                <sphereGeometry args={[0.078, 22, 16]} />
                <meshPhysicalMaterial
                  map={textures.lungColor}
                  color={isSelectedStruct('lungs') ? '#93C5FD' : '#E598AA'}
                  emissive="#3B82F6"
                  emissiveIntensity={structureEmissive('lungs', 0.06, 0.55, 0.3)}
                  roughness={0.46}
                  clearcoat={0.25}
                  transparent
                  opacity={xrayMode ? 0.65 : 0.9}
                />
              </mesh>
              <mesh position={[-0.01, -0.008, 0.01]} scale={[0.84, 0.88, 0.86]} castShadow>
                <sphereGeometry args={[0.084, 22, 16]} />
                <meshPhysicalMaterial
                  map={textures.lungColor}
                  color={isSelectedStruct('lungs') ? '#93C5FD' : '#DF90A2'}
                  emissive="#3B82F6"
                  emissiveIntensity={structureEmissive('lungs', 0.06, 0.55, 0.3)}
                  roughness={0.46}
                  clearcoat={0.25}
                  transparent
                  opacity={xrayMode ? 0.65 : 0.9}
                />
              </mesh>
              <mesh position={[-0.012, -0.078, -0.01]} scale={[0.85, 0.86, 0.88]} castShadow>
                <sphereGeometry args={[0.084, 22, 16]} />
                <meshPhysicalMaterial
                  map={textures.lungColor}
                  color={isSelectedStruct('lungs') ? '#93C5FD' : '#D98598'}
                  emissive="#3B82F6"
                  emissiveIntensity={structureEmissive('lungs', 0.06, 0.55, 0.3)}
                  roughness={0.48}
                  clearcoat={0.25}
                  transparent
                  opacity={xrayMode ? 0.65 : 0.9}
                />
              </mesh>
            </group>
          </group>

          {/* 3. Sculpted Multi-Chamber Beating Heart */}
          <group
            ref={heartGroupRef}
            position={[0.036, 1.84, 0.045]}
            rotation={[0.12, 0.16, 0.34]}
            {...bindStructureEvents('heart')}
          >
            {/* Left Ventricle (Muscular Apex pointing inferior-left) */}
            <mesh position={[0.012, -0.015, 0]} scale={[0.92, 1.28, 0.88]} castShadow>
              <sphereGeometry args={[0.056, 26, 20]} />
              <meshPhysicalMaterial
                map={textures.myocardiumColor}
                bumpMap={textures.myocardiumBump}
                bumpScale={0.008}
                color={isSelectedStruct('heart') ? '#FB7185' : '#E11D48'}
                emissive="#BE123C"
                emissiveIntensity={structureEmissive('heart', 0.35, 0.95, 0.62)}
                roughness={0.26}
                metalness={0.05}
                clearcoat={0.82}
                clearcoatRoughness={0.18}
              />
            </mesh>
            {/* Right Ventricle */}
            <mesh position={[-0.022, -0.005, 0.014]} scale={[0.86, 1.12, 0.82]} castShadow>
              <sphereGeometry args={[0.046, 22, 18]} />
              <meshPhysicalMaterial
                map={textures.myocardiumColor}
                bumpMap={textures.myocardiumBump}
                bumpScale={0.007}
                color="#DC2626"
                emissive="#9F1239"
                emissiveIntensity={structureEmissive('heart', 0.28, 0.85, 0.55)}
                roughness={0.28}
                clearcoat={0.78}
              />
            </mesh>
            {/* Right & Left Atria */}
            <mesh position={[-0.032, 0.042, 0.002]}>
              <sphereGeometry args={[0.032, 18, 14]} />
              <meshPhysicalMaterial color="#B91C1C" roughness={0.32} clearcoat={0.65} />
            </mesh>
            <mesh position={[0.026, 0.045, -0.012]}>
              <sphereGeometry args={[0.03, 18, 14]} />
              <meshPhysicalMaterial color="#C81E1E" roughness={0.32} clearcoat={0.65} />
            </mesh>
            {/* Aortic Arch & Pulmonary Trunk */}
            <mesh geometry={geo.aorticArch}>
              <meshPhysicalMaterial
                color="#F43F5E"
                emissive="#E11D48"
                emissiveIntensity={0.45}
                roughness={0.28}
                clearcoat={0.6}
              />
            </mesh>
            <mesh geometry={geo.pulmonaryTrunk}>
              <meshPhysicalMaterial color="#60A5FA" roughness={0.36} clearcoat={0.45} />
            </mesh>
            {/* Coronary Artery Branches */}
            <mesh geometry={geo.coronaryLeft}>
              <meshStandardMaterial color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.7} roughness={0.3} />
            </mesh>
            <mesh geometry={geo.coronaryRight}>
              <meshStandardMaterial color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.7} roughness={0.3} />
            </mesh>
          </group>

          {/* Expanding systolic telemetry wave ring */}
          <mesh ref={pulseRingRef} position={[0.036, 1.84, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.21, 0.232, 48]} />
            <meshBasicMaterial
              ref={pulseRingMatRef}
              color="#F43F5E"
              transparent
              opacity={0.35}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* 4. Liver, Stomach & Pancreas */}
          <group ref={liverGroupRef} {...bindStructureEvents('liver_stomach')}>
            {/* Right Hepatic Lobe (-X patient right) */}
            <mesh position={[-0.075, 1.545, 0.035]} rotation={[0.1, 0.15, -0.22]} scale={[1.25, 0.82, 0.95]} castShadow>
              <sphereGeometry args={[0.078, 22, 18]} />
              <meshPhysicalMaterial
                color={isSelectedStruct('liver_stomach') ? '#F59E0B' : '#8B2E2B'}
                emissive="#D97706"
                emissiveIntensity={structureEmissive('liver_stomach', 0.08, 0.65, 0.35)}
                roughness={0.34}
                clearcoat={0.55}
              />
            </mesh>
            {/* Left Hepatic Taper */}
            <mesh position={[0.015, 1.57, 0.042]} rotation={[0, 0, 0.28]} scale={[1.3, 0.55, 0.72]}>
              <sphereGeometry args={[0.05, 18, 14]} />
              <meshPhysicalMaterial
                color={isSelectedStruct('liver_stomach') ? '#F59E0B' : '#963532'}
                emissive="#D97706"
                emissiveIntensity={structureEmissive('liver_stomach', 0.08, 0.6, 0.32)}
                roughness={0.36}
                clearcoat={0.5}
              />
            </mesh>
            {/* J-Shaped Stomach (+X patient left) */}
            <mesh geometry={geo.stomachCurve} castShadow>
              <meshPhysicalMaterial
                color={isSelectedStruct('liver_stomach') ? '#FBBF24' : '#D98276'}
                emissive="#F59E0B"
                emissiveIntensity={structureEmissive('liver_stomach', 0.06, 0.58, 0.3)}
                roughness={0.42}
                clearcoat={0.38}
              />
            </mesh>
            {/* Pancreas tucked behind stomach */}
            <mesh position={[0.025, 1.44, 0.005]} rotation={[0, 0.15, 0.18]} scale={[1.9, 0.52, 0.58]}>
              <sphereGeometry args={[0.042, 16, 12]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#F59E0B"
                emissiveIntensity={structureEmissive('liver_stomach', 0.12, 0.7, 0.4)}
                roughness={0.48}
              />
            </mesh>
          </group>

          {/* 5. Bilateral Kidneys & Ureters */}
          <group ref={kidneysGroupRef} {...bindStructureEvents('kidneys')}>
            {/* Patient Left Kidney (higher) */}
            <mesh position={[0.085, 1.405, -0.035]} rotation={[0.1, -0.25, -0.2]} scale={[0.72, 1.18, 0.62]} castShadow>
              <sphereGeometry args={[0.038, 18, 14]} />
              <meshPhysicalMaterial
                color={isSelectedStruct('kidneys') ? '#34D399' : '#9D3B46'}
                emissive="#10B981"
                emissiveIntensity={structureEmissive('kidneys', 0.1, 0.72, 0.4)}
                roughness={0.34}
                clearcoat={0.52}
              />
            </mesh>
            {/* Patient Right Kidney (slightly lower under liver) */}
            <mesh position={[-0.085, 1.375, -0.035]} rotation={[0.1, 0.25, 0.2]} scale={[0.72, 1.18, 0.62]} castShadow>
              <sphereGeometry args={[0.038, 18, 14]} />
              <meshPhysicalMaterial
                color={isSelectedStruct('kidneys') ? '#34D399' : '#9D3B46'}
                emissive="#10B981"
                emissiveIntensity={structureEmissive('kidneys', 0.1, 0.72, 0.4)}
                roughness={0.34}
                clearcoat={0.52}
              />
            </mesh>
            <mesh geometry={geo.ureterLeft}>
              <meshStandardMaterial color="#E2B89B" roughness={0.46} />
            </mesh>
            <mesh geometry={geo.ureterRight}>
              <meshStandardMaterial color="#E2B89B" roughness={0.46} />
            </mesh>
          </group>
        </group>
      )}

      {/* ==================== LAYER 3: VASCULAR NETWORK ==================== */}
      {layers.vascular && (
        <group>
          {/* Central Aorta & Carotids */}
          <mesh geometry={geo.aortaDescending} {...bindStructureEvents('heart')}>
            <meshStandardMaterial
              color="#EF4444"
              emissive="#DC2626"
              emissiveIntensity={0.32}
              roughness={0.32}
            />
          </mesh>
          <mesh geometry={geo.carotidLeft} {...bindStructureEvents('brain')}>
            <meshStandardMaterial color="#F87171" emissive="#DC2626" emissiveIntensity={0.28} roughness={0.34} />
          </mesh>
          <mesh geometry={geo.carotidRight} {...bindStructureEvents('brain')}>
            <meshStandardMaterial color="#F87171" emissive="#DC2626" emissiveIntensity={0.28} roughness={0.34} />
          </mesh>

          {/* Upper Limb Brachial / Radial Vessels */}
          <group {...bindStructureEvents('brachial_vessels')}>
            <mesh geometry={geo.armArteryLeft}>
              <meshStandardMaterial
                color={isSelectedStruct('brachial_vessels') ? '#FDA4AF' : '#EF4444'}
                emissive="#E11D48"
                emissiveIntensity={structureEmissive('brachial_vessels', 0.25, 0.85, 0.5)}
                roughness={0.32}
              />
            </mesh>
            <mesh geometry={geo.armArteryRight}>
              <meshStandardMaterial
                color={isSelectedStruct('brachial_vessels') ? '#FDA4AF' : '#EF4444'}
                emissive="#E11D48"
                emissiveIntensity={structureEmissive('brachial_vessels', 0.25, 0.85, 0.5)}
                roughness={0.32}
              />
            </mesh>
            <mesh geometry={geo.armVeinLeft}>
              <meshStandardMaterial
                color="#3B82F6"
                emissive="#1D4ED8"
                emissiveIntensity={structureEmissive('brachial_vessels', 0.16, 0.65, 0.35)}
                roughness={0.38}
              />
            </mesh>
            <mesh geometry={geo.armVeinRight}>
              <meshStandardMaterial
                color="#3B82F6"
                emissive="#1D4ED8"
                emissiveIntensity={structureEmissive('brachial_vessels', 0.16, 0.65, 0.35)}
                roughness={0.38}
              />
            </mesh>
            {/* Brachial BP cuff calibration ring on right upper arm */}
            <mesh position={[-0.39, 1.82, 0.01]} rotation={[0.04, 0, 0.12]}>
              <torusGeometry args={[0.056, 0.0055, 8, 28]} />
              <meshBasicMaterial color="#38BDF8" transparent opacity={0.72} />
            </mesh>
          </group>

          {/* Lower Limb Iliac & Femoral Vessels */}
          <group {...bindStructureEvents('femoral_vessels')}>
            <mesh geometry={geo.legArteryLeft}>
              <meshStandardMaterial
                color={isSelectedStruct('femoral_vessels') ? '#FDA4AF' : '#EF4444'}
                emissive="#E11D48"
                emissiveIntensity={structureEmissive('femoral_vessels', 0.22, 0.82, 0.48)}
                roughness={0.32}
              />
            </mesh>
            <mesh geometry={geo.legArteryRight}>
              <meshStandardMaterial
                color={isSelectedStruct('femoral_vessels') ? '#FDA4AF' : '#EF4444'}
                emissive="#E11D48"
                emissiveIntensity={structureEmissive('femoral_vessels', 0.22, 0.82, 0.48)}
                roughness={0.32}
              />
            </mesh>
            <mesh geometry={geo.legVeinLeft}>
              <meshStandardMaterial
                color="#3B82F6"
                emissive="#1D4ED8"
                emissiveIntensity={structureEmissive('femoral_vessels', 0.15, 0.62, 0.35)}
                roughness={0.38}
              />
            </mesh>
            <mesh geometry={geo.legVeinRight}>
              <meshStandardMaterial
                color="#3B82F6"
                emissive="#1D4ED8"
                emissiveIntensity={structureEmissive('femoral_vessels', 0.15, 0.62, 0.35)}
                roughness={0.38}
              />
            </mesh>
          </group>

          {/* Central Venous Vena Cava */}
          <mesh geometry={geo.venaCava}>
            <meshStandardMaterial color="#2563EB" emissive="#1E40AF" emissiveIntensity={0.2} roughness={0.38} />
          </mesh>

          {/* Instanced Arterial Systolic Pulse Wave Beads */}
          <instancedMesh
            ref={pulseBeadsRef}
            args={[undefined, undefined, geo.pulseCurves.length * 3]}
            frustumCulled={false}
          >
            <sphereGeometry args={[0.0125, 10, 10]} />
            <meshBasicMaterial color="#FDA4AF" />
          </instancedMesh>
        </group>
      )}

      {/* ==================== LAYER 4: TRANSLUCENT BIO-SKIN SHELL ==================== */}
      {layers.shell && (
        <group>
          {/* Head & Neck Shell */}
          <group ref={headShellRef} position={[0, 2.42, 0]} {...bindRegionEvents('head')}>
            <mesh position={[0, -0.21, 0]}>
              <cylinderGeometry args={[0.072, 0.088, 0.21, 28]} />
              <meshPhysicalMaterial
                ref={(el) => {
                  shellRefs.current.head = el;
                }}
                map={textures.shellMap}
                color="#254268"
                roughness={0.34}
                metalness={0.12}
                clearcoat={0.45}
                transparent
                opacity={0.38}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.03, -0.012]} scale={[0.92, 1.08, 1.04]}>
              <sphereGeometry args={[0.162, 32, 24]} />
              <meshPhysicalMaterial
                map={textures.shellMap}
                color={selectedRegion === 'head' && !selectedStructure ? '#38BDF8' : '#2C4E7A'}
                roughness={0.3}
                metalness={0.14}
                clearcoat={0.5}
                transparent
                opacity={xrayMode ? 0.15 : 0.36}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, -0.085, 0.045]} scale={[0.84, 0.72, 0.9]}>
              <sphereGeometry args={[0.106, 22, 18]} />
              <meshPhysicalMaterial
                map={textures.shellMap}
                color="#254268"
                roughness={0.34}
                transparent
                opacity={xrayMode ? 0.14 : 0.34}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* Sculpted Chest & Shoulder Lathe Shell */}
          <group ref={chestShellRef} position={[0, 1.62, 0]} {...bindRegionEvents('chest')}>
            <mesh geometry={geo.torsoShell} scale={[1.25, 1.0, 0.76]}>
              <meshPhysicalMaterial
                ref={(el) => {
                  shellRefs.current.chest = el;
                }}
                map={textures.shellMap}
                color="#254268"
                roughness={0.32}
                metalness={0.12}
                clearcoat={0.45}
                transparent
                opacity={0.36}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* Abdomen & Pelvic Contour Shell */}
          <group ref={abdomenShellRef} position={[0, 1.24, 0]} {...bindRegionEvents('abdomen')}>
            <mesh position={[0, -0.06, 0]} scale={[1.22, 0.72, 0.8]}>
              <sphereGeometry args={[0.195, 26, 20]} />
              <meshPhysicalMaterial
                ref={(el) => {
                  shellRefs.current.abdomen = el;
                }}
                map={textures.shellMap}
                color="#254268"
                roughness={0.35}
                metalness={0.12}
                clearcoat={0.4}
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>
          </group>

          {/* Sculpted Arms */}
          <group {...bindRegionEvents('arms')}>
            <group ref={rightArmShellRef}>
              {renderArmShell(-1, geo, textures.shellMap, shellRefs, xrayMode)}
            </group>
            <group ref={leftArmShellRef}>
              {renderArmShell(1, geo, textures.shellMap, shellRefs, xrayMode)}
            </group>
          </group>

          {/* Sculpted Legs */}
          <group {...bindRegionEvents('legs')}>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh
                  geometry={geo.thigh}
                  position={[side * 0.142, 0.84, 0]}
                  rotation={[0, 0, side * 0.03]}
                >
                  <meshPhysicalMaterial
                    ref={
                      side === -1
                        ? (el) => {
                            shellRefs.current.legs = el;
                          }
                        : undefined
                    }
                    map={textures.shellMap}
                    color="#254268"
                    roughness={0.34}
                    metalness={0.12}
                    clearcoat={0.42}
                    transparent
                    opacity={xrayMode ? 0.16 : 0.36}
                    depthWrite={false}
                  />
                </mesh>
                <mesh geometry={geo.calf} position={[side * 0.138, 0.35, 0]}>
                  <meshPhysicalMaterial
                    map={textures.shellMap}
                    color="#254268"
                    roughness={0.36}
                    transparent
                    opacity={xrayMode ? 0.16 : 0.36}
                    depthWrite={false}
                  />
                </mesh>
                {/* Grounded Foot (bottom flush with pedestal y = 0.06) */}
                <mesh
                  position={[side * 0.138, 0.088, 0.045]}
                  scale={[0.85, 0.52, 1.55]}
                  castShadow
                  receiveShadow
                >
                  <capsuleGeometry args={[0.048, 0.085, 10, 16]} />
                  <meshStandardMaterial color="#1E3354" roughness={0.48} metalness={0.18} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}

      {/* ==================== INTERACTIVE 3D HOTSPOT PINS ==================== */}
      {showPins && (
        <group>
          {ANATOMY_STRUCTURE_LIST.map((item) => {
            const isSelected = selectedStructure === item.id;
            const isHovered = hoveredStructure === item.id;
            const layerVisible = layers[item.layer];
            if (!layerVisible) return null;

            const pinPos: [number, number, number] = [
              item.pinPosition[0] +
                (item.id === 'lungs' ? -explodeAmount * 0.18 : item.id === 'heart' ? explodeAmount * 0.08 : 0),
              item.pinPosition[1] + (item.id === 'brain' ? explodeAmount * 0.12 : 0),
              item.pinPosition[2] +
                (item.id === 'heart'
                  ? explodeAmount * 0.34
                  : item.id === 'liver_stomach'
                    ? explodeAmount * 0.24
                    : item.id === 'kidneys'
                      ? -explodeAmount * 0.18
                      : 0),
            ];

            return (
              <group key={item.id} position={pinPos}>
                <mesh
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectStructure(item.id);
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    document.body.style.cursor = 'pointer';
                    onHoverStructure(item.id);
                  }}
                  onPointerOut={(e) => {
                    e.stopPropagation();
                    document.body.style.cursor = 'default';
                    onHoverStructure(null);
                  }}
                >
                  <sphereGeometry args={[isSelected || isHovered ? 0.022 : 0.015, 14, 14]} />
                  <meshBasicMaterial color={isSelected ? '#FFFFFF' : item.accentHex} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.024, 0.032, 24]} />
                  <meshBasicMaterial
                    color={item.accentHex}
                    transparent
                    opacity={isSelected || isHovered ? 0.95 : 0.55}
                    side={THREE.DoubleSide}
                  />
                </mesh>
                {(isSelected || isHovered) && (
                  <Html
                    position={[0.035, 0.035, 0]}
                    center={false}
                    style={{ pointerEvents: 'none' }}
                  >
                    <div className="whitespace-nowrap rounded-md border border-slate-600 bg-[#0B1325] px-2 py-0.5 text-[11px] font-medium text-slate-100 shadow-lg">
                      {item.shortLabel}
                    </div>
                  </Html>
                )}
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

function renderArmShell(
  side: -1 | 1,
  geo: { upperArm: THREE.LatheGeometry; forearm: THREE.LatheGeometry },
  shellMap: THREE.CanvasTexture,
  shellRefs: React.MutableRefObject<Record<AnatomyRegionId, THREE.MeshPhysicalMaterial | null>>,
  xrayMode: boolean
) {
  return (
    <>
      <mesh position={[side * 0.34, 2.04, 0]}>
        <sphereGeometry args={[0.072, 20, 16]} />
        <meshPhysicalMaterial
          ref={
            side === -1
              ? (el) => {
                  shellRefs.current.arms = el;
                }
              : undefined
          }
          map={shellMap}
          color="#254268"
          roughness={0.34}
          metalness={0.12}
          clearcoat={0.4}
          transparent
          opacity={xrayMode ? 0.16 : 0.36}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geo.upperArm} position={[side * 0.38, 1.84, 0]} rotation={[0, 0, side * -0.14]}>
        <meshPhysicalMaterial
          map={shellMap}
          color="#254268"
          roughness={0.36}
          transparent
          opacity={xrayMode ? 0.16 : 0.36}
          depthWrite={false}
        />
      </mesh>
      <mesh
        geometry={geo.forearm}
        position={[side * 0.425, 1.48, 0.032]}
        rotation={[-0.14, 0, side * -0.05]}
      >
        <meshPhysicalMaterial
          map={shellMap}
          color="#254268"
          roughness={0.38}
          transparent
          opacity={xrayMode ? 0.16 : 0.36}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[side * 0.445, 1.24, 0.06]} scale={[0.72, 1.2, 0.45]}>
        <sphereGeometry args={[0.048, 16, 14]} />
        <meshStandardMaterial color="#1E3354" roughness={0.45} transparent opacity={0.65} />
      </mesh>
    </>
  );
}

// Re-export unused reference helper only if needed for static verification
export { ANATOMY_STRUCTURES };
