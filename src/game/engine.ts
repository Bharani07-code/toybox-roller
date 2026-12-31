import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BALL_FORM_META,
  CAMERA_MODES,
  CAMPAIGN_LEVELS,
  CAPSULE_COST,
  COLORS,
  COMBO_WINDOW,
  DIFFICULTIES,
  EMOTES,
  ENDLESS_MAX_RADIUS,
  FEVER_DURATION,
  GAME_MODES,
  MAGNET_DURATION,
  MAX_HINTS,
  MAX_RADIUS,
  MISSIONS_POOL,
  MUTATORS,
  OVERFLOW_DURATION,
  PALETTE,
  STAGES,
  START_RADIUS,
  TIER1_TYPES,
  TIER2_RADIUS,
  TIER2_TYPES,
  TIER3_RADIUS,
  TIER3_TYPES,
  TIER4_RADIUS,
  TIME_OF_DAY_META,
  TINY_START_RADIUS,
  ZONE_META,
  type BallFormId,
  type BallSkinId,
  type CampaignLevelDef,
  type DifficultyPreset,
  type EmoteId,
  type GameModeId,
  type GamePhase,
  type GhostSample,
  type MutatorId,
  type PuzzleKeyColor,
  type RankGrade,
  type SandboxItemDef,
  type SandboxItemKind,
  type SaveData,
  type SeasonId,
  type StageId,
  type TimeOfDayId,
  type TimeOfDayPref,
  type ToyType,
  type TrailId,
  type ZoneId,
} from './config';
import { SoundFX } from './audio';
import { buildPlayroomArena, type BuiltArena } from './arenaBuilder';
import { MaterialLibrary } from './materials';
import { MultiplayerManager, type OnlineModeId, type RemotePlayerState, type RoomStartPayload } from './multiplayer';
import { DefaultPlatformBridge, type PlatformBridge } from './platformBridge';
import {
  blendYawToward,
  computeRank,
  createSeededRng,
  encodeSandboxCode,
  getDailySeed,
  hashString,
  normalizeSave,
  rollPrizeCapsule,
  sampleGhostAt,
  sumTotalStars,
  type CapsuleReward,
} from './progression';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { buildBossToyMesh, buildToyMesh, ToyGeometryPool } from './toyFactory';
import {
  buildCupTowerOffsets,
  buildDominoLinePoints,
  buildPyramidOffsets,
  canSmashFort,
  clampCameraToArena,
  computeStars,
  createWorldLayout,
  getZoneAt,
  pickZoneSpawn,
  resolveCircleVsRect,
  sampleGround,
  sampleSlidePoint,
  sampleSurfaceAt,
  SpatialGrid,
  type SlideDef,
  type WorldLayout,
} from './worldLayout';
import {
  buildPuzzleMapLayout,
  computePuzzleMastery,
  getPuzzleArenaSize,
  type PuzzleMapLayout,
} from './puzzleLayout';
import { PuzzleWorldManager, type PuzzleStepCallbacks } from './puzzleWorld';

export interface LeaderboardEntry {
  id: string;
  name: string;
  color: string;
  score: number;
  isSelf: boolean;
  isLeader: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameModeId;
  diffIdx: number;
  tier: number;
  collectedGoal: number;
  totalGoal: number;
  totalRolled: number;
  targetPct: number;
  elapsed: number;
  timeRemaining: number | null;
  hintsLeft: number;
  combo: number;
  maxCombo: number;
  feverPct: number;
  feverActive: boolean;
  magnetRemaining: number;
  dashCharge: number;
  overflowActive: boolean;
  camShort: string;
  muted: boolean;
  zoneId: ZoneId;
  fortSmashed: boolean;
  topActive: boolean;
  radiusMeters: number;
  victoryStars: number;
  victoryPct: number;
  victoryRank: RankGrade;
  coinsEarned: number;
  failedTimeout: boolean;
  // v4–v6 fields
  stageId: StageId;
  seasonId: SeasonId;
  timeOfDay: TimeOfDayId;
  mutatorId: MutatorId;
  campaignLevel: number | null;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossActive: boolean;
  activeForm: BallFormId;
  formRemaining: number;
  formChargeType: Exclude<BallFormId, 'none'> | null;
  formChargeCount: number;
  photoMode: boolean;
  recording: boolean;
  clipReady: boolean;
  brawlP1Score: number;
  brawlP2Score: number;
  brawlP1Tier: number;
  brawlP2Tier: number;
  brawlWinner: 'p1' | 'p2' | 'tie' | null;
  onlineActive: boolean;
  onlineMode: OnlineModeId;
  onlineCode: string;
  onlineStatus: string;
  onlinePlayers: RemotePlayerState[];
  onlineLeaderboard: LeaderboardEntry[];
  sandboxSelectedKind: SandboxItemKind;
  sandboxCount: number;
  hudScale: number;
  reducedShake: boolean;
  musicVolume: number;
  hapticsEnabled: boolean;
  // v7 Puzzle Mode & Quality fields
  puzzleActive: boolean;
  puzzleSwitchesDone: number;
  puzzleSwitchesTotal: number;
  puzzleHeldKeys: PuzzleKeyColor[];
  puzzleRelicsFound: number;
  puzzleRelicsTotal: number;
  puzzleOnShrinkPad: boolean;
  puzzleHintStage: number;
  puzzleChamberName: string;
  puzzleVaultOpen: boolean;
  puzzleGateTimer: number | null;
  puzzleMandatoryRelics: boolean;
  qualityMode: 'high' | 'low';
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onToast: (msg: string, durationMs?: number) => void;
  onZoneChange: (zoneId: ZoneId) => void;
  onVictoryReady: (snap: HudSnapshot) => void;
  onSaveChange: (save: SaveData) => void;
}

interface ToyEntity {
  id: string;
  type: ToyType;
  tier: number;
  mesh: THREE.Group;
  shadowMesh: THREE.Mesh;
  auraRing?: THREE.Mesh;
  pos: THREE.Vector3;
  baseY: number;
  reqRadius: number;
  growth: number;
  hitRadius: number;
  collected: boolean;
  isBonus: boolean;
  isGolden: boolean;
  bobPhase: number;
  magnetPulling: boolean;
  // v5 AI / Destructible extensions
  aiKind?: 'flee_frog' | 'flee_mouse' | 'flee_bug' | 'splitter' | 'aerial_heli' | 'aerial_plane' | 'domino';
  aiVel?: THREE.Vector3;
  aiPhase?: number;
  dominoFallen?: boolean;
  dominoChainId?: number;
  dominoIndex?: number;
  dominoFallAngle?: number;
  dominoDirX?: number;
  dominoDirZ?: number;
}

interface PatrolEntity {
  kind: 'wind_up_robot' | 'rc_car' | 'roomba';
  mesh: THREE.Group;
  shadowMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  baseSpeed: number;
  radius: number;
  reqRadius: number;
  hitRadius: number;
  growth: number;
  collected: boolean;
  stealCooldown: number;
  stolenToys: ToyEntity[];
}

interface BumperEntity {
  mesh: THREE.Group;
  shadowMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  pulse: number;
  collected: boolean;
  roaming: boolean;
}

interface FloatingPopup {
  text: string;
  color: string;
  worldPos: THREE.Vector3;
  vy: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  color: THREE.Color;
  scale: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'confetti' | 'dust' | 'spark';
}

const PARTICLE_POOL_SIZE = 260;

export function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ToyboxEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private popupCanvas: HTMLCanvasElement | null = null;
  private popupCtx: CanvasRenderingContext2D | null = null;

  public readonly sfx = new SoundFX();
  public readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private textures: ProceduralTextures;
  private mats: MaterialLibrary;
  private toyGeos: ToyGeometryPool;

  private arenaGroup = new THREE.Group();
  private toysGroup = new THREE.Group();
  private shadowsGroup = new THREE.Group();
  private bumpersGroup = new THREE.Group();
  private patrolsGroup = new THREE.Group();
  private sandboxGroup = new THREE.Group();
  private remotesGroup = new THREE.Group();
  private bossGroup = new THREE.Group();
  private builtArena: BuiltArena | null = null;
  private hemiLight: THREE.HemisphereLight;
  private bridge: PlatformBridge;
  public readonly mp = new MultiplayerManager();

  // Player hierarchy
  private playerRoot = new THREE.Group();
  private ballRollPivot = new THREE.Group();
  private ballCore = new THREE.Group();
  private stuckToysPivot = new THREE.Group();
  private ballShellMesh: THREE.Mesh;
  private ballAccent1: THREE.Mesh;
  private ballAccent2: THREE.Mesh;
  private ballPole1: THREE.Mesh;
  private ballPole2: THREE.Mesh;
  private playerShadow: THREE.Mesh;
  private tierAuraMesh: THREE.Mesh;
  private tierAuraMat: THREE.MeshBasicMaterial;
  private chargeRingMesh: THREE.Mesh;
  private chargeRingMat: THREE.MeshBasicMaterial;
  private ghostBallMesh: THREE.Mesh;
  private playerContactGeo: THREE.PlaneGeometry;
  private toyShadowMat: THREE.MeshBasicMaterial;

  // Hint beacon, player directional arrow & spinning top
  private hintBeacon = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private beaconArrow: THREE.Mesh;
  private playerHintArrow = new THREE.Group();
  private toySpatialGrid = new SpatialGrid<ToyEntity>(9);
  private spatialScratch: ToyEntity[] = [];
  private spinningTopObj: THREE.Group;
  private spinningTopAura?: THREE.Mesh;

  // Pooled particle InstancedMesh
  private particleInstanced: THREE.InstancedMesh;
  private particlePool: ParticleItem[] = [];
  private particleCursor = 0;

  // World-space floating popups (drawn smoothly on lightweight 2D canvas overlay)
  private popups: FloatingPopup[] = [];

  // Math temporaries
  private _tmpV = new THREE.Vector3();
  private _tmpV2 = new THREE.Vector3();
  private _projV = new THREE.Vector3();
  private _rollAxis = new THREE.Vector3();
  private _rollQuat = new THREE.Quaternion();
  private _invQ = new THREE.Quaternion();
  private _euler = new THREE.Euler();
  private _mat4 = new THREE.Matrix4();
  private _scaleV = new THREE.Vector3();
  private _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // Input state
  private keys = new Set<string>();
  private joyVec = new THREE.Vector2();
  private dragging = false;
  private dragPtrId: number | null = null;
  private introActive = false;
  private lastPtrX = 0;
  private lastPtrY = 0;
  private freeLookCooldown = 0;

  // Persistent Save Data (v3)
  private save: SaveData;

  // Core game state
  private phase: GamePhase = 'title';
  private mode: GameModeId = 'puzzle';
  private selectedDiffIdx = 1;
  private preset: DifficultyPreset = DIFFICULTIES[1];
  private layout: WorldLayout = createWorldLayout(getPuzzleArenaSize(1));
  private puzzleLayout: PuzzleMapLayout | null = null;
  private puzzleWorld!: PuzzleWorldManager;
  private actionHeld = false;
  private switchCamTimer = 0;
  private switchCamDuration = 1.15;
  private switchCamTarget = new THREE.Vector3();
  private qualityMode: 'high' | 'low' = 'high';
  private rng: () => number = Math.random;

  private radius = START_RADIUS;
  private targetRadius = START_RADIUS;
  private tier = 1;
  private pos = new THREE.Vector3(0, 0, 0);
  private vel = new THREE.Vector3(0, 0, 0);
  private headingYaw = 0;
  private grounded = true;
  private groundY = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private jumpHeld = false;
  private squashAmt = 0;
  private squashVel = 0;
  private bumpCooldown = 0;
  private padCooldown = 0;
  private fortWarnCooldown = 0;
  private fortSmashed = false;
  private hitstopTimer = 0;
  private trauma = 0;
  private tierAuraTimer = 0;
  private dustSpawnAccum = 0;
  private sparkSpawnAccum = 0;
  private victorySlowMoTimer = 0;
  private victoryDelayTimer = 0;
  private victoryModalSent = false;
  private failedTimeout = false;
  private swoopTimer = 0;
  private swoopStartPos = new THREE.Vector3();
  private swoopStartTarget = new THREE.Vector3();

  // v2/v3 Mechanics
  private dashHeld = false;
  private dashCharge = 0;
  private dashTickAccum = 0;
  private dashBurstTimer = 0;
  private magnetTimer = 0;
  private feverMeter = 0;
  private feverTimer = 0;
  private feverCountThisRun = 0;
  private overflowTimer = 0;
  private overflowNextAt = 24;
  private overflowSpawnAccum = 0;
  private endlessDropAccum = 0;
  private activeSlide: { slide: SlideDef; t: number } | null = null;
  private slideCooldown = 0;
  private bookStackRolled = false;
  private toyboxRolled = false;
  private rolledBeanbags = new Set<string>();
  private trainCarsRolled = 0;

  // Ghost recording / playback (Time Trial)
  private ghostRecordAccum = 0;
  private currentGhost: GhostSample[] = [];

  // Entities
  private toys: ToyEntity[] = [];
  private stuckRecords: Array<{ mesh: THREE.Group; toy: ToyEntity }> = [];
  private bumpers: BumperEntity[] = [];
  private patrols: PatrolEntity[] = [];
  private collectedGoal = 0;
  private totalGoal = 0;
  private totalRolled = 0;
  private coinsEarnedThisRun = 0;
  private elapsed = 0;
  private timeRemaining: number | null = null;
  private hintsLeft = MAX_HINTS;
  private hintsUsed = 0;
  private hintTarget: ToyEntity | null = null;
  private hintTimer = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private camModeIdx = 0;
  private camYaw = 0;
  private camPitchOffset = 0;
  private titleOrbit = 0;
  private currentZone: ZoneId = 'hub';
  private zoneBannerCooldown = 0;
  private trainPhase = 0;

  private topActive = false;
  private topTimer = 10;
  private topDropTimer = 2.4;
  private topPos = new THREE.Vector3();
  private topVel = new THREE.Vector3();

  private lastPerfTime = 0;
  private elapsedReal = 0;
  private lastHudPush = 0;
  private lastMinimapDraw = -1;
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  // v4–v6 Stage, Campaign, Time-of-Day, Mutator, Form, Boss State
  private activeStageId: StageId = 'playroom';
  private activeSeasonId: SeasonId = 'classic';
  private currentTimeOfDay: TimeOfDayId = 'morning';
  private autoCycleTimer = 0;
  private activeCampaignLevel: CampaignLevelDef | null = null;
  private activeMutator: MutatorId = 'none';
  private customSeed: number | null = null;
  private toySeq = 0;
  private goldenRainAccum = 0;

  // Boss Toy state
  private bossActive = false;
  private bossHp = 0;
  private bossMaxHp = 3;
  private bossName = '';
  private bossHpParts: THREE.Object3D[] = [];
  private bossAuraRing: THREE.Mesh | null = null;
  private bossHitCooldown = 0;
  private bossShake = 0;

  // Ball Form Evolution state
  private activeForm: BallFormId = 'none';
  private formTimer = 0;
  private formChargeType: Exclude<BallFormId, 'none'> | null = null;
  private formChargeCount = 0;
  private formRingMesh: THREE.Mesh;
  private formRingMat: THREE.MeshBasicMaterial;
  private doubleJumpReady = false;

  // Photo Mode & Highlight Clip Recording
  private photoMode = false;
  private photoYaw = 0.6;
  private photoPitch = 0.42;
  private photoZoom = 9.0;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private recording = false;
  private clipUrl: string | null = null;

  // Adaptive Quality Scaler
  private fpsSamples: number[] = [];
  private qualityStep = 0;
  private qualityCheckAccum = 0;

  // Audio helpers
  private surfaceAudioAccum = 0;
  private currentAudioSurface: 'wood' | 'rug' | 'soap' | 'sand' | 'tile' | 'water' = 'wood';
  private selfEmote: EmoteId | null = null;
  private selfEmoteTimer = 0;
  private netSyncAccum = 0;

  // Local 2P Split-Screen Brawl state
  private brawlP2Root = new THREE.Group();
  private brawlP2Mesh: THREE.Mesh;
  private brawlP2Shadow: THREE.Mesh;
  private brawlP2Pos = new THREE.Vector3(2.8, 0, 1.5);
  private brawlP2Vel = new THREE.Vector3();
  private brawlP2Yaw = 0;
  private brawlP2Radius = START_RADIUS;
  private brawlP2TargetRadius = START_RADIUS;
  private brawlP2Tier = 1;
  private brawlP2Score = 0;
  private brawlP1Score = 0;
  private brawlP2Grounded = true;
  private brawlP2DashCharge = 0;
  private brawlP2DashBurst = 0;
  private brawlP2BumpCd = 0;
  private brawlWinner: 'p1' | 'p2' | 'tie' | null = null;
  private camera2: THREE.PerspectiveCamera;

  // Remote multiplayer meshes
  private remoteVisuals = new Map<string, { root: THREE.Group; ball: THREE.Mesh; ring: THREE.Mesh; crown: THREE.Mesh }>();
  private onlineStatus = '';
  private onlineConnectedPlayers: RemotePlayerState[] = [];

  // Sandbox builder state
  private sandboxSelectedKind: SandboxItemKind = 'spring';
  private sandboxItems: SandboxItemDef[] = [];
  private sandboxMeshes: Array<{ item: SandboxItemDef; group: THREE.Group; spawnAccum: number }> = [];
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Collectible base highlight ring geo (reused)
  private subtleRingGeo: THREE.RingGeometry;
  private camRollTilt = 0;
  private wasPausedByVisibility = false;
  private mutedBeforeHidden: boolean | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.bridge = new DefaultPlatformBridge();
    this.save = this.bridge.loadSave();
    this.activeStageId = this.save.selectedStage || 'playroom';
    this.activeSeasonId = this.save.seasonTheme || 'classic';
    this.activeMutator = this.save.activeMutator || 'none';
    this.sandboxItems = Array.isArray(this.save.sandboxItems) ? [...this.save.sandboxItems] : [];
    this.sfx.setMusicVolume(this.save.musicVolume ?? 0.35);
    this.currentTimeOfDay =
      this.save.timeOfDayPref && this.save.timeOfDayPref !== 'auto'
        ? this.save.timeOfDayPref
        : STAGES.find((s) => s.id === this.activeStageId)?.defaultTimeOfDay ?? 'morning';

    // Renderer tuned for sunlit 60 FPS WebGL with software-WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.SKY_FOG);
    this.scene.fog = new THREE.FogExp2(COLORS.SKY_FOG, 0.011);

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 380);
    this.camera2 = new THREE.PerspectiveCamera(54, Math.max(0.5, (w * 0.5) / h), 0.1, 380);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xa6d2ff, 0xb87c45, 0.44);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdea0, 1.15);
    this.sunLight.position.set(-22, 30, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 104;
    const sd = 34;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    const bounceFill = new THREE.DirectionalLight(0x82c4ff, 0.18);
    bounceFill.position.set(24, 14, -18);
    this.scene.add(bounceFill);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mats = new MaterialLibrary(this.textures);
    this.toyGeos = new ToyGeometryPool();
    this.subtleRingGeo = new THREE.RingGeometry(0.45, 0.56, 20);
    this.subtleRingGeo.rotateX(-Math.PI / 2);

    this.scene.add(
      this.arenaGroup,
      this.shadowsGroup,
      this.toysGroup,
      this.bumpersGroup,
      this.patrolsGroup,
      this.sandboxGroup,
      this.remotesGroup,
      this.bossGroup
    );
    this.puzzleWorld = new PuzzleWorldManager(this.scene);

    this.playerContactGeo = new THREE.PlaneGeometry(2, 2);
    this.playerContactGeo.rotateX(-Math.PI / 2);
    this.toyShadowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.textures.contactShadowMap,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });

    // Player Ball with switchable procedural skins + Fresnel rim + Fever glow
    this.ballRollPivot.add(this.ballCore, this.stuckToysPivot);
    this.playerRoot.add(this.ballRollPivot);
    this.scene.add(this.playerRoot);

    this.ballShellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 22),
      this.mats.createSkinBallMaterial(this.save.selectedSkin)
    );
    this.ballShellMesh.castShadow = !this.isSoftwareGl;
    this.ballCore.add(this.ballShellMesh);

    this.ballAccent1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.925, 0.105, 10, 28),
      this.mats.createPlayerBallMaterial(COLORS.YELLOW, 0xffffff)
    );
    this.ballCore.add(this.ballAccent1);

    this.ballAccent2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.925, 0.105, 10, 28),
      this.mats.createPlayerBallMaterial(COLORS.SKY, 0xd8f3ff)
    );
    this.ballAccent2.rotation.x = Math.PI / 2;
    this.ballCore.add(this.ballAccent2);

    const poleGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const poleMat = this.mats.get(COLORS.MINT, 'plastic');
    this.ballPole1 = new THREE.Mesh(poleGeo, poleMat);
    this.ballPole1.position.set(0, 0.91, 0);
    this.ballPole2 = new THREE.Mesh(poleGeo, poleMat);
    this.ballPole2.position.set(0, -0.91, 0);
    this.ballCore.add(this.ballPole1, this.ballPole2);
    this.applyBallSkin(this.save.selectedSkin);

    // Player shadow
    this.playerShadow = new THREE.Mesh(
      this.playerContactGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.textures.contactShadowMap,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    this.playerShadow.position.y = 0.068;
    this.scene.add(this.playerShadow);

    // Tier-Up / Mega shockwave ring
    this.tierAuraMat = new THREE.MeshBasicMaterial({
      color: COLORS.GOLD,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tierAuraMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 32), this.tierAuraMat);
    this.tierAuraMesh.rotation.x = -Math.PI / 2;
    this.tierAuraMesh.visible = false;
    this.scene.add(this.tierAuraMesh);

    // Spin-Charge ground ring
    this.chargeRingMat = new THREE.MeshBasicMaterial({
      color: COLORS.ORANGE,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.chargeRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.06, 28), this.chargeRingMat);
    this.chargeRingMesh.rotation.x = -Math.PI / 2;
    this.chargeRingMesh.visible = false;
    this.scene.add(this.chargeRingMesh);

    // Translucent Golden Personal Best Ghost ball (Time Trial mode)
    this.ghostBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshBasicMaterial({
        color: COLORS.GOLD,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.ghostBallMesh.visible = false;
    this.scene.add(this.ghostBallMesh);

    // Hint beacon
    this.beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.11, 10, 24),
      this.mats.get(COLORS.GOLD, 'metal', 0.78)
    );
    this.beaconRing.rotation.x = Math.PI / 2;
    this.beaconArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 0.95, 12),
      this.mats.get(COLORS.CORAL, 'plastic', 0.55)
    );
    this.beaconArrow.rotation.x = Math.PI;
    this.beaconArrow.position.y = 1.9;
    this.hintBeacon.add(this.beaconRing, this.beaconArrow);
    this.hintBeacon.visible = false;
    this.scene.add(this.hintBeacon);

    // Floating directional 3D hint arrow orbiting the player ball
    const pArrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 10),
      this.mats.get(COLORS.GOLD, 'metal', 0.82)
    );
    pArrowCone.rotation.x = Math.PI / 2;
    pArrowCone.position.z = 0.25;
    const pArrowStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.45, 8),
      this.mats.get(COLORS.CORAL, 'plastic', 0.55)
    );
    pArrowStem.rotation.x = Math.PI / 2;
    pArrowStem.position.z = -0.3;
    this.playerHintArrow.add(pArrowCone, pArrowStem);
    this.playerHintArrow.visible = false;
    this.scene.add(this.playerHintArrow);

    // Spinning Top event toy
    const builtTop = buildToyMesh('spinning_top', 0, this.mats, this.toyGeos);
    this.spinningTopObj = builtTop.group;
    this.spinningTopAura = builtTop.auraRing;
    this.spinningTopObj.visible = false;
    this.scene.add(this.spinningTopObj);

    // Pooled InstancedMesh particle system
    const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.08);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particleInstanced.setMatrixAt(i, this._zeroMat);
      this.particleInstanced.setColorAt(i, new THREE.Color(0xffffff));
      this.particlePool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        color: new THREE.Color(0xffffff),
        scale: 1,
        life: 0,
        maxLife: 1,
        gravity: 12,
        kind: 'confetti',
      });
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
    this.scene.add(this.particleInstanced);

    // Ball Form Evolution floating aura ring
    this.formRingMat = new THREE.MeshBasicMaterial({
      color: COLORS.CORAL,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.formRingMesh = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 10, 28), this.formRingMat);
    this.formRingMesh.rotation.x = Math.PI / 2;
    this.formRingMesh.visible = false;
    this.scene.add(this.formRingMesh);

    // Local 2P Split-Screen P2 ball
    this.brawlP2Mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 18),
      this.mats.createPlayerBallMaterial(COLORS.SKY, 0xd8f3ff)
    );
    this.brawlP2Mesh.castShadow = !this.isSoftwareGl;
    this.brawlP2Root.add(this.brawlP2Mesh);
    this.brawlP2Root.visible = false;
    this.scene.add(this.brawlP2Root);
    this.brawlP2Shadow = new THREE.Mesh(
      this.playerContactGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.textures.contactShadowMap,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    this.brawlP2Shadow.visible = false;
    this.scene.add(this.brawlP2Shadow);

    // Wire Multiplayer callbacks
    this.mp.setCallbacks({
      onStatusChange: (_status, detail) => {
        this.onlineStatus = detail ?? '';
        this.pushHudSnapshot(true);
      },
      onPlayersChange: (players) => {
        this.onlineConnectedPlayers = players;
        this.syncRemoteVisuals(players);
        this.pushHudSnapshot(true);
      },
      onMatchStart: (payload: RoomStartPayload) => {
        this.activeStageId = payload.stage;
        this.customSeed = payload.seed;
        this.startGame(this.selectedDiffIdx, 'multiplayer');
        this.callbacks.onToast(`ONLINE ${payload.mode.toUpperCase()} STARTED!`, 2200);
      },
      onToyCollected: (toyKey) => {
        const t = this.toys.find((item) => item.id === toyKey && !item.collected);
        if (t) {
          t.collected = true;
          t.mesh.visible = false;
          t.shadowMesh.visible = false;
          if (!t.isBonus) this.collectedGoal++;
        }
      },
      onBumpSteal: (attackerId, victimId, amount) => {
        if (victimId === this.mp.selfId) {
          this.knockLooseStuckToys(Math.min(amount, this.stuckRecords.length));
          this.sfx.playBumpLoseToy();
          this.trauma = 0.45;
          this.spawnPopup('BUMPED!', '#FF6B6B', this.pos.x, this.pos.y + 1.8, this.pos.z, 1.3);
        } else if (attackerId === this.mp.selfId) {
          this.targetRadius = Math.min(this.maxAllowedRadius(), this.targetRadius + 0.08 * amount);
          this.spawnPopup(`+${amount} STEAL!`, '#FFD129', this.pos.x, this.pos.y + 1.8, this.pos.z, 1.3);
        }
      },
      onBossDamage: (dmg) => {
        if (this.bossActive && this.bossHp > 0) {
          this.bossHp = Math.max(0, this.bossHp - dmg);
          this.updateBossVisualHp();
          if (this.bossHp === 0) this.defeatBossToy();
        }
      },
      onEmote: (_pid, emote) => {
        this.sfx.playEmotePop();
        const em = EMOTES.find((e) => e.id === emote);
        if (em) this.pushHudSnapshot(true);
      },
    });

    // Wire YouTube Playables platform audio/pause hooks
    this.bridge.onAudioChange?.((enabled) => {
      this.sfx.setMuted(!enabled);
      this.pushHudSnapshot(true);
    });
    this.bridge.onPauseChange?.((paused) => {
      if (paused && this.phase === 'playing') this.togglePause();
    });

    // Initial live title arena
    this.rebuildArenaForPreset(DIFFICULTIES[this.selectedDiffIdx]);
    this.applyTimeOfDayImmediate(this.currentTimeOfDay);
    this.spawnDemoToysForTitle();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncBodyState();
    this.callbacks.onSaveChange({ ...this.save });
    this.pushHudSnapshot(true);

    this.lastPerfTime = performance.now();
    this.tick();
  }

  private persistSave(): void {
    this.save.totalStars = sumTotalStars(this.save.records, this.save.campaignProgress);
    this.save.sandboxItems = this.sandboxItems;
    this.bridge.saveSave(this.save);
    this.callbacks.onSaveChange({ ...this.save });
  }

  public getSave(): SaveData {
    return this.save;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
    this.lastMinimapDraw = -1;
    if (this.minimapCtx && this.phase === 'playing') {
      this.drawMinimap();
    }
  }

  public setPopupCanvas(canvas: HTMLCanvasElement | null): void {
    this.popupCanvas = canvas;
    this.popupCtx = canvas ? canvas.getContext('2d') : null;
    if (canvas) {
      canvas.width = Math.max(1, this.container.clientWidth || window.innerWidth);
      canvas.height = Math.max(1, this.container.clientHeight || window.innerHeight);
    }
  }

  public setIntroActive(active: boolean): void {
    this.introActive = active;
  }

  public unlockAudio(): void {
    this.sfx.unlock();
  }

  public selectMode(mode: GameModeId): void {
    this.mode = mode;
    this.pushHudSnapshot(true);
  }

  public selectDifficulty(idx: number): void {
    if (idx < 0 || idx >= DIFFICULTIES.length) return;
    this.selectedDiffIdx = idx;
    this.preset = DIFFICULTIES[idx];
    if (this.phase === 'title') {
      this.rebuildArenaForPreset(this.preset);
      this.spawnDemoToysForTitle();
    }
    this.pushHudSnapshot(true);
  }

  public selectSkin(skinId: BallSkinId): void {
    if (!this.save.unlockedSkins.includes(skinId)) return;
    this.save.selectedSkin = skinId;
    this.applyBallSkin(skinId);
    this.persistSave();
  }

  public buySkin(skinId: BallSkinId, cost: number): boolean {
    if (this.save.unlockedSkins.includes(skinId) || this.save.coins < cost) return false;
    this.save.coins -= cost;
    this.save.unlockedSkins = [...this.save.unlockedSkins, skinId];
    this.save.selectedSkin = skinId;
    this.applyBallSkin(skinId);
    this.sfx.playCapsulePop();
    this.persistSave();
    return true;
  }

  public selectTrail(trailId: TrailId): void {
    if (!this.save.unlockedTrails.includes(trailId)) return;
    this.save.selectedTrail = trailId;
    this.persistSave();
  }

  public buyTrail(trailId: TrailId, cost: number): boolean {
    if (this.save.unlockedTrails.includes(trailId) || this.save.coins < cost) return false;
    this.save.coins -= cost;
    this.save.unlockedTrails = [...this.save.unlockedTrails, trailId];
    this.save.selectedTrail = trailId;
    this.sfx.playCapsulePop();
    this.persistSave();
    return true;
  }

  public openPrizeCapsule(): CapsuleReward | null {
    if (this.save.coins < CAPSULE_COST) return null;
    this.save.coins -= CAPSULE_COST;
    this.save.capsulesOpened += 1;
    const reward = rollPrizeCapsule(this.save);
    if (reward.kind === 'skin') {
      const id = reward.id as BallSkinId;
      if (!this.save.unlockedSkins.includes(id)) this.save.unlockedSkins.push(id);
      this.save.selectedSkin = id;
      this.applyBallSkin(id);
    } else if (reward.kind === 'trail') {
      const id = reward.id as TrailId;
      if (!this.save.unlockedTrails.includes(id)) this.save.unlockedTrails.push(id);
      this.save.selectedTrail = id;
    } else if (reward.kind === 'golden_toy') {
      if (!this.save.goldenToys.includes(reward.id)) this.save.goldenToys.push(reward.id);
      if (!this.save.discoveredToys.includes(reward.id)) this.save.discoveredToys.push(reward.id);
      this.save.coins += reward.bonusCoins;
    } else {
      this.save.coins += reward.bonusCoins;
    }
    this.sfx.playCapsulePop();
    this.persistSave();
    return reward;
  }

  private applyBallSkin(skinId: BallSkinId): void {
    this.ballShellMesh.material = this.mats.createSkinBallMaterial(skinId);
    const isClassic = skinId === 'classic';
    this.ballAccent1.visible = isClassic;
    this.ballAccent2.visible = isClassic;
    this.ballPole1.visible = isClassic;
    this.ballPole2.visible = isClassic;
  }

  public selectStage(stageId: StageId): void {
    this.activeStageId = stageId;
    this.save.selectedStage = stageId;
    if (this.save.timeOfDayPref === 'auto') {
      this.currentTimeOfDay = STAGES.find((s) => s.id === stageId)?.defaultTimeOfDay ?? 'morning';
    }
    this.persistSave();
    if (this.phase === 'title') {
      this.rebuildArenaForPreset(this.preset);
      this.applyTimeOfDayImmediate(this.currentTimeOfDay);
      this.spawnDemoToysForTitle();
    }
    this.pushHudSnapshot(true);
  }

  public setSeasonTheme(season: SeasonId): void {
    this.activeSeasonId = season;
    this.save.seasonTheme = season;
    this.persistSave();
    if (this.phase === 'title') {
      this.rebuildArenaForPreset(this.preset);
      this.spawnDemoToysForTitle();
    }
    this.pushHudSnapshot(true);
  }

  public setTimeOfDayPref(pref: TimeOfDayPref): void {
    this.save.timeOfDayPref = pref;
    if (pref !== 'auto') {
      this.currentTimeOfDay = pref;
      this.applyTimeOfDayImmediate(pref);
    }
    this.persistSave();
    this.pushHudSnapshot(true);
  }

  public setMutator(mut: MutatorId): void {
    this.activeMutator = mut;
    this.save.activeMutator = mut;
    this.persistSave();
    this.pushHudSnapshot(true);
  }

  public updateSettings(patch: {
    reducedShake?: boolean;
    hapticsEnabled?: boolean;
    hudScale?: number;
    musicVolume?: number;
    playerName?: string;
    playerBadgeColor?: string;
  }): void {
    if (patch.reducedShake !== undefined) this.save.reducedShake = patch.reducedShake;
    if (patch.hapticsEnabled !== undefined) this.save.hapticsEnabled = patch.hapticsEnabled;
    if (patch.hudScale !== undefined) this.save.hudScale = Math.max(0.85, Math.min(1.25, patch.hudScale));
    if (patch.musicVolume !== undefined) {
      this.save.musicVolume = Math.max(0, Math.min(1, patch.musicVolume));
      this.sfx.setMusicVolume(this.save.musicVolume);
    }
    if (patch.playerName !== undefined) this.save.playerName = patch.playerName.slice(0, 14) || 'Roller';
    if (patch.playerBadgeColor !== undefined) this.save.playerBadgeColor = patch.playerBadgeColor;
    this.persistSave();
    this.pushHudSnapshot(true);
  }

  public startCampaignLevel(levelNum: number): void {
    const def = CAMPAIGN_LEVELS.find((l) => l.level === levelNum);
    if (!def) return;
    this.activeCampaignLevel = def;
    this.activeStageId = def.stage;
    this.currentTimeOfDay = def.timeOfDay;
    this.applyTimeOfDayImmediate(def.timeOfDay);
    this.startGame(def.diffIdx, 'campaign');
  }

  public startChallengeSeed(seedCode: string): void {
    this.customSeed = hashString(seedCode);
    this.callbacks.onToast(`CHALLENGE SEED: ${seedCode.toUpperCase()}`, 2200);
    this.startGame(this.selectedDiffIdx, 'classic');
  }

  public triggerEmote(emote: EmoteId): void {
    this.selfEmote = emote;
    this.selfEmoteTimer = 2.6;
    this.sfx.playEmotePop();
    this.mp.sendEmote(emote);
    const em = EMOTES.find((e) => e.id === emote);
    if (em) {
      this.spawnPopup(`${em.symbol} ${em.label}!`, em.color, this.pos.x, this.pos.y + this.radius + 1.2, this.pos.z, 1.25);
    }
    this.pushHudSnapshot(true);
  }

  public hostOnlineRoom(code: string, mode: OnlineModeId): void {
    this.mp.hostRoom(code, mode);
    this.pushHudSnapshot(true);
  }

  public joinOnlineRoom(code: string): void {
    this.mp.joinRoom(code);
    this.pushHudSnapshot(true);
  }

  public launchOnlineMatch(): void {
    const seed = Math.floor(Math.random() * 999999) + 1;
    this.customSeed = seed;
    const payload: RoomStartPayload = {
      mode: this.mp.onlineMode,
      stage: this.activeStageId,
      seed,
      startedAt: Date.now(),
    };
    this.mp.sendStartMatch(payload);
    this.startGame(this.selectedDiffIdx, 'multiplayer');
  }

  public leaveOnlineRoom(): void {
    this.mp.disconnect();
    this.clearRemoteVisuals();
    this.onlineConnectedPlayers = [];
    this.onlineStatus = '';
    this.pushHudSnapshot(true);
  }

  public setSandboxItemKind(kind: SandboxItemKind): void {
    this.sandboxSelectedKind = kind;
    this.pushHudSnapshot(true);
  }

  public resetSandboxRoom(): void {
    this.sandboxItems = [];
    this.rebuildSandboxVisuals();
    this.persistSave();
    this.callbacks.onToast('SANDBOX CLEARED!', 1400);
    this.pushHudSnapshot(true);
  }

  public getSandboxShareCode(): string {
    return encodeSandboxCode(this.sandboxItems);
  }

  public togglePhotoMode(): void {
    if (this.phase !== 'playing' && !this.photoMode) return;
    this.photoMode = !this.photoMode;
    if (this.photoMode) {
      this.photoYaw = this.camYaw + 0.35;
      this.photoPitch = 0.36;
      this.photoZoom = Math.max(5.5, this.radius * 4.5);
      this.keys.clear();
      this.dashHeld = false;
      this.sfx.playClick();
      this.callbacks.onToast('PHOTO MODE · DRAG TO ORBIT, SCROLL TO ZOOM', 2000);
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const tx = this.pos.x;
      const ty = this.pos.y + this.radius * 0.9;
      const tz = this.pos.z;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        tx + Math.sin(this.photoYaw) * Math.cos(this.photoPitch) * this.photoZoom,
        ty + Math.sin(this.photoPitch) * this.photoZoom,
        tz + Math.cos(this.photoYaw) * Math.cos(this.photoPitch) * this.photoZoom
      );
      this.camera.lookAt(tx, ty, tz);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.lastPerfTime = performance.now();
    }
    this.pushHudSnapshot(true);
  }

  public adjustPhotoZoom(delta: number): void {
    this.photoZoom = THREE.MathUtils.clamp(this.photoZoom + delta, 3.2, 22.0);
  }

  public takePhotoSnapshot(options: { vignette?: boolean; bokeh?: boolean; sticker?: string } = {}): string {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.drawImage(src, 0, 0);
      if (options.vignette) {
        const g = ctx.createRadialGradient(out.width / 2, out.height / 2, out.height * 0.25, out.width / 2, out.height / 2, out.width * 0.68);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(18,22,36,0.52)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, out.width, out.height);
      }
      if (options.bokeh) {
        ctx.fillStyle = 'rgba(255, 244, 196, 0.22)';
        for (let i = 0; i < 14; i++) {
          const rx = ((i * 197) % 100) * 0.01 * out.width;
          const ry = ((i * 113) % 100) * 0.01 * out.height;
          ctx.beginPath();
          ctx.arc(rx, ry, 18 + (i % 4) * 14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (options.sticker) {
        ctx.font = `900 ${Math.round(Math.min(out.width, out.height) * 0.075)}px "Lilita One", system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFD129';
        ctx.strokeStyle = '#333847';
        ctx.lineWidth = 8;
        ctx.strokeText(options.sticker, out.width - 36, out.height - 36);
        ctx.fillText(options.sticker, out.width - 36, out.height - 36);
      }
    }
    this.sfx.playShutterSnap();
    return out.toDataURL('image/png');
  }

  public toggleClipRecording(): void {
    if (this.recording && this.mediaRecorder) {
      this.mediaRecorder.stop();
      this.recording = false;
      this.pushHudSnapshot(true);
      return;
    }
    try {
      const canvas = this.renderer.domElement as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream };
      if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
        this.callbacks.onToast('CLIP RECORDING NOT SUPPORTED IN THIS BROWSER', 2200);
        return;
      }
      const stream = canvas.captureStream(30);
      this.recordedChunks = [];
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : undefined });
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      mr.onstop = () => {
        if (this.clipUrl) URL.revokeObjectURL(this.clipUrl);
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        this.clipUrl = URL.createObjectURL(blob);
        this.callbacks.onToast('CLIP READY! CLICK SAVE CLIP TO DOWNLOAD.', 2400);
        this.pushHudSnapshot(true);
      };
      mr.start();
      this.mediaRecorder = mr;
      this.recording = true;
      this.callbacks.onToast('RECORDING HIGHLIGHT CLIP...', 1600);
    } catch {
      this.recording = false;
      this.callbacks.onToast('COULD NOT START CLIP RECORDING', 2000);
    }
    this.pushHudSnapshot(true);
  }

  public downloadLatestClip(): void {
    if (!this.clipUrl) return;
    const a = document.createElement('a');
    a.href = this.clipUrl;
    a.download = `toybox-highlight-${Date.now()}.webm`;
    a.click();
  }

  public startGame(diffIdx = this.selectedDiffIdx, mode: GameModeId = this.mode): void {
    const wasTitle = this.phase === 'title';
    if (wasTitle) {
      this.swoopStartPos.copy(this.camera.position);
      this.swoopStartTarget.set(0, 1.1, 0.4);
      this.swoopTimer = 0.85;
    } else {
      this.swoopTimer = 0;
    }

    this.photoMode = false;
    this.mode = mode;
    if (mode !== 'campaign') this.activeCampaignLevel = null;
    this.selectedDiffIdx = diffIdx;
    this.preset = DIFFICULTIES[diffIdx];
    this.rng =
      mode === 'daily'
        ? createSeededRng(getDailySeed())
        : this.customSeed !== null
          ? createSeededRng(this.customSeed)
          : Math.random;
    this.customSeed = null;

    if (mode === 'puzzle') {
      this.puzzleLayout = buildPuzzleMapLayout(this.activeStageId, diffIdx);
      this.rebuildArenaForPreset(this.preset, this.puzzleLayout.arenaSize);
    } else {
      this.puzzleLayout = null;
      this.puzzleWorld.clear();
      this.rebuildArenaForPreset(this.preset);
    }
    this.applyTimeOfDayImmediate(this.currentTimeOfDay);
    this.clearDynamicEntities();
    if (mode === 'puzzle' && this.puzzleLayout) {
      this.puzzleWorld.build(this.puzzleLayout);
    }
    this.actionHeld = false;
    this.switchCamTimer = 0;

    this.phase = 'playing';
    const tinyMut = this.activeMutator === 'tiny_world';
    const startR = mode === 'tinygiant' || tinyMut ? TINY_START_RADIUS : START_RADIUS;
    this.radius = startR;
    this.targetRadius = startR;
    this.tier = 1;
    this.pos.set(0, 0, this.layout.trainTrack.centerZ);
    this.vel.set(0, 0, 0);
    this.headingYaw = 0;
    this.camYaw = 0;
    this.camPitchOffset = 0;
    this.groundY = 0;
    this.grounded = true;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.dashHeld = false;
    this.dashCharge = 0;
    this.dashBurstTimer = 0;
    this.magnetTimer = 0;
    this.feverMeter = 0;
    this.feverTimer = 0;
    this.feverCountThisRun = 0;
    this.overflowTimer = 0;
    this.overflowNextAt = mode === 'endless' ? 14 : 24;
    this.activeSlide = null;
    this.slideCooldown = 0;
    this.bookStackRolled = false;
    this.toyboxRolled = false;
    this.rolledBeanbags.clear();
    this.trainCarsRolled = 0;
    this.popups = [];

    this.squashAmt = 0;
    this.squashVel = 0;
    this.bumpCooldown = 0;
    this.padCooldown = 0;
    this.fortWarnCooldown = 0;
    this.fortSmashed = false;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.tierAuraTimer = 0;
    this.victorySlowMoTimer = 0;
    this.victoryDelayTimer = 0;
    this.victoryModalSent = false;
    this.failedTimeout = false;

    this.collectedGoal = 0;
    this.totalGoal = 0;
    this.totalRolled = 0;
    this.coinsEarnedThisRun = 0;
    this.elapsed = 0;
    this.timeRemaining =
      mode === 'puzzle'
        ? null
        : mode === 'timetrial'
          ? this.preset.timeTrialStart
          : mode === 'daily'
            ? 90
            : mode === 'tinygiant'
              ? 60
              : mode === 'classic' && this.preset.id === 'hard'
                ? 195
                : mode === 'classic' && this.preset.id === 'impossible'
                  ? 235
                  : null;
    this.hintsLeft = mode === 'zen' || mode === 'puzzle' ? 99 : MAX_HINTS;
    this.hintsUsed = 0;
    this.hintTarget = null;
    this.hintTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.currentZone = 'hub';
    this.zoneBannerCooldown = 1.8;

    this.ghostRecordAccum = 0;
    this.currentGhost = [];
    this.ghostBallMesh.visible = false;

    this.topActive = false;
    this.topTimer = mode === 'zen' ? 18 : this.preset.topCooldown;
    this.topDropTimer = this.preset.topDropInterval;
    this.spinningTopObj.visible = false;
    this.hintBeacon.visible = false;
    this.playerHintArrow.visible = false;
    this.ballRollPivot.quaternion.identity();
    this.keys.clear();

    // 5-SECOND HOOK: Visual onboarding trail of 5 small cubes & gold stars right ahead of spawn!
    const hookZ0 = this.layout.trainTrack.centerZ - 1.5;
    for (let i = 0; i < 5; i++) {
      const tz = hookZ0 - i * 0.92;
      const tType: ToyType = i === 2 || i === 4 ? 'gold_star' : 'alphabet_cube';
      this.addToy(tType, 1, 0, sampleGround(0, tz, this.layout).height, tz, i === 2 || i === 4, false);
    }

    // Populate Toys across all 5 zones (Hard & Impossible push scarce starters into outer wings!)
    const t1Zones: ZoneId[] =
      this.preset.arenaSize >= 90
        ? ['nook', 'craft', 'bay', 'loft', 'nook', 'craft']
        : ['hub', 'nook', 'craft', 'bay', 'loft', 'hub'];
    for (let i = 0; i < this.preset.smallCount; i++) {
      const zone = t1Zones[i % t1Zones.length];
      const sp = pickZoneSpawn(zone, this.layout, this.rng);
      const type = TIER1_TYPES[i % TIER1_TYPES.length];
      this.addToy(type, 1, sp.x, sp.y, sp.z, false, this.rng() < 0.08);
    }

    const t2Zones: ZoneId[] = ['hub', 'loft', 'loft', 'craft', 'nook', 'bay'];
    for (let i = 0; i < this.preset.mediumCount; i++) {
      const zone = t2Zones[i % t2Zones.length];
      const sp = pickZoneSpawn(zone, this.layout, this.rng);
      const type = TIER2_TYPES[i % TIER2_TYPES.length];
      this.addToy(type, 2, sp.x, sp.y, sp.z, false, this.rng() < 0.08);
    }

    const t3Zones: ZoneId[] = ['loft', 'loft', 'craft', 'bay', 'nook', 'hub'];
    for (let i = 0; i < this.preset.largeCount; i++) {
      const zone = t3Zones[i % t3Zones.length];
      const sp = pickZoneSpawn(zone, this.layout, this.rng);
      const type = TIER3_TYPES[i % TIER3_TYPES.length];
      this.addToy(type, 3, sp.x, sp.y, sp.z, false, this.rng() < 0.1);
    }

    // Line both curved Toy Slides with gleaming bonus Gold Stars!
    for (const slide of this.layout.slides) {
      for (let s = 1; s <= 4; s++) {
        const pt = sampleSlidePoint(slide, s / 5);
        this.addToy('gold_star', 1, pt.x, pt.y + 0.15, pt.z, true, false);
      }
    }

    // Spawn 2–3 glowing Magnet Rush pickups in key zones
    const magZones: ZoneId[] = ['hub', 'loft', 'craft'];
    for (const z of magZones) {
      const sp = pickZoneSpawn(z, this.layout, this.rng, 2.0);
      this.addToy('magnet_pickup', 1, sp.x, sp.y, sp.z, true, false);
    }

    // Guaranteed bonus Gold Stars tucked behind erasers & Cardboard Fort
    for (const e of this.layout.eraserPositions) {
      const sx = e.x + 1.1;
      const sz = e.z - 0.9;
      this.addToy('gold_star', 1, sx, sampleGround(sx, sz, this.layout).height, sz, true, false);
    }
    this.addToy('gold_star', 1, -1.6, 0, this.layout.fort.centerZ + 2.8, true, true);
    this.addToy('gold_star', 1, 1.6, 0, this.layout.fort.centerZ + 2.8, true, true);

    // Hazards (disabled in Zen Free-Roll for pure relaxing fun!)
    if (mode !== 'zen') {
      for (let i = 0; i < this.preset.bumperCount; i++) {
        const bZones: ZoneId[] = ['craft', 'hub', 'nook', 'bay', 'loft'];
        const bZone: ZoneId = bZones[i % bZones.length];
        const sp = pickZoneSpawn(bZone, this.layout, this.rng, 3.0);
        const isRoaming = i < this.preset.roamingBumperCount;
        const bMesh = new THREE.Group();
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.92, 1.04, 1.18, 14),
          this.mats.get(isRoaming ? COLORS.ORANGE : COLORS.CORAL, 'plastic')
        );
        cyl.position.y = 0.59;
        cyl.castShadow = !this.isSoftwareGl;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.0, 0.16, 8, 18),
          this.mats.get(isRoaming ? COLORS.GOLD : COLORS.YELLOW, 'rubber')
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.65;
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.72, 0.16, 14),
          this.mats.get(COLORS.CREAM, 'plastic')
        );
        cap.position.y = 1.22;
        bMesh.add(cyl, ring, cap);
        bMesh.position.set(sp.x, sp.y, sp.z);
        this.bumpersGroup.add(bMesh);

        const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
        sh.position.set(sp.x, sp.y + 0.068, sp.z);
        sh.scale.setScalar(1.22);
        this.shadowsGroup.add(sh);

        const ang = this.rng() * Math.PI * 2;
        const bSpd = isRoaming ? Math.max(2.6, this.preset.bumperSpeed) : 0;
        this.bumpers.push({
          mesh: bMesh,
          shadowMesh: sh,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: isRoaming ? new THREE.Vector3(Math.cos(ang) * bSpd, 0, Math.sin(ang) * bSpd) : new THREE.Vector3(),
          radius: 1.06,
          pulse: 0,
          collected: false,
          roaming: isRoaming,
        });
      }

      // Wind-Up Robots, RC Cars & active Toy-Stealing Roombas patrolling giant zones
      const addPatrol = (kind: PatrolEntity['kind'], zone: ZoneId, spd: number) => {
        const sp = pickZoneSpawn(zone, this.layout, this.rng, 3.0);
        const built = buildToyMesh(kind, Math.floor(this.rng() * PALETTE.length), this.mats, this.toyGeos);
        built.group.position.set(sp.x, sp.y, sp.z);
        this.patrolsGroup.add(built.group);

        const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
        sh.position.set(sp.x, sp.y + 0.068, sp.z);
        sh.scale.setScalar(kind === 'roomba' ? 1.15 : 0.88);
        this.shadowsGroup.add(sh);

        const ang = this.rng() * Math.PI * 2;
        const finalSpd = spd * (kind === 'roomba' ? 1 : this.preset.patrolSpeedMult);
        this.patrols.push({
          kind,
          mesh: built.group,
          shadowMesh: sh,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: new THREE.Vector3(Math.cos(ang) * finalSpd, 0, Math.sin(ang) * finalSpd),
          baseSpeed: finalSpd,
          radius: kind === 'roomba' ? 0.94 : 0.7,
          reqRadius: kind === 'roomba' ? TIER3_RADIUS : TIER2_RADIUS,
          hitRadius: kind === 'roomba' ? 0.98 : 0.74,
          growth: kind === 'roomba' ? 0.16 : 0.095,
          collected: false,
          stealCooldown: 1.4,
          stolenToys: [],
        });
      };

      const pZones: ZoneId[] = ['craft', 'nook', 'bay', 'hub', 'loft'];
      for (let i = 0; i < this.preset.robotCount; i++) {
        addPatrol('wind_up_robot', pZones[i % pZones.length], 3.1);
      }
      for (let i = 0; i < this.preset.rcCount; i++) {
        addPatrol('rc_car', pZones[(i + 2) % pZones.length], 4.4);
      }
      for (let i = 0; i < this.preset.roombaCount; i++) {
        addPatrol('roomba', pZones[(i + 1) % 4], Math.max(3.0, this.preset.roombaSpeed));
      }
    }

    const modeMeta = GAME_MODES.find((m) => m.id === mode);
    this.activeForm = 'none';
    this.formTimer = 0;
    this.formChargeType = null;
    this.formChargeCount = 0;
    this.formRingMesh.visible = false;
    this.doubleJumpReady = false;
    this.brawlWinner = null;

    // Reset 2P Split-Screen player 2
    const isBrawl = mode === 'brawl';
    this.brawlP2Root.visible = isBrawl;
    this.brawlP2Shadow.visible = isBrawl;
    if (isBrawl) {
      this.pos.set(-2.6, 0, this.layout.trainTrack.centerZ);
      this.brawlP2Pos.set(2.6, 0, this.layout.trainTrack.centerZ);
      this.brawlP2Vel.set(0, 0, 0);
      this.brawlP2Radius = START_RADIUS;
      this.brawlP2TargetRadius = START_RADIUS;
      this.brawlP2Tier = 1;
      this.brawlP1Score = 0;
      this.brawlP2Score = 0;
      this.timeRemaining = 90;
    } else if (mode === 'multiplayer' && this.mp.onlineMode === 'royale') {
      this.timeRemaining = 90;
    } else if (mode === 'campaign' && this.activeCampaignLevel) {
      this.timeRemaining = this.activeCampaignLevel.timeLimit;
    }

    // Spawn Destructible Structures (Domino Line cleanly on the flat hub lane below ramps, Pyramid & Cup Tower)
    const domCount = this.activeCampaignLevel?.dominoCount ?? (this.preset.arenaSize >= 76 ? 24 : 16);
    const rampBottomZ = this.layout.ramps[0]?.zLow ?? this.layout.loft.rect.maxZ + 6;
    const domZ = Math.min(this.layout.trainTrack.centerZ - this.layout.trainTrack.radiusZ - 2.0, rampBottomZ + 2.1);
    const domSpanX = Math.min(this.layout.halfX * 0.78, 22);
    const domPts = buildDominoLinePoints(domCount, -domSpanX * 0.5, domZ, domSpanX, 1.05);
    domPts.forEach((pt, idx) => {
      const y = sampleGround(pt.x, pt.z, this.layout).height;
      const t = this.addToy('domino', 1, pt.x, y, pt.z, true, false);
      t.mesh.rotation.y = pt.yaw;
      t.aiKind = 'domino';
      t.dominoChainId = 1;
      t.dominoIndex = idx;
      t.dominoFallen = false;
      t.dominoFallAngle = 0;
      t.dominoDirX = Math.cos(pt.yaw);
      t.dominoDirZ = -Math.sin(pt.yaw);
    });
    const pyrOffsets = buildPyramidOffsets(3, 0.54);
    pyrOffsets.forEach((off) => {
      this.addToy('alphabet_cube', 1, -this.layout.halfX * 0.56 + off.x, off.y, this.layout.halfZ * 0.55 + off.z, true, false);
    });
    const cupOffsets = buildCupTowerOffsets(3, 0.62, 0.52);
    cupOffsets.forEach((off) => {
      this.addToy('cup_piece', 1, this.layout.halfX * 0.48 + off.x, off.y, this.layout.halfZ * 0.48 + off.z, true, false);
    });

    // Spawn Alive AI Ecosystem (fleeing frogs/mice/bugs, splitters, aerial targets)
    const aiFlee: Array<{ type: ToyType; aiKind: ToyEntity['aiKind'] }> = [
      { type: 'frog', aiKind: 'flee_frog' },
      { type: 'mouse', aiKind: 'flee_mouse' },
      { type: 'bug', aiKind: 'flee_bug' },
      { type: 'frog', aiKind: 'flee_frog' },
    ];
    aiFlee.forEach((cfg) => {
      const sp = pickZoneSpawn(this.rng() < 0.5 ? 'hub' : 'nook', this.layout, this.rng);
      const t = this.addToy(cfg.type, 1, sp.x, sp.y, sp.z, true, false);
      t.aiKind = cfg.aiKind;
      t.aiVel = new THREE.Vector3();
      t.aiPhase = this.rng() * 6.28;
      t.growth *= 2.0; // Double-value escaping toy!
    });
    const splitSp1 = pickZoneSpawn('hub', this.layout, this.rng);
    const sp1 = this.addToy('matryoshka', 2, splitSp1.x, splitSp1.y, splitSp1.z, true, false);
    sp1.aiKind = 'splitter';
    const splitSp2 = pickZoneSpawn('craft', this.layout, this.rng);
    const sp2 = this.addToy('gift_box', 2, splitSp2.x, splitSp2.y, splitSp2.z, true, true);
    sp2.aiKind = 'splitter';

    const aerial1 = this.addToy('helicopter', 2, -4, 3.2, 0, true, false);
    aerial1.aiKind = 'aerial_heli';
    aerial1.aiPhase = 0;
    const aerial2 = this.addToy('paper_plane', 1, 5, 2.7, -2, true, false);
    aerial2.aiKind = 'aerial_plane';
    aerial2.aiPhase = 2.1;

    // Spawn Ball Form Evolution Pickups
    const formTypes: ToyType[] = ['form_turbo', 'form_spring', 'form_bubble', 'form_iron'];
    formTypes.forEach((ft, i) => {
      for (let c = 0; c < 2; c++) {
        const zList: ZoneId[] = ['hub', 'nook', 'craft', 'loft', 'bay'];
        const sp = pickZoneSpawn(zList[(i + c * 2) % zList.length], this.layout, this.rng);
        this.addToy(ft, 1, sp.x, sp.y, sp.z, true, false);
      }
    });

    // Spawn extra roaming bumpers under Bumper Madness mutator
    if (this.activeMutator === 'bumper_madness' && mode !== 'zen') {
      for (let i = 0; i < 4; i++) {
        const sp = pickZoneSpawn(i % 2 === 0 ? 'hub' : 'craft', this.layout, this.rng, 2.4);
        const bMesh = new THREE.Group();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.96, 1.1, 14), this.mats.get(COLORS.ORANGE, 'plastic'));
        cyl.position.y = 0.55;
        bMesh.add(cyl);
        bMesh.position.set(sp.x, sp.y, sp.z);
        this.bumpersGroup.add(bMesh);
        const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
        sh.position.set(sp.x, sp.y + 0.068, sp.z);
        this.shadowsGroup.add(sh);
        const ang = this.rng() * Math.PI * 2;
        this.bumpers.push({
          mesh: bMesh,
          shadowMesh: sh,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: new THREE.Vector3(Math.cos(ang) * 4.2, 0, Math.sin(ang) * 4.2),
          radius: 0.98,
          pulse: 0,
          collected: false,
          roaming: true,
        });
      }
    }

    // Centerpiece Stage Boss Toy (on Classic, Campaign with bossEnabled, Multiplayer Co-op; skipped in Puzzle Mode)
    const shouldSpawnBoss =
      mode !== 'puzzle' &&
      (mode === 'classic' ||
        mode === 'multiplayer' ||
        (mode === 'campaign' && (this.activeCampaignLevel?.bossEnabled ?? false)));
    if (shouldSpawnBoss) {
      this.spawnBossToy(this.activeStageId);
    }

    // Sandbox Builder items
    this.rebuildSandboxVisuals();

    // Start reactive layered BGM & ambience
    this.sfx.startMusic();
    this.sfx.setMusicTier(1);
    this.sfx.setRainAmbience(this.currentTimeOfDay === 'rainy');

    this.syncBodyState();
    this.callbacks.onZoneChange('hub');
    this.callbacks.onToast(
      this.activeCampaignLevel
        ? `LVL ${this.activeCampaignLevel.level}: ${this.activeCampaignLevel.title.toUpperCase()}`
        : `${modeMeta?.name ?? 'CLASSIC'} · ROLL THE STAR TRAIL!`,
      2400
    );
    this.pushHudSnapshot(true);
    this.renderer.domElement.focus();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.dashHeld = false;
      this.syncBodyState();
      this.pushHudSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.keys.clear();
      this.lastPerfTime = performance.now();
      this.syncBodyState();
      this.pushHudSnapshot(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.keys.clear();
    this.dashHeld = false;
    this.actionHeld = false;
    this.switchCamTimer = 0;
    this.ghostBallMesh.visible = false;
    this.puzzleWorld.clear();
    this.puzzleLayout = null;
    this.rebuildArenaForPreset(this.preset);
    this.spawnDemoToysForTitle();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public setActionHeld(held: boolean): void {
    this.actionHeld = held;
  }

  public resetPuzzleRoom(): void {
    if (!this.puzzleWorld.isActive()) {
      this.startGame(this.selectedDiffIdx, this.mode);
      return;
    }
    const cp = this.puzzleWorld.resetCurrentRoom();
    if (!cp) {
      this.startGame(this.selectedDiffIdx, this.mode);
      return;
    }
    this.pos.set(cp.x, cp.y, cp.z);
    this.vel.set(0, 0, 0);
    this.groundY = cp.y;
    this.grounded = true;
    this.switchCamTimer = 0;
    this.sfx.playClick();
    this.callbacks.onToast('ROOM RESET TO CHECKPOINT', 1300);
    this.pushHudSnapshot(true);
  }

  public toggleQualityMode(): void {
    this.qualityMode = this.qualityMode === 'high' ? 'low' : 'high';
    const isLow = this.qualityMode === 'low';
    this.renderer.setPixelRatio(isLow ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !isLow && !this.isSoftwareGl;
    this.sunLight.castShadow = !isLow && !this.isSoftwareGl;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.sfx.playClick();
    this.callbacks.onToast(`GRAPHICS: ${this.qualityMode.toUpperCase()}`, 1200);
    this.pushHudSnapshot(true);
  }

  public cycleCamera(): void {
    this.sfx.playClick();
    this.camModeIdx = (this.camModeIdx + 1) % CAMERA_MODES.length;
    this.callbacks.onToast(CAMERA_MODES[this.camModeIdx].toast, 1400);
    this.pushHudSnapshot(true);
  }

  public triggerHint(): void {
    if (this.phase !== 'playing') return;
    if (this.puzzleWorld.isActive()) {
      const res = this.puzzleWorld.advanceHint(this.makePuzzleCallbacks());
      if (res) {
        this.sfx.playClick();
        this.hintsUsed++;
        this.callbacks.onToast(res.clue, 1700);
        this.pushHudSnapshot(true);
      }
      return;
    }
    if (this.hintsLeft <= 0) {
      this.callbacks.onToast('NO HINTS LEFT!', 1300);
      return;
    }
    let best: ToyEntity | null = null;
    let bestD = Infinity;
    for (const t of this.toys) {
      if (t.collected || !this.canPickupRadius(t.reqRadius)) continue;
      const d = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (!best) {
      this.callbacks.onToast('GROW BIGGER TO PICK UP LARGER TOYS!', 1600);
      return;
    }
    this.sfx.playClick();
    if (this.mode !== 'zen') this.hintsLeft--;
    this.hintsUsed++;
    this.hintTarget = best;
    this.hintTimer = 9.0;
    this.hintBeacon.visible = true;
    this.playerHintArrow.visible = true;
    this.pushHudSnapshot(true);
    this.callbacks.onToast('FOLLOW THE GOLDEN ARROW & BEACON!', 1800);
  }

  public toggleMute(): void {
    this.sfx.muted = !this.sfx.muted;
    this.pushHudSnapshot(true);
  }

  public setJoystickVector(x: number, y: number): void {
    this.joyVec.set(x, y);
  }

  public triggerTouchJump(): void {
    if (this.phase === 'playing') {
      this.jumpBuffer = 0.14;
      this.jumpHeld = true;
    }
  }

  public releaseTouchJump(): void {
    this.jumpHeld = false;
  }

  public startDashCharge(): void {
    if (this.phase === 'playing') {
      this.dashHeld = true;
    }
  }

  public releaseDashCharge(): void {
    if (this.phase === 'playing' && this.dashHeld) {
      this.executeDashRelease();
    }
    this.dashHeld = false;
  }

  private executeDashRelease(): void {
    if (this.dashCharge < 0.2) {
      this.dashCharge = 0;
      return;
    }
    const power = 15.8 + this.dashCharge * 15.2;
    this.vel.x = -Math.sin(this.headingYaw) * power;
    this.vel.z = -Math.cos(this.headingYaw) * power;
    this.dashBurstTimer = 0.44 + this.dashCharge * 0.34;
    this.squashVel = -9.5;
    this.trauma = Math.min(1, this.trauma + 0.32);
    this.sfx.playDashRelease();
    this._tmpV.set(this.pos.x, this.pos.y + 0.3, this.pos.z);
    this.emitParticles(this._tmpV, 14, 'spark', COLORS.GOLD);
    this.spawnPopup('DASH!', '#FFD129', this.pos.x, this.pos.y + this.radius + 0.7, this.pos.z, 1.15);
    this.dashCharge = 0;
  }

  private canPickupRadius(reqRadius: number): boolean {
    if (this.tier >= 4) return true;
    const effective = this.feverTimer > 0 ? this.radius + 0.56 : this.radius;
    return effective >= reqRadius;
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.phase === 'victory' ? 'gameover' : this.phase;
  }

  private makePuzzleCallbacks(): PuzzleStepCallbacks {
    return {
      onToast: (msg, durationMs) => this.callbacks.onToast(msg, durationMs ?? 1400),
      onPopup: (text, color, x, y, z, scale) => this.spawnPopup(text, color, x, y, z, scale ?? 1.0),
      onSwitchSfx: (active) => this.sfx.playSwitchClick(active),
      onGateUnlockSfx: () => this.sfx.playGateUnlock(),
      onShrinkPopSfx: () => this.sfx.playShrinkPop(),
      onKeyPickupSfx: () => this.sfx.playKeyPickup(),
      onRelicSfx: () => this.sfx.playRelicChime(),
      onCannonFireSfx: () => this.sfx.playCannonFire(),
      onBarrierShatterSfx: () => this.sfx.playBarrierShatter(),
      onTimerTickSfx: (urgent) => this.sfx.playTimerTick(urgent),
      onCameraCue: (x, y, z, duration = 1.15) => {
        this.switchCamTarget.set(x, y, z);
        this.switchCamDuration = duration;
        this.switchCamTimer = duration;
      },
      onShrinkRequest: () => {
        if (this.stuckRecords.length === 0 && this.radius <= START_RADIUS + 0.05) return false;
        const popCount = Math.min(this.stuckRecords.length, Math.max(2, Math.ceil(this.stuckRecords.length * 0.45)));
        if (popCount > 0) {
          this.knockLooseStuckToys(popCount);
        } else {
          this.targetRadius = Math.max(START_RADIUS, this.targetRadius - 0.16);
          this.radius = Math.max(START_RADIUS, this.radius - 0.12);
        }
        const newTier =
          this.targetRadius >= TIER4_RADIUS
            ? 4
            : this.targetRadius >= TIER3_RADIUS
              ? 3
              : this.targetRadius >= TIER2_RADIUS
                ? 2
                : 1;
        this.tier = newTier;
        this.pushHudSnapshot(true);
        return true;
      },
      onVaultCleared: () => {
        if (this.phase === 'playing') this.triggerVictory(false);
      },
      onParticles: (x, y, z, count, colorHex) => {
        this._tmpV.set(x, y, z);
        this.emitParticles(this._tmpV, count, 'spark', colorHex);
      },
      onHitstop: (sec) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, sec);
      },
    };
  }

  private rebuildArenaForPreset(preset: DifficultyPreset, overrideArenaSize?: number): void {
    this.layout = createWorldLayout(overrideArenaSize ?? preset.arenaSize);
    if (this.builtArena) {
      this.builtArena.dispose();
      this.builtArena = null;
    }
    this.builtArena = buildPlayroomArena(
      this.arenaGroup,
      this.layout,
      this.mats,
      this.textures,
      this.isSoftwareGl,
      this.activeStageId,
      this.activeSeasonId
    );
    this.applyTimeOfDayImmediate(this.currentTimeOfDay);
    const sd = Math.max(34, Math.max(this.layout.halfX, this.layout.halfZ) + 12);
    this.sunLight.position.set(-sd * 0.68, Math.max(38, sd * 0.92), sd * 0.72);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = Math.max(130, sd * 3.3);
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  private clearDynamicEntities(): void {
    while (this.toysGroup.children.length) this.toysGroup.remove(this.toysGroup.children[0]);
    while (this.shadowsGroup.children.length) this.shadowsGroup.remove(this.shadowsGroup.children[0]);
    while (this.bumpersGroup.children.length) this.bumpersGroup.remove(this.bumpersGroup.children[0]);
    while (this.patrolsGroup.children.length) this.patrolsGroup.remove(this.patrolsGroup.children[0]);
    while (this.bossGroup.children.length) this.bossGroup.remove(this.bossGroup.children[0]);
    while (this.stuckToysPivot.children.length) this.stuckToysPivot.remove(this.stuckToysPivot.children[0]);
    this.toys = [];
    this.stuckRecords = [];
    this.bumpers = [];
    this.patrols = [];
    this.bossActive = false;
    this.bossHp = 0;
    this.bossHpParts = [];
    this.bossAuraRing = null;
    this.toySeq = 0;
  }

  private spawnDemoToysForTitle(): void {
    this.clearDynamicEntities();
    const hubSample: ToyType[] = ['alphabet_cube', 'gold_star', 'rubber_duck', 'toy_car', 'marble', 'magnet_pickup'];
    hubSample.forEach((tp, i) => {
      const a = (i / hubSample.length) * Math.PI * 2;
      const r = this.layout.rugRadius * 0.72;
      this.addToy(
        tp,
        tp === 'toy_car' || tp === 'rubber_duck' ? 2 : 1,
        Math.cos(a) * r,
        0,
        Math.sin(a) * r + this.layout.trainTrack.centerZ,
        false,
        tp === 'gold_star'
      );
    });
    const loftSamples: ToyType[] = ['castle_block', 'toy_train', 'teddy_block', 'beach_ball'];
    loftSamples.forEach((tp, i) => {
      const x = -this.layout.loft.rect.maxX * 0.55 + (i / 3) * (this.layout.loft.rect.maxX * 1.1);
      const z = (this.layout.loft.rect.minZ + this.layout.loft.rect.maxZ) / 2;
      this.addToy(tp, 3, x, this.layout.loft.height, z, false, i === 1);
    });
    for (const slide of this.layout.slides) {
      for (let s = 1; s <= 3; s++) {
        const pt = sampleSlidePoint(slide, s / 4);
        this.addToy('gold_star', 1, pt.x, pt.y + 0.15, pt.z, true, false);
      }
    }
    this.spinningTopObj.visible = true;
    this.topPos.set(4.5, 0, -2.5);
    this.topVel.set(3.2, 0, 2.4);
  }

  private addToy(
    type: ToyType,
    tier: number,
    x: number,
    y: number,
    z: number,
    isBonus: boolean,
    isGolden = false
  ): ToyEntity {
    const colorIdx = Math.floor(this.rng() * PALETTE.length);
    const built = buildToyMesh(type, colorIdx, this.mats, this.toyGeos);
    if (isGolden && type !== 'gold_star' && type !== 'magnet_pickup') {
      const goldMat = this.mats.get(COLORS.GOLD, 'metal', 0.35);
      built.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).material = goldMat;
        }
      });
    }
    // Add subtle collectible floor ring highlight if no custom aura ring exists
    let auraRing = built.auraRing;
    if (!auraRing && !isBonus && this.phase === 'playing') {
      const ringMat = this.mats.get(COLORS.MINT, 'plastic', 0.45);
      const rMesh = new THREE.Mesh(this.subtleRingGeo, ringMat);
      rMesh.position.y = 0.05;
      rMesh.scale.setScalar(tier === 1 ? 0.72 : tier === 2 ? 1.15 : 1.5);
      rMesh.visible = tier === 1;
      built.group.add(rMesh);
      auraRing = rMesh;
    }

    built.group.position.set(x, y, z);
    built.group.rotation.y = this.rng() * Math.PI * 2;
    this.toysGroup.add(built.group);

    const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
    const shScale = tier === 1 ? 0.48 : tier === 2 ? 0.78 : 1.1;
    sh.position.set(x, y + 0.068, z);
    sh.scale.setScalar(shScale);
    this.shadowsGroup.add(sh);

    const reqRadius = tier === 1 ? 0.0 : tier === 2 ? TIER2_RADIUS : TIER3_RADIUS;
    const tinyMult = this.activeMutator === 'tiny_world' ? 1.8 : 1.0;
    const growth =
      (tier === 1 ? 0.025 : tier === 2 ? 0.034 : 0.044) * this.preset.growthMult * tinyMult;
    const hitRadius = tier === 1 ? 0.38 : tier === 2 ? 0.58 : 0.85;

    const entity: ToyEntity = {
      id: `t_${++this.toySeq}`,
      type,
      tier,
      mesh: built.group,
      shadowMesh: sh,
      auraRing,
      pos: new THREE.Vector3(x, y, z),
      baseY: y,
      reqRadius,
      growth: type === 'magnet_pickup' ? 0.02 : isGolden ? growth * 1.6 : growth,
      hitRadius,
      collected: false,
      isBonus,
      isGolden,
      bobPhase: this.rng() * Math.PI * 2,
      magnetPulling: false,
    };
    this.toys.push(entity);
    if (!isBonus) this.totalGoal++;
    return entity;
  }

  private spawnPopup(
    text: string,
    color: string,
    x: number,
    y: number,
    z: number,
    scale = 1
  ): void {
    if (this.popups.length > 24) this.popups.shift();
    this.popups.push({
      text,
      color,
      worldPos: new THREE.Vector3(x, y, z),
      vy: 2.2,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private emitParticles(
    origin: THREE.Vector3,
    count: number,
    kind: ParticleItem['kind'],
    fixedColor?: number
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.kind = kind;
      p.pos.copy(origin);

      const angle = Math.random() * Math.PI * 2;
      if (kind === 'confetti') {
        const spd = 2.6 + Math.random() * 6.4;
        p.vel.set(Math.cos(angle) * spd, 4.8 + Math.random() * 6.4, Math.sin(angle) * spd);
        p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        p.rotVel.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
        p.color.setHex(fixedColor ?? PALETTE[Math.floor(Math.random() * PALETTE.length)]);
        p.scale = 0.85 + Math.random() * 0.65;
        p.life = 1.35 + Math.random() * 0.7;
        p.gravity = 13.5;
      } else if (kind === 'dust') {
        const spd = 0.6 + Math.random() * 1.4;
        p.pos.x += (Math.random() - 0.5) * 0.45;
        p.pos.z += (Math.random() - 0.5) * 0.45;
        p.vel.set(Math.cos(angle) * spd, 0.9 + Math.random() * 1.4, Math.sin(angle) * spd);
        p.rot.set(0, 0, 0);
        p.rotVel.set(2, 2, 2);
        p.color.setHex(fixedColor ?? 0xf9ebd2);
        p.scale = 0.7 + Math.random() * 0.5;
        p.life = 0.42 + Math.random() * 0.22;
        p.gravity = 0.8;
      } else {
        const spd = 1.4 + Math.random() * 3.0;
        p.vel.set(Math.cos(angle) * spd, 2.2 + Math.random() * 2.8, Math.sin(angle) * spd);
        p.rot.set(Math.random() * 6, Math.random() * 6, 0);
        p.rotVel.set(8, 8, 8);
        p.color.setHex(fixedColor ?? PALETTE[Math.floor(Math.random() * PALETTE.length)]);
        p.scale = 0.65 + Math.random() * 0.48;
        p.life = 0.48 + Math.random() * 0.26;
        p.gravity = 4.2;
      }
      p.maxLife = p.life;
    }
  }

  private recordDiscovery(id: string, isGolden = false): void {
    let changed = false;
    if (!this.save.discoveredToys.includes(id)) {
      this.save.discoveredToys.push(id);
      changed = true;
    }
    if (isGolden && !this.save.goldenToys.includes(id)) {
      this.save.goldenToys.push(id);
      changed = true;
    }
    if (changed) this.persistSave();
  }

  private advanceMission(id: string, amount = 1, setExact = false): void {
    for (const m of this.save.missions) {
      if (m.id !== id || m.completed) continue;
      const def = MISSIONS_POOL.find((d) => d.id === id);
      if (!def) continue;
      m.progress = setExact ? Math.max(m.progress, amount) : m.progress + amount;
      if (m.progress >= def.target) {
        m.progress = def.target;
        m.completed = true;
        this.save.coins += def.rewardCoins;
        this.coinsEarnedThisRun += def.rewardCoins;
        this.sfx.playMissionComplete();
        this.callbacks.onToast(`MISSION DONE · +${def.rewardCoins} COINS!`, 2400);
        this.persistSave();
      }
    }
  }

  private triggerVictory(failedTimeout = false): void {
    if (this.phase === 'victory') return;
    this.phase = 'victory';
    this.failedTimeout = failedTimeout;
    this.victorySlowMoTimer = 2.2;
    this.victoryDelayTimer = 0.95;
    this.victoryModalSent = false;

    if (!failedTimeout) {
      this.sfx.playVictory();
      this.trauma = 0.55;
      this.tierAuraTimer = 1.1;
      this._tmpV.set(this.pos.x, this.pos.y + this.radius + 1.0, this.pos.z);
      this.emitParticles(this._tmpV, 95, 'confetti');

      if (this.hintsUsed === 0) this.advanceMission('no_hint', 1, true);

      const pct = this.totalGoal > 0 ? this.collectedGoal / this.totalGoal : 1;
      const targetPct = this.activeCampaignLevel?.targetPct ?? this.preset.targetPct;
      let stars: number;
      let rank: RankGrade;
      if (this.mode === 'puzzle' && this.puzzleLayout) {
        const pHud = this.puzzleWorld.getHudState();
        const mastery = computePuzzleMastery({
          cleared: !failedTimeout,
          relicsCollected: pHud.puzzleRelicsFound,
          totalRelics: pHud.puzzleRelicsTotal,
          hintsUsed: this.hintsUsed,
          elapsedSec: this.elapsed,
          parTimeSec: this.puzzleLayout.parTimeSec,
        });
        stars = mastery.stars;
        rank = mastery.rank;
      } else {
        stars = computeStars(pct, targetPct, this.hintsUsed, this.elapsed, this.preset.parTimeSec);
        rank = computeRank({
          pct,
          targetPct: this.preset.targetPct,
          elapsed: this.elapsed,
          maxCombo: this.maxCombo,
          hintsUsed: this.hintsUsed,
          mode: this.mode,
        });
      }

      const mutMult = MUTATORS.find((m) => m.id === this.activeMutator)?.coinMult ?? 1;
      const coinReward = Math.round((15 + stars * 12 + (rank === 'S+' ? 25 : rank === 'S' ? 15 : 0)) * mutMult);
      this.save.coins += coinReward;
      this.coinsEarnedThisRun += coinReward;

      if (this.mode === 'classic' || this.mode === 'puzzle') {
        const prev = this.save.records[this.preset.id];
        if (!prev || stars > prev.stars || (stars === prev.stars && this.elapsed < prev.bestTime)) {
          this.save.records[this.preset.id] = { stars, bestTime: this.elapsed, bestRank: rank };
        }
      } else if (this.mode === 'campaign' && this.activeCampaignLevel) {
        const lvl = this.activeCampaignLevel.level;
        const prev = this.save.campaignProgress[lvl];
        if (!prev || stars > prev.stars || (stars === prev.stars && this.elapsed < prev.bestTime)) {
          this.save.campaignProgress[lvl] = { stars, bestTime: this.elapsed };
        }
      } else if (this.mode === 'daily') {
        if (!this.save.dailyBestTime || this.elapsed < this.save.dailyBestTime) {
          this.save.dailyBestTime = this.elapsed;
        }
      } else if (this.mode === 'tinygiant') {
        if (!this.save.tinyGiantBestTime || this.elapsed < this.save.tinyGiantBestTime) {
          this.save.tinyGiantBestTime = this.elapsed;
        }
      } else if (this.mode === 'timetrial') {
        if (!this.save.timeTrialBestTime || this.elapsed < this.save.timeTrialBestTime) {
          this.save.timeTrialBestTime = this.elapsed;
          this.save.timeTrialGhost = this.currentGhost.slice(0, 480);
        }
      }
      this.bridge.submitScore(Math.round(pct * 1000 + this.maxCombo * 25), this.mode);
      this.persistSave();

      // Auto-unlock new stages based on total stars!
      const newTotalStars = sumTotalStars(this.save.records, this.save.campaignProgress);
      STAGES.forEach((st) => {
        if (newTotalStars >= st.unlockStars && !this.save.unlockedStages.includes(st.id)) {
          this.save.unlockedStages.push(st.id);
          this.callbacks.onToast(`NEW STAGE UNLOCKED: ${st.name.toUpperCase()}!`, 2800);
        }
      });
    } else if (this.mode === 'brawl') {
      this.brawlWinner =
        this.brawlP1Score > this.brawlP2Score
          ? 'p1'
          : this.brawlP2Score > this.brawlP1Score
            ? 'p2'
            : 'tie';
    } else if (this.mode === 'endless' && this.radius * 2 > this.save.endlessBestSize) {
      this.save.endlessBestSize = this.radius * 2;
      this.persistSave();
    }

    this.sfx.stopMusic();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  private buildOnlineLeaderboard(): LeaderboardEntry[] {
    if (!this.mp.active && this.mode !== 'multiplayer') return [];
    const list: Array<{ id: string; name: string; color: string; score: number; isSelf: boolean }> = [
      {
        id: this.mp.selfId,
        name: this.save.playerName || 'You',
        color: this.save.playerBadgeColor || '#FF6B6B',
        score: Math.round(this.radius * 100) + this.totalRolled,
        isSelf: true,
      },
      ...this.onlineConnectedPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        score: Math.round(p.r * 100) + p.collected,
        isSelf: false,
      })),
    ];
    list.sort((a, b) => b.score - a.score);
    return list.map((item, idx) => ({ ...item, isLeader: idx === 0 }));
  }

  private makeHudSnapshot(): HudSnapshot {
    const pct = this.totalGoal > 0 ? this.collectedGoal / this.totalGoal : 0;
    const rank = computeRank({
      pct,
      targetPct: this.activeCampaignLevel?.targetPct ?? this.preset.targetPct,
      elapsed: this.elapsed,
      maxCombo: this.maxCombo,
      hintsUsed: this.hintsUsed,
      mode: this.mode,
    });
    return {
      phase: this.phase,
      mode: this.mode,
      diffIdx: this.selectedDiffIdx,
      tier: this.tier,
      collectedGoal: this.collectedGoal,
      totalGoal: this.totalGoal,
      totalRolled: this.totalRolled,
      targetPct: this.activeCampaignLevel?.targetPct ?? this.preset.targetPct,
      elapsed: this.elapsed,
      timeRemaining: this.timeRemaining,
      hintsLeft: this.hintsLeft,
      combo: this.combo,
      maxCombo: this.maxCombo,
      feverPct: this.feverTimer > 0 ? (this.feverTimer / FEVER_DURATION) * 100 : this.feverMeter,
      feverActive: this.feverTimer > 0,
      magnetRemaining: Math.max(0, this.magnetTimer),
      dashCharge: this.dashCharge,
      overflowActive: this.overflowTimer > 0,
      camShort: CAMERA_MODES[this.camModeIdx].short,
      muted: this.sfx.muted,
      zoneId: this.currentZone,
      fortSmashed: this.fortSmashed,
      topActive: this.topActive,
      radiusMeters: this.radius * 2,
      victoryStars: this.failedTimeout
        ? 0
        : computeStars(
            pct,
            this.activeCampaignLevel?.targetPct ?? this.preset.targetPct,
            this.hintsUsed,
            this.elapsed,
            this.preset.parTimeSec
          ),
      victoryPct: Math.round(pct * 100),
      victoryRank: rank,
      coinsEarned: this.coinsEarnedThisRun,
      failedTimeout: this.failedTimeout,
      stageId: this.activeStageId,
      seasonId: this.activeSeasonId,
      timeOfDay: this.currentTimeOfDay,
      mutatorId: this.activeMutator,
      campaignLevel: this.activeCampaignLevel?.level ?? null,
      bossName: this.bossName,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossActive: this.bossActive,
      activeForm: this.activeForm,
      formRemaining: Math.max(0, this.formTimer),
      formChargeType: this.formChargeType,
      formChargeCount: this.formChargeCount,
      photoMode: this.photoMode,
      recording: this.recording,
      clipReady: Boolean(this.clipUrl),
      brawlP1Score: this.brawlP1Score,
      brawlP2Score: this.brawlP2Score,
      brawlP1Tier: this.tier,
      brawlP2Tier: this.brawlP2Tier,
      brawlWinner: this.brawlWinner,
      onlineActive: this.mp.active,
      onlineMode: this.mp.onlineMode,
      onlineCode: this.mp.roomCode,
      onlineStatus: this.onlineStatus,
      onlinePlayers: this.onlineConnectedPlayers,
      onlineLeaderboard: this.buildOnlineLeaderboard(),
      sandboxSelectedKind: this.sandboxSelectedKind,
      sandboxCount: this.sandboxItems.length,
      hudScale: this.save.hudScale ?? 1,
      reducedShake: Boolean(this.save.reducedShake),
      musicVolume: this.save.musicVolume ?? 0.35,
      hapticsEnabled: this.save.hapticsEnabled !== false,
      ...this.puzzleWorld.getHudState(),
      qualityMode: this.qualityMode,
    };
  }

  private pushHudSnapshot(force = false): void {
    const now = this.elapsedReal;
    if (!force && now - this.lastHudPush < 0.1) return;
    this.lastHudPush = now;
    this.callbacks.onHudUpdate(this.makeHudSnapshot());
  }

  private drawPopups(): void {
    const ctx = this.popupCtx;
    const canvas = this.popupCanvas;
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (this.popups.length === 0 || this.phase !== 'playing') return;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Online multiplayer floating name tags, leader crown, and emote bubbles
    if ((this.mp.active || this.mode === 'multiplayer') && this.phase === 'playing') {
      const board = this.buildOnlineLeaderboard();
      const leaderId = board.find((e) => e.isLeader)?.id ?? null;
      for (const p of this.onlineConnectedPlayers) {
        this._projV.set(p.x, p.y + p.r * 2 + 0.9, p.z).project(this.camera);
        if (this._projV.z > 1) continue;
        const sx = (this._projV.x * 0.5 + 0.5) * w;
        const sy = (-this._projV.y * 0.5 + 0.5) * h;
        ctx.save();
        const tag = `${p.id === leaderId ? '👑 ' : ''}${p.name}`;
        ctx.font = '700 13px "Varela Round", system-ui, sans-serif';
        const tw = ctx.measureText(tag).width + 14;
        ctx.fillStyle = p.color || '#4DA8E0';
        ctx.strokeStyle = '#333847';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(sx - tw / 2, sy - 11, tw, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(tag, sx, sy);
        if (p.emote && p.emoteTimer > 0) {
          const em = EMOTES.find((e) => e.id === p.emote);
          if (em) {
            ctx.font = '700 22px system-ui, sans-serif';
            ctx.fillText(em.symbol, sx, sy - 26);
          }
        }
        ctx.restore();
      }
      if (this.selfEmote && this.selfEmoteTimer > 0) {
        this._projV.set(this.pos.x, this.pos.y + this.radius * 2 + 1.0, this.pos.z).project(this.camera);
        if (this._projV.z <= 1) {
          const sx = (this._projV.x * 0.5 + 0.5) * w;
          const sy = (-this._projV.y * 0.5 + 0.5) * h;
          const em = EMOTES.find((e) => e.id === this.selfEmote);
          if (em) {
            ctx.save();
            ctx.font = '700 26px system-ui, sans-serif';
            ctx.fillText(em.symbol, sx, sy);
            ctx.restore();
          }
        }
      }
    }

    for (const p of this.popups) {
      this._projV.copy(p.worldPos).project(this.camera);
      if (this._projV.z > 1) continue;
      const sx = (this._projV.x * 0.5 + 0.5) * w;
      const sy = (-this._projV.y * 0.5 + 0.5) * h;
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.55)));
      const popScale = p.scale * (1 + (1 - p.life / p.maxLife) * 0.28);
      const fontSize = Math.round(20 * popScale);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${fontSize}px "Lilita One", system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#333847';
      ctx.strokeText(p.text, sx, sy);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, sy);
      ctx.restore();
    }
  }

  private drawMinimap(): void {
    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    if (!ctx || !canvas || this.phase !== 'playing') return;

    const w = canvas.width;
    const h = canvas.height;
    const pad = 8;
    const innerW = w - pad * 2;
    const innerH = h - pad * 2;
    const { halfX, halfZ } = this.layout;
    const toX = (wx: number) => pad + ((wx + halfX) / (halfX * 2)) * innerW;
    const toY = (wz: number) => pad + ((wz + halfZ) / (halfZ * 2)) * innerH;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(253, 245, 227, 0.92)';
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 14);
    ctx.fill();

    (Object.keys(this.layout.zones) as ZoneId[]).forEach((zId) => {
      const r = this.layout.zones[zId];
      ctx.fillStyle = ZONE_META[zId].mapTint;
      ctx.fillRect(toX(r.minX), toY(r.minZ), toX(r.maxX) - toX(r.minX), toY(r.maxZ) - toY(r.minZ));
    });

    ctx.fillStyle = 'rgba(220, 165, 108, 0.85)';
    for (const ramp of this.layout.ramps) {
      ctx.fillRect(toX(ramp.minX), toY(ramp.zHigh), toX(ramp.maxX) - toX(ramp.minX), toY(ramp.zLow) - toY(ramp.zHigh));
    }

    // Cardboard fort line
    ctx.save();
    ctx.strokeStyle = this.fortSmashed ? 'rgba(107, 203, 119, 0.65)' : '#9E7140';
    ctx.lineWidth = 3;
    if (this.fortSmashed) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(-this.layout.fort.halfWidth), toY(this.layout.fort.centerZ));
    ctx.lineTo(toX(this.layout.fort.halfWidth), toY(this.layout.fort.centerZ));
    ctx.stroke();
    ctx.restore();

    // Remaining toys
    for (const t of this.toys) {
      if (t.collected) continue;
      const collectible = this.canPickupRadius(t.reqRadius);
      ctx.fillStyle =
        t.type === 'magnet_pickup'
          ? '#E63946'
          : t.type === 'gold_star' || t.isGolden
            ? '#FFB703'
            : collectible
              ? t.tier === 1
                ? '#6BCB77'
                : t.tier === 2
                  ? '#4DA8E0'
                  : '#9B5DE5'
              : 'rgba(51, 56, 71, 0.25)';
      ctx.beginPath();
      ctx.arc(toX(t.pos.x), toY(t.pos.z), t.type === 'gold_star' || t.type === 'magnet_pickup' ? 3.2 : collectible ? 2.3 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Patrol toys & Active Roombas (with stolen count indicator)
    for (const p of this.patrols) {
      if (p.collected) continue;
      const rx = toX(p.pos.x);
      const ry = toY(p.pos.z);
      if (p.kind === 'roomba') {
        ctx.fillStyle = '#3B4252';
        ctx.strokeStyle = p.stolenToys.length > 0 ? '#FFD129' : '#FF6B6B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#E63946';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 3.6);
        ctx.lineTo(rx + 3.2, ry);
        ctx.lineTo(rx, ry + 3.6);
        ctx.lineTo(rx - 3.2, ry);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Train cars on radar
    if (this.builtArena) {
      ctx.fillStyle = '#4DA8E0';
      for (const tc of this.builtArena.trainCars) {
        if (tc.rolled) continue;
        ctx.beginPath();
        ctx.arc(toX(tc.group.position.x), toY(tc.group.position.z), tc.isLoco ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Boss Toy marker on radar
    if (this.bossActive && this.bossHp > 0) {
      const bx = toX(this.layout.bossSpawn.x);
      const by = toY(this.layout.bossSpawn.z);
      ctx.strokeStyle = '#E63946';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 5.2 + Math.sin(this.elapsedReal * 6) * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFD129';
      ctx.beginPath();
      ctx.arc(bx, by, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Puzzle mode contraption markers (plates, keys, relics, vault, smart hint)
    if (this.puzzleWorld.isActive()) {
      for (const m of this.puzzleWorld.getRadarMarkers()) {
        const mx = toX(m.x);
        const my = toY(m.z);
        if (m.pulse) {
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mx, my, m.r + 2.4 + Math.sin(this.elapsedReal * 8) * 1.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hint beacon line & pulsing target marker
    const px = toX(this.pos.x);
    const py = toY(this.pos.z);
    if (this.hintTarget && !this.hintTarget.collected) {
      const hx = toX(this.hintTarget.pos.x);
      const hy = toY(this.hintTarget.pos.z);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 183, 3, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 4.4 + Math.sin(this.elapsedReal * 10) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spinning top pulsing indicator
    if (this.topActive) {
      const tx = toX(this.topPos.x);
      const ty = toY(this.topPos.z);
      ctx.strokeStyle = '#FF6B6B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 5 + Math.sin(this.elapsedReal * 8) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFD129';
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player dot & facing notch
    ctx.fillStyle = this.feverTimer > 0 ? '#FFD129' : '#FF6B6B';
    ctx.strokeStyle = '#333847';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#333847';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.sin(this.headingYaw) * 9, py - Math.cos(this.headingYaw) * 9);
    ctx.stroke();

    ctx.strokeStyle = '#333847';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(1.25, 1.25, w - 2.5, h - 2.5, 13);
    ctx.stroke();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.sfx.unlock();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.introActive) return;
    if (e.repeat && ['Space', 'KeyP', 'Escape', 'KeyR', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      return;
    }

    this.keys.add(e.code);

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.sfx.playClick();
        this.startGame(this.selectedDiffIdx, this.mode);
      }
      return;
    }

    if (e.code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'victory')) {
      this.sfx.playClick();
      if (this.mode === 'puzzle' && this.phase === 'playing' && !e.shiftKey) {
        this.resetPuzzleRoom();
      } else {
        this.startGame(this.selectedDiffIdx, this.mode);
      }
      return;
    }

    if (e.code === 'Escape') {
      if (this.photoMode) {
        this.togglePhotoMode();
      } else if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (e.code === 'KeyP') {
      if (this.phase === 'playing' || this.photoMode) this.togglePhotoMode();
      return;
    }

    if (this.phase === 'playing' && !this.photoMode) {
      if (e.code === 'Space') {
        this.jumpBuffer = 0.14;
        this.jumpHeld = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.dashHeld = true;
      }
      if (e.code === 'KeyF') {
        this.actionHeld = true;
      }
      if (e.code === 'KeyC') this.cycleCamera();
      if (e.code === 'KeyH') this.triggerHint();
      if (e.code === 'KeyM') this.toggleMute();
      // Emote pings 1-4
      if (e.code === 'Digit1') this.triggerEmote('wave');
      if (e.code === 'Digit2') this.triggerEmote('star');
      if (e.code === 'Digit3') this.triggerEmote('laugh');
      if (e.code === 'Digit4') this.triggerEmote('dash');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') {
      this.actionHeld = false;
    }
    if (e.code === 'Space') {
      this.jumpHeld = false;
      if (this.vel.y > 4.2 && !this.grounded) this.vel.y *= 0.55;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (this.dashHeld && this.phase === 'playing') this.executeDashRelease();
      this.dashHeld = false;
    }
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.joyVec.set(0, 0);
    this.dragging = false;
    this.dragPtrId = null;
    this.jumpHeld = false;
    this.dashHeld = false;
  };

  private onVisibilityChange = (): void => {
    this.onBlur();
    if (document.hidden) {
      if (this.mutedBeforeHidden === null) {
        this.mutedBeforeHidden = this.sfx.muted;
      }
      this.sfx.setMuted(true);
      if (this.phase === 'playing' && !this.photoMode && this.mode !== 'multiplayer') {
        this.wasPausedByVisibility = true;
        this.togglePause();
      }
      this.sfx.setRainAmbience(false);
    } else {
      if (this.mutedBeforeHidden !== null) {
        this.sfx.setMuted(this.mutedBeforeHidden);
        this.mutedBeforeHidden = null;
      }
      if (this.wasPausedByVisibility) {
        this.wasPausedByVisibility = false;
        this.sfx.setRainAmbience(this.currentTimeOfDay === 'rainy');
      }
      this.lastPerfTime = performance.now();
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.photoMode) {
      e.preventDefault();
      this.adjustPhotoZoom(e.deltaY * 0.01);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sfx.unlock();
    if (e.target !== this.renderer.domElement) return;
    if (this.mode === 'sandbox' && this.phase === 'playing' && e.button === 0 && e.shiftKey) {
      this.placeSandboxItemAtPointer(e);
      return;
    }
    if (this.dragPtrId !== null) return;
    this.dragPtrId = e.pointerId;
    this.dragging = true;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.dragPtrId) return;
    const dx = e.clientX - this.lastPtrX;
    const dy = e.clientY - this.lastPtrY;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    if (this.photoMode) {
      this.photoYaw -= dx * 0.008;
      this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dy * 0.005, 0.08, 1.35);
      return;
    }
    if (this.phase !== 'playing') return;
    this.camYaw -= dx * 0.007;
    this.camPitchOffset = THREE.MathUtils.clamp(this.camPitchOffset + dy * 0.004, -0.32, 0.44);
    this.freeLookCooldown = 0.55;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPtrId || this.dragPtrId === null) {
      this.dragging = false;
      this.dragPtrId = null;
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onToast('GRAPHICS CONTEXT LOST — RESTORING...', 2200);
  };

  private onContextRestored = (): void => {
    this.rebuildArenaForPreset(this.preset);
    this.applyTimeOfDayImmediate(this.currentTimeOfDay);
    this.callbacks.onToast('GRAPHICS RESTORED!', 1600);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
        if (this.popupCanvas) {
          this.popupCanvas.width = w;
          this.popupCanvas.height = h;
        }
      }
    });
    this.resizeObserver.observe(this.container);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0, (nowMs - this.lastPerfTime) / 1000);
    this.lastPerfTime = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedReal += dt;

    this.updateAmbientWorld(dt);

    if (this.phase === 'title') {
      this.titleOrbit += dt * 0.16;
      const orbitR = Math.max(15.5, this.layout.halfX * 0.82);
      this.camera.position.set(
        Math.sin(this.titleOrbit) * orbitR,
        9.0 + Math.sin(this.titleOrbit * 1.6) * 1.1,
        Math.cos(this.titleOrbit) * orbitR * 0.8
      );
      this.camera.lookAt(0, 1.1, 0.4);
      this.playerRoot.position.set(0, 0.55, this.layout.trainTrack.centerZ);
      this.playerRoot.scale.setScalar(0.55);
      this.ballRollPivot.rotation.y += dt * 0.7;
      this.playerShadow.position.set(0, 0.068, this.layout.trainTrack.centerZ);
      this.playerShadow.scale.setScalar(0.68);
      this.animateToySparkles(dt);
      // Animate live Spinning Top on the title screen!
      this.topPos.addScaledVector(this.topVel, dt);
      if (Math.abs(this.topPos.x) > this.layout.halfX * 0.55) this.topVel.x *= -1;
      if (this.topPos.z < this.layout.loft.rect.maxZ + 2.5 || this.topPos.z > this.layout.fort.centerZ - 2.2) {
        this.topVel.z *= -1;
      }
      this.spinningTopObj.position.set(this.topPos.x, 0, this.topPos.z);
      this.spinningTopObj.rotation.y += dt * 14;
    } else if (this.phase === 'playing' && !this.photoMode) {
      if (rawDt > 0.001 && !this.isSoftwareGl) {
        this.fpsSamples.push(1 / rawDt);
        this.qualityCheckAccum += dt;
        if (this.qualityCheckAccum > 3.5 && this.fpsSamples.length > 20) {
          const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
          this.fpsSamples = [];
          this.qualityCheckAccum = 0;
          if (avg < 36 && this.qualityStep < 2) {
            this.qualityStep++;
            if (this.builtArena) this.builtArena.dustMotes.visible = this.qualityStep < 2;
            this.sunLight.castShadow = this.qualityStep === 0;
          }
        }
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
        this.updateBossToy(dt);
        this.updateAiAndDominoes(dt);
        this.updateSandboxFountains(dt);
        if (this.mode === 'brawl') this.updateBrawlP2(dt);
        if (this.mode === 'multiplayer' || this.mp.active) this.updateOnlineSync(dt);
      }
      this.updateTimeOfDay(dt);
      this.updateParticles(dt);
      this.updateFortDebris(dt);
      this.updatePopups(dt);
      this.updateFollowCamera(dt, false);
      this.pushHudSnapshot(false);
      if (this.elapsedReal - this.lastMinimapDraw > 0.08) {
        this.lastMinimapDraw = this.elapsedReal;
        this.drawMinimap();
      }
      this.drawPopups();
    } else if (this.photoMode) {
      const tx = this.pos.x;
      const ty = this.pos.y + this.radius * 0.9;
      const tz = this.pos.z;
      this.camera.position.set(
        tx + Math.sin(this.photoYaw) * Math.cos(this.photoPitch) * this.photoZoom,
        ty + Math.sin(this.photoPitch) * this.photoZoom,
        tz + Math.cos(this.photoYaw) * Math.cos(this.photoPitch) * this.photoZoom
      );
      this.camera.lookAt(tx, ty, tz);
    } else if (this.phase === 'victory') {
      const slowScale = this.victorySlowMoTimer > 0 ? 0.35 : 0.75;
      this.victorySlowMoTimer = Math.max(0, this.victorySlowMoTimer - dt);
      if (!this.victoryModalSent) {
        this.victoryDelayTimer -= dt;
        if (this.victoryDelayTimer <= 0) {
          this.victoryModalSent = true;
          this.callbacks.onVictoryReady(this.makeHudSnapshot());
        }
      }
      this.updateParticles(dt * slowScale);
      this.updateFortDebris(dt * slowScale);
      this.updateFollowCamera(dt, true);
    }

    // Dual Split-Screen rendering for local 2P Brawl duel (disabled while in Photo Mode)
    if (this.mode === 'brawl' && this.phase === 'playing' && !this.photoMode) {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const hw = Math.floor(w / 2);
      this.renderer.setScissorTest(true);
      this.camera.aspect = Math.max(0.5, hw / h);
      this.camera.updateProjectionMatrix();
      this.renderer.setViewport(0, 0, hw, h);
      this.renderer.setScissor(0, 0, hw, h);
      this.renderer.render(this.scene, this.camera);

      this.camera2.aspect = Math.max(0.5, (w - hw) / h);
      this.camera2.updateProjectionMatrix();
      this.camera2.position.set(this.brawlP2Pos.x, this.brawlP2Pos.y + 5.6 + this.brawlP2Radius * 2.2, this.brawlP2Pos.z + 7.2 + this.brawlP2Radius * 2.0);
      this.camera2.lookAt(this.brawlP2Pos.x, this.brawlP2Pos.y + this.brawlP2Radius, this.brawlP2Pos.z);
      this.renderer.setViewport(hw, 0, w - hw, h);
      this.renderer.setScissor(hw, 0, w - hw, h);
      this.renderer.render(this.scene, this.camera2);
      this.renderer.setScissorTest(false);
    } else {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const targetAspect = w / h;
      if (Math.abs(this.camera.aspect - targetAspect) > 0.005) {
        this.camera.aspect = targetAspect;
        this.camera.updateProjectionMatrix();
      }
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateAmbientWorld(dt: number): void {
    if (!this.builtArena) return;
    if (this.phase !== 'paused') {
      this.trainPhase += dt * 0.42 * this.preset.trainSpeedMult;
    }
    const { radiusX, radiusZ, centerX, centerZ } = this.layout.trainTrack;
    for (const tc of this.builtArena.trainCars) {
      if (tc.rolled) continue;
      const p = this.trainPhase + tc.phaseOffset;
      const tx = centerX + Math.cos(p) * radiusX;
      const tz = centerZ + Math.sin(p) * radiusZ;
      const nx = centerX + Math.cos(p + 0.08) * radiusX;
      const nz = centerZ + Math.sin(p + 0.08) * radiusZ;
      tc.group.position.set(tx, 0.06, tz);
      tc.group.rotation.y = Math.atan2(nx - tx, nz - tz);
    }

    // Toybox lid flips wide open during Overflow frenzy
    const targetLidRot = this.overflowTimer > 0 ? -1.85 + Math.sin(this.elapsedReal * 18) * 0.08 : -1.1;
    this.builtArena.toyboxLid.rotation.z = THREE.MathUtils.lerp(
      this.builtArena.toyboxLid.rotation.z,
      targetLidRot,
      Math.min(1, dt * 8)
    );

    this.builtArena.dustMotes.rotation.y += dt * 0.02;
    this.builtArena.dustMotes.position.y = Math.sin(this.elapsedReal * 0.55) * 0.25;

    this.builtArena.jumpPadVisuals.forEach((v) => {
      if (v.pulse > 0) {
        v.pulse = Math.max(0, v.pulse - dt * 4.2);
        const s = 1 + Math.sin(v.pulse * Math.PI) * 0.28;
        v.capMesh.scale.set(s, v.springCoil ? 1 : 0.48 / s, s);
        if (v.springCoil) {
          v.springCoil.scale.y = 1 + Math.sin(v.pulse * Math.PI) * 0.85;
          v.capMesh.position.y = 0.44 + Math.sin(v.pulse * Math.PI) * 0.34;
        }
      }
    });
  }

  private animateToySparkles(dt: number): void {
    const cullSq = 36 * 36;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    for (const toy of this.toys) {
      if (toy.collected) continue;
      if (toy.type === 'gold_star' || toy.type === 'magnet_pickup' || toy.isGolden) {
        const dx = toy.pos.x - cx;
        const dz = toy.pos.z - cz;
        if (dx * dx + dz * dz > cullSq && !toy.magnetPulling) continue;
        toy.mesh.rotation.y += dt * (toy.type === 'magnet_pickup' ? 3.2 : 2.3);
        if (!toy.magnetPulling) {
          toy.mesh.position.y = toy.baseY + Math.sin(this.elapsedReal * 3.2 + toy.bobPhase) * 0.14;
        }
        if (toy.auraRing) {
          const s = (toy.type === 'magnet_pickup' ? 1.35 : 1) * (1 + Math.sin(this.elapsedReal * 5 + toy.bobPhase) * 0.14);
          toy.auraRing.scale.setScalar(s);
          toy.auraRing.rotation.z += dt * 2.2;
        }
      }
    }
  }

  private emitTrailParticle(horizSpd: number): void {
    const trail = this.save.selectedTrail;
    const boost = this.dashBurstTimer > 0 || this.feverTimer > 0 ? 2.2 : 1.0;
    if (this.save.selectedSkin === 'disco' && horizSpd > 1.8 && Math.random() < 0.35) {
      this._tmpV.set(this.pos.x, this.pos.y + this.radius * 0.9, this.pos.z);
      this.emitParticles(this._tmpV, 1, 'spark', 0xffffff);
    }

    if (trail === 'classic') {
      if (this.grounded && horizSpd > 3.6) {
        this.dustSpawnAccum += dtApprox(horizSpd * 0.9 * boost);
        if (this.dustSpawnAccum >= 1) {
          this.dustSpawnAccum = 0;
          this._tmpV.set(this.pos.x, this.pos.y + 0.08, this.pos.z);
          this.emitParticles(this._tmpV, 1, 'dust');
        }
      }
      return;
    }

    if (horizSpd > 1.8 || this.feverTimer > 0) {
      this.sparkSpawnAccum += 0.25 * boost;
      if (this.sparkSpawnAccum >= 1) {
        this.sparkSpawnAccum = 0;
        this._tmpV.set(this.pos.x, this.pos.y + this.radius * 0.55, this.pos.z);
        if (trail === 'rainbow') {
          this.emitParticles(this._tmpV, 1, 'spark');
        } else if (trail === 'bubbles') {
          this.emitParticles(this._tmpV, 1, 'dust', 0xbae6fd);
        } else if (trail === 'stardust') {
          this.emitParticles(this._tmpV, 1, 'spark', COLORS.GOLD);
        } else if (trail === 'confetti') {
          this.emitParticles(this._tmpV, 1, 'confetti');
        } else if (trail === 'neon') {
          this.emitParticles(this._tmpV, 1, 'spark', Math.random() < 0.5 ? COLORS.PURPLE : COLORS.TEAL);
        }
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Countdown timer for Time Trial / Daily 90s / Tiny Giant
    if (this.timeRemaining !== null) {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.triggerVictory(true);
        return;
      }
    }

    // Record PB Ghost sample every 0.25s in Time Trial
    if (this.mode === 'timetrial') {
      this.ghostRecordAccum += dt;
      if (this.ghostRecordAccum >= 0.25 && this.currentGhost.length < 480) {
        this.ghostRecordAccum = 0;
        this.currentGhost.push({ t: this.elapsed, x: this.pos.x, y: this.pos.y, z: this.pos.z, r: this.radius });
      }
      const gs = sampleGhostAt(this.save.timeTrialGhost, this.elapsed);
      if (gs) {
        this.ghostBallMesh.visible = true;
        this.ghostBallMesh.position.set(gs.x, gs.y + gs.r, gs.z);
        this.ghostBallMesh.scale.setScalar(gs.r);
      }
    }

    // Free-look blend grace timer
    this.freeLookCooldown = Math.max(0, this.freeLookCooldown - dt);

    // 1. Upgraded Steering: Arrow Left/Right turn heading AND rotate camera together behind ball!
    let arrowTurn = 0;
    if (this.keys.has('ArrowLeft')) arrowTurn += 1;
    if (this.keys.has('ArrowRight')) arrowTurn -= 1;
    if (this.keys.has('KeyQ')) this.camYaw += 2.3 * dt;
    if (this.keys.has('KeyE')) this.camYaw -= 2.3 * dt;

    if (arrowTurn !== 0) {
      const turnRate = 2.45;
      this.headingYaw += arrowTurn * turnRate * dt;
      this.camYaw = blendYawToward(this.camYaw, this.headingYaw, Math.min(1, dt * 6.5));
    }

    // Handle active Toy Slide zip!
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.activeSlide) {
      this.activeSlide.t += dt * 0.92;
      const pt = sampleSlidePoint(this.activeSlide.slide, this.activeSlide.t);
      this.pos.set(pt.x, pt.y, pt.z);
      this.vel.set(0, 0, 8.2);
      this.groundY = pt.y;
      if (this.activeSlide.t >= 1) {
        this.activeSlide = null;
        this.slideCooldown = 1.2;
        this.squashVel = 5.5;
        this.vel.z = 9.2;
      }
      this.syncPlayerVisuals(dt, 0.25, 0.1);
      this.checkToyCollections(dt);
      return;
    }

    // Dash / Spin-Charge input
    if (this.dashBurstTimer > 0) this.dashBurstTimer -= dt;
    if (this.dashHeld && this.grounded) {
      this.dashCharge = Math.min(1, this.dashCharge + dt * 1.15);
      this.vel.x *= Math.exp(-8 * dt);
      this.vel.z *= Math.exp(-8 * dt);
      this.dashTickAccum += dt;
      if (this.dashTickAccum > 0.11) {
        this.dashTickAccum = 0;
        this.sfx.playDashChargeTick(this.dashCharge);
        this._tmpV.set(this.pos.x, this.pos.y + 0.12, this.pos.z);
        this.emitParticles(this._tmpV, 2, 'spark', COLORS.ORANGE);
      }
    }

    // Movement input combining Arrow Steering + WASD + Mobile Joystick
    let moveX = 0;
    let moveZ = 0;
    let inputActive = false;

    // Sample interactive surface patch under the ball (soap, carpet, magnet strip, sand, butter, puddles)
    const surf = sampleSurfaceAt(this.pos.x, this.pos.z, this.layout, this.activeStageId, this.currentTimeOfDay);
    this.currentAudioSurface = surf.audioSurface;

    // Mirror Controls mutator flips steering left/right for 2× coin challenge!
    const steerSign = this.activeMutator === 'mirror_controls' ? -1 : 1;
    const arrowFwd =
      this.mode === 'brawl'
        ? 0
        : (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
    if (arrowFwd !== 0 && !this.dashHeld) {
      moveX += -Math.sin(this.headingYaw) * arrowFwd * steerSign;
      moveZ += -Math.cos(this.headingYaw) * arrowFwd;
      inputActive = true;
      if (this.freeLookCooldown <= 0) {
        this.camYaw = blendYawToward(this.camYaw, this.headingYaw, Math.min(1, dt * 4.5));
      }
    }

    let wx = this.joyVec.x * steerSign;
    let wz = this.joyVec.y;
    if (this.keys.has('KeyA')) wx -= 1 * steerSign;
    if (this.keys.has('KeyD')) wx += 1 * steerSign;
    if (this.keys.has('KeyW')) wz -= 1;
    if (this.keys.has('KeyS')) wz += 1;
    const wLen = Math.hypot(wx, wz);
    if (wLen > 0.04 && !this.dashHeld) {
      wx /= Math.max(1, wLen);
      wz /= Math.max(1, wLen);
      const sinC = Math.sin(this.camYaw);
      const cosC = Math.cos(this.camYaw);
      const dmx = wx * cosC + wz * sinC;
      const dmz = -wx * sinC + wz * cosC;
      moveX += dmx;
      moveZ += dmz;
      inputActive = true;
      const desiredYaw = Math.atan2(-dmx, -dmz);
      this.headingYaw = blendYawToward(this.headingYaw, desiredYaw, Math.min(1, dt * 6));
      if (this.freeLookCooldown <= 0 && wz < -0.25) {
        this.camYaw = blendYawToward(this.camYaw, this.headingYaw, Math.min(1, dt * 2.2));
      }
    }

    // Active Ball Form Evolution timer & visual ring
    if (this.formTimer > 0) {
      this.formTimer = Math.max(0, this.formTimer - dt);
      const meta = this.activeForm !== 'none' ? BALL_FORM_META[this.activeForm] : null;
      this.formRingMesh.visible = true;
      this.formRingMesh.position.set(this.pos.x, this.pos.y + this.radius * 0.9, this.pos.z);
      this.formRingMesh.scale.setScalar(this.radius * (1.1 + Math.sin(this.elapsedReal * 8) * 0.08));
      if (meta) this.formRingMat.color.setHex(meta.hex);
      if (this.formTimer === 0) {
        this.activeForm = 'none';
        this.formRingMesh.visible = false;
      }
    }

    // Golden Rain mutator bonus drops
    if (this.activeMutator === 'golden_rain') {
      this.goldenRainAccum += dt;
      if (this.goldenRainAccum > 2.6) {
        this.goldenRainAccum = 0;
        const sp = pickZoneSpawn(Math.random() < 0.5 ? 'hub' : 'craft', this.layout);
        this.addToy('gold_star', 1, sp.x, sp.y, sp.z, true, true);
      }
    }

    // Smart Ball Inertia scaled smoothly with current radius (+18% traversal boost for huge maps)
    const sizeMass = 1 + Math.max(0, this.radius - START_RADIUS) * 0.42;
    const feverMult = this.feverTimer > 0 ? 1.32 : 1.0;
    const turboFormMult = this.activeForm === 'turbo_car' ? 1.35 : 1.0;
    const turboMutMult = this.activeMutator === 'turbo_everything' ? 1.3 : 1.0;
    const maxSpeed = (11.4 + (this.radius - START_RADIUS) * 2.4) * feverMult * surf.speedBoost * turboFormMult * turboMutMult;
    const accel = ((this.grounded ? 31.5 : 18.5) * feverMult * turboFormMult) / Math.pow(sizeMass, 0.35);
    const damping = (this.grounded ? 4.8 : 1.05) * surf.friction;

    // Spin-charge boosts faster on plush carpet zones!
    if (this.dashHeld && this.grounded && surf.chargeBoost > 1.01) {
      this.dashCharge = Math.min(1, this.dashCharge + dt * (surf.chargeBoost - 1) * 0.85);
    }

    // Foam & splash particles on slippery soap / puddle zones
    if (this.grounded && (surf.kind === 'soap' || surf.kind === 'puddle') && Math.hypot(this.vel.x, this.vel.z) > 2.2 && Math.random() < 0.32) {
      this._tmpV.set(this.pos.x, this.pos.y + 0.14, this.pos.z);
      this.emitParticles(this._tmpV, 1, 'dust', surf.kind === 'soap' ? 0xe0f7ff : 0x72b6e6);
    }

    // Surface rolling sound feedback
    const horizNow = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizNow > 2.2) {
      this.surfaceAudioAccum += dt;
      if (this.surfaceAudioAccum > 0.18) {
        this.surfaceAudioAccum = 0;
        this.sfx.tickSurfaceRoll(
          dt + 0.18,
          horizNow,
          this.currentAudioSurface === 'water' ? 'soap' : this.currentAudioSurface
        );
      }
    }

    if (inputActive) {
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml;
      moveZ /= ml;
      this.vel.x += moveX * accel * dt;
      this.vel.z += moveZ * accel * dt;
      const spd = Math.hypot(this.vel.x, this.vel.z);
      if (spd > maxSpeed && this.dashBurstTimer <= 0) {
        this.vel.x = (this.vel.x / spd) * maxSpeed;
        this.vel.z = (this.vel.z / spd) * maxSpeed;
      }
    } else if (!this.dashHeld) {
      const damp = Math.exp(-damping * dt);
      this.vel.x *= damp;
      this.vel.z *= damp;
    }

    // Coyote time, Jump & Spring Form double-jump!
    if (this.grounded) {
      this.coyote = 0.12;
      this.doubleJumpReady = this.activeForm === 'spring_ball';
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && (this.coyote > 0 || this.doubleJumpReady)) {
      const isSpring = this.activeForm === 'spring_ball';
      const isLowG = this.activeMutator === 'low_gravity' || this.activeForm === 'bubble_soap';
      if (this.coyote <= 0) this.doubleJumpReady = false;
      this.vel.y = (isSpring ? 15.2 : isLowG ? 13.4 : 11.4) / Math.pow(sizeMass, 0.16);
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.squashVel = -6.8;
      this.sfx.playBoing(isSpring ? 1.25 : 1.0);
      this._tmpV.set(this.pos.x, this.pos.y + 0.08, this.pos.z);
      this.emitParticles(this._tmpV, 6, 'dust');
    }

    // Integrate horizontal motion with sub-stepping to prevent high-speed tunneling
    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    const moveDist = Math.hypot(this.vel.x, this.vel.z) * dt;
    const subSteps = Math.min(4, Math.max(1, Math.ceil(moveDist / Math.max(0.25, this.radius * 0.45))));
    const subDt = dt / subSteps;
    const lr = this.layout.loft.rect;
    this.fortWarnCooldown = Math.max(0, this.fortWarnCooldown - dt);

    for (let step = 0; step < subSteps; step++) {
      const sPrevX = this.pos.x;
      const sPrevZ = this.pos.z;
      this.pos.x += this.vel.x * subDt;
      this.pos.z += this.vel.z * subDt;

      // Loft front collision when below deck edge
      const onAnyRamp = sampleGround(this.pos.x, this.pos.z, this.layout).onRamp;
      const prevSample = sampleGround(sPrevX, sPrevZ, this.layout);
      const belowDeck = this.pos.y < this.layout.loft.height - 0.65;
      if (belowDeck && !onAnyRamp && !prevSample.onRamp) {
        const res = resolveCircleVsRect(this.pos.x, this.pos.z, this.radius, lr);
        if (res.hit) {
          this.pos.x = res.x;
          this.pos.z = res.z;
          const vn = this.vel.x * res.nx + this.vel.z * res.nz;
          if (vn < 0) {
            this.vel.x -= 1.35 * vn * res.nx;
            this.vel.z -= 1.35 * vn * res.nz;
          }
        }
      }

      // Solid room props (Book Stack & Toy Chest become rollable at Tier 4 MEGA!)
      for (const s of this.layout.solids) {
        if (s.kind === 'books' && this.bookStackRolled) continue;
        if (s.kind === 'toybox' && this.toyboxRolled) continue;
        if (this.pos.y > s.maxY + 0.35) continue;
        const res = resolveCircleVsRect(this.pos.x, this.pos.z, this.radius, s);
        if (res.hit) {
          if (this.tier >= 4 && s.kind === 'books' && !this.bookStackRolled) {
            this.rollUpLandmark('books');
            continue;
          }
          if (this.tier >= 4 && s.kind === 'toybox' && !this.toyboxRolled) {
            this.rollUpLandmark('toybox');
            continue;
          }
          this.pos.x = res.x;
          this.pos.z = res.z;
          if (s.bouncy) {
            const bp = s.bouncePower ?? 12.6;
            this.vel.x = res.nx * bp;
            this.vel.z = res.nz * bp;
            this.squashVel = 8.4;
            this.trauma = Math.min(1, this.trauma + 0.28);
            if (this.bumpCooldown <= 0) {
              this.sfx.playBoing(1.22);
              this.bumpCooldown = 0.22;
            }
            this._tmpV.set(res.x, this.pos.y + this.radius * 0.5, res.z);
            this.emitParticles(this._tmpV, 8, 'spark', COLORS.ERASER_PINK);
          } else {
            const vn = this.vel.x * res.nx + this.vel.z * res.nz;
            if (vn < 0) {
              this.vel.x -= 1.45 * vn * res.nx;
              this.vel.z -= 1.45 * vn * res.nz;
            }
          }
        }
      }

      // Cardboard Fort Pillars & Smashable Gate (Tier 2+ OR high-speed Dash burst!)
      for (const pillar of this.layout.fort.pillarBoxes) {
        if (this.pos.y > pillar.maxY) continue;
        const res = resolveCircleVsRect(this.pos.x, this.pos.z, this.radius, pillar);
        if (res.hit) {
          this.pos.x = res.x;
          this.pos.z = res.z;
          const vn = this.vel.x * res.nx + this.vel.z * res.nz;
          if (vn < 0) {
            this.vel.x -= 1.4 * vn * res.nx;
            this.vel.z -= 1.4 * vn * res.nz;
          }
        }
      }
      if (!this.fortSmashed && this.pos.y < this.layout.fort.gateBox.maxY) {
        const gateRes = resolveCircleVsRect(this.pos.x, this.pos.z, this.radius, this.layout.fort.gateBox);
        if (gateRes.hit) {
          if (canSmashFort(this.tier) || this.dashBurstTimer > 0) {
            this.smashCardboardFort();
          } else {
            this.pos.x = gateRes.x;
            this.pos.z = gateRes.z;
            this.vel.x = gateRes.nx * 7.8;
            this.vel.z = gateRes.nz * 7.8;
            this.squashVel = 7.2;
            if (this.fortWarnCooldown <= 0) {
              this.sfx.playSqueak();
              this.callbacks.onToast('HOLD SHIFT TO DASH OR REACH TIER 2 TO SMASH!', 2100);
              this.fortWarnCooldown = 1.4;
            }
          }
        }
      }

      // Room wall bounds
      const limX = this.layout.halfX - this.radius;
      const limZ = this.layout.halfZ - this.radius;
      if (Math.abs(this.pos.x) > limX) {
        this.pos.x = Math.sign(this.pos.x) * limX;
        this.vel.x *= -0.45;
      }
      if (Math.abs(this.pos.z) > limZ) {
        this.pos.z = Math.sign(this.pos.z) * limZ;
        this.vel.z *= -0.45;
      }
    }

    // Ground height & vertical physics
    const sample = sampleGround(this.pos.x, this.pos.z, this.layout);
    this.groundY = sample.height;
    if (!this.grounded) {
      this.vel.y -= 26.0 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= this.groundY) {
        const impactSpd = Math.abs(this.vel.y);
        this.pos.y = this.groundY;
        this.vel.y = 0;
        this.grounded = true;
        if (impactSpd > 3.5) {
          this.squashVel = Math.min(9.5, impactSpd * 0.72);
          this._tmpV.set(this.pos.x, this.groundY + 0.08, this.pos.z);
          this.emitParticles(this._tmpV, 7, 'dust');
        }
      }
    } else if (this.groundY < this.pos.y - 0.55) {
      this.grounded = false;
    } else {
      this.pos.y = THREE.MathUtils.lerp(this.pos.y, this.groundY, Math.min(1, dt * 18));
    }

    // Enter curved Toy Slide at the Loft edges!
    if (this.slideCooldown <= 0 && this.pos.y > this.layout.loft.height - 0.8) {
      for (const slide of this.layout.slides) {
        if (Math.hypot(this.pos.x - slide.startX, this.pos.z - slide.startZ) < 1.65) {
          this.activeSlide = { slide, t: 0.02 };
          this.sfx.playSlideWhoosh();
          this.spawnPopup('WHEEE!', '#3DC7BF', this.pos.x, this.pos.y + 1.0, this.pos.z, 1.2);
          break;
        }
      }
    }

    // Spring Jump-Pads & Beanbag Chairs (beanbags rollable at Tier 4 MEGA!)
    this.padCooldown = Math.max(0, this.padCooldown - dt);
    if (this.padCooldown <= 0) {
      for (const jp of this.layout.jumpPads) {
        if (this.rolledBeanbags.has(jp.id)) continue;
        const dist = Math.hypot(this.pos.x - jp.x, this.pos.z - jp.z);
        if (dist < jp.radius + this.radius * 0.4 && Math.abs(this.pos.y - jp.y) < 1.1) {
          if (jp.kind === 'beanbag' && this.tier >= 4) {
            this.rollUpLandmark('beanbag', jp.id);
            continue;
          }
          this.vel.y = jp.boostY;
          if (jp.boostZ) this.vel.z += jp.boostZ;
          if (jp.boostX) this.vel.x += jp.boostX;
          this.grounded = false;
          this.squashVel = -8.5;
          this.padCooldown = 0.45;
          const vis = this.builtArena?.jumpPadVisuals.get(jp.id);
          if (vis) vis.pulse = 1;
          if (jp.kind === 'spring') {
            this.sfx.playBoing(1.18);
            this._tmpV.set(jp.x, jp.y + 0.35, jp.z);
            this.emitParticles(this._tmpV, 12, 'spark', jp.colorHex);
          } else {
            this.sfx.playSoftBounce();
            this._tmpV.set(jp.x, jp.y + 0.4, jp.z);
            this.emitParticles(this._tmpV, 7, 'dust', 0xf6ecff);
          }
          break;
        }
      }
    }

    this.syncPlayerVisuals(dt, this.pos.x - prevX, this.pos.z - prevZ);

    // Zone-entry detection
    this.zoneBannerCooldown = Math.max(0, this.zoneBannerCooldown - dt);
    const newZone = getZoneAt(this.pos.x, this.pos.z, this.layout);
    if (newZone !== this.currentZone && this.zoneBannerCooldown <= 0) {
      this.currentZone = newZone;
      this.zoneBannerCooldown = 2.0;
      this.callbacks.onZoneChange(newZone);
    }

    // Power-up timers
    this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer === 0) this.feverMeter = 0;
    } else if (this.combo === 0) {
      this.feverMeter = Math.max(0, this.feverMeter - dt * 10);
    }

    // Dynamic hazards & Toy Train Loop interaction
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (this.mode !== 'zen' && this.builtArena) {
      for (const tc of this.builtArena.trainCars) {
        if (tc.rolled) continue;
        const d = Math.hypot(this.pos.x - tc.group.position.x, this.pos.z - tc.group.position.z);
        if (d < this.radius + 0.65 && Math.abs(this.pos.y - 0.1) < 1.1) {
          if (this.tier >= 3 || this.feverTimer > 0) {
            tc.rolled = true;
            this.trainCarsRolled += 1;
            this.recordDiscovery('landmark_train');
            this.advanceMission('roll_train', 1, true);
            this.parentStickArbitrary(tc.group, 0.14);
            this.sfx.playMegaThump();
            this.hitstopTimer = 0.04;
            this.trauma = 0.48;
            this.totalRolled += 1;
            this.spawnPopup('TRAIN!', '#4DA8E0', this.pos.x, this.pos.y + this.radius + 0.8, this.pos.z, 1.3);
            this.callbacks.onToast(
              this.trainCarsRolled === this.builtArena.trainCars.length
                ? 'BIGGER THAN THE TRAIN! ALL CARS ROLLED!'
                : 'CHOO-CHOO! TRAIN CAR ROLLED UP!',
              2200
            );
          } else if (this.bumpCooldown <= 0) {
            const nx = (this.pos.x - tc.group.position.x) / (d || 1);
            const nz = (this.pos.z - tc.group.position.z) / (d || 1);
            this.vel.x = nx * 10.5;
            this.vel.z = nz * 10.5;
            this.squashVel = 8.4;
            this.bumpCooldown = 0.55;
            this.trauma = 0.36;
            this.sfx.playBumpLoseToy();
            this.spawnPopup('TOOT!', '#FF6B6B', tc.group.position.x, 1.1, tc.group.position.z);
            this.knockLooseStuckToys(Math.min(3, this.stuckRecords.length));
          }
        }
      }
    }

    // Bouncy bumpers (roaming bumpers knock loose toys at high speed; rollable at Tier 4 MEGA!)
    for (const b of this.bumpers) {
      if (b.collected) continue;
      if (b.roaming) {
        b.pos.addScaledVector(b.vel, dt);
        if (Math.abs(b.pos.x) > this.layout.halfX - 2.0) b.vel.x *= -1;
        if (Math.abs(b.pos.z) > this.layout.halfZ - 2.0) b.vel.z *= -1;
        if (b.pos.z < this.layout.loft.rect.maxZ + 1.5 && b.pos.z > this.layout.loft.rect.maxZ - 1.5) b.vel.z *= -1;
        b.pos.y = sampleGround(b.pos.x, b.pos.z, this.layout).height;
        b.mesh.position.copy(b.pos);
        b.shadowMesh.position.set(b.pos.x, b.pos.y + 0.068, b.pos.z);
      }
      if (b.pulse > 0) {
        b.pulse = Math.max(0, b.pulse - dt * 4.2);
        b.mesh.scale.setScalar(1 + Math.sin(b.pulse * Math.PI) * 0.25);
      }
      const dist = Math.hypot(this.pos.x - b.pos.x, this.pos.z - b.pos.z);
      const minD = this.radius + b.radius;
      if (dist < minD && Math.abs(this.pos.y - b.pos.y) < 1.35) {
        if (this.tier >= 4 || this.activeForm === 'iron_marble') {
          b.collected = true;
          b.shadowMesh.visible = false;
          this.parentStickArbitrary(b.mesh, 0.12);
          this.sfx.playMegaThump();
          this.hitstopTimer = 0.035;
          this.totalRolled += 1;
          this.spawnPopup('MEGA!', '#FFD129', b.pos.x, b.pos.y + 1.4, b.pos.z, 1.35);
          continue;
        }
        const nx = (this.pos.x - b.pos.x) / (dist || 1);
        const nz = (this.pos.z - b.pos.z) / (dist || 1);
        this.pos.x = b.pos.x + nx * minD;
        this.pos.z = b.pos.z + nz * minD;
        this.vel.x = nx * (b.roaming ? 14.2 : 12.6);
        this.vel.z = nz * (b.roaming ? 14.2 : 12.6);
        b.pulse = 1;
        this.squashVel = 8.8;
        this.trauma = Math.min(1, this.trauma + 0.38);
        if (this.bumpCooldown <= 0) {
          this.bumpCooldown = b.roaming ? 0.52 : 0.28;
          if (b.roaming && this.stuckRecords.length > 0 && Math.hypot(b.vel.x, b.vel.z) >= 2.8) {
            this.sfx.playBumpLoseToy();
            this.knockLooseStuckToys(Math.min(2, this.stuckRecords.length));
          } else {
            this.sfx.playBoing(0.95);
          }
        }
        this._tmpV.set(b.pos.x + nx * b.radius, b.pos.y + 0.7, b.pos.z + nz * b.radius);
        this.emitParticles(this._tmpV, 8, 'spark', COLORS.YELLOW);
      }
    }

    // Patrol Wind-Up Robot, RC Car & Roomba Sweeper
    this.updatePatrols(dt);

    // 3D Physics Puzzle contraptions (size gates, shrink pads, plates, keys, push blocks, cannons, gears, vault)
    if (this.puzzleWorld.isActive()) {
      let dominoesFallenCount = 0;
      for (const t of this.toys) {
        if (t.aiKind === 'domino' && t.dominoFallen) dominoesFallenCount++;
      }
      this.puzzleWorld.step(
        {
          dt,
          elapsedReal: this.elapsedReal,
          playerPos: this.pos,
          playerVel: this.vel,
          playerRadius: this.radius,
          playerTier: this.tier,
          playerGrounded: this.grounded,
          isDashBurst: this.dashBurstTimer > 0,
          hasIronForm: this.activeForm === 'iron_marble',
          actionHeld: this.actionHeld,
          roombas: this.patrols.filter((p) => p.kind === 'roomba').map((p) => ({ pos: p.pos, collected: p.collected })),
          dominoesFallenCount,
          halfX: this.layout.halfX,
          halfZ: this.layout.halfZ,
          loftHeight: this.layout.loft.height,
          loftFrontZ: this.layout.loft.rect.maxZ,
        },
        this.makePuzzleCallbacks()
      );
    }

    // Toybox Overflow Frenzy & Endless Mess Spills
    if (this.mode !== 'puzzle') {
      this.updateOverflowAndEndless(dt);
    }

    // Toy collections + Magnet Rush suction
    this.animateToySparkles(dt);
    this.checkToyCollections(dt);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.pushHudSnapshot(true);
      }
    }

    // Hint beacon + 3D directional arrow orbiting around the player ball
    if (this.hintTarget && !this.hintTarget.collected) {
      this.hintTimer -= dt;
      this.hintBeacon.position.set(this.hintTarget.pos.x, this.hintTarget.baseY + 0.2, this.hintTarget.pos.z);
      this.beaconArrow.position.y = 1.9 + Math.sin(this.elapsedReal * 6) * 0.35;
      this.beaconRing.scale.setScalar(1 + Math.sin(this.elapsedReal * 5) * 0.14);

      const hdx = this.hintTarget.pos.x - this.pos.x;
      const hdz = this.hintTarget.pos.z - this.pos.z;
      const hAngle = Math.atan2(hdx, hdz);
      const orbitR = this.radius + 1.05;
      this.playerHintArrow.visible = true;
      this.playerHintArrow.position.set(
        this.pos.x + Math.sin(hAngle) * orbitR,
        this.pos.y + this.radius + 0.85 + Math.sin(this.elapsedReal * 7) * 0.12,
        this.pos.z + Math.cos(hAngle) * orbitR
      );
      this.playerHintArrow.rotation.y = hAngle;

      if (this.hintTimer <= 0) {
        this.hintTarget = null;
        this.hintBeacon.visible = false;
        this.playerHintArrow.visible = false;
      }
    } else {
      this.playerHintArrow.visible = false;
    }

    // Spinning Top Event
    this.topTimer -= dt;
    if (!this.topActive && this.topTimer <= 0) {
      this.topActive = true;
      this.topTimer = 10.5;
      this.topDropTimer = this.preset.topDropInterval;
      const side = Math.random() < 0.5 ? -1 : 1;
      this.topPos.set(side * (this.layout.halfX - 3.0), 0, (Math.random() - 0.5) * this.layout.halfZ * 0.7);
      const ang = Math.atan2(-this.topPos.z, -this.topPos.x) + (Math.random() - 0.5) * 0.6;
      this.topVel.set(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(6.5 * this.preset.topSpeedMult);
      this.spinningTopObj.visible = true;
      this.callbacks.onToast('SPINNING TOP · CATCH BONUS GOLD STARS!', 2200);
      this.pushHudSnapshot(true);
    } else if (this.topActive) {
      this.topPos.addScaledVector(this.topVel, dt);
      if (Math.abs(this.topPos.x) > this.layout.halfX - 2.2) this.topVel.x *= -1;
      if (Math.abs(this.topPos.z) > this.layout.halfZ - 2.2) this.topVel.z *= -1;
      if (this.topPos.z < this.layout.loft.rect.maxZ + 2.2) this.topVel.z = Math.abs(this.topVel.z);
      this.spinningTopObj.position.set(this.topPos.x, 0, this.topPos.z);
      this.spinningTopObj.rotation.y += dt * 15;
      if (this.spinningTopAura) this.spinningTopAura.scale.setScalar(1 + Math.sin(this.elapsedReal * 9) * 0.14);
      this.topDropTimer -= dt;
      if (this.topDropTimer <= 0) {
        this.topDropTimer = this.preset.topDropInterval;
        this.addToy('gold_star', 1, this.topPos.x, 0, this.topPos.z, true, false);
        this.emitParticles(this.topPos, 8, 'spark', COLORS.GOLD);
      }
      // Can roll up the Spinning Top at Tier 3+!
      if (
        this.canPickupRadius(TIER3_RADIUS) &&
        Math.hypot(this.pos.x - this.topPos.x, this.pos.z - this.topPos.z) < this.radius + 0.9
      ) {
        this.recordDiscovery('spinning_top');
        this.topActive = false;
        this.topTimer = this.preset.topCooldown;
        this.spinningTopObj.visible = false;
        this.targetRadius = Math.min(this.maxAllowedRadius(), this.targetRadius + 0.16);
        this.sfx.playMegaThump();
        this.spawnPopup('TOP CAUGHT! +15', '#FFD129', this.topPos.x, 1.4, this.topPos.z, 1.35);
        this.save.coins += 15;
        this.coinsEarnedThisRun += 15;
        this.persistSave();
      } else if (this.topTimer <= 0) {
        this.topActive = false;
        this.topTimer = this.preset.topCooldown;
        this.spinningTopObj.visible = false;
      }
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
  }

  private maxAllowedRadius(): number {
    return this.mode === 'endless' ? ENDLESS_MAX_RADIUS : MAX_RADIUS;
  }

  private syncPlayerVisuals(dt: number, dx: number, dz: number): void {
    const moveDist = Math.hypot(dx, dz);
    if (moveDist > 0.0001) {
      this._rollAxis.set(dz / moveDist, 0, -dx / moveDist).normalize();
      this._rollQuat.setFromAxisAngle(this._rollAxis, moveDist / Math.max(0.25, this.radius));
      this.ballRollPivot.quaternion.premultiply(this._rollQuat);
    }

    const horizSpd = Math.hypot(this.vel.x, this.vel.z);
    this.emitTrailParticle(horizSpd);

    this.radius = THREE.MathUtils.lerp(this.radius, this.targetRadius, Math.min(1, dt * 8));
    const force = -170 * this.squashAmt - 13 * this.squashVel;
    this.squashVel += force * dt;
    this.squashAmt = THREE.MathUtils.clamp(this.squashAmt + this.squashVel * dt, -0.28, 0.28);

    this.playerRoot.scale.set(
      this.radius * (1 + this.squashAmt),
      this.radius * (1 - this.squashAmt),
      this.radius * (1 + this.squashAmt)
    );
    this.playerRoot.position.set(this.pos.x, this.pos.y + this.radius * (1 - this.squashAmt * 0.45), this.pos.z);

    // Fresnel & Fever golden glow
    const glowBoost = 0.52 + Math.min(0.45, this.combo * 0.06) + (this.feverTimer > 0 ? 0.5 : 0);
    const feverVal = this.feverTimer > 0 ? 0.75 + Math.sin(this.elapsedReal * 12) * 0.2 : 0;
    for (const pm of this.mats.playerFresnelMaterials) {
      if (pm.userData.uFresnelIntensity) pm.userData.uFresnelIntensity.value = glowBoost;
      if (pm.userData.uFeverStrength) pm.userData.uFeverStrength.value = feverVal;
    }

    // Contact shadow
    const heightAbove = Math.max(0, this.pos.y - this.groundY);
    this.playerShadow.position.set(this.pos.x, this.groundY + 0.068, this.pos.z);
    this.playerShadow.scale.setScalar(this.radius * 1.15 * Math.max(0.42, 1 - heightAbove * 0.12));

    // Charge ring visual
    if (this.dashCharge > 0.04) {
      this.chargeRingMesh.visible = true;
      this.chargeRingMesh.position.set(this.pos.x, this.groundY + 0.1, this.pos.z);
      this.chargeRingMesh.scale.setScalar(this.radius * (1.25 + this.dashCharge * 1.35));
      this.chargeRingMat.color.setHex(this.dashCharge > 0.75 ? COLORS.CORAL : COLORS.ORANGE);
      this.chargeRingMat.opacity = 0.45 + this.dashCharge * 0.45;
    } else {
      this.chargeRingMesh.visible = false;
    }

    // Tier-Up / Mega shockwave ring
    if (this.tierAuraTimer > 0) {
      this.tierAuraTimer -= dt;
      const prog = 1 - Math.max(0, this.tierAuraTimer / 0.85);
      this.tierAuraMesh.visible = true;
      this.tierAuraMesh.position.set(this.pos.x, this.groundY + 0.12, this.pos.z);
      this.tierAuraMesh.scale.setScalar(this.radius * (1.2 + prog * 4.2));
      this.tierAuraMat.opacity = (1 - prog) * 0.88;
    } else {
      this.tierAuraMesh.visible = false;
    }
  }

  private updatePatrols(dt: number): void {
    for (const p of this.patrols) {
      if (p.collected) continue;

      // Active Roomba Threat: genuinely chase nearest loose Tier 1 toy and steal it into its bin!
      if (p.kind === 'roomba') {
        p.stealCooldown -= dt;
        let chaseToy: ToyEntity | null = null;
        let bestD = 26;
        for (const toy of this.toys) {
          if (toy.collected || toy.tier > 1 || toy.type === 'magnet_pickup' || toy.isBonus) continue;
          const d = Math.hypot(toy.pos.x - p.pos.x, toy.pos.z - p.pos.z);
          if (d < bestD) {
            bestD = d;
            chaseToy = toy;
          }
        }
        if (chaseToy) {
          const tx = (chaseToy.pos.x - p.pos.x) / Math.max(0.1, bestD);
          const tz = (chaseToy.pos.z - p.pos.z) / Math.max(0.1, bestD);
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, tx * p.baseSpeed, Math.min(1, dt * 3.0));
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, tz * p.baseSpeed, Math.min(1, dt * 3.0));
          if (p.stealCooldown <= 0 && bestD < 1.35) {
            chaseToy.collected = true;
            chaseToy.mesh.visible = false;
            chaseToy.shadowMesh.visible = false;
            if (chaseToy.auraRing) chaseToy.auraRing.visible = false;
            p.stolenToys.push(chaseToy);
            p.stealCooldown = 2.4;
            this.emitParticles(p.pos, 6, 'dust', 0xa5f3fc);
            this.spawnPopup('STOLEN!', '#94A3B8', p.pos.x, p.pos.y + 1.1, p.pos.z, 0.9);
          }
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      if (Math.abs(p.pos.x) > this.layout.halfX - 2.2) p.vel.x *= -1;
      if (Math.abs(p.pos.z) > this.layout.halfZ - 2.2) p.vel.z *= -1;
      if (p.pos.z < this.layout.loft.rect.maxZ + 1.8) p.vel.z = Math.abs(p.vel.z);
      p.pos.y = sampleGround(p.pos.x, p.pos.z, this.layout).height;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z);
      p.shadowMesh.position.set(p.pos.x, p.pos.y + 0.068, p.pos.z);
      const key = p.mesh.getObjectByName('wind_key');
      if (key) key.rotation.z += dt * 7;

      // Collision with player ball
      const dist = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      if (dist < this.radius + p.hitRadius && Math.abs(this.pos.y - p.pos.y) < 1.35) {
        if (this.canPickupRadius(p.reqRadius)) {
          p.collected = true;
          p.shadowMesh.visible = false;
          this.recordDiscovery(p.kind);
          if (p.kind === 'wind_up_robot' || p.kind === 'rc_car') this.advanceMission('catch_rc', 1, true);
          // Reclaim all toys stolen by this Roomba in an exciting burst!
          if (p.stolenToys.length > 0) {
            const count = p.stolenToys.length;
            p.stolenToys.forEach((st, idx) => {
              const ang = (idx / count) * Math.PI * 2;
              const rx = THREE.MathUtils.clamp(p.pos.x + Math.cos(ang) * 2.6, -this.layout.halfX + 2.2, this.layout.halfX - 2.2);
              const rz = THREE.MathUtils.clamp(p.pos.z + Math.sin(ang) * 2.6, -this.layout.halfZ + 2.2, this.layout.halfZ - 2.2);
              const ry = sampleGround(rx, rz, this.layout).height;
              st.collected = false;
              st.pos.set(rx, ry, rz);
              st.baseY = ry;
              st.mesh.visible = true;
              st.mesh.position.set(rx, ry, rz);
              st.shadowMesh.visible = true;
              st.shadowMesh.position.set(rx, ry + 0.068, rz);
              if (st.auraRing) st.auraRing.visible = true;
            });
            p.stolenToys.length = 0;
            this.callbacks.onToast(`ROOMBA CRACKED! ${count} STOLEN TOYS RELEASED!`, 2400);
          }
          this.parentStickArbitrary(p.mesh, p.growth);
          this.sfx.playMegaThump();
          this.hitstopTimer = 0.038;
          this.trauma = 0.42;
          this.totalRolled += 1;
          this.spawnPopup(
            p.kind === 'roomba' ? 'SWEEPER!' : p.kind === 'rc_car' ? 'RC RACER!' : 'ROBOT!',
            '#FFD129',
            p.pos.x,
            p.pos.y + 1.3,
            p.pos.z,
            1.28
          );
        } else if (this.bumpCooldown <= 0) {
          // Larger patrol knocks loose 2–4 stuck toys & slightly shrinks radius!
          const nx = (this.pos.x - p.pos.x) / (dist || 1);
          const nz = (this.pos.z - p.pos.z) / (dist || 1);
          this.vel.x = nx * 11.2;
          this.vel.z = nz * 11.2;
          this.bumpCooldown = 0.65;
          this.squashVel = 8.4;
          this.trauma = 0.42;
          this.sfx.playBumpLoseToy();
          this.knockLooseStuckToys(Math.min(4, Math.max(2, Math.min(3, this.stuckRecords.length))));
        }
      }
    }
  }

  private knockLooseStuckToys(count: number): void {
    const startFloor = this.mode === 'tinygiant' ? TINY_START_RADIUS : START_RADIUS;
    for (let i = 0; i < count; i++) {
      const rec = this.stuckRecords.pop();
      if (!rec) break;
      this.stuckToysPivot.remove(rec.mesh);
      const ang = Math.random() * Math.PI * 2;
      const nx = THREE.MathUtils.clamp(this.pos.x + Math.cos(ang) * 2.8, -this.layout.halfX + 2.2, this.layout.halfX - 2.2);
      const nz = THREE.MathUtils.clamp(this.pos.z + Math.sin(ang) * 2.8, -this.layout.halfZ + 2.2, this.layout.halfZ - 2.2);
      const ny = sampleGround(nx, nz, this.layout).height;
      rec.toy.collected = false;
      rec.toy.pos.set(nx, ny, nz);
      rec.toy.baseY = ny;
      rec.mesh.visible = true;
      rec.mesh.position.set(nx, ny, nz);
      rec.mesh.scale.setScalar(1);
      this.toysGroup.add(rec.mesh);
      rec.toy.shadowMesh.visible = true;
      rec.toy.shadowMesh.position.set(nx, ny + 0.068, nz);
      if (rec.toy.auraRing) rec.toy.auraRing.visible = true;
      if (!rec.toy.isBonus) this.collectedGoal = Math.max(0, this.collectedGoal - 1);
      // Knock-loose penalty slightly reduces ball radius until player re-collects the toy!
      this.targetRadius = Math.max(startFloor, this.targetRadius - rec.toy.growth * 0.72);
      this.radius = Math.max(startFloor, this.radius - rec.toy.growth * 0.45);
      this.spawnPopup('OUCH!', '#FF6B6B', nx, ny + 1.0, nz, 1.0);
    }
  }

  private updateOverflowAndEndless(dt: number): void {
    // Mid-match Toybox Overflow frenzy!
    if (this.elapsed >= this.overflowNextAt && this.overflowTimer <= 0 && this.mode !== 'tinygiant') {
      this.overflowTimer = OVERFLOW_DURATION;
      this.overflowNextAt = this.elapsed + (this.mode === 'endless' ? 28 : 52);
      this.sfx.playOverflowAlarm();
      this.callbacks.onToast('TOYBOX OVERFLOW! GRAB THE BONUS SHOWER!', 2600);
      this.pushHudSnapshot(true);
    }
    if (this.overflowTimer > 0) {
      this.overflowTimer -= dt;
      this.overflowSpawnAccum += dt;
      if (this.overflowSpawnAccum >= 0.65) {
        this.overflowSpawnAccum = 0;
        const tb = this.layout.toyboxPos;
        const tx = tb.x - 2.4 - Math.random() * 5.2;
        const tz = tb.z + (Math.random() - 0.5) * 6.5;
        const tp: ToyType = Math.random() < 0.35 ? 'gold_star' : Math.random() < 0.65 ? 'marble' : 'alphabet_cube';
        this.addToy(tp, 1, tx, 0, tz, true, Math.random() < 0.2);
        this._tmpV.set(tb.x - 0.8, 2.8, tb.z);
        this.emitParticles(this._tmpV, 8, 'confetti');
      }
    }

    // Endless Mess continuous gentle toy drops & Zen respawns
    if (this.mode === 'endless') {
      this.endlessDropAccum += dt;
      if (this.endlessDropAccum >= 1.7 && this.toys.filter((t) => !t.collected).length < 130) {
        this.endlessDropAccum = 0;
        const sp = pickZoneSpawn(Math.random() < 0.5 ? 'hub' : 'craft', this.layout);
        const pool = this.tier >= 3 ? TIER3_TYPES : this.tier >= 2 ? TIER2_TYPES : TIER1_TYPES;
        this.addToy(pool[Math.floor(Math.random() * pool.length)], this.tier >= 3 ? 3 : this.tier >= 2 ? 2 : 1, sp.x, sp.y, sp.z, true, Math.random() < 0.14);
      }
    } else if (this.mode === 'zen') {
      if (this.toys.filter((t) => !t.collected).length < 28) {
        const sp = pickZoneSpawn('hub', this.layout);
        this.addToy(TIER1_TYPES[Math.floor(Math.random() * TIER1_TYPES.length)], 1, sp.x, sp.y, sp.z, true, Math.random() < 0.15);
      }
    }
  }

  private checkToyCollections(dt: number): void {
    const magnetRange = this.magnetTimer > 0 ? 9.0 + this.radius * 1.5 : 0;
    const queryR = Math.max(this.radius + 3.0, magnetRange + 1.2);
    this.toySpatialGrid.clear();
    for (let i = 0; i < this.toys.length; i++) {
      const t = this.toys[i];
      if (!t.collected) this.toySpatialGrid.insert(t);
    }
    const candidates = this.toySpatialGrid.queryRadius(this.pos.x, this.pos.z, queryR, this.spatialScratch);
    for (let i = 0; i < candidates.length; i++) {
      const toy = candidates[i];
      if (toy.collected) continue;
      const dist = Math.hypot(this.pos.x - toy.pos.x, this.pos.z - toy.pos.z);

      // Magnet Rush suction on eligible nearby toys!
      if (magnetRange > 0 && dist < magnetRange && this.canPickupRadius(toy.reqRadius)) {
        toy.magnetPulling = true;
        const pullSpd = 12.5 * dt;
        const nx = (this.pos.x - toy.pos.x) / (dist || 1);
        const nz = (this.pos.z - toy.pos.z) / (dist || 1);
        toy.pos.x += nx * pullSpd;
        toy.pos.z += nz * pullSpd;
        toy.mesh.position.set(toy.pos.x, toy.baseY + 0.38, toy.pos.z);
        toy.shadowMesh.position.set(toy.pos.x, toy.baseY + 0.068, toy.pos.z);
        if (Math.random() < 0.25) {
          this._tmpV.set(toy.pos.x, toy.baseY + 0.5, toy.pos.z);
          this.emitParticles(this._tmpV, 1, 'spark', COLORS.SKY);
        }
      }

      if (Math.abs(this.pos.y - toy.baseY) > this.radius + 1.45) continue;
      if (dist < this.radius + toy.hitRadius * 0.82) {
        if (this.canPickupRadius(toy.reqRadius)) {
          this.collectToy(toy);
        } else if (this.bumpCooldown <= 0) {
          const nx = (this.pos.x - toy.pos.x) / (dist || 1);
          const nz = (this.pos.z - toy.pos.z) / (dist || 1);
          this.vel.x = nx * 5.6;
          this.vel.z = nz * 5.6;
          this.squashVel = 5.5;
          this.bumpCooldown = 0.35;
          this.sfx.playSqueak();
        }
      }
    }
  }

  private parentStickArbitrary(obj: THREE.Object3D, growth: number): void {
    this.targetRadius = Math.min(this.maxAllowedRadius(), this.targetRadius + growth);
    obj.parent?.remove(obj);
    this._tmpV.set((Math.random() - 0.5) * 2, 0.2 + Math.random() * 0.8, (Math.random() - 0.5) * 2).normalize();
    obj.position.copy(this._tmpV.multiplyScalar(0.88));
    obj.scale.setScalar(Math.min(0.45, 0.42 / this.radius));
    this.stuckToysPivot.add(obj);
    this.checkTierUpgrade();
  }

  private rollUpLandmark(kind: 'books' | 'toybox' | 'beanbag', beanbagId?: string): void {
    if (!this.builtArena) return;
    if (kind === 'books') {
      this.bookStackRolled = true;
      this.parentStickArbitrary(this.builtArena.bookStackGroup, 0.2);
      this.callbacks.onToast('MEGA ROLL! BOOK STACK ABSORBED!', 2200);
      this.spawnPopup('BOOK STACK!', '#9B5DE5', this.pos.x, this.pos.y + 2.2, this.pos.z, 1.4);
    } else if (kind === 'toybox') {
      this.toyboxRolled = true;
      this.recordDiscovery('landmark_chest');
      this.parentStickArbitrary(this.builtArena.toyboxGroup, 0.25);
      this.callbacks.onToast('NOTHING CAN STOP YOU! TOY CHEST ROLLED!', 2600);
      this.spawnPopup('TOY CHEST!!', '#FFD129', this.pos.x, this.pos.y + 2.4, this.pos.z, 1.5);
    } else if (kind === 'beanbag' && beanbagId) {
      this.rolledBeanbags.add(beanbagId);
      const grp = this.builtArena.beanbagGroups.get(beanbagId);
      if (grp) this.parentStickArbitrary(grp, 0.14);
      this.recordDiscovery('landmark_beanbag');
      this.spawnPopup('BEANBAG!', '#B695F0', this.pos.x, this.pos.y + 1.8, this.pos.z, 1.3);
    }
    this.sfx.playMegaThump();
    this.hitstopTimer = 0.05;
    this.trauma = 0.6;
    this.totalRolled += 1;
    this.tierAuraTimer = 0.9;
  }

  private collectToy(toy: ToyEntity): void {
    toy.collected = true;
    this.totalRolled += 1;
    if (!toy.isBonus) this.collectedGoal++;
    const feverGrowthMult = this.feverTimer > 0 ? 1.3 : 1.0;
    this.targetRadius = Math.min(this.maxAllowedRadius(), this.targetRadius + toy.growth * feverGrowthMult);

    // Record sticker discovery + rare golden variant
    this.recordDiscovery(toy.type, toy.isGolden);

    toy.shadowMesh.visible = false;
    if (toy.auraRing) toy.auraRing.visible = false;

    this.toysGroup.remove(toy.mesh);
    // Keep stuck-mesh count capped at 24 for silky 60 FPS on giant 110×110 maps
    if (this.stuckRecords.length >= 24) {
      const oldest = this.stuckRecords.shift();
      if (oldest) this.stuckToysPivot.remove(oldest.mesh);
    }
    this._tmpV.subVectors(toy.pos, this.pos).normalize();
    this._tmpV.y = Math.max(-0.5, this._tmpV.y + 0.16);
    this._tmpV.normalize();
    this._invQ.copy(this.ballRollPivot.quaternion).invert();
    this._tmpV.applyQuaternion(this._invQ);
    toy.mesh.position.copy(this._tmpV.multiplyScalar(0.92));
    toy.mesh.scale.setScalar(Math.min(0.46, 0.38 / Math.max(0.5, this.radius)));
    this.stuckToysPivot.add(toy.mesh);
    this.stuckRecords.push({ mesh: toy.mesh, toy });

    // Broadcast pickup in online rooms
    if (this.mp.active) this.mp.sendPickup(toy.id);
    if (this.mode === 'brawl') this.brawlP1Score += toy.isGolden ? 3 : 1;
    if (this.save.hapticsEnabled !== false) this.bridge.haptic(toy.tier >= 3 ? 35 : 14);

    // Special AI ecosystem rewards
    if (toy.aiKind === 'flee_frog' || toy.aiKind === 'flee_mouse' || toy.aiKind === 'flee_bug') {
      this.advanceMission('catch_fleeing', 1);
      this.spawnPopup('2× CATCH!', '#56C76C', toy.pos.x, toy.baseY + 1.0, toy.pos.z, 1.3);
    } else if (toy.aiKind === 'splitter') {
      this.splitToy(toy.pos.x, toy.baseY, toy.pos.z);
    } else if (toy.aiKind === 'aerial_heli' || toy.aiKind === 'aerial_plane') {
      this.spawnPopup('AIR ROLL!', '#4DA8E0', toy.pos.x, toy.baseY + 1.1, toy.pos.z, 1.38);
      this.save.coins += 8;
      this.coinsEarnedThisRun += 8;
    }

    // Ball Form Evolution pickups (collect 3 matching orbs → 12s evolution!)
    if (toy.type === 'form_turbo' || toy.type === 'form_spring' || toy.type === 'form_bubble' || toy.type === 'form_iron') {
      const fMap: Record<string, Exclude<BallFormId, 'none'>> = {
        form_turbo: 'turbo_car',
        form_spring: 'spring_ball',
        form_bubble: 'bubble_soap',
        form_iron: 'iron_marble',
      };
      const targetForm = fMap[toy.type];
      if (this.formChargeType === targetForm) {
        this.formChargeCount++;
      } else {
        this.formChargeType = targetForm;
        this.formChargeCount = 1;
      }
      if (this.formChargeCount >= 2) {
        this.activateBallForm(targetForm);
      } else {
        this.spawnPopup(`${this.formChargeCount}/2 ${BALL_FORM_META[targetForm].short}`, BALL_FORM_META[targetForm].color, toy.pos.x, toy.baseY + 0.9, toy.pos.z, 1.15);
      }
    }

    // Combo + Fever meter + musical pentatonic marimba!
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = COMBO_WINDOW;
    if (this.combo >= 10) this.advanceMission('combo_10', this.combo, true);
    if (this.combo >= 15) this.advanceMission('combo_15', this.combo, true);

    if (this.feverTimer <= 0) {
      this.feverMeter = Math.min(100, this.feverMeter + (toy.type === 'gold_star' ? 18 : 11));
      if (this.feverMeter >= 100) {
        this.feverTimer = FEVER_DURATION;
        this.feverCountThisRun += 1;
        this.advanceMission('fever_twice', 1);
        this.sfx.playFeverStart();
        this.callbacks.onToast('FEVER MODE! +25% SPEED & +1 TIER PICKUP!', 2400);
        this.spawnPopup('FEVER!!', '#FFD129', this.pos.x, this.pos.y + this.radius + 1.0, this.pos.z, 1.45);
      }
    }

    // Time Trial bonus on high combo
    if (this.timeRemaining !== null && this.combo > 0 && this.combo % 8 === 0) {
      this.timeRemaining += 2.0;
      this.spawnPopup('+2s!', '#6BCB77', this.pos.x, this.pos.y + this.radius + 0.9, this.pos.z, 1.15);
    }

    if (toy.type === 'magnet_pickup') {
      this.magnetTimer = MAGNET_DURATION;
      this.advanceMission('magnet_used', 1, true);
      this.sfx.playMagnet();
      this.callbacks.onToast('MAGNET RUSH · 6s TOY SUCTION!', 2100);
      this.spawnPopup('MAGNET!', '#E63946', toy.pos.x, toy.baseY + 0.9, toy.pos.z, 1.3);
    } else {
      this.sfx.playComboMarimba(this.combo);
      if (toy.type === 'gold_star') {
        this.save.coins += 2;
        this.coinsEarnedThisRun += 2;
        this.spawnPopup('BONUS ★', '#FFD129', toy.pos.x, toy.baseY + 0.75, toy.pos.z, 1.15);
      } else if (toy.isGolden) {
        this.save.coins += 5;
        this.coinsEarnedThisRun += 5;
        this.spawnPopup('GOLDEN! ★', '#FFD129', toy.pos.x, toy.baseY + 0.85, toy.pos.z, 1.25);
      } else if (toy.tier === 3) {
        this.hitstopTimer = 0.032;
        this.spawnPopup('+1 BIG!', '#9B5DE5', toy.pos.x, toy.baseY + 1.0, toy.pos.z, 1.2);
      } else {
        this.spawnPopup('+1', '#6BCB77', toy.pos.x, toy.baseY + 0.65, toy.pos.z, 0.92);
      }
    }

    this.squashVel = Math.max(this.squashVel, 4.2);
    this._tmpV2.set(toy.pos.x, toy.baseY + 0.45, toy.pos.z);
    this.emitParticles(this._tmpV2, toy.type === 'gold_star' || toy.isGolden ? 14 : 6, 'spark', toy.isGolden || toy.type === 'gold_star' ? COLORS.GOLD : undefined);

    this.checkTierUpgrade();

    if (this.hintTarget === toy) {
      this.hintTarget = null;
      this.hintBeacon.visible = false;
      this.playerHintArrow.visible = false;
    }

    this.pushHudSnapshot(true);

    // Win checks per mode (Impossible mandates Boss Toy takedown before victory unlocks!)
    this.evaluateVictoryState();
  }

  private evaluateVictoryState(): void {
    const goalTarget = this.activeCampaignLevel?.targetPct ?? this.preset.targetPct;
    if (this.mode === 'classic' || this.mode === 'timetrial' || this.mode === 'daily' || this.mode === 'campaign') {
      if (this.totalGoal > 0 && this.collectedGoal / this.totalGoal >= goalTarget) {
        if (this.preset.bossRequired && this.bossActive && this.bossHp > 0) {
          this.callbacks.onToast('TARGET HIT! DEFEAT THE BOSS TOY TO WIN!', 2200);
          return;
        }
        this.triggerVictory(false);
      }
    } else if (this.mode === 'tinygiant' && this.tier >= 3) {
      this.triggerVictory(false);
    }
  }

  private checkTierUpgrade(): void {
    const newTier =
      this.targetRadius >= TIER4_RADIUS
        ? 4
        : this.targetRadius >= TIER3_RADIUS
          ? 3
          : this.targetRadius >= TIER2_RADIUS
            ? 2
            : 1;
    if (newTier <= this.tier) return;
    this.tier = newTier;
    this.sfx.setMusicTier(newTier);
    this.hitstopTimer = 0.045;
    this.trauma = newTier === 4 ? 0.68 : 0.45;
    this.tierAuraTimer = 0.9;
    this._tmpV2.set(this.pos.x, this.pos.y + this.radius + 0.6, this.pos.z);
    this.emitParticles(this._tmpV2, newTier === 4 ? 65 : 38, 'confetti');

    if (this.timeRemaining !== null && (this.mode === 'timetrial' || this.preset.id === 'hard' || this.preset.id === 'impossible')) {
      const bonusSec = this.preset.tierUpBonusSec || 12;
      this.timeRemaining += bonusSec;
      this.spawnPopup(`+${bonusSec}s!`, '#6BCB77', this.pos.x, this.pos.y + this.radius + 1.5, this.pos.z, 1.45);
    }

    if (newTier === 4) {
      this.sfx.playMegaThump();
      this.advanceMission('reach_mega', 1, true);
      this.callbacks.onToast('TIER 4 · MEGA! ROLL UP THE WHOLE PLAYROOM!', 3200);
      this.spawnPopup('MEGA TIER!!', '#FFD129', this.pos.x, this.pos.y + this.radius + 1.2, this.pos.z, 1.6);
    } else if (newTier === 3) {
      this.sfx.playTierUp();
      this.callbacks.onToast('JUMBO TIER · SMASH THE STAGE BOSS ON THE LOFT!', 2700);
    } else {
      this.sfx.playTierUp();
      this.callbacks.onToast('TIER UP · MEDIUM TOYS & FORT SMASH!', 2400);
    }
  }

  private smashCardboardFort(): void {
    this.fortSmashed = true;
    this.advanceMission('smash_fort', 1, true);
    this.sfx.playSmash();
    this.hitstopTimer = 0.055;
    this.trauma = 0.68;
    this.squashVel = 9.0;

    if (this.builtArena) {
      this.builtArena.fortBanner.visible = false;
      const forwardSign = this.vel.z >= 0 ? 1 : -1;
      for (const b of this.builtArena.fortBlocks) {
        b.smashed = true;
        b.vel.set(
          (b.homePos.x + (Math.random() - 0.5) * 3.5) * 1.4,
          4.2 + Math.random() * 5.8,
          forwardSign * (5.2 + Math.random() * 6.4)
        );
        b.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      }
    }

    this._tmpV.set(0, 1.8, this.layout.fort.centerZ);
    this.emitParticles(this._tmpV, 36, 'confetti', COLORS.CARDBOARD);
    this.emitParticles(this._tmpV, 24, 'spark', COLORS.GOLD);
    this.spawnPopup('SMASH!!', '#FF9F43', 0, 2.5, this.layout.fort.centerZ, 1.5);
    this.callbacks.onToast('BOOM! CARDBOARD FORT SMASHED!', 2300);
    this.pushHudSnapshot(true);
  }

  private updateFortDebris(dt: number): void {
    if (!this.builtArena || !this.fortSmashed) return;
    for (const b of this.builtArena.fortBlocks) {
      if (!b.smashed) continue;
      if (b.mesh.position.y > 0.35 || b.vel.y > 0.2) {
        b.vel.y -= 18 * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotation.x += b.rotVel.x * dt;
        b.mesh.rotation.y += b.rotVel.y * dt;
        b.mesh.rotation.z += b.rotVel.z * dt;
        if (b.mesh.position.y <= 0.35) {
          b.mesh.position.y = 0.35;
          b.vel.y *= -0.35;
          b.vel.x *= 0.68;
          b.vel.z *= 0.68;
          b.rotVel.multiplyScalar(0.55);
        }
      }
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.worldPos.y += p.vy * dt;
      p.vy *= 0.94;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particleInstanced.setMatrixAt(i, this._zeroMat);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;
      const lifeRatio = Math.max(0, p.life / p.maxLife);
      const s = p.scale * (p.kind === 'dust' ? 1.4 - lifeRatio * 0.6 : lifeRatio);
      this._euler.set(p.rot.x, p.rot.y, p.rot.z);
      this._rollQuat.setFromEuler(this._euler);
      this._scaleV.set(s, s, s);
      this._mat4.compose(p.pos, this._rollQuat, this._scaleV);
      this.particleInstanced.setMatrixAt(i, this._mat4);
      this.particleInstanced.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateFollowCamera(dt: number, isVictory: boolean): void {
    const camCfg = CAMERA_MODES[this.camModeIdx];
    const targetX = this.pos.x;
    const targetY = this.pos.y + this.radius * 0.85;
    const targetZ = this.pos.z;

    let dist = camCfg.dist + (this.radius - START_RADIUS) * 3.8;
    let pitch = THREE.MathUtils.clamp(camCfg.pitch + this.camPitchOffset, 0.24, 1.42);
    let yaw = this.camYaw;

    if (isVictory) {
      this.titleOrbit += dt * 0.55;
      yaw = this.titleOrbit;
      dist = Math.max(5.8, this.radius * 3.5);
      pitch = 0.38;
    }

    const desiredX = targetX + Math.sin(yaw) * Math.cos(pitch) * dist;
    const desiredY = targetY + Math.sin(pitch) * dist;
    const desiredZ = targetZ + Math.cos(yaw) * Math.cos(pitch) * dist;

    const clamped = clampCameraToArena(targetX, targetY, targetZ, desiredX, desiredY, desiredZ, this.layout);

    if (this.swoopTimer > 0) {
      this.swoopTimer = Math.max(0, this.swoopTimer - dt);
      const t = 1 - this.swoopTimer / 0.85;
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.swoopStartPos, this._tmpV.set(clamped.x, clamped.y, clamped.z), ease);
      this._projV.set(targetX, targetY, targetZ);
      this._tmpV2.lerpVectors(this.swoopStartTarget, this._projV, ease);
      this.camera.lookAt(this._tmpV2);
      return;
    }

    // Dynamic 1.2s switch camera pan when gates/locks unlock
    if (this.switchCamTimer > 0 && !isVictory) {
      this.switchCamTimer = Math.max(0, this.switchCamTimer - dt);
      const panX = this.switchCamTarget.x + Math.sin(yaw) * 11;
      const panY = this.switchCamTarget.y + 7.5;
      const panZ = this.switchCamTarget.z + Math.cos(yaw) * 11;
      this._tmpV.set(panX, panY, panZ);
      this.camera.position.lerp(this._tmpV, 1 - Math.exp(-5.5 * dt));
      this.camera.lookAt(this.switchCamTarget.x, this.switchCamTarget.y, this.switchCamTarget.z);
      return;
    }

    const k = 1 - Math.exp(-8.5 * dt);
    this._tmpV.set(clamped.x, clamped.y, clamped.z);
    this.camera.position.lerp(this._tmpV, k);

    // Smart Camera Framing: FOV punch on Dash/Fever, micro roll-tilt on tight turns, Boss look nudge
    const desiredFov = this.dashBurstTimer > 0 ? 63 : this.feverTimer > 0 ? 59 : 54;
    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, Math.min(1, dt * 7));
      this.camera.updateProjectionMatrix();
    }

    const shakeScale = this.save.reducedShake ? 0.25 : 1.0;
    const shake = this.trauma * this.trauma * shakeScale;
    if (shake > 0.001) {
      this.camera.position.x += (Math.random() * 2 - 1) * shake * 0.48;
      this.camera.position.y += (Math.random() * 2 - 1) * shake * 0.36;
    }

    this.camera.lookAt(targetX, targetY, targetZ);
    if (pitch < 1.05) {
      const turnTilt = THREE.MathUtils.clamp((this.vel.x * Math.cos(yaw) - this.vel.z * Math.sin(yaw)) * -0.004, -0.04, 0.04);
      this.camRollTilt = THREE.MathUtils.lerp(this.camRollTilt, turnTilt, Math.min(1, dt * 6));
      this.camera.rotateZ(this.camRollTilt);
    } else {
      this.camRollTilt = THREE.MathUtils.lerp(this.camRollTilt, 0, Math.min(1, dt * 8));
    }
  }

  /* =========================================================
     v4–v6 SUBSYSTEM HELPERS
     ========================================================= */
  private applyTimeOfDayImmediate(tod: TimeOfDayId): void {
    const m = TIME_OF_DAY_META[tod];
    this.scene.background = new THREE.Color(m.bgHex);
    const fogScale = Math.min(1.0, 42 / Math.max(42, this.layout.arenaSize));
    this.scene.fog = new THREE.FogExp2(m.fogHex, m.fogDensity * fogScale);
    this.sunLight.color.setHex(m.sunColor);
    this.sunLight.intensity = m.sunIntensity;
    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;
    this.renderer.toneMappingExposure = m.exposure;
    if (this.builtArena) {
      this.builtArena.lampLight.intensity = m.lampIntensity;
      this.builtArena.rainGroup.visible = tod === 'rainy';
      this.builtArena.puddleMeshes.forEach((p) => {
        p.visible = tod === 'rainy';
      });
      this.builtArena.windowSkyMat.map = tod === 'starlight' ? this.textures.nightSkyMap : this.textures.windowSkyMap;
      this.builtArena.windowSkyMat.needsUpdate = true;
    }
    this.sfx.setRainAmbience(tod === 'rainy');
  }

  private updateTimeOfDay(dt: number): void {
    if (this.save.timeOfDayPref === 'auto' || this.mode === 'endless') {
      this.autoCycleTimer += dt;
      if (this.autoCycleTimer > 42) {
        this.autoCycleTimer = 0;
        const order: TimeOfDayId[] = ['morning', 'golden', 'rainy', 'starlight'];
        const next = order[(order.indexOf(this.currentTimeOfDay) + 1) % order.length];
        this.currentTimeOfDay = next;
        this.applyTimeOfDayImmediate(next);
        this.pushHudSnapshot(true);
      }
    }
    if (this.builtArena?.rainGroup.visible) {
      for (const drop of this.builtArena.rainGroup.children) {
        drop.position.y -= dt * 9.5;
        if (drop.position.y < 1.35) drop.position.y = this.layout.wallHeight - 0.1;
      }
    }
    if (this.builtArena?.snowPoints) {
      const posAttr = this.builtArena.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let ny = posAttr.getY(i) - dt * 1.3;
        if (ny < 0.2) ny = 8.8;
        posAttr.setY(i, ny);
      }
      posAttr.needsUpdate = true;
    }
  }

  private spawnBossToy(stageId: StageId): void {
    while (this.bossGroup.children.length) this.bossGroup.remove(this.bossGroup.children[0]);
    const stMeta = STAGES.find((s) => s.id === stageId) ?? STAGES[0];
    const built = buildBossToyMesh(stageId, this.mats, this.toyGeos);
    built.group.position.set(this.layout.bossSpawn.x, this.layout.bossSpawn.y, this.layout.bossSpawn.z);
    this.bossGroup.add(built.group);
    this.bossHpParts = built.hpParts;
    this.bossAuraRing = built.auraRing;
    this.bossMaxHp = stMeta.bossHp;
    this.bossHp = stMeta.bossHp;
    this.bossName = stMeta.bossName;
    this.bossActive = true;
    this.bossHitCooldown = 0;
    this.bossShake = 0;
  }

  private updateBossVisualHp(): void {
    this.bossHpParts.forEach((part, idx) => {
      part.visible = idx < this.bossHp + 1;
    });
  }

  private updateBossToy(dt: number): void {
    if (!this.bossActive || this.bossHp <= 0) return;
    this.bossHitCooldown = Math.max(0, this.bossHitCooldown - dt);
    this.bossShake = Math.max(0, this.bossShake - dt * 3.5);
    if (this.bossGroup.children[0]) {
      const bg = this.bossGroup.children[0];
      bg.rotation.y += dt * 0.45;
      bg.position.x = this.layout.bossSpawn.x + Math.sin(this.elapsedReal * 35) * this.bossShake * 0.35;
      const key = bg.getObjectByName('wind_key');
      if (key) key.rotation.z += dt * 5;
    }
    if (this.bossAuraRing) {
      this.bossAuraRing.scale.setScalar(1 + Math.sin(this.elapsedReal * 4) * 0.08);
    }

    const dist = Math.hypot(this.pos.x - this.layout.bossSpawn.x, this.pos.z - this.layout.bossSpawn.z);
    if (dist < this.radius + 2.05 && Math.abs(this.pos.y - this.layout.bossSpawn.y) < 2.2 && this.bossHitCooldown <= 0) {
      const canHit = this.tier >= 3 || this.activeForm === 'iron_marble' || this.dashBurstTimer > 0;
      if (canHit && (this.dashBurstTimer > 0 || Math.hypot(this.vel.x, this.vel.z) > 6.5 || this.tier >= 4)) {
        this.bossHp = Math.max(0, this.bossHp - 1);
        this.bossHitCooldown = 0.9;
        this.bossShake = 1.0;
        this.hitstopTimer = 0.065;
        this.trauma = 0.72;
        this.updateBossVisualHp();
        this.mp.sendBossDamage(1);
        const nx = (this.pos.x - this.layout.bossSpawn.x) / (dist || 1);
        const nz = (this.pos.z - this.layout.bossSpawn.z) / (dist || 1);
        this.vel.x = nx * 10.5;
        this.vel.z = nz * 10.5;
        this.sfx.playSmash();
        this.emitParticles(new THREE.Vector3(this.layout.bossSpawn.x, this.layout.bossSpawn.y + 2.0, this.layout.bossSpawn.z), 26, 'spark', COLORS.GOLD);
        this.spawnPopup(`BOSS HIT! ${this.bossHp}/${this.bossMaxHp}`, '#FF6B6B', this.layout.bossSpawn.x, this.layout.bossSpawn.y + 3.6, this.layout.bossSpawn.z, 1.45);
        if (this.bossHp <= 0) {
          this.defeatBossToy();
        }
        this.pushHudSnapshot(true);
      } else {
        const nx = (this.pos.x - this.layout.bossSpawn.x) / (dist || 1);
        const nz = (this.pos.z - this.layout.bossSpawn.z) / (dist || 1);
        this.vel.x = nx * 8.2;
        this.vel.z = nz * 8.2;
        this.bossHitCooldown = 0.6;
        this.sfx.playBoing(0.8);
        this.callbacks.onToast('REACH TIER 3 & DASH-SMASH THE BOSS TOY!', 1900);
      }
    }
  }

  private defeatBossToy(): void {
    this.bossActive = false;
    while (this.bossGroup.children.length) this.bossGroup.remove(this.bossGroup.children[0]);
    this.recordDiscovery('boss_toy', true);
    this.advanceMission('smash_boss', 1, true);
    this.save.coins += 35;
    this.coinsEarnedThisRun += 35;
    this.sfx.playBossExplode();
    this.trauma = 0.85;
    const bx = this.layout.bossSpawn.x;
    const by = this.layout.bossSpawn.y;
    const bz = this.layout.bossSpawn.z;
    this.emitParticles(new THREE.Vector3(bx, by + 2.0, bz), 80, 'confetti', COLORS.GOLD);
    this.spawnPopup('BOSS SMASHED!! +35', '#FFD129', bx, by + 3.5, bz, 1.65);
    this.callbacks.onToast(`${this.bossName.toUpperCase()} DEFEATED! GOLDEN SHOWER!`, 3000);
    // Burst 26 gleaming bonus stars & golden toys!
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = 1.6 + Math.random() * 4.2;
      const tx = THREE.MathUtils.clamp(bx + Math.cos(a) * r, -this.layout.loft.rect.maxX + 1.4, this.layout.loft.rect.maxX - 1.4);
      const tz = THREE.MathUtils.clamp(bz + Math.sin(a) * r, -this.layout.halfZ + 1.4, this.layout.loft.rect.maxZ - 0.8);
      this.addToy('gold_star', 1, tx, by, tz, true, true);
    }
    this.persistSave();
    this.evaluateVictoryState();
  }

  private splitToy(x: number, y: number, z: number): void {
    this.sfx.playCapsulePop();
    const drops = 4;
    for (let i = 0; i < drops; i++) {
      const a = (i / drops) * Math.PI * 2 + Math.random() * 0.4;
      const nx = THREE.MathUtils.clamp(x + Math.cos(a) * 1.4, -this.layout.halfX + 1.5, this.layout.halfX - 1.5);
      const nz = THREE.MathUtils.clamp(z + Math.sin(a) * 1.4, -this.layout.halfZ + 1.5, this.layout.halfZ - 1.5);
      this.addToy(i % 2 === 0 ? 'gold_star' : 'alphabet_cube', 1, nx, sampleGround(nx, nz, this.layout).height, nz, true, i === 0);
    }
    this.spawnPopup('SPLIT! ×4', '#FF8FBD', x, y + 1.2, z, 1.3);
  }

  private activateBallForm(form: Exclude<BallFormId, 'none'>): void {
    this.activeForm = form;
    this.formTimer = BALL_FORM_META[form].duration;
    this.formChargeCount = 0;
    this.formChargeType = null;
    this.sfx.playFormEvolve();
    this.trauma = 0.45;
    this.callbacks.onToast(`${BALL_FORM_META[form].name.toUpperCase()}! ${BALL_FORM_META[form].desc}`, 2600);
    this.spawnPopup(`${BALL_FORM_META[form].short.toUpperCase()}!`, BALL_FORM_META[form].color, this.pos.x, this.pos.y + 1.8, this.pos.z, 1.45);
    this.emitParticles(this.pos, 24, 'spark', BALL_FORM_META[form].hex);
  }

  private triggerDominoChain(hitToy: ToyEntity): void {
    if (hitToy.dominoFallen) return;
    const chain = this.toys.filter((t) => t.aiKind === 'domino' && t.dominoChainId === hitToy.dominoChainId);
    chain.forEach((d) => {
      if (!d.dominoFallen && d.dominoIndex !== undefined && hitToy.dominoIndex !== undefined && Math.abs(d.dominoIndex - hitToy.dominoIndex) <= 3) {
        d.dominoFallen = true;
        this.sfx.playDominoClack(0.85 + Math.abs(d.dominoIndex - hitToy.dominoIndex) * 0.1);
      }
    });
  }

  private updateAiAndDominoes(dt: number): void {
    for (const toy of this.toys) {
      if (toy.collected || !toy.aiKind) continue;

      if (toy.aiKind === 'flee_frog' || toy.aiKind === 'flee_mouse' || toy.aiKind === 'flee_bug') {
        const dx = toy.pos.x - this.pos.x;
        const dz = toy.pos.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        toy.aiPhase = (toy.aiPhase ?? 0) + dt * (toy.aiKind === 'flee_frog' ? 8 : 11);
        if (dist < 6.4 && dist > 0.01) {
          const fleeSpd = toy.aiKind === 'flee_mouse' ? 5.6 : toy.aiKind === 'flee_frog' ? 4.3 : 3.8;
          toy.pos.x += (dx / dist) * fleeSpd * dt;
          toy.pos.z += (dz / dist) * fleeSpd * dt;
          toy.pos.x = THREE.MathUtils.clamp(toy.pos.x, -this.layout.halfX + 1.8, this.layout.halfX - 1.8);
          toy.pos.z = THREE.MathUtils.clamp(toy.pos.z, this.layout.loft.rect.maxZ + 1.4, this.layout.halfZ - 1.8);
          toy.baseY = sampleGround(toy.pos.x, toy.pos.z, this.layout).height;
          toy.mesh.rotation.y = Math.atan2(dx, dz);
          const hop = toy.aiKind === 'flee_frog' ? Math.abs(Math.sin(toy.aiPhase)) * 0.65 : 0;
          toy.mesh.position.set(toy.pos.x, toy.baseY + hop, toy.pos.z);
          toy.shadowMesh.position.set(toy.pos.x, toy.baseY + 0.068, toy.pos.z);
        }
      } else if (toy.aiKind === 'aerial_heli' || toy.aiKind === 'aerial_plane') {
        toy.aiPhase = (toy.aiPhase ?? 0) + dt * (toy.aiKind === 'aerial_heli' ? 0.52 : 0.72);
        const rx = this.layout.halfX * 0.45;
        const rz = this.layout.halfZ * 0.34;
        toy.pos.x = Math.cos(toy.aiPhase) * rx;
        toy.pos.z = Math.sin(toy.aiPhase) * rz;
        toy.baseY = (toy.aiKind === 'aerial_heli' ? 2.6 : 2.2) + Math.sin(toy.aiPhase * 2) * 0.45;
        toy.mesh.position.set(toy.pos.x, toy.baseY, toy.pos.z);
        toy.mesh.rotation.y = -toy.aiPhase;
        const rotor = toy.mesh.getObjectByName('rotor');
        if (rotor) rotor.rotation.y += dt * 22;
        toy.shadowMesh.position.set(toy.pos.x, 0.068, toy.pos.z);
      } else if (toy.aiKind === 'domino') {
        if (!toy.dominoFallen) {
          const dist = Math.hypot(this.pos.x - toy.pos.x, this.pos.z - toy.pos.z);
          if (dist < this.radius + 0.75 && Math.abs(this.pos.y - toy.baseY) < 1.2) {
            this.triggerDominoChain(toy);
          }
        } else {
          toy.dominoFallAngle = Math.min(Math.PI / 2 - 0.1, (toy.dominoFallAngle ?? 0) + dt * 6.5);
          toy.mesh.rotation.z = toy.dominoFallAngle;
          // Propagate to neighbor dominoes
          if ((toy.dominoFallAngle ?? 0) > 0.45) {
            for (const other of this.toys) {
              if (other.aiKind === 'domino' && !other.dominoFallen && other.dominoChainId === toy.dominoChainId && other.dominoIndex !== undefined && toy.dominoIndex !== undefined && Math.abs(other.dominoIndex - toy.dominoIndex) === 1) {
                other.dominoFallen = true;
                this.sfx.playDominoClack(0.95 + Math.random() * 0.35);
              }
            }
          }
        }
      }
    }
  }

  private updateBrawlP2(dt: number): void {
    let mx = 0;
    let mz = 0;
    if (this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('ArrowDown')) mz += 1;
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      this.brawlP2Vel.x += (mx / len) * 26 * dt;
      this.brawlP2Vel.z += (mz / len) * 26 * dt;
      this.brawlP2Yaw = Math.atan2(-mx, -mz);
    } else {
      const damp = Math.exp(-5 * dt);
      this.brawlP2Vel.x *= damp;
      this.brawlP2Vel.z *= damp;
    }
    const maxS = 9.4 + (this.brawlP2Radius - START_RADIUS) * 2.0;
    const spd = Math.hypot(this.brawlP2Vel.x, this.brawlP2Vel.z);
    if (spd > maxS && this.brawlP2DashBurst <= 0) {
      this.brawlP2Vel.x = (this.brawlP2Vel.x / spd) * maxS;
      this.brawlP2Vel.z = (this.brawlP2Vel.z / spd) * maxS;
    }
    this.brawlP2DashBurst = Math.max(0, this.brawlP2DashBurst - dt);
    if (this.keys.has('ShiftRight') && this.brawlP2Grounded) {
      this.brawlP2DashCharge = Math.min(1, this.brawlP2DashCharge + dt * 1.4);
    } else if (this.brawlP2DashCharge > 0.25) {
      const pwr = 14 + this.brawlP2DashCharge * 10;
      this.brawlP2Vel.x = -Math.sin(this.brawlP2Yaw) * pwr;
      this.brawlP2Vel.z = -Math.cos(this.brawlP2Yaw) * pwr;
      this.brawlP2DashBurst = 0.35;
      this.brawlP2DashCharge = 0;
    }

    this.brawlP2Pos.x = THREE.MathUtils.clamp(this.brawlP2Pos.x + this.brawlP2Vel.x * dt, -this.layout.halfX + this.brawlP2Radius, this.layout.halfX - this.brawlP2Radius);
    this.brawlP2Pos.z = THREE.MathUtils.clamp(this.brawlP2Pos.z + this.brawlP2Vel.z * dt, -this.layout.halfZ + this.brawlP2Radius, this.layout.halfZ - this.brawlP2Radius);
    this.brawlP2Pos.y = sampleGround(this.brawlP2Pos.x, this.brawlP2Pos.z, this.layout).height;
    this.brawlP2Radius = THREE.MathUtils.lerp(this.brawlP2Radius, this.brawlP2TargetRadius, Math.min(1, dt * 8));
    this.brawlP2Root.position.set(this.brawlP2Pos.x, this.brawlP2Pos.y + this.brawlP2Radius, this.brawlP2Pos.z);
    this.brawlP2Root.scale.setScalar(this.brawlP2Radius);
    this.brawlP2Shadow.position.set(this.brawlP2Pos.x, this.brawlP2Pos.y + 0.068, this.brawlP2Pos.z);
    this.brawlP2Shadow.scale.setScalar(this.brawlP2Radius * 1.15);

    // P2 toy pickups
    for (const toy of this.toys) {
      if (toy.collected || this.brawlP2Radius < toy.reqRadius) continue;
      if (Math.hypot(this.brawlP2Pos.x - toy.pos.x, this.brawlP2Pos.z - toy.pos.z) < this.brawlP2Radius + toy.hitRadius * 0.85) {
        toy.collected = true;
        toy.mesh.visible = false;
        toy.shadowMesh.visible = false;
        this.brawlP2TargetRadius = Math.min(this.maxAllowedRadius(), this.brawlP2TargetRadius + toy.growth);
        this.brawlP2Score += toy.isGolden ? 3 : 1;
        this.brawlP2Tier = this.brawlP2TargetRadius >= TIER4_RADIUS ? 4 : this.brawlP2TargetRadius >= TIER3_RADIUS ? 3 : this.brawlP2TargetRadius >= TIER2_RADIUS ? 2 : 1;
        this.sfx.playPop(0.85);
      }
    }

    // Bump-steal between P1 and P2!
    this.brawlP2BumpCd = Math.max(0, this.brawlP2BumpCd - dt);
    const d12 = Math.hypot(this.pos.x - this.brawlP2Pos.x, this.pos.z - this.brawlP2Pos.z);
    if (d12 < this.radius + this.brawlP2Radius && this.brawlP2BumpCd <= 0) {
      const nx = (this.pos.x - this.brawlP2Pos.x) / (d12 || 1);
      const nz = (this.pos.z - this.brawlP2Pos.z) / (d12 || 1);
      this.vel.x = nx * 9.5;
      this.vel.z = nz * 9.5;
      this.brawlP2Vel.x = -nx * 9.5;
      this.brawlP2Vel.z = -nz * 9.5;
      this.brawlP2BumpCd = 0.85;
      this.sfx.playBumpLoseToy();
      if (this.radius > this.brawlP2Radius * 1.1 && this.brawlP2Score > 0) {
        const steal = Math.min(2, this.brawlP2Score);
        this.brawlP2Score -= steal;
        this.brawlP1Score += steal;
        this.spawnPopup(`P1 STEAL +${steal}!`, '#FF6B6B', this.pos.x, this.pos.y + 1.8, this.pos.z, 1.3);
      } else if (this.brawlP2Radius > this.radius * 1.1 && this.brawlP1Score > 0) {
        const steal = Math.min(2, this.brawlP1Score);
        this.brawlP1Score -= steal;
        this.brawlP2Score += steal;
        this.spawnPopup(`P2 STEAL +${steal}!`, '#4DA8E0', this.brawlP2Pos.x, this.brawlP2Pos.y + 1.8, this.brawlP2Pos.z, 1.3);
      }
    }
  }

  private updateOnlineSync(dt: number): void {
    this.netSyncAccum += dt;
    if (this.selfEmoteTimer > 0) {
      this.selfEmoteTimer = Math.max(0, this.selfEmoteTimer - dt);
      if (this.selfEmoteTimer === 0) this.selfEmote = null;
    }
    if (this.netSyncAccum >= 0.08) {
      this.netSyncAccum = 0;
      this.mp.sendState({
        id: this.mp.selfId,
        name: this.save.playerName || 'Roller',
        color: this.save.playerBadgeColor || '#FF6B6B',
        skin: this.save.selectedSkin,
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        r: this.radius,
        yaw: this.headingYaw,
        tier: this.tier,
        collected: this.totalRolled,
        form: this.activeForm,
        emote: this.selfEmote,
        emoteTimer: this.selfEmoteTimer,
        lastSeen: performance.now(),
        isHost: this.mp.isHost,
      });
    }
    // Check bump-steal with remote players
    const leaderId = this.buildOnlineLeaderboard()[0]?.id;
    this.onlineConnectedPlayers.forEach((p) => {
      const vis = this.remoteVisuals.get(p.id);
      if (vis) {
        vis.root.position.lerp(this._tmpV.set(p.x, p.y + p.r, p.z), Math.min(1, dt * 12));
        vis.ball.scale.setScalar(p.r);
        vis.ring.scale.setScalar(p.r * 1.25);
        vis.crown.visible = p.id === leaderId;
        vis.crown.position.y = p.r + 0.65;
        vis.crown.rotation.y += dt * 2.5;
      }
      if (this.mp.onlineMode === 'royale' && this.bumpCooldown <= 0) {
        const d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
        if (d < this.radius + p.r && this.radius > p.r * 1.15) {
          this.bumpCooldown = 1.2;
          this.mp.sendBumpSteal(this.mp.selfId, p.id, 2);
          this.sfx.playMegaThump();
        }
      }
    });
  }

  private syncRemoteVisuals(players: RemotePlayerState[]): void {
    const ids = new Set(players.map((p) => p.id));
    this.remoteVisuals.forEach((v, id) => {
      if (!ids.has(id)) {
        this.remotesGroup.remove(v.root);
        this.remoteVisuals.delete(id);
      }
    });
    for (const p of players) {
      if (!this.remoteVisuals.has(p.id)) {
        const root = new THREE.Group();
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(1, 18, 14),
          this.mats.createPlayerBallMaterial(new THREE.Color(p.color || '#4DA8E0').getHex(), 0xffffff)
        );
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.0, 0.08, 8, 22),
          this.mats.get(new THREE.Color(p.color || '#4DA8E0').getHex(), 'plastic', 0.7)
        );
        ring.rotation.x = Math.PI / 2;
        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 0.65, 5),
          this.mats.get(COLORS.GOLD, 'metal', 0.5)
        );
        crown.visible = false;
        root.add(ball, ring, crown);
        this.remotesGroup.add(root);
        this.remoteVisuals.set(p.id, { root, ball, ring, crown });
      }
    }
  }

  private clearRemoteVisuals(): void {
    while (this.remotesGroup.children.length) this.remotesGroup.remove(this.remotesGroup.children[0]);
    this.remoteVisuals.clear();
  }

  private placeSandboxItemAtPointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(groundPlane, hit)) return;
    const x = THREE.MathUtils.clamp(hit.x, -this.layout.halfX + 2, this.layout.halfX - 2);
    const z = THREE.MathUtils.clamp(hit.z, -this.layout.halfZ + 2, this.layout.halfZ - 2);
    const y = sampleGround(x, z, this.layout).height;
    this.sandboxItems.push({
      id: `sb_${Date.now()}_${this.sandboxItems.length}`,
      kind: this.sandboxSelectedKind,
      x: Math.round(x * 10) / 10,
      y,
      z: Math.round(z * 10) / 10,
      rotY: 0,
    });
    this.rebuildSandboxVisuals();
    this.persistSave();
    this.sfx.playPop(1.2);
    this.pushHudSnapshot(true);
  }

  private rebuildSandboxVisuals(): void {
    while (this.sandboxGroup.children.length) this.sandboxGroup.remove(this.sandboxGroup.children[0]);
    this.sandboxMeshes = [];
    for (const item of this.sandboxItems) {
      const g = new THREE.Group();
      g.position.set(item.x, item.y, item.z);
      if (item.kind === 'spring') {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 18), this.mats.get(COLORS.YELLOW, 'plastic', 0.25));
        cap.position.y = 0.25;
        g.add(cap);
      } else if (item.kind === 'ramp') {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 3.2), this.mats.get(COLORS.WOOD, 'wood'));
        ramp.position.y = 0.45;
        ramp.rotation.x = 0.32;
        g.add(ramp);
      } else if (item.kind === 'bumper') {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 1.0, 16), this.mats.get(COLORS.CORAL, 'plastic'));
        b.position.y = 0.5;
        g.add(b);
      } else if (item.kind === 'magnet') {
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.16, 10, 18), this.mats.get(COLORS.MAGNET_RED, 'metal', 0.4));
        m.position.y = 0.5;
        g.add(m);
      } else {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.85, 16), this.mats.get(COLORS.TEAL, 'plastic', 0.3));
        f.position.y = 0.42;
        g.add(f);
      }
      this.sandboxGroup.add(g);
      this.sandboxMeshes.push({ item, group: g, spawnAccum: 0 });
    }
  }

  private updateSandboxFountains(dt: number): void {
    for (const sm of this.sandboxMeshes) {
      const d = Math.hypot(this.pos.x - sm.item.x, this.pos.z - sm.item.z);
      if (sm.item.kind === 'spring' && d < 1.2 + this.radius * 0.4 && Math.abs(this.pos.y - sm.item.y) < 1.0 && this.padCooldown <= 0) {
        this.vel.y = 14.5;
        this.grounded = false;
        this.padCooldown = 0.45;
        this.sfx.playBoing(1.25);
      } else if (sm.item.kind === 'bumper' && d < 1.05 + this.radius && Math.abs(this.pos.y - sm.item.y) < 1.1 && this.bumpCooldown <= 0) {
        const nx = (this.pos.x - sm.item.x) / (d || 1);
        const nz = (this.pos.z - sm.item.z) / (d || 1);
        this.vel.x = nx * 11.5;
        this.vel.z = nz * 11.5;
        this.bumpCooldown = 0.25;
        this.sfx.playBoing(0.95);
      } else if (sm.item.kind === 'magnet' && d < 7.5 && d > 0.6) {
        this.vel.x += ((sm.item.x - this.pos.x) / d) * 6.5 * dt;
        this.vel.z += ((sm.item.z - this.pos.z) / d) * 6.5 * dt;
      } else if (sm.item.kind === 'fountain') {
        sm.spawnAccum += dt;
        if (sm.spawnAccum > 4.2 && this.toys.filter((t) => !t.collected).length < 120) {
          sm.spawnAccum = 0;
          const a = Math.random() * Math.PI * 2;
          this.addToy('gold_star', 1, sm.item.x + Math.cos(a) * 1.4, sm.item.y, sm.item.z + Math.sin(a) * 1.4, true, Math.random() < 0.25);
        }
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.sfx.stopMusic();
    this.sfx.setRainAmbience(false);
    this.mp.dispose();
    if (this.clipUrl) URL.revokeObjectURL(this.clipUrl);
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.resizeObserver?.disconnect();

    this.puzzleWorld.dispose();
    this.builtArena?.dispose();
    this.toyGeos.dispose();
    this.subtleRingGeo.dispose();
    this.playerContactGeo.dispose();
    this.toyShadowMat.dispose();
    this.tierAuraMat.dispose();
    this.chargeRingMat.dispose();
    this.formRingMat.dispose();
    this.mats.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function dtApprox(rate: number): number {
  return rate * 0.016;
}
