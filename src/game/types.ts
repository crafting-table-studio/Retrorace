export type GamePhase = 'title' | 'playing' | 'paused';

export type GameMode = 'traffic' | 'free';

export type BiomeId = 'valley' | 'coast' | 'canyon' | 'dusk';

export type TrafficKind = 'sedan' | 'taxi' | 'truck' | 'coupe' | 'bus';

export interface BiomePalette {
  id: BiomeId;
  name: string;
  groundBase: string;
  groundAlt: string;
  groundStripe: string;
  asphalt: string;
  asphaltEdge: string;
  asphaltWear: string;
  shoulder: string;
  curbA: string;
  curbB: string;
  laneLine: string;
  edgeLine: string;
  water: string | null;
  waterFoam: string | null;
  fogTint: string | null;
  headlights: boolean;
  bannerAccent: string;
}

export const BIOMES: Record<BiomeId, BiomePalette> = {
  valley: {
    id: 'valley',
    name: 'PINE VALLEY',
    groundBase: '#45893f',
    groundAlt: '#3b7936',
    groundStripe: '#4f9647',
    asphalt: '#3e434d',
    asphaltEdge: '#323640',
    asphaltWear: '#373c46',
    shoulder: '#928a74',
    curbA: '#d94136',
    curbB: '#f4f0e1',
    laneLine: '#f6d663',
    edgeLine: '#f4f0e1',
    water: null,
    waterFoam: null,
    fogTint: null,
    headlights: false,
    bannerAccent: '#6fd362',
  },
  coast: {
    id: 'coast',
    name: 'COASTAL BAY',
    groundBase: '#dec386',
    groundAlt: '#d2b577',
    groundStripe: '#e8d09a',
    asphalt: '#464d59',
    asphaltEdge: '#39404b',
    asphaltWear: '#3f4551',
    shoulder: '#b99f6b',
    curbA: '#2998b8',
    curbB: '#f7f3e8',
    laneLine: '#f7f3e8',
    edgeLine: '#f5cb54',
    water: '#1d8ba8',
    waterFoam: '#82d7ec',
    fogTint: 'rgba(130, 215, 236, 0.05)',
    headlights: false,
    bannerAccent: '#58d1e8',
  },
  canyon: {
    id: 'canyon',
    name: 'REDROCK PASS',
    groundBase: '#b8683e',
    groundAlt: '#a55832',
    groundStripe: '#c7764a',
    asphalt: '#433b3b',
    asphaltEdge: '#342d2d',
    asphaltWear: '#3a3232',
    shoulder: '#8b573b',
    curbA: '#e08b36',
    curbB: '#f5e8ce',
    laneLine: '#f5c74c',
    edgeLine: '#f5e8ce',
    water: null,
    waterFoam: null,
    fogTint: 'rgba(240, 152, 78, 0.06)',
    headlights: false,
    bannerAccent: '#f5a149',
  },
  dusk: {
    id: 'dusk',
    name: 'DUSK HIGHWAY',
    groundBase: '#1f2839',
    groundAlt: '#192130',
    groundStripe: '#253145',
    asphalt: '#282d38',
    asphaltEdge: '#1e222b',
    asphaltWear: '#222630',
    shoulder: '#454a57',
    curbA: '#e65a42',
    curbB: '#cfd6e3',
    laneLine: '#f8d86b',
    edgeLine: '#9fb4d1',
    water: null,
    waterFoam: null,
    fogTint: 'rgba(19, 24, 42, 0.16)',
    headlights: true,
    bannerAccent: '#f8c957',
  },
};

export const BIOME_ORDER: BiomeId[] = ['valley', 'coast', 'canyon', 'dusk'];

export const ROAD_CONSTANTS = {
  LANE_WIDTH: 74,
  SHOULDER_WIDTH: 22,
  CURB_WIDTH: 10,
  SEGMENT_LENGTH: 48,
  MIN_LANES: 2,
  MAX_LANES: 4,
  BIOME_DISTANCE_M: 900,
  PIXELS_PER_METER: 18,
};

export const SPEED_CONSTANTS = {
  MIN_SPEED: 135,       // World units / sec (~40 km/h) — never stops completely or dies!
  CRUISE_SPEED: 380,    // Comfortable auto-gas baseline (~115 km/h)
  MAX_GAS_SPEED: 560,   // Full throttle (~170 km/h)
  MAX_BOOST_SPEED: 760, // Turbo boost (~230 km/h)
  OFFROAD_MAX: 245,     // Slowdown cap when riding off asphalt
  UNIT_TO_KMH: 0.305,
};

export interface RoadNode {
  index: number;
  y: number;
  centerX: number;
  lanes: number;
  curve: number;
  biome: BiomeId;
  isBridge: boolean;
  hasChevron: 'left' | 'right' | null;
}

export interface RoadProp {
  id: number;
  y: number;
  side: -1 | 1;
  offsetFromEdge: number;
  kind: 'pine' | 'palm' | 'cactus' | 'rock' | 'lamp' | 'bush' | 'sign' | 'milepost';
  scale: number;
  biome: BiomeId;
}

export interface RoadFeature {
  id: number;
  y: number;
  lane: number;
  kind: 'boost' | 'oil';
  length: number;
  used: boolean;
}

export interface VehicleSpec {
  kind: TrafficKind;
  width: number;
  length: number;
  minSpeed: number;
  maxSpeed: number;
  slowdownFactor: number; // How harshly hitting this vehicle slows player (lower = heavier drop)
  colors: string[];
  canChangeLane: boolean;
  isHeavy: boolean;
}

export const VEHICLE_SPECS: Record<TrafficKind, VehicleSpec> = {
  sedan: {
    kind: 'sedan',
    width: 38,
    length: 72,
    minSpeed: 185,
    maxSpeed: 265,
    slowdownFactor: 0.68,
    colors: ['#3d7ed6', '#d85545', '#42a37a', '#dfd6bd', '#8b68c4'],
    canChangeLane: false,
    isHeavy: false,
  },
  taxi: {
    kind: 'taxi',
    width: 38,
    length: 72,
    minSpeed: 205,
    maxSpeed: 295,
    slowdownFactor: 0.66,
    colors: ['#f0bd37'],
    canChangeLane: true,
    isHeavy: false,
  },
  coupe: {
    kind: 'coupe',
    width: 36,
    length: 70,
    minSpeed: 295,
    maxSpeed: 395,
    slowdownFactor: 0.72,
    colors: ['#e96f2d', '#e8ecee', '#2ea8c4'],
    canChangeLane: true,
    isHeavy: false,
  },
  truck: {
    kind: 'truck',
    width: 48,
    length: 122,
    minSpeed: 145,
    maxSpeed: 205,
    slowdownFactor: 0.5,
    colors: ['#c96d3b', '#6d7f63', '#dcd6c8'],
    canChangeLane: false,
    isHeavy: true,
  },
  bus: {
    kind: 'bus',
    width: 50,
    length: 138,
    minSpeed: 160,
    maxSpeed: 215,
    slowdownFactor: 0.48,
    colors: ['#318e99', '#d98a2b'],
    canChangeLane: false,
    isHeavy: true,
  },
};

export interface TrafficCar {
  id: number;
  kind: TrafficKind;
  color: string;
  x: number;
  y: number;
  width: number;
  length: number;
  speed: number;
  targetSpeed: number;
  lane: number;           // Target lane index (0 .. lanes-1)
  laneOffset: number;     // Smooth visual lerp inside road
  prevLaneOffset: number;
  angle: number;
  blinker: -1 | 0 | 1;    // Telegraph turn signal
  blinkerTimer: number;
  laneChangeCooldown: number;
  laneChangeIntent: -1 | 0 | 1;
  passed: boolean;
  nearMissed: boolean;
  hitFlash: number;
  braking: boolean;
}

export interface PlayerCar {
  x: number;
  y: number;
  vx: number;
  speed: number;
  targetSpeed: number;
  angle: number;
  width: number;
  length: number;
  boostEnergy: number; // 0..100
  isBoosting: boolean;
  boostPadTimer: number;
  oilSlipTimer: number;
  hitCooldown: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  braking: boolean;
  offRoad: boolean;
  slowdownNotice: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'smoke' | 'boost' | 'dust';
}

export interface SkidMark {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  width: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  gas: boolean;
  brake: boolean;
  boost: boolean;
  steerAnalog: number; // -1..1 for touch drag steering
}

export interface HudSnapshot {
  mode: GameMode;
  speedKmh: number;
  speedRatio: number;
  boostEnergy: number;
  isBoosting: boolean;
  distanceM: number;
  score: number;
  bestScore: number;
  bestDistanceM: number;
  topSpeedKmh: number;
  overtakes: number;
  nearMisses: number;
  combo: number;
  biome: BiomeId;
  biomeName: string;
  biomeAccent: string;
  biomeBannerTimer: number;
  bumps: number;
  gear: number;
  offRoad: boolean;
  slowdownFlash: boolean;
  lanes: number;
}

export interface SaveData {
  bestScore: number;
  bestDistanceM: number;
  topSpeedKmh: number;
  totalOvertakes: number;
  muted: boolean;
  mode: GameMode;
}

export interface SimEvent {
  type: 'bump' | 'near_miss' | 'boost_pad' | 'biome_change' | 'milestone' | 'oil_slip';
  intensity: number;
  combo?: number;
  biome?: BiomeId;
  distanceM?: number;
}

export interface GameSimulation {
  phase: GamePhase;
  mode: GameMode;
  time: number;
  distanceM: number;
  score: number;
  combo: number;
  comboTimer: number;
  overtakes: number;
  nearMisses: number;
  bumps: number;
  topSpeedKmh: number;
  lastMilestoneM: number;
  currentBiome: BiomeId;
  biomeBannerTimer: number;
  hitstopTimer: number;
  trauma: number;
  speedLineAlpha: number;
  player: PlayerCar;
  roadNodes: RoadNode[];
  props: RoadProp[];
  features: RoadFeature[];
  traffic: TrafficCar[];
  particles: Particle[];
  skidMarks: SkidMark[];
  floatingTexts: FloatingText[];
  particleCursor: number;
  skidCursor: number;
  textCursor: number;
  nextEntityId: number;
  lastTrafficSpawnY: number;
  lastFeatureSpawnY: number;
  rngState: number;
  // Road generator pattern state
  genNextIndex: number;
  genCurrentX: number;
  genTargetCurve: number;
  genCurrentCurve: number;
  genPatternRemaining: number;
  genCurrentLanes: number;
  genTargetLanes: number;
  genLaneShiftHold: number;
  genBridgeRemaining: number;
  pendingEvents: SimEvent[];
}
