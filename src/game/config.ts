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
  FROG_GREEN: 0x56c76c,
  MOUSE_GRAY: 0xa6b0be,
  BUTTER_YELLOW: 0xffe678,
  SOAP_AQUA: 0x9be7ff,
  IRON_STEEL: 0x6c7a89,
  SAND_TAN: 0xeed19a,
  TWILIGHT_BG: 0x262f52,
  COOKIE_BROWN: 0xc28b51,
  DINO_GREEN: 0x4db87e,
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

/* ================= PLAYROOM STAGES (5 Multi-Room Puzzle Worlds) ================= */
export type StageId =
  | 'playroom'
  | 'blanket_fort'
  | 'sandbox_patio'
  | 'kitchen_counter'
  | 'attic_clockwork';

export interface StageMeta {
  id: StageId;
  name: string;
  short: string;
  desc: string;
  accent: string;
  unlockStars: number;
  bossName: string;
  bossHp: number;
  defaultTimeOfDay: TimeOfDayId;
  floorHex: number;
  fogHex: number;
}

export const STAGES: StageMeta[] = [
  {
    id: 'playroom',
    name: 'Sunlit Playroom',
    short: 'Playroom',
    desc: 'Classic honey wood floor, book ramps, train loop, and toy chest.',
    accent: '#FF9F43',
    unlockStars: 0,
    bossName: 'Giant Wooden Tower',
    bossHp: 3,
    defaultTimeOfDay: 'morning',
    floorHex: 0xd4a468,
    fogHex: 0xe6f1f8,
  },
  {
    id: 'blanket_fort',
    name: 'Bedtime Blanket Fort',
    short: 'Blanket Fort',
    desc: 'Twilight fairy lights, pillow trampolines, and glow-in-the-dark stars.',
    accent: '#9B5DE5',
    unlockStars: 0,
    bossName: 'Plush Dino',
    bossHp: 3,
    defaultTimeOfDay: 'starlight',
    floorHex: 0x4b5185,
    fogHex: 0x262f52,
  },
  {
    id: 'sandbox_patio',
    name: 'Backyard Sandbox & Patio',
    short: 'Backyard',
    desc: 'Sunny deck planks, soft sandy center, water chutes & beach toys.',
    accent: '#3DC7BF',
    unlockStars: 0,
    bossName: 'Wind-Up Mecha Robot',
    bossHp: 4,
    defaultTimeOfDay: 'golden',
    floorHex: 0xc99c6d,
    fogHex: 0xcfe9ff,
  },
  {
    id: 'kitchen_counter',
    name: 'Giant Kitchen Counter',
    short: 'Kitchen',
    desc: 'Butter-drift chutes, pantry shrink tunnels & rolling-pin timing lanes.',
    accent: '#FF6B6B',
    unlockStars: 0,
    bossName: 'Mega Cookie Jar',
    bossHp: 4,
    defaultTimeOfDay: 'morning',
    floorHex: 0xf4efe6,
    fogHex: 0xf7f2e8,
  },
  {
    id: 'attic_clockwork',
    name: 'Grand Attic Clockwork',
    short: 'Clockwork',
    desc: 'Interlocking rotating wooden gears, Roomba herding & 3-switch Core.',
    accent: '#D99B00',
    unlockStars: 0,
    bossName: 'Master Clockwork Core',
    bossHp: 4,
    defaultTimeOfDay: 'golden',
    floorHex: 0x8a6443,
    fogHex: 0x2e2940,
  },
];

export type PuzzleKeyColor = 'red' | 'blue' | 'mint' | 'gold';

export const PUZZLE_KEY_COLORS: Record<
  PuzzleKeyColor,
  { hex: number; css: string; label: string }
> = {
  red: { hex: 0xff5a5f, css: '#FF5A5F', label: 'Red Key' },
  blue: { hex: 0x3b82f6, css: '#3B82F6', label: 'Blue Key' },
  mint: { hex: 0x2dd4bf, css: '#2DD4BF', label: 'Mint Key' },
  gold: { hex: 0xffd129, css: '#FFD129', label: 'Gold Key' },
};

/* ================= TIME OF DAY & SEASONAL THEMES ================= */
export type TimeOfDayId = 'morning' | 'golden' | 'rainy' | 'starlight';
export type TimeOfDayPref = TimeOfDayId | 'auto';

export interface TimeOfDayMeta {
  id: TimeOfDayId;
  name: string;
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  lampIntensity: number;
  exposure: number;
}

export const TIME_OF_DAY_META: Record<TimeOfDayId, TimeOfDayMeta> = {
  morning: {
    id: 'morning',
    name: 'Morning Sunshine',
    bgHex: 0xe6f1f8,
    fogHex: 0xe6f1f8,
    fogDensity: 0.011,
    sunColor: 0xffdea0,
    sunIntensity: 1.15,
    hemiSky: 0xa6d2ff,
    hemiGround: 0xb87c45,
    hemiIntensity: 0.44,
    lampIntensity: 10,
    exposure: 0.9,
  },
  golden: {
    id: 'golden',
    name: 'Golden Hour',
    bgHex: 0xf8d9b0,
    fogHex: 0xf4cfa0,
    fogDensity: 0.012,
    sunColor: 0xffa652,
    sunIntensity: 1.32,
    hemiSky: 0xffcba0,
    hemiGround: 0x8f562e,
    hemiIntensity: 0.42,
    lampIntensity: 18,
    exposure: 0.92,
  },
  rainy: {
    id: 'rainy',
    name: 'Rainy Afternoon',
    bgHex: 0x9bb2c9,
    fogHex: 0x93abc2,
    fogDensity: 0.015,
    sunColor: 0xc2d8ee,
    sunIntensity: 0.65,
    hemiSky: 0x8fb0d0,
    hemiGround: 0x5d6b7c,
    hemiIntensity: 0.56,
    lampIntensity: 26,
    exposure: 0.86,
  },
  starlight: {
    id: 'starlight',
    name: 'Starlight Lamp',
    bgHex: 0x202744,
    fogHex: 0x1e2540,
    fogDensity: 0.015,
    sunColor: 0x8fa8ff,
    sunIntensity: 0.45,
    hemiSky: 0x4b5b9e,
    hemiGround: 0x2c2440,
    hemiIntensity: 0.42,
    lampIntensity: 42,
    exposure: 1.0,
  },
};

export type SeasonId = 'classic' | 'winter' | 'lantern' | 'spooky';

export interface SeasonMeta {
  id: SeasonId;
  name: string;
  accent: string;
  desc: string;
}

export const SEASON_META: SeasonMeta[] = [
  { id: 'classic', name: 'Classic Playroom', accent: '#FF9F43', desc: 'Original sunlit room accents.' },
  { id: 'winter', name: 'Winter Snow-Globe', accent: '#4DA8E0', desc: 'Falling snowflakes & candy-cane stripes.' },
  { id: 'lantern', name: 'Lantern Festival', accent: '#FFD129', desc: 'Warm paper lanterns & golden glow.' },
  { id: 'spooky', name: 'Spooky Attic', accent: '#9B5DE5', desc: 'Friendly glowing jack-o-lanterns.' },
];

/* ================= BALL FORM EVOLUTIONS ================= */
export type BallFormId = 'none' | 'turbo_car' | 'spring_ball' | 'bubble_soap' | 'iron_marble';

export interface BallFormMeta {
  id: Exclude<BallFormId, 'none'>;
  name: string;
  short: string;
  color: string;
  hex: number;
  duration: number;
  desc: string;
}

export const BALL_FORM_META: Record<Exclude<BallFormId, 'none'>, BallFormMeta> = {
  turbo_car: {
    id: 'turbo_car',
    name: 'Turbo Car Form',
    short: 'Turbo Car',
    color: '#FF6B6B',
    hex: 0xff6b6b,
    duration: 12,
    desc: '+35% speed, exhaust jets & crisp wall bounces!',
  },
  spring_ball: {
    id: 'spring_ball',
    name: 'Spring Ball Form',
    short: 'Spring Ball',
    color: '#6BCB77',
    hex: 0x6bcb77,
    duration: 12,
    desc: 'Double-height jumps & ground-slam shockwaves!',
  },
  bubble_soap: {
    id: 'bubble_soap',
    name: 'Bubble Soap Form',
    short: 'Bubble Soap',
    color: '#4DA8E0',
    hex: 0x9be7ff,
    duration: 12,
    desc: 'Low-gravity glide & traps nearby small toys!',
  },
  iron_marble: {
    id: 'iron_marble',
    name: 'Heavy Iron Form',
    short: 'Iron Marble',
    color: '#6C7A89',
    hex: 0x6c7a89,
    duration: 12,
    desc: 'Smashes straight through bumpers & forts!',
  },
};

/* ================= DAILY MUTATOR WHEEL ================= */
export type MutatorId =
  | 'none'
  | 'low_gravity'
  | 'tiny_world'
  | 'turbo_everything'
  | 'bumper_madness'
  | 'golden_rain'
  | 'mirror_controls';

export interface MutatorMeta {
  id: MutatorId;
  name: string;
  short: string;
  color: string;
  coinMult: number;
  desc: string;
}

export const MUTATORS: MutatorMeta[] = [
  { id: 'none', name: 'Standard Rules', short: 'Normal', color: '#6BCB77', coinMult: 1, desc: 'Classic balanced playroom rules.' },
  { id: 'low_gravity', name: 'Low Gravity', short: 'Low-G', color: '#4DA8E0', coinMult: 1.4, desc: 'Floaty mega-jumps and soaring slides!' },
  { id: 'tiny_world', name: 'Tiny World', short: 'Tiny', color: '#FF8FBD', coinMult: 1.5, desc: 'Start extra small with double-speed growth!' },
  { id: 'turbo_everything', name: 'Turbo Everything', short: 'Turbo', color: '#FF6B6B', coinMult: 1.5, desc: '+30% roll speed and zippier patrols!' },
  { id: 'bumper_madness', name: 'Bumper Madness', short: 'Bumpers', color: '#FF9F43', coinMult: 1.6, desc: 'Extra roaming bouncy bumpers everywhere!' },
  { id: 'golden_rain', name: 'Golden Rain', short: 'Gold Rain', color: '#FFD129', coinMult: 1.8, desc: 'Bonus gold stars periodically rain down!' },
  { id: 'mirror_controls', name: 'Mirror Controls', short: 'Mirror', color: '#9B5DE5', coinMult: 2.0, desc: 'Flipped left/right steering for 2× coins!' },
];

/* ================= 8-LEVEL STORY CAMPAIGN ================= */
export interface CampaignLevelDef {
  level: number;
  title: string;
  objective: string;
  stage: StageId;
  diffIdx: number;
  timeOfDay: TimeOfDayId;
  targetPct: number;
  timeLimit: number | null;
  bossEnabled: boolean;
  dominoCount: number;
  specialGoal?: 'train_heist' | 'fort_rescue' | 'domino_cascade' | 'roomba_showdown' | 'kitchen_drift' | 'grand_finale';
}

export const CAMPAIGN_LEVELS: CampaignLevelDef[] = [
  {
    level: 1,
    title: 'First Roll',
    objective: 'Explore the 52×52 expanded hub, hit 82%, and build your first combo!',
    stage: 'playroom',
    diffIdx: 0,
    timeOfDay: 'morning',
    targetPct: 0.82,
    timeLimit: null,
    bossEnabled: false,
    dominoCount: 16,
  },
  {
    level: 2,
    title: 'Book Ramp Rally',
    objective: 'Scale the giant loft ramps, slide both chutes, and reach 88%.',
    stage: 'playroom',
    diffIdx: 1,
    timeOfDay: 'golden',
    targetPct: 0.88,
    timeLimit: 155,
    bossEnabled: true,
    dominoCount: 22,
  },
  {
    level: 3,
    title: 'Train Heist',
    objective: 'Outgrow and roll up the speedy train cars on the 64×64 hub!',
    stage: 'playroom',
    diffIdx: 1,
    timeOfDay: 'morning',
    targetPct: 0.86,
    timeLimit: 145,
    bossEnabled: false,
    dominoCount: 16,
    specialGoal: 'train_heist',
  },
  {
    level: 4,
    title: 'Blanket Fort Rescue',
    objective: 'Cross the 76×76 twilight room and gather stars past 2 Roombas!',
    stage: 'blanket_fort',
    diffIdx: 2,
    timeOfDay: 'starlight',
    targetPct: 0.9,
    timeLimit: 175,
    bossEnabled: true,
    dominoCount: 22,
    specialGoal: 'fort_rescue',
  },
  {
    level: 5,
    title: 'Domino Cascade',
    objective: 'Topple the 50-domino mega chain reaction & crack the giant chest!',
    stage: 'playroom',
    diffIdx: 2,
    timeOfDay: 'golden',
    targetPct: 0.88,
    timeLimit: 165,
    bossEnabled: true,
    dominoCount: 50,
    specialGoal: 'domino_cascade',
  },
  {
    level: 6,
    title: 'Roomba Showdown',
    objective: 'Out-collect 3 aggressive Roombas across the huge 90×90 patio!',
    stage: 'sandbox_patio',
    diffIdx: 3,
    timeOfDay: 'rainy',
    targetPct: 0.93,
    timeLimit: 185,
    bossEnabled: true,
    dominoCount: 24,
    specialGoal: 'roomba_showdown',
  },
  {
    level: 7,
    title: 'Kitchen Chaos Drift',
    objective: 'Master butter drift lanes on the 90×90 counter & topple the Cookie Jar!',
    stage: 'kitchen_counter',
    diffIdx: 3,
    timeOfDay: 'morning',
    targetPct: 0.93,
    timeLimit: 190,
    bossEnabled: true,
    dominoCount: 26,
    specialGoal: 'kitchen_drift',
  },
  {
    level: 8,
    title: 'Grand Mega-Toybox Finale',
    objective: 'Massive 110×110 arena! Defeat the Boss Toy & hit 96%!',
    stage: 'playroom',
    diffIdx: 4,
    timeOfDay: 'golden',
    targetPct: 0.96,
    timeLimit: 240,
    bossEnabled: true,
    dominoCount: 36,
    specialGoal: 'grand_finale',
  },
];

/* ================= MODES ================= */
export type GameModeId =
  | 'puzzle'
  | 'classic'
  | 'endless'
  | 'timetrial'
  | 'zen'
  | 'daily'
  | 'tinygiant'
  | 'campaign'
  | 'brawl'
  | 'multiplayer'
  | 'sandbox';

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
    id: 'puzzle',
    name: 'PUZZLE',
    short: 'Puzzle',
    color: '#3DC7BF',
    desc: 'Multi-room physics puzzles, weight plates, keys, tunnels & contraptions!',
    badge: '5 MAPS',
  },
  {
    id: 'classic',
    name: 'CLASSIC',
    short: 'Classic',
    color: '#6BCB77',
    desc: 'Roll up the target % of toys and smash the stage Boss Toy!',
    badge: 'BOSS',
  },
  {
    id: 'campaign',
    name: 'STORY CAMPAIGN',
    short: 'Story',
    color: '#FF9F43',
    desc: '8 handcrafted levels with domino cascades, heists & finale bosses.',
    badge: '8 LVL',
  },
  {
    id: 'brawl',
    name: '2P SPLIT-SCREEN',
    short: '2P Duel',
    color: '#FF6B6B',
    desc: 'Local 90s duel! P1: WASD+LShift, P2: Arrows+RShift. Bump to steal!',
    badge: '2P',
  },
  {
    id: 'multiplayer',
    name: 'ONLINE ROOM',
    short: 'Online',
    color: '#4DA8E0',
    desc: 'Host or join a 4-letter room code for Royale FFA or Co-Op Cleanup.',
    badge: '4P',
  },
  {
    id: 'sandbox',
    name: 'SANDBOX BUILDER',
    short: 'Builder',
    color: '#3DC7BF',
    desc: 'Drop springs, ramps, bumpers, magnets & fountains and share codes!',
    badge: 'EDIT',
  },
  {
    id: 'endless',
    name: 'ENDLESS MESS',
    short: 'Endless',
    color: '#F59E0B',
    desc: 'Dynamic time-of-day shifts & endless raining toys — grow MEGA!',
    badge: '∞',
  },
  {
    id: 'timetrial',
    name: 'TIME TRIAL',
    short: 'Trial',
    color: '#E63946',
    desc: 'Beat the countdown! Tier-Ups add +10s. Race your PB Ghost!',
    badge: 'GHOST',
  },
  {
    id: 'daily',
    name: 'DAILY 90s',
    short: 'Daily',
    color: '#9B5DE5',
    desc: 'Seeded 90s Time Attack! Same room layout all day worldwide.',
    badge: 'SEED',
  },
  {
    id: 'tinygiant',
    name: 'TINY GIANT',
    short: 'Tiny',
    color: '#0EA5E9',
    desc: 'Start marble-tiny! Reach Jumbo Tier in under 60 seconds.',
    badge: '<60s',
  },
  {
    id: 'zen',
    name: 'ZEN ROLL',
    short: 'Zen',
    color: '#10B981',
    desc: 'No timer, no hazards — just cozy infinite rolling fun.',
    badge: 'CHILL',
  },
];

/* ================= SANDBOX BUILDER ITEMS ================= */
export type SandboxItemKind = 'spring' | 'ramp' | 'bumper' | 'magnet' | 'fountain';

export interface SandboxItemDef {
  id: string;
  kind: SandboxItemKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export const SANDBOX_ITEMS: Array<{ kind: SandboxItemKind; label: string; color: string }> = [
  { kind: 'spring', label: 'Spring', color: '#FFD93D' },
  { kind: 'ramp', label: 'Ramp', color: '#DCA56C' },
  { kind: 'bumper', label: 'Bumper', color: '#FF6B6B' },
  { kind: 'magnet', label: 'Magnet', color: '#E63946' },
  { kind: 'fountain', label: 'Fountain', color: '#3DC7BF' },
];

/* ================= EMOTE PINGS ================= */
export type EmoteId = 'wave' | 'star' | 'laugh' | 'dash';

export const EMOTES: Array<{ id: EmoteId; symbol: string; label: string; color: string; key: string }> = [
  { id: 'wave', symbol: '👋', label: 'Wave', color: '#4DA8E0', key: '1' },
  { id: 'star', symbol: '⭐', label: 'Star', color: '#FFD129', key: '2' },
  { id: 'laugh', symbol: '😄', label: 'Laugh', color: '#6BCB77', key: '3' },
  { id: 'dash', symbol: '💨', label: 'Dash!', color: '#FF6B6B', key: '4' },
];

export const PLAYER_BADGE_COLORS = ['#FF6B6B', '#4DA8E0', '#6BCB77', '#FFD93D', '#9B5DE5', '#FF9F43'];

/* ================= DIFFICULTIES ================= */
export interface DifficultyPreset {
  id: string;
  name: string;
  color: string;
  desc: string;
  warningLabel: string;
  arenaSize: number;
  smallCount: number;
  mediumCount: number;
  largeCount: number;
  growthMult: number;
  targetPct: number;
  bumperCount: number;
  roamingBumperCount: number;
  bumperSpeed: number;
  bumperActive: boolean;
  topCooldown: number;
  topSpeedMult: number;
  topDropInterval: number;
  timeTrialStart: number;
  tierUpBonusSec: number;
  parTimeSec: number;
  hasRoomba: boolean;
  roombaCount: number;
  roombaSpeed: number;
  robotCount: number;
  rcCount: number;
  patrolSpeedMult: number;
  trainSpeedMult: number;
  bossRequired: boolean;
}

export const DIFFICULTIES: DifficultyPreset[] = [
  {
    id: 'easy',
    name: 'EASY',
    color: '#6BCB77',
    warningLabel: 'WARM-UP',
    desc: '52×52 expanded room, 4 bumpers & 1 RC racer — 85% to win!',
    arenaSize: 52,
    smallCount: 42,
    mediumCount: 24,
    largeCount: 14,
    growthMult: 1.05,
    targetPct: 0.85,
    bumperCount: 4,
    roamingBumperCount: 0,
    bumperSpeed: 0,
    bumperActive: false,
    topCooldown: 14.0,
    topSpeedMult: 1.1,
    topDropInterval: 2.4,
    timeTrialStart: 120,
    tierUpBonusSec: 12,
    parTimeSec: 125,
    hasRoomba: false,
    roombaCount: 0,
    roombaSpeed: 0,
    robotCount: 0,
    rcCount: 1,
    patrolSpeedMult: 0.85,
    trainSpeedMult: 1.0,
    bossRequired: false,
  },
  {
    id: 'normal',
    name: 'NORMAL',
    color: '#4DA8E0',
    warningLabel: 'CHALLENGE',
    desc: '64×64 grand playroom, 3 roaming bumpers, 2 Robots & 1 Roomba — 92% to win!',
    arenaSize: 64,
    smallCount: 46,
    mediumCount: 28,
    largeCount: 18,
    growthMult: 0.86,
    targetPct: 0.92,
    bumperCount: 8,
    roamingBumperCount: 3,
    bumperSpeed: 3.1,
    bumperActive: true,
    topCooldown: 11.0,
    topSpeedMult: 1.32,
    topDropInterval: 2.3,
    timeTrialStart: 130,
    tierUpBonusSec: 12,
    parTimeSec: 150,
    hasRoomba: true,
    roombaCount: 1,
    roombaSpeed: 3.2,
    robotCount: 2,
    rcCount: 0,
    patrolSpeedMult: 1.08,
    trainSpeedMult: 1.18,
    bossRequired: false,
  },
  {
    id: 'medium',
    name: 'MEDIUM',
    color: '#FF9F43',
    warningLabel: 'HIGH RISK',
    desc: '76×76 wing world, 6 roaming bumpers, 3 patrols & 2 Roombas — 95% to win!',
    arenaSize: 76,
    smallCount: 48,
    mediumCount: 32,
    largeCount: 22,
    growthMult: 0.78,
    targetPct: 0.95,
    bumperCount: 12,
    roamingBumperCount: 6,
    bumperSpeed: 3.9,
    bumperActive: true,
    topCooldown: 9.5,
    topSpeedMult: 1.48,
    topDropInterval: 2.1,
    timeTrialStart: 140,
    tierUpBonusSec: 12,
    parTimeSec: 175,
    hasRoomba: true,
    roombaCount: 2,
    roombaSpeed: 3.9,
    robotCount: 2,
    rcCount: 1,
    patrolSpeedMult: 1.25,
    trainSpeedMult: 1.35,
    bossRequired: false,
  },
  {
    id: 'hard',
    name: 'HARD',
    color: '#FF6B6B',
    warningLabel: 'BRUTAL',
    desc: '90×90 megastructure, 12 fast bumpers, 4 patrols & 3 Roombas — 97% to win!',
    arenaSize: 90,
    smallCount: 46,
    mediumCount: 36,
    largeCount: 26,
    growthMult: 0.72,
    targetPct: 0.97,
    bumperCount: 18,
    roamingBumperCount: 12,
    bumperSpeed: 4.8,
    bumperActive: true,
    topCooldown: 8.0,
    topSpeedMult: 1.65,
    topDropInterval: 1.9,
    timeTrialStart: 145,
    tierUpBonusSec: 12,
    parTimeSec: 205,
    hasRoomba: true,
    roombaCount: 3,
    roombaSpeed: 4.6,
    robotCount: 2,
    rcCount: 2,
    patrolSpeedMult: 1.45,
    trainSpeedMult: 1.55,
    bossRequired: false,
  },
  {
    id: 'impossible',
    name: 'IMPOSSIBLE',
    color: '#9B5DE5',
    warningLabel: 'EXTREME',
    desc: '110×110 colossus, 24 roaming bumpers, 4 fast Roombas & MANDATORY Boss!',
    arenaSize: 110,
    smallCount: 48,
    mediumCount: 40,
    largeCount: 30,
    growthMult: 0.68,
    targetPct: 0.99,
    bumperCount: 24,
    roamingBumperCount: 24,
    bumperSpeed: 5.8,
    bumperActive: true,
    topCooldown: 6.5,
    topSpeedMult: 1.9,
    topDropInterval: 1.7,
    timeTrialStart: 170,
    tierUpBonusSec: 12,
    parTimeSec: 245,
    hasRoomba: true,
    roombaCount: 4,
    roombaSpeed: 5.4,
    robotCount: 3,
    rcCount: 3,
    patrolSpeedMult: 1.68,
    trainSpeedMult: 2.0,
    bossRequired: true,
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
  | 'roomba'
  | 'frog'
  | 'mouse'
  | 'bug'
  | 'matryoshka'
  | 'gift_box'
  | 'helicopter'
  | 'paper_plane'
  | 'domino'
  | 'cup_piece'
  | 'form_turbo'
  | 'form_spring'
  | 'form_bubble'
  | 'form_iron';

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
  { id: 'frog', name: 'Hopping Frog', tier: 1, color: '#56C76C', hint: 'Flees in hops! Corner it for 2× value.' },
  { id: 'mouse', name: 'Toy Mouse', tier: 1, color: '#A6B0BE', hint: 'Darts away fast! Use Dash to nab it.' },
  { id: 'bug', name: 'Scuttle Bug', tier: 1, color: '#FF6B6B', hint: 'Zig-zags across rugs & patios.' },
  { id: 'matryoshka', name: 'Nesting Doll', tier: 2, color: '#E63946', hint: 'Pops open into 4 mini toys when bumped!' },
  { id: 'gift_box', name: 'Gift Box', tier: 2, color: '#FF8FBD', hint: 'Bursts into bonus stars & cubes!' },
  { id: 'helicopter', name: 'Toy Chopper', tier: 2, color: '#4DA8E0', hint: 'Glides overhead — jump or spring to catch!' },
  { id: 'paper_plane', name: 'Paper Glider', tier: 1, color: '#FDF5E3', hint: 'Soars at ramp height for big growth!' },
  { id: 'boss_toy', name: 'Stage Boss Toy', tier: 4, color: '#FFD129', hint: 'Dash-smash the centerpiece Boss at Tier 3+!' },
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
  | 'catch_rc'
  | 'smash_boss'
  | 'catch_fleeing';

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
  { id: 'smash_boss', title: 'Topple a Stage Boss Toy', target: 1, rewardCoins: 50 },
  { id: 'catch_fleeing', title: 'Catch 3 Fleeing AI Toys', target: 3, rewardCoins: 35 },
];

export const TIER2_RADIUS = 0.84;
export const TIER3_RADIUS = 1.28;
export const TIER4_RADIUS = 1.82;
export const START_RADIUS = 0.55;
export const TINY_START_RADIUS = 0.36;
export const MAX_RADIUS = 2.65;
export const ENDLESS_MAX_RADIUS = 3.4;

export const SAVE_SCHEMA_VERSION = 4;
export const SAVE_KEY = 'toybox_save_v4';
export const V3_SAVE_KEY = 'toybox_save_v3';
export const LEGACY_SAVE_KEY = 'toybox_records_v1';
export const MAX_HINTS = 3;
export const COMBO_WINDOW = 3.6;
export const MAGNET_DURATION = 6.0;
export const FEVER_DURATION = 9.0;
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
  schemaVersion?: number;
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
  // v4–v6 additions
  unlockedStages: StageId[];
  selectedStage: StageId;
  campaignProgress: Record<number, { stars: number; bestTime: number }>;
  seasonTheme: SeasonId;
  timeOfDayPref: TimeOfDayPref;
  activeMutator: MutatorId;
  reducedShake: boolean;
  hapticsEnabled: boolean;
  hudScale: number;
  musicVolume: number;
  playerName: string;
  playerBadgeColor: string;
  sandboxItems: SandboxItemDef[];
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';
export type RankGrade = 'S+' | 'S' | 'A' | 'B';
