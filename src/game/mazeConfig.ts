import type { GhostSample } from './mazeNextGen';

export type MazeMapId =
  | 'wooden_blocks'
  | 'blanket_fort'
  | 'hedge_patio'
  | 'kitchen_pantry'
  | 'attic_clockwork';

export type MazeKeyColor = 'gold' | 'red' | 'blue';
export type MazeToggleColor = 'red' | 'blue';
export type MazePhase = 'title' | 'playing' | 'paused' | 'victory';
export type MazeCameraMode = 'fpp' | 'tpp';
export type MazeTextureTheme = 'toybox' | 'neon' | 'wood';

export interface MazeTextureThemeDef {
  id: MazeTextureTheme;
  label: string;
  shortLabel: string;
  swatchWall: string;
  swatchFloor: string;
  swatchAccent: string;
}

export const MAZE_TEXTURE_THEMES: ReadonlyArray<MazeTextureThemeDef> = [
  {
    id: 'toybox',
    label: 'Toybox',
    shortLabel: 'Toybox',
    swatchWall: '#E63946',
    swatchFloor: '#EBCBA0',
    swatchAccent: '#FFD129',
  },
  {
    id: 'neon',
    label: 'Neon Cyberpunk',
    shortLabel: 'Neon',
    swatchWall: '#0B1024',
    swatchFloor: '#090D1F',
    swatchAccent: '#00F0FF',
  },
  {
    id: 'wood',
    label: 'Classic Wood',
    shortLabel: 'Wood',
    swatchWall: '#5E3A24',
    swatchFloor: '#A67546',
    swatchAccent: '#D9A441',
  },
];

export function normalizeMazeTextureTheme(value: unknown): MazeTextureTheme {
  if (value === 'neon' || value === 'wood' || value === 'toybox') return value;
  return 'toybox';
}

export interface ResolvedThemeAtmosphere {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  surroundHex: number;
  wallRoughness: number;
  wallMetalness: number;
  wallEmissiveHex: number;
  wallEmissiveIntensity: number;
  floorRoughness: number;
  floorMetalness: number;
  floorEmissiveHex: number;
  floorEmissiveIntensity: number;
  baseboardHexes: [number, number, number, number];
  trimHexes: [number, number, number, number];
  trimMetalness: number;
  trimEmissiveIntensity: number;
  headlampBoost: number;
  shiftingColor: number;
  shiftingEmissive: number;
  shiftingBand: number;
}

/** Pure helper returning lighting, fog, and material properties for any map + texture theme combo. */
export function resolveMazeThemeAtmosphere(
  theme: MazeTextureTheme,
  map: MazeMapDef,
): ResolvedThemeAtmosphere {
  if (theme === 'neon') {
    return {
      bgHex: 0x070a18,
      fogHex: 0x070a18,
      fogDensity: map.id === 'attic_clockwork' ? 0.032 : 0.019,
      hemiSky: 0x22d3ee,
      hemiGround: 0x4c1d95,
      hemiIntensity: 0.56,
      sunColor: 0x67e8f9,
      sunIntensity: 0.62,
      surroundHex: 0x040610,
      wallRoughness: 0.42,
      wallMetalness: 0.42,
      wallEmissiveHex: 0xffffff,
      wallEmissiveIntensity: 0.92,
      floorRoughness: 0.68,
      floorMetalness: 0.22,
      floorEmissiveHex: 0x00f0ff,
      floorEmissiveIntensity: 0.08,
      baseboardHexes: [0x00f0ff, 0xff2bd6, 0x39ff14, 0xa855f7],
      trimHexes: [0x00f0ff, 0xff2bd6, 0x39ff14, 0xa855f7],
      trimMetalness: 0.55,
      trimEmissiveIntensity: 0.68,
      headlampBoost: 0.6,
      shiftingColor: 0xff2bd6,
      shiftingEmissive: 0xc026d3,
      shiftingBand: 0x00f0ff,
    };
  }
  if (theme === 'wood') {
    const isDim = map.id === 'attic_clockwork' || map.id === 'blanket_fort';
    return {
      bgHex: isDim ? 0x281b12 : 0xe9d8bf,
      fogHex: isDim ? 0x281b12 : 0xe9d8bf,
      fogDensity: isDim ? 0.03 : 0.013,
      hemiSky: isDim ? 0xd9a870 : 0xfff1d6,
      hemiGround: 0x4d311d,
      hemiIntensity: isDim ? 0.62 : 0.85,
      sunColor: 0xffe2b0,
      sunIntensity: isDim ? 0.78 : 1.18,
      surroundHex: 0x3d2819,
      wallRoughness: 0.72,
      wallMetalness: 0.06,
      wallEmissiveHex: 0x000000,
      wallEmissiveIntensity: 0,
      floorRoughness: 0.56,
      floorMetalness: 0.08,
      floorEmissiveHex: 0x000000,
      floorEmissiveIntensity: 0,
      baseboardHexes: [0x4a2c1a, 0x5c3720, 0x3e2415, 0x693f24],
      trimHexes: [0xc9963c, 0xb88430, 0xd4a448, 0xa67428],
      trimMetalness: 0.42,
      trimEmissiveIntensity: 0,
      headlampBoost: isDim ? 1.1 : 0,
      shiftingColor: 0xd97706,
      shiftingEmissive: 0x92400e,
      shiftingBand: 0xfde68a,
    };
  }
  // Default: 'toybox'
  return {
    bgHex: map.bgHex,
    fogHex: map.fogHex,
    fogDensity: map.id === 'attic_clockwork' ? 0.042 : map.id === 'blanket_fort' ? 0.022 : 0.014,
    hemiSky: map.hemiSky,
    hemiGround: map.hemiGround,
    hemiIntensity: map.id === 'attic_clockwork' ? 0.42 : map.id === 'blanket_fort' ? 0.56 : map.hemiIntensity * 0.68,
    sunColor: map.sunColor,
    sunIntensity: map.id === 'attic_clockwork' ? 0.55 : map.id === 'blanket_fort' ? 0.72 : map.sunIntensity * 0.85,
    surroundHex: map.id === 'blanket_fort' ? 0x18132b : map.id === 'attic_clockwork' ? 0x1a100b : 0xb59674,
    wallRoughness: map.id === 'kitchen_pantry' ? 0.34 : map.id === 'blanket_fort' ? 0.86 : 0.62,
    wallMetalness: map.id === 'attic_clockwork' ? 0.18 : 0.04,
    wallEmissiveHex: 0x000000,
    wallEmissiveIntensity: 0,
    floorRoughness: map.id === 'kitchen_pantry' ? 0.34 : 0.78,
    floorMetalness: 0.04,
    floorEmissiveHex: 0x000000,
    floorEmissiveIntensity: 0,
    baseboardHexes: [0xe63946, 0x2b7cd3, 0x2a9d8f, 0xd97706],
    trimHexes: [0xfff5dc, 0xe8e8ff, 0xf2f7e4, 0xf3c969],
    trimMetalness: map.id === 'attic_clockwork' ? 0.38 : 0.06,
    trimEmissiveIntensity: 0,
    headlampBoost: 0,
    shiftingColor: 0xf59e0b,
    shiftingEmissive: 0xd97706,
    shiftingBand: 0xffd129,
  };
}


export interface MazeMapDef {
  index: number;
  id: MazeMapId;
  name: string;
  shortName: string;
  difficultyLabel: 'Easy' | 'Normal' | 'Medium' | 'Hard' | 'Impossible';
  gridSize: number; // Odd number: 13, 17, 21, 25, 29
  levels: 1 | 2;
  shiftIntervalSec: number; // Real-time shifting wall interval (40s..20s)
  accentHex: string;
  accentCss: string;
  requiredKeys: MazeKeyColor[];
  parTimeSec: number;
  twoStarTimeSec: number;
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  wallHeight: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  lanternAura: boolean;
  defaultSeed: number;
  featureSummary: string;
}

export const CELL_SIZE = 3.2;
export const BALL_RADIUS = 0.5;
export const MAX_MAZE_HINTS = 3;
export const MAX_CHALK_MARKERS = 48;
export const HINT_DURATION_SEC = 6.5;
export const SHIFT_WARN_SEC = 5.0;

export type MazeGlyphId = 'sun' | 'moon' | 'prism' | 'peak';

export const GLYPH_DEFS: Record<MazeGlyphId, { label: string; glyph: string; hex: number; css: string }> = {
  sun: { label: 'Sun', glyph: '☉', hex: 0xffd129, css: '#FFD129' },
  moon: { label: 'Moon', glyph: '☾', hex: 0x818cf8, css: '#818CF8' },
  prism: { label: 'Prism', glyph: '◇', hex: 0x2dd4bf, css: '#2DD4BF' },
  peak: { label: 'Peak', glyph: '△', hex: 0xff6b6b, css: '#FF6B6B' },
};

export const CHALK_MARKERS: ReadonlyArray<{ id: string; label: string; hex: number; css: string; symbol: 'star' | 'cross' | 'dot' | 'arrow' }> = [
  { id: 'safe', label: 'Safe', hex: 0x34d399, css: '#34D399', symbol: 'dot' },
  { id: 'deadend', label: 'Dead End', hex: 0xff5a5f, css: '#FF5A5F', symbol: 'cross' },
  { id: 'star', label: 'Landmark', hex: 0xffd129, css: '#FFD129', symbol: 'star' },
  { id: 'turn', label: 'Path', hex: 0x38bdf8, css: '#38BDF8', symbol: 'arrow' },
];

export const KEY_COLORS: Record<MazeKeyColor, { hex: number; css: string; label: string }> = {
  gold: { hex: 0xffd129, css: '#FFD129', label: 'Gold' },
  red: { hex: 0xff5a5f, css: '#FF5A5F', label: 'Red' },
  blue: { hex: 0x3b82f6, css: '#3B82F6', label: 'Blue' },
};

export const TELEPORTER_COLORS: Array<{ hex: number; css: string }> = [
  { hex: 0x2dd4bf, css: '#2DD4BF' },
  { hex: 0xc084fc, css: '#C084FC' },
];

export const MAZE_MAPS: MazeMapDef[] = [
  {
    index: 0,
    id: 'wooden_blocks',
    name: 'Wooden Block Maze',
    shortName: 'Blocks',
    difficultyLabel: 'Easy',
    gridSize: 13,
    levels: 1,
    shiftIntervalSec: 40,
    accentHex: '#FF6B6B',
    accentCss: '#FF6B6B',
    requiredKeys: ['gold'],
    parTimeSec: 55,
    twoStarTimeSec: 95,
    bgHex: 0xe6f2ff,
    fogHex: 0xe6f2ff,
    fogDensity: 0.009,
    wallHeight: 3.55,
    sunColor: 0xfff5dc,
    sunIntensity: 1.45,
    hemiSky: 0xdff0ff,
    hemiGround: 0xdcb486,
    hemiIntensity: 0.92,
    lanternAura: false,
    defaultSeed: 1301,
    featureSummary: '1 Gold Key · Phase Switches · 40s Shifts',
  },
  {
    index: 1,
    id: 'blanket_fort',
    name: 'Blanket Fort Labyrinth',
    shortName: 'Fort',
    difficultyLabel: 'Normal',
    gridSize: 17,
    levels: 1,
    shiftIntervalSec: 35,
    accentHex: '#818CF8',
    accentCss: '#818CF8',
    requiredKeys: ['red', 'blue'],
    parTimeSec: 90,
    twoStarTimeSec: 145,
    bgHex: 0x1e2248,
    fogHex: 0x1e2248,
    fogDensity: 0.015,
    wallHeight: 3.7,
    sunColor: 0xcbd5ff,
    sunIntensity: 0.95,
    hemiSky: 0x6366f1,
    hemiGround: 0x3b2f5c,
    hemiIntensity: 0.85,
    lanternAura: false,
    defaultSeed: 1702,
    featureSummary: '2 Keys · 3×3 Turntable · Mirage Wall',
  },
  {
    index: 2,
    id: 'hedge_patio',
    name: 'Toybox Hedge & Patio',
    shortName: 'Patio',
    difficultyLabel: 'Medium',
    gridSize: 21,
    levels: 1,
    shiftIntervalSec: 30,
    accentHex: '#22C55E',
    accentCss: '#22C55E',
    requiredKeys: ['red', 'blue'],
    parTimeSec: 125,
    twoStarTimeSec: 195,
    bgHex: 0xd9f2e6,
    fogHex: 0xd9f2e6,
    fogDensity: 0.01,
    wallHeight: 3.75,
    sunColor: 0xfff3c8,
    sunIntensity: 1.5,
    hemiSky: 0xbff3ff,
    hemiGround: 0x8fb075,
    hemiIntensity: 0.95,
    lanternAura: false,
    defaultSeed: 2103,
    featureSummary: 'Conveyors · Laser Gates · 30s Shifts',
  },
  {
    index: 3,
    id: 'kitchen_pantry',
    name: 'Kitchen Pantry Gauntlet',
    shortName: 'Pantry',
    difficultyLabel: 'Hard',
    gridSize: 25,
    levels: 1,
    shiftIntervalSec: 25,
    accentHex: '#F59E0B',
    accentCss: '#F59E0B',
    requiredKeys: ['red', 'blue', 'gold'],
    parTimeSec: 170,
    twoStarTimeSec: 265,
    bgHex: 0xfff7e6,
    fogHex: 0xfff7e6,
    fogDensity: 0.0085,
    wallHeight: 3.9,
    sunColor: 0xfff8e7,
    sunIntensity: 1.38,
    hemiSky: 0xffffff,
    hemiGround: 0xd4c3a3,
    hemiIntensity: 0.98,
    lanternAura: false,
    defaultSeed: 2504,
    featureSummary: 'Butter Slides · Mirror Beam · Sentinels',
  },
  {
    index: 4,
    id: 'attic_clockwork',
    name: 'Attic Clockwork Mega-Maze',
    shortName: 'Clockwork',
    difficultyLabel: 'Impossible',
    gridSize: 29,
    levels: 2,
    shiftIntervalSec: 20,
    accentHex: '#D97706',
    accentCss: '#D97706',
    requiredKeys: ['red', 'blue', 'gold'],
    parTimeSec: 245,
    twoStarTimeSec: 380,
    bgHex: 0x1c1410,
    fogHex: 0x1c1410,
    fogDensity: 0.04,
    wallHeight: 4.1,
    sunColor: 0xffd089,
    sunIntensity: 0.85,
    hemiSky: 0x8d6e4c,
    hemiGround: 0x2d1e15,
    hemiIntensity: 0.65,
    lanternAura: true,
    defaultSeed: 2905,
    featureSummary: '2-Floor · Glyphs · Mirrors · 20s Shifts',
  },
];

export type MazeTipId =
  | 'phase_switch'
  | 'glyph_tile'
  | 'mirror_puzzle'
  | 'shifting_wall'
  | 'chalk_marker'
  | 'turntable'
  | 'mirage_wall'
  | 'block_lock'
  | 'timed_gate'
  | 'secret_lever'
  | 'echo_recorder'
  | 'warden_stealth'
  | 'decoy_bell'
  | 'portal_arch'
  | 'sky_bridge';

export const MAZE_TOOLTIP_COPY: Record<MazeTipId, { title: string; body: string; accent: string }> = {
  phase_switch: {
    title: 'Phase Switch',
    body: 'Step on Red or Blue pads to flip matching walls.',
    accent: '#FF4D6D',
  },
  glyph_tile: {
    title: 'Glyph Rune',
    body: 'Match the wall clue plaques in order (1 → 2 → 3).',
    accent: '#2DD4BF',
  },
  mirror_puzzle: {
    title: 'Light Mirror',
    body: 'Bump or tap USE to aim the beam into the crystal.',
    accent: '#38BDF8',
  },
  shifting_wall: {
    title: 'Shifting Wall',
    body: 'Amber walls slide every cycle — watch the top bar!',
    accent: '#FFD129',
  },
  chalk_marker: {
    title: 'Chalk Marker',
    body: 'Drop glowing markers with B (or MARK) to track dead ends.',
    accent: '#34D399',
  },
  turntable: {
    title: 'Turntable Lever',
    body: 'Hit the lever pad to rotate the 3×3 room 90°.',
    accent: '#FFD129',
  },
  mirage_wall: {
    title: 'Mirage Wall',
    body: 'Shimmering purple seams are shortcuts — roll right through!',
    accent: '#C084FC',
  },
  block_lock: {
    title: 'Block Lock',
    body: 'Push the golden cube onto the teal plate to lock walls open.',
    accent: '#14B8A6',
  },
  timed_gate: {
    title: 'Timed Gate',
    body: 'Step on the orange pad, then dash through before time runs out!',
    accent: '#F97316',
  },
  secret_lever: {
    title: 'Secret Lever',
    body: 'Roll up or tap USE to pull the lever and open a shortcut.',
    accent: '#34D399',
  },
  echo_recorder: {
    title: 'Echo Clone',
    body: 'Tap ECHO (or E) to record 6s — your golden clone holds plates & gates!',
    accent: '#FFD129',
  },
  warden_stealth: {
    title: 'Labyrinth Warden',
    body: 'Rolling is quiet. Dashing draws its sweeping spotlight — drop a Bell [Q]!',
    accent: '#FF4D6D',
  },
  decoy_bell: {
    title: 'Decoy Bell',
    body: 'Ringing bell lures patrolling Wardens away from key corridors.',
    accent: '#38BDF8',
  },
  portal_arch: {
    title: 'Portal Arch',
    body: 'Matching rune frames link wings — walk straight through to warp!',
    accent: '#2DD4BF',
  },
  sky_bridge: {
    title: 'Glass Sky-Bridge',
    body: 'Look down through the glass deck to watch walls shifting below!',
    accent: '#A5B4FC',
  },
};

export const HINT_STUCK_THRESHOLD_SEC = 45;

export interface MazeMapRecord {
  stars: number;
  bestTime: number;
  bestSeed: number;
}

export interface MazeSaveData {
  highestUnlocked: number; // 0..4
  records: Partial<Record<MazeMapId, MazeMapRecord>>;
  muted: boolean;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  qualityMode: 'high' | 'low';
  textureTheme: MazeTextureTheme;
  headBob: boolean;
  cameraMode: MazeCameraMode;
  hasSeenControls: boolean;
  seenTips: MazeTipId[];
  showPbGhost: boolean;
  pbGhosts: Partial<Record<MazeMapId, GhostSample[]>>;
  dailyLastDate: string | null;
  dailyStreak: number;
  dailyBestDate: string | null;
  dailyBestTime: number | null;
}

export const MAZE_SAVE_KEY = 'toybox_maze_save_v1';

export function createDefaultMazeSave(): MazeSaveData {
  return {
    highestUnlocked: 0,
    records: {},
    muted: false,
    sfxEnabled: true,
    sfxVolume: 0.85,
    qualityMode: 'high',
    textureTheme: 'toybox',
    headBob: true,
    cameraMode: 'fpp',
    hasSeenControls: false,
    seenTips: [],
    showPbGhost: true,
    pbGhosts: {},
    dailyLastDate: null,
    dailyStreak: 0,
    dailyBestDate: null,
    dailyBestTime: null,
  };
}

export function loadMazeSave(): MazeSaveData {
  try {
    const raw = window.localStorage.getItem(MAZE_SAVE_KEY);
    if (!raw) return createDefaultMazeSave();
    const parsed = JSON.parse(raw) as Partial<MazeSaveData>;
    const rawVol = typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume) ? parsed.sfxVolume : 0.85;
    return {
      highestUnlocked: Math.max(0, Math.min(MAZE_MAPS.length - 1, Number(parsed.highestUnlocked ?? 0))),
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      muted: Boolean(parsed.muted),
      sfxEnabled: parsed.sfxEnabled !== false,
      sfxVolume: Math.max(0, Math.min(1, rawVol)),
      qualityMode: parsed.qualityMode === 'low' ? 'low' : 'high',
      textureTheme: normalizeMazeTextureTheme(parsed.textureTheme),
      headBob: parsed.headBob !== false,
      cameraMode: parsed.cameraMode === 'tpp' ? 'tpp' : 'fpp',
      hasSeenControls: Boolean(parsed.hasSeenControls),
      seenTips: Array.isArray(parsed.seenTips) ? (parsed.seenTips as MazeTipId[]) : [],
      showPbGhost: parsed.showPbGhost !== false,
      pbGhosts: parsed.pbGhosts && typeof parsed.pbGhosts === 'object' ? parsed.pbGhosts : {},
      dailyLastDate: typeof parsed.dailyLastDate === 'string' ? parsed.dailyLastDate : null,
      dailyStreak: Number.isFinite(parsed.dailyStreak) ? Math.max(0, Number(parsed.dailyStreak)) : 0,
      dailyBestDate: typeof parsed.dailyBestDate === 'string' ? parsed.dailyBestDate : null,
      dailyBestTime: typeof parsed.dailyBestTime === 'number' && Number.isFinite(parsed.dailyBestTime) ? parsed.dailyBestTime : null,
    };
  } catch {
    return createDefaultMazeSave();
  }
}

export function persistMazeSave(save: MazeSaveData): void {
  try {
    window.localStorage.setItem(MAZE_SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

/** Pure helper: computes effective SFX gain (0 when muted, SFX off, or volume 0). */
export function computeEffectiveSfxGain(muted: boolean, sfxEnabled: boolean, sfxVolume: number): number {
  if (muted || !sfxEnabled) return 0;
  if (!Number.isFinite(sfxVolume)) return 0;
  return Math.max(0, Math.min(1, sfxVolume));
}

/** Pure helper: formats a crisp switch/objective callout badge like "SWITCH ACTIVATED · 2 / 4". */
export function formatSwitchCallout(label: string, activated: number, total: number): string {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeAct = Math.max(0, Math.min(safeTotal, Math.floor(activated)));
  return `${label.toUpperCase()} · ${safeAct} / ${safeTotal}`;
}

/** Pure helper: returns true when HINT should pulse gold after 45s+ without objective progress. */
export function shouldPulseHintButton(
  secSinceProgress: number,
  hintsRemaining: number,
  fireflyActive: boolean,
): boolean {
  if (hintsRemaining <= 0 || fireflyActive) return false;
  return secSinceProgress >= HINT_STUCK_THRESHOLD_SEC;
}

export function formatMazeTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function formatMazeStars(stars: number): string {
  const n = Math.max(0, Math.min(3, Math.floor(stars)));
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}
