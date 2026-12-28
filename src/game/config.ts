export const COLORS = {
  CORAL: 0xff6b6b,
  YELLOW: 0xffd93d,
  SKY: 0x4da8e0,
  MINT: 0x6bcb77,
  PURPLE: 0x9b5de5,
  ORANGE: 0xff9f43,
  PINK: 0xff8fbd,
  CREAM: 0xfdf5e3,
  WOOD: 0xdca56c,
  WOOD_DARK: 0xa67042,
  WOOD_LIGHT: 0xf0cfa0,
  DARK: 0x333847,
  GOLD: 0xffd129,
  TEAL: 0x3dc7bf,
  TEDDY: 0xc2804d,
  TEDDY_LIGHT: 0xebc294,
  CARDBOARD: 0xc89a64,
  CARDBOARD_DARK: 0x9e7140,
  ERASER_PINK: 0xf48fb1,
  ERASER_BLUE: 0x5c9ce6,
  BEAN_LAVENDER: 0xb695f0,
  BEAN_PEACH: 0xffb38a,
  BEAN_SAGE: 0x8fd6a5,
  WALL_WARM: 0xfff3d9,
  SKY_FOG: 0xe6f1f8,
  SUN_WARM: 0xffe8b0,
  MAGNET_RED: 0xe63946,
  ROBOT_SILVER: 0xc9d6df,
  ROOMBA_SLATE: 0x3b4252,
} as const;

export const PALETTE = [
  COLORS.CORAL,
  COLORS.YELLOW,
  COLORS.SKY,
  COLORS.MINT,
  COLORS.PURPLE,
  COLORS.ORANGE,
  COLORS.PINK,
  COLORS.TEAL,
] as const;

export type ZoneId = 'hub' | 'loft' | 'nook' | 'craft' | 'bay';

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  accentHex: string;
  mapTint: string;
}

export const ZONE_META: Record<ZoneId, ZoneMeta> = {
  hub: {
    id: 'hub',
    name: 'CENTRAL PLAYMAT HUB',
    subtitle: 'Train Loop & Starter Trail',
    accentHex: '#FF6B6B',
    mapTint: 'rgba(255, 143, 189, 0.34)',
  },
  loft: {
    id: 'loft',
    name: 'LOFT PLAY TABLE',
    subtitle: 'Ramps, Toy Slides & Jumbo Toys',
    accentHex: '#4DA8E0',
    mapTint: 'rgba(77, 168, 224, 0.28)',
  },
  nook: {
    id: 'nook',
    name: 'READING NOOK ALCOVE',
    subtitle: 'Cozy Beanbags & Starter Clusters',
    accentHex: '#9B5DE5',
    mapTint: 'rgba(155, 93, 229, 0.24)',
  },
  craft: {
    id: 'craft',
    name: 'CRAFT DESK CORNER',
    subtitle: 'Toy Chest Overflow & Bonus Stars',
    accentHex: '#FF9F43',
    mapTint: 'rgba(255, 159, 67, 0.26)',
  },
  bay: {
    id: 'bay',
    name: 'SUNLIT WINDOW BAY',
    subtitle: 'Cardboard Fort · Smash or Dash!',
    accentHex: '#6BCB77',
    mapTint: 'rgba(255, 217, 61, 0.28)',
  },
};

export type GameModeId = 'classic' | 'endless' | 'timetrial' | 'zen' | 'daily' | 'tinygiant';

export interface GameModeMeta {
  id: GameModeId;
  name: string;
  short: string;
  color: string;
  desc: string;
  badge: string;
}

export const GAME_MODES: GameModeMeta[] = [
  {
    id: 'classic',
    name: 'CLASSIC',
    short: 'Classic',
    color: '#6BCB77',
    desc: 'Roll up the target % of toys across all 5 sunlit zones!',
    badge: '5 TIERS',
  },
  {
    id: 'endless',
    name: 'ENDLESS MESS',
    short: 'Endless',
    color: '#FF9F43',
    desc: 'Toys continuously rain from the toybox — grow room-filling MEGA!',
    badge: '∞ SPILL',
  },
  {
    id: 'timetrial',
    name: 'TIME TRIAL',
    short: 'Time Trial',
    color: '#FF6B6B',
    desc: 'Beat the countdown! Tier-Ups add +10s. Race your PB Ghost!',
    badge: 'GHOST',
  },
  {
    id: 'zen',
    name: 'ZEN ROLL',
    short: 'Zen',
    color: '#3DC7BF',
    desc: 'No timer, no hazards — just cozy infinite rolling fun.',
    badge: 'CHILL',
  },
  {
    id: 'daily',
    name: 'DAILY 90s',
    short: 'Daily 90s',
    color: '#9B5DE5',
    desc: 'Seeded 90-second Time Attack! Same room layout all day.',
    badge: 'SEEDED',
  },
  {
    id: 'tinygiant',
    name: 'TINY GIANT',
    short: 'Tiny Giant',
    color: '#4DA8E0',
    desc: 'Start marble-tiny! Reach Jumbo Tier in under 60 seconds.',
    badge: '<60s',
  },
];

export interface DifficultyPreset {
  id: string;
  name: string;
  color: string;
  desc: string;
  arenaSize: number;
  smallCount: number;
  mediumCount: number;
  largeCount: number;
  growthMult: number;
  targetPct: number;
  bumperCount: number;
  bumperActive: boolean;
  topCooldown: number;
  topSpeedMult: number;
  topDropInterval: number;
  timeTrialStart: number;
  hasRoomba: boolean;
  robotCount: number;
  rcCount: number;
}

export const DIFFICULTIES: DifficultyPreset[] = [
  {
    id: 'easy',
    name: 'EASY',
    color: '#6BCB77',
    desc: 'Cozy room, generous starters & fast growth — 80% to win!',
    arenaSize: 28,
    smallCount: 38,
    mediumCount: 19,
    largeCount: 11,
    growthMult: 1.28,
    targetPct: 0.8,
    bumperCount: 0,
    bumperActive: false,
    topCooldown: 14.0,
    topSpeedMult: 1.0,
    topDropInterval: 2.4,
    timeTrialStart: 95,
    hasRoomba: false,
    robotCount: 0,
    rcCount: 1,
  },
  {
    id: 'normal',
    name: 'NORMAL',
    color: '#4DA8E0',
    desc: 'Balanced 5-zone playroom with ramps, slides & fort — 90% to win!',
    arenaSize: 34,
    smallCount: 40,
    mediumCount: 24,
    largeCount: 14,
    growthMult: 1.05,
    targetPct: 0.9,
    bumperCount: 1,
    bumperActive: false,
    topCooldown: 12.0,
    topSpeedMult: 1.0,
    topDropInterval: 2.4,
    timeTrialStart: 85,
    hasRoomba: false,
    robotCount: 1,
    rcCount: 1,
  },
  {
    id: 'medium',
    name: 'MEDIUM',
    color: '#FF9F43',
    desc: 'Larger playroom, wind-up patrols & bumpers — 92% to win!',
    arenaSize: 38,
    smallCount: 42,
    mediumCount: 28,
    largeCount: 16,
    growthMult: 0.95,
    targetPct: 0.92,
    bumperCount: 4,
    bumperActive: false,
    topCooldown: 10.5,
    topSpeedMult: 1.15,
    topDropInterval: 2.2,
    timeTrialStart: 80,
    hasRoomba: false,
    robotCount: 1,
    rcCount: 2,
  },
  {
    id: 'hard',
    name: 'HARD',
    color: '#FF6B6B',
    desc: 'Expansive room, Roomba sweeper & zippy patrols — 95% to win!',
    arenaSize: 44,
    smallCount: 36,
    mediumCount: 30,
    largeCount: 20,
    growthMult: 0.9,
    targetPct: 0.95,
    bumperCount: 6,
    bumperActive: false,
    topCooldown: 8.5,
    topSpeedMult: 1.4,
    topDropInterval: 2.0,
    timeTrialStart: 75,
    hasRoomba: true,
    robotCount: 2,
    rcCount: 2,
  } as DifficultyPreset,
  {
    id: 'impossible',
    name: 'IMPOSSIBLE',
    color: '#9B5DE5',
    desc: 'Grand playroom, Roomba, roaming bumpers & mayhem — 98% to win!',
    arenaSize: 50,
    smallCount: 32,
    mediumCount: 32,
    largeCount: 24,
    growthMult: 0.92,
    targetPct: 0.98,
    bumperCount: 8,
    bumperActive: true,
    topCooldown: 7.0,
    topSpeedMult: 1.65,
    topDropInterval: 1.8,
    timeTrialStart: 75,
    hasRoomba: true,
    robotCount: 2,
    rcCount: 3,
  },
];

export interface CameraMode {
  id: string;
  short: string;
  toast: string;
  dist: number;
  pitch: number;
}

export const CAMERA_MODES: CameraMode[] = [
  { id: 'classic', short: 'Classic', toast: 'CAMERA: CLASSIC', dist: 8.8, pitch: 0.56 },
  { id: 'low', short: 'Low', toast: 'CAMERA: LOW ACTION', dist: 6.6, pitch: 0.32 },
  { id: 'top', short: 'Top-Down', toast: 'CAMERA: TOP-DOWN', dist: 14.2, pitch: 1.24 },
  { id: 'wide', short: 'Wide', toast: 'CAMERA: WIDE VIEW', dist: 13.0, pitch: 0.62 },
];

export type ToyType =
  | 'alphabet_cube'
  | 'marble'
  | 'toy_ring'
  | 'gold_star'
  | 'toy_car'
  | 'rubber_duck'
  | 'stacking_cones'
  | 'mini_crayon'
  | 'castle_block'
  | 'toy_train'
  | 'beach_ball'
  | 'teddy_block'
  | 'spinning_top'
  | 'magnet_pickup'
  | 'wind_up_robot'
  | 'rc_car'
  | 'roomba';

export const TIER1_TYPES: ToyType[] = ['alphabet_cube', 'marble', 'toy_ring', 'gold_star'];
export const TIER2_TYPES: ToyType[] = ['toy_car', 'rubber_duck', 'stacking_cones', 'mini_crayon'];
export const TIER3_TYPES: ToyType[] = ['castle_block', 'toy_train', 'beach_ball', 'teddy_block'];

export type BallSkinId = 'classic' | 'soccer' | 'disco' | 'candy' | 'galaxy' | 'lego';

export interface BallSkinMeta {
  id: BallSkinId;
  name: string;
  accent: string;
  unlockStars: number;
  coinCost: number;
  desc: string;
}

export const BALL_SKINS: BallSkinMeta[] = [
  { id: 'classic', name: 'Classic Toy', accent: '#FF6B6B', unlockStars: 0, coinCost: 0, desc: 'Glossy red, yellow & sky play ball.' },
  { id: 'soccer', name: 'Soccer Ball', accent: '#333847', unlockStars: 2, coinCost: 30, desc: 'Crisp hex-panel match ball.' },
  { id: 'candy', name: 'Candy Swirl', accent: '#FF8FBD', unlockStars: 4, coinCost: 45, desc: 'Sweet pastel peppermint spiral.' },
  { id: 'lego', name: 'Brick Stud', accent: '#FFD93D', unlockStars: 6, coinCost: 60, desc: 'Snap-stud glossy toy brick ball.' },
  { id: 'disco', name: 'Disco Mirror', accent: '#3DC7BF', unlockStars: 8, coinCost: 80, desc: 'Mirrored tiles that emit sparkles!' },
  { id: 'galaxy', name: 'Galaxy Marble', accent: '#9B5DE5', unlockStars: 12, coinCost: 110, desc: 'Swirling cosmic nebula glass.' },
];

export type TrailId = 'classic' | 'rainbow' | 'bubbles' | 'stardust' | 'confetti' | 'neon';

export interface TrailMeta {
  id: TrailId;
  name: string;
  accent: string;
  unlockStars: number;
  coinCost: number;
  desc: string;
}

export const ROLL_TRAILS: TrailMeta[] = [
  { id: 'classic', name: 'Sun Dust', accent: '#E6B87A', unlockStars: 0, coinCost: 0, desc: 'Warm playroom dust puffs.' },
  { id: 'rainbow', name: 'Rainbow Ribbon', accent: '#FF6B6B', unlockStars: 2, coinCost: 35, desc: 'Vibrant rainbow wake sparks.' },
  { id: 'bubbles', name: 'Soap Bubbles', accent: '#4DA8E0', unlockStars: 4, coinCost: 45, desc: 'Floating iridescent bubble trail.' },
  { id: 'stardust', name: 'Golden Star Dust', accent: '#FFD129', unlockStars: 6, coinCost: 60, desc: 'Shimmering golden star specks.' },
  { id: 'confetti', name: 'Confetti Wake', accent: '#6BCB77', unlockStars: 8, coinCost: 75, desc: 'Party confetti tumbling behind you.' },
  { id: 'neon', name: 'Neon Speed Lines', accent: '#9B5DE5', unlockStars: 10, coinCost: 95, desc: 'Electric streaks during Dash & Fever.' },
];

export interface StickerEntry {
  id: string;
  name: string;
  tier: number;
  color: string;
  hint: string;
}

export const STICKER_ENTRIES: StickerEntry[] = [
  { id: 'alphabet_cube', name: 'ABC Cube', tier: 1, color: '#FF9F43', hint: 'Found everywhere on the hub mat.' },
  { id: 'marble', name: 'Swirl Marble', tier: 1, color: '#4DA8E0', hint: 'Rolls near the toy chest & nook.' },
  { id: 'toy_ring', name: 'Stack Ring', tier: 1, color: '#FF8FBD', hint: 'Bright starter ring on the floor.' },
  { id: 'gold_star', name: 'Gold Star', tier: 1, color: '#FFD129', hint: 'Slides, behind erasers & Spinning Top.' },
  { id: 'toy_car', name: 'Toy Car', tier: 2, color: '#FF6B6B', hint: 'Cruises around hub & loft.' },
  { id: 'rubber_duck', name: 'Rubber Duck', tier: 2, color: '#FFD93D', hint: 'Squeaky yellow friend.' },
  { id: 'stacking_cones', name: 'Ring Cone', tier: 2, color: '#9B5DE5', hint: 'Tier 2 stackable tower.' },
  { id: 'mini_crayon', name: 'Mini Crayon', tier: 2, color: '#3DC7BF', hint: 'Scattered near Craft Desk.' },
  { id: 'castle_block', name: 'Castle Block', tier: 3, color: '#DCA56C', hint: 'Up on the Loft Play Table.' },
  { id: 'toy_train', name: 'Toy Engine', tier: 3, color: '#4DA8E0', hint: 'Jumbo wooden locomotive.' },
  { id: 'beach_ball', name: 'Beach Ball', tier: 3, color: '#FF6B6B', hint: 'Big glossy loft toy.' },
  { id: 'teddy_block', name: 'Teddy Bear', tier: 3, color: '#C2804D', hint: 'Soft felt plushie friend.' },
  { id: 'spinning_top', name: 'Spinning Top', tier: 3, color: '#9B5DE5', hint: 'Drops bonus stars during its event!' },
  { id: 'magnet_pickup', name: 'Magnet Rush', tier: 1, color: '#E63946', hint: '6 seconds of magnetic toy suction!' },
  { id: 'wind_up_robot', name: 'Wind-Up Robot', tier: 2, color: '#8EA2B5', hint: 'Patrols zones — roll up at Tier 2+!' },
  { id: 'rc_car', name: 'RC Racer', tier: 2, color: '#FF6B6B', hint: 'Zooms around — outgrow to catch!' },
  { id: 'roomba', name: 'Mini Sweeper', tier: 3, color: '#3B4252', hint: 'Hard & Impossible — roll at Tier 3+!' },
  { id: 'landmark_train', name: 'Track Train', tier: 4, color: '#4DA8E0', hint: 'The live oval train! Roll at Tier 3+.' },
  { id: 'landmark_chest', name: 'Toy Chest', tier: 4, color: '#A67042', hint: 'Mega Tier 4 landmark takeover!' },
  { id: 'landmark_beanbag', name: 'Beanbag Chair', tier: 4, color: '#B695F0', hint: 'Mega Tier 4 Reading Nook plush.' },
];

export type MissionId =
  | 'combo_10'
  | 'combo_15'
  | 'roll_train'
  | 'no_hint'
  | 'smash_fort'
  | 'magnet_used'
  | 'fever_twice'
  | 'reach_mega'
  | 'catch_rc';

export interface MissionDef {
  id: MissionId;
  title: string;
  target: number;
  rewardCoins: number;
}

export const MISSIONS_POOL: MissionDef[] = [
  { id: 'combo_10', title: 'Hit a 10× Combo', target: 10, rewardCoins: 25 },
  { id: 'combo_15', title: 'Hit a 15× Combo', target: 15, rewardCoins: 40 },
  { id: 'roll_train', title: 'Roll up a Train Car', target: 1, rewardCoins: 35 },
  { id: 'no_hint', title: 'Clear without a Hint', target: 1, rewardCoins: 30 },
  { id: 'smash_fort', title: 'Smash the Cardboard Fort', target: 1, rewardCoins: 20 },
  { id: 'magnet_used', title: 'Trigger Magnet Rush', target: 1, rewardCoins: 20 },
  { id: 'fever_twice', title: 'Trigger Fever Mode 2×', target: 2, rewardCoins: 35 },
  { id: 'reach_mega', title: 'Reach Tier 4 MEGA', target: 1, rewardCoins: 45 },
  { id: 'catch_rc', title: 'Roll up a Wind-Up or RC Toy', target: 1, rewardCoins: 30 },
];

export const TIER2_RADIUS = 0.84;
export const TIER3_RADIUS = 1.28;
export const TIER4_RADIUS = 1.82;
export const START_RADIUS = 0.55;
export const TINY_START_RADIUS = 0.36;
export const MAX_RADIUS = 2.65;
export const ENDLESS_MAX_RADIUS = 3.4;

export const SAVE_KEY = 'toybox_save_v3';
export const LEGACY_SAVE_KEY = 'toybox_records_v1';
export const MAX_HINTS = 3;
export const COMBO_WINDOW = 3.6;
export const MAGNET_DURATION = 6.0;
export const FEVER_DURATION = 7.5;
export const OVERFLOW_DURATION = 10.0;
export const CAPSULE_COST = 35;

export interface SavedRecord {
  stars: number;
  bestTime: number;
  bestRank?: 'S+' | 'S' | 'A' | 'B';
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  r: number;
}

export interface MissionState {
  id: MissionId;
  progress: number;
  completed: boolean;
}

export interface SaveData {
  records: Record<string, SavedRecord>;
  coins: number;
  totalStars: number;
  unlockedSkins: BallSkinId[];
  unlockedTrails: TrailId[];
  selectedSkin: BallSkinId;
  selectedTrail: TrailId;
  discoveredToys: string[];
  goldenToys: string[];
  missionsDay: string;
  missions: MissionState[];
  dailyBestTime: number | null;
  tinyGiantBestTime: number | null;
  endlessBestSize: number;
  timeTrialGhost: GhostSample[];
  timeTrialBestTime: number | null;
  capsulesOpened: number;
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';
export type RankGrade = 'S+' | 'S' | 'A' | 'B';
