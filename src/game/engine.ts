import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CAMERA_MODES,
  CAPSULE_COST,
  COLORS,
  COMBO_WINDOW,
  DIFFICULTIES,
  ENDLESS_MAX_RADIUS,
  FEVER_DURATION,
  GAME_MODES,
  LEGACY_SAVE_KEY,
  MAGNET_DURATION,
  MAX_HINTS,
  MAX_RADIUS,
  MISSIONS_POOL,
  OVERFLOW_DURATION,
  PALETTE,
  SAVE_KEY,
  START_RADIUS,
  TIER1_TYPES,
  TIER2_RADIUS,
  TIER2_TYPES,
  TIER3_RADIUS,
  TIER3_TYPES,
  TIER4_RADIUS,
  TINY_START_RADIUS,
  ZONE_META,
  type BallSkinId,
  type DifficultyPreset,
  type GameModeId,
  type GamePhase,
  type GhostSample,
  type RankGrade,
  type SaveData,
  type ToyType,
  type TrailId,
  type ZoneId,
} from './config';
import { SoundFX } from './audio';
import { buildPlayroomArena, type BuiltArena } from './arenaBuilder';
import { MaterialLibrary } from './materials';
import {
  blendYawToward,
  computeRank,
  createSeededRng,
  getDailySeed,
  normalizeSave,
  rollPrizeCapsule,
  sampleGhostAt,
  sumTotalStars,
  type CapsuleReward,
} from './progression';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { buildToyMesh, ToyGeometryPool } from './toyFactory';
import {
  canSmashFort,
  clampCameraToArena,
  computeStars,
  createWorldLayout,
  getZoneAt,
  pickZoneSpawn,
  resolveCircleVsRect,
  sampleGround,
  sampleSlidePoint,
  type SlideDef,
  type WorldLayout,
} from './worldLayout';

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
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onToast: (msg: string, durationMs?: number) => void;
  onZoneChange: (zoneId: ZoneId) => void;
  onVictoryReady: (snap: HudSnapshot) => void;
  onSaveChange: (save: SaveData) => void;
}

interface ToyEntity {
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
}

interface PatrolEntity {
  kind: 'wind_up_robot' | 'rc_car' | 'roomba';
  mesh: THREE.Group;
  shadowMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  reqRadius: number;
  hitRadius: number;
  growth: number;
  collected: boolean;
  stealCooldown: number;
}

interface BumperEntity {
  mesh: THREE.Group;
  shadowMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  pulse: number;
  collected: boolean;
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
  private builtArena: BuiltArena | null = null;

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

  // Hint beacon & spinning top
  private hintBeacon = new THREE.Group();
  private beaconRing: THREE.Mesh;
  private beaconArrow: THREE.Mesh;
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
  private lastPtrX = 0;
  private lastPtrY = 0;
  private freeLookCooldown = 0;

  // Persistent Save Data (v3)
  private save: SaveData;

  // Core game state
  private phase: GamePhase = 'title';
  private mode: GameModeId = 'classic';
  private selectedDiffIdx = 1;
  private preset: DifficultyPreset = DIFFICULTIES[1];
  private layout: WorldLayout = createWorldLayout(DIFFICULTIES[1].arenaSize);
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
  private lastMinimapDraw = 0;
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.save = this.loadSaveData();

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

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 200);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xa6d2ff, 0xb87c45, 0.44);
    this.scene.add(hemi);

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

    this.scene.add(this.arenaGroup, this.shadowsGroup, this.toysGroup, this.bumpersGroup, this.patrolsGroup);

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

    // Initial live title arena
    this.rebuildArenaForPreset(DIFFICULTIES[this.selectedDiffIdx]);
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

  private loadSaveData(): SaveData {
    try {
      const rawV3 = localStorage.getItem(SAVE_KEY);
      if (rawV3) return normalizeSave(JSON.parse(rawV3));
      const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
      if (legacy) {
        return normalizeSave({ records: JSON.parse(legacy) });
      }
    } catch {
      // Ignore corrupt storage
    }
    return normalizeSave(null);
  }

  private persistSave(): void {
    this.save.totalStars = sumTotalStars(this.save.records);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // Ignore quota errors
    }
    this.callbacks.onSaveChange({ ...this.save });
  }

  public getSave(): SaveData {
    return this.save;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
  }

  public setPopupCanvas(canvas: HTMLCanvasElement | null): void {
    this.popupCanvas = canvas;
    this.popupCtx = canvas ? canvas.getContext('2d') : null;
    if (canvas) {
      canvas.width = Math.max(1, this.container.clientWidth || window.innerWidth);
      canvas.height = Math.max(1, this.container.clientHeight || window.innerHeight);
    }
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

  public startGame(diffIdx = this.selectedDiffIdx, mode: GameModeId = this.mode): void {
    const wasTitle = this.phase === 'title';
    if (wasTitle) {
      this.swoopStartPos.copy(this.camera.position);
      this.swoopStartTarget.set(0, 1.1, 0.4);
      this.swoopTimer = 0.85;
    } else {
      this.swoopTimer = 0;
    }

    this.mode = mode;
    this.selectedDiffIdx = diffIdx;
    this.preset = DIFFICULTIES[diffIdx];
    // Daily 90s uses deterministic seeded layout & toy spawning
    this.rng = mode === 'daily' ? createSeededRng(getDailySeed()) : Math.random;

    this.rebuildArenaForPreset(this.preset);
    this.clearDynamicEntities();

    this.phase = 'playing';
    const startR = mode === 'tinygiant' ? TINY_START_RADIUS : START_RADIUS;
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
      mode === 'timetrial'
        ? this.preset.timeTrialStart
        : mode === 'daily'
          ? 90
          : mode === 'tinygiant'
            ? 60
            : null;
    this.hintsLeft = mode === 'zen' ? 99 : MAX_HINTS;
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
    this.ballRollPivot.quaternion.identity();
    this.keys.clear();

    // 5-SECOND HOOK: Visual onboarding trail of 5 small cubes & gold stars right ahead of spawn!
    const hookZ0 = this.layout.trainTrack.centerZ - 1.5;
    for (let i = 0; i < 5; i++) {
      const tz = hookZ0 - i * 0.92;
      const tType: ToyType = i === 2 || i === 4 ? 'gold_star' : 'alphabet_cube';
      this.addToy(tType, 1, 0, sampleGround(0, tz, this.layout).height, tz, i === 2 || i === 4, false);
    }

    // Populate Toys across all 5 zones
    const t1Zones: ZoneId[] = ['hub', 'hub', 'nook', 'nook', 'craft', 'bay'];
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
        const bZone: ZoneId = i % 3 === 0 ? 'craft' : i % 3 === 1 ? 'hub' : 'nook';
        const sp = pickZoneSpawn(bZone, this.layout, this.rng, 2.4);
        const bMesh = new THREE.Group();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.04, 1.18, 16), this.mats.get(COLORS.CORAL, 'plastic'));
        cyl.position.y = 0.59;
        cyl.castShadow = !this.isSoftwareGl;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.16, 9, 20), this.mats.get(COLORS.YELLOW, 'rubber'));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.65;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.16, 16), this.mats.get(COLORS.CREAM, 'plastic'));
        cap.position.y = 1.22;
        bMesh.add(cyl, ring, cap);
        bMesh.position.set(sp.x, sp.y, sp.z);
        this.bumpersGroup.add(bMesh);

        const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
        sh.position.set(sp.x, sp.y + 0.068, sp.z);
        sh.scale.setScalar(1.22);
        this.shadowsGroup.add(sh);

        const ang = this.rng() * Math.PI * 2;
        this.bumpers.push({
          mesh: bMesh,
          shadowMesh: sh,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: this.preset.bumperActive ? new THREE.Vector3(Math.cos(ang) * 2.5, 0, Math.sin(ang) * 2.5) : new THREE.Vector3(),
          radius: 1.06,
          pulse: 0,
          collected: false,
        });
      }

      // Wind-Up Robots & RC Cars patrolling zones
      const addPatrol = (kind: PatrolEntity['kind'], zone: ZoneId, spd: number) => {
        const sp = pickZoneSpawn(zone, this.layout, this.rng, 2.5);
        const built = buildToyMesh(kind, Math.floor(this.rng() * PALETTE.length), this.mats, this.toyGeos);
        built.group.position.set(sp.x, sp.y, sp.z);
        this.patrolsGroup.add(built.group);

        const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
        sh.position.set(sp.x, sp.y + 0.068, sp.z);
        sh.scale.setScalar(kind === 'roomba' ? 1.1 : 0.85);
        this.shadowsGroup.add(sh);

        const ang = this.rng() * Math.PI * 2;
        this.patrols.push({
          kind,
          mesh: built.group,
          shadowMesh: sh,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: new THREE.Vector3(Math.cos(ang) * spd, 0, Math.sin(ang) * spd),
          radius: kind === 'roomba' ? 0.92 : 0.68,
          reqRadius: kind === 'roomba' ? TIER3_RADIUS : TIER2_RADIUS,
          hitRadius: kind === 'roomba' ? 0.95 : 0.72,
          growth: kind === 'roomba' ? 0.14 : 0.085,
          collected: false,
          stealCooldown: 1.5,
        });
      };

      for (let i = 0; i < this.preset.robotCount; i++) {
        addPatrol('wind_up_robot', i % 2 === 0 ? 'craft' : 'nook', 2.6);
      }
      for (let i = 0; i < this.preset.rcCount; i++) {
        addPatrol('rc_car', i % 2 === 0 ? 'hub' : 'bay', 3.9);
      }
      if (this.preset.hasRoomba) {
        addPatrol('roomba', 'hub', 3.1);
      }
    }

    const modeMeta = GAME_MODES.find((m) => m.id === mode);
    this.syncBodyState();
    this.callbacks.onZoneChange('hub');
    this.callbacks.onToast(`${modeMeta?.name ?? 'CLASSIC'} · ROLL THE STAR TRAIL!`, 2400);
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
    this.ghostBallMesh.visible = false;
    this.rebuildArenaForPreset(this.preset);
    this.spawnDemoToysForTitle();
    this.syncBodyState();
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
    this.hintTimer = 6.5;
    this.hintBeacon.visible = true;
    this.pushHudSnapshot(true);
    this.callbacks.onToast('FOLLOW THE GOLDEN BEACON!', 1600);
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
    const power = 13.5 + this.dashCharge * 12.5;
    this.vel.x = -Math.sin(this.headingYaw) * power;
    this.vel.z = -Math.cos(this.headingYaw) * power;
    this.dashBurstTimer = 0.38 + this.dashCharge * 0.28;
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

  private rebuildArenaForPreset(preset: DifficultyPreset): void {
    this.layout = createWorldLayout(preset.arenaSize);
    if (this.builtArena) {
      this.builtArena.dispose();
      this.builtArena = null;
    }
    this.builtArena = buildPlayroomArena(
      this.arenaGroup,
      this.layout,
      this.mats,
      this.textures,
      this.isSoftwareGl
    );
    const sd = Math.max(26, this.layout.halfX + 10);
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
    while (this.stuckToysPivot.children.length) this.stuckToysPivot.remove(this.stuckToysPivot.children[0]);
    this.toys = [];
    this.stuckRecords = [];
    this.bumpers = [];
    this.patrols = [];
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
  ): void {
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
    built.group.position.set(x, y, z);
    built.group.rotation.y = this.rng() * Math.PI * 2;
    this.toysGroup.add(built.group);

    const sh = new THREE.Mesh(this.playerContactGeo, this.toyShadowMat);
    const shScale = tier === 1 ? 0.48 : tier === 2 ? 0.78 : 1.1;
    sh.position.set(x, y + 0.068, z);
    sh.scale.setScalar(shScale);
    this.shadowsGroup.add(sh);

    const reqRadius = tier === 1 ? 0.0 : tier === 2 ? TIER2_RADIUS : TIER3_RADIUS;
    const growth =
      (tier === 1 ? 0.025 : tier === 2 ? 0.034 : 0.044) * this.preset.growthMult;
    const hitRadius = tier === 1 ? 0.38 : tier === 2 ? 0.58 : 0.85;

    this.toys.push({
      type,
      tier,
      mesh: built.group,
      shadowMesh: sh,
      auraRing: built.auraRing,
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
    });
    if (!isBonus) this.totalGoal++;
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
      const stars = computeStars(pct, this.preset.targetPct, this.hintsUsed);
      const rank = computeRank({
        pct,
        targetPct: this.preset.targetPct,
        elapsed: this.elapsed,
        maxCombo: this.maxCombo,
        hintsUsed: this.hintsUsed,
        mode: this.mode,
      });

      const coinReward = 15 + stars * 12 + (rank === 'S+' ? 25 : rank === 'S' ? 15 : 0);
      this.save.coins += coinReward;
      this.coinsEarnedThisRun += coinReward;

      if (this.mode === 'classic') {
        const prev = this.save.records[this.preset.id];
        if (!prev || stars > prev.stars || (stars === prev.stars && this.elapsed < prev.bestTime)) {
          this.save.records[this.preset.id] = { stars, bestTime: this.elapsed, bestRank: rank };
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
      this.persistSave();
    } else if (this.mode === 'endless' && this.radius * 2 > this.save.endlessBestSize) {
      this.save.endlessBestSize = this.radius * 2;
      this.persistSave();
    }

    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  private makeHudSnapshot(): HudSnapshot {
    const pct = this.totalGoal > 0 ? this.collectedGoal / this.totalGoal : 0;
    const rank = computeRank({
      pct,
      targetPct: this.preset.targetPct,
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
      targetPct: this.preset.targetPct,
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
      victoryStars: this.failedTimeout ? 0 : computeStars(pct, this.preset.targetPct, this.hintsUsed),
      victoryPct: Math.round(pct * 100),
      victoryRank: rank,
      coinsEarned: this.coinsEarnedThisRun,
      failedTimeout: this.failedTimeout,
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

    // Patrol toys
    for (const p of this.patrols) {
      if (p.collected) continue;
      ctx.fillStyle = p.kind === 'roomba' ? '#3B4252' : '#E63946';
      ctx.fillRect(toX(p.pos.x) - 2.5, toY(p.pos.z) - 2.5, 5, 5);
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
    const px = toX(this.pos.x);
    const py = toY(this.pos.z);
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
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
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
      this.startGame(this.selectedDiffIdx, this.mode);
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
      return;
    }

    if (this.phase === 'playing') {
      if (e.code === 'Space') {
        this.jumpBuffer = 0.14;
        this.jumpHeld = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.dashHeld = true;
      }
      if (e.code === 'KeyC') this.cycleCamera();
      if (e.code === 'KeyH') this.triggerHint();
      if (e.code === 'KeyM') this.toggleMute();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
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
    this.jumpHeld = false;
    this.dashHeld = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.target !== this.renderer.domElement) return;
    this.dragging = true;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPtrX;
    const dy = e.clientY - this.lastPtrY;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    this.camYaw -= dx * 0.007;
    this.camPitchOffset = THREE.MathUtils.clamp(this.camPitchOffset + dy * 0.004, -0.32, 0.44);
    this.freeLookCooldown = 0.55;
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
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
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }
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

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateAmbientWorld(dt: number): void {
    if (!this.builtArena) return;
    if (this.phase !== 'paused') {
      this.trainPhase += dt * 0.42;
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
    for (const toy of this.toys) {
      if (toy.collected) continue;
      if (toy.type === 'gold_star' || toy.type === 'magnet_pickup' || toy.isGolden) {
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

    const arrowFwd = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
    if (arrowFwd !== 0 && !this.dashHeld) {
      moveX += -Math.sin(this.headingYaw) * arrowFwd;
      moveZ += -Math.cos(this.headingYaw) * arrowFwd;
      inputActive = true;
      if (this.freeLookCooldown <= 0) {
        this.camYaw = blendYawToward(this.camYaw, this.headingYaw, Math.min(1, dt * 4.5));
      }
    }

    let wx = this.joyVec.x;
    let wz = this.joyVec.y;
    if (this.keys.has('KeyA')) wx -= 1;
    if (this.keys.has('KeyD')) wx += 1;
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
      // Smoothly update heading toward WASD travel direction
      const desiredYaw = Math.atan2(-dmx, -dmz);
      this.headingYaw = blendYawToward(this.headingYaw, desiredYaw, Math.min(1, dt * 6));
      if (this.freeLookCooldown <= 0 && wz < -0.25) {
        this.camYaw = blendYawToward(this.camYaw, this.headingYaw, Math.min(1, dt * 2.2));
      }
    }

    const feverMult = this.feverTimer > 0 ? 1.25 : 1.0;
    const maxSpeed = (9.6 + (this.radius - START_RADIUS) * 2.2) * feverMult;
    const accel = (this.grounded ? 27.5 : 16.5) * feverMult;
    const damping = this.grounded ? 5.0 : 1.05;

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

    // Coyote time & Jump
    if (this.grounded) this.coyote = 0.12;
    else this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vel.y = 11.4;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.squashVel = -6.8;
      this.sfx.playBoing(1.0);
      this._tmpV.set(this.pos.x, this.pos.y + 0.08, this.pos.z);
      this.emitParticles(this._tmpV, 6, 'dust');
    }

    // Integrate horizontal motion
    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Loft front collision when below deck edge
    const lr = this.layout.loft.rect;
    const onAnyRamp = sampleGround(this.pos.x, this.pos.z, this.layout).onRamp;
    const prevSample = sampleGround(prevX, prevZ, this.layout);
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
    this.fortWarnCooldown = Math.max(0, this.fortWarnCooldown - dt);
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
            this.builtArena.trainCars.length;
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
            this.vel.x = nx * 8.6;
            this.vel.z = nz * 8.6;
            this.squashVel = 7.4;
            this.bumpCooldown = 0.35;
            this.sfx.playBoing(0.85);
            this.spawnPopup('TOOT!', '#FF6B6B', tc.group.position.x, 1.1, tc.group.position.z);
          }
        }
      }
    }

    // Bouncy bumpers (rollable at Tier 4 MEGA!)
    for (const b of this.bumpers) {
      if (b.collected) continue;
      if (this.preset.bumperActive) {
        b.pos.addScaledVector(b.vel, dt);
        if (Math.abs(b.pos.x) > this.layout.halfX - 1.8) b.vel.x *= -1;
        if (Math.abs(b.pos.z) > this.layout.halfZ - 1.8) b.vel.z *= -1;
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
      if (dist < minD && Math.abs(this.pos.y - b.pos.y) < 1.3) {
        if (this.tier >= 4) {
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
        this.vel.x = nx * 12.6;
        this.vel.z = nz * 12.6;
        b.pulse = 1;
        this.squashVel = 8.8;
        this.trauma = Math.min(1, this.trauma + 0.35);
        if (this.bumpCooldown <= 0) {
          this.sfx.playBoing(0.95);
          this.bumpCooldown = 0.24;
        }
        this._tmpV.set(b.pos.x + nx * b.radius, b.pos.y + 0.7, b.pos.z + nz * b.radius);
        this.emitParticles(this._tmpV, 8, 'spark', COLORS.YELLOW);
      }
    }

    // Patrol Wind-Up Robot, RC Car & Roomba Sweeper
    this.updatePatrols(dt);

    // Toybox Overflow Frenzy & Endless Mess Spills
    this.updateOverflowAndEndless(dt);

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

    // Hint beacon
    if (this.hintTarget && !this.hintTarget.collected) {
      this.hintTimer -= dt;
      this.hintBeacon.position.set(this.hintTarget.pos.x, this.hintTarget.baseY + 0.2, this.hintTarget.pos.z);
      this.beaconArrow.position.y = 1.9 + Math.sin(this.elapsedReal * 6) * 0.35;
      this.beaconRing.scale.setScalar(1 + Math.sin(this.elapsedReal * 5) * 0.14);
      if (this.hintTimer <= 0) {
        this.hintTarget = null;
        this.hintBeacon.visible = false;
      }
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
      p.pos.addScaledVector(p.vel, dt);
      if (Math.abs(p.pos.x) > this.layout.halfX - 2.0) p.vel.x *= -1;
      if (Math.abs(p.pos.z) > this.layout.halfZ - 2.0) p.vel.z *= -1;
      if (p.pos.z < this.layout.loft.rect.maxZ + 1.6) p.vel.z = Math.abs(p.vel.z);
      p.pos.y = sampleGround(p.pos.x, p.pos.z, this.layout).height;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = Math.atan2(p.vel.x, p.vel.z);
      p.shadowMesh.position.set(p.pos.x, p.pos.y + 0.068, p.pos.z);
      const key = p.mesh.getObjectByName('wind_key');
      if (key) key.rotation.z += dt * 7;

      // Roomba Sweeper gently vacuums loose small toys on Hard & Impossible!
      if (p.kind === 'roomba') {
        p.stealCooldown -= dt;
        if (p.stealCooldown <= 0) {
          for (const toy of this.toys) {
            if (toy.collected || toy.tier > 1 || toy.type === 'magnet_pickup' || toy.isBonus) continue;
            if (Math.hypot(toy.pos.x - p.pos.x, toy.pos.z - p.pos.z) < 1.25) {
              // Relocate absorbed toy to a fresh zone so the player can always reach target %!
              const sp = pickZoneSpawn('loft', this.layout);
              toy.pos.set(sp.x, sp.y, sp.z);
              toy.baseY = sp.y;
              toy.mesh.position.set(sp.x, sp.y, sp.z);
              toy.shadowMesh.position.set(sp.x, sp.y + 0.068, sp.z);
              p.stealCooldown = 2.6;
              this.emitParticles(p.pos, 4, 'dust', 0xa5f3fc);
              break;
            }
          }
        }
      }

      // Collision with player ball
      const dist = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
      if (dist < this.radius + p.hitRadius && Math.abs(this.pos.y - p.pos.y) < 1.3) {
        if (this.canPickupRadius(p.reqRadius)) {
          p.collected = true;
          p.shadowMesh.visible = false;
          this.recordDiscovery(p.kind);
          if (p.kind === 'wind_up_robot' || p.kind === 'rc_car') this.advanceMission('catch_rc', 1, true);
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
          // Larger patrol knocks loose 1-2 stuck toys!
          const nx = (this.pos.x - p.pos.x) / (dist || 1);
          const nz = (this.pos.z - p.pos.z) / (dist || 1);
          this.vel.x = nx * 9.5;
          this.vel.z = nz * 9.5;
          this.bumpCooldown = 0.65;
          this.squashVel = 8.0;
          this.trauma = 0.38;
          this.sfx.playBumpLoseToy();
          this.knockLooseStuckToys(Math.min(2, this.stuckRecords.length));
        }
      }
    }
  }

  private knockLooseStuckToys(count: number): void {
    for (let i = 0; i < count; i++) {
      const rec = this.stuckRecords.pop();
      if (!rec) break;
      this.stuckToysPivot.remove(rec.mesh);
      const ang = Math.random() * Math.PI * 2;
      const nx = THREE.MathUtils.clamp(this.pos.x + Math.cos(ang) * 2.4, -this.layout.halfX + 2, this.layout.halfX - 2);
      const nz = THREE.MathUtils.clamp(this.pos.z + Math.sin(ang) * 2.4, -this.layout.halfZ + 2, this.layout.halfZ - 2);
      const ny = sampleGround(nx, nz, this.layout).height;
      rec.toy.collected = false;
      rec.toy.pos.set(nx, ny, nz);
      rec.toy.baseY = ny;
      rec.mesh.position.set(nx, ny, nz);
      rec.mesh.scale.setScalar(1);
      this.toysGroup.add(rec.mesh);
      rec.toy.shadowMesh.visible = true;
      rec.toy.shadowMesh.position.set(nx, ny + 0.068, nz);
      if (!rec.toy.isBonus) this.collectedGoal = Math.max(0, this.collectedGoal - 1);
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
    const magnetRange = this.magnetTimer > 0 ? 7.8 + this.radius * 1.4 : 0;
    for (const toy of this.toys) {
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
    this.targetRadius = Math.min(this.maxAllowedRadius(), this.targetRadius + toy.growth);

    // Record sticker discovery + rare golden variant
    this.recordDiscovery(toy.type, toy.isGolden);

    toy.shadowMesh.visible = false;
    if (toy.auraRing) toy.auraRing.visible = false;

    this.toysGroup.remove(toy.mesh);
    this._tmpV.subVectors(toy.pos, this.pos).normalize();
    this._tmpV.y = Math.max(-0.5, this._tmpV.y + 0.16);
    this._tmpV.normalize();
    this._invQ.copy(this.ballRollPivot.quaternion).invert();
    this._tmpV.applyQuaternion(this._invQ);
    toy.mesh.position.copy(this._tmpV.multiplyScalar(0.92));
    toy.mesh.scale.setScalar(Math.min(0.62, 0.46 / this.radius));
    this.stuckToysPivot.add(toy.mesh);
    if (this.stuckRecords.length < 40) {
      this.stuckRecords.push({ mesh: toy.mesh, toy });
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
    }

    this.pushHudSnapshot(true);

    // Win checks per mode
    if (this.mode === 'classic' || this.mode === 'timetrial' || this.mode === 'daily') {
      if (this.totalGoal > 0 && this.collectedGoal / this.totalGoal >= this.preset.targetPct) {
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
    this.hitstopTimer = 0.045;
    this.trauma = newTier === 4 ? 0.68 : 0.45;
    this.tierAuraTimer = 0.9;
    this._tmpV2.set(this.pos.x, this.pos.y + this.radius + 0.6, this.pos.z);
    this.emitParticles(this._tmpV2, newTier === 4 ? 65 : 38, 'confetti');

    if (this.timeRemaining !== null && this.mode === 'timetrial') {
      this.timeRemaining += 10;
      this.spawnPopup('+10s!', '#6BCB77', this.pos.x, this.pos.y + this.radius + 1.5, this.pos.z, 1.45);
    }

    if (newTier === 4) {
      this.sfx.playMegaThump();
      this.advanceMission('reach_mega', 1, true);
      this.callbacks.onToast('TIER 4 · MEGA! ROLL UP THE WHOLE PLAYROOM!', 3200);
      this.spawnPopup('MEGA TIER!!', '#FFD129', this.pos.x, this.pos.y + this.radius + 1.2, this.pos.z, 1.6);
    } else if (newTier === 3) {
      this.sfx.playTierUp();
      this.callbacks.onToast('JUMBO TIER · ROLL UP THE TOY TRAIN & SWEEPER!', 2700);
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
      this._tmpV2.lerpVectors(this.swoopStartTarget, new THREE.Vector3(targetX, targetY, targetZ), ease);
      this.camera.lookAt(this._tmpV2);
      return;
    }

    const k = 1 - Math.exp(-8.5 * dt);
    this._tmpV.set(clamped.x, clamped.y, clamped.z);
    this.camera.position.lerp(this._tmpV, k);

    const shake = this.trauma * this.trauma;
    if (shake > 0.001) {
      this.camera.position.x += (Math.random() * 2 - 1) * shake * 0.48;
      this.camera.position.y += (Math.random() * 2 - 1) * shake * 0.36;
    }

    this.camera.lookAt(targetX, targetY, targetZ);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver?.disconnect();

    this.builtArena?.dispose();
    this.toyGeos.dispose();
    this.playerContactGeo.dispose();
    this.toyShadowMat.dispose();
    this.tierAuraMat.dispose();
    this.chargeRingMat.dispose();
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
