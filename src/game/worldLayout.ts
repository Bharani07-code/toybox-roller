import type { StageId, TimeOfDayId, ZoneId } from './config';

export interface Rect2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RampDef {
  id: 'book' | 'ruler';
  label: string;
  minX: number;
  maxX: number;
  /** Low edge Z (south, floor height 0) */
  zLow: number;
  /** High edge Z (north, deck height deckY) */
  zHigh: number;
  height: number;
}

export interface JumpPadDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  boostZ?: number;
  boostX?: number;
  kind: 'spring' | 'beanbag';
  colorHex: number;
}

export interface SolidBoxDef {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'toybox' | 'books' | 'crayon_holder' | 'eraser' | 'fort_pillar';
  bouncy?: boolean;
  bouncePower?: number;
}

export interface FortArchDef {
  centerX: number;
  centerZ: number;
  halfWidth: number;
  openingHalfWidth: number;
  depth: number;
  height: number;
  pillarBoxes: SolidBoxDef[];
  gateBox: { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number };
}

export interface TrainTrackDef {
  radiusX: number;
  radiusZ: number;
  centerX: number;
  centerZ: number;
}

export interface SlideDef {
  id: string;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  width: number;
  colorHex: number;
}

export type SurfaceZoneKind = 'soap' | 'carpet' | 'magnet_strip' | 'sand' | 'butter' | 'puddle';

export interface SurfaceZoneDef {
  id: string;
  kind: SurfaceZoneKind;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}

export interface WorldLayout {
  arenaSize: number;
  halfX: number;
  halfZ: number;
  wallHeight: number;
  loft: {
    rect: Rect2D;
    height: number;
  };
  ramps: RampDef[];
  slides: SlideDef[];
  jumpPads: JumpPadDef[];
  solids: SolidBoxDef[];
  fort: FortArchDef;
  zones: Record<ZoneId, Rect2D>;
  surfaceZones: SurfaceZoneDef[];
  bossSpawn: { x: number; y: number; z: number };
  trainTrack: TrainTrackDef;
  rugRadius: number;
  windowBayXHalf: number;
  nookLampPos: { x: number; z: number };
  toyboxPos: { x: number; z: number; w: number; d: number };
  crayonPos: { x: number; z: number; radius: number };
  eraserPositions: Array<{ x: number; z: number; rotY: number; w: number; d: number }>;
  bookStackPos: { x: number; z: number; w: number; d: number };
}

/**
 * Generates the deterministic 5-zone playroom layout scaled to the difficulty's arenaSize.
 */
export function createWorldLayout(arenaSize: number): WorldLayout {
  const halfX = arenaSize * 0.56;
  const halfZ = arenaSize * 0.5;
  const wallHeight = Math.max(6.2, Math.min(14.5, arenaSize * 0.13));

  // Elevated Loft Play Table along the North edge (monumental on larger maps)
  const loftHeight = Math.max(2.65, Math.min(4.2, 2.3 + arenaSize * 0.017));
  const loftFrontZ = -halfZ * 0.46;
  const loftHalfW = halfX * 0.84;
  const loftRect: Rect2D = {
    minX: -loftHalfW,
    maxX: loftHalfW,
    minZ: -halfZ,
    maxZ: loftFrontZ,
  };

  // Wide slanted ramps connecting Central Hub seamlessly to the Loft Play Table
  const rampWidth = Math.max(4.8, Math.min(9.5, arenaSize * 0.11));
  const rampLen = Math.max(6.0, Math.min(12.5, halfZ * 0.34));
  const rampWestX = -halfX * 0.42;
  const rampEastX = halfX * 0.42;
  const ramps: RampDef[] = [
    {
      id: 'book',
      label: 'Picture Book Ramp',
      minX: rampWestX - rampWidth / 2,
      maxX: rampWestX + rampWidth / 2,
      zLow: loftFrontZ + rampLen,
      zHigh: loftFrontZ,
      height: loftHeight,
    },
    {
      id: 'ruler',
      label: 'Wooden Ruler Ramp',
      minX: rampEastX - rampWidth / 2,
      maxX: rampEastX + rampWidth / 2,
      zLow: loftFrontZ + rampLen,
      zHigh: loftFrontZ,
      height: loftHeight,
    },
  ];

  // Curved plastic Toy Slides swooping gracefully off the Loft corners back to the floor
  const slides: SlideDef[] = [
    {
      id: 'slide_west',
      startX: -loftHalfW + 1.2,
      startY: loftHeight,
      startZ: loftFrontZ - 0.1,
      endX: -halfX * 0.72,
      endY: 0,
      endZ: loftFrontZ + rampLen + Math.max(2.2, arenaSize * 0.04),
      width: Math.max(2.4, Math.min(3.4, arenaSize * 0.036)),
      colorHex: 0xff6b6b,
    },
    {
      id: 'slide_east',
      startX: loftHalfW - 1.2,
      startY: loftHeight,
      startZ: loftFrontZ - 0.1,
      endX: halfX * 0.72,
      endY: 0,
      endZ: loftFrontZ + rampLen + Math.max(2.2, arenaSize * 0.04),
      width: Math.max(2.4, Math.min(3.4, arenaSize * 0.036)),
      colorHex: 0x3dc7bf,
    },
  ];

  // Central Playmat Hub rug & miniature wooden train oval loop (cleanly inside ramps)
  const rugRadius = Math.max(4.4, Math.min(9.5, Math.min(halfX, halfZ) * 0.24));
  const trainTrack: TrainTrackDef = {
    radiusX: rugRadius + Math.max(1.2, arenaSize * 0.02),
    radiusZ: rugRadius + Math.max(0.9, arenaSize * 0.016),
    centerX: 0,
    centerZ: Math.max(1.8, arenaSize * 0.035),
  };

  // Zone 3 — Reading Nook Alcove (West Wing)
  const nookCenterZ = halfZ * 0.16;
  const bookStackPos = {
    x: -halfX + 2.1,
    z: nookCenterZ - halfZ * 0.2,
    w: 2.8,
    d: 3.4,
  };
  const nookLampPos = {
    x: -halfX + 1.7,
    z: nookCenterZ + halfZ * 0.26,
  };

  // Zone 4 — Craft Desk & Toybox Corner (East Wing)
  const toyboxPos = {
    x: halfX - 2.35,
    z: halfZ * 0.02,
    w: 3.2,
    d: 5.4,
  };
  const crayonPos = {
    x: halfX - 2.25,
    z: halfZ * 0.56,
    radius: 1.55,
  };
  const eraserPositions = [
    {
      x: halfX * 0.62,
      z: halfZ * 0.26,
      rotY: 0.32,
      w: 2.3,
      d: 1.15,
    },
    {
      x: halfX * 0.72,
      z: halfZ * 0.68,
      rotY: -0.45,
      w: 2.2,
      d: 1.1,
    },
  ];

  // Zone 5 — Sunlit Window Bay & Smashable Cardboard Fort (South Center)
  const fortCenterZ = halfZ * 0.56;
  const fortHalfW = Math.max(4.4, Math.min(5.6, halfX * 0.25));
  const fortOpeningHalfW = Math.max(2.6, fortHalfW - 1.55);
  const fortDepth = 1.65;
  const fortHeight = 3.6;

  const fortPillarLeft: SolidBoxDef = {
    id: 'fort_pillar_left',
    minX: -fortHalfW,
    maxX: -fortOpeningHalfW,
    minY: 0,
    maxY: fortHeight,
    minZ: fortCenterZ - fortDepth / 2,
    maxZ: fortCenterZ + fortDepth / 2,
    kind: 'fort_pillar',
  };
  const fortPillarRight: SolidBoxDef = {
    id: 'fort_pillar_right',
    minX: fortOpeningHalfW,
    maxX: fortHalfW,
    minY: 0,
    maxY: fortHeight,
    minZ: fortCenterZ - fortDepth / 2,
    maxZ: fortCenterZ + fortDepth / 2,
    kind: 'fort_pillar',
  };

  const fort: FortArchDef = {
    centerX: 0,
    centerZ: fortCenterZ,
    halfWidth: fortHalfW,
    openingHalfWidth: fortOpeningHalfW,
    depth: fortDepth,
    height: fortHeight,
    pillarBoxes: [fortPillarLeft, fortPillarRight],
    gateBox: {
      minX: -fortOpeningHalfW,
      maxX: fortOpeningHalfW,
      minZ: fortCenterZ - fortDepth / 2,
      maxZ: fortCenterZ + fortDepth / 2,
      maxY: fortHeight,
    },
  };

  // Bouncy Pads (Spring pads for Loft + Cozy pastel Beanbags in Reading Nook)
  const jumpPads: JumpPadDef[] = [
    // Spring pad on the front-center approach to launch up onto the Loft Play Table
    {
      id: 'spring_approach',
      x: 0,
      y: 0,
      z: loftFrontZ + 1.85,
      radius: 1.35,
      boostY: 14.5,
      boostZ: -6.4,
      kind: 'spring',
      colorHex: 0xffd93d,
    },
    // Spring pads on top of the Loft deck for playful high-arc leaps
    {
      id: 'spring_loft_west',
      x: -loftHalfW + 2.8,
      y: loftHeight,
      z: (loftFrontZ - halfZ) * 0.5,
      radius: 1.25,
      boostY: 12.2,
      kind: 'spring',
      colorHex: 0x3dc7bf,
    },
    {
      id: 'spring_loft_east',
      x: loftHalfW - 2.8,
      y: loftHeight,
      z: (loftFrontZ - halfZ) * 0.5,
      radius: 1.25,
      boostY: 12.2,
      kind: 'spring',
      colorHex: 0xff9f43,
    },
    // Cozy pastel Beanbag cushions in Reading Nook
    {
      id: 'beanbag_1',
      x: -halfX * 0.72,
      y: 0,
      z: nookCenterZ + halfZ * 0.14,
      radius: 1.7,
      boostY: 10.8,
      kind: 'beanbag',
      colorHex: 0xb695f0,
    },
    {
      id: 'beanbag_2',
      x: -halfX * 0.58,
      y: 0,
      z: nookCenterZ + halfZ * 0.48,
      radius: 1.6,
      boostY: 10.4,
      kind: 'beanbag',
      colorHex: 0xffb38a,
    },
    {
      id: 'beanbag_3',
      x: -halfX * 0.78,
      y: 0,
      z: nookCenterZ - halfZ * 0.05 + 4.4,
      radius: 1.45,
      boostY: 10.2,
      kind: 'beanbag',
      colorHex: 0x8fd6a5,
    },
  ];

  // Solid decorative/obstacle boxes (kept clean & clear of ramps/spawn)
  const solids: SolidBoxDef[] = [
    {
      id: 'toybox',
      minX: toyboxPos.x - toyboxPos.w / 2,
      maxX: toyboxPos.x + toyboxPos.w / 2,
      minY: 0,
      maxY: 2.9,
      minZ: toyboxPos.z - toyboxPos.d / 2,
      maxZ: toyboxPos.z + toyboxPos.d / 2,
      kind: 'toybox',
    },
    {
      id: 'books',
      minX: bookStackPos.x - bookStackPos.w / 2,
      maxX: bookStackPos.x + bookStackPos.w / 2,
      minY: 0,
      maxY: 2.7,
      minZ: bookStackPos.z - bookStackPos.d / 2,
      maxZ: bookStackPos.z + bookStackPos.d / 2,
      kind: 'books',
    },
    {
      id: 'crayon_holder',
      minX: crayonPos.x - crayonPos.radius,
      maxX: crayonPos.x + crayonPos.radius,
      minY: 0,
      maxY: 2.8,
      minZ: crayonPos.z - crayonPos.radius,
      maxZ: crayonPos.z + crayonPos.radius,
      kind: 'crayon_holder',
    },
    ...eraserPositions.map((e, i): SolidBoxDef => ({
      id: `eraser_${i}`,
      minX: e.x - 1.05,
      maxX: e.x + 1.05,
      minY: 0,
      maxY: 1.25,
      minZ: e.z - 0.85,
      maxZ: e.z + 0.85,
      kind: 'eraser',
      bouncy: true,
      bouncePower: 12.6,
    })),
  ];

  // Logical zone rectangles (used for banners, spawning, and minimap rendering)
  const zones: Record<ZoneId, Rect2D> = {
    loft: { minX: -halfX, maxX: halfX, minZ: -halfZ, maxZ: loftFrontZ + 1.1 },
    nook: { minX: -halfX, maxX: -halfX * 0.44, minZ: loftFrontZ + 1.1, maxZ: halfZ },
    craft: { minX: halfX * 0.44, maxX: halfX, minZ: loftFrontZ + 1.1, maxZ: halfZ },
    bay: { minX: -halfX * 0.44, maxX: halfX * 0.44, minZ: halfZ * 0.36, maxZ: halfZ },
    hub: { minX: -halfX * 0.44, maxX: halfX * 0.44, minZ: loftFrontZ + 1.1, maxZ: halfZ * 0.36 },
  };

  // Interactive physics surface zones (soap, carpet, magnet strip, puddles + extra hazards on huge maps)
  const surfaceScale = Math.max(1.0, arenaSize / 48);
  const surfaceZones: SurfaceZoneDef[] = [
    {
      id: 'soap_west',
      kind: 'soap',
      x: -halfX * 0.24,
      z: loftFrontZ + rampLen + 1.6 * surfaceScale,
      radiusX: 3.1 * Math.min(1.8, surfaceScale),
      radiusZ: 2.3 * Math.min(1.8, surfaceScale),
    },
    {
      id: 'carpet_nook',
      kind: 'carpet',
      x: -halfX * 0.66,
      z: halfZ * 0.28,
      radiusX: 3.8 * Math.min(1.9, surfaceScale),
      radiusZ: 3.2 * Math.min(1.9, surfaceScale),
    },
    {
      id: 'magnet_strip_hub',
      kind: 'magnet_strip',
      x: halfX * 0.24,
      z: loftFrontZ + rampLen + 2.1 * surfaceScale,
      radiusX: 1.7 * Math.min(1.7, surfaceScale),
      radiusZ: 3.6 * Math.min(1.9, surfaceScale),
    },
    {
      id: 'puddle_bay',
      kind: 'puddle',
      x: -halfX * 0.14,
      z: halfZ * 0.74,
      radiusX: 2.6 * Math.min(1.8, surfaceScale),
      radiusZ: 1.9 * Math.min(1.8, surfaceScale),
    },
    {
      id: 'puddle_east',
      kind: 'puddle',
      x: halfX * 0.42,
      z: halfZ * 0.42,
      radiusX: 2.3 * Math.min(1.8, surfaceScale),
      radiusZ: 1.7 * Math.min(1.8, surfaceScale),
    },
  ];
  if (arenaSize >= 86) {
    surfaceZones.push(
      {
        id: 'soap_east_wing',
        kind: 'soap',
        x: halfX * 0.56,
        z: halfZ * 0.14,
        radiusX: 4.4,
        radiusZ: 3.2,
      },
      {
        id: 'soap_bay_drift',
        kind: 'soap',
        x: -halfX * 0.34,
        z: halfZ * 0.68,
        radiusX: 4.2,
        radiusZ: 2.9,
      }
    );
  }
  if (arenaSize >= 104) {
    surfaceZones.push(
      {
        id: 'soap_north_lane',
        kind: 'soap',
        x: 0,
        z: loftFrontZ + rampLen + 10.5,
        radiusX: 5.5,
        radiusZ: 3.2,
      },
      {
        id: 'soap_west_alcove',
        kind: 'soap',
        x: -halfX * 0.64,
        z: halfZ * 0.62,
        radiusX: 4.5,
        radiusZ: 3.1,
      }
    );
  }

  // Centerpiece Boss Toy spawn cleanly centered on the Loft Play Table deck
  const bossSpawn = {
    x: 0,
    y: loftHeight,
    z: (loftFrontZ - halfZ) * 0.54,
  };

  return {
    arenaSize,
    halfX,
    halfZ,
    wallHeight,
    loft: { rect: loftRect, height: loftHeight },
    ramps,
    slides,
    jumpPads,
    solids,
    fort,
    zones,
    surfaceZones,
    bossSpawn,
    trainTrack,
    rugRadius,
    windowBayXHalf: halfX * 0.42,
    nookLampPos,
    toyboxPos,
    crayonPos,
    eraserPositions,
    bookStackPos,
  };
}

export function pointInRect(x: number, z: number, r: Rect2D): boolean {
  return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
}

/**
 * Evaluates which playroom zone contains (x, z).
 */
export function getZoneAt(x: number, z: number, layout: WorldLayout): ZoneId {
  if (z <= layout.loft.rect.maxZ + 0.25 && x >= layout.loft.rect.minX - 0.5 && x <= layout.loft.rect.maxX + 0.5) {
    return 'loft';
  }
  if (z >= layout.zones.bay.minZ && x >= layout.zones.bay.minX && x <= layout.zones.bay.maxX) {
    return 'bay';
  }
  if (x < layout.zones.nook.maxX && z > layout.loft.rect.maxZ) {
    return 'nook';
  }
  if (x > layout.zones.craft.minX && z > layout.loft.rect.maxZ) {
    return 'craft';
  }
  return 'hub';
}

export interface GroundSample {
  height: number;
  slopeNx: number;
  slopeNy: number;
  slopeNz: number;
  onLoft: boolean;
  onRamp: boolean;
}

/**
 * Computes the exact walkable ground elevation and surface normal at (x, z).
 * Seamless between floor (0), slanted ramps (0 -> loft.height), and loft deck.
 */
export function sampleGround(x: number, z: number, layout: WorldLayout): GroundSample {
  let height = 0;
  let slopeNx = 0;
  let slopeNy = 1;
  let slopeNz = 0;
  let onLoft = false;
  let onRamp = false;

  // Check loft platform top
  const lr = layout.loft.rect;
  if (x >= lr.minX && x <= lr.maxX && z >= lr.minZ && z <= lr.maxZ) {
    height = layout.loft.height;
    onLoft = true;
  }

  // Check slanted ramps (always pick highest surface under the point)
  for (const ramp of layout.ramps) {
    if (x >= ramp.minX && x <= ramp.maxX && z >= ramp.zHigh && z <= ramp.zLow) {
      const len = ramp.zLow - ramp.zHigh;
      const t = len > 0.0001 ? Math.max(0, Math.min(1, (ramp.zLow - z) / len)) : 0;
      const rh = t * ramp.height;
      if (rh >= height) {
        height = rh;
        const slopeLen = Math.hypot(len, ramp.height);
        slopeNx = 0;
        slopeNy = len / slopeLen;
        slopeNz = ramp.height / slopeLen;
        onRamp = true;
        onLoft = false;
      }
    }
  }

  return { height, slopeNx, slopeNy, slopeNz, onLoft, onRamp };
}

/**
 * Checks whether the player can smash through the Cardboard Fort archway.
 */
export function canSmashFort(tier: number): boolean {
  return tier >= 2;
}

/**
 * Resolves horizontal collision of a circle (x, z, r) against a 2D box,
 * returning pushed position and normal if colliding.
 */
export function resolveCircleVsRect(
  x: number,
  z: number,
  radius: number,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number }
): { hit: boolean; x: number; z: number; nx: number; nz: number } {
  const closestX = Math.max(rect.minX, Math.min(x, rect.maxX));
  const closestZ = Math.max(rect.minZ, Math.min(z, rect.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) {
    return { hit: false, x, z, nx: 0, nz: 0 };
  }

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    return {
      hit: true,
      x: closestX + nx * radius,
      z: closestZ + nz * radius,
      nx,
      nz,
    };
  }

  // Center is inside the box; push out via nearest edge
  const dLeft = Math.abs(x - rect.minX);
  const dRight = Math.abs(rect.maxX - x);
  const dTop = Math.abs(z - rect.minZ);
  const dBottom = Math.abs(rect.maxZ - z);
  const minD = Math.min(dLeft, dRight, dTop, dBottom);
  if (minD === dLeft) return { hit: true, x: rect.minX - radius, z, nx: -1, nz: 0 };
  if (minD === dRight) return { hit: true, x: rect.maxX + radius, z, nx: 1, nz: 0 };
  if (minD === dTop) return { hit: true, x, z: rect.minZ - radius, nx: 0, nz: -1 };
  return { hit: true, x, z: rect.maxZ + radius, nx: 0, nz: 1 };
}

/**
 * Computes a collision-clamped camera position so walls, ramps, and the loft platform
 * never block the player ball from view.
 */
export function clampCameraToArena(
  targetX: number,
  targetY: number,
  targetZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  layout: WorldLayout,
  margin = 0.75
): { x: number; y: number; z: number } {
  const maxX = layout.halfX - margin;
  const maxZ = layout.halfZ - margin;
  const dx = desiredX - targetX;
  const dy = desiredY - targetY;
  const dz = desiredZ - targetZ;

  // Parametric ray t in [0, 1] clipped against inner room walls
  let t = 1.0;
  if (desiredX > maxX && dx > 1e-5) t = Math.min(t, (maxX - targetX) / dx);
  if (desiredX < -maxX && dx < -1e-5) t = Math.min(t, (-maxX - targetX) / dx);
  if (desiredZ > maxZ && dz > 1e-5) t = Math.min(t, (maxZ - targetZ) / dz);
  if (desiredZ < -maxZ && dz < -1e-5) t = Math.min(t, (-maxZ - targetZ) / dz);

  // When pulling in significantly because of a wall, lift camera slightly for clear overhead sightline
  const pullBoost = (1 - t) * 2.4;
  let cx = targetX + dx * t;
  let cz = targetZ + dz * t;
  let cy = desiredY + pullBoost;

  // Ensure camera stays above the ground/loft/ramps beneath it
  const groundAtCam = sampleGround(cx, cz, layout).height;
  const minCamY = groundAtCam + 1.35;
  if (cy < minCamY) cy = minCamY;
  if (cy > layout.wallHeight + 11.5) cy = layout.wallHeight + 11.5;

  // Prevent camera from dipping below the player target plane when close to a wall
  if (t < 0.65 && cy < targetY + 2.1) {
    cy = targetY + 2.1;
  }

  return { x: cx, y: cy, z: cz };
}

export function computeStars(
  pct: number,
  targetPct: number,
  hintsUsed: number,
  elapsedSec?: number,
  parTimeSec?: number
): number {
  const withinPar =
    parTimeSec === undefined || elapsedSec === undefined || elapsedSec <= parTimeSec;
  if (pct >= targetPct && hintsUsed === 0 && withinPar) return 3;
  if (pct >= targetPct) return 2;
  if (pct >= targetPct * 0.55) return 1;
  return 0;
}

/**
 * Lightweight 2D Spatial Hash Grid for O(1) broad-phase nearby toy queries on giant 110×110 maps.
 */
export class SpatialGrid<T extends { pos: { x: number; z: number } }> {
  private readonly cellSize: number;
  private readonly buckets = new Map<string, T[]>();

  constructor(cellSize = 8) {
    this.cellSize = Math.max(2, cellSize);
  }

  private key(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  public clear(): void {
    this.buckets.clear();
  }

  public insert(item: T): void {
    const cx = Math.floor(item.pos.x / this.cellSize);
    const cz = Math.floor(item.pos.z / this.cellSize);
    const k = this.key(cx, cz);
    let list = this.buckets.get(k);
    if (!list) {
      list = [];
      this.buckets.set(k, list);
    }
    list.push(item);
  }

  public queryRadius(x: number, z: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const minX = Math.floor((x - radius) / this.cellSize);
    const maxX = Math.floor((x + radius) / this.cellSize);
    const minZ = Math.floor((z - radius) / this.cellSize);
    const maxZ = Math.floor((z + radius) / this.cellSize);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const list = this.buckets.get(this.key(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) out.push(list[i]);
      }
    }
    return out;
  }
}

export function formatStars(n: number): string {
  const clamped = Math.max(0, Math.min(3, Math.round(n)));
  return '★'.repeat(clamped) + '☆'.repeat(3 - clamped);
}

export function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export interface SpawnCandidate {
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
}

/**
 * Generates deterministic-safe toy spawn positions balanced naturally across all 5 zones.
 */
export function pickZoneSpawn(
  zone: ZoneId,
  layout: WorldLayout,
  rng: () => number = Math.random,
  margin = 1.6
): SpawnCandidate {
  for (let attempt = 0; attempt < 32; attempt++) {
    let x = 0;
    let z = 0;
    switch (zone) {
      case 'hub': {
        const angle = rng() * Math.PI * 2;
        const r = 2.0 + rng() * (layout.rugRadius + 1.8);
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        if (Math.hypot(x, z) < 2.2) continue;
        if (z < layout.loft.rect.maxZ + 1.4 || z > layout.fort.centerZ - 1.5) continue;
        break;
      }
      case 'loft': {
        const lr = layout.loft.rect;
        x = lr.minX + margin + rng() * Math.max(1, lr.maxX - lr.minX - margin * 2);
        z = lr.minZ + margin + rng() * Math.max(1, lr.maxZ - lr.minZ - margin * 2);
        break;
      }
      case 'nook': {
        const nr = layout.zones.nook;
        x = nr.minX + margin + rng() * Math.max(1, nr.maxX - nr.minX - margin * 1.6);
        z = nr.minZ + margin + rng() * Math.max(1, nr.maxZ - nr.minZ - margin * 2);
        break;
      }
      case 'craft': {
        const cr = layout.zones.craft;
        x = cr.minX + margin * 0.6 + rng() * Math.max(1, cr.maxX - cr.minX - margin * 1.8);
        z = cr.minZ + margin + rng() * Math.max(1, cr.maxZ - cr.minZ - margin * 2);
        break;
      }
      case 'bay': {
        const br = layout.zones.bay;
        x = br.minX + margin + rng() * Math.max(1, br.maxX - br.minX - margin * 2);
        // Place most window bay toys nicely inside or right behind the fort arch
        z = br.minZ + 1.2 + rng() * Math.max(1, br.maxZ - br.minZ - 2.6);
        break;
      }
    }

    // Avoid overlapping solid props & fort pillars
    let blocked = false;
    for (const s of layout.solids) {
      if (x > s.minX - 0.9 && x < s.maxX + 0.9 && z > s.minZ - 0.9 && z < s.maxZ + 0.9) {
        blocked = true;
        break;
      }
    }
    for (const p of layout.fort.pillarBoxes) {
      if (x > p.minX - 0.8 && x < p.maxX + 0.8 && z > p.minZ - 0.8 && z < p.maxZ + 0.8) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Avoid landing directly inside a spring pad or beanbag center
    for (const jp of layout.jumpPads) {
      if (Math.hypot(x - jp.x, z - jp.z) < jp.radius + 0.7) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Clamp cleanly inside room walls
    x = Math.max(-layout.halfX + margin, Math.min(layout.halfX - margin, x));
    z = Math.max(-layout.halfZ + margin, Math.min(layout.halfZ - margin, z));
    const y = sampleGround(x, z, layout).height;
    return { x, y, z, zone };
  }

  return { x: 3.5, y: 0, z: 2.0, zone: 'hub' };
}

/**
 * Evaluates a point along a curved Toy Slide (t in [0, 1]) for slide visuals, star lines, and zip physics.
 */
export function sampleSlidePoint(slide: SlideDef, tRaw: number): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, tRaw));
  // Smooth S-curve X sway and gentle ease-in-out vertical drop
  const x = slide.startX + (slide.endX - slide.startX) * t + Math.sin(t * Math.PI) * (slide.startX < 0 ? -0.9 : 0.9);
  const y = slide.startY * Math.pow(1 - t, 1.45);
  const z = slide.startZ + (slide.endZ - slide.startZ) * t;
  return { x, y, z };
}

export interface SurfacePhysicsSample {
  kind: SurfaceZoneKind | 'floor' | 'rug' | 'sand' | 'butter';
  friction: number;
  chargeBoost: number;
  magnetPull: number;
  speedBoost: number;
  audioSurface: 'wood' | 'rug' | 'soap' | 'sand' | 'tile' | 'water';
}

/**
 * Evaluates floor physics properties at (x, z) taking stage theme and time-of-day into account.
 */
export function sampleSurfaceAt(
  x: number,
  z: number,
  layout: WorldLayout,
  stageId: StageId = 'playroom',
  timeOfDay: TimeOfDayId = 'morning'
): SurfacePhysicsSample {
  const ground = sampleGround(x, z, layout);

  // Stage base surface defaults
  let baseAudio: SurfacePhysicsSample['audioSurface'] = 'wood';
  if (stageId === 'blanket_fort') baseAudio = 'rug';
  else if (stageId === 'kitchen_counter') baseAudio = 'tile';

  if (ground.onLoft || ground.onRamp) {
    return {
      kind: 'floor',
      friction: 1.0,
      chargeBoost: 1.0,
      magnetPull: 0,
      speedBoost: 1.0,
      audioSurface: stageId === 'kitchen_counter' ? 'tile' : 'wood',
    };
  }

  // Stage-specific central zones
  const distHub = Math.hypot(x - layout.trainTrack.centerX, z - layout.trainTrack.centerZ);
  if (stageId === 'sandbox_patio' && distHub < layout.rugRadius + 1.4) {
    return {
      kind: 'sand',
      friction: 1.18,
      chargeBoost: 1.15,
      magnetPull: 0,
      speedBoost: 0.94,
      audioSurface: 'sand',
    };
  }

  if (stageId === 'kitchen_counter') {
    // Slippery butter drift lanes flank the central hub
    if (Math.abs(Math.abs(x) - layout.halfX * 0.24) < 1.9 && z > layout.loft.rect.maxZ + 2 && z < layout.fort.centerZ - 1.5) {
      return {
        kind: 'butter',
        friction: 0.42,
        chargeBoost: 1.0,
        magnetPull: 0,
        speedBoost: 1.24,
        audioSurface: 'soap',
      };
    }
  }

  // Interactive floor patches
  for (const sz of layout.surfaceZones) {
    if (sz.kind === 'puddle' && timeOfDay !== 'rainy') continue;
    const nx = (x - sz.x) / Math.max(0.1, sz.radiusX);
    const nz = (z - sz.z) / Math.max(0.1, sz.radiusZ);
    if (nx * nx + nz * nz <= 1.0) {
      if (sz.kind === 'soap') {
        return { kind: 'soap', friction: 0.36, chargeBoost: 1.0, magnetPull: 0, speedBoost: 1.15, audioSurface: 'soap' };
      }
      if (sz.kind === 'carpet') {
        return { kind: 'carpet', friction: 1.22, chargeBoost: 1.65, magnetPull: 0, speedBoost: 0.98, audioSurface: 'rug' };
      }
      if (sz.kind === 'magnet_strip') {
        return { kind: 'magnet_strip', friction: 1.0, chargeBoost: 1.15, magnetPull: 1.0, speedBoost: 1.04, audioSurface: 'tile' };
      }
      if (sz.kind === 'puddle') {
        return { kind: 'puddle', friction: 0.52, chargeBoost: 1.0, magnetPull: 0, speedBoost: 1.08, audioSurface: 'water' };
      }
    }
  }

  // Central plush rug
  if (Math.hypot(x, z - 0.6) < layout.rugRadius) {
    return {
      kind: 'rug',
      friction: 1.12,
      chargeBoost: 1.25,
      magnetPull: 0,
      speedBoost: 1.0,
      audioSurface: 'rug',
    };
  }

  return {
    kind: 'floor',
    friction: 1.0,
    chargeBoost: 1.0,
    magnetPull: 0,
    speedBoost: 1.0,
    audioSurface: baseAudio,
  };
}

export interface DominoPoint {
  x: number;
  z: number;
  yaw: number;
}

/**
 * Generates a gentle S-curve chain of domino placements inside an open playroom lane.
 */
export function buildDominoLinePoints(
  count: number,
  startX: number,
  startZ: number,
  length: number,
  amplitude = 1.4
): DominoPoint[] {
  const safeCount = Math.max(2, Math.floor(count));
  const pts: DominoPoint[] = [];
  for (let i = 0; i < safeCount; i++) {
    const t = i / (safeCount - 1);
    const x = startX + t * length;
    const z = startZ + Math.sin(t * Math.PI * 2) * amplitude;
    const dzdt = Math.cos(t * Math.PI * 2) * amplitude * Math.PI * 2;
    const yaw = Math.atan2(dzdt, length);
    pts.push({ x, z, yaw });
  }
  return pts;
}

/**
 * Returns local 3D offsets for a classic triangular block pyramid.
 */
export function buildPyramidOffsets(layers: number, step = 0.56): Array<{ x: number; y: number; z: number }> {
  const offsets: Array<{ x: number; y: number; z: number }> = [];
  for (let row = 0; row < layers; row++) {
    const count = layers - row;
    const y = row * step;
    const startX = -((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) {
      offsets.push({ x: startX + i * step, y, z: 0 });
    }
  }
  return offsets;
}

/**
 * Returns local 3D offsets for a hollow stacking-cup tower.
 */
export function buildCupTowerOffsets(layers: number, stepX = 0.62, stepY = 0.54): Array<{ x: number; y: number; z: number }> {
  const offsets: Array<{ x: number; y: number; z: number }> = [];
  for (let row = 0; row < layers; row++) {
    const count = layers - row;
    const y = row * stepY;
    const startX = -((count - 1) * stepX) / 2;
    for (let i = 0; i < count; i++) {
      offsets.push({ x: startX + i * stepX, y, z: 0 });
    }
  }
  return offsets;
}


