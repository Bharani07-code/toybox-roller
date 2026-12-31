import {
  CELL_SIZE,
  MAZE_MAPS,
  type MazeGlyphId,
  type MazeKeyColor,
  type MazeMapDef,
  type MazeToggleColor,
} from './mazeConfig';

export type CellFloorKind = 'normal' | 'butter' | 'conveyor';

export interface GridCoord {
  col: number;
  row: number;
  level: number;
}

export interface MazeKeyItem {
  id: string;
  color: MazeKeyColor;
  col: number;
  row: number;
  level: number;
}

export interface MazeDoorItem {
  id: string;
  color: MazeKeyColor;
  col: number;
  row: number;
  level: number;
  horizontal: boolean; // Door bar runs east-west if true, north-south if false
}

export interface MazeToggleSwitch {
  id: string;
  color: MazeToggleColor;
  col: number;
  row: number;
  level: number;
}

export interface MazeToggleWall {
  id: string;
  color: MazeToggleColor;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
}

export interface MazeTimedGate {
  id: string;
  switchCol: number;
  switchRow: number;
  gateCol: number;
  gateRow: number;
  level: number;
  durationSec: number;
  horizontal: boolean;
}

export interface MazeSecretLeverWall {
  id: string;
  leverCol: number;
  leverRow: number;
  wallCol: number;
  wallRow: number;
  level: number;
  horizontal: boolean;
}

export interface MazeTeleporter {
  id: string;
  pairId: number;
  col: number;
  row: number;
  level: number;
  destCol: number;
  destRow: number;
  destLevel: number;
}

export interface MazeCheckpoint {
  id: string;
  col: number;
  row: number;
  level: number;
}

export interface MazeSpringPad {
  id: string;
  col: number;
  row: number;
  level: number;
  targetCol: number;
  targetRow: number;
  targetLevel: number;
}

export interface MazeOneWayGate {
  id: string;
  col: number;
  row: number;
  level: number;
  dirX: number; // Allowed movement direction (-1, 0, 1)
  dirZ: number;
}

export interface MazeConveyor {
  id: string;
  col: number;
  row: number;
  level: number;
  dirX: number;
  dirZ: number;
}

export interface MazeHazard {
  id: string;
  kind: 'sweeper' | 'bumper' | 'slider_wall';
  col: number;
  row: number;
  level: number;
  axisX: number; // Patrol direction unit vector
  axisZ: number;
  rangeCells: number;
  speed: number;
  phase: number;
}

export interface MazeTurnstile {
  id: string;
  col: number;
  row: number;
  level: number;
  speed: number;
}

export interface MazeRamp {
  id: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  fromLevel: number;
  toLevel: number;
}

export interface MazeLevelData {
  level: number;
  elevationY: number;
  grid: number[][]; // 1 = wall, 0 = open corridor
  floorKinds: CellFloorKind[][];
}

export interface MazeShiftingWall {
  id: string;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
  startsClosed: boolean;
}

export interface MazeTurntableChamber {
  id: string;
  centerCol: number;
  centerRow: number;
  leverCol: number;
  leverRow: number;
  level: number;
  /** Open directions at rotation 0: [North, East, South, West] */
  baseOpen: [boolean, boolean, boolean, boolean];
}

export interface MazeMirageWall {
  id: string;
  col: number;
  row: number;
  level: number;
  horizontal: boolean;
}

export interface MazeGlyphClue {
  id: string;
  glyph: MazeGlyphId;
  orderIndex: number;
  col: number;
  row: number;
  level: number;
}

export interface MazeGlyphTile {
  id: string;
  glyph: MazeGlyphId;
  orderIndex: number;
  col: number;
  row: number;
  level: number;
}

export interface MazeGlyphPuzzle {
  sequence: MazeGlyphId[];
  clues: MazeGlyphClue[];
  tiles: MazeGlyphTile[];
}

export interface MazeMirrorPuzzle {
  id: string;
  level: number;
  emitterCol: number;
  emitterRow: number;
  emitDirX: number; // Direction toward mirror (-1, 0, 1)
  emitDirZ: number;
  mirrorCol: number;
  mirrorRow: number;
  targetDirIndex: number; // 0=N, 1=E, 2=S, 3=W direction beam exits mirror
  initialDirIndex: number; // Guaranteed != targetDirIndex so player must bump it
  receptorCol: number;
  receptorRow: number;
  gateCol: number;
  gateRow: number;
}

export interface MazeBlockLock {
  id: string;
  level: number;
  cubeCol: number;
  cubeRow: number;
  plateCol: number;
  plateRow: number;
}

export interface MazeSentinel {
  id: string;
  level: number;
  col: number;
  row: number;
  axisX: number;
  axisZ: number;
  rangeCells: number;
  speed: number;
  phase: number;
}

export interface MazeLayout {
  map: MazeMapDef;
  seed: number;
  size: number;
  cellSize: number;
  levels: MazeLevelData[];
  spawn: GridCoord;
  spawnFacingYaw: number; // Camera/ball yaw facing straight down an open corridor
  exit: GridCoord;
  keys: MazeKeyItem[];
  doors: MazeDoorItem[];
  toggleSwitches: MazeToggleSwitch[];
  toggleWalls: MazeToggleWall[];
  shiftingWalls: MazeShiftingWall[];
  turntables: MazeTurntableChamber[];
  mirageWalls: MazeMirageWall[];
  glyphPuzzle: MazeGlyphPuzzle | null;
  mirrorPuzzles: MazeMirrorPuzzle[];
  blockLocks: MazeBlockLock[];
  sentinels: MazeSentinel[];
  timedGates: MazeTimedGate[];
  secretWalls: MazeSecretLeverWall[];
  teleporters: MazeTeleporter[];
  checkpoints: MazeCheckpoint[];
  springs: MazeSpringPad[];
  oneWayGates: MazeOneWayGate[];
  conveyors: MazeConveyor[];
  hazards: MazeHazard[];
  turnstiles: MazeTurnstile[];
  ramps: MazeRamp[];
  totalCheckpoints: number;
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function coordKey(col: number, row: number, level = 0): string {
  return `${level}:${col},${row}`;
}

export function cellToWorld(col: number, row: number, size: number, cellSize = CELL_SIZE): { x: number; z: number } {
  const half = (size - 1) * 0.5;
  return {
    x: (col - half) * cellSize,
    z: (row - half) * cellSize,
  };
}

export function worldToCell(x: number, z: number, size: number, cellSize = CELL_SIZE): { col: number; row: number } {
  const half = (size - 1) * 0.5;
  return {
    col: Math.max(0, Math.min(size - 1, Math.round(x / cellSize + half))),
    row: Math.max(0, Math.min(size - 1, Math.round(z / cellSize + half))),
  };
}

const DIRS: ReadonlyArray<{ dc: number; dr: number }> = [
  { dc: 0, dr: -1 }, // North (-Z)
  { dc: 1, dr: 0 },  // East (+X)
  { dc: 0, dr: 1 },  // South (+Z)
  { dc: -1, dr: 0 }, // West (-X)
];

/**
 * Generates a braided, loop-enriched DFS maze grid where `0` = open corridor and `1` = wall.
 */
function carveMazeGrid(size: number, rng: () => number, loopFraction: number): number[][] {
  const grid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(1));
  const visited = new Set<string>();
  const stack: Array<{ c: number; r: number }> = [{ c: 1, r: size - 2 }];
  grid[size - 2][1] = 0;
  visited.add(`1,${size - 2}`);

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors: Array<{ nc: number; nr: number; wc: number; wr: number }> = [];
    for (const d of DIRS) {
      const nc = cur.c + d.dc * 2;
      const nr = cur.r + d.dr * 2;
      if (nc >= 1 && nc <= size - 2 && nr >= 1 && nr <= size - 2 && !visited.has(`${nc},${nr}`)) {
        neighbors.push({ nc, nr, wc: cur.c + d.dc, wr: cur.r + d.dr });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const pick = neighbors[Math.floor(rng() * neighbors.length)];
    grid[pick.wr][pick.wc] = 0;
    grid[pick.nr][pick.nc] = 0;
    visited.add(`${pick.nc},${pick.nr}`);
    stack.push({ c: pick.nc, r: pick.nr });
  }

  // Braid selected interior walls so corridors have strategic loops and alternate routes
  for (let r = 2; r < size - 2; r++) {
    for (let c = 2; c < size - 2; c++) {
      if (grid[r][c] !== 1) continue;
      const hOpen = grid[r][c - 1] === 0 && grid[r][c + 1] === 0 && grid[r - 1][c] === 1 && grid[r + 1][c] === 1;
      const vOpen = grid[r - 1][c] === 0 && grid[r + 1][c] === 0 && grid[r][c - 1] === 1 && grid[r][c + 1] === 1;
      if ((hOpen || vOpen) && rng() < loopFraction) {
        grid[r][c] = 0;
      }
    }
  }

  return grid;
}

function isChokePoint(grid: number[][], col: number, row: number): { isChoke: boolean; horizontal: boolean } {
  const n = grid.length;
  if (col <= 0 || col >= n - 1 || row <= 0 || row >= n - 1) return { isChoke: false, horizontal: true };
  if (grid[row][col] !== 0) return { isChoke: false, horizontal: true };
  const hWalls = grid[row][col - 1] === 1 && grid[row][col + 1] === 1;
  const vOpen = grid[row - 1][col] === 0 && grid[row + 1][col] === 0;
  if (hWalls && vOpen) return { isChoke: true, horizontal: true };
  const vWalls = grid[row - 1][col] === 1 && grid[row + 1][col] === 1;
  const hOpen = grid[row][col - 1] === 0 && grid[row][col + 1] === 0;
  if (vWalls && hOpen) return { isChoke: true, horizontal: false };
  return { isChoke: false, horizontal: true };
}

/**
 * Pure BFS shortest path across 1 or 2 maze levels (respecting teleporters, ramps, and optional blocked cells).
 */
export function findShortestMazePath(
  layout: Pick<MazeLayout, 'levels' | 'size' | 'teleporters' | 'ramps'>,
  start: GridCoord,
  goal: GridCoord,
  blockedKeys?: Set<string>
): GridCoord[] {
  const sKey = coordKey(start.col, start.row, start.level);
  const gKey = coordKey(goal.col, goal.row, goal.level);
  if (sKey === gKey) return [start];

  const queue: GridCoord[] = [start];
  const prev = new Map<string, GridCoord | null>();
  prev.set(sKey, null);

  const tpMap = new Map<string, GridCoord>();
  for (const tp of layout.teleporters) {
    tpMap.set(coordKey(tp.col, tp.row, tp.level), {
      col: tp.destCol,
      row: tp.destRow,
      level: tp.destLevel,
    });
  }
  const rampMap = new Map<string, GridCoord[]>();
  for (const rm of layout.ramps) {
    const k1 = coordKey(rm.fromCol, rm.fromRow, rm.fromLevel);
    const k2 = coordKey(rm.toCol, rm.toRow, rm.toLevel);
    if (!rampMap.has(k1)) rampMap.set(k1, []);
    if (!rampMap.has(k2)) rampMap.set(k2, []);
    rampMap.get(k1)!.push({ col: rm.toCol, row: rm.toRow, level: rm.toLevel });
    rampMap.get(k2)!.push({ col: rm.fromCol, row: rm.fromRow, level: rm.fromLevel });
  }

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    const curKey = coordKey(cur.col, cur.row, cur.level);
    if (curKey === gKey) {
      found = true;
      break;
    }

    const levelData = layout.levels[cur.level];
    if (!levelData) continue;

    // 4-neighbor walking
    for (const d of DIRS) {
      const nc = cur.col + d.dc;
      const nr = cur.row + d.dr;
      if (nc < 0 || nc >= layout.size || nr < 0 || nr >= layout.size) continue;
      if (levelData.grid[nr][nc] !== 0) continue;
      const nKey = coordKey(nc, nr, cur.level);
      if (blockedKeys?.has(nKey)) continue;
      if (!prev.has(nKey)) {
        prev.set(nKey, cur);
        queue.push({ col: nc, row: nr, level: cur.level });
      }
    }

    // Teleporter warp edge
    const tpDest = tpMap.get(curKey);
    if (tpDest) {
      const tKey = coordKey(tpDest.col, tpDest.row, tpDest.level);
      if (!blockedKeys?.has(tKey) && !prev.has(tKey)) {
        prev.set(tKey, cur);
        queue.push(tpDest);
      }
    }

    // Ramp level transitions
    const rampDests = rampMap.get(curKey);
    if (rampDests) {
      for (const rd of rampDests) {
        const rKey = coordKey(rd.col, rd.row, rd.level);
        if (!blockedKeys?.has(rKey) && !prev.has(rKey)) {
          prev.set(rKey, cur);
          queue.push(rd);
        }
      }
    }
  }

  if (!found) return [];
  const path: GridCoord[] = [];
  let trace: GridCoord | null = goal;
  while (trace) {
    path.push(trace);
    trace = prev.get(coordKey(trace.col, trace.row, trace.level)) ?? null;
  }
  path.reverse();
  return path;
}

/**
 * BFS distances map from a starting coordinate across open cells of a level.
 */
function bfsDistances(levelData: MazeLevelData, startCol: number, startRow: number): Map<string, number> {
  const size = levelData.grid.length;
  const dist = new Map<string, number>();
  const q: Array<{ c: number; r: number }> = [{ c: startCol, r: startRow }];
  dist.set(`${startCol},${startRow}`, 0);
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const d0 = dist.get(`${cur.c},${cur.r}`)!;
    for (const d of DIRS) {
      const nc = cur.c + d.dc;
      const nr = cur.r + d.dr;
      if (nc < 0 || nc >= size || nr < 0 || nr >= size) continue;
      if (levelData.grid[nr][nc] !== 0) continue;
      const k = `${nc},${nr}`;
      if (!dist.has(k)) {
        dist.set(k, d0 + 1);
        q.push({ c: nc, r: nr });
      }
    }
  }
  return dist;
}

function pickFarthestCells(
  dist: Map<string, number>,
  exclude: Set<string>,
  count: number,
  minSep: number
): Array<{ col: number; row: number; dist: number }> {
  const list: Array<{ col: number; row: number; dist: number }> = [];
  dist.forEach((d, k) => {
    if (exclude.has(k)) return;
    const [cs, rs] = k.split(',');
    list.push({ col: Number(cs), row: Number(rs), dist: d });
  });
  list.sort((a, b) => b.dist - a.dist);
  const picked: Array<{ col: number; row: number; dist: number }> = [];
  for (const item of list) {
    if (picked.length >= count) break;
    let ok = true;
    for (const p of picked) {
      if (Math.hypot(p.col - item.col, p.row - item.row) < minSep) {
        ok = false;
        break;
      }
    }
    if (ok) picked.push(item);
  }
  return picked;
}

/**
 * Computes initial facing yaw straight down an open neighbor corridor from Spawn so the player NEVER spawns facing a wall.
 */
function pickOpenSpawnYaw(grid: number[][], col: number, row: number): number {
  // Prefer North (-Z, yaw = 0), then East (+X, yaw = -PI/2), South (+Z, yaw = PI), West (-X, yaw = PI/2)
  const prefs = [
    { dc: 0, dr: -1, yaw: 0 },
    { dc: 1, dr: 0, yaw: -Math.PI * 0.5 },
    { dc: 0, dr: 1, yaw: Math.PI },
    { dc: -1, dr: 0, yaw: Math.PI * 0.5 },
  ];
  for (const p of prefs) {
    const nc = col + p.dc;
    const nr = row + p.dr;
    if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid.length && grid[nr][nc] === 0) {
      return p.yaw;
    }
  }
  return 0;
}

/**
 * Builds a complete, guaranteed-solvable 3D Maze layout for any of the 5 maps and any integer seed.
 */
export function buildMazeLayout(mapIndex: number, seedOverride?: number): MazeLayout {
  const safeIdx = Math.max(0, Math.min(MAZE_MAPS.length - 1, Math.floor(mapIndex)));
  const mapDef = MAZE_MAPS[safeIdx];
  const seed = seedOverride !== undefined ? Math.floor(seedOverride) : mapDef.defaultSeed;
  const rng = createSeededRng(seed);
  const size = mapDef.gridSize;
  const loopFraction = [0.22, 0.24, 0.26, 0.28, 0.24][safeIdx];

  const grid0 = carveMazeGrid(size, rng, loopFraction);
  const floor0: CellFloorKind[][] = Array.from({ length: size }, () =>
    Array<CellFloorKind>(size).fill('normal')
  );

  const levels: MazeLevelData[] = [{ level: 0, elevationY: 0, grid: grid0, floorKinds: floor0 }];
  const ramps: MazeRamp[] = [];
  const spawn: GridCoord = { col: 1, row: size - 2, level: 0 };

  // Guarantee an open, bright starting bay around spawn with clear sightline
  grid0[spawn.row][spawn.col] = 0;
  if (grid0[spawn.row - 1][spawn.col] === 1 && grid0[spawn.row][spawn.col + 1] === 1) {
    grid0[spawn.row - 1][spawn.col] = 0;
  }

  let exit: GridCoord = { col: size - 2, row: 1, level: 0 };

  if (mapDef.levels === 2) {
    // Attic Clockwork Mega-Maze: 2-level connected maze
    const grid1 = carveMazeGrid(size, rng, 0.26);
    const floor1: CellFloorKind[][] = Array.from({ length: size }, () =>
      Array<CellFloorKind>(size).fill('normal')
    );
    levels.push({ level: 1, elevationY: 4.4, grid: grid1, floorKinds: floor1 });

    // Carve 2 guaranteed ramp openings connecting Level 0 <-> Level 1
    const rA = { col: Math.floor(size * 0.5) | 1, row: Math.floor(size * 0.5) | 1 };
    const rB = { col: size - 4, row: size - 4 };
    grid0[rA.row][rA.col] = 0;
    grid1[rA.row][rA.col] = 0;
    grid0[rB.row][rB.col] = 0;
    grid1[rB.row][rB.col] = 0;
    ramps.push(
      { id: 'ramp_center', fromCol: rA.col, fromRow: rA.row, fromLevel: 0, toCol: rA.col, toRow: rA.row, toLevel: 1 },
      { id: 'ramp_se', fromCol: rB.col, fromRow: rB.row, fromLevel: 0, toCol: rB.col, toRow: rB.row, toLevel: 1 }
    );
    exit = { col: size - 2, row: 1, level: 1 };
    grid1[exit.row][exit.col] = 0;
  } else {
    grid0[exit.row][exit.col] = 0;
    if (grid0[exit.row + 1][exit.col] === 1 && grid0[exit.row][exit.col - 1] === 1) {
      grid0[exit.row][exit.col - 1] = 0;
    }
  }

  const dist0 = bfsDistances(grid0 ? levels[0] : levels[0], spawn.col, spawn.row);
  const used = new Set<string>([
    coordKey(spawn.col, spawn.row, 0),
    `${spawn.col},${spawn.row}`,
    coordKey(exit.col, exit.row, exit.level),
  ]);
  if (exit.level === 0) used.add(`${exit.col},${exit.row}`);
  for (const rm of ramps) {
    used.add(`${rm.fromCol},${rm.fromRow}`);
    used.add(coordKey(rm.fromCol, rm.fromRow, 0));
    used.add(coordKey(rm.toCol, rm.toRow, 1));
  }

  const keys: MazeKeyItem[] = [];
  const doors: MazeDoorItem[] = [];
  const toggleSwitches: MazeToggleSwitch[] = [];
  const toggleWalls: MazeToggleWall[] = [];
  const shiftingWalls: MazeShiftingWall[] = [];
  const turntables: MazeTurntableChamber[] = [];
  const mirageWalls: MazeMirageWall[] = [];
  let glyphPuzzle: MazeGlyphPuzzle | null = null;
  const mirrorPuzzles: MazeMirrorPuzzle[] = [];
  const blockLocks: MazeBlockLock[] = [];
  const sentinels: MazeSentinel[] = [];
  const timedGates: MazeTimedGate[] = [];
  const secretWalls: MazeSecretLeverWall[] = [];
  const teleporters: MazeTeleporter[] = [];
  const checkpoints: MazeCheckpoint[] = [];
  const springs: MazeSpringPad[] = [];
  const oneWayGates: MazeOneWayGate[] = [];
  const conveyors: MazeConveyor[] = [];
  const hazards: MazeHazard[] = [];
  const turnstiles: MazeTurnstile[] = [];

  // Place required Color Keys in deep distinct maze branches
  const keyColors = mapDef.requiredKeys;
  const distSpots = pickFarthestCells(dist0, used, Math.max(4, keyColors.length + 2), Math.max(3, Math.floor(size * 0.28)));
  for (let i = 0; i < keyColors.length; i++) {
    const color = keyColors[i];
    let kc = 1;
    let kr = 1;
    let kl = 0;
    if (mapDef.levels === 2 && i === keyColors.length - 1) {
      // Place Gold Key on Level 1 opposite the Exit Portal!
      const dist1 = bfsDistances(levels[1], exit.col, exit.row);
      const l1Exclude = new Set<string>([`${exit.col},${exit.row}`]);
      ramps.forEach((rm) => l1Exclude.add(`${rm.toCol},${rm.toRow}`));
      const spots1 = pickFarthestCells(dist1, l1Exclude, 1, 3);
      if (spots1[0]) {
        kc = spots1[0].col;
        kr = spots1[0].row;
        kl = 1;
      } else {
        kc = 1;
        kr = size - 2;
        kl = 1;
      }
    } else if (distSpots[i]) {
      kc = distSpots[i].col;
      kr = distSpots[i].row;
      kl = 0;
    } else {
      kc = Math.max(1, Math.min(size - 2, i * 2 + 1));
      kr = 1;
    }
    keys.push({ id: `key_${color}`, color, col: kc, row: kr, level: kl });
    used.add(`${kc},${kr}`);
    used.add(coordKey(kc, kr, kl));
  }

  // Place matching Locked Door(s) near the Exit Portal corridor so the Exit feels guarded
  const exitLevelData = levels[exit.level];
  const exitNeighbors = DIRS.map((d) => ({ col: exit.col + d.dc, row: exit.row + d.dr })).filter(
    (n) =>
      n.col >= 1 &&
      n.col < size - 1 &&
      n.row >= 1 &&
      n.row < size - 1 &&
      exitLevelData.grid[n.row][n.col] === 0
  );
  // First key color locks the primary Exit approach; additional keys lock shortcut / inner exit door cells
  if (exitNeighbors[0]) {
    const ch = isChokePoint(exitLevelData.grid, exitNeighbors[0].col, exitNeighbors[0].row);
    doors.push({
      id: `door_${keyColors[0]}`,
      color: keyColors[0],
      col: exitNeighbors[0].col,
      row: exitNeighbors[0].row,
      level: exit.level,
      horizontal: ch.isChoke ? ch.horizontal : Math.abs(exitNeighbors[0].row - exit.row) > 0,
    });
    used.add(coordKey(exitNeighbors[0].col, exitNeighbors[0].row, exit.level));
  }

  // Checkpoints near mid-distance corridor intersections
  const cpCount = safeIdx === 0 ? 1 : safeIdx < 3 ? 2 : 3;
  const openCells0: Array<{ col: number; row: number; d: number }> = [];
  dist0.forEach((d, k) => {
    const [cs, rs] = k.split(',');
    const c = Number(cs);
    const r = Number(rs);
    if (!used.has(k) && d >= Math.floor(size * 0.45) && d <= Math.floor(size * 1.45)) {
      openCells0.push({ col: c, row: r, d });
    }
  });
  openCells0.sort((a, b) => a.d - b.d);
  for (let i = 0; i < cpCount && openCells0.length > 0; i++) {
    const pickIdx = Math.floor(((i + 0.5) / cpCount) * openCells0.length);
    const cell = openCells0[Math.min(openCells0.length - 1, pickIdx)];
    checkpoints.push({ id: `cp_${i}`, col: cell.col, row: cell.row, level: 0 });
    used.add(`${cell.col},${cell.row}`);
    used.add(coordKey(cell.col, cell.row, 0));
  }

  // Map-specific interactive maze mechanics (guaranteed non-softlocking because loops exist!)
  const midOpenCells = openCells0.filter((c) => !used.has(`${c.col},${c.row}`));

  // Toggle Red/Blue Switches on ALL maps (simple floor switches on Map 1, Master Toggle on Map 5)
  if (midOpenCells.length >= 2) {
    const swR = midOpenCells[Math.floor(midOpenCells.length * 0.25)];
    const swB = midOpenCells[Math.floor(midOpenCells.length * 0.7)];
    toggleSwitches.push(
      { id: 'sw_red', color: 'red', col: swR.col, row: swR.row, level: 0 },
      { id: 'sw_blue', color: 'blue', col: swB.col, row: swB.row, level: 0 }
    );
    used.add(`${swR.col},${swR.row}`);
    used.add(`${swB.col},${swB.row}`);

    // Find safe choke-point cells strictly off the primary unblocked path to place Red/Blue toggle gates
    const basePathSet = new Set(
      findShortestMazePath({ levels, size, teleporters, ramps }, spawn, exit).map((p) => coordKey(p.col, p.row, p.level))
    );
    let redWallCount = 0;
    let blueWallCount = 0;
    for (let r = 2; r < size - 2; r++) {
      for (let c = 2; c < size - 2; c++) {
        if (used.has(`${c},${r}`) || basePathSet.has(coordKey(c, r, 0))) continue;
        const ch = isChokePoint(grid0, c, r);
        if (!ch.isChoke) continue;
        if (redWallCount < (safeIdx === 0 ? 1 : 2) && (c + r) % 2 === 0) {
          toggleWalls.push({ id: `tw_red_${redWallCount}`, color: 'red', col: c, row: r, level: 0, horizontal: ch.horizontal });
          used.add(`${c},${r}`);
          redWallCount++;
        } else if (blueWallCount < (safeIdx === 0 ? 1 : 2) && (c + r) % 2 === 1) {
          toggleWalls.push({ id: `tw_blue_${blueWallCount}`, color: 'blue', col: c, row: r, level: 0, horizontal: ch.horizontal });
          used.add(`${c},${r}`);
          blueWallCount++;
        }
      }
    }
  }

  // Map 2 (Blanket Fort): spring-pad shortcut + secret lever wall
  if (safeIdx >= 1) {
    const spPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    if (spPool.length >= 2) {
      const a = spPool[0];
      const b = spPool[Math.floor(spPool.length * 0.5)];
      springs.push({ id: 'spring_1', col: a.col, row: a.row, level: 0, targetCol: b.col, targetRow: b.row, targetLevel: 0 });
      used.add(`${a.col},${a.row}`);
    }
    if (spPool.length >= 4) {
      const lv = spPool[1];
      const sw = spPool[2];
      secretWalls.push({
        id: 'secret_1',
        leverCol: lv.col,
        leverRow: lv.row,
        wallCol: sw.col,
        wallRow: sw.row,
        level: 0,
        horizontal: isChokePoint(grid0, sw.col, sw.row).horizontal,
      });
      used.add(`${lv.col},${lv.row}`);
      used.add(`${sw.col},${sw.row}`);
    }
    // One-way gate on a side corridor to speed up backtracking
    const ow = spPool.find((c) => !used.has(`${c.col},${c.row}`));
    if (ow) {
      const dir = DIRS.find((d) => grid0[ow.row + d.dr]?.[ow.col + d.dc] === 0) ?? DIRS[0];
      oneWayGates.push({ id: 'ow_1', col: ow.col, row: ow.row, level: 0, dirX: dir.dc, dirZ: dir.dr });
      used.add(`${ow.col},${ow.row}`);
    }
  }

  // Map 3+ (Hedge & Patio, Kitchen, Clockwork): paired Color Teleporters + Conveyors + Timed Laser Gate
  if (safeIdx >= 2) {
    const tpPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    const pairCount = safeIdx === 2 ? 2 : 1;
    for (let p = 0; p < pairCount && tpPool.length >= p * 2 + 2; p++) {
      const a = tpPool[p * 2];
      const b = tpPool[tpPool.length - 1 - p * 2];
      if (!a || !b || (a.col === b.col && a.row === b.row)) continue;
      teleporters.push(
        { id: `tp_${p}_a`, pairId: p, col: a.col, row: a.row, level: 0, destCol: b.col, destRow: b.row, destLevel: 0 },
        { id: `tp_${p}_b`, pairId: p, col: b.col, row: b.row, level: 0, destCol: a.col, destRow: a.row, destLevel: 0 }
      );
      used.add(`${a.col},${a.row}`);
      used.add(`${b.col},${b.row}`);
    }

    // Conveyor hallways on Patio & Clockwork
    if (safeIdx === 2 || safeIdx === 4) {
      let convCount = 0;
      for (let r = 2; r < size - 2 && convCount < 4; r++) {
        for (let c = 2; c < size - 2 && convCount < 4; c++) {
          if (grid0[r][c] !== 0 || used.has(`${c},${r}`)) continue;
          const openE = grid0[r][c + 1] === 0;
          const openW = grid0[r][c - 1] === 0;
          if (openE && openW) {
            conveyors.push({ id: `conv_${convCount}`, col: c, row: r, level: 0, dirX: convCount % 2 === 0 ? 1 : -1, dirZ: 0 });
            floor0[r][c] = 'conveyor';
            used.add(`${c},${r}`);
            convCount++;
          }
        }
      }
    }

    // Timed Laser/Ribbon Gate
    const tgPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    if (tgPool.length >= 2) {
      const sw = tgPool[0];
      const gt = tgPool[Math.min(tgPool.length - 1, 2)];
      timedGates.push({
        id: 'timed_1',
        switchCol: sw.col,
        switchRow: sw.row,
        gateCol: gt.col,
        gateRow: gt.row,
        level: 0,
        durationSec: safeIdx === 2 ? 9 : safeIdx === 3 ? 7 : 6,
        horizontal: isChokePoint(grid0, gt.col, gt.row).horizontal,
      });
      used.add(`${sw.col},${sw.row}`);
      used.add(`${gt.col},${gt.row}`);
    }
  }

  // Map 4 (Kitchen Tile & Pantry): Slippery butter-tile corridors + rotating 4-way turnstiles
  if (safeIdx === 3) {
    for (let r = 1; r < size - 1; r++) {
      for (let c = 1; c < size - 1; c++) {
        if (grid0[r][c] === 0 && (r % 4 === 1 || c % 6 === 3) && !(c === spawn.col && r === spawn.row)) {
          floor0[r][c] = 'butter';
        }
      }
    }
    const tsPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    for (let i = 0; i < 2 && tsPool[i]; i++) {
      const cell = tsPool[i];
      turnstiles.push({ id: `ts_${i}`, col: cell.col, row: cell.row, level: 0, speed: i === 0 ? 1.05 : -0.95 });
      used.add(`${cell.col},${cell.row}`);
    }
  }

  // Hazards: pop-up bumpers (Medium+), patrolling rolling-pin sweepers (Hard+), timed sliding block walls (Impossible)
  const hazardBudget = safeIdx < 2 ? 0 : safeIdx === 2 ? 3 : safeIdx === 3 ? 5 : 6;
  const hazPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
  for (let i = 0; i < hazardBudget && hazPool.length > 0; i++) {
    const idx = Math.floor(((i + 0.5) / hazardBudget) * hazPool.length);
    const cell = hazPool[Math.min(hazPool.length - 1, idx)];
    if (used.has(`${cell.col},${cell.row}`)) continue;
    const hOpen = grid0[cell.row][cell.col - 1] === 0 && grid0[cell.row][cell.col + 1] === 0;
    const vOpen = grid0[cell.row - 1][cell.col] === 0 && grid0[cell.row + 1][cell.col] === 0;
    const kind: MazeHazard['kind'] =
      safeIdx === 2
        ? 'bumper'
        : safeIdx === 3
          ? i % 2 === 0
            ? 'sweeper'
            : 'bumper'
          : i % 3 === 0
            ? 'slider_wall'
            : i % 3 === 1
              ? 'sweeper'
              : 'bumper';
    hazards.push({
      id: `haz_${i}`,
      kind,
      col: cell.col,
      row: cell.row,
      level: 0,
      axisX: hOpen ? 1 : 0,
      axisZ: hOpen ? 0 : vOpen ? 1 : 0,
      rangeCells: hOpen || vOpen ? 1.25 : 0,
      speed: safeIdx === 4 ? 1.75 : 1.35,
      phase: i * 1.4,
    });
    used.add(`${cell.col},${cell.row}`);
  }

  // ===== REAL-TIME SHIFTING WALLS (ALL 5 MAPS — alternating loop barriers!) =====
  const shiftBudget = safeIdx === 0 ? 4 : safeIdx === 1 ? 6 : safeIdx === 2 ? 8 : safeIdx === 3 ? 10 : 12;
  const primaryPathSet = new Set(
    findShortestMazePath({ levels, size, teleporters, ramps }, spawn, exit).map((p) => coordKey(p.col, p.row, p.level)),
  );
  let shiftPlaced = 0;
  for (let r = 2; r < size - 2 && shiftPlaced < shiftBudget; r++) {
    for (let c = 2; c < size - 2 && shiftPlaced < shiftBudget; c++) {
      if (used.has(`${c},${r}`) || primaryPathSet.has(coordKey(c, r, 0))) continue;
      if ((c * 5 + r * 3) % (safeIdx === 0 ? 5 : 4) !== 0) continue;
      const ch = isChokePoint(grid0, c, r);
      if (!ch.isChoke) continue;
      shiftingWalls.push({
        id: `shift_${shiftPlaced}`,
        col: c,
        row: r,
        level: 0,
        horizontal: ch.horizontal,
        startsClosed: shiftPlaced % 2 === 1,
      });
      used.add(`${c},${r}`);
      shiftPlaced++;
    }
  }
  // Ensure at least 2 shifting walls appear on every map even on unusual seeds
  if (shiftPlaced < 2) {
    const fallbackShift = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    for (let i = 0; i < fallbackShift.length && shiftPlaced < 2; i++) {
      const f = fallbackShift[i];
      shiftingWalls.push({
        id: `shift_${shiftPlaced}`,
        col: f.col,
        row: f.row,
        level: 0,
        horizontal: i % 2 === 0,
        startsClosed: shiftPlaced % 2 === 1,
      });
      used.add(`${f.col},${f.row}`);
      shiftPlaced++;
    }
  }

  // ===== ROTATING 3x3 TURNTABLE CHAMBER (Map 2+: Blanket Fort, Patio, Pantry, Clockwork) =====
  if (safeIdx >= 1) {
    const center = { col: Math.floor(size * 0.5) | 1, row: Math.floor(size * 0.5) | 1 };
    const safeC = Math.max(3, Math.min(size - 4, center.col));
    const safeR = Math.max(3, Math.min(size - 4, center.row));
    // Carve an open 3x3 junction hub and ensure nearby lever cell is accessible
    if (!ramps.some((rm) => Math.abs(rm.fromCol - safeC) <= 1 && Math.abs(rm.fromRow - safeR) <= 1)) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          grid0[safeR + dr][safeC + dc] = 0;
        }
      }
      const leverCol = safeC - 2;
      const leverRow = safeR;
      grid0[leverRow][leverCol] = 0;
      grid0[leverRow][leverCol + 1] = 0;
      turntables.push({
        id: 'turn_hub',
        centerCol: safeC,
        centerRow: safeR,
        leverCol,
        leverRow,
        level: 0,
        baseOpen: [true, false, true, false], // Open N-S initially, lever rotates 90° to E-W
      });
      used.add(`${safeC},${safeR}`);
      used.add(`${leverCol},${leverRow}`);
    } else if (size >= 21) {
      const altC = 5;
      const altR = Math.floor(size * 0.5) | 1;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          grid0[altR + dr][altC + dc] = 0;
        }
      }
      const leverCol = altC;
      const leverRow = altR + 2;
      grid0[leverRow][leverCol] = 0;
      turntables.push({
        id: 'turn_west',
        centerCol: altC,
        centerRow: altR,
        leverCol,
        leverRow,
        level: 0,
        baseOpen: [true, false, true, false],
      });
      used.add(`${altC},${altR}`);
      used.add(`${leverCol},${leverRow}`);
    }
  }

  // ===== MIRAGE WALL SHORTCUTS (Map 2+: shimmer seam wall you can roll right through!) =====
  if (safeIdx >= 1) {
    let miragePlaced = 0;
    const mirageTarget = safeIdx === 1 ? 1 : 2;
    for (let r = 2; r < size - 2 && miragePlaced < mirageTarget; r++) {
      for (let c = 2; c < size - 2 && miragePlaced < mirageTarget; c++) {
        if (grid0[r][c] !== 1) continue;
        const hOpen = grid0[r][c - 1] === 0 && grid0[r][c + 1] === 0 && grid0[r - 1][c] === 1 && grid0[r + 1][c] === 1;
        const vOpen = grid0[r - 1][c] === 0 && grid0[r + 1][c] === 0 && grid0[r][c - 1] === 1 && grid0[r][c + 1] === 1;
        if (!hOpen && !vOpen) continue;
        if (Math.hypot(c - spawn.col, r - spawn.row) < 3) continue;
        // Turn this wall cell open in logic grid so player & BFS can pass through, rendered as shimmering mirage wall!
        grid0[r][c] = 0;
        mirageWalls.push({
          id: `mirage_${miragePlaced}`,
          col: c,
          row: r,
          level: 0,
          horizontal: vOpen,
        });
        used.add(`${c},${r}`);
        miragePlaced++;
      }
    }
  }

  // ===== LIGHT-BEAM & MIRROR PUZZLES (Map 4 Pantry & Map 5 Clockwork) =====
  if (safeIdx >= 3) {
    const mRow = safeIdx === 3 ? 3 : 5;
    const mCol = 5;
    // Carve clean L-shaped mirror gallery: emitter (mCol-2, mRow) -> mirror (mCol, mRow) -> receptor (mCol, mRow+2)
    if (mRow + 3 < size - 1 && mCol + 2 < size - 1) {
      for (let dc = -2; dc <= 1; dc++) grid0[mRow][mCol + dc] = 0;
      for (let dr = 0; dr <= 2; dr++) grid0[mRow + dr][mCol] = 0;
      const gateRow = mRow + 3;
      const gateCol = mCol;
      grid0[gateRow][gateCol] = 0;
      mirrorPuzzles.push({
        id: 'mirror_1',
        level: 0,
        emitterCol: mCol - 2,
        emitterRow: mRow,
        emitDirX: 1,
        emitDirZ: 0,
        mirrorCol: mCol,
        mirrorRow: mRow,
        targetDirIndex: 2, // South (+Z) into receptor
        initialDirIndex: 0, // Starts pointing North (-Z)
        receptorCol: mCol,
        receptorRow: mRow + 2,
        gateCol,
        gateRow,
      });
      used.add(`${mCol},${mRow}`);
      used.add(`${mCol - 2},${mRow}`);
      used.add(`${mCol},${mRow + 2}`);
      used.add(`${gateCol},${gateRow}`);
    }
  }

  // ===== PUSHABLE BLOCK LOCKS (Map 4 & Map 5: push heavy cube onto plate to lock shifting walls open!) =====
  if (safeIdx >= 3) {
    const blPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    const spot = blPool.find(
      (c) =>
        c.col > 2 &&
        c.col < size - 3 &&
        grid0[c.row][c.col + 1] === 0 &&
        !used.has(`${c.col + 1},${c.row}`),
    );
    if (spot) {
      blockLocks.push({
        id: 'block_lock_1',
        level: 0,
        cubeCol: spot.col,
        cubeRow: spot.row,
        plateCol: spot.col + 1,
        plateRow: spot.row,
      });
      used.add(`${spot.col},${spot.row}`);
      used.add(`${spot.col + 1},${spot.row}`);
    }
  }

  // ===== CORRIDOR SENTINELS WITH SPOTLIGHT CONES (Map 4 Pantry & Map 5 Clockwork) =====
  if (safeIdx >= 3) {
    const sentBudget = safeIdx === 3 ? 2 : 3;
    const sentPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    for (let i = 0; i < sentBudget && sentPool.length > 0; i++) {
      const idx = Math.floor(((i + 0.5) / sentBudget) * sentPool.length);
      const cell = sentPool[Math.min(sentPool.length - 1, idx)];
      if (used.has(`${cell.col},${cell.row}`)) continue;
      const hOpen = grid0[cell.row][cell.col - 1] === 0 && grid0[cell.row][cell.col + 1] === 0;
      const vOpen = grid0[cell.row - 1][cell.col] === 0 && grid0[cell.row + 1][cell.col] === 0;
      if (!hOpen && !vOpen) continue;
      sentinels.push({
        id: `sent_${i}`,
        level: 0,
        col: cell.col,
        row: cell.row,
        axisX: hOpen ? 1 : 0,
        axisZ: hOpen ? 0 : 1,
        rangeCells: 1.5,
        speed: safeIdx === 4 ? 1.15 : 0.9,
        phase: i * 1.9,
      });
      used.add(`${cell.col},${cell.row}`);
    }
  }

  // ===== GLYPH SEQUENCE LOCK (Map 5 Clockwork: 3 glowing rune clues + floor rune tiles!) =====
  if (safeIdx === 4) {
    const seqPool: MazeGlyphId[] = ['sun', 'moon', 'prism', 'peak'];
    const seq: MazeGlyphId[] = [];
    for (let i = 0; i < 3; i++) {
      const pick = seqPool.splice(Math.floor(rng() * seqPool.length), 1)[0];
      seq.push(pick);
    }
    const gPool = midOpenCells.filter((c) => !used.has(`${c.col},${c.row}`));
    const clues: MazeGlyphClue[] = [];
    const tiles: MazeGlyphTile[] = [];
    for (let i = 0; i < seq.length; i++) {
      const clueCell = gPool[i * 2] ?? { col: 3 + i * 2, row: size - 4 };
      const tileCell = gPool[i * 2 + 1] ?? { col: size - 5 - i * 2, row: 5 };
      grid0[clueCell.row][clueCell.col] = 0;
      grid0[tileCell.row][tileCell.col] = 0;
      clues.push({ id: `glyph_clue_${i}`, glyph: seq[i], orderIndex: i, col: clueCell.col, row: clueCell.row, level: 0 });
      tiles.push({ id: `glyph_tile_${i}`, glyph: seq[i], orderIndex: i, col: tileCell.col, row: tileCell.row, level: 0 });
      used.add(`${clueCell.col},${clueCell.row}`);
      used.add(`${tileCell.col},${tileCell.row}`);
    }
    glyphPuzzle = { sequence: seq, clues, tiles };
  }

  return {
    map: mapDef,
    seed,
    size,
    cellSize: CELL_SIZE,
    levels,
    spawn,
    spawnFacingYaw: pickOpenSpawnYaw(grid0, spawn.col, spawn.row),
    exit,
    keys,
    doors,
    toggleSwitches,
    toggleWalls,
    shiftingWalls,
    turntables,
    mirageWalls,
    glyphPuzzle,
    mirrorPuzzles,
    blockLocks,
    sentinels,
    timedGates,
    secretWalls,
    teleporters,
    checkpoints,
    springs,
    oneWayGates,
    conveyors,
    hazards,
    turnstiles,
    ramps,
    totalCheckpoints: checkpoints.length,
  };
}

/** Pure helper: returns true when a rotatable prism mirror aims its light beam into the receptor direction. */
export function isMirrorBeamAligned(currentDirIndex: number, targetDirIndex: number): boolean {
  return ((currentDirIndex % 4) + 4) % 4 === ((targetDirIndex % 4) + 4) % 4;
}

/** Pure helper: checks whether a cardinal edge (0=N,1=E,2=S,3=W) of a rotating 3x3 turntable is currently open. */
export function isTurntableSideOpen(
  baseOpen: [boolean, boolean, boolean, boolean],
  rotationSteps: number,
  sideIndex: number,
): boolean {
  const rot = ((rotationSteps % 4) + 4) % 4;
  const orig = ((sideIndex - rot) % 4 + 4) % 4;
  return baseOpen[orig];
}

/** Pure helper: validates sequential glyph stepping (returns next progress index or reset=true if wrong tile). */
export function evaluateGlyphStep(
  sequence: MazeGlyphId[],
  currentIndex: number,
  steppedGlyph: MazeGlyphId,
): { nextIndex: number; completed: boolean; wrong: boolean } {
  if (currentIndex >= sequence.length) {
    return { nextIndex: currentIndex, completed: true, wrong: false };
  }
  if (sequence[currentIndex] === steppedGlyph) {
    const next = currentIndex + 1;
    return { nextIndex: next, completed: next >= sequence.length, wrong: false };
  }
  return { nextIndex: 0, completed: false, wrong: true };
}

/**
 * Pure circle-vs-AABB resolution for crisp, zero-snag maze wall sliding.
 */
export function resolveCircleVsCellBox(
  px: number,
  pz: number,
  radius: number,
  boxCenterX: number,
  boxCenterZ: number,
  halfW: number,
  halfD: number
): { x: number; z: number; hit: boolean; nx: number; nz: number } {
  const closestX = Math.max(boxCenterX - halfW, Math.min(px, boxCenterX + halfW));
  const closestZ = Math.max(boxCenterZ - halfD, Math.min(pz, boxCenterZ + halfD));
  const dx = px - closestX;
  const dz = pz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) {
    return { x: px, z: pz, hit: false, nx: 0, nz: 0 };
  }
  const dist = Math.sqrt(distSq);
  if (dist > 1e-5) {
    const push = radius - dist;
    const nx = dx / dist;
    const nz = dz / dist;
    return { x: px + nx * push, z: pz + nz * push, hit: true, nx, nz };
  }
  // Center fell inside box: push out along smallest penetration axis
  const penX = halfW - Math.abs(px - boxCenterX);
  const penZ = halfD - Math.abs(pz - boxCenterZ);
  if (penX < penZ) {
    const nx = px >= boxCenterX ? 1 : -1;
    return { x: boxCenterX + nx * (halfW + radius), z: pz, hit: true, nx, nz: 0 };
  }
  const nz = pz >= boxCenterZ ? 1 : -1;
  return { x: px, z: boxCenterZ + nz * (halfD + radius), hit: true, nx: 0, nz };
}

/**
 * Resolves ball position against surrounding maze wall cells (plus optional extra solid cell keys).
 */
export function resolveMazeWallCollisions(
  x: number,
  z: number,
  radius: number,
  grid: number[][],
  cellSize = CELL_SIZE,
  extraSolidCells?: Set<string>,
  level = 0
): { x: number; z: number; hitWall: boolean; nx: number; nz: number } {
  const size = grid.length;
  const halfCell = cellSize * 0.5;
  const { col, row } = worldToCell(x, z, size, cellSize);
  let px = x;
  let pz = z;
  let hitWall = false;
  let lastNx = 0;
  let lastNz = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nc >= size || nr < 0 || nr >= size) continue;
      const isSolid = grid[nr][nc] === 1 || (extraSolidCells?.has(coordKey(nc, nr, level)) ?? false);
      if (!isSolid) continue;
      const center = cellToWorld(nc, nr, size, cellSize);
      const res = resolveCircleVsCellBox(px, pz, radius, center.x, center.z, halfCell, halfCell);
      if (res.hit) {
        px = res.x;
        pz = res.z;
        hitWall = true;
        lastNx = res.nx;
        lastNz = res.nz;
      }
    }
  }

  // Clamp strictly inside outer maze boundary
  const outer = (size - 1) * 0.5 * cellSize;
  px = Math.max(-outer + radius, Math.min(outer - radius, px));
  pz = Math.max(-outer + radius, Math.min(outer - radius, pz));

  return { x: px, z: pz, hitWall, nx: lastNx, nz: lastNz };
}

/**
 * Pure star rating: 3 stars = under par time & 0 hints; 2 stars = under twoStar time; 1 star = cleared!
 */
export function computeMazeStars(elapsedSec: number, parTimeSec: number, twoStarTimeSec: number, hintsUsed: number): number {
  if (elapsedSec <= parTimeSec && hintsUsed === 0) return 3;
  if (elapsedSec <= twoStarTimeSec) return 2;
  return 1;
}

/**
 * Verifies every key and the exit portal are reachable from spawn (ignoring toggle/timed gates that can be opened).
 */
export function validateMazeSolvability(layout: MazeLayout): {
  solvable: boolean;
  unreachableKeys: string[];
  exitReachable: boolean;
  spawnHasClearPath: boolean;
} {
  const unreachableKeys: string[] = [];
  for (const k of layout.keys) {
    const path = findShortestMazePath(layout, layout.spawn, { col: k.col, row: k.row, level: k.level });
    if (path.length === 0) unreachableKeys.push(k.id);
  }
  const exitPath = findShortestMazePath(layout, layout.spawn, layout.exit);
  const exitReachable = exitPath.length > 0;
  const g0 = layout.levels[0].grid;
  const spawnHasClearPath = DIRS.some((d) => g0[layout.spawn.row + d.dr]?.[layout.spawn.col + d.dc] === 0);
  return {
    solvable: unreachableKeys.length === 0 && exitReachable && spawnHasClearPath,
    unreachableKeys,
    exitReachable,
    spawnHasClearPath,
  };
}
