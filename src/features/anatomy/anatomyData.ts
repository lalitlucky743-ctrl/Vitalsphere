export type AnatomyRegionId = 'head' | 'chest' | 'abdomen' | 'arms' | 'legs';

export type AnatomyLayerId = 'shell' | 'skeletal' | 'organs' | 'vascular';

export type AnatomyLayersState = Record<AnatomyLayerId, boolean>;

export type AnatomyPresetId = 'full' | 'cardio' | 'skeletal' | 'organs' | 'xray';

export type AnatomyCameraAngleId = 'front' | 'left' | 'right' | 'back' | 'top';

export type AnatomyStructureId =
  | 'brain'
  | 'cranium'
  | 'heart'
  | 'lungs'
  | 'ribcage'
  | 'liver_stomach'
  | 'kidneys'
  | 'spine'
  | 'brachial_vessels'
  | 'femoral_vessels';

export interface AnatomyRegionInfo {
  id: AnatomyRegionId;
  label: string;
  system: string;
  summary: string;
  vitalsContext: string;
  educationalPoints: string[];
  accentHex: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface AnatomyStructureInfo {
  id: AnatomyStructureId;
  region: AnatomyRegionId;
  layer: Exclude<AnatomyLayerId, 'shell'>;
  label: string;
  shortLabel: string;
  system: string;
  summary: string;
  vitalsContext: string;
  educationalPoints: string[];
  accentHex: string;
  pinPosition: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  vitalHighlight?: 'heart_rate' | 'bp' | 'blood_sugar' | 'cholesterol' | 'bmi';
}

export const ANATOMY_REGIONS: Record<AnatomyRegionId, AnatomyRegionInfo> = {
  head: {
    id: 'head',
    label: 'Head & Cranium',
    system: 'Cranial & Neurological Reference',
    summary:
      'Houses the cerebral cortex, cerebellum, brainstem autonomic centers, and carotid cerebral inflow.',
    vitalsContext:
      'Autonomic centers in the brainstem help regulate baseline heart rate, vascular tone, and respiratory rhythm.',
    educationalPoints: [
      'Cerebral perfusion relies on steady systemic blood pressure.',
      'Carotid baroreceptors monitor arterial stretch beat-by-beat.',
      'Cranium and cervical spine protect neural pathways.',
    ],
    accentHex: '#38BDF8',
    cameraPosition: [0.38, 2.52, 1.45],
    cameraTarget: [0, 2.42, 0],
  },
  chest: {
    id: 'chest',
    label: 'Chest & Thorax',
    system: 'Cardiovascular & Pulmonary Reference',
    summary:
      'Protected by the sternum and curved ribcage, housing the four-chamber heart, aortic arch, and bilateral lungs.',
    vitalsContext:
      'Directly corresponds to recorded heart rate (bpm) and arterial systolic/diastolic pressure.',
    educationalPoints: [
      'Double-beat systolic & diastolic cycle drives systemic and pulmonary flow.',
      'Thoracic cage and lungs expand rhythmically with diaphragmatic breathing.',
      'Aortic arch distributes oxygenated blood to upper and lower body.',
    ],
    accentHex: '#F43F5E',
    cameraPosition: [0.46, 1.92, 1.55],
    cameraTarget: [0, 1.84, 0],
  },
  abdomen: {
    id: 'abdomen',
    label: 'Abdomen & Core',
    system: 'Metabolic, Hepatic & Renal Reference',
    summary:
      'Encompasses the bilobed liver, stomach, pancreas, retroperitoneal kidneys, and lumbar spinal column.',
    vitalsContext:
      'Connected educationally with fasting blood sugar, serum cholesterol, blood pressure filtration, and BMI trends.',
    educationalPoints: [
      'Hepatic pathways synthesize and clear lipoproteins and cholesterol.',
      'Pancreatic islet signaling regulates circulating blood glucose.',
      'Kidneys filter plasma continuously and help regulate fluid pressure.',
    ],
    accentHex: '#10B981',
    cameraPosition: [0.48, 1.42, 1.65],
    cameraTarget: [0, 1.34, 0],
  },
  arms: {
    id: 'arms',
    label: 'Upper Extremities',
    system: 'Brachial Vascular & Musculoskeletal Reference',
    summary:
      'Includes the clavicle-shoulder girdle, humerus, radius/ulna, and brachial-radial arterial branches.',
    vitalsContext:
      'Standard brachial cuff sphygmomanometry measures arterial blood pressure along the upper arm.',
    educationalPoints: [
      'Brachial artery sits near heart level for resting BP measurement.',
      'Radial pulse at the wrist reflects cardiac rhythm and rate.',
      'Glenohumeral and elbow joints provide wide multi-planar motion.',
    ],
    accentHex: '#3B82F6',
    cameraPosition: [1.08, 1.78, 2.05],
    cameraTarget: [0.15, 1.68, 0],
  },
  legs: {
    id: 'legs',
    label: 'Lower Extremities',
    system: 'Weight-Bearing & Venous Return Reference',
    summary:
      'Comprises the pelvic girdle, femur, patella, tibia/fibula, and femoral-saphenous vascular pathways.',
    vitalsContext:
      'Supports weight-bearing mechanics linked to height/weight BMI ratios and peripheral vascular circulation.',
    educationalPoints: [
      'Skeletal calf muscle pump assists venous return back to the thorax.',
      'Femoral and tibial structures bear axial body weight during locomotion.',
      'Peripheral arterial supply supports muscle metabolic demand.',
    ],
    accentHex: '#8B5CF6',
    cameraPosition: [0.68, 0.82, 2.25],
    cameraTarget: [0, 0.65, 0],
  },
};

export const ANATOMY_STRUCTURES: Record<AnatomyStructureId, AnatomyStructureInfo> = {
  brain: {
    id: 'brain',
    region: 'head',
    layer: 'organs',
    label: 'Cerebrum & Brainstem',
    shortLabel: 'Brain',
    system: 'Central Nervous System',
    summary:
      'Convoluted bilateral cerebral hemispheres, cerebellum, and autonomic brainstem governing cognition, movement, and vital rhythm signals.',
    vitalsContext:
      'Brainstem autonomic nuclei modulate resting heart rate and respiratory drive based on baroreceptor feedback.',
    educationalPoints: [
      'Receives ~15% of resting cardiac output via bilateral carotid and vertebral arteries.',
      'Cortical folds (gyri and sulci) expand neural surface area inside the cranial vault.',
      'Cerebellum coordinates posture, balance, and fine muscular timing.',
    ],
    accentHex: '#38BDF8',
    pinPosition: [0, 2.52, 0.14],
    cameraPosition: [0.34, 2.56, 1.15],
    cameraTarget: [0, 2.48, 0],
    vitalHighlight: 'heart_rate',
  },
  cranium: {
    id: 'cranium',
    region: 'head',
    layer: 'skeletal',
    label: 'Cranial Vault & Mandible',
    shortLabel: 'Cranium',
    system: 'Axial Skeletal Protection',
    summary:
      'Rigid cranial dome, orbital rims, zygomatic arches, and articulated mandible shielding the encephalon and sensory organs.',
    vitalsContext:
      'Rigid intracranial volume underscores why steady arterial pressure and venous drainage stay tightly balanced.',
    educationalPoints: [
      'Fused cranial plates form a protective shell around cerebral tissue.',
      'Foramen magnum connects the brainstem to the cervical spinal canal.',
      'Mandible is the sole freely movable bone of the facial skeleton.',
    ],
    accentHex: '#CBD5E1',
    pinPosition: [-0.14, 2.44, 0.13],
    cameraPosition: [-0.42, 2.48, 1.25],
    cameraTarget: [0, 2.42, 0],
  },
  heart: {
    id: 'heart',
    region: 'chest',
    layer: 'organs',
    label: 'Four-Chamber Heart',
    shortLabel: 'Heart',
    system: 'Cardiovascular Pump',
    summary:
      'Muscular myocardium tilted toward the left thorax with four chambers, coronary arteries, pulmonary trunk, and ascending aortic arch.',
    vitalsContext:
      'Animated live at your selected patient heart rate (bpm) with double-peak lub-dub systolic and diastolic contraction.',
    educationalPoints: [
      'Right ventricle pumps venous blood to the lungs; left ventricle drives systemic arterial pressure.',
      'Coronary vessels encircle the myocardium to supply oxygenated blood during diastole.',
      'Sinoatrial node sets intrinsic pace modulated by autonomic tone.',
    ],
    accentHex: '#F43F5E',
    pinPosition: [0.05, 1.84, 0.16],
    cameraPosition: [0.28, 1.88, 1.1],
    cameraTarget: [0.03, 1.84, 0.04],
    vitalHighlight: 'heart_rate',
  },
  lungs: {
    id: 'lungs',
    region: 'chest',
    layer: 'organs',
    label: 'Trachea & Bilateral Lungs',
    shortLabel: 'Lungs',
    system: 'Pulmonary Gas Exchange',
    summary:
      'Cartilage-ringed trachea bifurcating into left (2-lobe with cardiac notch) and right (3-lobe) lungs expanding synchronously.',
    vitalsContext:
      'Pulmonary oxygen exchange pairs directly with cardiac output to sustain systemic tissue oxygenation.',
    educationalPoints: [
      'Left lung features a medial cardiac notch accommodating the heart apex.',
      'Alveolar capillary beds bring inhaled oxygen within micrometers of red blood cells.',
      'Thoracic expansion lowers pleural pressure to draw air smoothly inward.',
    ],
    accentHex: '#60A5FA',
    pinPosition: [-0.15, 1.9, 0.14],
    cameraPosition: [-0.45, 1.92, 1.35],
    cameraTarget: [-0.04, 1.88, 0],
  },
  ribcage: {
    id: 'ribcage',
    region: 'chest',
    layer: 'skeletal',
    label: 'Thoracic Ribcage & Sternum',
    shortLabel: 'Ribcage',
    system: 'Thoracic Musculoskeletal Cage',
    summary:
      'Curved bilateral costal arches wrapping from thoracic vertebrae to the central sternum and clavicles.',
    vitalsContext:
      'Flexible costal cartilage enables bucket-handle rib expansion during every respiratory cycle.',
    educationalPoints: [
      'True ribs attach directly to the sternum via hyaline costal cartilage.',
      'Clavicles brace the shoulder girdle to transfer upper-limb loads medially.',
      'Protects heart, great vessels, lungs, and upper abdominal organs.',
    ],
    accentHex: '#E2E8F0',
    pinPosition: [0.2, 1.88, 0.16],
    cameraPosition: [0.55, 1.92, 1.45],
    cameraTarget: [0, 1.86, 0],
  },
  liver_stomach: {
    id: 'liver_stomach',
    region: 'abdomen',
    layer: 'organs',
    label: 'Liver, Stomach & Pancreas',
    shortLabel: 'Liver & GI',
    system: 'Hepatobiliary & Metabolic Core',
    summary:
      'Asymmetric right-dominant bilobed liver paired with the J-shaped left stomach and retroperitoneal pancreatic gland.',
    vitalsContext:
      'Educational anchor for fasting blood sugar, total cholesterol lipids, and longitudinal patient BMI metrics.',
    educationalPoints: [
      'Liver processes absorbed nutrients, synthesizes plasma proteins, and balances cholesterol.',
      'Pancreatic beta and alpha cells tightly regulate post-meal blood glucose.',
      'Portal venous circulation routes digestive blood straight to hepatic lobules.',
    ],
    accentHex: '#F59E0B',
    pinPosition: [-0.08, 1.5, 0.16],
    cameraPosition: [0.26, 1.54, 1.25],
    cameraTarget: [0, 1.48, 0.02],
    vitalHighlight: 'blood_sugar',
  },
  kidneys: {
    id: 'kidneys',
    region: 'abdomen',
    layer: 'organs',
    label: 'Bilateral Kidneys & Ureters',
    shortLabel: 'Kidneys',
    system: 'Renal Filtration & Fluid Balance',
    summary:
      'Paired retroperitoneal bean-shaped kidneys receiving direct abdominal aortic branches with ureters descending toward the pelvis.',
    vitalsContext:
      'Renal sodium handling and renin-angiotensin signaling strongly influence long-term arterial blood pressure.',
    educationalPoints: [
      'Filter roughly 180 liters of plasma filtrate per day across millions of nephrons.',
      'Right kidney sits slightly lower than the left beneath the right hepatic lobe.',
      'Maintain electrolyte, acid-base, and extracellular fluid volume homeostasis.',
    ],
    accentHex: '#10B981',
    pinPosition: [0.12, 1.38, -0.02],
    cameraPosition: [-0.45, 1.42, -1.25],
    cameraTarget: [0, 1.38, -0.02],
    vitalHighlight: 'bp',
  },
  spine: {
    id: 'spine',
    region: 'abdomen',
    layer: 'skeletal',
    label: 'Vertebral Column & Pelvis',
    shortLabel: 'Spine',
    system: 'Axial Structural Column',
    summary:
      'S-curved cervical, thoracic, and lumbar vertebrae separated by shock-absorbing intervertebral discs anchored into the pelvic sacrum.',
    vitalsContext:
      'Axial load distribution and core posture interact with body weight and musculoskeletal BMI ergonomics.',
    educationalPoints: [
      'Physiological S-curve absorbs axial shock during standing and walking.',
      'Intervertebral fibrocartilage discs permit controlled flexion and rotation.',
      'Pelvic girdle transfers upper-body weight evenly into both hip sockets.',
    ],
    accentHex: '#94A3B8',
    pinPosition: [0, 1.56, -0.14],
    cameraPosition: [0.35, 1.58, -1.45],
    cameraTarget: [0, 1.5, -0.05],
    vitalHighlight: 'bmi',
  },
  brachial_vessels: {
    id: 'brachial_vessels',
    region: 'arms',
    layer: 'vascular',
    label: 'Brachial & Radial Vascular Tree',
    shortLabel: 'Arm Vessels',
    system: 'Peripheral Arterial Pressure Site',
    summary:
      'Subclavian-to-brachial arterial pathway descending along the medial humerus before bifurcating into radial and ulnar vessels.',
    vitalsContext:
      'Clinical cuff sphygmomanometry compresses the brachial artery at heart height to estimate systolic/diastolic BP.',
    educationalPoints: [
      'Pulse wave particles travel outward from the aortic arch down the upper limb.',
      'Radial artery at the lateral wrist is the classic site for manual pulse palpation.',
      'Deep venae comitantes return venous blood back toward the subclavian vein.',
    ],
    accentHex: '#FB7185',
    pinPosition: [0.42, 1.76, 0.06],
    cameraPosition: [0.95, 1.82, 1.25],
    cameraTarget: [0.38, 1.75, 0],
    vitalHighlight: 'bp',
  },
  femoral_vessels: {
    id: 'femoral_vessels',
    region: 'legs',
    layer: 'vascular',
    label: 'Iliac & Femoral Circulation',
    shortLabel: 'Leg Vessels',
    system: 'Lower-Limb Perfusion & Return',
    summary:
      'Common iliac arteries descending into femoral and popliteal trunks alongside deep femoral and saphenous venous return vessels.',
    vitalsContext:
      'Peripheral arterial resistance and calf-muscle venous pumping support upright blood pressure stability.',
    educationalPoints: [
      'One-way venous valves prevent retrograde pooling under gravity.',
      'Femoral artery supplies high metabolic demand of quadriceps and calf muscles.',
      'Ankle-brachial pressure comparison helps clinicians assess peripheral perfusion.',
    ],
    accentHex: '#A78BFA',
    pinPosition: [-0.15, 0.88, 0.08],
    cameraPosition: [-0.55, 0.94, 1.45],
    cameraTarget: [-0.12, 0.82, 0],
    vitalHighlight: 'bmi',
  },
};

export const ANATOMY_STRUCTURE_LIST: AnatomyStructureInfo[] = Object.values(ANATOMY_STRUCTURES);

export const ANATOMY_PRESETS: Record<
  AnatomyPresetId,
  {
    label: string;
    layers: AnatomyLayersState;
    xrayMode: boolean;
    explode: number;
  }
> = {
  full: {
    label: 'Full Body',
    layers: { shell: true, skeletal: true, organs: true, vascular: true },
    xrayMode: false,
    explode: 0,
  },
  xray: {
    label: 'X-Ray Scan',
    layers: { shell: true, skeletal: true, organs: true, vascular: true },
    xrayMode: true,
    explode: 0,
  },
  cardio: {
    label: 'Cardio-Vascular',
    layers: { shell: false, skeletal: false, organs: true, vascular: true },
    xrayMode: false,
    explode: 0.08,
  },
  skeletal: {
    label: 'Skeletal',
    layers: { shell: false, skeletal: true, organs: false, vascular: false },
    xrayMode: false,
    explode: 0,
  },
  organs: {
    label: 'Exploded Organs',
    layers: { shell: true, skeletal: true, organs: true, vascular: true },
    xrayMode: true,
    explode: 0.65,
  },
};

export const CAMERA_ANGLE_PRESETS: Record<
  AnatomyCameraAngleId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  front: {
    label: 'Front',
    pos: [0.35, 1.58, 3.15],
    target: [0, 1.38, 0],
  },
  left: {
    label: 'Left',
    pos: [-2.85, 1.56, 0.45],
    target: [0, 1.38, 0],
  },
  right: {
    label: 'Right',
    pos: [2.85, 1.56, 0.45],
    target: [0, 1.38, 0],
  },
  back: {
    label: 'Posterior',
    pos: [-0.35, 1.58, -3.05],
    target: [0, 1.38, 0],
  },
  top: {
    label: 'Superior',
    pos: [0.15, 3.75, 1.25],
    target: [0, 1.55, 0],
  },
};

export const DEFAULT_CAMERA_POSITION: [number, number, number] = [0.65, 1.64, 3.2];
export const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 1.38, 0];

export const ANATOMY_DISCLAIMER =
  'Educational visualization only. This interactive 3D anatomy reference never diagnoses conditions or recommends medical treatment.';
