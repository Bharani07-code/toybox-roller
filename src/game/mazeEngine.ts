import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BALL_RADIUS,
  CELL_SIZE,
  CHALK_MARKERS,
  GLYPH_DEFS,
  HINT_DURATION_SEC,
  KEY_COLORS,
  MAX_CHALK_MARKERS,
  MAZE_MAPS,
  MAX_MAZE_HINTS,
  SHIFT_WARN_SEC,
  shouldPulseHintButton,
  formatSwitchCallout,
  MAZE_TEXTURE_THEMES,
  resolveMazeThemeAtmosphere,
  TELEPORTER_COLORS,
  type MazeCameraMode,
  type MazeGlyphId,
  type MazeKeyColor,
  type MazeMapDef,
  type MazePhase,
  type MazeTextureTheme,
  type MazeTipId,
  type MazeToggleColor,
} from './mazeConfig';
import {
  buildGuideCablePoints,
  computeButtonBounceOffset,
  createDustMoteTexture,
  createFloorRingTexture,
  createGlassDeckTexture,
  createGuideCableTexture,
  createHologramIconTexture,
  createLightPillar,
  createRuneEngravingTexture,
  type BeaconIconKind,
} from './mazeBeacons';
import {
  computeMazeRank,
  computeWardenDangerIntensity,
  computeWardenHearRadius,
  DECOY_BELL_COOLDOWN_SEC,
  DECOY_BELL_DURATION_SEC,
  downsampleGhostSamples,
  ECHO_DURATION_SEC,
  ECHO_SAMPLE_INTERVAL_SEC,
  isEchoUnlocked,
  pickPortalArchYaw,
  sampleEchoAtTime,
  sampleGhostAtTime,
  type EchoSample,
  type GhostSample,
  type MazeRank,
  type WardenAiState,
} from './mazeNextGen';
import {
  buildMazeLayout,
  cellToWorld,
  computeMazeStars,
  coordKey,
  evaluateGlyphStep,
  findShortestMazePath,
  isMirrorBeamAligned,
  isTurntableSideOpen,
  resolveMazeWallCollisions,
  worldToCell,
  type GridCoord,
  type MazeLayout,
} from './mazeGenerator';
import {
  createMazeThemeTextures,
  createWallAndFloorTexturesForTheme,
  type MazeThemeTextures,
  type MazeWallFloorTextures,
} from './mazeTextures';
import { SoundFX } from './audio';

export interface MazeHudSnapshot {
  phase: MazePhase;
  cameraMode: MazeCameraMode;
  headBob: boolean;
  mapIndex: number;
  mapId: MazeMapDef['id'];
  mapName: string;
  mapShortName: string;
  gridSize: number;
  seed: number;
  elapsedSec: number;
  keysCollected: MazeKeyColor[];
  requiredKeys: MazeKeyColor[];
  checkpointIndex: number;
  totalCheckpoints: number;
  currentLevel: number;
  totalLevels: number;
  hintsRemaining: number;
  hintsUsed: number;
  fireflyActive: boolean;
  chalkCount: number;
  nextChalkLabel: string;
  nextChalkCss: string;
  timedGateCountdown: number | null;
  toggleState: MazeToggleColor;
  dashCooldownPct: number;
  jumpReady: boolean;
  muted: boolean;
  sfxEnabled: boolean;
  sfxVolume: number;
  qualityMode: 'high' | 'low';
  textureTheme: MazeTextureTheme;
  starsEarned: number;
  isNewBest: boolean;
  toastText: string | null;
  toastKey: number;
  shiftCountdownSec: number;
  shiftIntervalSec: number;
  shiftWarning: boolean;
  shiftLocked: boolean;
  glyphProgress: number;
  glyphTotal: number;
  glyphSequence: MazeGlyphId[];
  mirrorSolved: boolean;
  hasMirrorPuzzle: boolean;
  interactPrompt: string | null;
  interactLabel: string | null;
  activeTip: MazeTipId | null;
  activeTipKey: number;
  hintPulse: boolean;
  echoUnlocked: boolean;
  echoMode: 'idle' | 'recording' | 'playing';
  echoPct: number; // 0..1 ring progress
  hasWardens: boolean;
  bellCooldownPct: number; // 0..1 cooldown ring
  bellActive: boolean;
  wardenDanger: number; // 0..1 heartbeat vignette intensity
  wardenAlerted: boolean;
  warpFlash: number; // 0..1 brief portal flash
  showPbGhost: boolean;
  hasPbGhost: boolean;
}

export interface MazeEngineCallbacks {
  onHudUpdate: (snap: MazeHudSnapshot) => void;
  onTipSeen?: (tip: MazeTipId) => void;
  onVictory: (info: {
    mapIndex: number;
    seed: number;
    elapsedSec: number;
    stars: number;
    rank: MazeRank;
    hintsUsed: number;
    isNewBest: boolean;
    ghostSamples: GhostSample[];
  }) => void;
}

interface KeyVisual {
  id: string;
  color: MazeKeyColor;
  col: number;
  row: number;
  level: number;
  x: number;
  z: number;
  y: number;
  collected: boolean;
  group: THREE.Group;
  ring: THREE.Mesh;
  glowLight: THREE.PointLight | null;
}

interface DoorVisual {
  id: string;
  color: MazeKeyColor;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
  unlocked: boolean;
  openProgress: number;
  panel: THREE.Group;
}

interface ButtonBeaconVisual {
  level: number;
  x: number;
  z: number;
  baseY: number;
  accentHex: number;
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  spriteBaseY: number;
  solved: boolean;
  bounceAnim: number;
}

interface GuideCableVisual {
  id: string;
  level: number;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  flashTimer: number;
}

interface ToggleSwitchVisual {
  id: string;
  color: MazeToggleColor;
  col: number;
  row: number;
  level: number;
  x: number;
  z: number;
  y: number;
  cap: THREE.Mesh;
  baseCapY: number;
  bounceAnim: number;
  beacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface ToggleWallVisual {
  id: string;
  color: MazeToggleColor;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
  group: THREE.Group;
  raiseProgress: number;
}

interface TimedGateVisual {
  id: string;
  switchCol: number;
  switchRow: number;
  switchX: number;
  switchZ: number;
  gateCol: number;
  gateRow: number;
  level: number;
  durationSec: number;
  remainingSec: number;
  horizontal: boolean;
  barsGroup: THREE.Group;
  switchCap: THREE.Mesh;
  beamMat: THREE.MeshStandardMaterial;
  bounceAnim: number;
  beacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface SecretWallVisual {
  id: string;
  leverCol: number;
  leverRow: number;
  leverX: number;
  leverZ: number;
  wallCol: number;
  wallRow: number;
  level: number;
  opened: boolean;
  openProgress: number;
  wallGroup: THREE.Group;
  handle: THREE.Group;
  beacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface TeleporterVisual {
  id: string;
  pairId: number;
  col: number;
  row: number;
  level: number;
  destCol: number;
  destRow: number;
  destLevel: number;
  x: number;
  z: number;
  y: number;
  ring: THREE.Mesh;
}

interface CheckpointVisual {
  id: string;
  col: number;
  row: number;
  level: number;
  x: number;
  z: number;
  y: number;
  activated: boolean;
  beaconMat: THREE.MeshStandardMaterial;
  flag: THREE.Mesh;
}

interface SpringVisual {
  id: string;
  col: number;
  row: number;
  level: number;
  targetCol: number;
  targetRow: number;
  targetLevel: number;
  x: number;
  z: number;
  y: number;
  topPlate: THREE.Mesh;
  bounceAnim: number;
}

interface OneWayVisual {
  id: string;
  col: number;
  row: number;
  level: number;
  dirX: number;
  dirZ: number;
  x: number;
  z: number;
  y: number;
  flap: THREE.Group;
}

interface RampVisual {
  id: string;
  col: number;
  row: number;
  x: number;
  z: number;
  lowY: number;
  highY: number;
  ringLow: THREE.Mesh;
  ringHigh: THREE.Mesh;
}

interface HazardVisual {
  id: string;
  kind: 'sweeper' | 'bumper' | 'slider_wall';
  originX: number;
  originZ: number;
  level: number;
  baseY: number;
  axisX: number;
  axisZ: number;
  rangeUnits: number;
  speed: number;
  phase: number;
  curX: number;
  curZ: number;
  curY: number;
  active: boolean;
  group: THREE.Group;
}

interface TurnstileVisual {
  id: string;
  x: number;
  z: number;
  y: number;
  level: number;
  speed: number;
  angle: number;
  rotor: THREE.Group;
}

interface SparkParticle {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SoundRippleVisual {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface ChalkMarkerVisual {
  mesh: THREE.Mesh;
  level: number;
  colorHex: number;
}

interface ShiftingWallVisual {
  id: string;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
  closed: boolean;
  lockedOpen: boolean;
  progress: number;
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
}

interface TurntableVisual {
  id: string;
  centerCol: number;
  centerRow: number;
  centerX: number;
  centerZ: number;
  leverX: number;
  leverZ: number;
  level: number;
  baseOpen: [boolean, boolean, boolean, boolean];
  rotationSteps: number;
  visualAngle: number;
  debounce: number;
  rotor: THREE.Group;
  leverCap: THREE.Mesh;
  bounceAnim: number;
  beacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface MirageWallVisual {
  id: string;
  x: number;
  z: number;
  level: number;
  mesh: THREE.Mesh;
  shimmerMat: THREE.MeshStandardMaterial;
  passed: boolean;
}

interface GlyphTileVisual {
  id: string;
  glyph: MazeGlyphId;
  orderIndex: number;
  x: number;
  z: number;
  level: number;
  lit: boolean;
  ringMat: THREE.MeshBasicMaterial;
  debounce: number;
  beacon: ButtonBeaconVisual | null;
}

interface MirrorPuzzleVisual {
  id: string;
  level: number;
  emitterX: number;
  emitterZ: number;
  mirrorCol: number;
  mirrorRow: number;
  mirrorX: number;
  mirrorZ: number;
  receptorX: number;
  receptorZ: number;
  gateCol: number;
  gateRow: number;
  dirIndex: number;
  targetDirIndex: number;
  solved: boolean;
  debounce: number;
  prismGroup: THREE.Group;
  exitBeam: THREE.Mesh;
  receptorMat: THREE.MeshStandardMaterial;
  gateGroup: THREE.Group;
  beacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface BlockLockVisual {
  id: string;
  level: number;
  cubeX: number;
  cubeZ: number;
  plateX: number;
  plateZ: number;
  locked: boolean;
  cubeMesh: THREE.Mesh;
  plateMat: THREE.MeshStandardMaterial;
  cubeBeacon: ButtonBeaconVisual | null;
  plateBeacon: ButtonBeaconVisual | null;
  cableId: string | null;
}

interface SentinelVisual {
  id: string;
  level: number;
  originX: number;
  originZ: number;
  baseY: number;
  axisX: number;
  axisZ: number;
  rangeUnits: number;
  speed: number;
  phase: number;
  curX: number;
  curZ: number;
  lookAngle: number;
  group: THREE.Group;
  coneMat: THREE.MeshBasicMaterial;
  volConeMat: THREE.MeshBasicMaterial;
  aiState: WardenAiState;
  targetX: number;
  targetZ: number;
  investigateTimer: number;
  trappedTimer: number;
  stepTimer: number;
}

interface GuideFireflyState {
  active: boolean;
  timer: number;
  pathPoints: THREE.Vector3[];
  progress: number;
  sparkAccum: number;
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  light: THREE.PointLight;
}

const MOVE_ACCEL = 36.0;
const MAX_SPEED = 9.8;
const DASH_SPEED = 17.5;
const DASH_DURATION = 0.24;
const DASH_COOLDOWN = 1.6;
const JUMP_IMPULSE = 8.4;
const GRAVITY = 24.5;
const LIFT_DURATION = 0.55;

const WING_BASEBOARDS = [0xd9534f, 0x2a9d8f, 0xe9a027, 0x7c5cc4]; // NW, NE, SW, SE
const WING_TRIMS = [0xf28c88, 0x56c7b8, 0xf6c453, 0xa88be0];
const WING_SYMBOLS: Array<'star' | 'triangle' | 'stripe' | 'number'> = ['star', 'triangle', 'stripe', 'number'];

function createLandmarkTexture(wingIdx: number, colorHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const css = '#' + colorHex.toString(16).padStart(6, '0');

  ctx.fillStyle = '#FFF8EB';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = css;
  ctx.lineWidth = 20;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = css;
  const sym = WING_SYMBOLS[wingIdx % 4];
  if (sym === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 74 : 32;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (sym === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(128, 48);
    ctx.lineTo(202, 192);
    ctx.lineTo(54, 192);
    ctx.closePath();
    ctx.fill();
  } else if (sym === 'stripe') {
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(54, 62 + i * 50, 148, 28);
    }
  } else {
    ctx.font = 'bold 148px "Lilita One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String((wingIdx % 4) + 1), 128, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createChalkTexture(symbol: 'star' | 'cross' | 'dot' | 'arrow', css: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 192, 192);

  // Soft outer chalk glow ring
  ctx.strokeStyle = css;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(96, 96, 78, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20, 18, 34, 0.55)';
  ctx.beginPath();
  ctx.arc(96, 96, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = css;
  ctx.strokeStyle = css;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (symbol === 'dot') {
    ctx.beginPath();
    ctx.arc(96, 96, 36, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === 'cross') {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(60, 60);
    ctx.lineTo(132, 132);
    ctx.moveTo(132, 60);
    ctx.lineTo(60, 132);
    ctx.stroke();
  } else if (symbol === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 50 : 22;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = 96 + Math.cos(a) * r;
      const y = 96 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(96, 46);
    ctx.lineTo(142, 128);
    ctx.lineTo(110, 128);
    ctx.lineTo(110, 146);
    ctx.lineTo(82, 146);
    ctx.lineTo(82, 128);
    ctx.lineTo(50, 128);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGlyphTexture(glyphId: MazeGlyphId, orderNumber?: number): THREE.CanvasTexture {
  const def = GLYPH_DEFS[glyphId];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#121530';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = def.css;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = def.css;
  ctx.font = 'bold 136px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.glyph, 128, orderNumber !== undefined ? 122 : 132);

  if (orderNumber !== undefined) {
    ctx.fillStyle = '#FFF8EB';
    ctx.font = 'bold 34px "Lilita One", sans-serif';
    ctx.fillText(`STEP ${orderNumber + 1}`, 128, 212);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class MazeGameEngine {
  private container: HTMLElement;
  private callbacks: MazeEngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget;
  private resizeObserver: ResizeObserver;
  private isSoftwareGl = false;

  private worldGroup = new THREE.Group();
  private markerGroup = new THREE.Group();
  private sparkGroup = new THREE.Group();
  private levelGroups: THREE.Group[] = [];
  private textures: MazeThemeTextures | null = null;
  private layout: MazeLayout;
  private mapDef: MazeMapDef;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private headlampLight: THREE.PointLight;
  private portalLight: THREE.PointLight | null = null;

  // Player ball
  private ballGroup = new THREE.Group();
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballPos = new THREE.Vector3();
  private ballVel = new THREE.Vector3();
  private ballLevel = 0;
  private ballYaw = 0;
  private freeYawOffset = 0;
  private freePitch = 0;
  private bobPhase = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private hitShake = 0;
  private teleportCooldown = 0;
  private liftCooldown = 0;
  private liftAnim = { active: false, t: 0, fromY: 0, toY: 0, toLevel: 0, x: 0, z: 0 };
  private springAnim = {
    active: false,
    t: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    toLevel: 0,
  };

  // Camera & wayfinding preferences
  private cameraMode: MazeCameraMode = 'fpp';
  private headBobEnabled = true;

  // Checkpoint / respawn state
  private respawnPos = new THREE.Vector3();
  private respawnLevel = 0;
  private checkpointsHit = 0;

  // Maze runtime state
  private phase: MazePhase = 'title';
  private elapsedSec = 0;
  private clockTime = 0;
  private collectedKeys = new Set<MazeKeyColor>();
  private toggleState: MazeToggleColor = 'red';
  private hintsRemaining = MAX_MAZE_HINTS;
  private hintsUsed = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private toastKey = 0;
  private starsEarned = 0;
  private isNewBest = false;
  private victorySent = false;

  // Wayfinding state
  private chalkTextures: THREE.CanvasTexture[] = [];
  private chalkMarkers: ChalkMarkerVisual[] = [];
  private chalkCycleIndex = 0;
  private firefly: GuideFireflyState;
  private proximityHumTimer = 0;
  private hazardRumbleTimer = 0;

  // World registries
  private keys: KeyVisual[] = [];
  private doors: DoorVisual[] = [];
  private toggleSwitches: ToggleSwitchVisual[] = [];
  private toggleWalls: ToggleWallVisual[] = [];
  private timedGates: TimedGateVisual[] = [];
  private secretWalls: SecretWallVisual[] = [];
  private teleporters: TeleporterVisual[] = [];
  private checkpoints: CheckpointVisual[] = [];
  private springs: SpringVisual[] = [];
  private oneWayGates: OneWayVisual[] = [];
  private ramps: RampVisual[] = [];
  private hazards: HazardVisual[] = [];
  private turnstiles: TurnstileVisual[] = [];
  private conveyorMap = new Map<string, { dirX: number; dirZ: number }>();
  private exitDisc: THREE.Mesh | null = null;
  private exitRings: THREE.Mesh[] = [];
  private exitLockPips: THREE.Mesh[] = [];
  private sparks: SparkParticle[] = [];

  // Changing-maze mechanics state
  private shiftingWalls: ShiftingWallVisual[] = [];
  private turntables: TurntableVisual[] = [];
  private mirageWalls: MirageWallVisual[] = [];
  private glyphTiles: GlyphTileVisual[] = [];
  private mirrorPuzzles: MirrorPuzzleVisual[] = [];
  private blockLocks: BlockLockVisual[] = [];
  private sentinels: SentinelVisual[] = [];
  private shiftTimer = 40;
  private shiftWarned = false;
  private shiftState = false;
  private shiftLocked = false;
  private glyphProgress = 0;
  private glyphCompleted = false;

  // Readability beacons, cables, prompts, tips & stuck hint timer
  private beacons: ButtonBeaconVisual[] = [];
  private guideCables: GuideCableVisual[] = [];
  private cableTexture: THREE.CanvasTexture;
  private spillLight: THREE.PointLight;
  private interactPrompt: string | null = null;
  private interactLabel: string | null = null;
  private activeInteractTarget:
    | { kind: 'turntable'; ref: TurntableVisual }
    | { kind: 'secret'; ref: SecretWallVisual }
    | { kind: 'mirror'; ref: MirrorPuzzleVisual }
    | { kind: 'toggle'; ref: ToggleSwitchVisual }
    | { kind: 'timed'; ref: TimedGateVisual }
    | null = null;
  private seenTips = new Set<MazeTipId>();
  private activeTip: MazeTipId | null = null;
  private activeTipTimer = 0;
  private activeTipKey = 0;
  private lastProgressElapsedSec = 0;

  // Next-Gen Edition state: Echo Clone, Decoy Bell, PB Ghost, Warden AI, Atmosphere, Spark Pool
  private echoMode: 'idle' | 'recording' | 'playing' = 'idle';
  private echoTimer = 0;
  private echoSampleAccum = 0;
  private echoSamples: EchoSample[] = [];
  private echoTickIndex = -1;
  private echoGroup: THREE.Group;
  private echoRing: THREE.Mesh;
  private echoCurrentPos = new THREE.Vector3();
  private echoCurrentLevel = -1;

  private decoyActive = false;
  private decoyTimer = 0;
  private decoyCooldown = 0;
  private decoyRingTimer = 0;
  private decoyLevel = 0;
  private decoyPos = new THREE.Vector3();
  private decoyGroup: THREE.Group;

  private pbGhostsByMap: Partial<Record<MazeMapDef['id'], GhostSample[]>> = {};
  private showPbGhost = true;
  private currentRunGhost: GhostSample[] = [];
  private ghostSampleAccum = 0;
  private pbGhostGroup: THREE.Group;

  private dustPoints: THREE.Points | null = null;
  private dustTex: THREE.CanvasTexture;
  private glassDeckTex: THREE.CanvasTexture;
  private runeTextures: THREE.CanvasTexture[] = [];
  private fovKick = 0;
  private warpFlash = 0;
  private wardenDanger = 0;
  private wardenAlerted = false;
  private heartbeatTimer = 0;
  private soundRipples: SoundRippleVisual[] = [];
  private sharedSparkGeo: THREE.OctahedronGeometry;
  private sharedRippleGeo: THREE.RingGeometry;
  private contextLost = false;
  private shiftRumbleIdx = 0;
  private switchesActivatedCount = 0;
  private activatedSwitchIds = new Set<string>();
  private doorFlashTimers = new Map<string, number>();

  private mapDisposables: Array<{ dispose: () => void }> = [];
  private sound = new SoundFX();

  // Input state
  private keyState = new Set<string>();
  private joystickVec = new THREE.Vector2(0, 0);
  private draggingLook = false;
  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;

  // Quality, texture theme & loop pacing
  private qualityMode: 'high' | 'low' = 'high';
  private textureTheme: MazeTextureTheme = 'toybox';
  private themeWallFloorTex: MazeWallFloorTextures | null = null;
  private themeWallMats: THREE.MeshStandardMaterial[] = [];
  private themeBaseMats: THREE.MeshStandardMaterial[] = [];
  private themeTrimMats: THREE.MeshStandardMaterial[] = [];
  private themeFloorMats: THREE.MeshStandardMaterial[] = [];
  private themeSurroundMat: THREE.MeshStandardMaterial | null = null;
  private themeShiftingBands: THREE.MeshBasicMaterial[] = [];
  private hudEmitAccum = 0;
  private toggleDebounce = 0;
  private disposed = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastTickSecond = -1;

  // Reusable zero-GC math temporaries
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpAxis = new THREE.Vector3();
  private readonly camTarget = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly tmpPtA = new THREE.Vector3();
  private readonly tmpPtB = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialMapIndex: number,
    initialSeed: number | undefined,
    opts: {
      muted: boolean;
      sfxEnabled?: boolean;
      sfxVolume?: number;
      seenTips?: MazeTipId[];
      showPbGhost?: boolean;
      pbGhosts?: Partial<Record<MazeMapDef['id'], GhostSample[]>>;
      qualityMode: 'high' | 'low';
      textureTheme?: MazeTextureTheme;
      headBob: boolean;
      cameraMode: MazeCameraMode;
    },
    callbacks: MazeEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.qualityMode = opts.qualityMode;
    this.textureTheme = opts.textureTheme ?? 'toybox';
    this.headBobEnabled = opts.headBob;
    this.cameraMode = opts.cameraMode;
    this.sound.setMuted(opts.muted);
    if (opts.sfxEnabled !== undefined) this.sound.setSfxEnabled(opts.sfxEnabled);
    if (opts.sfxVolume !== undefined) this.sound.setSfxVolume(opts.sfxVolume);
    if (opts.seenTips) opts.seenTips.forEach((t) => this.seenTips.add(t));
    if (opts.showPbGhost !== undefined) this.showPbGhost = opts.showPbGhost;
    if (opts.pbGhosts) this.pbGhostsByMap = { ...opts.pbGhosts };

    this.dustTex = createDustMoteTexture();
    this.glassDeckTex = createGlassDeckTexture();
    this.sharedSparkGeo = new THREE.OctahedronGeometry(0.048, 0);
    this.sharedRippleGeo = new THREE.RingGeometry(0.28, 0.42, 24);
    this.sharedRippleGeo.rotateX(-Math.PI / 2);

    // Translucent golden Echo Clone mesh
    this.echoGroup = new THREE.Group();
    const echoSphere = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 0.94, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffd129, transparent: true, opacity: 0.56, depthWrite: false }),
    );
    this.echoRing = new THREE.Mesh(
      new THREE.TorusGeometry(BALL_RADIUS * 1.18, 0.055, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff5b8, transparent: true, opacity: 0.85 }),
    );
    this.echoRing.rotation.x = Math.PI / 2;
    this.echoGroup.add(echoSphere, this.echoRing);
    this.echoGroup.visible = false;

    // Translucent cyan PB Speedrun Ghost mesh
    this.pbGhostGroup = new THREE.Group();
    const ghostSphere = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 0.88, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    const ghostRing = new THREE.Mesh(
      new THREE.TorusGeometry(BALL_RADIUS * 1.05, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 }),
    );
    ghostRing.rotation.x = Math.PI / 2;
    this.pbGhostGroup.add(ghostSphere, ghostRing);
    this.pbGhostGroup.visible = false;

    // Glowing cyan-gold Decoy Bell mesh
    this.decoyGroup = new THREE.Group();
    const bellBody = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.48, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.7 }),
    );
    bellBody.position.y = 0.28;
    const bellHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.04, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd129, transparent: true, opacity: 0.82 }),
    );
    bellHalo.rotation.x = Math.PI / 2;
    bellHalo.position.y = 0.08;
    this.decoyGroup.add(bellBody, bellHalo);
    this.decoyGroup.visible = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.12, 160);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;

    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    this.isSoftwareGl = /swiftshader|llvmpipe|software|warp|subzero/i.test(rendererStr);

    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    const useShadows = !this.isSoftwareGl && this.qualityMode === 'high';
    this.renderer.shadowMap.enabled = useShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // RoomEnvironment IBL
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;

    // Base lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xdff0ff, 0xdcb486, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.15);
    this.sunLight.position.set(14, 34, 14);
    this.sunLight.castShadow = useShadows;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Soft warm headlamp / lantern glow ahead of player in dimmer corridors
    this.headlampLight = new THREE.PointLight(0xffe1a8, 0, 14, 1.5);
    this.scene.add(this.headlampLight);

    // Shared roving proximity glow-spill light for nearby unpressed buttons (keeps PointLight count low!)
    this.spillLight = new THREE.PointLight(0xffd129, 0, 11.5, 1.4);
    this.scene.add(this.spillLight);

    // Shared animated dotted texture for floor guide cables
    this.cableTexture = createGuideCableTexture();

    // Prebuild chalk sticker textures
    this.chalkTextures = CHALK_MARKERS.map((m) => createChalkTexture(m.symbol, m.css));

    // Prebuild Guide Firefly 3D entity (crisp compact scale so it reads clearly ahead in FPP)
    const ffGroup = new THREE.Group();
    ffGroup.visible = false;
    const ffCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3a1 }),
    );
    const ffHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd129, transparent: true, opacity: 0.38 }),
    );
    const wingGeo = new THREE.PlaneGeometry(0.18, 0.09);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.09, 0.04, 0);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.09, 0.04, 0);
    const ffLight = new THREE.PointLight(0xffd129, 4.8, 8.0, 1.6);
    ffGroup.add(ffCore, ffHalo, wingL, wingR, ffLight);
    this.scene.add(ffGroup);
    this.firefly = {
      active: false,
      timer: 0,
      pathPoints: [],
      progress: 0,
      sparkAccum: 0,
      group: ffGroup,
      wingL,
      wingR,
      light: ffLight,
    };

    // Player ball rig
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 28, 22);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.receiveShadow = true;
    this.ballGroup.add(this.ballMesh);

    const shCanvas = document.createElement('canvas');
    shCanvas.width = 64;
    shCanvas.height = 64;
    const sctx = shCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    sg.addColorStop(0, 'rgba(18,12,24,0.48)');
    sg.addColorStop(1, 'rgba(18,12,24,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    const shTex = new THREE.CanvasTexture(shCanvas);
    shTex.colorSpace = THREE.SRGBColorSpace;
    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(BALL_RADIUS * 2.4, BALL_RADIUS * 2.4),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.025;
    this.scene.add(this.ballShadow);
    this.scene.add(this.ballGroup);

    this.scene.add(this.worldGroup);
    this.scene.add(this.markerGroup);
    this.scene.add(this.sparkGroup);
    this.scene.add(this.echoGroup);
    this.scene.add(this.pbGhostGroup);
    this.scene.add(this.decoyGroup);
    this.initSparkPool();

    this.mapDef = MAZE_MAPS[Math.max(0, Math.min(MAZE_MAPS.length - 1, initialMapIndex))];
    this.layout = buildMazeLayout(this.mapDef.index, initialSeed);
    this.rebuildWorld();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.bindEvents();
    this.syncBodyState();
    this.emitHud();
    this.renderer.render(this.scene, this.camera);

    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  public loadMap(mapIndex: number, seedOverride?: number, startImmediately = false): void {
    const safeIdx = Math.max(0, Math.min(MAZE_MAPS.length - 1, mapIndex));
    this.mapDef = MAZE_MAPS[safeIdx];
    this.layout = buildMazeLayout(safeIdx, seedOverride);
    this.rebuildWorld();
    if (startImmediately) {
      this.startRun();
    } else {
      this.phase = 'title';
      this.syncBodyState();
      this.emitHud();
    }
  }

  public startRun(): void {
    this.sound.playClick();
    this.resetRunState();
    this.phase = 'playing';
    this.snapCameraImmediate();
    this.syncHeadlamp();
    this.syncBodyState();
    this.emitHud();
    this.renderer.render(this.scene, this.camera);
    this.showToast(`Find ${this.mapDef.requiredKeys.length} key${this.mapDef.requiredKeys.length > 1 ? 's' : ''} → Exit!`);
  }

  public restartRun(): void {
    this.sound.playClick();
    this.resetRunState();
    this.rebuildInteractiveStates();
    this.phase = 'playing';
    this.syncBodyState();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.sound.playClick();
    this.phase = 'title';
    this.stopFirefly();
    this.syncBodyState();
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    this.keyState.clear();
    this.joystickVec.set(0, 0);
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.setPaused(true);
    else if (this.phase === 'paused') this.setPaused(false);
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'fpp' ? 'tpp' : 'fpp';
    this.freePitch = this.cameraMode === 'fpp' ? 0 : 0.08;
    this.sound.playClick();
    this.showToast(this.cameraMode === 'fpp' ? 'First-Person (FPP)' : 'Close Follow (TPP)');
    this.snapCameraImmediate();
    this.emitHud();
  }

  public setCameraMode(mode: MazeCameraMode): void {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.freePitch = mode === 'fpp' ? 0 : 0.08;
    this.snapCameraImmediate();
    this.emitHud();
  }

  public setHeadBob(enabled: boolean): void {
    this.headBobEnabled = enabled;
    this.emitHud();
  }

  public getCameraMode(): MazeCameraMode {
    return this.cameraMode;
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
    this.emitHud();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sound.setSfxEnabled(enabled);
    if (enabled) this.sound.playClick();
    this.emitHud();
  }

  public setSfxVolume(vol: number): void {
    this.sound.setSfxVolume(vol);
    this.emitHud();
  }

  public triggerInteract(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    const t = this.activeInteractTarget;
    if (!t) return;
    if (t.kind === 'turntable') {
      this.activateTurntable(t.ref);
    } else if (t.kind === 'secret') {
      this.activateSecretLever(t.ref);
    } else if (t.kind === 'mirror') {
      this.rotateMirror(t.ref);
    } else if (t.kind === 'toggle') {
      this.activateToggleSwitch(t.ref);
    } else if (t.kind === 'timed') {
      this.activateTimedGate(t.ref);
    }
  }

  public setQualityMode(mode: 'high' | 'low'): void {
    this.qualityMode = mode;
    const useShadows = !this.isSoftwareGl && mode === 'high';
    this.renderer.shadowMap.enabled = useShadows;
    this.sunLight.castShadow = useShadows;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, mode === 'high' ? 2 : 1.25));
    this.emitHud();
  }

  /** Hot-swaps maze wall, floor, trim, lighting, and fog textures without resetting run progress. */
  public setTextureTheme(theme: MazeTextureTheme): void {
    if (this.textureTheme === theme && this.themeWallMats.length > 0) return;
    this.textureTheme = theme;
    const atm = resolveMazeThemeAtmosphere(theme, this.mapDef);

    // Swap atmosphere & lighting immediately
    this.scene.background = new THREE.Color(atm.bgHex);
    this.scene.fog = new THREE.FogExp2(atm.fogHex, atm.fogDensity);
    this.hemiLight.color.setHex(atm.hemiSky);
    this.hemiLight.groundColor.setHex(atm.hemiGround);
    this.hemiLight.intensity = atm.hemiIntensity;
    this.sunLight.color.setHex(atm.sunColor);
    this.sunLight.intensity = atm.sunIntensity;

    if (this.themeWallMats.length > 0) {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      const nextWf = createWallAndFloorTexturesForTheme(theme, this.mapDef.id, this.layout.size, maxAniso);
      const prevWf = this.themeWallFloorTex;
      this.themeWallFloorTex = nextWf;

      this.themeWallMats.forEach((mat, idx) => {
        mat.map = nextWf.wallMaps[idx % nextWf.wallMaps.length];
        const emMap = nextWf.wallEmissiveMaps?.[idx % nextWf.wallEmissiveMaps.length] ?? null;
        mat.emissiveMap = emMap;
        mat.emissive.setHex(atm.wallEmissiveHex);
        mat.emissiveIntensity = emMap ? atm.wallEmissiveIntensity : 0;
        mat.roughness = atm.wallRoughness;
        mat.metalness = atm.wallMetalness;
        mat.needsUpdate = true;
      });

      this.themeFloorMats.forEach((mat, lvlIdx) => {
        mat.map = lvlIdx === 1 && nextWf.floorUpperMap ? nextWf.floorUpperMap : nextWf.floorMap;
        mat.roughness = atm.floorRoughness;
        mat.metalness = atm.floorMetalness;
        mat.emissive.setHex(atm.floorEmissiveHex);
        mat.emissiveIntensity = atm.floorEmissiveIntensity;
        mat.needsUpdate = true;
      });

      this.themeBaseMats.forEach((mat, idx) => {
        const hex = atm.baseboardHexes[idx % atm.baseboardHexes.length];
        mat.color.setHex(hex);
        mat.emissive.setHex(atm.trimEmissiveIntensity > 0 ? hex : 0x000000);
        mat.emissiveIntensity = atm.trimEmissiveIntensity * 0.6;
        mat.metalness = atm.trimMetalness;
        mat.needsUpdate = true;
      });

      this.themeTrimMats.forEach((mat, idx) => {
        const hex = atm.trimHexes[idx % atm.trimHexes.length];
        mat.color.setHex(hex);
        mat.emissive.setHex(atm.trimEmissiveIntensity > 0 ? hex : 0x000000);
        mat.emissiveIntensity = atm.trimEmissiveIntensity;
        mat.metalness = atm.trimMetalness;
        mat.needsUpdate = true;
      });

      if (this.themeSurroundMat) {
        this.themeSurroundMat.color.setHex(atm.surroundHex);
        this.themeSurroundMat.needsUpdate = true;
      }

      this.shiftingWalls.forEach((sw) => {
        sw.mat.color.setHex(atm.shiftingColor);
        sw.mat.emissive.setHex(atm.shiftingEmissive);
        sw.mat.needsUpdate = true;
      });
      this.themeShiftingBands.forEach((bm) => {
        bm.color.setHex(atm.shiftingBand);
      });

      prevWf?.dispose();
    }

    this.syncHeadlamp();
    // Render one immediate frame so the player sees the new theme right behind the Pause menu
    this.renderer.render(this.scene, this.camera);
    const meta = MAZE_TEXTURE_THEMES.find((t) => t.id === theme);
    this.showToast(`Theme: ${meta?.label ?? theme}`);
    this.emitHud();
  }

  public setVirtualJoystick(x: number, y: number): void {
    this.joystickVec.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }

  public triggerJump(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = 0.16;
  }

  public triggerDash(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (this.dashCooldown > 0 || this.liftAnim.active || this.springAnim.active) return;

    this.dashTimer = DASH_DURATION;
    this.dashCooldown = DASH_COOLDOWN;

    const input = this.getMoveInputVector();
    let dx = input.x;
    let dz = input.y;
    if (Math.hypot(dx, dz) < 0.08) {
      const yaw = this.ballYaw + this.freeYawOffset;
      dx = -Math.sin(yaw);
      dz = -Math.cos(yaw);
    }
    const len = Math.hypot(dx, dz) || 1;
    this.ballVel.x = (dx / len) * DASH_SPEED;
    this.ballVel.z = (dz / len) * DASH_SPEED;
    this.fovKick = Math.max(this.fovKick, 10.5);
    this.sound.playDashRelease();
    this.emitSoundRipple(this.ballPos.x, this.ballPos.z, this.ballLevel, 'dash', 0xffd129);
    this.spawnSparks(this.ballPos.x, this.ballPos.y, this.ballPos.z, 0xffe066, 10);
  }

  /** Toggles PB Speedrun Ghost playback visibility. */
  public setShowPbGhost(enabled: boolean): void {
    this.showPbGhost = enabled;
    if (!enabled) this.pbGhostGroup.visible = false;
    this.emitHud();
  }

  /** Updates cached PB ghost path data after a new best run. */
  public setPbGhostForMap(mapId: MazeMapDef['id'], samples: GhostSample[]): void {
    this.pbGhostsByMap[mapId] = samples;
    this.emitHud();
  }

  /** Starts/stops recording a 6-second Ghost Echo Clone or launches replay immediately. */
  public toggleEchoRecord(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (!isEchoUnlocked(this.mapDef.index)) {
      this.showToast('Echo unlocks on Medium+');
      return;
    }
    this.maybeShowTip('echo_recorder');
    if (this.echoMode === 'recording') {
      this.launchEchoPlayback();
      return;
    }
    this.echoMode = 'recording';
    this.echoTimer = 0;
    this.echoSampleAccum = 0;
    this.echoTickIndex = -1;
    this.echoSamples = [{
      t: 0,
      x: this.ballPos.x,
      y: this.ballPos.y,
      z: this.ballPos.z,
      level: this.ballLevel,
      yaw: this.ballYaw,
    }];
    this.echoGroup.visible = false;
    this.echoCurrentLevel = -1;
    this.sound.playEchoRecordTick(0);
    this.showToast('Recording Echo… (6s)');
    this.emitHud();
  }

  private launchEchoPlayback(): void {
    if (this.echoSamples.length < 2) {
      this.echoMode = 'idle';
      this.echoGroup.visible = false;
      this.echoCurrentLevel = -1;
      this.emitHud();
      return;
    }
    this.echoMode = 'playing';
    this.echoTimer = 0;
    this.sound.playEchoReplayStart();
    this.showToast('Echo Clone active!');
    this.emitHud();
  }

  /** Drops a glowing ringing Decoy Bell to lure patrolling Labyrinth Wardens away. */
  public dropDecoyBell(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (this.sentinels.length === 0) {
      this.showToast('No Wardens on this map');
      return;
    }
    if (this.decoyCooldown > 0) {
      this.showToast(`Bell recharging ${this.decoyCooldown.toFixed(1)}s`);
      return;
    }
    this.maybeShowTip('decoy_bell');
    this.decoyActive = true;
    this.decoyTimer = DECOY_BELL_DURATION_SEC;
    this.decoyCooldown = DECOY_BELL_COOLDOWN_SEC;
    this.decoyRingTimer = 0;
    this.decoyLevel = this.ballLevel;
    const baseY = this.layout.levels[this.ballLevel].elevationY;
    this.decoyPos.set(this.ballPos.x, baseY, this.ballPos.z);
    this.decoyGroup.position.copy(this.decoyPos);
    this.decoyGroup.visible = true;
    this.sound.playDecoyBell(this.decoyPos.x, baseY + 0.4, this.decoyPos.z);
    this.emitSoundRipple(this.decoyPos.x, this.decoyPos.z, this.decoyLevel, 'bell', 0x38bdf8);
    this.showToast('Decoy Bell ringing!');
    this.emitHud();
  }

  private emitSoundRipple(x: number, z: number, level: number, kind: 'dash' | 'smash' | 'bell', colorHex: number): void {
    const radius = computeWardenHearRadius(kind);
    if (radius <= 0) return;
    const baseY = this.layout.levels[level].elevationY;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedRippleGeo, mat);
    mesh.position.set(x, baseY + 0.08, z);
    this.sparkGroup.add(mesh);
    this.soundRipples.push({
      mesh,
      mat,
      life: 0,
      maxLife: kind === 'bell' ? 0.95 : 0.6,
      maxRadius: kind === 'bell' ? 7.5 : 5.2,
    });
    for (const sn of this.sentinels) {
      if (sn.level !== level || sn.aiState === 'trapped') continue;
      if (Math.hypot(sn.curX - x, sn.curZ - z) <= radius) {
        sn.aiState = 'investigate';
        sn.targetX = x;
        sn.targetZ = z;
        sn.investigateTimer = kind === 'bell' ? 5.5 : 3.8;
      }
    }
  }

  /** Drops a glowing chalk/sticker marker on the maze floor so players track visited halls or dead ends. */
  public dropChalkMarker(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;

    const def = CHALK_MARKERS[this.chalkCycleIndex % CHALK_MARKERS.length];
    const tex = this.chalkTextures[this.chalkCycleIndex % this.chalkTextures.length];
    this.chalkCycleIndex = (this.chalkCycleIndex + 1) % CHALK_MARKERS.length;

    const baseY = this.layout.levels[this.ballLevel].elevationY;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const geo = new THREE.PlaneGeometry(1.18, 1.18);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -(this.ballYaw + this.freeYawOffset);
    mesh.position.set(this.ballPos.x, baseY + 0.04, this.ballPos.z);
    this.markerGroup.add(mesh);

    this.chalkMarkers.push({ mesh, level: this.ballLevel, colorHex: def.hex });
    if (this.chalkMarkers.length > MAX_CHALK_MARKERS) {
      const old = this.chalkMarkers.shift();
      if (old) {
        this.markerGroup.remove(old.mesh);
        old.mesh.geometry.dispose();
        (old.mesh.material as THREE.Material).dispose();
      }
    }

    this.sound.playChalkDrop();
    this.spawnSparks(this.ballPos.x, baseY + 0.12, this.ballPos.z, def.hex, 7);
    this.maybeShowTip('chalk_marker');
    this.showToast(`${def.label} marker placed`);
    this.emitHud();
  }

  /** Releases a glowing golden Guide Firefly right in front of the player along the next 2–3 BFS turns. */
  public triggerFireflyHint(): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (this.hintsRemaining <= 0) {
      this.sound.playSoftBounce();
      this.showToast('No fireflies left');
      return;
    }

    const target = this.pickHintTarget();
    const curCell = worldToCell(this.ballPos.x, this.ballPos.z, this.layout.size, CELL_SIZE);
    const start: GridCoord = { col: curCell.col, row: curCell.row, level: this.ballLevel };
    const fullPath = findShortestMazePath(this.layout, start, target);
    if (fullPath.length < 2) {
      this.showToast('Flip a switch to unlock this path!');
      return;
    }

    // Guide only around the next 2–3 turns (up to 9 corridor cells on current floor)
    let turns = 0;
    let prevDirX = 0;
    let prevDirZ = 0;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < Math.min(fullPath.length, 10); i++) {
      const step = fullPath[i];
      if (step.level !== this.ballLevel) break;
      const w = cellToWorld(step.col, step.row, this.layout.size, CELL_SIZE);
      pts.push(new THREE.Vector3(w.x, this.layout.levels[step.level].elevationY + 0.86, w.z));
      if (i > 0) {
        const dx = step.col - fullPath[i - 1].col;
        const dz = step.row - fullPath[i - 1].row;
        if (i > 1 && (dx !== prevDirX || dz !== prevDirZ)) {
          turns += 1;
          if (turns >= 3) break;
        }
        prevDirX = dx;
        prevDirZ = dz;
      }
    }
    if (pts.length < 2) {
      this.showToast('Look for the brass lift!');
      return;
    }

    this.hintsRemaining -= 1;
    this.hintsUsed += 1;
    this.firefly.active = true;
    this.firefly.timer = HINT_DURATION_SEC;
    this.firefly.pathPoints = pts;
    // Start visibly ahead down the corridor instead of inside the camera lens
    this.firefly.progress = Math.min(0.85, pts.length - 1);
    this.firefly.sparkAccum = 0;
    const startIdx = Math.min(pts.length - 2, Math.floor(this.firefly.progress));
    const startFrac = this.firefly.progress - startIdx;
    this.firefly.group.position.lerpVectors(pts[startIdx], pts[startIdx + 1], startFrac);
    this.firefly.group.visible = true;

    this.sound.playFireflyRelease();
    this.spawnSparks(this.firefly.group.position.x, this.firefly.group.position.y, this.firefly.group.position.z, 0xffd129, 8);
    this.showToast(`Follow the Firefly! (${this.hintsRemaining} left)`);
    this.emitHud();
  }

  public resetToCheckpoint(): void {
    if (this.phase === 'paused') this.setPaused(false);
    this.ballPos.copy(this.respawnPos);
    this.ballLevel = this.respawnLevel;
    this.ballVel.set(0, 0, 0);
    this.liftAnim.active = false;
    this.springAnim.active = false;
    this.invulnTimer = 0.8;
    this.sound.playSlideWhoosh();
    this.showToast('Back to checkpoint');
    this.emitHud();
  }

  public getMapIndex(): number {
    return this.mapDef.index;
  }

  public getSeed(): number {
    return this.layout.seed;
  }

  private stopFirefly(): void {
    this.firefly.active = false;
    this.firefly.timer = 0;
    this.firefly.pathPoints = [];
    this.firefly.group.visible = false;
  }

  private clearChalkMarkers(): void {
    for (const m of this.chalkMarkers) {
      this.markerGroup.remove(m.mesh);
      m.mesh.geometry.dispose();
      (m.mesh.material as THREE.Material).dispose();
    }
    this.chalkMarkers = [];
    this.chalkCycleIndex = 0;
  }

  private pickHintTarget(): GridCoord {
    let best: GridCoord | null = null;
    let bestLen = Infinity;
    const curCell = worldToCell(this.ballPos.x, this.ballPos.z, this.layout.size, CELL_SIZE);
    const start: GridCoord = { col: curCell.col, row: curCell.row, level: this.ballLevel };
    for (const k of this.keys) {
      if (k.collected) continue;
      const p = findShortestMazePath(this.layout, start, { col: k.col, row: k.row, level: k.level });
      if (p.length > 0 && p.length < bestLen) {
        bestLen = p.length;
        best = { col: k.col, row: k.row, level: k.level };
      }
    }
    return best ?? { ...this.layout.exit };
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 1.65;
    this.toastKey += 1;
    this.emitHud();
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.phase === 'victory' ? 'gameover' : this.phase;
    document.body.dataset.camera = this.cameraMode;
  }

  private clearWorld(): void {
    this.stopFirefly();
    this.clearChalkMarkers();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    for (const d of this.mapDisposables) d.dispose();
    this.mapDisposables = [];
    for (const rt of this.runeTextures) rt.dispose();
    this.runeTextures = [];
    if (this.dustPoints) {
      this.dustPoints.geometry.dispose();
      (this.dustPoints.material as THREE.Material).dispose();
      this.dustPoints = null;
    }
    for (const sr of this.soundRipples) {
      this.sparkGroup.remove(sr.mesh);
      sr.mat.dispose();
    }
    this.soundRipples = [];
    this.themeWallFloorTex?.dispose();
    this.themeWallFloorTex = null;
    this.textures?.disposeProps();
    this.textures = null;
    this.themeWallMats = [];
    this.themeBaseMats = [];
    this.themeTrimMats = [];
    this.themeFloorMats = [];
    this.themeSurroundMat = null;
    this.themeShiftingBands = [];
    this.portalLight = null;

    this.levelGroups = [];
    this.keys = [];
    this.doors = [];
    this.toggleSwitches = [];
    this.toggleWalls = [];
    this.timedGates = [];
    this.secretWalls = [];
    this.teleporters = [];
    this.checkpoints = [];
    this.springs = [];
    this.oneWayGates = [];
    this.ramps = [];
    this.hazards = [];
    this.turnstiles = [];
    this.conveyorMap.clear();
    this.exitDisc = null;
    this.exitRings = [];
    this.exitLockPips = [];
    this.shiftingWalls = [];
    this.turntables = [];
    this.mirageWalls = [];
    this.glyphTiles = [];
    this.mirrorPuzzles = [];
    this.blockLocks = [];
    this.sentinels = [];
    this.beacons = [];
    this.guideCables = [];
    this.doorFlashTimers.clear();
    this.activatedSwitchIds.clear();
    this.switchesActivatedCount = 0;
    this.interactPrompt = null;
    this.interactLabel = null;
    this.activeInteractTarget = null;
  }

  private addButtonBeacon(
    level: number,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    iconKind: BeaconIconKind,
    label?: string,
    pillarHeight = 2.6,
  ): ButtonBeaconVisual {
    const css = '#' + colorHex.toString(16).padStart(6, '0');
    const pillarObj = createLightPillar(pillarHeight, 0.72, colorHex, this.mapDisposables);
    pillarObj.mesh.position.set(x, y + pillarHeight * 0.5 + 0.04, z);
    this.levelGroups[level].add(pillarObj.mesh);

    const ringTex = createFloorRingTexture(css);
    const ringGeo = new THREE.PlaneGeometry(2.35, 2.35);
    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.032, z);
    this.levelGroups[level].add(ring);

    const spriteTex = createHologramIconTexture(iconKind, css, label);
    const spriteMat = new THREE.SpriteMaterial({
      map: spriteTex,
      transparent: true,
      opacity: 0.95,
      depthTest: true,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const spriteBaseY = y + 2.02;
    sprite.position.set(x, spriteBaseY, z);
    sprite.scale.set(0.92, 0.92, 1);
    this.levelGroups[level].add(sprite);

    this.mapDisposables.push(ringTex, ringGeo, ringMat, spriteTex, spriteMat);
    const beacon: ButtonBeaconVisual = {
      level,
      x,
      z,
      baseY: y,
      accentHex: colorHex,
      pillar: pillarObj.mesh,
      pillarMat: pillarObj.mat,
      ring,
      ringMat,
      sprite,
      spriteMat,
      spriteBaseY,
      solved: false,
      bounceAnim: 0,
    };
    this.beacons.push(beacon);
    return beacon;
  }

  private setBeaconSolved(beacon: ButtonBeaconVisual | null, solved: boolean): void {
    if (!beacon) return;
    beacon.solved = solved;
    const hex = solved ? 0x34d399 : beacon.accentHex;
    beacon.ringMat.color.setHex(solved ? 0x34d399 : 0xffffff);
    beacon.ringMat.opacity = solved ? 0.55 : 0.9;
    beacon.pillarMat.color.setHex(hex);
    beacon.pillarMat.opacity = solved ? 0.0 : 0.22;
    beacon.pillar.visible = !solved;
    beacon.spriteMat.opacity = solved ? 0.36 : 0.96;
  }

  private addGuideCable(
    id: string,
    from: GridCoord,
    to: GridCoord,
    lockedHex = 0xf59e0b,
  ): string {
    const pts = buildGuideCablePoints(this.layout, from, to);
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: this.cableTexture,
      color: lockedHex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const baseY = this.layout.levels[from.level].elevationY + 0.03;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.1) continue;
      const geo = new THREE.PlaneGeometry(len, 0.22);
      const seg = new THREE.Mesh(geo, mat);
      seg.rotation.x = -Math.PI / 2;
      seg.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
      seg.position.set((a.x + b.x) * 0.5, baseY, (a.z + b.z) * 0.5);
      group.add(seg);
      this.mapDisposables.push(geo);
    }
    this.mapDisposables.push(mat);
    this.levelGroups[from.level].add(group);
    this.guideCables.push({ id, level: from.level, mat, active: false, flashTimer: 0 });
    return id;
  }

  private setCableActive(cableId: string | null, active: boolean, flash = false): void {
    if (!cableId) return;
    const c = this.guideCables.find((g) => g.id === cableId);
    if (!c) return;
    c.active = active;
    if (flash) c.flashTimer = 1.05;
  }

  private playDirectionalToWorld(x: number, z: number, kind: 'unlock' | 'shift' | 'switch'): void {
    const yaw = this.ballYaw + this.freeYawOffset;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const dx = x - this.ballPos.x;
    const dz = z - this.ballPos.z;
    const d = Math.max(0.5, Math.hypot(dx, dz));
    const pan = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d));
    this.sound.playDirectionalChime(pan, kind);
  }

  private maybeShowTip(tipId: MazeTipId): void {
    if (this.seenTips.has(tipId)) return;
    this.seenTips.add(tipId);
    this.activeTip = tipId;
    this.activeTipTimer = 2.6;
    this.activeTipKey += 1;
    this.callbacks.onTipSeen?.(tipId);
    this.emitHud();
  }

  private getTotalSwitchCount(): number {
    return (
      this.toggleSwitches.length +
      this.timedGates.length +
      this.secretWalls.length +
      this.turntables.length +
      this.mirrorPuzzles.length +
      this.blockLocks.length
    );
  }

  private registerSwitchActivated(id: string, label: string, targetX?: number, targetZ?: number): void {
    if (!this.activatedSwitchIds.has(id)) {
      this.activatedSwitchIds.add(id);
      this.switchesActivatedCount = this.activatedSwitchIds.size;
    }
    this.lastProgressElapsedSec = this.elapsedSec;
    const total = Math.max(1, this.getTotalSwitchCount());
    this.showToast(formatSwitchCallout(label, this.switchesActivatedCount, total));
    this.emitSoundRipple(this.ballPos.x, this.ballPos.z, this.ballLevel, 'smash', 0xf59e0b);
    if (targetX !== undefined && targetZ !== undefined) {
      this.playDirectionalToWorld(targetX, targetZ, 'switch');
    }
  }

  private wingIndexForCell(col: number, row: number): number {
    const mid = this.layout.size * 0.5;
    const east = col >= mid ? 1 : 0;
    const south = row >= mid ? 2 : 0;
    return east + south; // 0=NW, 1=NE, 2=SW, 3=SE
  }

  private rebuildWorld(): void {
    this.clearWorld();

    const map = this.mapDef;
    const size = this.layout.size;
    const halfSpan = size * CELL_SIZE;

    // Theme atmosphere tuned for tall FPP corridor contrast
    const atm = resolveMazeThemeAtmosphere(this.textureTheme, map);
    this.scene.background = new THREE.Color(atm.bgHex);
    this.scene.fog = new THREE.FogExp2(atm.fogHex, atm.fogDensity);
    this.hemiLight.color.setHex(atm.hemiSky);
    this.hemiLight.groundColor.setHex(atm.hemiGround);
    this.hemiLight.intensity = atm.hemiIntensity;
    this.sunLight.color.setHex(atm.sunColor);
    this.sunLight.intensity = atm.sunIntensity;
    const shadowBound = halfSpan * 0.6;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    // Procedural theme textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createMazeThemeTextures(map.id, size, maxAniso, this.textureTheme);
    this.themeWallFloorTex = {
      wallMaps: this.textures.wallMaps,
      wallEmissiveMaps: this.textures.wallEmissiveMaps,
      floorMap: this.textures.floorMap,
      floorUpperMap: this.textures.floorUpperMap,
      dispose: this.textures.dispose,
    };
    // Ensure clearWorld disposes wall/floor bundle separately from prop bundle
    const initialWf = this.themeWallFloorTex;
    this.themeWallFloorTex = {
      wallMaps: initialWf.wallMaps,
      wallEmissiveMaps: initialWf.wallEmissiveMaps,
      floorMap: initialWf.floorMap,
      floorUpperMap: initialWf.floorUpperMap,
      dispose: () => {
        for (const t of initialWf.wallMaps) t.dispose();
        if (initialWf.wallEmissiveMaps) {
          for (const t of initialWf.wallEmissiveMaps) t.dispose();
        }
        initialWf.floorMap.dispose();
        initialWf.floorUpperMap?.dispose();
      },
    };
    const ballMat = this.ballMesh.material as THREE.MeshStandardMaterial;
    ballMat.map = this.textures.ballMap;
    ballMat.needsUpdate = true;

    const wallGeo = new THREE.BoxGeometry(CELL_SIZE, map.wallHeight, CELL_SIZE);
    const baseGeo = new THREE.BoxGeometry(CELL_SIZE + 0.06, 0.28, CELL_SIZE + 0.06);
    const trimGeo = new THREE.BoxGeometry(CELL_SIZE + 0.08, 0.18, CELL_SIZE + 0.08);
    this.mapDisposables.push(wallGeo, baseGeo, trimGeo);

    // Theme wall materials (kept in this.themeWallMats for instant live swapping)
    const wallMats = this.textures.wallMaps.map((tex, idx) => {
      const emMap = this.textures!.wallEmissiveMaps?.[idx % this.textures!.wallEmissiveMaps.length] ?? null;
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: emMap,
        emissive: new THREE.Color(atm.wallEmissiveHex),
        emissiveIntensity: emMap ? atm.wallEmissiveIntensity : 0,
        roughness: atm.wallRoughness,
        metalness: atm.wallMetalness,
      });
      this.mapDisposables.push(mat);
      this.themeWallMats.push(mat);
      return mat;
    });

    // 4 distinct wing baseboard & crown molding materials for real spatial landmarks
    const baseMats = WING_BASEBOARDS.map((_, idx) => {
      const hex = atm.baseboardHexes[idx % atm.baseboardHexes.length];
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: atm.trimEmissiveIntensity > 0 ? hex : 0x000000,
        emissiveIntensity: atm.trimEmissiveIntensity * 0.6,
        roughness: 0.55,
        metalness: atm.trimMetalness,
      });
      this.mapDisposables.push(m);
      this.themeBaseMats.push(m);
      return m;
    });
    const trimMats = WING_TRIMS.map((_, idx) => {
      const hex = atm.trimHexes[idx % atm.trimHexes.length];
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: atm.trimEmissiveIntensity > 0 ? hex : 0x000000,
        emissiveIntensity: atm.trimEmissiveIntensity,
        roughness: 0.48,
        metalness: atm.trimMetalness,
      });
      this.mapDisposables.push(m);
      this.themeTrimMats.push(m);
      return m;
    });

    // 4 painted corridor symbol plaque textures (Star, Triangle, Stripes, Number 1-4)
    const landmarkMats = WING_BASEBOARDS.map((hex, idx) => {
      const tex = createLandmarkTexture(idx, hex);
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
      this.mapDisposables.push(tex, m);
      return m;
    });
    const plaqueGeo = new THREE.PlaneGeometry(0.95, 0.95);
    this.mapDisposables.push(plaqueGeo);

    // Outer ground beneath level 0
    const surroundGeo = new THREE.BoxGeometry(halfSpan + 18, 1.0, halfSpan + 18);
    const surroundMat = new THREE.MeshStandardMaterial({
      color: atm.surroundHex,
      roughness: 0.92,
    });
    this.themeSurroundMat = surroundMat;
    const surround = new THREE.Mesh(surroundGeo, surroundMat);
    surround.position.y = -0.58;
    surround.receiveShadow = true;
    this.worldGroup.add(surround);
    this.mapDisposables.push(surroundGeo, surroundMat);

    // Collect fairy light / sconce bulbs per level, offset onto open corridor wall faces
    const bulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
    let hasBulbs = false;

    for (const lvl of this.layout.levels) {
      const lvlGroup = new THREE.Group();
      this.worldGroup.add(lvlGroup);
      this.levelGroups[lvl.level] = lvlGroup;
      const lvlFairyPositions: THREE.Vector3[] = [];

      const floorGeo = new THREE.PlaneGeometry(halfSpan, halfSpan);
      const floorMat = new THREE.MeshStandardMaterial({
        map: lvl.level === 1 && this.textures.floorUpperMap ? this.textures.floorUpperMap : this.textures.floorMap,
        roughness: atm.floorRoughness,
        metalness: atm.floorMetalness,
        emissive: atm.floorEmissiveHex,
        emissiveIntensity: atm.floorEmissiveIntensity,
      });
      this.themeFloorMats.push(floorMat);
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = lvl.elevationY;
      floorMesh.receiveShadow = true;
      lvlGroup.add(floorMesh);
      this.mapDisposables.push(floorGeo, floorMat);

      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          const cellVal = lvl.grid[row][col];
          const w = cellToWorld(col, row, size, CELL_SIZE);
          const wing = this.wingIndexForCell(col, row);

          if (cellVal === 1) {
            const mat = wallMats[(col * 7 + row * 13 + lvl.level * 5) % wallMats.length];
            const wall = new THREE.Mesh(wallGeo, mat);
            wall.position.set(w.x, lvl.elevationY + map.wallHeight * 0.5, w.z);
            wall.castShadow = !this.isSoftwareGl;
            wall.receiveShadow = true;
            lvlGroup.add(wall);

            // High-contrast wing-colored baseboard so FPP corridor depth pops instantly
            const base = new THREE.Mesh(baseGeo, baseMats[wing]);
            base.position.set(w.x, lvl.elevationY + 0.14, w.z);
            lvlGroup.add(base);

            // Upper crown molding colored by wing identity
            const cap = new THREE.Mesh(trimGeo, trimMats[wing]);
            cap.position.set(w.x, lvl.elevationY + map.wallHeight + 0.04, w.z);
            lvlGroup.add(cap);

            // Hang eye-level painted landmark plaques on selected intersection walls
            if ((col + row) % 4 === 0 && col > 0 && col < size - 1 && row > 0 && row < size - 1) {
              const pMat = landmarkMats[wing];
              if (lvl.grid[row + 1]?.[col] === 0) {
                const pq = new THREE.Mesh(plaqueGeo, pMat);
                pq.position.set(w.x, lvl.elevationY + 1.9, w.z + CELL_SIZE * 0.5 + 0.03);
                lvlGroup.add(pq);
              } else if (lvl.grid[row - 1]?.[col] === 0) {
                const pq = new THREE.Mesh(plaqueGeo, pMat);
                pq.rotation.y = Math.PI;
                pq.position.set(w.x, lvl.elevationY + 1.9, w.z - CELL_SIZE * 0.5 - 0.03);
                lvlGroup.add(pq);
              } else if (lvl.grid[row]?.[col + 1] === 0) {
                const pq = new THREE.Mesh(plaqueGeo, pMat);
                pq.rotation.y = Math.PI / 2;
                pq.position.set(w.x + CELL_SIZE * 0.5 + 0.03, lvl.elevationY + 1.9, w.z);
                lvlGroup.add(pq);
              } else if (lvl.grid[row]?.[col - 1] === 0) {
                const pq = new THREE.Mesh(plaqueGeo, pMat);
                pq.rotation.y = -Math.PI / 2;
                pq.position.set(w.x - CELL_SIZE * 0.5 - 0.03, lvl.elevationY + 1.9, w.z);
                lvlGroup.add(pq);
              }
            }

            // Fairy lights / sconces mounted on open corridor wall faces so players see them at eye level
            if (
              (map.id === 'blanket_fort' || map.id === 'attic_clockwork' || map.id === 'hedge_patio') &&
              (col * 3 + row * 5) % 5 === 0 &&
              row > 0 &&
              row < size - 1 &&
              col > 0 &&
              col < size - 1
            ) {
              const bulbY = lvl.elevationY + 2.65;
              const off = CELL_SIZE * 0.5 + 0.15;
              if (lvl.grid[row + 1]?.[col] === 0) lvlFairyPositions.push(new THREE.Vector3(w.x, bulbY, w.z + off));
              else if (lvl.grid[row - 1]?.[col] === 0) lvlFairyPositions.push(new THREE.Vector3(w.x, bulbY, w.z - off));
              else if (lvl.grid[row]?.[col + 1] === 0) lvlFairyPositions.push(new THREE.Vector3(w.x + off, bulbY, w.z));
              else if (lvl.grid[row]?.[col - 1] === 0) lvlFairyPositions.push(new THREE.Vector3(w.x - off, bulbY, w.z));
            }
          } else if (lvl.floorKinds[row][col] === 'butter') {
            const bGeo = new THREE.PlaneGeometry(CELL_SIZE * 0.94, CELL_SIZE * 0.94);
            const bMat = new THREE.MeshStandardMaterial({
              map: this.textures.butterMap,
              roughness: 0.08,
              metalness: 0.12,
              emissive: 0xffd129,
              emissiveIntensity: 0.14,
            });
            const bm = new THREE.Mesh(bGeo, bMat);
            bm.rotation.x = -Math.PI / 2;
            bm.position.set(w.x, lvl.elevationY + 0.015, w.z);
            bm.receiveShadow = true;
            lvlGroup.add(bm);
            this.mapDisposables.push(bGeo, bMat);
          }
        }
      }

      if (lvlFairyPositions.length > 0) {
        hasBulbs = true;
        const inst = new THREE.InstancedMesh(bulbGeo, bulbMat, lvlFairyPositions.length);
        const dummy = new THREE.Object3D();
        const palette = map.id === 'attic_clockwork'
          ? [0xffcb77, 0xffa85c, 0xffe8a3]
          : [0xffe8a3, 0xffb5d8, 0xa8e6ff, 0xc3f584];
        const clr = new THREE.Color();
        lvlFairyPositions.forEach((p, idx) => {
          dummy.position.copy(p);
          dummy.updateMatrix();
          inst.setMatrixAt(idx, dummy.matrix);
          clr.setHex(palette[idx % palette.length]);
          inst.setColorAt(idx, clr);
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        lvlGroup.add(inst);
      }
    }

    if (hasBulbs) {
      this.mapDisposables.push(bulbGeo, bulbMat);
    } else {
      bulbGeo.dispose();
      bulbMat.dispose();
    }

    // Conveyors
    const convGeo = new THREE.PlaneGeometry(CELL_SIZE * 0.88, CELL_SIZE * 0.96);
    const convMat = new THREE.MeshStandardMaterial({
      map: this.textures.conveyorMap,
      roughness: 0.48,
      metalness: 0.15,
    });
    this.mapDisposables.push(convGeo, convMat);
    for (const c of this.layout.conveyors) {
      const w = cellToWorld(c.col, c.row, size, CELL_SIZE);
      const y = this.layout.levels[c.level].elevationY + 0.025;
      const mesh = new THREE.Mesh(convGeo, convMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.atan2(-c.dirX, -c.dirZ);
      mesh.position.set(w.x, y, w.z);
      this.levelGroups[c.level].add(mesh);
      this.conveyorMap.set(coordKey(c.col, c.row, c.level), { dirX: c.dirX, dirZ: c.dirZ });
    }

    // Keys on oversized raised glowing Key Pedestals with hologram icon + light pillar
    for (const k of this.layout.keys) {
      const w = cellToWorld(k.col, k.row, size, CELL_SIZE);
      const y = this.layout.levels[k.level].elevationY;
      const clr = KEY_COLORS[k.color].hex;

      // Raised glowing pedestal base
      const pedBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.88, 0.34, 20),
        new THREE.MeshStandardMaterial({ color: 0x1e2248, roughness: 0.45, metalness: 0.38 }),
      );
      pedBase.position.set(w.x, y + 0.17, w.z);
      const pedRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.74, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: clr }),
      );
      pedRim.rotation.x = Math.PI / 2;
      pedRim.position.set(w.x, y + 0.34, w.z);
      this.levelGroups[k.level].add(pedBase, pedRim);

      const g = new THREE.Group();
      g.position.set(w.x, y + 1.15, w.z);

      const mat = new THREE.MeshStandardMaterial({
        color: clr,
        roughness: 0.18,
        metalness: 0.65,
        emissive: clr,
        emissiveIntensity: 0.68,
      });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 20), mat);
      bow.position.y = 0.34;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.72, 12), mat);
      shaft.position.y = -0.14;
      const toothA = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.095, 0.095), mat);
      toothA.position.set(0.13, -0.4, 0);
      const toothB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.095, 0.095), mat);
      toothB.position.set(0.11, -0.23, 0);
      g.add(bow, shaft, toothA, toothB);

      const glowLight = new THREE.PointLight(clr, 9.5, 11.5, 1.5);
      glowLight.position.y = 0.15;
      g.add(glowLight);
      this.levelGroups[k.level].add(g);

      const ringGeo = new THREE.RingGeometry(0.82, 1.06, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: clr,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(w.x, y + 0.035, w.z);
      this.levelGroups[k.level].add(ring);

      this.addButtonBeacon(k.level, w.x, y, w.z, clr, 'key', `${KEY_COLORS[k.color].label} KEY`, 3.1);

      this.mapDisposables.push(pedBase.geometry, pedBase.material as THREE.Material, pedRim.geometry, pedRim.material as THREE.Material, mat, bow.geometry, shaft.geometry, toothA.geometry, toothB.geometry, ringGeo, ringMat);
      this.keys.push({
        id: k.id,
        color: k.color,
        col: k.col,
        row: k.row,
        level: k.level,
        x: w.x,
        z: w.z,
        y,
        collected: false,
        group: g,
        ring,
        glowLight,
      });
    }

    // Locked Doors (tall dramatic gates matching corridor height)
    for (const d of this.layout.doors) {
      const w = cellToWorld(d.col, d.row, size, CELL_SIZE);
      const y = this.layout.levels[d.level].elevationY;
      const clr = KEY_COLORS[d.color].hex;

      const frame = new THREE.Group();
      frame.position.set(w.x, y, w.z);
      if (!d.horizontal) frame.rotation.y = Math.PI / 2;

      const jambMat = new THREE.MeshStandardMaterial({ color: 0x2f2529, roughness: 0.5, metalness: 0.4 });
      const jambGeo = new THREE.BoxGeometry(0.34, map.wallHeight, 0.44);
      const jL = new THREE.Mesh(jambGeo, jambMat);
      jL.position.set(-CELL_SIZE * 0.46, map.wallHeight * 0.5, 0);
      const jR = new THREE.Mesh(jambGeo, jambMat);
      jR.position.set(CELL_SIZE * 0.46, map.wallHeight * 0.5, 0);
      const lintelGeo = new THREE.BoxGeometry(CELL_SIZE, 0.36, 0.5);
      const lintel = new THREE.Mesh(lintelGeo, jambMat);
      lintel.position.set(0, map.wallHeight - 0.16, 0);
      frame.add(jL, jR, lintel);

      const panel = new THREE.Group();
      const panelMat = new THREE.MeshStandardMaterial({
        color: clr,
        roughness: 0.3,
        metalness: 0.4,
        emissive: clr,
        emissiveIntensity: 0.28,
      });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.84, map.wallHeight * 0.9, 0.24), panelMat);
      plate.position.set(0, map.wallHeight * 0.45, 0);
      const lockBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 16), jambMat);
      lockBadge.rotation.x = Math.PI / 2;
      lockBadge.position.set(0, 1.35, 0);
      panel.add(plate, lockBadge);
      frame.add(panel);
      this.levelGroups[d.level].add(frame);

      this.mapDisposables.push(jambMat, jambGeo, lintelGeo, panelMat, plate.geometry, lockBadge.geometry);
      this.doors.push({
        id: d.id,
        color: d.color,
        col: d.col,
        row: d.row,
        level: d.level,
        horizontal: d.horizontal,
        unlocked: false,
        openProgress: 0,
        panel,
      });
    }

    // Toggle Switches (oversized raised glowing buttons with pulsing emissive rims + hologram + floor cable)
    for (const s of this.layout.toggleSwitches) {
      const w = cellToWorld(s.col, s.row, size, CELL_SIZE);
      const y = this.layout.levels[s.level].elevationY;
      const clr = s.color === 'red' ? 0xff4d6d : 0x3b82f6;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.02, 1.16, 0.24, 24),
        new THREE.MeshStandardMaterial({ color: 0x161b42, roughness: 0.42, metalness: 0.35 }),
      );
      base.position.set(w.x, y + 0.12, w.z);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.04, 0.065, 8, 28),
        new THREE.MeshBasicMaterial({ color: clr }),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(w.x, y + 0.24, w.z);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.88, 0.3, 24),
        new THREE.MeshStandardMaterial({ color: clr, roughness: 0.22, emissive: clr, emissiveIntensity: 0.72 }),
      );
      const baseCapY = y + 0.31;
      cap.position.set(w.x, baseCapY, w.z);
      this.levelGroups[s.level].add(base, rim, cap);

      const beacon = this.addButtonBeacon(
        s.level,
        w.x,
        y,
        w.z,
        clr,
        'switch',
        s.color === 'red' ? 'RED PAD' : 'BLUE PAD',
      );
      const matchingWall = this.layout.toggleWalls.find((tw) => tw.color === s.color && tw.level === s.level);
      const cableId = matchingWall
        ? this.addGuideCable(
            `cable_${s.id}`,
            { col: s.col, row: s.row, level: s.level },
            { col: matchingWall.col, row: matchingWall.row, level: matchingWall.level },
            clr,
          )
        : null;

      this.mapDisposables.push(base.geometry, base.material as THREE.Material, rim.geometry, rim.material as THREE.Material, cap.geometry, cap.material as THREE.Material);
      this.toggleSwitches.push({
        id: s.id,
        color: s.color,
        col: s.col,
        row: s.row,
        level: s.level,
        x: w.x,
        z: w.z,
        y,
        cap,
        baseCapY,
        bounceAnim: 0,
        beacon,
        cableId,
      });
    }

    // Toggle Walls
    for (const tw of this.layout.toggleWalls) {
      const w = cellToWorld(tw.col, tw.row, size, CELL_SIZE);
      const y = this.layout.levels[tw.level].elevationY;
      const clr = tw.color === 'red' ? 0xff4d6d : 0x3b82f6;
      const g = new THREE.Group();
      g.position.set(w.x, y, w.z);
      if (!tw.horizontal) g.rotation.y = Math.PI / 2;

      const mat = new THREE.MeshStandardMaterial({
        color: clr,
        roughness: 0.3,
        metalness: 0.2,
        emissive: clr,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.88,
      });
      const block = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.92, map.wallHeight * 0.9, 0.58), mat);
      block.position.y = map.wallHeight * 0.45;
      g.add(block);
      this.levelGroups[tw.level].add(g);
      this.mapDisposables.push(mat, block.geometry);
      this.toggleWalls.push({
        id: tw.id,
        color: tw.color,
        col: tw.col,
        row: tw.row,
        level: tw.level,
        horizontal: tw.horizontal,
        group: g,
        raiseProgress: tw.color === this.toggleState ? 1 : 0,
      });
    }

    // ===== SHIFTING WALLS (amber-glowing timed walls that slide on shiftIntervalSec!) =====
    for (const sw of this.layout.shiftingWalls) {
      const w = cellToWorld(sw.col, sw.row, size, CELL_SIZE);
      const y = this.layout.levels[sw.level].elevationY;
      const g = new THREE.Group();
      g.position.set(w.x, y, w.z);
      if (!sw.horizontal) g.rotation.y = Math.PI / 2;

      const sMat = new THREE.MeshStandardMaterial({
        color: atm.shiftingColor,
        emissive: atm.shiftingEmissive,
        emissiveIntensity: 0.34,
        roughness: 0.38,
        metalness: 0.45,
        transparent: true,
        opacity: 0.94,
      });
      const block = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.92, map.wallHeight * 0.92, 0.72), sMat);
      block.position.y = map.wallHeight * 0.46;
      const bandMat = new THREE.MeshBasicMaterial({ color: atm.shiftingBand });
      this.themeShiftingBands.push(bandMat);
      const band = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.94, 0.16, 0.76), bandMat);
      band.position.y = 1.45;
      g.add(block, band);
      this.levelGroups[sw.level].add(g);
      this.mapDisposables.push(sMat, block.geometry, bandMat, band.geometry);
      this.shiftingWalls.push({
        id: sw.id,
        col: sw.col,
        row: sw.row,
        level: sw.level,
        horizontal: sw.horizontal,
        closed: sw.startsClosed,
        lockedOpen: false,
        progress: sw.startsClosed ? 1 : 0,
        group: g,
        mat: sMat,
      });
    }

    // ===== ROTATING 3x3 TURNTABLE CHAMBERS =====
    for (const tt of this.layout.turntables) {
      const cw = cellToWorld(tt.centerCol, tt.centerRow, size, CELL_SIZE);
      const lw = cellToWorld(tt.leverCol, tt.leverRow, size, CELL_SIZE);
      const y = this.layout.levels[tt.level].elevationY;

      const ringGeo = new THREE.RingGeometry(CELL_SIZE * 1.15, CELL_SIZE * 1.38, 36);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd129, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cw.x, y + 0.04, cw.z);
      this.levelGroups[tt.level].add(ring);

      const rotor = new THREE.Group();
      rotor.position.set(cw.x, y, cw.z);
      const pMat = new THREE.MeshStandardMaterial({ color: 0x3b2f5a, metalness: 0.45, roughness: 0.35, emissive: 0x818cf8, emissiveIntensity: 0.18 });
      const pGeo = new THREE.BoxGeometry(CELL_SIZE * 0.9, map.wallHeight * 0.88, 0.56);
      // Add bars on closed sides of baseOpen [N, E, S, W]
      const sideSpecs = [
        { x: 0, z: -CELL_SIZE, ry: 0 },
        { x: CELL_SIZE, z: 0, ry: Math.PI / 2 },
        { x: 0, z: CELL_SIZE, ry: 0 },
        { x: -CELL_SIZE, z: 0, ry: Math.PI / 2 },
      ];
      sideSpecs.forEach((sp, si) => {
        if (!tt.baseOpen[si]) {
          const bar = new THREE.Mesh(pGeo, pMat);
          bar.position.set(sp.x, map.wallHeight * 0.44, sp.z);
          bar.rotation.y = sp.ry;
          rotor.add(bar);
        }
      });
      this.levelGroups[tt.level].add(rotor);

      // Oversized raised lever pad with glowing rim + hologram + floor cable to turntable center
      const lBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.96, 1.1, 0.24, 22),
        new THREE.MeshStandardMaterial({ color: 0x161b42, roughness: 0.4, metalness: 0.35 }),
      );
      lBase.position.set(lw.x, y + 0.12, lw.z);
      const lRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd129 }),
      );
      lRim.rotation.x = Math.PI / 2;
      lRim.position.set(lw.x, y + 0.24, lw.z);
      const lCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.78, 0.28, 22),
        new THREE.MeshStandardMaterial({ color: 0xffd129, emissive: 0xf59e0b, emissiveIntensity: 0.78 }),
      );
      lCap.position.set(lw.x, y + 0.28, lw.z);
      this.levelGroups[tt.level].add(lBase, lRim, lCap);

      const beacon = this.addButtonBeacon(tt.level, lw.x, y, lw.z, 0xffd129, 'rotate', 'ROTATE');
      const cableId = this.addGuideCable(
        `cable_${tt.id}`,
        { col: tt.leverCol, row: tt.leverRow, level: tt.level },
        { col: tt.centerCol, row: tt.centerRow, level: tt.level },
        0xffd129,
      );

      this.mapDisposables.push(ringGeo, ringMat, pMat, pGeo, lBase.geometry, lBase.material as THREE.Material, lRim.geometry, lRim.material as THREE.Material, lCap.geometry, lCap.material as THREE.Material);
      this.turntables.push({
        id: tt.id,
        centerCol: tt.centerCol,
        centerRow: tt.centerRow,
        centerX: cw.x,
        centerZ: cw.z,
        leverX: lw.x,
        leverZ: lw.z,
        level: tt.level,
        baseOpen: tt.baseOpen,
        rotationSteps: 0,
        visualAngle: 0,
        debounce: 0,
        rotor,
        leverCap: lCap,
        bounceAnim: 0,
        beacon,
        cableId,
      });
    }

    // ===== MIRAGE WALLS (subtly shimmering fake walls you can roll straight through!) =====
    for (const mw of this.layout.mirageWalls) {
      const w = cellToWorld(mw.col, mw.row, size, CELL_SIZE);
      const y = this.layout.levels[mw.level].elevationY;
      const shimmerMat = new THREE.MeshStandardMaterial({
        color: 0xd8b4fe,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.28,
        roughness: 0.35,
        transparent: true,
        opacity: 0.82,
      });
      const mGeo = new THREE.BoxGeometry(CELL_SIZE * 0.96, map.wallHeight * 0.96, CELL_SIZE * 0.35);
      const mesh = new THREE.Mesh(mGeo, shimmerMat);
      mesh.position.set(w.x, y + map.wallHeight * 0.48, w.z);
      if (!mw.horizontal) mesh.rotation.y = Math.PI / 2;
      this.levelGroups[mw.level].add(mesh);
      this.mapDisposables.push(mGeo, shimmerMat);
      this.mirageWalls.push({ id: mw.id, x: w.x, z: w.z, level: mw.level, mesh, shimmerMat, passed: false });
    }

    // ===== GLYPH SEQUENCE LOCK (clue wall plaques + glowing floor rune tiles!) =====
    if (this.layout.glyphPuzzle) {
      for (const cl of this.layout.glyphPuzzle.clues) {
        const w = cellToWorld(cl.col, cl.row, size, CELL_SIZE);
        const y = this.layout.levels[cl.level].elevationY;
        const tex = createGlyphTexture(cl.glyph, cl.orderIndex);
        const pMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
        const pq = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), pMat);
        pq.position.set(w.x, y + 1.85, w.z);
        this.levelGroups[cl.level].add(pq);
        this.mapDisposables.push(tex, pMat, pq.geometry);
      }
      for (const tl of this.layout.glyphPuzzle.tiles) {
        const w = cellToWorld(tl.col, tl.row, size, CELL_SIZE);
        const y = this.layout.levels[tl.level].elevationY;
        const tex = createGlyphTexture(tl.glyph);
        const tMat = new THREE.MeshBasicMaterial({ map: tex });
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), tMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(w.x, y + 0.045, w.z);
        const ringMat = new THREE.MeshBasicMaterial({ color: GLYPH_DEFS[tl.glyph].hex, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 24), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(w.x, y + 0.05, w.z);
        this.levelGroups[tl.level].add(tile, ring);
        this.mapDisposables.push(tex, tMat, tile.geometry, ringMat, ring.geometry);
        const beacon = this.addButtonBeacon(
          tl.level,
          w.x,
          y,
          w.z,
          GLYPH_DEFS[tl.glyph].hex,
          'glyph',
          `RUNE ${tl.orderIndex + 1}`,
          2.2,
        );
        this.glyphTiles.push({
          id: tl.id,
          glyph: tl.glyph,
          orderIndex: tl.orderIndex,
          x: w.x,
          z: w.z,
          level: tl.level,
          lit: false,
          ringMat,
          debounce: 0,
          beacon,
        });
      }
    }

    // ===== LIGHT-BEAM & MIRROR PUZZLES =====
    for (const mp of this.layout.mirrorPuzzles) {
      const em = cellToWorld(mp.emitterCol, mp.emitterRow, size, CELL_SIZE);
      const mi = cellToWorld(mp.mirrorCol, mp.mirrorRow, size, CELL_SIZE);
      const rc = cellToWorld(mp.receptorCol, mp.receptorRow, size, CELL_SIZE);
      const gt = cellToWorld(mp.gateCol, mp.gateRow, size, CELL_SIZE);
      const y = this.layout.levels[mp.level].elevationY;

      const emOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd129 }),
      );
      emOrb.position.set(em.x, y + 1.15, em.z);
      this.levelGroups[mp.level].add(emOrb);

      // Fixed beam from emitter -> mirror
      const inLen = Math.hypot(mi.x - em.x, mi.z - em.z);
      const inBeam = new THREE.Mesh(
        new THREE.BoxGeometry(inLen, 0.14, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xffd129 }),
      );
      inBeam.position.set((em.x + mi.x) * 0.5, y + 1.15, (em.z + mi.z) * 0.5);
      this.levelGroups[mp.level].add(inBeam);

      // Rotatable Prism Mirror
      const prismGroup = new THREE.Group();
      prismGroup.position.set(mi.x, y + 1.15, mi.z);
      const prism = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 1.5, 4),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.1 }),
      );
      const exitBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, CELL_SIZE * 2.0),
        new THREE.MeshBasicMaterial({ color: 0x72efdd }),
      );
      exitBeam.position.set(0, 0, -CELL_SIZE); // Points along local -Z
      prismGroup.add(prism, exitBeam);
      this.levelGroups[mp.level].add(prismGroup);

      // Crystal Receptor
      const receptorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x2dd4bf, emissiveIntensity: 0.2, roughness: 0.25 });
      const rec = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), receptorMat);
      rec.position.set(rc.x, y + 1.15, rc.z);
      this.levelGroups[mp.level].add(rec);

      // Crystal Barrier Gate unlocked by beam alignment
      const gateGroup = new THREE.Group();
      gateGroup.position.set(gt.x, y, gt.z);
      const gMesh = new THREE.Mesh(
        new THREE.BoxGeometry(CELL_SIZE * 0.88, map.wallHeight * 0.85, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.4, transparent: true, opacity: 0.8 }),
      );
      gMesh.position.y = map.wallHeight * 0.42;
      gateGroup.add(gMesh);
      this.levelGroups[mp.level].add(gateGroup);

      const beacon = this.addButtonBeacon(mp.level, mi.x, y, mi.z, 0x38bdf8, 'mirror', 'MIRROR', 2.8);
      const cableId = this.addGuideCable(
        `cable_${mp.id}`,
        { col: mp.receptorCol, row: mp.receptorRow, level: mp.level },
        { col: mp.gateCol, row: mp.gateRow, level: mp.level },
        0x38bdf8,
      );

      this.mapDisposables.push(emOrb.geometry, emOrb.material as THREE.Material, inBeam.geometry, inBeam.material as THREE.Material, prism.geometry, prism.material as THREE.Material, exitBeam.geometry, exitBeam.material as THREE.Material, rec.geometry, receptorMat, gMesh.geometry, gMesh.material as THREE.Material);
      this.mirrorPuzzles.push({
        id: mp.id,
        level: mp.level,
        emitterX: em.x,
        emitterZ: em.z,
        mirrorCol: mp.mirrorCol,
        mirrorRow: mp.mirrorRow,
        mirrorX: mi.x,
        mirrorZ: mi.z,
        receptorX: rc.x,
        receptorZ: rc.z,
        gateCol: mp.gateCol,
        gateRow: mp.gateRow,
        dirIndex: mp.initialDirIndex,
        targetDirIndex: mp.targetDirIndex,
        solved: false,
        debounce: 0,
        prismGroup,
        exitBeam,
        receptorMat,
        gateGroup,
        beacon,
        cableId,
      });
    }

    // ===== PUSHABLE BLOCK LOCKS (locks shifting walls open permanently!) =====
    for (const bl of this.layout.blockLocks) {
      const cw = cellToWorld(bl.cubeCol, bl.cubeRow, size, CELL_SIZE);
      const pw = cellToWorld(bl.plateCol, bl.plateRow, size, CELL_SIZE);
      const y = this.layout.levels[bl.level].elevationY;

      const cubeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 1.18, 1.18),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, emissive: 0xb45309, emissiveIntensity: 0.22, metalness: 0.35, roughness: 0.45 }),
      );
      cubeMesh.position.set(cw.x, y + 0.59, cw.z);
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x14b8a6, emissiveIntensity: 0.65, roughness: 0.35 });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 1.75), plateMat);
      plate.position.set(pw.x, y + 0.09, pw.z);
      this.levelGroups[bl.level].add(cubeMesh, plate);

      const cubeBeacon = this.addButtonBeacon(bl.level, cw.x, y, cw.z, 0xffd129, 'block', 'PUSH', 2.2);
      const plateBeacon = this.addButtonBeacon(bl.level, pw.x, y, pw.z, 0x14b8a6, 'plate', 'LOCK PAD', 2.6);
      const nearShift = this.layout.shiftingWalls.find((sw) => sw.level === bl.level);
      const cableId = nearShift
        ? this.addGuideCable(
            `cable_${bl.id}`,
            { col: bl.plateCol, row: bl.plateRow, level: bl.level },
            { col: nearShift.col, row: nearShift.row, level: nearShift.level },
            0x14b8a6,
          )
        : null;

      this.mapDisposables.push(cubeMesh.geometry, cubeMesh.material as THREE.Material, plate.geometry, plateMat);
      this.blockLocks.push({
        id: bl.id,
        level: bl.level,
        cubeX: cw.x,
        cubeZ: cw.z,
        plateX: pw.x,
        plateZ: pw.z,
        locked: false,
        cubeMesh,
        plateMat,
        cubeBeacon,
        plateBeacon,
        cableId,
      });
    }

    // ===== PATROLLING CORRIDOR SENTINELS WITH SPOTLIGHT CONES =====
    for (const sn of this.layout.sentinels) {
      const w = cellToWorld(sn.col, sn.row, size, CELL_SIZE);
      const y = this.layout.levels[sn.level].elevationY;
      const g = new THREE.Group();
      g.position.set(w.x, y, w.z);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x262a56, metalness: 0.65, roughness: 0.25 }),
      );
      orb.position.y = 1.65;
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d }),
      );
      eye.position.set(0, 1.65, -0.42);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xff5a5f,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24, -Math.PI * 0.68, Math.PI * 0.36), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(0, 0.055, 0);

      // Volumetric sweeping 3D spotlight beam so FPP players spot light spill around corners
      const volConeGeo = new THREE.ConeGeometry(1.55, 3.8, 18, 1, true);
      volConeGeo.translate(0, -1.9, 0);
      volConeGeo.rotateX(Math.PI * 0.42);
      const volConeMat = new THREE.MeshBasicMaterial({
        color: 0xff4d6d,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const volCone = new THREE.Mesh(volConeGeo, volConeMat);
      volCone.position.set(0, 1.62, -0.35);

      g.add(orb, eye, cone, volCone);
      this.levelGroups[sn.level].add(g);
      this.mapDisposables.push(orb.geometry, orb.material as THREE.Material, eye.geometry, eye.material as THREE.Material, cone.geometry, coneMat, volConeGeo, volConeMat);
      this.sentinels.push({
        id: sn.id,
        level: sn.level,
        originX: w.x,
        originZ: w.z,
        baseY: y,
        axisX: sn.axisX,
        axisZ: sn.axisZ,
        rangeUnits: sn.rangeCells * CELL_SIZE * 0.85,
        speed: sn.speed,
        phase: sn.phase,
        curX: w.x,
        curZ: w.z,
        lookAngle: 0,
        group: g,
        coneMat,
        volConeMat,
        aiState: 'patrol',
        targetX: w.x,
        targetZ: w.z,
        investigateTimer: 0,
        trappedTimer: 0,
        stepTimer: 0.35,
      });
    }

    // Timed Gates (oversized raised pad + hologram + light pillar + cable to laser gate)
    for (const tg of this.layout.timedGates) {
      const sw = cellToWorld(tg.switchCol, tg.switchRow, size, CELL_SIZE);
      const gw = cellToWorld(tg.gateCol, tg.gateRow, size, CELL_SIZE);
      const y = this.layout.levels[tg.level].elevationY;

      const sBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.96, 1.1, 0.22, 22),
        new THREE.MeshStandardMaterial({ color: 0x161b42, roughness: 0.42, metalness: 0.35 }),
      );
      sBase.position.set(sw.x, y + 0.11, sw.z);
      const sRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.06, 8, 26),
        new THREE.MeshBasicMaterial({ color: 0xf97316 }),
      );
      sRim.rotation.x = Math.PI / 2;
      sRim.position.set(sw.x, y + 0.22, sw.z);
      const sCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.82, 0.28, 22),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.72 }),
      );
      sCap.position.set(sw.x, y + 0.28, sw.z);
      this.levelGroups[tg.level].add(sBase, sRim, sCap);

      const beacon = this.addButtonBeacon(tg.level, sw.x, y, sw.z, 0xf97316, 'timer', 'TIMED');
      const cableId = this.addGuideCable(
        `cable_${tg.id}`,
        { col: tg.switchCol, row: tg.switchRow, level: tg.level },
        { col: tg.gateCol, row: tg.gateRow, level: tg.level },
        0xf97316,
      );

      const barsGroup = new THREE.Group();
      barsGroup.position.set(gw.x, y, gw.z);
      if (!tg.horizontal) barsGroup.rotation.y = Math.PI / 2;

      const beamMat = new THREE.MeshStandardMaterial({
        color: 0xff3b5c,
        emissive: 0xff3b5c,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.9,
      });
      const beamGeo = new THREE.BoxGeometry(CELL_SIZE * 0.9, 0.18, 0.18);
      for (const h of [0.55, 1.25, 1.95, 2.65]) {
        const b = new THREE.Mesh(beamGeo, beamMat);
        b.position.y = h;
        barsGroup.add(b);
      }
      this.levelGroups[tg.level].add(barsGroup);
      this.mapDisposables.push(sBase.geometry, sBase.material as THREE.Material, sRim.geometry, sRim.material as THREE.Material, sCap.geometry, sCap.material as THREE.Material, beamGeo, beamMat);
      this.timedGates.push({
        id: tg.id,
        switchCol: tg.switchCol,
        switchRow: tg.switchRow,
        switchX: sw.x,
        switchZ: sw.z,
        gateCol: tg.gateCol,
        gateRow: tg.gateRow,
        level: tg.level,
        durationSec: tg.durationSec,
        remainingSec: 0,
        horizontal: tg.horizontal,
        barsGroup,
        switchCap: sCap,
        beamMat,
        bounceAnim: 0,
        beacon,
        cableId,
      });
    }

    // Secret Lever Walls
    for (const sl of this.layout.secretWalls) {
      const lw = cellToWorld(sl.leverCol, sl.leverRow, size, CELL_SIZE);
      const ww = cellToWorld(sl.wallCol, sl.wallRow, size, CELL_SIZE);
      const y = this.layout.levels[sl.level].elevationY;

      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.45, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x6c4a2e, roughness: 0.7 }),
      );
      ped.position.set(lw.x, y + 0.22, lw.z);
      const handle = new THREE.Group();
      handle.position.set(lw.x, y + 0.45, lw.z);
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.85, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.6, roughness: 0.3 }),
      );
      stick.position.y = 0.42;
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.42 }),
      );
      knob.position.y = 0.85;
      handle.add(stick, knob);
      handle.rotation.z = 0.42;
      this.levelGroups[sl.level].add(ped, handle);

      const wallGroup = new THREE.Group();
      wallGroup.position.set(ww.x, y, ww.z);
      const secretBlock = new THREE.Mesh(
        new THREE.BoxGeometry(CELL_SIZE * 0.94, map.wallHeight * 0.96, CELL_SIZE * 0.94),
        new THREE.MeshStandardMaterial({ color: 0x8b6b4d, roughness: 0.75, emissive: 0x22c55e, emissiveIntensity: 0.12 }),
      );
      secretBlock.position.y = map.wallHeight * 0.48;
      wallGroup.add(secretBlock);
      this.levelGroups[sl.level].add(wallGroup);
      const beacon = this.addButtonBeacon(sl.level, lw.x, y, lw.z, 0x34d399, 'lever', 'LEVER');
      const cableId = this.addGuideCable(
        `cable_${sl.id}`,
        { col: sl.leverCol, row: sl.leverRow, level: sl.level },
        { col: sl.wallCol, row: sl.wallRow, level: sl.level },
        0x34d399,
      );

      this.mapDisposables.push(ped.geometry, ped.material as THREE.Material, stick.geometry, stick.material as THREE.Material, knob.geometry, knob.material as THREE.Material, secretBlock.geometry, secretBlock.material as THREE.Material);
      this.secretWalls.push({
        id: sl.id,
        leverCol: sl.leverCol,
        leverRow: sl.leverRow,
        leverX: lw.x,
        leverZ: lw.z,
        wallCol: sl.wallCol,
        wallRow: sl.wallRow,
        level: sl.level,
        opened: false,
        openProgress: 0,
        wallGroup,
        handle,
        beacon,
        cableId,
      });
    }

    // Color-Linked Portal Archways (walk-through rune frames aligned perpendicular to corridors)
    for (const tp of this.layout.teleporters) {
      const w = cellToWorld(tp.col, tp.row, size, CELL_SIZE);
      const y = this.layout.levels[tp.level].elevationY;
      const def = TELEPORTER_COLORS[tp.pairId % TELEPORTER_COLORS.length];
      const clr = def.hex;

      const archGroup = new THREE.Group();
      archGroup.position.set(w.x, y, w.z);
      archGroup.rotation.y = pickPortalArchYaw(this.layout.levels[tp.level].grid, tp.col, tp.row);

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x1e254d,
        emissive: clr,
        emissiveIntensity: 0.25,
        roughness: 0.35,
        metalness: 0.55,
      });
      const pillarGeo = new THREE.BoxGeometry(0.32, 2.55, 0.38);
      const pLeft = new THREE.Mesh(pillarGeo, frameMat);
      pLeft.position.set(-1.02, 1.28, 0);
      const pRight = new THREE.Mesh(pillarGeo, frameMat);
      pRight.position.set(1.02, 1.28, 0);
      const lintelGeo = new THREE.BoxGeometry(2.42, 0.36, 0.44);
      const lintel = new THREE.Mesh(lintelGeo, frameMat);
      lintel.position.set(0, 2.65, 0);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.05, 0.14, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 }),
      );
      pad.position.set(0, 0.07, 0);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.84, 0.09, 10, 28),
        new THREE.MeshBasicMaterial({ color: clr }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.2, 0);

      const runeTex = createRuneEngravingTexture(def.css);
      this.runeTextures.push(runeTex);
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(1.72, 2.32),
        new THREE.MeshBasicMaterial({
          map: runeTex,
          color: clr,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      curtain.position.set(0, 1.32, 0);

      const tpLight = new THREE.PointLight(clr, 6.0, 9, 1.6);
      tpLight.position.set(0, 1.3, 0);

      archGroup.add(pLeft, pRight, lintel, pad, ring, curtain, tpLight);
      this.levelGroups[tp.level].add(archGroup);
      this.mapDisposables.push(
        frameMat,
        pillarGeo,
        lintelGeo,
        pad.geometry,
        pad.material as THREE.Material,
        ring.geometry,
        ring.material as THREE.Material,
        curtain.geometry,
        curtain.material as THREE.Material,
      );
      this.teleporters.push({
        id: tp.id,
        pairId: tp.pairId,
        col: tp.col,
        row: tp.row,
        level: tp.level,
        destCol: tp.destCol,
        destRow: tp.destRow,
        destLevel: tp.destLevel,
        x: w.x,
        z: w.z,
        y,
        ring,
      });
    }

    // Checkpoints
    for (const cp of this.layout.checkpoints) {
      const w = cellToWorld(cp.col, cp.row, size, CELL_SIZE);
      const y = this.layout.levels[cp.level].elevationY;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.92, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 }),
      );
      pad.position.set(w.x, y + 0.06, w.z);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1.75, 10),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 }),
      );
      pole.position.set(w.x + 0.72, y + 0.88, w.z - 0.72);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x64748b,
        emissiveIntensity: 0.2,
        roughness: 0.35,
      });
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.06), beaconMat);
      flag.position.set(w.x + 1.02, y + 1.48, w.z - 0.72);
      this.levelGroups[cp.level].add(pad, pole, flag);
      this.mapDisposables.push(pad.geometry, pad.material as THREE.Material, pole.geometry, pole.material as THREE.Material, flag.geometry, beaconMat);
      this.checkpoints.push({
        id: cp.id,
        col: cp.col,
        row: cp.row,
        level: cp.level,
        x: w.x,
        z: w.z,
        y,
        activated: false,
        beaconMat,
        flag,
      });
    }

    // Spring Pads
    for (const sp of this.layout.springs) {
      const w = cellToWorld(sp.col, sp.row, size, CELL_SIZE);
      const y = this.layout.levels[sp.level].elevationY;
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.11, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.3 }),
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.set(w.x, y + 0.18, w.z);
      const topPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.14, 22),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.3, roughness: 0.32 }),
      );
      topPlate.position.set(w.x, y + 0.3, w.z);
      this.levelGroups[sp.level].add(coil, topPlate);
      this.mapDisposables.push(coil.geometry, coil.material as THREE.Material, topPlate.geometry, topPlate.material as THREE.Material);
      this.springs.push({
        id: sp.id,
        col: sp.col,
        row: sp.row,
        level: sp.level,
        targetCol: sp.targetCol,
        targetRow: sp.targetRow,
        targetLevel: sp.targetLevel,
        x: w.x,
        z: w.z,
        y,
        topPlate,
        bounceAnim: 0,
      });
    }

    // One-Way Gates
    for (const ow of this.layout.oneWayGates) {
      const w = cellToWorld(ow.col, ow.row, size, CELL_SIZE);
      const y = this.layout.levels[ow.level].elevationY;
      const flap = new THREE.Group();
      flap.position.set(w.x, y + 0.04, w.z);
      flap.rotation.y = Math.atan2(ow.dirX, ow.dirZ);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 3), arrowMat);
      chevron.rotation.x = Math.PI / 2;
      chevron.scale.set(1.2, 1, 0.12);
      flap.add(chevron);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(CELL_SIZE * 0.85, 0.14, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.3 }),
      );
      bar.position.set(0, 1.15, -0.5);
      flap.add(bar);
      this.levelGroups[ow.level].add(flap);
      this.mapDisposables.push(chevron.geometry, arrowMat, bar.geometry, bar.material as THREE.Material);
      this.oneWayGates.push({ id: ow.id, col: ow.col, row: ow.row, level: ow.level, dirX: ow.dirX, dirZ: ow.dirZ, x: w.x, z: w.z, y, flap });
    }

    // Vertical Brass Clockwork Lifts (2-floor Attic Clockwork)
    for (const rp of this.layout.ramps) {
      const w = cellToWorld(rp.fromCol, rp.fromRow, size, CELL_SIZE);
      const lowY = this.layout.levels[rp.fromLevel].elevationY;
      const highY = this.layout.levels[rp.toLevel].elevationY;

      const railMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.72, roughness: 0.28 });
      const railGeo = new THREE.CylinderGeometry(0.09, 0.09, highY - lowY + 1.0, 10);
      for (const [ox, oz] of [
        [-1.08, -1.08],
        [1.08, -1.08],
        [-1.08, 1.08],
        [1.08, 1.08],
      ]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(w.x + ox, (lowY + highY) * 0.5 + 0.4, w.z + oz);
        this.worldGroup.add(rail);
      }

      const ringGeo = new THREE.TorusGeometry(0.95, 0.1, 10, 28);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const ringLow = new THREE.Mesh(ringGeo, ringMat);
      ringLow.rotation.x = Math.PI / 2;
      ringLow.position.set(w.x, lowY + 0.12, w.z);
      const ringHigh = new THREE.Mesh(ringGeo, ringMat);
      ringHigh.rotation.x = Math.PI / 2;
      ringHigh.position.set(w.x, highY + 0.12, w.z);
      this.levelGroups[rp.fromLevel].add(ringLow);
      this.levelGroups[rp.toLevel].add(ringHigh);
      this.mapDisposables.push(railMat, railGeo, ringGeo, ringMat);
      this.ramps.push({ id: rp.id, col: rp.fromCol, row: rp.fromRow, x: w.x, z: w.z, lowY, highY, ringLow, ringHigh });
    }

    // Hazards
    for (const h of this.layout.hazards) {
      const w = cellToWorld(h.col, h.row, size, CELL_SIZE);
      const y = this.layout.levels[h.level].elevationY;
      const g = new THREE.Group();
      g.position.set(w.x, y, w.z);

      if (h.kind === 'sweeper') {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 2.0, 16),
          new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4 }),
        );
        body.rotation.z = Math.PI / 2;
        body.position.y = 0.58;
        const stripe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.47, 0.47, 0.36, 16),
          new THREE.MeshStandardMaterial({ color: 0xfff5dc, roughness: 0.4 }),
        );
        stripe.rotation.z = Math.PI / 2;
        stripe.position.y = 0.58;
        const hMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.6 });
        const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 10), hMat);
        handleL.rotation.z = Math.PI / 2;
        handleL.position.set(-1.16, 0.58, 0);
        const handleR = handleL.clone();
        handleR.position.x = 1.16;
        g.add(body, stripe, handleL, handleR);
        this.mapDisposables.push(body.geometry, body.material as THREE.Material, stripe.geometry, stripe.material as THREE.Material, hMat, handleL.geometry);
      } else if (h.kind === 'bumper') {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.88, 1.05, 18),
          new THREE.MeshStandardMaterial({ color: 0xff5a5f, emissive: 0xff5a5f, emissiveIntensity: 0.25, roughness: 0.3 }),
        );
        base.position.y = 0.52;
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.72, 16, 12),
          new THREE.MeshStandardMaterial({ color: 0xffd129, roughness: 0.25 }),
        );
        cap.position.y = 0.98;
        g.add(base, cap);
        this.mapDisposables.push(base.geometry, base.material as THREE.Material, cap.geometry, cap.material as THREE.Material);
      } else {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(CELL_SIZE * 0.74, map.wallHeight * 0.78, CELL_SIZE * 0.74),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42, metalness: 0.2 }),
        );
        block.position.y = map.wallHeight * 0.39;
        g.add(block);
        this.mapDisposables.push(block.geometry, block.material as THREE.Material);
      }

      this.levelGroups[h.level].add(g);
      this.hazards.push({
        id: h.id,
        kind: h.kind,
        originX: w.x,
        originZ: w.z,
        level: h.level,
        baseY: y,
        axisX: h.axisX,
        axisZ: h.axisZ,
        rangeUnits: h.rangeCells * CELL_SIZE * 0.7,
        speed: h.speed,
        phase: h.phase,
        curX: w.x,
        curZ: w.z,
        curY: y,
        active: true,
        group: g,
      });
    }

    // Rotating 4-way Turnstiles
    for (const ts of this.layout.turnstiles) {
      const w = cellToWorld(ts.col, ts.row, size, CELL_SIZE);
      const y = this.layout.levels[ts.level].elevationY;
      const rotor = new THREE.Group();
      rotor.position.set(w.x, y + 0.56, w.z);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 1.12, 16),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.7, roughness: 0.28 }),
      );
      rotor.add(hub);

      const armGeo = new THREE.BoxGeometry(CELL_SIZE * 0.86, 0.46, 0.22);
      const armMat = new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.45 });
      const armA = new THREE.Mesh(armGeo, armMat);
      const armB = new THREE.Mesh(armGeo, armMat);
      armB.rotation.y = Math.PI / 2;
      rotor.add(armA, armB);
      this.levelGroups[ts.level].add(rotor);
      this.mapDisposables.push(hub.geometry, hub.material as THREE.Material, armGeo, armMat);
      this.turnstiles.push({ id: ts.id, x: w.x, z: w.z, y, level: ts.level, speed: ts.speed, angle: 0, rotor });
    }

    // Glowing Exit Portal with strong diegetic spill light
    const ex = cellToWorld(this.layout.exit.col, this.layout.exit.row, size, CELL_SIZE);
    const ey = this.layout.levels[this.layout.exit.level].elevationY;
    const portalGroup = new THREE.Group();
    portalGroup.position.set(ex.x, ey, ex.z);

    const archMat = new THREE.MeshStandardMaterial({ color: 0x3b2f5a, metalness: 0.45, roughness: 0.35 });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.17, 12, 32), archMat);
    outerRing.position.y = 1.38;
    portalGroup.add(outerRing);

    const discGeo = new THREE.CircleGeometry(1.12, 32);
    const discMat = new THREE.MeshBasicMaterial({
      map: this.textures.portalMap,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = 1.38;
    portalGroup.add(disc);
    this.exitDisc = disc;

    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x72efdd }),
    );
    r1.position.y = 1.38;
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.055, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    r2.rotation.x = Math.PI / 2;
    r2.position.y = 0.09;
    portalGroup.add(r1, r2);
    this.exitRings = [r1, r2];

    this.portalLight = new THREE.PointLight(0x4cc9f0, 14, 15, 1.4);
    this.portalLight.position.set(0, 1.5, 0);
    portalGroup.add(this.portalLight);

    // Warm volumetric light shaft descending on the Exit Portal chamber
    const beamGeo = new THREE.ConeGeometry(2.2, 6.8, 18, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x72efdd,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 3.6, 0);
    portalGroup.add(beam);
    this.mapDisposables.push(beamGeo, beamMat);

    // Multi-floor Glass Sky-Bridge view panels & vertical power shaft cables (2-floor Attic Clockwork)
    if (this.layout.levels.length > 1) {
      const upperGrid = this.layout.levels[1].grid;
      const upperY = this.layout.levels[1].elevationY;
      const lowerY = this.layout.levels[0].elevationY;
      const glassMat = new THREE.MeshBasicMaterial({
        map: this.glassDeckTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const glassGeo = new THREE.PlaneGeometry(CELL_SIZE * 0.88, CELL_SIZE * 0.88);
      glassGeo.rotateX(-Math.PI / 2);
      const shaftGeo = new THREE.CylinderGeometry(0.11, 0.11, upperY - lowerY, 8);
      const shaftMat = new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.75,
      });
      let bridgeCount = 0;
      for (const sw of this.layout.shiftingWalls) {
        if (sw.level === 0 && upperGrid[sw.row]?.[sw.col] === 0 && bridgeCount < 6) {
          const bw = cellToWorld(sw.col, sw.row, size, CELL_SIZE);
          const deck = new THREE.Mesh(glassGeo, glassMat);
          deck.position.set(bw.x, upperY + 0.03, bw.z);
          this.levelGroups[1].add(deck);
          bridgeCount += 1;
        }
      }
      for (const rp of this.layout.ramps) {
        const rw = cellToWorld(rp.fromCol, rp.fromRow, size, CELL_SIZE);
        const cable = new THREE.Mesh(shaftGeo, shaftMat);
        cable.position.set(rw.x + 1.06, (lowerY + upperY) * 0.5, rw.z);
        this.worldGroup.add(cable);
      }
      this.mapDisposables.push(glassMat, glassGeo, shaftGeo, shaftMat);
    }

    // Floating sunlit dust motes across corridors for atmospheric FPP depth
    const moteCount = this.isSoftwareGl || this.qualityMode === 'low' ? 60 : 140;
    const motePos = new Float32Array(moteCount * 3);
    const span = size * CELL_SIZE * 0.85;
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * span;
      motePos[i * 3 + 1] = 0.4 + Math.random() * (map.wallHeight - 0.6);
      motePos[i * 3 + 2] = (Math.random() - 0.5) * span;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      map: this.dustTex,
      size: 0.24,
      transparent: true,
      opacity: map.lanternAura ? 0.65 : 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.worldGroup.add(this.dustPoints);

    this.exitLockPips = [];
    const reqCount = map.requiredKeys.length;
    map.requiredKeys.forEach((kColor, i) => {
      const a = -Math.PI * 0.35 + (reqCount === 1 ? 0 : (i / (reqCount - 1)) * Math.PI * 0.7);
      const pipMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        emissive: KEY_COLORS[kColor].hex,
        emissiveIntensity: 0.14,
        roughness: 0.3,
      });
      const pip = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), pipMat);
      pip.position.set(Math.sin(a) * 1.25, 1.38 + Math.cos(a) * 1.25, 0.16);
      portalGroup.add(pip);
      this.exitLockPips.push(pip);
      this.mapDisposables.push(pip.geometry, pipMat);
    });

    this.addButtonBeacon(
      this.layout.exit.level,
      ex.x,
      ey,
      ex.z,
      0x4cc9f0,
      'portal',
      'EXIT PORTAL',
      3.5,
    );

    this.levelGroups[this.layout.exit.level].add(portalGroup);
    this.mapDisposables.push(archMat, outerRing.geometry, discGeo, discMat, r1.geometry, r1.material as THREE.Material, r2.geometry, r2.material as THREE.Material);

    this.resetRunState();
    this.snapCameraImmediate();
  }

  private resetRunState(): void {
    const sp = cellToWorld(this.layout.spawn.col, this.layout.spawn.row, this.layout.size, CELL_SIZE);
    this.ballLevel = this.layout.spawn.level;
    const baseY = this.layout.levels[this.ballLevel].elevationY;
    this.ballPos.set(sp.x, baseY + BALL_RADIUS, sp.z);
    this.respawnPos.copy(this.ballPos);
    this.respawnLevel = this.ballLevel;
    this.ballVel.set(0, 0, 0);
    this.ballYaw = this.layout.spawnFacingYaw;
    this.freeYawOffset = 0;
    this.freePitch = this.cameraMode === 'fpp' ? 0 : 0.08;
    this.bobPhase = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;
    this.hitShake = 0;
    this.teleportCooldown = 0;
    this.liftCooldown = 0;
    this.liftAnim.active = false;
    this.springAnim.active = false;
    this.elapsedSec = 0;
    this.lastTickSecond = -1;
    this.collectedKeys.clear();
    this.checkpointsHit = 0;
    this.toggleState = 'red';
    this.hintsRemaining = MAX_MAZE_HINTS;
    this.hintsUsed = 0;
    this.starsEarned = 0;
    this.isNewBest = false;
    this.victorySent = false;
    this.proximityHumTimer = 0;
    this.hazardRumbleTimer = 0;
    this.shiftTimer = this.mapDef.shiftIntervalSec;
    this.shiftWarned = false;
    this.shiftState = false;
    this.shiftLocked = false;
    this.glyphProgress = 0;
    this.glyphCompleted = false;
    this.lastProgressElapsedSec = 0;
    this.activeTip = null;
    this.activeTipTimer = 0;
    this.interactPrompt = null;
    this.interactLabel = null;
    this.activeInteractTarget = null;
    this.activatedSwitchIds.clear();
    this.switchesActivatedCount = 0;
    this.echoMode = 'idle';
    this.echoTimer = 0;
    this.echoSamples = [];
    this.echoGroup.visible = false;
    this.echoCurrentLevel = -1;
    this.decoyActive = false;
    this.decoyTimer = 0;
    this.decoyCooldown = 0;
    this.decoyGroup.visible = false;
    this.currentRunGhost = [];
    this.ghostSampleAccum = 0;
    this.pbGhostGroup.visible = false;
    this.fovKick = 0;
    this.warpFlash = 0;
    this.wardenDanger = 0;
    this.wardenAlerted = false;
    this.heartbeatTimer = 0;
    for (const sn of this.sentinels) {
      sn.aiState = 'patrol';
      sn.investigateTimer = 0;
      sn.trappedTimer = 0;
    }
    this.doorFlashTimers.clear();
    this.stopFirefly();
    this.clearChalkMarkers();
    this.rebuildInteractiveStates();
    this.syncLevelVisibility();
    this.syncBallVisual();
  }

  private rebuildInteractiveStates(): void {
    for (const k of this.keys) {
      k.collected = false;
      k.group.visible = true;
      k.ring.visible = true;
    }
    for (const d of this.doors) {
      d.unlocked = false;
      d.openProgress = 0;
      d.panel.position.y = 0;
    }
    for (const tw of this.toggleWalls) {
      tw.raiseProgress = tw.color === this.toggleState ? 1 : 0;
    }
    for (const sw of this.shiftingWalls) {
      const def = this.layout.shiftingWalls.find((s) => s.id === sw.id);
      sw.closed = def ? def.startsClosed : false;
      sw.lockedOpen = false;
      sw.progress = sw.closed ? 1 : 0;
      sw.group.scale.y = Math.max(0.06, sw.progress);
      sw.group.visible = sw.progress > 0.04;
    }
    for (const tt of this.turntables) {
      tt.rotationSteps = 0;
      tt.visualAngle = 0;
      tt.debounce = 0;
      tt.rotor.rotation.y = 0;
    }
    for (const mw of this.mirageWalls) {
      mw.passed = false;
      mw.shimmerMat.opacity = 0.82;
    }
    for (const gt of this.glyphTiles) {
      gt.lit = false;
      gt.debounce = 0;
      gt.ringMat.color.setHex(GLYPH_DEFS[gt.glyph].hex);
    }
    for (const mp of this.mirrorPuzzles) {
      const def = this.layout.mirrorPuzzles.find((m) => m.id === mp.id);
      mp.dirIndex = def ? def.initialDirIndex : 0;
      mp.solved = false;
      mp.debounce = 0;
      mp.prismGroup.rotation.y = -mp.dirIndex * (Math.PI / 2);
      mp.gateGroup.visible = true;
      mp.receptorMat.color.setHex(0x64748b);
      mp.receptorMat.emissiveIntensity = 0.2;
    }
    for (const bl of this.blockLocks) {
      const def = this.layout.blockLocks.find((b) => b.id === bl.id);
      if (def) {
        const w = cellToWorld(def.cubeCol, def.cubeRow, this.layout.size, CELL_SIZE);
        bl.cubeX = w.x;
        bl.cubeZ = w.z;
        bl.cubeMesh.position.x = w.x;
        bl.cubeMesh.position.z = w.z;
      }
      bl.locked = false;
      bl.plateMat.color.setHex(0x14b8a6);
      bl.plateMat.emissiveIntensity = 0.4;
    }
    for (const tg of this.timedGates) {
      tg.remainingSec = 0;
    }
    for (const sw of this.secretWalls) {
      sw.opened = false;
      sw.openProgress = 0;
      sw.wallGroup.position.y = this.layout.levels[sw.level].elevationY;
      sw.handle.rotation.z = 0.42;
    }
    for (const cp of this.checkpoints) {
      cp.activated = false;
      cp.beaconMat.color.setHex(0x94a3b8);
      cp.beaconMat.emissive.setHex(0x64748b);
      cp.beaconMat.emissiveIntensity = 0.2;
    }
    for (const b of this.beacons) {
      b.sprite.visible = true;
      this.setBeaconSolved(b, false);
    }
    for (const s of this.toggleSwitches) {
      s.bounceAnim = 0;
      this.setBeaconSolved(s.beacon, s.color === this.toggleState);
      this.setCableActive(s.cableId, s.color === this.toggleState, false);
    }
    for (const tt of this.turntables) {
      tt.bounceAnim = 0;
      this.setCableActive(tt.cableId, false, false);
    }
    for (const tg of this.timedGates) {
      tg.bounceAnim = 0;
      this.setCableActive(tg.cableId, false, false);
    }
    for (const sl of this.secretWalls) {
      this.setCableActive(sl.cableId, false, false);
    }
    for (const mp of this.mirrorPuzzles) {
      this.setCableActive(mp.cableId, false, false);
    }
    for (const bl of this.blockLocks) {
      this.setCableActive(bl.cableId, false, false);
    }
    this.updateExitLockPips();
  }

  private syncLevelVisibility(): void {
    for (let i = 0; i < this.levelGroups.length; i++) {
      this.levelGroups[i].visible = i === this.ballLevel;
    }
    for (const m of this.chalkMarkers) {
      m.mesh.visible = m.level === this.ballLevel;
    }
  }

  private updateExitLockPips(): void {
    this.mapDef.requiredKeys.forEach((kColor, i) => {
      const pip = this.exitLockPips[i];
      if (!pip) return;
      const mat = pip.material as THREE.MeshStandardMaterial;
      if (this.collectedKeys.has(kColor)) {
        mat.color.setHex(KEY_COLORS[kColor].hex);
        mat.emissiveIntensity = 0.95;
      } else {
        mat.color.setHex(0x475569);
        mat.emissiveIntensity = 0.14;
      }
    });
  }

  private initSparkPool(): void {
    const poolSize = 96;
    for (let i = 0; i < poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd129 });
      const mesh = new THREE.Mesh(this.sharedSparkGeo, mat);
      mesh.visible = false;
      this.sparkGroup.add(mesh);
      this.sparks.push({
        active: false,
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
    }
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number): void {
    // Avoid blinding particles directly inside the FPP/TPP camera lens
    if (this.phase !== 'victory' && this.camera.position.distanceToSquared(this.tmpPtA.set(x, y, z)) < 1.2 * 1.2) {
      return;
    }
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.mat.color.setHex(colorHex);
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 3.1;
      p.vx = Math.cos(a) * sp;
      p.vy = 1.2 + Math.random() * 2.6;
      p.vz = Math.sin(a) * sp;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.24;
      spawned += 1;
    }
  }

  private getMoveInputVector(): THREE.Vector2 {
    let localX = this.joystickVec.x;
    let localY = -this.joystickVec.y;

    if (this.keyState.has('KeyW') || this.keyState.has('ArrowUp')) localY += 1;
    if (this.keyState.has('KeyS') || this.keyState.has('ArrowDown')) localY -= 1;
    if (this.keyState.has('KeyA')) localX -= 1;
    if (this.keyState.has('KeyD')) localX += 1;

    const len = Math.hypot(localX, localY);
    if (len < 0.01) return new THREE.Vector2(0, 0);
    if (len > 1) {
      localX /= len;
      localY /= len;
    }

    // Right-handed Three.js forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
    const yaw = this.ballYaw + this.freeYawOffset;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    return new THREE.Vector2(fx * localY + rx * localX, fz * localY + rz * localX);
  }

  private getActiveSolidCells(level: number): Set<string> {
    const s = new Set<string>();
    for (const d of this.doors) {
      if (d.level === level && !d.unlocked) s.add(coordKey(d.col, d.row, level));
    }
    for (const tw of this.toggleWalls) {
      if (tw.level === level && tw.color === this.toggleState) s.add(coordKey(tw.col, tw.row, level));
    }
    for (const tg of this.timedGates) {
      if (tg.level === level && tg.remainingSec <= 0) s.add(coordKey(tg.gateCol, tg.gateRow, level));
    }
    for (const sw of this.secretWalls) {
      if (sw.level === level && !sw.opened) s.add(coordKey(sw.wallCol, sw.wallRow, level));
    }
    for (const sh of this.shiftingWalls) {
      if (sh.level === level && sh.closed && !sh.lockedOpen) s.add(coordKey(sh.col, sh.row, level));
    }
    for (const mp of this.mirrorPuzzles) {
      if (mp.level === level && !mp.solved) s.add(coordKey(mp.gateCol, mp.gateRow, level));
    }
    for (const tt of this.turntables) {
      if (tt.level !== level) continue;
      const dirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      dirs.forEach(([dc, dr], si) => {
        if (!isTurntableSideOpen(tt.baseOpen, tt.rotationSteps, si)) {
          s.add(coordKey(tt.centerCol + dc, tt.centerRow + dr, level));
        }
      });
    }
    return s;
  }

  private stepSimulation(dt: number): void {
    this.clockTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastText = null;
    }

    // Pooled sparks update (zero allocations per burst)
    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 10 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, 1 - p.life / p.maxLife));
    }

    // Expanding sound ripple rings (Dash, Switch Smash, Decoy Bell)
    for (let i = this.soundRipples.length - 1; i >= 0; i--) {
      const sr = this.soundRipples[i];
      sr.life += dt;
      if (sr.life >= sr.maxLife) {
        this.sparkGroup.remove(sr.mesh);
        sr.mat.dispose();
        this.soundRipples.splice(i, 1);
        continue;
      }
      const p = sr.life / sr.maxLife;
      sr.mesh.scale.setScalar(0.6 + p * sr.maxRadius);
      sr.mat.opacity = 0.72 * (1 - p);
    }

    // Gentle sunlit dust mote drift around active level
    if (this.dustPoints) {
      this.dustPoints.position.y = this.layout.levels[this.ballLevel].elevationY + Math.sin(this.clockTime * 0.45) * 0.22;
      this.dustPoints.rotation.y += dt * 0.015;
    }

    // Smooth camera FOV punch & portal warp flash decay
    if (this.fovKick > 0.05) {
      this.fovKick = Math.max(0, this.fovKick - dt * 26);
      this.camera.fov = 68 + this.fovKick;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== 68) {
      this.fovKick = 0;
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
    }
    if (this.warpFlash > 0) {
      this.warpFlash = Math.max(0, this.warpFlash - dt * 2.4);
    }

    // True 3D WebAudio listener sync
    const camFwdX = -Math.sin(this.ballYaw + this.freeYawOffset);
    const camFwdZ = -Math.cos(this.ballYaw + this.freeYawOffset);
    this.sound.updateListener(this.camera.position.x, this.camera.position.y, this.camera.position.z, camFwdX, camFwdZ);

    // Echo Recorder & Golden Clone playback
    if (this.phase === 'playing') {
      if (this.echoMode === 'recording') {
        this.echoTimer += dt;
        this.echoSampleAccum += dt;
        if (this.echoSampleAccum >= ECHO_SAMPLE_INTERVAL_SEC) {
          this.echoSampleAccum = 0;
          this.echoSamples.push({
            t: this.echoTimer,
            x: this.ballPos.x,
            y: this.ballPos.y,
            z: this.ballPos.z,
            level: this.ballLevel,
            yaw: this.ballYaw,
          });
        }
        const tickIdx = Math.floor(this.echoTimer);
        if (tickIdx > this.echoTickIndex && tickIdx < 6) {
          this.echoTickIndex = tickIdx;
          this.sound.playEchoRecordTick(tickIdx / 6);
        }
        if (this.echoTimer >= ECHO_DURATION_SEC) {
          this.launchEchoPlayback();
        }
      } else if (this.echoMode === 'playing') {
        this.echoTimer += dt;
        const maxT = this.echoSamples[this.echoSamples.length - 1]?.t ?? 0;
        const s = sampleEchoAtTime(this.echoSamples, this.echoTimer);
        if (s && this.echoTimer <= maxT + 0.05) {
          this.echoCurrentPos.set(s.x, s.y, s.z);
          this.echoCurrentLevel = s.level;
          this.echoGroup.visible = s.level === this.ballLevel;
          this.echoGroup.position.set(s.x, s.y, s.z);
          this.echoRing.rotation.z = this.clockTime * 3.5;

          // Echo Clone can trigger Timed Gate switches & Block Lock plates!
          for (const tg of this.timedGates) {
            if (tg.level === s.level && Math.hypot(s.x - tg.switchX, s.z - tg.switchZ) < 1.15) {
              tg.remainingSec = Math.max(tg.remainingSec, 1.4);
              this.setCableActive(tg.cableId, true, false);
              this.setBeaconSolved(tg.beacon, true);
            }
          }
          for (const bl of this.blockLocks) {
            if (!bl.locked && bl.level === s.level && Math.hypot(s.x - bl.plateX, s.z - bl.plateZ) < 1.05) {
              this.shiftLocked = true;
            }
          }
        } else {
          this.echoMode = 'idle';
          this.echoGroup.visible = false;
          this.echoCurrentLevel = -1;
          this.sound.playEchoFade();
          this.showToast('Echo faded');
        }
      }

      // Decoy Bell cooldown & active pulsing ring
      if (this.decoyCooldown > 0) this.decoyCooldown = Math.max(0, this.decoyCooldown - dt);
      if (this.decoyActive) {
        this.decoyTimer -= dt;
        this.decoyRingTimer -= dt;
        this.decoyGroup.visible = this.decoyLevel === this.ballLevel;
        this.decoyGroup.rotation.z = Math.sin(this.clockTime * 16) * 0.24;
        if (this.decoyRingTimer <= 0) {
          this.decoyRingTimer = 1.45;
          this.sound.playDecoyBell(this.decoyPos.x, this.decoyPos.y + 0.4, this.decoyPos.z);
          this.emitSoundRipple(this.decoyPos.x, this.decoyPos.z, this.decoyLevel, 'bell', 0x38bdf8);
        }
        if (this.decoyTimer <= 0) {
          this.decoyActive = false;
          this.decoyGroup.visible = false;
        }
      }

      // PB Speedrun Ghost sampling & translucent cyan playback
      this.ghostSampleAccum += dt;
      if (this.ghostSampleAccum >= 0.28) {
        this.ghostSampleAccum = 0;
        this.currentRunGhost.push({
          t: this.elapsedSec,
          x: this.ballPos.x,
          y: this.ballPos.y,
          z: this.ballPos.z,
          level: this.ballLevel,
        });
      }
      const pbTrack = this.pbGhostsByMap[this.mapDef.id];
      if (this.showPbGhost && pbTrack && pbTrack.length >= 2) {
        const gs = sampleGhostAtTime(pbTrack, this.elapsedSec);
        if (gs && gs.level === this.ballLevel && this.elapsedSec <= (pbTrack[pbTrack.length - 1]?.t ?? 0) + 0.2) {
          this.pbGhostGroup.visible = true;
          this.pbGhostGroup.position.set(gs.x, gs.y, gs.z);
        } else {
          this.pbGhostGroup.visible = false;
        }
      } else {
        this.pbGhostGroup.visible = false;
      }
    }

    // Animate portal & keys
    if (this.exitDisc) {
      this.exitDisc.rotation.z -= dt * 1.4;
      const unlocked = this.collectedKeys.size >= this.mapDef.requiredKeys.length;
      const mat = this.exitDisc.material as THREE.MeshBasicMaterial;
      mat.opacity = unlocked ? 0.96 : 0.45 + 0.14 * Math.sin(this.clockTime * 3);
      if (this.portalLight) {
        this.portalLight.intensity = unlocked ? 18 + Math.sin(this.clockTime * 5) * 4 : 9;
      }
    }
    if (this.exitRings[0]) this.exitRings[0].rotation.z += dt * 0.9;
    if (this.exitRings[1]) this.exitRings[1].rotation.z -= dt * 1.2;

    for (const k of this.keys) {
      if (k.collected) continue;
      k.group.rotation.y += dt * 1.8;
      k.group.position.y = k.y + 1.05 + Math.sin(this.clockTime * 3.1 + k.col) * 0.15;
      k.ring.scale.setScalar(0.92 + 0.1 * Math.sin(this.clockTime * 4.0 + k.row));
      if (k.glowLight) {
        k.glowLight.intensity = 8.5 + 2.5 * Math.sin(this.clockTime * 4.2 + k.col);
      }
    }
    for (const tp of this.teleporters) tp.ring.rotation.z += dt * 2.1;
    for (const rp of this.ramps) {
      const s = 0.92 + 0.1 * Math.sin(this.clockTime * 3.2);
      rp.ringLow.scale.setScalar(s);
      rp.ringHigh.scale.setScalar(s);
    }

    // Animate floor guide cable dashes & reaction flashes
    this.cableTexture.offset.x = (this.cableTexture.offset.x - dt * 1.45) % 1;
    for (const c of this.guideCables) {
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
      if (c.active) {
        c.mat.color.setHex(0x34d399);
        c.mat.opacity = c.flashTimer > 0 ? 1.0 : 0.86;
      } else {
        const pulse = 0.65 + 0.3 * Math.sin(this.clockTime * 4.5);
        c.mat.color.setHex(c.flashTimer > 0 ? 0xfff5b8 : 0xf59e0b);
        c.mat.opacity = c.flashTimer > 0 ? 1.0 : pulse;
      }
    }

    // Animate floating hologram icons, concentric floor rings & light pillars
    for (const b of this.beacons) {
      if (b.level !== this.ballLevel) continue;
      if (b.solved) {
        b.sprite.position.y = b.spriteBaseY + Math.sin(this.clockTime * 1.8 + b.x) * 0.05;
        b.ring.scale.setScalar(0.95);
      } else {
        b.sprite.position.y = b.spriteBaseY + Math.sin(this.clockTime * 3.2 + b.x + b.z) * 0.14;
        const pulse = 0.88 + 0.16 * Math.sin(this.clockTime * 4.2 + b.x);
        b.ring.scale.setScalar(pulse);
        b.pillarMat.opacity = 0.14 + 0.1 * Math.sin(this.clockTime * 3.6 + b.z);
      }
    }

    // First-sight tooltip countdown
    if (this.activeTipTimer > 0) {
      this.activeTipTimer = Math.max(0, this.activeTipTimer - dt);
      if (this.activeTipTimer === 0) {
        this.activeTip = null;
        this.emitHud();
      }
    }

    // Guide Firefly animation
    if (this.firefly.active) {
      this.firefly.timer -= dt;
      const pts = this.firefly.pathPoints;
      if (this.firefly.timer <= 0 || pts.length < 2) {
        this.stopFirefly();
      } else {
        const segCount = pts.length - 1;
        this.firefly.progress = Math.min(segCount, this.firefly.progress + dt * 1.35);
        const idx = Math.min(segCount - 1, Math.floor(this.firefly.progress));
        const frac = this.firefly.progress - idx;
        this.firefly.group.position.lerpVectors(pts[idx], pts[idx + 1], frac);
        this.firefly.group.position.y += Math.sin(this.clockTime * 6.5) * 0.14;
        this.firefly.group.position.x += Math.cos(this.clockTime * 4.8) * 0.08;
        const flap = Math.sin(this.clockTime * 34) * 0.6;
        this.firefly.wingL.rotation.y = flap;
        this.firefly.wingR.rotation.y = -flap;
        this.firefly.sparkAccum += dt;
        if (
          this.firefly.sparkAccum >= 0.09 &&
          this.camera.position.distanceToSquared(this.firefly.group.position) > 1.3 * 1.3
        ) {
          this.firefly.sparkAccum = 0;
          this.spawnSparks(
            this.firefly.group.position.x,
            this.firefly.group.position.y,
            this.firefly.group.position.z,
            0xffd129,
            1,
          );
        }
      }
    }

    // Atmospheric inside-corridor Title Screen showcase (NO top-down cheating!)
    if (this.phase === 'title') {
      this.updateCorridorTitleCamera();
      this.syncHeadlamp();
      return;
    }

    if (this.phase !== 'playing') return;

    this.elapsedSec += dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitShake > 0) this.hitShake = Math.max(0, this.hitShake - dt * 2.4);
    if (this.teleportCooldown > 0) this.teleportCooldown = Math.max(0, this.teleportCooldown - dt);
    if (this.liftCooldown > 0) this.liftCooldown = Math.max(0, this.liftCooldown - dt);
    if (this.toggleDebounce > 0) this.toggleDebounce = Math.max(0, this.toggleDebounce - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // ArrowLeft / ArrowRight smoothly turn heading & camera look together
    const turnSpeed = 2.15;
    if (this.keyState.has('ArrowLeft')) this.ballYaw += turnSpeed * dt;
    if (this.keyState.has('ArrowRight')) this.ballYaw -= turnSpeed * dt;

    // Lift animation (2-floor Attic Clockwork)
    if (this.liftAnim.active) {
      this.liftAnim.t += dt / LIFT_DURATION;
      const u = Math.min(1, this.liftAnim.t);
      const ease = u * u * (3 - 2 * u);
      this.ballPos.x = this.liftAnim.x;
      this.ballPos.z = this.liftAnim.z;
      this.ballPos.y = this.liftAnim.fromY + (this.liftAnim.toY - this.liftAnim.fromY) * ease + BALL_RADIUS;
      this.ballVel.set(0, 0, 0);
      if (u >= 1) {
        this.liftAnim.active = false;
        this.ballLevel = this.liftAnim.toLevel;
        this.liftCooldown = 1.4;
        this.syncLevelVisibility();
        this.showToast(this.ballLevel === 1 ? 'Upper Loft Floor!' : 'Ground Clockwork Floor');
      }
      this.syncBallVisual();
      this.updateActiveCamera(dt);
      this.syncHeadlamp();
      return;
    }

    // Spring jump arc
    if (this.springAnim.active) {
      this.springAnim.t += dt / 0.58;
      const u = Math.min(1, this.springAnim.t);
      this.ballPos.lerpVectors(this.springAnim.from, this.springAnim.to, u);
      this.ballPos.y += Math.sin(u * Math.PI) * 2.2;
      if (u >= 1) {
        this.springAnim.active = false;
        this.ballLevel = this.springAnim.toLevel;
        this.grounded = true;
        this.ballVel.set(0, 0, 0);
        this.syncLevelVisibility();
        this.spawnSparks(this.ballPos.x, this.ballPos.y, this.ballPos.z, 0x34d399, 8);
      }
      this.syncBallVisual();
      this.updateActiveCamera(dt);
      this.syncHeadlamp();
      return;
    }

    const levelData = this.layout.levels[this.ballLevel];
    const baseY = levelData.elevationY;
    const cell = worldToCell(this.ballPos.x, this.ballPos.z, this.layout.size, CELL_SIZE);
    const floorKind = levelData.floorKinds[cell.row]?.[cell.col] ?? 'normal';

    const move = this.getMoveInputVector();
    const isButter = floorKind === 'butter' && this.grounded;
    const accel = isButter ? MOVE_ACCEL * 0.62 : MOVE_ACCEL;
    const drag = isButter ? 0.55 : this.grounded ? 6.8 : 1.4;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    } else {
      this.ballVel.x += move.x * accel * dt;
      this.ballVel.z += move.y * accel * dt;
      const damp = Math.exp(-drag * dt);
      this.ballVel.x *= damp;
      this.ballVel.z *= damp;

      const sp = Math.hypot(this.ballVel.x, this.ballVel.z);
      const maxSp = isButter ? MAX_SPEED * 1.24 : MAX_SPEED;
      if (sp > maxSp) {
        this.ballVel.x = (this.ballVel.x / sp) * maxSp;
        this.ballVel.z = (this.ballVel.z / sp) * maxSp;
      }
    }

    const conv = this.conveyorMap.get(coordKey(cell.col, cell.row, this.ballLevel));
    if (conv && this.grounded) {
      this.ballVel.x += conv.dirX * 16.5 * dt;
      this.ballVel.z += conv.dirZ * 16.5 * dt;
    }
    if (this.textures) {
      this.textures.conveyorMap.offset.y = (this.textures.conveyorMap.offset.y + dt * 1.15) % 1;
    }

    if (this.grounded) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.ballVel.y = JUMP_IMPULSE;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.sound.playBoing(1.15);
    }

    this.ballVel.y -= GRAVITY * dt;
    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.y += this.ballVel.y * dt;
    this.ballPos.z += this.ballVel.z * dt;

    if (this.ballPos.y <= baseY + BALL_RADIUS) {
      this.ballPos.y = baseY + BALL_RADIUS;
      this.ballVel.y = 0;
      this.grounded = true;
    }

    // Crisp wall sliding collision
    const solidCells = this.getActiveSolidCells(this.ballLevel);
    for (let pass = 0; pass < 2; pass++) {
      const colRes = resolveMazeWallCollisions(
        this.ballPos.x,
        this.ballPos.z,
        BALL_RADIUS,
        levelData.grid,
        CELL_SIZE,
        solidCells,
        this.ballLevel,
      );
      this.ballPos.x = colRes.x;
      this.ballPos.z = colRes.z;
      if (colRes.hitWall) {
        const vn = this.ballVel.x * colRes.nx + this.ballVel.z * colRes.nz;
        if (vn < 0) {
          this.ballVel.x -= colRes.nx * vn * 1.05;
          this.ballVel.z -= colRes.nz * vn * 1.05;
        }
      }
    }

    for (const ow of this.oneWayGates) {
      if (ow.level !== this.ballLevel) continue;
      if (Math.hypot(this.ballPos.x - ow.x, this.ballPos.z - ow.z) < CELL_SIZE * 0.48) {
        const dot = this.ballVel.x * ow.dirX + this.ballVel.z * ow.dirZ;
        if (dot < -0.5) {
          this.ballVel.x -= ow.dirX * dot * 1.4;
          this.ballVel.z -= ow.dirZ * dot * 1.4;
        }
      }
    }

    const horizSp = Math.hypot(this.ballVel.x, this.ballVel.z);
    if (this.grounded && horizSp > 0.25) {
      this.bobPhase += dt * Math.min(14, horizSp * 1.45);
    }
    if (horizSp > 0.08) {
      this.tmpAxis.set(this.ballVel.z / horizSp, 0, -this.ballVel.x / horizSp);
      const angle = (horizSp * dt) / BALL_RADIUS;
      this.tmpQuat.setFromAxisAngle(this.tmpAxis, angle);
      this.ballMesh.quaternion.premultiply(this.tmpQuat);
    }

    this.sound.tickSurfaceRoll(dt, this.grounded ? horizSp : 0, isButter ? 'soap' : this.mapDef.id === 'kitchen_pantry' ? 'tile' : 'wood');

    this.updateMechanics(dt, baseY);
    this.updateDiegeticAudio(dt);
    this.syncBallVisual();
    this.updateActiveCamera(dt);
    this.syncHeadlamp();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  /** Warm musical hum & roving colored light spill when within 4–5 tiles of an unpressed button, key, or exit. */
  private updateDiegeticAudio(dt: number): void {
    // Update roving colored wall-spill light toward nearest unpressed button/switch/lever within 5 tiles
    let spillDist = Infinity;
    let spillX = 0;
    let spillZ = 0;
    let spillHex = 0xffd129;
    const spillRange = CELL_SIZE * 5.0;

    for (const b of this.beacons) {
      if (b.level !== this.ballLevel || b.solved) continue;
      const d = Math.hypot(this.ballPos.x - b.x, this.ballPos.z - b.z);
      if (d < spillDist && d < spillRange) {
        spillDist = d;
        spillX = b.x;
        spillZ = b.z;
        spillHex = b.accentHex;
      }
    }
    if (spillDist < spillRange) {
      const factor = 1 - spillDist / spillRange;
      this.spillLight.color.setHex(spillHex);
      this.spillLight.position.set(spillX, this.layout.levels[this.ballLevel].elevationY + 1.4, spillZ);
      this.spillLight.intensity = (6.5 + 3.0 * Math.sin(this.clockTime * 5.0)) * factor;
    } else {
      this.spillLight.intensity = 0;
    }

    this.proximityHumTimer -= dt;
    if (this.proximityHumTimer <= 0) {
      let bestDist = Infinity;
      let kind: 'key' | 'portal' | 'switch' = 'key';
      const maxRange = CELL_SIZE * 4.8;

      for (const k of this.keys) {
        if (k.collected || k.level !== this.ballLevel) continue;
        const d = Math.hypot(this.ballPos.x - k.x, this.ballPos.z - k.z);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'key';
        }
      }
      for (const s of this.toggleSwitches) {
        if (s.level !== this.ballLevel || s.color === this.toggleState) continue;
        const d = Math.hypot(this.ballPos.x - s.x, this.ballPos.z - s.z);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'switch';
        }
      }
      for (const tt of this.turntables) {
        if (tt.level !== this.ballLevel) continue;
        const d = Math.hypot(this.ballPos.x - tt.leverX, this.ballPos.z - tt.leverZ);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'switch';
        }
      }
      for (const sl of this.secretWalls) {
        if (sl.opened || sl.level !== this.ballLevel) continue;
        const d = Math.hypot(this.ballPos.x - sl.leverX, this.ballPos.z - sl.leverZ);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'switch';
        }
      }
      for (const mp of this.mirrorPuzzles) {
        if (mp.solved || mp.level !== this.ballLevel) continue;
        const d = Math.hypot(this.ballPos.x - mp.mirrorX, this.ballPos.z - mp.mirrorZ);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'switch';
        }
      }
      if (this.layout.exit.level === this.ballLevel) {
        const ex = cellToWorld(this.layout.exit.col, this.layout.exit.row, this.layout.size, CELL_SIZE);
        const d = Math.hypot(this.ballPos.x - ex.x, this.ballPos.z - ex.z);
        if (d < bestDist && d < maxRange) {
          bestDist = d;
          kind = 'portal';
        }
      }
      if (bestDist < maxRange) {
        const intensity = 1 - bestDist / maxRange;
        this.sound.playProximityHum(intensity, kind);
        this.proximityHumTimer = 0.9 + (1 - intensity) * 0.95;
      } else {
        this.proximityHumTimer = 0.5;
      }
    }

    this.hazardRumbleTimer -= dt;
    if (this.hazardRumbleTimer <= 0) {
      const yaw = this.ballYaw + this.freeYawOffset;
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      let closest = Infinity;
      let pan = 0;
      const range = CELL_SIZE * 3.6;
      for (const h of this.hazards) {
        if (h.level !== this.ballLevel || !h.active) continue;
        const dx = h.curX - this.ballPos.x;
        const dz = h.curZ - this.ballPos.z;
        const d = Math.hypot(dx, dz);
        if (d < closest && d < range) {
          closest = d;
          pan = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / Math.max(1, d)));
        }
      }
      if (closest < range) {
        this.sound.playHazardRumble(1 - closest / range, pan);
        this.hazardRumbleTimer = 0.55;
      } else {
        this.hazardRumbleTimer = 0.35;
      }
    }
  }

  private activateToggleSwitch(s: ToggleSwitchVisual): void {
    if (this.toggleDebounce > 0 || this.toggleState === s.color) return;
    this.toggleState = s.color;
    this.toggleDebounce = 0.55;
    s.bounceAnim = 1.0;
    this.sound.playButtonBounce();
    this.sound.playWallToggle(s.color === 'red');
    this.spawnSparks(s.x, s.y + 0.5, s.z, s.color === 'red' ? 0xff4d6d : 0x3b82f6, 12);
    for (const sw2 of this.toggleSwitches) {
      const active = sw2.color === this.toggleState;
      this.setBeaconSolved(sw2.beacon, active);
      this.setCableActive(sw2.cableId, active, active);
    }
    const wall = this.layout.toggleWalls.find((tw) => tw.color === s.color && tw.level === s.level);
    const wPos = wall ? cellToWorld(wall.col, wall.row, this.layout.size, CELL_SIZE) : undefined;
    if (wall) this.doorFlashTimers.set(wall.id, 1.05);
    this.registerSwitchActivated(s.id, `${s.color === 'red' ? 'Red' : 'Blue'} Switch Activated`, wPos?.x, wPos?.z);
  }

  private activateTurntable(tt: TurntableVisual): void {
    if (tt.debounce > 0) return;
    tt.rotationSteps = (tt.rotationSteps + 1) % 4;
    tt.debounce = 1.1;
    tt.bounceAnim = 1.0;
    this.sound.playButtonBounce();
    this.sound.playTurntableRotate();
    this.hitShake = Math.max(this.hitShake, 0.25);
    this.spawnSparks(tt.leverX, this.layout.levels[tt.level].elevationY + 0.55, tt.leverZ, 0xffd129, 12);
    this.setCableActive(tt.cableId, tt.rotationSteps % 2 === 1, true);
    this.registerSwitchActivated(tt.id, 'Junction Rotated', tt.centerX, tt.centerZ);
  }

  private rotateMirror(mp: MirrorPuzzleVisual): void {
    if (mp.debounce > 0 || mp.solved) return;
    mp.debounce = 0.55;
    mp.dirIndex = (mp.dirIndex + 1) % 4;
    const my = this.layout.levels[mp.level].elevationY;
    this.sound.playButtonBounce();
    this.sound.playSwitchClick(true);
    if (isMirrorBeamAligned(mp.dirIndex, mp.targetDirIndex)) {
      mp.solved = true;
      mp.receptorMat.color.setHex(0x2dd4bf);
      mp.receptorMat.emissiveIntensity = 0.95;
      mp.gateGroup.visible = false;
      this.setBeaconSolved(mp.beacon, true);
      this.setCableActive(mp.cableId, true, true);
      this.sound.playBeamLock();
      this.spawnSparks(mp.receptorX, my + 1.1, mp.receptorZ, 0x2dd4bf, 18);
      this.registerSwitchActivated(mp.id, 'Light Beam Aligned', mp.receptorX, mp.receptorZ);
    } else {
      this.showToast('Mirror rotated 90° — aim at crystal!');
    }
  }

  private activateTimedGate(tg: TimedGateVisual): void {
    const first = tg.remainingSec < tg.durationSec - 1.2;
    tg.remainingSec = tg.durationSec;
    tg.bounceAnim = 1.0;
    this.setCableActive(tg.cableId, true, true);
    this.setBeaconSolved(tg.beacon, true);
    if (first) {
      this.sound.playButtonBounce();
      this.sound.playSwitchClick(true);
      const gw = cellToWorld(tg.gateCol, tg.gateRow, this.layout.size, CELL_SIZE);
      this.registerSwitchActivated(tg.id, `Timed Gate (${Math.round(tg.durationSec)}s)`, gw.x, gw.z);
    }
  }

  private activateSecretLever(sw: SecretWallVisual): void {
    if (sw.opened) return;
    sw.opened = true;
    this.setBeaconSolved(sw.beacon, true);
    this.setCableActive(sw.cableId, true, true);
    this.sound.playButtonBounce();
    this.sound.playGateUnlock();
    const wy = this.layout.levels[sw.level].elevationY;
    this.spawnSparks(sw.leverX, wy + 0.9, sw.leverZ, 0x34d399, 12);
    const ww = cellToWorld(sw.wallCol, sw.wallRow, this.layout.size, CELL_SIZE);
    this.registerSwitchActivated(sw.id, 'Secret Lever Pulled', ww.x, ww.z);
  }

  private updateMechanics(dt: number, baseY: number): void {
    // Decay door/wall reaction flash timers
    this.doorFlashTimers.forEach((t, key) => {
      const next = t - dt;
      if (next <= 0) this.doorFlashTimers.delete(key);
      else this.doorFlashTimers.set(key, next);
    });

    // Clear proximity prompt each tick; refill below from closest actionable puzzle element
    let nextPrompt: string | null = null;
    let nextLabel: string | null = null;
    let nextTarget: typeof this.activeInteractTarget = null;
    let bestPromptDist = Infinity;
    const considerPrompt = (
      dist: number,
      maxDist: number,
      prompt: string,
      label: string,
      target: typeof this.activeInteractTarget,
    ) => {
      if (dist < maxDist && dist < bestPromptDist) {
        bestPromptDist = dist;
        nextPrompt = prompt;
        nextLabel = label;
        nextTarget = target;
      }
    };

    // Keys
    for (const k of this.keys) {
      if (k.collected || k.level !== this.ballLevel) continue;
      if (Math.hypot(this.ballPos.x - k.x, this.ballPos.z - k.z) < 1.2) {
        k.collected = true;
        k.group.visible = false;
        k.ring.visible = false;
        this.collectedKeys.add(k.color);
        this.lastProgressElapsedSec = this.elapsedSec;
        this.updateExitLockPips();
        this.sound.playKeyPickup();
        this.spawnSparks(k.x, k.y + 1.0, k.z, KEY_COLORS[k.color].hex, 16);
        this.showToast(
          formatSwitchCallout(`${KEY_COLORS[k.color].label} Key`, this.collectedKeys.size, this.mapDef.requiredKeys.length),
        );
        // Hide matching key beacon after pickup
        for (const b of this.beacons) {
          if (b.level === k.level && Math.hypot(b.x - k.x, b.z - k.z) < 0.5) {
            this.setBeaconSolved(b, true);
            b.sprite.visible = false;
          }
        }
      }
    }

    // Locked Doors
    for (const d of this.doors) {
      if (d.unlocked) {
        d.openProgress = Math.min(1, d.openProgress + dt * 2.8);
        d.panel.position.y = d.openProgress * (this.mapDef.wallHeight + 0.3);
        continue;
      }
      if (d.level !== this.ballLevel) continue;
      const dw = cellToWorld(d.col, d.row, this.layout.size, CELL_SIZE);
      if (this.collectedKeys.has(d.color) && Math.hypot(this.ballPos.x - dw.x, this.ballPos.z - dw.z) < CELL_SIZE * 0.94) {
        d.unlocked = true;
        this.lastProgressElapsedSec = this.elapsedSec;
        this.sound.playGateUnlock();
        this.spawnSparks(dw.x, baseY + 1.2, dw.z, KEY_COLORS[d.color].hex, 14);
        this.showToast(`${KEY_COLORS[d.color].label} Gate unlocked!`);
      }
    }

    // Toggle Switches (contact auto-trigger + bounce animation + proximity prompt + first-sight tip)
    for (const s of this.toggleSwitches) {
      if (s.bounceAnim > 0) s.bounceAnim = Math.max(0, s.bounceAnim - dt * 3.8);
      if (s.level !== this.ballLevel) continue;
      const dist = Math.hypot(this.ballPos.x - s.x, this.ballPos.z - s.z);
      const depressed = s.color === this.toggleState ? -0.11 : 0;
      const bounceOff = computeButtonBounceOffset(1 - s.bounceAnim);
      s.cap.position.y = s.baseCapY + depressed + (s.bounceAnim > 0 ? bounceOff : 0);
      if (dist < CELL_SIZE * 2.4) this.maybeShowTip('phase_switch');
      if (s.color !== this.toggleState) {
        considerPrompt(dist, CELL_SIZE * 1.35, 'STEP / TAP USE TO FLIP', 'FLIP', { kind: 'toggle', ref: s });
      }
      if (dist < 1.05 && this.toggleDebounce <= 0 && this.toggleState !== s.color) {
        this.activateToggleSwitch(s);
      }
    }
    for (const tw of this.toggleWalls) {
      const target = tw.color === this.toggleState ? 1 : 0;
      tw.raiseProgress += (target - tw.raiseProgress) * Math.min(1, dt * 8.5);
      tw.group.scale.y = Math.max(0.08, tw.raiseProgress);
      tw.group.visible = tw.raiseProgress > 0.04;
      const flash = this.doorFlashTimers.get(tw.id) ?? 0;
      const mesh = tw.group.children[0] as THREE.Mesh | undefined;
      if (mesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        mesh.material.emissiveIntensity = flash > 0 ? 0.95 + 0.35 * Math.sin(this.clockTime * 22) : 0.3;
      }
    }

    // ===== REAL-TIME SHIFTING WALLS COUNTDOWN & ANTI-TRAP =====
    if (!this.shiftLocked && this.shiftingWalls.length > 0) {
      this.shiftTimer -= dt;
      if (this.shiftTimer <= SHIFT_WARN_SEC && !this.shiftWarned) {
        this.shiftWarned = true;
        this.sound.playShiftWarning();
        this.showToast('MAZE SHIFTING!');
      }
      if (this.shiftTimer <= 0) {
        this.shiftTimer = this.mapDef.shiftIntervalSec;
        this.shiftWarned = false;
        this.shiftState = !this.shiftState;
        const rumbleWall = this.shiftingWalls[this.shiftRumbleIdx % Math.max(1, this.shiftingWalls.length)];
        this.shiftRumbleIdx += 1;
        if (rumbleWall) {
          this.sound.playWallShiftRumble(
            rumbleWall.group.position.x,
            this.layout.levels[rumbleWall.level].elevationY + 1.2,
            rumbleWall.group.position.z,
          );
        } else {
          this.sound.playShiftRumble();
        }
        this.hitShake = Math.max(this.hitShake, 0.35);
        for (const sh of this.shiftingWalls) {
          if (sh.lockedOpen) continue;
          sh.closed = !sh.closed;
          // Anti-trap nudge if player stands inside a newly closing wall
          if (sh.closed && sh.level === this.ballLevel) {
            const c = worldToCell(this.ballPos.x, this.ballPos.z, this.layout.size, CELL_SIZE);
            if (c.col === sh.col && c.row === sh.row) {
              const lvlGrid = this.layout.levels[this.ballLevel].grid;
              const dirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
              for (const [dc, dr] of dirs) {
                if (lvlGrid[sh.row + dr]?.[sh.col + dc] === 0) {
                  const safe = cellToWorld(sh.col + dc, sh.row + dr, this.layout.size, CELL_SIZE);
                  this.ballPos.x = safe.x;
                  this.ballPos.z = safe.z;
                  break;
                }
              }
            }
          }
        }
      }
    }
    for (const sh of this.shiftingWalls) {
      const target = sh.closed && !sh.lockedOpen ? 1 : 0;
      sh.progress += (target - sh.progress) * Math.min(1, dt * 5.2);
      sh.group.scale.y = Math.max(0.05, sh.progress);
      sh.group.visible = sh.progress > 0.04;
      sh.mat.emissiveIntensity = this.shiftWarned && !sh.lockedOpen ? 0.5 + 0.35 * Math.sin(this.clockTime * 12) : 0.32;
      if (sh.level === this.ballLevel && sh.closed && !sh.lockedOpen) {
        if (Math.hypot(this.ballPos.x - sh.group.position.x, this.ballPos.z - sh.group.position.z) < CELL_SIZE * 2.4) {
          this.maybeShowTip('shifting_wall');
        }
      }
    }

    // ===== ROTATING 3x3 TURNTABLES =====
    for (const tt of this.turntables) {
      if (tt.debounce > 0) tt.debounce = Math.max(0, tt.debounce - dt);
      if (tt.bounceAnim > 0) tt.bounceAnim = Math.max(0, tt.bounceAnim - dt * 3.8);
      const targetAngle = -tt.rotationSteps * (Math.PI / 2);
      tt.visualAngle += (targetAngle - tt.visualAngle) * Math.min(1, dt * 6.5);
      tt.rotor.rotation.y = tt.visualAngle;
      tt.leverCap.position.y = this.layout.levels[tt.level].elevationY + 0.28 + computeButtonBounceOffset(1 - tt.bounceAnim);
      if (tt.level === this.ballLevel) {
        const d = Math.hypot(this.ballPos.x - tt.leverX, this.ballPos.z - tt.leverZ);
        if (d < CELL_SIZE * 2.4) this.maybeShowTip('turntable');
        considerPrompt(d, CELL_SIZE * 1.4, 'ROLL / TAP USE TO ROTATE', 'ROTATE', { kind: 'turntable', ref: tt });
        if (tt.debounce <= 0 && d < 1.05) {
          this.activateTurntable(tt);
        }
      }
    }

    // ===== MIRAGE WALLS (shimmer seam cue + soft pass-through chime) =====
    for (const mw of this.mirageWalls) {
      if (mw.level !== this.ballLevel) continue;
      mw.shimmerMat.emissiveIntensity = 0.22 + 0.16 * Math.sin(this.clockTime * 4.5);
      const d = Math.hypot(this.ballPos.x - mw.x, this.ballPos.z - mw.z);
      if (d < CELL_SIZE * 2.2) this.maybeShowTip('mirage_wall');
      if (d < 1.35) {
        mw.shimmerMat.opacity = Math.max(0.18, mw.shimmerMat.opacity - dt * 2.5);
        if (!mw.passed) {
          mw.passed = true;
          this.sound.playMirageShimmer();
          this.showToast('Mirage shortcut!');
        }
      } else {
        mw.shimmerMat.opacity = Math.min(0.82, mw.shimmerMat.opacity + dt * 1.2);
      }
    }

    // ===== GLYPH SEQUENCE LOCK =====
    if (this.layout.glyphPuzzle && !this.glyphCompleted) {
      const seq = this.layout.glyphPuzzle.sequence;
      for (const gt of this.glyphTiles) {
        if (gt.debounce > 0) gt.debounce = Math.max(0, gt.debounce - dt);
        if (gt.level !== this.ballLevel || gt.debounce > 0) continue;
        const d = Math.hypot(this.ballPos.x - gt.x, this.ballPos.z - gt.z);
        if (d < CELL_SIZE * 2.5) this.maybeShowTip('glyph_tile');
        if (d < 0.95) {
          gt.debounce = 1.0;
          const res = evaluateGlyphStep(seq, this.glyphProgress, gt.glyph);
          if (res.wrong) {
            this.glyphProgress = 0;
            this.sound.playSoftBounce();
            for (const g2 of this.glyphTiles) {
              g2.lit = false;
              this.setBeaconSolved(g2.beacon, false);
            }
            this.showToast('Wrong rune order — reset!');
          } else {
            this.glyphProgress = res.nextIndex;
            this.lastProgressElapsedSec = this.elapsedSec;
            gt.lit = true;
            this.setBeaconSolved(gt.beacon, true);
            this.sound.playGlyphChime(res.nextIndex - 1);
            this.spawnSparks(gt.x, baseY + 0.4, gt.z, GLYPH_DEFS[gt.glyph].hex, 12);
            if (res.completed) {
              this.glyphCompleted = true;
              this.shiftLocked = true;
              this.sound.playRelicChime();
              this.showToast('Glyph Lock Solved! Walls Stabilized!');
            } else {
              this.showToast(formatSwitchCallout('Glyph Lit', this.glyphProgress, seq.length));
            }
          }
        }
      }
    }

    // ===== LIGHT-BEAM & MIRROR PUZZLES =====
    for (const mp of this.mirrorPuzzles) {
      if (mp.debounce > 0) mp.debounce = Math.max(0, mp.debounce - dt);
      const targetRot = -mp.dirIndex * (Math.PI / 2);
      mp.prismGroup.rotation.y += (targetRot - mp.prismGroup.rotation.y) * Math.min(1, dt * 8);
      if (mp.level === this.ballLevel && !mp.solved) {
        const d = Math.hypot(this.ballPos.x - mp.mirrorX, this.ballPos.z - mp.mirrorZ);
        if (d < CELL_SIZE * 2.5) this.maybeShowTip('mirror_puzzle');
        considerPrompt(d, CELL_SIZE * 1.45, 'ROLL / BUMP TO ROTATE', 'ROTATE', { kind: 'mirror', ref: mp });
        if (mp.debounce <= 0 && d < 1.18) {
          this.rotateMirror(mp);
        }
      }
    }

    // ===== PUSHABLE BLOCK LOCKS =====
    for (const bl of this.blockLocks) {
      if (bl.locked || bl.level !== this.ballLevel) continue;
      const dx = bl.cubeX - this.ballPos.x;
      const dz = bl.cubeZ - this.ballPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < CELL_SIZE * 2.6) this.maybeShowTip('block_lock');
      if (dist < CELL_SIZE * 1.35) {
        considerPrompt(dist, CELL_SIZE * 1.35, 'PUSH ONTO PLATE', 'PUSH', null);
      }
      if (dist < 1.05 && dist > 0.05) {
        const push = 4.2 * dt;
        bl.cubeX += (dx / dist) * push;
        bl.cubeZ += (dz / dist) * push;
        bl.cubeMesh.position.x = bl.cubeX;
        bl.cubeMesh.position.z = bl.cubeZ;
        if (bl.cubeBeacon) {
          bl.cubeBeacon.sprite.position.x = bl.cubeX;
          bl.cubeBeacon.sprite.position.z = bl.cubeZ;
          bl.cubeBeacon.ring.position.x = bl.cubeX;
          bl.cubeBeacon.ring.position.z = bl.cubeZ;
          bl.cubeBeacon.pillar.position.x = bl.cubeX;
          bl.cubeBeacon.pillar.position.z = bl.cubeZ;
        }
      }
      if (Math.hypot(bl.cubeX - bl.plateX, bl.cubeZ - bl.plateZ) < 0.72) {
        bl.locked = true;
        bl.cubeX = bl.plateX;
        bl.cubeZ = bl.plateZ;
        bl.cubeMesh.position.set(bl.plateX, baseY + 0.59, bl.plateZ);
        bl.plateMat.color.setHex(0x34d399);
        bl.plateMat.emissiveIntensity = 0.9;
        this.shiftLocked = true;
        for (const sh of this.shiftingWalls) sh.lockedOpen = true;
        this.setBeaconSolved(bl.cubeBeacon, true);
        this.setBeaconSolved(bl.plateBeacon, true);
        this.setCableActive(bl.cableId, true, true);
        this.sound.playBlockLock();
        this.spawnSparks(bl.plateX, baseY + 0.6, bl.plateZ, 0x34d399, 16);
        this.registerSwitchActivated(bl.id, 'Walls Locked Open', bl.plateX, bl.plateZ);
      }
    }

    // ===== SMART LABYRINTH WARDEN AI & STEALTH COUNTERPLAY =====
    let peakDanger = 0;
    let anyAlerted = false;
    for (const sn of this.sentinels) {
      let fx = sn.axisX;
      let fz = sn.axisZ;

      if (sn.trappedTimer > 0) {
        sn.trappedTimer = Math.max(0, sn.trappedTimer - dt);
        sn.aiState = 'trapped';
        sn.coneMat.color.setHex(0x38bdf8);
        sn.volConeMat.color.setHex(0x38bdf8);
        if (sn.trappedTimer === 0) sn.aiState = 'patrol';
      } else if (sn.aiState === 'investigate') {
        sn.investigateTimer -= dt;
        const tx = sn.targetX - sn.curX;
        const tz = sn.targetZ - sn.curZ;
        const td = Math.hypot(tx, tz);
        if (td > 0.35) {
          fx = tx / td;
          fz = tz / td;
          const stepX = sn.curX + fx * (sn.speed * 2.15) * dt;
          const stepZ = sn.curZ + fz * (sn.speed * 2.15) * dt;
          const nextCell = worldToCell(stepX, stepZ, this.layout.size, CELL_SIZE);
          const blockedByPhase = this.getActiveSolidCells(sn.level).has(coordKey(nextCell.col, nextCell.row, sn.level));
          const blockedByGrid = this.layout.levels[sn.level].grid[nextCell.row]?.[nextCell.col] === 1;
          if (blockedByPhase) {
            sn.trappedTimer = 3.2;
            sn.aiState = 'trapped';
            this.showToast('Warden trapped behind wall!');
          } else if (!blockedByGrid) {
            sn.curX = stepX;
            sn.curZ = stepZ;
          }
        }
        sn.coneMat.color.setHex(0xf59e0b);
        sn.volConeMat.color.setHex(0xf59e0b);
        anyAlerted = true;
        if (sn.investigateTimer <= 0) {
          sn.aiState = 'patrol';
        }
      } else {
        const wave = Math.sin(this.clockTime * sn.speed + sn.phase);
        const vel = Math.cos(this.clockTime * sn.speed + sn.phase);
        sn.curX = sn.originX + sn.axisX * wave * sn.rangeUnits;
        sn.curZ = sn.originZ + sn.axisZ * wave * sn.rangeUnits;
        fx = sn.axisX * (vel >= 0 ? 1 : -1);
        fz = sn.axisZ * (vel >= 0 ? 1 : -1);
        sn.coneMat.color.setHex(0xff5a5f);
        sn.volConeMat.color.setHex(0xff4d6d);
      }

      sn.lookAngle = Math.atan2(-fx, -fz);
      sn.group.position.set(sn.curX, sn.baseY + Math.sin(this.clockTime * 3.5 + sn.phase) * 0.12, sn.curZ);
      sn.group.rotation.y = sn.lookAngle;

      // 3D spatial Warden footsteps
      sn.stepTimer -= dt;
      if (sn.level === this.ballLevel && sn.stepTimer <= 0 && sn.aiState !== 'trapped') {
        sn.stepTimer = sn.aiState === 'investigate' ? 0.52 : 0.88;
        if (Math.hypot(this.ballPos.x - sn.curX, this.ballPos.z - sn.curZ) < 18) {
          this.sound.playWardenFootstep(sn.curX, sn.baseY + 0.5, sn.curZ, sn.aiState === 'investigate');
        }
      }

      if (sn.level === this.ballLevel && sn.aiState !== 'trapped') {
        const dx = this.ballPos.x - sn.curX;
        const dz = this.ballPos.z - sn.curZ;
        const d = Math.hypot(dx, dz);
        const dot = d > 0.1 ? (dx * fx + dz * fz) / d : 0;

        // Check if player's Echo Clone shields the corridor beam between Warden & player
        let echoBlocked = false;
        if (this.echoMode === 'playing' && this.echoCurrentLevel === sn.level) {
          const de = Math.hypot(this.echoCurrentPos.x - sn.curX, this.echoCurrentPos.z - sn.curZ);
          if (de < d && de < 2.8) echoBlocked = true;
        }

        if (!echoBlocked) {
          const danger = computeWardenDangerIntensity(d, dot, 8.8);
          if (danger > peakDanger) peakDanger = danger;
          if (this.invulnTimer <= 0 && d < 2.85 && d > 0.1 && dot > 0.68) {
            sn.aiState = 'alert';
            this.sound.playSentinelAlert();
            this.handleHazardHit();
            return;
          }
          if (d < CELL_SIZE * 2.8) this.maybeShowTip('warden_stealth');
        }
      }
    }
    this.wardenDanger += (peakDanger - this.wardenDanger) * Math.min(1, dt * 6.5);
    this.wardenAlerted = anyAlerted;
    if (this.wardenDanger > 0.2) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.45, 1.15 - this.wardenDanger * 0.65);
        this.sound.playWardenHeartbeat(this.wardenDanger);
      }
    } else {
      this.heartbeatTimer = 0.2;
    }

    // Timed Gates
    let activeCountdown: number | null = null;
    for (const tg of this.timedGates) {
      if (tg.bounceAnim > 0) tg.bounceAnim = Math.max(0, tg.bounceAnim - dt * 3.8);
      if (tg.level === this.ballLevel) {
        const d = Math.hypot(this.ballPos.x - tg.switchX, this.ballPos.z - tg.switchZ);
        if (d < CELL_SIZE * 2.4) this.maybeShowTip('timed_gate');
        if (tg.remainingSec <= 0) {
          considerPrompt(d, CELL_SIZE * 1.35, 'STEP / TAP USE TO OPEN', 'OPEN', { kind: 'timed', ref: tg });
        }
        if (d < 1.05) {
          this.activateTimedGate(tg);
        }
      }
      if (tg.remainingSec > 0) {
        tg.remainingSec = Math.max(0, tg.remainingSec - dt);
        tg.barsGroup.scale.y = 0.08;
        tg.barsGroup.visible = false;
        tg.switchCap.position.y = this.layout.levels[tg.level].elevationY + 0.16 + computeButtonBounceOffset(1 - tg.bounceAnim);
        if (activeCountdown === null || tg.remainingSec < activeCountdown) activeCountdown = tg.remainingSec;
        const sec = Math.ceil(tg.remainingSec);
        if (sec <= 3 && sec !== this.lastTickSecond) {
          this.lastTickSecond = sec;
          this.sound.playTimerTick(true);
        }
      } else {
        tg.barsGroup.scale.y = 1;
        tg.barsGroup.visible = true;
        tg.switchCap.position.y = this.layout.levels[tg.level].elevationY + 0.28;
        this.setCableActive(tg.cableId, false, false);
        this.setBeaconSolved(tg.beacon, false);
      }
    }
    if (activeCountdown === null) this.lastTickSecond = -1;

    // Secret Lever Walls
    for (const sw of this.secretWalls) {
      if (!sw.opened && sw.level === this.ballLevel) {
        const d = Math.hypot(this.ballPos.x - sw.leverX, this.ballPos.z - sw.leverZ);
        if (d < CELL_SIZE * 2.4) this.maybeShowTip('secret_lever');
        considerPrompt(d, CELL_SIZE * 1.45, 'ROLL / TAP USE TO PULL LEVER', 'PULL', { kind: 'secret', ref: sw });
        if (d < 1.15) {
          this.activateSecretLever(sw);
        }
      }
      if (sw.opened) {
        sw.openProgress = Math.min(1, sw.openProgress + dt * 2.2);
        sw.wallGroup.position.y = this.layout.levels[sw.level].elevationY - sw.openProgress * (this.mapDef.wallHeight + 0.1);
        sw.handle.rotation.z = 0.42 - sw.openProgress * 0.84;
      }
    }

    this.interactPrompt = nextPrompt;
    this.interactLabel = nextLabel;
    this.activeInteractTarget = nextTarget;

    // Teleporters
    if (this.teleportCooldown <= 0) {
      for (const tp of this.teleporters) {
        if (tp.level !== this.ballLevel) continue;
        if (Math.hypot(this.ballPos.x - tp.x, this.ballPos.z - tp.z) < 0.88) {
          const dest = cellToWorld(tp.destCol, tp.destRow, this.layout.size, CELL_SIZE);
          this.ballLevel = tp.destLevel;
          this.ballPos.set(dest.x, this.layout.levels[tp.destLevel].elevationY + BALL_RADIUS + 0.1, dest.z);
          this.teleportCooldown = 1.6;
          this.warpFlash = 1.0;
          this.fovKick = Math.max(this.fovKick, 15.0);
          this.syncLevelVisibility();
          this.sound.playPortalArchWhoosh();
          this.maybeShowTip('portal_arch');
          this.spawnSparks(dest.x, this.ballPos.y, dest.z, TELEPORTER_COLORS[tp.pairId % TELEPORTER_COLORS.length].hex, 14);
          this.showToast('Warped!');
          break;
        }
      }
    }

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (cp.activated || cp.level !== this.ballLevel) continue;
      if (Math.hypot(this.ballPos.x - cp.x, this.ballPos.z - cp.z) < 1.15) {
        cp.activated = true;
        this.checkpointsHit += 1;
        this.respawnPos.set(cp.x, cp.y + BALL_RADIUS, cp.z);
        this.respawnLevel = cp.level;
        cp.beaconMat.color.setHex(0x10b981);
        cp.beaconMat.emissive.setHex(0x10b981);
        cp.beaconMat.emissiveIntensity = 0.88;
        this.sound.playCheckpointChime();
        this.spawnSparks(cp.x, cp.y + 0.7, cp.z, 0x34d399, 12);
        this.showToast('Checkpoint saved!');
      }
    }

    // Springs
    for (const sp of this.springs) {
      if (sp.bounceAnim > 0) {
        sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 4);
        sp.topPlate.position.y = sp.y + 0.3 + Math.sin(sp.bounceAnim * Math.PI) * 0.45;
      }
      if (sp.level === this.ballLevel && Math.hypot(this.ballPos.x - sp.x, this.ballPos.z - sp.z) < 0.92) {
        const dest = cellToWorld(sp.targetCol, sp.targetRow, this.layout.size, CELL_SIZE);
        this.springAnim = {
          active: true,
          t: 0,
          from: this.ballPos.clone(),
          to: new THREE.Vector3(dest.x, this.layout.levels[sp.targetLevel].elevationY + BALL_RADIUS, dest.z),
          toLevel: sp.targetLevel,
        };
        sp.bounceAnim = 1;
        this.sound.playBoing(1.25);
        this.showToast('Boing!');
        return;
      }
    }

    // Brass Lifts (Attic Clockwork)
    if (this.liftCooldown <= 0 && !this.liftAnim.active) {
      for (const rp of this.ramps) {
        if (Math.hypot(this.ballPos.x - rp.x, this.ballPos.z - rp.z) < 0.95) {
          const goingUp = this.ballLevel === 0;
          this.liftAnim = {
            active: true,
            t: 0,
            fromY: goingUp ? rp.lowY : rp.highY,
            toY: goingUp ? rp.highY : rp.lowY,
            toLevel: goingUp ? 1 : 0,
            x: rp.x,
            z: rp.z,
          };
          this.sound.playSlideWhoosh();
          return;
        }
      }
    }

    // Hazards
    for (const h of this.hazards) {
      const wave = Math.sin(this.clockTime * h.speed + h.phase);
      if (h.kind === 'sweeper') {
        h.curX = h.originX + h.axisX * wave * h.rangeUnits;
        h.curZ = h.originZ + h.axisZ * wave * h.rangeUnits;
        h.group.position.set(h.curX, h.baseY, h.curZ);
        h.group.rotation.y = Math.atan2(h.axisX, h.axisZ);
      } else if (h.kind === 'bumper') {
        const up = wave > -0.25 ? 1 : 0.14;
        h.active = up > 0.5;
        h.group.scale.y = up;
        h.curX = h.originX;
        h.curZ = h.originZ;
      } else {
        const slide = wave > 0.1 ? 1 : 0;
        h.curX = h.originX + h.axisX * slide * CELL_SIZE * 0.65;
        h.curZ = h.originZ + h.axisZ * slide * CELL_SIZE * 0.65;
        h.group.position.x += (h.curX - h.group.position.x) * Math.min(1, dt * 6);
        h.group.position.z += (h.curZ - h.group.position.z) * Math.min(1, dt * 6);
        h.curX = h.group.position.x;
        h.curZ = h.group.position.z;
      }

      if (h.level === this.ballLevel && h.active && this.invulnTimer <= 0 && this.ballPos.y - baseY < 1.55) {
        const hitDist = h.kind === 'slider_wall' ? 1.45 : h.kind === 'bumper' ? 1.15 : 1.18;
        if (Math.hypot(this.ballPos.x - h.curX, this.ballPos.z - h.curZ) < hitDist) {
          this.handleHazardHit();
          return;
        }
      }
    }

    // Turnstiles
    for (const ts of this.turnstiles) {
      ts.angle += ts.speed * dt;
      ts.rotor.rotation.y = ts.angle;
      if (ts.level !== this.ballLevel) continue;
      const dx = this.ballPos.x - ts.x;
      const dz = this.ballPos.z - ts.z;
      const d = Math.hypot(dx, dz);
      if (d < CELL_SIZE * 0.55) {
        const ca = Math.cos(ts.angle);
        const sa = Math.sin(ts.angle);
        const projA = Math.abs(-dx * sa + dz * ca);
        const projB = Math.abs(dx * ca + dz * sa);
        if ((projA < 0.58 || projB < 0.58) && d > 0.25) {
          this.ballVel.x += (-dz / d) * ts.speed * 4.2 * dt;
          this.ballVel.z += (dx / d) * ts.speed * 4.2 * dt;
        }
      }
    }

    // Exit Portal win check
    const ex = cellToWorld(this.layout.exit.col, this.layout.exit.row, this.layout.size, CELL_SIZE);
    if (this.ballLevel === this.layout.exit.level && Math.hypot(this.ballPos.x - ex.x, this.ballPos.z - ex.z) < 1.45) {
      if (this.collectedKeys.size >= this.mapDef.requiredKeys.length) {
        this.completeVictory();
      } else {
        const missing = this.mapDef.requiredKeys.length - this.collectedKeys.size;
        if (this.toastTimer <= 0.1) {
          this.showToast(`Need ${missing} more key${missing > 1 ? 's' : ''}!`);
        }
      }
    }
  }

  private handleHazardHit(): void {
    this.hitShake = 0.65;
    this.invulnTimer = 1.25;
    this.sound.playBumpLoseToy();
    this.spawnSparks(this.ballPos.x, this.ballPos.y, this.ballPos.z, 0xff5a5f, 16);
    this.ballPos.copy(this.respawnPos);
    this.ballLevel = this.respawnLevel;
    this.ballVel.set(0, 0, 0);
    this.syncLevelVisibility();
    this.showToast('Oops! Back to checkpoint');
    this.emitHud();
  }

  private completeVictory(): void {
    if (this.victorySent) return;
    this.victorySent = true;
    this.phase = 'victory';
    this.starsEarned = computeMazeStars(
      this.elapsedSec,
      this.mapDef.parTimeSec,
      this.mapDef.twoStarTimeSec,
      this.hintsUsed,
    );
    const rank = computeMazeRank(
      this.elapsedSec,
      this.mapDef.parTimeSec,
      this.mapDef.twoStarTimeSec,
      this.hintsUsed,
    );
    const ghostSamples = downsampleGhostSamples(this.currentRunGhost, 180);
    this.sound.playVictory();
    this.spawnSparks(this.ballPos.x, this.ballPos.y + 0.5, this.ballPos.z, 0xffd129, 28);
    this.spawnSparks(this.ballPos.x, this.ballPos.y + 0.7, this.ballPos.z, 0x72efdd, 20);
    this.syncBodyState();
    this.emitHud();
    this.callbacks.onVictory({
      mapIndex: this.mapDef.index,
      seed: this.layout.seed,
      elapsedSec: this.elapsedSec,
      stars: this.starsEarned,
      rank,
      hintsUsed: this.hintsUsed,
      isNewBest: false,
      ghostSamples,
    });
  }

  private syncBallVisual(): void {
    this.ballGroup.position.copy(this.ballPos);
    // Hide own ball in FPP so camera sits cleanly inside at eye level
    const blinkVisible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 14) % 2 === 0;
    this.ballGroup.visible = this.cameraMode === 'tpp' && blinkVisible;
    const baseY = this.layout.levels[this.ballLevel].elevationY;
    const h = Math.max(0, this.ballPos.y - BALL_RADIUS - baseY);
    this.ballShadow.visible = this.cameraMode === 'tpp';
    this.ballShadow.position.set(this.ballPos.x, baseY + 0.025, this.ballPos.z);
    this.ballShadow.scale.setScalar(Math.max(0.35, 1 - h * 0.14));
  }

  private syncHeadlamp(): void {
    const atm = resolveMazeThemeAtmosphere(this.textureTheme, this.mapDef);
    const isDim =
      this.textureTheme === 'neon' ||
      this.mapDef.id === 'attic_clockwork' ||
      this.mapDef.id === 'blanket_fort';
    this.headlampLight.color.setHex(
      this.textureTheme === 'neon' ? 0x99f6ff : 0xffe1a8,
    );
    if (!isDim) {
      this.headlampLight.intensity = 2.4;
    } else {
      const flicker = 1 + 0.06 * Math.sin(this.clockTime * 9.7);
      const base = this.textureTheme === 'neon'
        ? 5.2
        : this.mapDef.id === 'attic_clockwork'
          ? 16
          : 9.5;
      this.headlampLight.intensity = (base + atm.headlampBoost) * flicker;
    }
    const yaw = this.ballYaw + this.freeYawOffset;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    this.headlampLight.position.set(this.ballPos.x + fx * 1.4, this.ballPos.y + 0.85, this.ballPos.z + fz * 1.4);
  }

  /**
   * Low, atmospheric inside-corridor showcase camera for the Title Screen (zero top-down cheating!).
   */
  private updateCorridorTitleCamera(): void {
    const yaw = this.layout.spawnFacingYaw + Math.sin(this.clockTime * 0.35) * 0.22;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const baseY = this.layout.levels[this.layout.spawn.level].elevationY;
    this.camera.position.set(
      this.ballPos.x - fx * 0.45,
      baseY + 1.25 + Math.sin(this.clockTime * 0.6) * 0.08,
      this.ballPos.z - fz * 0.45,
    );
    this.camera.lookAt(
      this.ballPos.x + fx * 6.5,
      baseY + 1.15,
      this.ballPos.z + fz * 6.5,
    );
  }

  /**
   * Clamps a desired camera offset ray strictly INSIDE maze walls so neither FPP nor Close TPP ever clips outside.
   */
  private clampPointInsideMaze(origin: THREE.Vector3, desired: THREE.Vector3): THREE.Vector3 {
    const grid = this.layout.levels[this.ballLevel].grid;
    const solid = this.getActiveSolidCells(this.ballLevel);
    const steps = 16;
    const margin = 0.38;
    const size = this.layout.size;
    let safeX = origin.x;
    let safeZ = origin.z;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = origin.x + (desired.x - origin.x) * t;
      const pz = origin.z + (desired.z - origin.z) * t;
      const c = worldToCell(px, pz, size, CELL_SIZE);
      const isSolid =
        c.col < 0 ||
        c.col >= size ||
        c.row < 0 ||
        c.row >= size ||
        grid[c.row][c.col] === 1 ||
        solid.has(coordKey(c.col, c.row, this.ballLevel));
      if (isSolid) {
        // Pull slightly back toward origin so wall face never clips lens
        const pull = Math.max(0, t - margin / Math.max(0.5, origin.distanceTo(desired)));
        safeX = origin.x + (desired.x - origin.x) * pull;
        safeZ = origin.z + (desired.z - origin.z) * pull;
        break;
      }
      safeX = px;
      safeZ = pz;
    }

    desired.x = safeX;
    desired.z = safeZ;
    return desired;
  }

  private computeDesiredCamera(outCam: THREE.Vector3, outLook: THREE.Vector3): void {
    const yaw = this.ballYaw + this.freeYawOffset;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const baseY = this.layout.levels[this.ballLevel].elevationY;
    const speed = Math.hypot(this.ballVel.x, this.ballVel.z);

    if (this.cameraMode === 'fpp') {
      // First-Person View right at eye-level inside towering corridors
      const bobY = this.headBobEnabled && this.grounded ? Math.sin(this.bobPhase * 2) * Math.min(0.065, speed * 0.0065) : 0;
      const bobX = this.headBobEnabled && this.grounded ? Math.cos(this.bobPhase) * Math.min(0.032, speed * 0.0032) : 0;
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      const eyeY = this.ballPos.y + 0.56 + bobY;
      outCam.set(this.ballPos.x + rx * bobX, eyeY, this.ballPos.z + rz * bobX);
      const pitchY = Math.sin(this.freePitch) * 6.0;
      outLook.set(outCam.x + fx * 6.0, eyeY + pitchY, outCam.z + fz * 6.0);
    } else {
      // Close TPP: tight low behind-ball chase camera strictly BELOW maze wall tops, framing full ball clearly above HUD
      const dist = 3.15;
      const maxSafeHeight = baseY + this.mapDef.wallHeight - 0.85;
      const desiredY = Math.min(maxSafeHeight, this.ballPos.y + 1.5 + this.freePitch * 1.1);
      this.tmpPtA.set(this.ballPos.x, this.ballPos.y + 0.45, this.ballPos.z);
      this.tmpPtB.set(this.ballPos.x - fx * dist, desiredY, this.ballPos.z - fz * dist);
      this.clampPointInsideMaze(this.tmpPtA, this.tmpPtB);
      outCam.copy(this.tmpPtB);
      outLook.set(
        this.ballPos.x + fx * 2.4,
        this.ballPos.y + 0.3 + Math.sin(this.freePitch) * 1.6,
        this.ballPos.z + fz * 2.4,
      );
    }
  }

  private snapCameraImmediate(): void {
    this.computeDesiredCamera(this.camTarget, this.lookTarget);
    this.camera.position.copy(this.camTarget);
    this.camera.lookAt(this.lookTarget);
  }

  private updateActiveCamera(dt: number): void {
    this.computeDesiredCamera(this.camTarget, this.lookTarget);
    // Snappier follow in FPP so turning never lags behind player input
    const smooth = this.cameraMode === 'fpp' ? 1 - Math.exp(-22 * dt) : 1 - Math.exp(-12 * dt);
    this.camera.position.lerp(this.camTarget, smooth);

    if (this.hitShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.hitShake * 0.25;
      this.camera.position.y += (Math.random() - 0.5) * this.hitShake * 0.18;
    }

    this.camera.lookAt(this.lookTarget);
  }

  private emitHud(): void {
    let timedCountdown: number | null = null;
    for (const tg of this.timedGates) {
      if (tg.remainingSec > 0 && (timedCountdown === null || tg.remainingSec < timedCountdown)) {
        timedCountdown = tg.remainingSec;
      }
    }
    const nextChalk = CHALK_MARKERS[this.chalkCycleIndex % CHALK_MARKERS.length];
    this.callbacks.onHudUpdate({
      phase: this.phase,
      cameraMode: this.cameraMode,
      headBob: this.headBobEnabled,
      mapIndex: this.mapDef.index,
      mapId: this.mapDef.id,
      mapName: this.mapDef.name,
      mapShortName: this.mapDef.shortName,
      gridSize: this.layout.size,
      seed: this.layout.seed,
      elapsedSec: this.elapsedSec,
      keysCollected: Array.from(this.collectedKeys),
      requiredKeys: this.mapDef.requiredKeys,
      checkpointIndex: this.checkpointsHit,
      totalCheckpoints: this.layout.totalCheckpoints,
      currentLevel: this.ballLevel + 1,
      totalLevels: this.mapDef.levels,
      hintsRemaining: this.hintsRemaining,
      hintsUsed: this.hintsUsed,
      fireflyActive: this.firefly.active,
      chalkCount: this.chalkMarkers.length,
      nextChalkLabel: nextChalk.label,
      nextChalkCss: nextChalk.css,
      timedGateCountdown: timedCountdown,
      toggleState: this.toggleState,
      dashCooldownPct: this.dashCooldown / DASH_COOLDOWN,
      jumpReady: this.grounded || this.coyoteTimer > 0,
      muted: this.sound.muted,
      sfxEnabled: this.sound.sfxEnabled,
      sfxVolume: this.sound.sfxVolume,
      qualityMode: this.qualityMode,
      textureTheme: this.textureTheme,
      starsEarned: this.starsEarned,
      isNewBest: this.isNewBest,
      toastText: this.toastText,
      toastKey: this.toastKey,
      shiftCountdownSec: Math.max(0, this.shiftTimer),
      shiftIntervalSec: this.mapDef.shiftIntervalSec,
      shiftWarning: !this.shiftLocked && this.shiftTimer <= SHIFT_WARN_SEC,
      shiftLocked: this.shiftLocked,
      glyphProgress: this.glyphProgress,
      glyphTotal: this.layout.glyphPuzzle ? this.layout.glyphPuzzle.sequence.length : 0,
      glyphSequence: this.layout.glyphPuzzle ? this.layout.glyphPuzzle.sequence : [],
      mirrorSolved: this.mirrorPuzzles.length > 0 && this.mirrorPuzzles.every((m) => m.solved),
      hasMirrorPuzzle: this.mirrorPuzzles.length > 0,
      interactPrompt: this.interactPrompt,
      interactLabel: this.interactLabel,
      activeTip: this.activeTip,
      activeTipKey: this.activeTipKey,
      hintPulse: shouldPulseHintButton(
        this.elapsedSec - this.lastProgressElapsedSec,
        this.hintsRemaining,
        this.firefly.active,
      ),
      echoUnlocked: isEchoUnlocked(this.mapDef.index),
      echoMode: this.echoMode,
      echoPct:
        this.echoMode === 'recording'
          ? Math.min(1, this.echoTimer / ECHO_DURATION_SEC)
          : this.echoMode === 'playing'
            ? Math.max(0, 1 - this.echoTimer / Math.max(0.1, this.echoSamples[this.echoSamples.length - 1]?.t ?? 1))
            : 0,
      hasWardens: this.sentinels.length > 0,
      bellCooldownPct: this.decoyCooldown / DECOY_BELL_COOLDOWN_SEC,
      bellActive: this.decoyActive,
      wardenDanger: this.wardenDanger,
      wardenAlerted: this.wardenAlerted,
      warpFlash: this.warpFlash,
      showPbGhost: this.showPbGhost,
      hasPbGhost: Boolean(this.pbGhostsByMap[this.mapDef.id]?.length),
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const hasFence = typeof gl.fenceSync === 'function';
      const sync = hasFence ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) gl.flush();
      const poll = () => {
        if (this.disposed) return;
        if (sync && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
          window.setTimeout(poll, 24);
          return;
        }
        if (sync) gl.deleteSync(sync);
        window.setTimeout(() => this.tick(), 80);
      };
      window.setTimeout(poll, 16);
    } else {
      this.rafId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.stepSimulation(dt);
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextTick();
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sound.unlock();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keyState.add(e.code);

    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
    } else if (e.code === 'Space') {
      this.triggerJump();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.triggerDash();
    } else if (e.code === 'KeyH') {
      this.triggerFireflyHint();
    } else if (e.code === 'KeyC') {
      if (this.phase === 'playing' || this.phase === 'paused') this.toggleCameraMode();
    } else if (e.code === 'KeyB') {
      this.dropChalkMarker();
    } else if (e.code === 'KeyE') {
      if (this.activeInteractTarget) this.triggerInteract();
      else this.toggleEchoRecord();
    } else if (e.code === 'KeyQ') {
      this.dropDecoyBell();
    } else if (e.code === 'KeyR' && this.phase === 'playing') {
      this.resetToCheckpoint();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keyState.delete(e.code);
  };

  private onBlur = (): void => {
    this.keyState.clear();
    this.joystickVec.set(0, 0);
    this.draggingLook = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden && this.phase === 'playing') {
      this.setPaused(true);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.draggingLook = true;
    this.lookPointerId = e.pointerId;
    this.lookLastX = e.clientX;
    this.lookLastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.draggingLook || this.lookPointerId !== e.pointerId) return;
    const dx = e.clientX - this.lookLastX;
    const dy = e.clientY - this.lookLastY;
    this.lookLastX = e.clientX;
    this.lookLastY = e.clientY;
    this.freeYawOffset -= dx * 0.0062;
    this.freePitch = Math.max(-0.38, Math.min(0.42, this.freePitch - dy * 0.0038));
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.lookPointerId === e.pointerId) {
      this.draggingLook = false;
      this.lookPointerId = null;
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.showToast('Graphics paused — recovering…');
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.rebuildWorld();
    this.showToast('Graphics restored!');
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.clearWorld();
    this.cableTexture.dispose();
    this.dustTex.dispose();
    this.glassDeckTex.dispose();
    this.sharedSparkGeo.dispose();
    this.sharedRippleGeo.dispose();
    for (const sp of this.sparks) sp.mat.dispose();
    for (const ct of this.chalkTextures) ct.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.ballShadow.geometry.dispose();
    (this.ballShadow.material as THREE.Material).dispose();
    this.envTarget.dispose();
    this.pmremGenerator.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
