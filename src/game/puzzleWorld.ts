import * as THREE from 'three';
import { COLORS, PUZZLE_KEY_COLORS, type PuzzleKeyColor } from './config';
import {
  canActivatePlate,
  canPassSizeGate,
  canShatterBarrier,
  getNextUnsolvedTarget,
  isVaultUnlocked,
  type PuzzleBarrierDef,
  type PuzzleBridgeDef,
  type PuzzleCannonDef,
  type PuzzleClockGearDef,
  type PuzzleConveyorDef,
  type PuzzleKeyDef,
  type PuzzleMapLayout,
  type PuzzlePedestalDef,
  type PuzzlePlateDef,
  type PuzzlePushBlockDef,
  type PuzzleRelicDef,
  type PuzzleSeeSawDef,
  type PuzzleShrinkPadDef,
  type PuzzleSizeGateDef,
  type PuzzleSwitchToggleDef,
} from './puzzleLayout';

export interface PuzzleStepContext {
  dt: number;
  elapsedReal: number;
  playerPos: THREE.Vector3;
  playerVel: THREE.Vector3;
  playerRadius: number;
  playerTier: number;
  playerGrounded: boolean;
  isDashBurst: boolean;
  hasIronForm: boolean;
  actionHeld: boolean; // F key or contextual SHRINK button
  roombas: Array<{ pos: THREE.Vector3; collected: boolean }>;
  dominoesFallenCount: number;
  halfX: number;
  halfZ: number;
  loftHeight: number;
  loftFrontZ: number;
}

export interface PuzzleStepCallbacks {
  onToast: (msg: string, durationMs?: number) => void;
  onPopup: (text: string, color: string, x: number, y: number, z: number, scale?: number) => void;
  onSwitchSfx: (active: boolean) => void;
  onGateUnlockSfx: () => void;
  onShrinkPopSfx: () => void;
  onKeyPickupSfx: () => void;
  onRelicSfx: () => void;
  onCannonFireSfx: () => void;
  onBarrierShatterSfx: () => void;
  onTimerTickSfx: (urgent: boolean) => void;
  onCameraCue: (x: number, y: number, z: number, duration?: number) => void;
  onShrinkRequest: () => boolean; // Pops stuck toys into neat pile & returns true if shrank
  onVaultCleared: () => void;
  onParticles: (x: number, y: number, z: number, count: number, colorHex: number) => void;
  onHitstop: (sec: number) => void;
}

interface PlateState {
  def: PuzzlePlateDef;
  active: boolean;
  capMesh: THREE.Mesh;
  rimMat: THREE.MeshStandardMaterial;
}

interface KeyState {
  def: PuzzleKeyDef;
  collected: boolean;
  mesh: THREE.Group;
  spawnPos: THREE.Vector3;
}

interface PedestalState {
  def: PuzzlePedestalDef;
  filled: boolean;
  socketMat: THREE.MeshStandardMaterial;
  orbMesh: THREE.Mesh;
}

interface BlockState {
  def: PuzzlePushBlockDef;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Group;
  spawnPos: THREE.Vector3;
}

interface SeeSawState {
  def: PuzzleSeeSawDef;
  pivot: THREE.Group;
  angle: number;
  angVel: number;
}

interface ConveyorState {
  def: PuzzleConveyorDef;
  reversed: boolean;
  tex: THREE.CanvasTexture;
  beltMat: THREE.MeshStandardMaterial;
}

interface SwitchState {
  def: PuzzleSwitchToggleDef;
  active: boolean;
  timerRemaining: number;
  lastWholeSec: number;
  btnMesh: THREE.Mesh;
  btnMat: THREE.MeshStandardMaterial;
  cooldown: number;
}

interface BarrierState {
  def: PuzzleBarrierDef;
  shattered: boolean;
  mesh: THREE.Group;
}

interface BridgeState {
  def: PuzzleBridgeDef;
  open: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
}

interface GearState {
  def: PuzzleClockGearDef;
  group: THREE.Group;
}

interface RelicState {
  def: PuzzleRelicDef;
  collected: boolean;
  mesh: THREE.Group;
}

interface CableVisual {
  fromId: string;
  toId: string;
  beads: THREE.Mesh[];
  mat: THREE.MeshStandardMaterial;
}

interface ActiveCannonFlight {
  cannon: PuzzleCannonDef;
  t: number;
  startPos: THREE.Vector3;
}

function makeBadgeTexture(label: string, bgHex: string, fgHex = '#FDF5E3'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 112, 24);
  ctx.fill();
  ctx.strokeStyle = '#333847';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = fgHex;
  ctx.font = '900 44px "Lilita One", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConveyorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3B4252';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#FFD93D';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(24, y + 48);
    ctx.lineTo(64, y + 14);
    ctx.lineTo(104, y + 48);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function makeCrackedTexture(isGlass: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isGlass ? 'rgba(155, 231, 255, 0.55)' : '#C89A64';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = isGlass ? 'rgba(255,255,255,0.9)' : '#6E4C28';
  ctx.lineWidth = isGlass ? 4 : 6;
  ctx.strokeRect(6, 6, 244, 244);
  // Crisp crack branches from center
  ctx.beginPath();
  ctx.moveTo(128, 128); ctx.lineTo(42, 34);
  ctx.moveTo(128, 128); ctx.lineTo(222, 68);
  ctx.moveTo(128, 128); ctx.lineTo(196, 232);
  ctx.moveTo(128, 128); ctx.lineTo(28, 198);
  ctx.moveTo(78, 72); ctx.lineTo(124, 18);
  ctx.moveTo(168, 186); ctx.lineTo(234, 170);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PuzzleWorldManager {
  public readonly root = new THREE.Group();
  public layout: PuzzleMapLayout | null = null;

  private activeLocks = new Set<string>();
  private collectedKeys = new Set<string>();
  private heldKeys = new Set<PuzzleKeyColor>();
  private collectedRelics = new Set<string>();
  private vaultOpen = false;
  private vaultCleared = false;
  private checkpointIdx = 0;

  private plates: PlateState[] = [];
  private keys: KeyState[] = [];
  private pedestals: PedestalState[] = [];
  private blocks: BlockState[] = [];
  private seeSaws: SeeSawState[] = [];
  private conveyors: ConveyorState[] = [];
  private switches: SwitchState[] = [];
  private barriers: BarrierState[] = [];
  private bridges: BridgeState[] = [];
  private gears: GearState[] = [];
  private relics: RelicState[] = [];
  private cables: CableVisual[] = [];
  private shrinkPads: PuzzleShrinkPadDef[] = [];
  private shrinkRingMeshes: THREE.Mesh[] = [];
  private sizeGates: PuzzleSizeGateDef[] = [];
  private cannons: PuzzleCannonDef[] = [];
  private cannonBarrels: THREE.Group[] = [];

  private vaultDoorL: THREE.Mesh | null = null;
  private vaultDoorR: THREE.Mesh | null = null;
  private vaultBeacon: THREE.Mesh | null = null;
  private vaultLockPips: THREE.MeshStandardMaterial[] = [];

  private hintStage = 0; // 0 = off, 1 = radar pulse, 2 = floor trail, 3 = toast clue
  private hintTrailMeshes: THREE.Mesh[] = [];
  private hintTargetPos: THREE.Vector3 | null = null;
  private activeCannonFlight: ActiveCannonFlight | null = null;
  private shrinkAccum = 0;
  private onShrinkPad = false;
  private activeGateTimer: number | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(private readonly scene: THREE.Scene) {
    this.root.visible = false;
    this.scene.add(this.root);
  }

  public isActive(): boolean {
    return this.layout !== null;
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.root);
  }

  public clear(): void {
    while (this.root.children.length) {
      this.root.remove(this.root.children[0]);
    }
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    this.plates = [];
    this.keys = [];
    this.pedestals = [];
    this.blocks = [];
    this.seeSaws = [];
    this.conveyors = [];
    this.switches = [];
    this.barriers = [];
    this.bridges = [];
    this.gears = [];
    this.relics = [];
    this.cables = [];
    this.shrinkPads = [];
    this.shrinkRingMeshes = [];
    this.sizeGates = [];
    this.cannons = [];
    this.cannonBarrels = [];
    this.hintTrailMeshes = [];
    this.vaultLockPips = [];
    this.vaultDoorL = null;
    this.vaultDoorR = null;
    this.vaultBeacon = null;
    this.activeCannonFlight = null;
    this.hintTargetPos = null;
    this.hintStage = 0;
    this.activeGateTimer = null;
    this.onShrinkPad = false;
    this.activeLocks.clear();
    this.collectedKeys.clear();
    this.heldKeys.clear();
    this.collectedRelics.clear();
    this.vaultOpen = false;
    this.vaultCleared = false;
    this.checkpointIdx = 0;
    this.layout = null;
    this.root.visible = false;
  }

  private track<T extends { dispose: () => void }>(res: T): T {
    this.disposables.push(res);
    return res;
  }

  public build(layout: PuzzleMapLayout): void {
    this.clear();
    this.layout = layout;
    this.root.visible = true;
    this.shrinkPads = layout.shrinkPads;
    this.sizeGates = layout.sizeGates;
    this.cannons = layout.cannons;

    const woodMat = this.track(new THREE.MeshStandardMaterial({ color: COLORS.WOOD, roughness: 0.72, metalness: 0.05 }));
    const darkWoodMat = this.track(new THREE.MeshStandardMaterial({ color: COLORS.WOOD_DARK, roughness: 0.8, metalness: 0.05 }));
    const brassMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.28, metalness: 0.75 }));
    const steelMat = this.track(new THREE.MeshStandardMaterial({ color: COLORS.IRON_STEEL, roughness: 0.35, metalness: 0.7 }));

    // 1. Size Gates & Tiny Tunnels
    for (const g of layout.sizeGates) {
      const grp = new THREE.Group();
      grp.position.set(g.x, g.y, g.z);
      const pillarGeo = this.track(new THREE.BoxGeometry(0.55, 2.2, g.depth));
      const pL = new THREE.Mesh(pillarGeo, woodMat);
      pL.position.set(-g.width * 0.5, 1.1, 0);
      pL.castShadow = true;
      const pR = new THREE.Mesh(pillarGeo, woodMat);
      pR.position.set(g.width * 0.5, 1.1, 0);
      pR.castShadow = true;
      const lintel = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(g.width + 1.1, 0.95, g.depth + 0.15)),
        darkWoodMat
      );
      lintel.position.set(0, 1.75, 0); // Low overhang so ONLY T1 Small fits underneath!
      lintel.castShadow = true;

      const signTex = this.track(makeBadgeTexture(g.label, '#4DA8E0'));
      const sign = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(2.2, 0.9)),
        this.track(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }))
      );
      sign.position.set(0, 2.55, g.depth * 0.5 + 0.12);
      grp.add(pL, pR, lintel, sign);
      this.root.add(grp);
    }

    // 2. Shrink Pads (Anti-Softlock Toybox Unloaders)
    for (const sp of layout.shrinkPads) {
      const grp = new THREE.Group();
      grp.position.set(sp.x, sp.y + 0.04, sp.z);
      const base = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(sp.radius, sp.radius * 1.08, 0.14, 28)),
        this.track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }))
      );
      const glow = new THREE.Mesh(
        this.track(new THREE.RingGeometry(sp.radius * 0.52, sp.radius * 0.88, 28)),
        this.track(new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }))
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.09;
      const signTex = this.track(makeBadgeTexture('SHRINK [F]', '#2DD4BF', '#1E293B'));
      const sign = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(2.0, 0.85)),
        this.track(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }))
      );
      sign.position.set(0, 1.3, 0);
      grp.add(base, glow, sign);
      this.shrinkRingMeshes.push(glow);
      this.root.add(grp);
    }

    // 3. Weight Pressure Plates (T1–T4 icons)
    for (const p of layout.plates) {
      const grp = new THREE.Group();
      grp.position.set(p.x, p.y + 0.04, p.z);
      const rimMat = this.track(
        new THREE.MeshStandardMaterial({
          color: 0xff5a5f,
          emissive: 0xff5a5f,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        })
      );
      const base = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(p.radius * 1.08, p.radius * 1.16, 0.12, 24)),
        steelMat
      );
      const rim = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(p.radius * 0.98, 0.12, 8, 28)),
        rimMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.09;
      const tex = this.track(makeBadgeTexture(`T${p.requiredTier}`, '#FDF5E3', '#333847'));
      const cap = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(p.radius * 0.88, p.radius * 0.88, 0.16, 24)),
        this.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }))
      );
      cap.position.y = 0.11;
      grp.add(base, rim, cap);
      this.root.add(grp);
      this.plates.push({ def: p, active: false, capMesh: cap, rimMat });
    }

    // 4. Color-Coded Key Toys & Socket Pedestals
    for (const k of layout.keys) {
      const col = PUZZLE_KEY_COLORS[k.color];
      const grp = new THREE.Group();
      grp.position.set(k.x, k.y + 0.95, k.z);
      const mat = this.track(
        new THREE.MeshStandardMaterial({
          color: col.hex,
          emissive: col.hex,
          emissiveIntensity: 0.45,
          roughness: 0.2,
          metalness: 0.65,
        })
      );
      const head = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.42, 0.13, 10, 20)), mat);
      const shaft = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.1, 0.1, 0.95, 10)), mat);
      shaft.position.set(0.6, 0, 0);
      shaft.rotation.z = Math.PI / 2;
      const tooth1 = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.14, 0.28, 0.14)), mat);
      tooth1.position.set(0.9, -0.18, 0);
      const tooth2 = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.14, 0.2, 0.14)), mat);
      tooth2.position.set(0.7, -0.15, 0);
      grp.add(head, shaft, tooth1, tooth2);
      this.root.add(grp);
      this.keys.push({ def: k, collected: false, mesh: grp, spawnPos: new THREE.Vector3(k.x, k.y, k.z) });
    }

    for (const ped of layout.pedestals) {
      const col = PUZZLE_KEY_COLORS[ped.color];
      const grp = new THREE.Group();
      grp.position.set(ped.x, ped.y, ped.z);
      const colBase = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.78, 0.95, 1.0, 12)),
        this.track(new THREE.MeshStandardMaterial({ color: 0xfdf5e3, roughness: 0.6 }))
      );
      colBase.position.y = 0.5;
      colBase.castShadow = true;
      const socketMat = this.track(
        new THREE.MeshStandardMaterial({
          color: col.hex,
          emissive: col.hex,
          emissiveIntensity: 0.25,
          roughness: 0.25,
          metalness: 0.6,
        })
      );
      const ring = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.66, 0.1, 8, 24)), socketMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.02;
      const orb = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.45, 0)), socketMat);
      orb.position.y = 1.55;
      orb.visible = false;
      grp.add(colBase, ring, orb);
      this.root.add(grp);
      this.pedestals.push({ def: ped, filled: false, socketMat, orbMesh: orb });
    }

    // 5. Pushable Physics Blocks / Giant Marbles
    for (const b of layout.pushBlocks) {
      const grp = new THREE.Group();
      grp.position.set(b.x, b.y + b.size * 0.5, b.z);
      if (b.kind === 'giant_marble') {
        const sph = new THREE.Mesh(
          this.track(new THREE.SphereGeometry(b.size * 0.52, 20, 16)),
          this.track(new THREE.MeshStandardMaterial({ color: 0x3dc7bf, roughness: 0.15, metalness: 0.35 }))
        );
        sph.castShadow = true;
        grp.add(sph);
      } else {
        const cube = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(b.size, b.size, b.size)),
          woodMat
        );
        cube.castShadow = true;
        const strap = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(b.size + 0.06, 0.22, b.size + 0.06)),
          steelMat
        );
        grp.add(cube, strap);
      }
      this.root.add(grp);
      this.blocks.push({
        def: b,
        pos: new THREE.Vector3(b.x, b.y, b.z),
        vel: new THREE.Vector3(),
        mesh: grp,
        spawnPos: new THREE.Vector3(b.x, b.y, b.z),
      });
    }

    // 6. Tilting Ruler See-Saws
    for (const ss of layout.seeSaws) {
      const base = new THREE.Mesh(
        this.track(new THREE.ConeGeometry(0.85, ss.y * 2, 4)),
        darkWoodMat
      );
      base.position.set(ss.x, ss.y, ss.z);
      base.rotation.y = Math.PI / 4;
      this.root.add(base);

      const pivot = new THREE.Group();
      pivot.position.set(ss.x, ss.y * 2, ss.z);
      const plankGeo =
        ss.axis === 'x'
          ? this.track(new THREE.BoxGeometry(ss.length, 0.28, ss.width))
          : this.track(new THREE.BoxGeometry(ss.width, 0.28, ss.length));
      const plank = new THREE.Mesh(
        plankGeo,
        this.track(new THREE.MeshStandardMaterial({ color: 0xf4c561, roughness: 0.55 }))
      );
      plank.castShadow = true;
      pivot.add(plank);
      this.root.add(pivot);
      this.seeSaws.push({ def: ss, pivot, angle: 0, angVel: 0 });
    }

    // 7. Reversible Conveyor Belts
    for (const c of layout.conveyors) {
      const tex = this.track(makeConveyorTexture());
      const beltMat = this.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
      const belt = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(c.width, 0.14, c.depth)),
        beltMat
      );
      belt.position.set(c.x, c.y + 0.07, c.z);
      this.root.add(belt);
      this.conveyors.push({ def: c, reversed: false, tex, beltMat });
    }

    // 8. Switches (Conveyor Flip, Night-Light, Domino Trigger, Timed Gate)
    for (const sw of layout.switches) {
      const grp = new THREE.Group();
      grp.position.set(sw.x, sw.y, sw.z);
      const base = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(sw.radius * 0.85, sw.radius, 0.35, 16)),
        steelMat
      );
      base.position.y = 0.18;
      const baseColor =
        sw.kind === 'nightlight'
          ? 0xffd129
          : sw.kind === 'conveyor'
            ? 0x4da8e0
            : sw.kind === 'timed_gate'
              ? 0xff9f43
              : 0xff5a5f;
      const btnMat = this.track(
        new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      );
      const btn = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(sw.radius * 0.62, sw.radius * 0.62, 0.55, 16)),
        btnMat
      );
      btn.position.y = 0.55;
      grp.add(base, btn);
      this.root.add(grp);
      this.switches.push({
        def: sw,
        active: false,
        timerRemaining: 0,
        lastWholeSec: 0,
        btnMesh: btn,
        btnMat,
        cooldown: 0,
      });
    }

    // 9. Aimed Toy Cannons
    for (const cn of layout.cannons) {
      const grp = new THREE.Group();
      grp.position.set(cn.x, cn.y, cn.z);
      const mount = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(1.15, 1.35, 0.8, 16)),
        darkWoodMat
      );
      mount.position.y = 0.4;
      const barrelPivot = new THREE.Group();
      barrelPivot.position.y = 1.05;
      const dirAngle = Math.atan2(cn.targetX - cn.x, cn.targetZ - cn.z);
      barrelPivot.rotation.y = dirAngle;
      const barrel = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.62, 0.86, 2.2, 16)),
        brassMat
      );
      barrel.rotation.x = Math.PI * 0.34;
      barrel.position.set(0, 0.45, 0.4);
      const rim = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.66, 0.12, 8, 18)),
        this.track(new THREE.MeshStandardMaterial({ color: 0xff5a5f, roughness: 0.3 }))
      );
      rim.position.set(0, 1.0, 1.3);
      barrelPivot.add(barrel, rim);
      grp.add(mount, barrelPivot);
      this.root.add(grp);
      this.cannonBarrels.push(barrelPivot);
    }

    // 10. Cracked Cardboard & Glass Barriers
    for (const bar of layout.barriers) {
      const grp = new THREE.Group();
      grp.position.set(bar.x, bar.y + bar.height * 0.5, bar.z);
      const isGlass = bar.kind === 'glass';
      const tex = this.track(makeCrackedTexture(isGlass));
      const panel = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(bar.width, bar.height, bar.depth)),
        this.track(
          new THREE.MeshStandardMaterial({
            map: tex,
            transparent: isGlass,
            opacity: isGlass ? 0.72 : 1,
            roughness: isGlass ? 0.12 : 0.85,
          })
        )
      );
      panel.castShadow = !isGlass;
      grp.add(panel);
      this.root.add(grp);
      this.barriers.push({ def: bar, shattered: false, mesh: grp });
    }

    // 11. Starlight Bridges / Timed Gates
    for (const br of layout.bridges) {
      const isStar = br.kind === 'starlight';
      const mat = this.track(
        new THREE.MeshStandardMaterial({
          color: isStar ? 0xffd129 : 0xff5a5f,
          emissive: isStar ? 0xffd129 : 0xff5a5f,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: isStar ? 0.22 : 0.92,
          roughness: 0.25,
        })
      );
      const mesh = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(br.width, br.height, br.depth)),
        mat
      );
      mesh.position.set(br.x, br.y + br.height * 0.5, br.z);
      this.root.add(mesh);
      this.bridges.push({ def: br, open: false, mesh, mat });
    }

    // 12. Interlocking Rotating Wooden Clock Gears (Map 5)
    for (const g of layout.clockGears) {
      const grp = new THREE.Group();
      grp.position.set(g.x, g.y, g.z);
      const hub = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(g.radius * 0.88, g.radius * 0.92, 0.26, 24)),
        woodMat
      );
      const inner = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(g.radius * 0.24, g.radius * 0.24, 0.34, 16)),
        brassMat
      );
      const toothGeo = this.track(new THREE.BoxGeometry(0.9, 0.28, 0.9));
      for (let i = 0; i < g.teeth; i++) {
        const a = (i / g.teeth) * Math.PI * 2;
        const tooth = new THREE.Mesh(toothGeo, darkWoodMat);
        tooth.position.set(Math.cos(a) * g.radius, 0, Math.sin(a) * g.radius);
        tooth.rotation.y = -a;
        grp.add(tooth);
      }
      grp.add(hub, inner);
      this.root.add(grp);
      this.gears.push({ def: g, group: grp });
    }

    // 13. Golden Puzzle Relics
    const relicMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffd129,
        emissive: 0xffb703,
        emissiveIntensity: 0.6,
        roughness: 0.14,
        metalness: 0.88,
      })
    );
    for (const r of layout.relics) {
      const grp = new THREE.Group();
      grp.position.set(r.x, r.y + 0.9, r.z);
      const core = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.58, 0)), relicMat);
      const halo = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.86, 0.08, 8, 22)), relicMat);
      halo.rotation.x = Math.PI / 2;
      grp.add(core, halo);
      this.root.add(grp);
      this.relics.push({ def: r, collected: false, mesh: grp });
    }

    // 14. Master Goal Vault (Double-Door Toybox Vault)
    const v = layout.vault;
    const vaultGrp = new THREE.Group();
    vaultGrp.position.set(v.x, v.y, v.z);
    const frameL = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.8, 4.4, 1.4)), darkWoodMat);
    frameL.position.set(-2.5, 2.2, 0);
    const frameR = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.8, 4.4, 1.4)), darkWoodMat);
    frameR.position.set(2.5, 2.2, 0);
    const archTop = new THREE.Mesh(this.track(new THREE.BoxGeometry(6.0, 0.9, 1.6)), brassMat);
    archTop.position.set(0, 4.6, 0);

    const doorMat = this.track(new THREE.MeshStandardMaterial({ color: 0x333847, roughness: 0.35, metalness: 0.55 }));
    const doorGeo = this.track(new THREE.BoxGeometry(2.1, 4.0, 0.45));
    const doorL = new THREE.Mesh(doorGeo, doorMat);
    doorL.position.set(-1.05, 2.0, 0);
    const doorR = new THREE.Mesh(doorGeo, doorMat);
    doorR.position.set(1.05, 2.0, 0);
    this.vaultDoorL = doorL;
    this.vaultDoorR = doorR;

    // Lock pip lights across top arch
    const lockCount = v.requiredLockIds.length;
    for (let i = 0; i < lockCount; i++) {
      const pipMat = this.track(
        new THREE.MeshStandardMaterial({
          color: 0xff5a5f,
          emissive: 0xff5a5f,
          emissiveIntensity: 0.65,
        })
      );
      const pip = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.26, 12, 10)), pipMat);
      const tx = lockCount > 1 ? ((i / (lockCount - 1)) - 0.5) * 3.4 : 0;
      pip.position.set(tx, 4.65, 0.88);
      vaultGrp.add(pip);
      this.vaultLockPips.push(pipMat);
    }

    const beacon = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(1.5, 2.2, 12, 18, 1, true)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    beacon.position.y = 6.0;
    beacon.visible = false;
    this.vaultBeacon = beacon;
    vaultGrp.add(frameL, frameR, archTop, doorL, doorR, beacon);
    this.root.add(vaultGrp);

    // 15. Glowing Dotted Floor Cables (coral-red locked -> mint-green active)
    const beadGeo = this.track(new THREE.SphereGeometry(0.11, 8, 6));
    for (const cab of layout.cables) {
      const mat = this.track(
        new THREE.MeshStandardMaterial({
          color: 0xff5a5f,
          emissive: 0xff5a5f,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        })
      );
      const beads: THREE.Mesh[] = [];
      for (let i = 0; i < cab.points.length - 1; i++) {
        const a = cab.points[i];
        const b = cab.points[i + 1];
        const dist = Math.hypot(b.x - a.x, b.z - a.z, b.y - a.y);
        const steps = Math.max(2, Math.min(20, Math.floor(dist / 1.45)));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const m = new THREE.Mesh(beadGeo, mat);
          m.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
          m.visible = layout.showPassiveCables;
          this.root.add(m);
          beads.push(m);
        }
      }
      this.cables.push({ fromId: cab.fromId, toId: cab.toId, beads, mat });
    }

    // 16. Pre-allocated Hint Trail Beads (Stage 2+ smart guide line)
    const trailGeo = this.track(new THREE.ConeGeometry(0.24, 0.5, 6));
    const trailMat = this.track(
      new THREE.MeshBasicMaterial({ color: 0xffd129, transparent: true, opacity: 0.9 })
    );
    for (let i = 0; i < 14; i++) {
      const cone = new THREE.Mesh(trailGeo, trailMat);
      cone.rotation.x = Math.PI / 2;
      cone.visible = false;
      this.root.add(cone);
      this.hintTrailMeshes.push(cone);
    }
  }

  public advanceHint(cb: PuzzleStepCallbacks): { stage: number; clue: string } | null {
    if (!this.layout) return null;
    this.hintStage = (this.hintStage % 3) + 1;
    const tgt = getNextUnsolvedTarget(this.layout, {
      activeLocks: this.activeLocks,
      collectedKeys: this.collectedKeys,
      heldKeys: this.heldKeys,
      collectedRelics: this.collectedRelics,
      vaultOpen: this.vaultOpen,
    });
    this.hintTargetPos = new THREE.Vector3(tgt.x, tgt.y + 0.8, tgt.z);

    if (this.hintStage >= 2) {
      // Reveal cables even on Impossible when Hint Stage 2+ is active
      for (const c of this.cables) {
        for (const b of c.beads) b.visible = true;
      }
    }
    if (this.hintStage === 1) {
      cb.onToast('HINT 1/3: CHECK THE RADAR PULSE!', 1800);
    } else if (this.hintStage === 2) {
      cb.onToast('HINT 2/3: FOLLOW THE GOLDEN FLOOR TRAIL!', 1800);
    } else {
      cb.onToast(`HINT 3/3: ${tgt.clue}`, 3000);
    }
    return { stage: this.hintStage, clue: tgt.clue };
  }

  public resetCurrentRoom(): { x: number; y: number; z: number } | null {
    if (!this.layout) return null;
    // Restore push-blocks & uncollected keys without wiping solved chambers!
    for (const blk of this.blocks) {
      blk.pos.copy(blk.spawnPos);
      blk.vel.set(0, 0, 0);
      blk.mesh.position.set(blk.pos.x, blk.pos.y + blk.def.size * 0.5, blk.pos.z);
    }
    for (const k of this.keys) {
      if (!k.collected) {
        k.mesh.position.set(k.spawnPos.x, k.spawnPos.y + 0.95, k.spawnPos.z);
      }
    }
    this.activeCannonFlight = null;
    const cp = this.layout.checkpoints[this.checkpointIdx] ?? this.layout.checkpoints[0];
    return { x: cp.x, y: cp.y, z: cp.z };
  }

  public step(ctx: PuzzleStepContext, cb: PuzzleStepCallbacks): void {
    const layout = this.layout;
    if (!layout || this.vaultCleared) return;

    const { dt, playerPos, playerVel, playerRadius, playerTier } = ctx;

    // 1. Update checkpoints automatically as player explores chambers
    for (let i = 0; i < layout.checkpoints.length; i++) {
      const cp = layout.checkpoints[i];
      if (i > this.checkpointIdx && Math.hypot(playerPos.x - cp.x, playerPos.z - cp.z) < 5.5) {
        this.checkpointIdx = i;
        cb.onPopup('CHECKPOINT', '#2DD4BF', cp.x, cp.y + 2.2, cp.z, 1.1);
      }
    }

    // 2. Active Toy Cannon parabolic flight
    if (this.activeCannonFlight) {
      const fl = this.activeCannonFlight;
      fl.t += dt / fl.cannon.flightSec;
      const u = Math.min(1, fl.t);
      const x = fl.startPos.x + (fl.cannon.targetX - fl.startPos.x) * u;
      const z = fl.startPos.z + (fl.cannon.targetZ - fl.startPos.z) * u;
      const baseLineY = fl.startPos.y + (fl.cannon.targetY - fl.startPos.y) * u;
      const arc = Math.sin(u * Math.PI) * 9.5;
      playerPos.set(x, baseLineY + arc, z);
      playerVel.set(0, 0, 0);
      if (u >= 1) {
        this.activeCannonFlight = null;
        cb.onParticles(playerPos.x, playerPos.y + 0.4, playerPos.z, 12, COLORS.GOLD);
      }
      return;
    }

    // 3. Spin Clock Gears, Relics, Keys & Shrink Rings
    for (const g of this.gears) {
      g.group.rotation.y += g.def.speed * dt;
    }
    for (const k of this.keys) {
      if (k.collected) continue;
      k.mesh.rotation.y += dt * 1.9;
      k.mesh.position.y = k.spawnPos.y + 0.95 + Math.sin(ctx.elapsedReal * 3.1 + k.spawnPos.x) * 0.16;
    }
    for (const r of this.relics) {
      if (r.collected) continue;
      r.mesh.rotation.y += dt * 2.2;
      r.mesh.position.y = r.def.y + 0.9 + Math.sin(ctx.elapsedReal * 2.8 + r.def.z) * 0.18;
    }
    for (const ring of this.shrinkRingMeshes) {
      ring.rotation.z += dt * 1.8;
    }

    // 4. Shrink Pad detection & unloading (Anti-Softlock)
    let insideShrink = false;
    for (const sp of this.shrinkPads) {
      if (Math.hypot(playerPos.x - sp.x, playerPos.z - sp.z) < sp.radius && Math.abs(playerPos.y - sp.y) < 1.2) {
        insideShrink = true;
        break;
      }
    }
    this.onShrinkPad = insideShrink;
    if (insideShrink && ctx.actionHeld) {
      this.shrinkAccum += dt;
      if (this.shrinkAccum >= 0.22) {
        this.shrinkAccum = 0;
        if (cb.onShrinkRequest()) {
          cb.onShrinkPopSfx();
          cb.onParticles(playerPos.x, playerPos.y + 0.4, playerPos.z, 10, 0x2dd4bf);
          cb.onPopup('SHRINK!', '#2DD4BF', playerPos.x, playerPos.y + 1.5, playerPos.z, 1.15);
        }
      }
    } else {
      this.shrinkAccum = 0;
    }

    // 5. Size Gates / Tiny Tunnels (block Tier 2+ balls smoothly)
    for (const sg of this.sizeGates) {
      const withinX = Math.abs(playerPos.x - sg.x) < sg.width * 0.5 + playerRadius;
      const withinZ = Math.abs(playerPos.z - sg.z) < sg.depth * 0.5 + playerRadius;
      if (withinX && withinZ && Math.abs(playerPos.y - sg.y) < 2.2 && !canPassSizeGate(playerTier, sg.maxTier)) {
        const pushSign = playerPos.z >= sg.z ? 1 : -1;
        playerPos.z = sg.z + pushSign * (sg.depth * 0.5 + playerRadius + 0.12);
        playerVel.z *= -0.35;
        if (Math.random() < 0.08) cb.onToast('TOO BIG! USE A SHRINK PAD [F]', 1400);
      }
    }

    // 6. Pushable Physics Blocks (with conveyor interaction & bounds reset)
    for (const blk of this.blocks) {
      // Conveyor belt push on block
      for (const conv of this.conveyors) {
        const c = conv.def;
        if (Math.abs(blk.pos.x - c.x) < c.width * 0.5 && Math.abs(blk.pos.z - c.z) < c.depth * 0.5) {
          const sign = conv.reversed ? -1 : 1;
          blk.vel.x += c.dirX * c.speed * sign * dt * 2.2;
          blk.vel.z += c.dirZ * c.speed * sign * dt * 2.2;
        }
      }
      // Ball pushes block
      const dx = blk.pos.x - playerPos.x;
      const dz = blk.pos.z - playerPos.z;
      const minD = blk.def.size * 0.52 + playerRadius;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minD && Math.abs(playerPos.y - blk.pos.y) < blk.def.size) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minD - dist;
        blk.pos.x += nx * overlap * 0.8;
        blk.pos.z += nz * overlap * 0.8;
        const pushForce = ctx.isDashBurst ? 10.5 : 4.6;
        blk.vel.x += nx * pushForce * dt * 4.5;
        blk.vel.z += nz * pushForce * dt * 4.5;
        playerPos.x -= nx * overlap * 0.25;
        playerPos.z -= nz * overlap * 0.25;
      }
      blk.pos.x += blk.vel.x * dt;
      blk.pos.z += blk.vel.z * dt;
      blk.vel.multiplyScalar(Math.exp(-3.4 * dt));

      // Reset block if knocked out of bounds (anti-softlock)
      if (Math.abs(blk.pos.x) > ctx.halfX - 1.5 || Math.abs(blk.pos.z) > ctx.halfZ - 1.5) {
        blk.pos.copy(blk.spawnPos);
        blk.vel.set(0, 0, 0);
      }
      blk.mesh.position.set(blk.pos.x, blk.pos.y + blk.def.size * 0.5, blk.pos.z);
      if (blk.def.kind === 'giant_marble') {
        blk.mesh.rotation.x += blk.vel.z * dt * 0.9;
        blk.mesh.rotation.z -= blk.vel.x * dt * 0.9;
      }
    }

    // 7. Reversible Conveyor Belts on Player
    for (const conv of this.conveyors) {
      const c = conv.def;
      const sign = conv.reversed ? -1 : 1;
      conv.tex.offset.y -= sign * dt * 1.4;
      if (
        ctx.playerGrounded &&
        Math.abs(playerPos.x - c.x) < c.width * 0.5 &&
        Math.abs(playerPos.z - c.z) < c.depth * 0.5 &&
        Math.abs(playerPos.y - c.y) < 0.8
      ) {
        playerVel.x += c.dirX * c.speed * sign * dt * 2.1;
        playerVel.z += c.dirZ * c.speed * sign * dt * 2.1;
      }
    }

    // 8. Tilting Ruler See-Saws
    for (const ss of this.seeSaws) {
      const d = ss.def;
      const localX = playerPos.x - d.x;
      const localZ = playerPos.z - d.z;
      const onX = Math.abs(localX) < (d.axis === 'x' ? d.length * 0.5 : d.width * 0.5);
      const onZ = Math.abs(localZ) < (d.axis === 'z' ? d.length * 0.5 : d.width * 0.5);
      if (onX && onZ && Math.abs(playerPos.y - d.y * 2) < 1.3) {
        const lever = d.axis === 'x' ? localX : localZ;
        ss.angVel += lever * (0.45 + playerTier * 0.25) * dt;
      }
      ss.angVel += -ss.angle * 3.8 * dt;
      ss.angVel *= Math.exp(-3.6 * dt);
      ss.angle = Math.max(-0.34, Math.min(0.34, ss.angle + ss.angVel * dt));
      if (d.axis === 'x') ss.pivot.rotation.z = -ss.angle;
      else ss.pivot.rotation.x = ss.angle;
    }

    // 9. Aimed Toy Cannons launch trigger
    for (const cn of this.cannons) {
      if (Math.hypot(playerPos.x - cn.x, playerPos.z - cn.z) < 1.7 && Math.abs(playerPos.y - cn.y) < 1.6) {
        this.activeCannonFlight = {
          cannon: cn,
          t: 0,
          startPos: playerPos.clone(),
        };
        cb.onCannonFireSfx();
        cb.onParticles(cn.x, cn.y + 1.2, cn.z, 18, COLORS.ORANGE);
        cb.onPopup('LAUNCH!', '#FF9F43', cn.x, cn.y + 2.4, cn.z, 1.35);
        return;
      }
    }

    // 10. Cracked Cardboard & Glass Barriers
    for (const bar of this.barriers) {
      if (bar.shattered) continue;
      const b = bar.def;
      const linkedSwitch = this.switches.find((s) => s.def.targetId === b.id && s.active);
      if (linkedSwitch) {
        bar.shattered = true;
        bar.mesh.visible = false;
        cb.onBarrierShatterSfx();
        cb.onParticles(b.x, b.y + 1.5, b.z, 22, b.kind === 'glass' ? 0x9be7ff : COLORS.CARDBOARD);
        cb.onPopup('OPEN!', '#6BCB77', b.x, b.y + 2.6, b.z, 1.25);
        continue;
      }
      if (
        Math.abs(playerPos.x - b.x) < b.width * 0.5 + playerRadius &&
        Math.abs(playerPos.z - b.z) < b.depth * 0.5 + playerRadius &&
        Math.abs(playerPos.y - b.y) < b.height
      ) {
        if (canShatterBarrier(b.minTier, playerTier, ctx.isDashBurst, ctx.hasIronForm)) {
          bar.shattered = true;
          bar.mesh.visible = false;
          cb.onBarrierShatterSfx();
          cb.onHitstop(0.055);
          cb.onParticles(b.x, b.y + 1.5, b.z, 24, b.kind === 'glass' ? 0x9be7ff : COLORS.CARDBOARD);
          cb.onPopup('SHATTER!', '#FFD129', b.x, b.y + 2.5, b.z, 1.35);
        } else {
          const pushSign = playerPos.z >= b.z ? 1 : -1;
          playerPos.z = b.z + pushSign * (b.depth * 0.5 + playerRadius + 0.1);
          playerVel.z *= -0.45;
          if (Math.random() < 0.08) cb.onToast(`DASH OR T${b.minTier}+ TO SHATTER!`, 1400);
        }
      }
    }

    // 11. Keys & Socket Pedestals
    for (const k of this.keys) {
      if (k.collected) continue;
      if (Math.hypot(playerPos.x - k.mesh.position.x, playerPos.z - k.mesh.position.z) < playerRadius + 1.05 && Math.abs(playerPos.y - k.spawnPos.y) < 1.8) {
        k.collected = true;
        k.mesh.visible = false;
        this.collectedKeys.add(k.def.id);
        this.heldKeys.add(k.def.color);
        cb.onKeyPickupSfx();
        cb.onParticles(playerPos.x, playerPos.y + 0.8, playerPos.z, 14, PUZZLE_KEY_COLORS[k.def.color].hex);
        cb.onToast(`${PUZZLE_KEY_COLORS[k.def.color].label.toUpperCase()} COLLECTED!`, 1400);
      }
    }
    for (const ped of this.pedestals) {
      if (ped.filled) continue;
      if (
        this.heldKeys.has(ped.def.color) &&
        Math.hypot(playerPos.x - ped.def.x, playerPos.z - ped.def.z) < playerRadius + 1.5 &&
        Math.abs(playerPos.y - ped.def.y) < 1.8
      ) {
        ped.filled = true;
        ped.orbMesh.visible = true;
        this.heldKeys.delete(ped.def.color);
        this.activeLocks.add(ped.def.id);
        ped.socketMat.emissiveIntensity = 1.0;
        cb.onGateUnlockSfx();
        cb.onPopup('KEY LOCKED!', PUZZLE_KEY_COLORS[ped.def.color].css, ped.def.x, ped.def.y + 2.2, ped.def.z, 1.3);
        cb.onCameraCue(layout.vault.x, layout.vault.y + 2.2, layout.vault.z, 1.15);
      }
    }

    // 12. Weight Pressure Plates (ball tier OR block OR Roomba!)
    for (const pl of this.plates) {
      const playerOn =
        Math.hypot(playerPos.x - pl.def.x, playerPos.z - pl.def.z) < pl.def.radius + playerRadius * 0.4 &&
        Math.abs(playerPos.y - pl.def.y) < 1.2;
      const blockOn = this.blocks.some(
        (b) => Math.hypot(b.pos.x - pl.def.x, b.pos.z - pl.def.z) < pl.def.radius + b.def.size * 0.45
      );
      const roombaOn = ctx.roombas.some(
        (r) => !r.collected && Math.hypot(r.pos.x - pl.def.x, r.pos.z - pl.def.z) < pl.def.radius + 0.8
      );
      const satisfied = canActivatePlate(pl.def, {
        playerOnTier: playerOn ? playerTier : undefined,
        blockPresent: blockOn,
        roombaPresent: roombaOn,
      });
      if (satisfied && !pl.active) {
        pl.active = true;
        this.activeLocks.add(pl.def.id);
        pl.capMesh.position.y = 0.04;
        pl.rimMat.color.setHex(0x2dd4bf);
        pl.rimMat.emissive.setHex(0x2dd4bf);
        cb.onSwitchSfx(true);
        cb.onPopup('LOCK ACTIVE!', '#2DD4BF', pl.def.x, pl.def.y + 1.8, pl.def.z, 1.2);
        cb.onCameraCue(layout.vault.x, layout.vault.y + 2.0, layout.vault.z, 1.15);
      }
    }

    // 13. Switches (Conveyor Flip, Night-Light, Domino Trigger, Timed Gate)
    let minGateTimer: number | null = null;
    for (const sw of this.switches) {
      if (sw.cooldown > 0) sw.cooldown -= dt;
      if (sw.def.kind === 'timed_gate' && sw.active) {
        sw.timerRemaining -= dt;
        const whole = Math.ceil(sw.timerRemaining);
        if (whole < sw.lastWholeSec && whole > 0) {
          sw.lastWholeSec = whole;
          cb.onTimerTickSfx(whole <= 3);
        }
        if (sw.timerRemaining <= 0) {
          sw.active = false;
          this.activeLocks.delete(sw.def.id);
          sw.btnMesh.position.y = 0.55;
        } else {
          minGateTimer = minGateTimer === null ? sw.timerRemaining : Math.min(minGateTimer, sw.timerRemaining);
        }
      }
      const playerHit =
        Math.hypot(playerPos.x - sw.def.x, playerPos.z - sw.def.z) < sw.def.radius + playerRadius * 0.45 &&
        Math.abs(playerPos.y - sw.def.y) < 1.5;
      const dominoHit = sw.def.kind === 'domino_target' && ctx.dominoesFallenCount >= 5;
      if ((playerHit || dominoHit) && sw.cooldown <= 0) {
        if (sw.def.kind === 'conveyor') {
          sw.cooldown = 0.9;
          const conv = this.conveyors.find((c) => c.def.id === sw.def.targetId);
          if (conv) {
            conv.reversed = !conv.reversed;
            sw.active = conv.reversed;
            cb.onSwitchSfx(true);
            cb.onPopup('BELT FLIPPED!', '#4DA8E0', conv.def.x, conv.def.y + 1.5, conv.def.z, 1.2);
          }
        } else if (!sw.active || sw.def.kind === 'timed_gate') {
          sw.active = true;
          sw.cooldown = 0.6;
          this.activeLocks.add(sw.def.id);
          sw.btnMesh.position.y = 0.34;
          sw.btnMat.color.setHex(0x6bcb77);
          sw.btnMat.emissive.setHex(0x6bcb77);
          if (sw.def.kind === 'timed_gate') {
            sw.timerRemaining = sw.def.durationSec ?? layout.timedGateDurationSec;
            sw.lastWholeSec = Math.ceil(sw.timerRemaining);
          }
          cb.onSwitchSfx(true);
          const br = this.bridges.find((b) => b.def.id === sw.def.targetId);
          if (br) cb.onCameraCue(br.def.x, br.def.y + 1.5, br.def.z, 1.15);
          cb.onToast(`${sw.def.label} ACTIVE!`, 1400);
        }
      }
    }
    this.activeGateTimer = minGateTimer;

    // 14. Update Starlight Bridges & Timed Gates
    for (const br of this.bridges) {
      const triggered = this.switches.some((s) => s.def.targetId === br.def.id && s.active);
      br.open = triggered;
      if (br.def.kind === 'starlight') {
        br.mat.opacity = THREE.MathUtils.lerp(br.mat.opacity, triggered ? 0.92 : 0.22, Math.min(1, dt * 6));
        br.mat.color.setHex(triggered ? 0x2dd4bf : 0xffd129);
      } else {
        const targetY = triggered ? br.def.y + br.def.height * 1.45 : br.def.y + br.def.height * 0.5;
        br.mesh.position.y = THREE.MathUtils.lerp(br.mesh.position.y, targetY, Math.min(1, dt * 8));
        if (!triggered) {
          if (
            Math.abs(playerPos.x - br.def.x) < br.def.width * 0.5 + playerRadius &&
            Math.abs(playerPos.z - br.def.z) < br.def.depth * 0.5 + playerRadius &&
            Math.abs(playerPos.y - br.def.y) < br.def.height
          ) {
            const sign = playerPos.z >= br.def.z ? 1 : -1;
            playerPos.z = br.def.z + sign * (br.def.depth * 0.5 + playerRadius + 0.1);
            playerVel.z *= -0.35;
          }
        }
      }
    }

    // 15. Golden Puzzle Relics
    for (const r of this.relics) {
      if (r.collected) continue;
      if (
        Math.hypot(playerPos.x - r.def.x, playerPos.z - r.def.z) < playerRadius + 1.25 &&
        Math.abs(playerPos.y - r.def.y) < 2.2
      ) {
        r.collected = true;
        r.mesh.visible = false;
        this.collectedRelics.add(r.def.id);
        cb.onRelicSfx();
        cb.onParticles(r.def.x, r.def.y + 1.0, r.def.z, 20, COLORS.GOLD);
        cb.onToast(`GOLDEN RELIC ${this.collectedRelics.size}/${this.relics.length}!`, 1500);
      }
    }

    // 16. Update Glowing Dotted Floor Cables (coral-red -> mint-green)
    for (const cab of this.cables) {
      const lit = this.activeLocks.has(cab.fromId);
      const col = lit ? 0x6bcb77 : 0xff5a5f;
      cab.mat.color.setHex(col);
      cab.mat.emissive.setHex(col);
      cab.mat.emissiveIntensity = lit ? 0.95 : 0.45;
    }

    // 17. Update Master Vault lock pips, doors & clear check
    const openNow = isVaultUnlocked(
      layout.vault,
      this.activeLocks,
      this.collectedRelics.size,
      this.relics.length
    );
    for (let i = 0; i < this.vaultLockPips.length; i++) {
      const lockedId = layout.vault.requiredLockIds[i];
      const on = this.activeLocks.has(lockedId);
      this.vaultLockPips[i].color.setHex(on ? 0x6bcb77 : 0xff5a5f);
      this.vaultLockPips[i].emissive.setHex(on ? 0x6bcb77 : 0xff5a5f);
    }
    if (openNow && !this.vaultOpen) {
      this.vaultOpen = true;
      cb.onGateUnlockSfx();
      cb.onCameraCue(layout.vault.x, layout.vault.y + 2.2, layout.vault.z, 1.4);
      cb.onToast('MASTER VAULT UNLOCKED!', 1800);
      if (this.vaultBeacon) this.vaultBeacon.visible = true;
    }
    if (this.vaultDoorL && this.vaultDoorR) {
      const targetOff = this.vaultOpen ? 2.15 : 1.05;
      this.vaultDoorL.position.x = THREE.MathUtils.lerp(this.vaultDoorL.position.x, -targetOff, Math.min(1, dt * 4.5));
      this.vaultDoorR.position.x = THREE.MathUtils.lerp(this.vaultDoorR.position.x, targetOff, Math.min(1, dt * 4.5));
    }
    if (
      this.vaultOpen &&
      Math.hypot(playerPos.x - layout.vault.x, playerPos.z - layout.vault.z) < layout.vault.radius &&
      Math.abs(playerPos.y - layout.vault.y) < 2.2
    ) {
      this.vaultCleared = true;
      cb.onVaultCleared();
    }

    // 18. Hint Stage 2+ dotted floor trail toward active objective
    if (this.hintStage >= 2 && this.hintTargetPos) {
      const tgt = this.hintTargetPos;
      for (let i = 0; i < this.hintTrailMeshes.length; i++) {
        const m = this.hintTrailMeshes[i];
        const t = (i + 1) / (this.hintTrailMeshes.length + 1);
        const mx = playerPos.x + (tgt.x - playerPos.x) * t;
        const mz = playerPos.z + (tgt.z - playerPos.z) * t;
        const my = Math.max(playerPos.y, tgt.y * t) + 0.45 + Math.sin(ctx.elapsedReal * 6 + i * 0.5) * 0.14;
        m.visible = true;
        m.position.set(mx, my, mz);
        m.lookAt(tgt.x, my, tgt.z);
      }
    }
  }

  public getHudState() {
    if (!this.layout) {
      return {
        puzzleActive: false,
        puzzleSwitchesDone: 0,
        puzzleSwitchesTotal: 0,
        puzzleHeldKeys: [] as PuzzleKeyColor[],
        puzzleRelicsFound: 0,
        puzzleRelicsTotal: 0,
        puzzleOnShrinkPad: false,
        puzzleHintStage: 0,
        puzzleChamberName: '',
        puzzleVaultOpen: false,
        puzzleGateTimer: null as number | null,
        puzzleMandatoryRelics: false,
      };
    }
    let done = 0;
    for (const id of this.layout.vault.requiredLockIds) {
      if (this.activeLocks.has(id)) done++;
    }
    return {
      puzzleActive: true,
      puzzleSwitchesDone: done,
      puzzleSwitchesTotal: this.layout.vault.requiredLockIds.length,
      puzzleHeldKeys: Array.from(this.heldKeys),
      puzzleRelicsFound: this.collectedRelics.size,
      puzzleRelicsTotal: this.relics.length,
      puzzleOnShrinkPad: this.onShrinkPad,
      puzzleHintStage: this.hintStage,
      puzzleChamberName: this.layout.checkpoints[this.checkpointIdx]?.chamberName ?? this.layout.title,
      puzzleVaultOpen: this.vaultOpen,
      puzzleGateTimer: this.activeGateTimer,
      puzzleMandatoryRelics: this.layout.mandatoryRelics,
    };
  }

  public getRadarMarkers(): Array<{ x: number; z: number; color: string; pulse?: boolean; r: number }> {
    if (!this.layout) return [];
    const out: Array<{ x: number; z: number; color: string; pulse?: boolean; r: number }> = [];
    for (const pl of this.plates) {
      out.push({ x: pl.def.x, z: pl.def.z, color: pl.active ? '#6BCB77' : '#FF5A5F', r: 3.4 });
    }
    for (const k of this.keys) {
      if (!k.collected) out.push({ x: k.def.x, z: k.def.z, color: PUZZLE_KEY_COLORS[k.def.color].css, r: 3.5, pulse: this.hintStage >= 1 });
    }
    for (const r of this.relics) {
      if (!r.collected) out.push({ x: r.def.x, z: r.def.z, color: '#FFD129', r: 3.2 });
    }
    out.push({
      x: this.layout.vault.x,
      z: this.layout.vault.z,
      color: this.vaultOpen ? '#2DD4BF' : '#333847',
      r: 4.5,
      pulse: this.vaultOpen,
    });
    if (this.hintStage >= 1 && this.hintTargetPos) {
      out.push({ x: this.hintTargetPos.x, z: this.hintTargetPos.z, color: '#FFD129', r: 5.0, pulse: true });
    }
    return out;
  }
}
