import {
  BALL_SKINS,
  MISSIONS_POOL,
  MUTATORS,
  PLAYER_BADGE_COLORS,
  ROLL_TRAILS,
  SAVE_SCHEMA_VERSION,
  STAGES,
  STICKER_ENTRIES,
  type BallSkinId,
  type GameModeId,
  type GhostSample,
  type MissionState,
  type MutatorId,
  type RankGrade,
  type SandboxItemDef,
  type SaveData,
  type SeasonId,
  type StageId,
  type TimeOfDayPref,
  type TrailId,
} from './config';

/**
 * Deterministic seeded PRNG (Mulberry32) used for Daily 90s Time Attack, challenge codes & tests.
 */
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

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDayKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySeed(dayKey = getDayKey()): number {
  return hashString(dayKey);
}

export function pickDailyMissions(dayKey = getDayKey()): MissionState[] {
  const rng = createSeededRng(getDailySeed(dayKey) ^ 0x51a7c3);
  const pool = [...MISSIONS_POOL];
  const chosen: MissionState[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const [m] = pool.splice(idx, 1);
    chosen.push({ id: m.id, progress: 0, completed: false });
  }
  return chosen;
}

export function createDefaultSave(dayKey = getDayKey()): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    records: {},
    coins: 60,
    totalStars: 0,
    unlockedSkins: ['classic'],
    unlockedTrails: ['classic'],
    selectedSkin: 'classic',
    selectedTrail: 'classic',
    discoveredToys: [],
    goldenToys: [],
    missionsDay: dayKey,
    missions: pickDailyMissions(dayKey),
    dailyBestTime: null,
    tinyGiantBestTime: null,
    endlessBestSize: 0,
    timeTrialGhost: [],
    timeTrialBestTime: null,
    capsulesOpened: 0,
    unlockedStages: ['playroom'],
    selectedStage: 'playroom',
    campaignProgress: {},
    seasonTheme: 'classic',
    timeOfDayPref: 'auto',
    activeMutator: 'none',
    reducedShake: false,
    hapticsEnabled: true,
    hudScale: 1,
    musicVolume: 0.45,
    playerName: 'Roller',
    playerBadgeColor: PLAYER_BADGE_COLORS[0],
    sandboxItems: [],
  };
}

export function sumTotalStars(
  records: SaveData['records'],
  campaignProgress?: SaveData['campaignProgress']
): number {
  let sum = 0;
  for (const r of Object.values(records)) {
    if (r && typeof r.stars === 'number') sum += r.stars;
  }
  if (campaignProgress) {
    for (const c of Object.values(campaignProgress)) {
      if (c && typeof c.stars === 'number') sum += c.stars;
    }
  }
  return sum;
}

export function normalizeSave(raw: Partial<SaveData> | null | undefined, dayKey = getDayKey()): SaveData {
  const base = createDefaultSave(dayKey);
  if (!raw || typeof raw !== 'object') return base;
  const records = raw.records && typeof raw.records === 'object' ? raw.records : {};
  const campaignProgress =
    raw.campaignProgress && typeof raw.campaignProgress === 'object' ? raw.campaignProgress : {};
  const totalStars = sumTotalStars(records, campaignProgress);

  const unlockedSkins = new Set<BallSkinId>(Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins : ['classic']);
  unlockedSkins.add('classic');
  for (const s of BALL_SKINS) {
    if (totalStars >= s.unlockStars) unlockedSkins.add(s.id);
  }

  const unlockedTrails = new Set<TrailId>(Array.isArray(raw.unlockedTrails) ? raw.unlockedTrails : ['classic']);
  unlockedTrails.add('classic');
  for (const t of ROLL_TRAILS) {
    if (totalStars >= t.unlockStars) unlockedTrails.add(t.id);
  }

  const unlockedStages = new Set<StageId>(Array.isArray(raw.unlockedStages) ? raw.unlockedStages : ['playroom']);
  unlockedStages.add('playroom');
  for (const st of STAGES) {
    if (totalStars >= st.unlockStars) unlockedStages.add(st.id);
  }

  const validMissions =
    raw.missionsDay === dayKey &&
    Array.isArray(raw.missions) &&
    raw.missions.length === 3 &&
    raw.missions.every((m) => MISSIONS_POOL.some((d) => d.id === m.id))
      ? raw.missions
      : pickDailyMissions(dayKey);

  const validSeasons: SeasonId[] = ['classic', 'winter', 'lantern', 'spooky'];
  const validTod: TimeOfDayPref[] = ['auto', 'morning', 'golden', 'rainy', 'starlight'];
  const validMut = MUTATORS.some((m) => m.id === raw.activeMutator) ? (raw.activeMutator as MutatorId) : 'none';

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    records,
    coins: typeof raw.coins === 'number' && Number.isFinite(raw.coins) ? Math.max(0, Math.floor(raw.coins)) : base.coins,
    totalStars,
    unlockedSkins: Array.from(unlockedSkins),
    unlockedTrails: Array.from(unlockedTrails),
    selectedSkin: unlockedSkins.has(raw.selectedSkin as BallSkinId) ? (raw.selectedSkin as BallSkinId) : 'classic',
    selectedTrail: unlockedTrails.has(raw.selectedTrail as TrailId) ? (raw.selectedTrail as TrailId) : 'classic',
    discoveredToys: Array.isArray(raw.discoveredToys) ? Array.from(new Set(raw.discoveredToys)) : [],
    goldenToys: Array.isArray(raw.goldenToys) ? Array.from(new Set(raw.goldenToys)) : [],
    missionsDay: dayKey,
    missions: validMissions,
    dailyBestTime: typeof raw.dailyBestTime === 'number' ? raw.dailyBestTime : null,
    tinyGiantBestTime: typeof raw.tinyGiantBestTime === 'number' ? raw.tinyGiantBestTime : null,
    endlessBestSize: typeof raw.endlessBestSize === 'number' ? raw.endlessBestSize : 0,
    timeTrialGhost: Array.isArray(raw.timeTrialGhost) ? raw.timeTrialGhost.slice(0, 480) : [],
    timeTrialBestTime: typeof raw.timeTrialBestTime === 'number' ? raw.timeTrialBestTime : null,
    capsulesOpened: typeof raw.capsulesOpened === 'number' ? raw.capsulesOpened : 0,
    unlockedStages: Array.from(unlockedStages),
    selectedStage: unlockedStages.has(raw.selectedStage as StageId) ? (raw.selectedStage as StageId) : 'playroom',
    campaignProgress,
    seasonTheme: validSeasons.includes(raw.seasonTheme as SeasonId) ? (raw.seasonTheme as SeasonId) : 'classic',
    timeOfDayPref: validTod.includes(raw.timeOfDayPref as TimeOfDayPref) ? (raw.timeOfDayPref as TimeOfDayPref) : 'auto',
    activeMutator: validMut,
    reducedShake: Boolean(raw.reducedShake),
    hapticsEnabled: raw.hapticsEnabled !== false,
    hudScale: typeof raw.hudScale === 'number' ? Math.max(0.8, Math.min(1.25, raw.hudScale)) : 1,
    musicVolume: typeof raw.musicVolume === 'number' ? Math.max(0, Math.min(1, raw.musicVolume)) : 0.45,
    playerName:
      typeof raw.playerName === 'string' && raw.playerName.trim().length > 0
        ? raw.playerName.trim().slice(0, 14)
        : 'Roller',
    playerBadgeColor: PLAYER_BADGE_COLORS.includes(raw.playerBadgeColor ?? '')
      ? (raw.playerBadgeColor as string)
      : PLAYER_BADGE_COLORS[0],
    sandboxItems: Array.isArray(raw.sandboxItems) ? raw.sandboxItems.slice(0, 40) : [],
  };
}

/**
 * Computes arcade victory rank (S+ / S / A / B).
 */
export function computeRank(opts: {
  pct: number;
  targetPct: number;
  elapsed: number;
  maxCombo: number;
  hintsUsed: number;
  mode: GameModeId;
}): RankGrade {
  let score = 0;
  if (opts.pct >= 0.99) score += 3;
  else if (opts.pct >= opts.targetPct + 0.03) score += 2;
  else if (opts.pct >= opts.targetPct) score += 1;

  if (opts.hintsUsed === 0) score += 2;
  if (opts.maxCombo >= 15) score += 2;
  else if (opts.maxCombo >= 8) score += 1;

  const fastTarget = opts.mode === 'tinygiant' ? 42 : opts.mode === 'daily' ? 68 : 75;
  if (opts.elapsed <= fastTarget) score += 2;
  else if (opts.elapsed <= fastTarget * 1.4) score += 1;

  if (score >= 8) return 'S+';
  if (score >= 6) return 'S';
  if (score >= 4) return 'A';
  return 'B';
}

export interface CapsuleReward {
  kind: 'skin' | 'trail' | 'golden_toy' | 'coins';
  id: string;
  label: string;
  accent: string;
  isDuplicate: boolean;
  bonusCoins: number;
}

export function rollPrizeCapsule(save: SaveData, rng: () => number = Math.random): CapsuleReward {
  const lockedSkins = BALL_SKINS.filter((s) => !save.unlockedSkins.includes(s.id));
  const lockedTrails = ROLL_TRAILS.filter((t) => !save.unlockedTrails.includes(t.id));
  const lockedGold = STICKER_ENTRIES.filter((e) => !save.goldenToys.includes(e.id));

  const pool: Array<() => CapsuleReward> = [];
  if (lockedSkins.length > 0) {
    pool.push(() => {
      const s = lockedSkins[Math.floor(rng() * lockedSkins.length)];
      return { kind: 'skin', id: s.id, label: `${s.name} Skin`, accent: s.accent, isDuplicate: false, bonusCoins: 0 };
    });
  }
  if (lockedTrails.length > 0) {
    pool.push(() => {
      const t = lockedTrails[Math.floor(rng() * lockedTrails.length)];
      return { kind: 'trail', id: t.id, label: `${t.name} Trail`, accent: t.accent, isDuplicate: false, bonusCoins: 0 };
    });
  }
  if (lockedGold.length > 0) {
    pool.push(() => {
      const g = lockedGold[Math.floor(rng() * lockedGold.length)];
      return { kind: 'golden_toy', id: g.id, label: `Golden ${g.name}`, accent: '#FFD129', isDuplicate: false, bonusCoins: 10 };
    });
  }

  if (pool.length === 0) {
    return {
      kind: 'coins',
      id: 'jackpot',
      label: 'Golden Coin Jackpot (+60)',
      accent: '#FFD129',
      isDuplicate: true,
      bonusCoins: 60,
    };
  }
  return pool[Math.floor(rng() * pool.length)]();
}

export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function blendYawToward(current: number, target: number, alpha: number): number {
  const clamped = Math.max(0, Math.min(1, alpha));
  return current + shortestAngleDelta(current, target) * clamped;
}

export function sampleGhostAt(samples: GhostSample[], t: number): GhostSample | null {
  if (!samples || samples.length === 0) return null;
  if (t <= samples[0].t) return samples[0];
  const last = samples[samples.length - 1];
  if (t >= last.t) return last;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(0.0001, b.t - a.t);
  const f = (t - a.t) / span;
  return {
    t,
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f,
    r: a.r + (b.r - a.r) * f,
  };
}

/* ================= SHAREABLE CHALLENGE & ROOM CODES ================= */
export function generateRoomCode(rng: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(rng() * chars.length)];
  }
  return code;
}

export function encodeChallengeHash(opts: {
  seed: string;
  stage: StageId;
  diffIdx: number;
  mutator: MutatorId;
}): string {
  const clean = opts.seed.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'PLAY42';
  return `#seed=${clean}&s=${opts.stage}&d=${opts.diffIdx}&m=${opts.mutator}`;
}

export function decodeChallengeHash(hash: string): {
  seed: string;
  stage?: StageId;
  diffIdx?: number;
  mutator?: MutatorId;
} | null {
  if (!hash || !hash.includes('seed=')) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const seed = params.get('seed');
  if (!seed) return null;
  const stage = params.get('s') as StageId | null;
  const diffRaw = params.get('d');
  const mutRaw = params.get('m') as MutatorId | null;
  return {
    seed: seed.toUpperCase().slice(0, 12),
    stage: stage && STAGES.some((s) => s.id === stage) ? stage : undefined,
    diffIdx: diffRaw !== null && !Number.isNaN(Number(diffRaw)) ? Math.max(0, Math.min(4, Number(diffRaw))) : undefined,
    mutator: mutRaw && MUTATORS.some((m) => m.id === mutRaw) ? mutRaw : undefined,
  };
}

export function encodeSandboxCode(items: SandboxItemDef[]): string {
  const compact = items.slice(0, 40).map((it) => [
    it.kind[0],
    Math.round(it.x * 10) / 10,
    Math.round(it.y * 10) / 10,
    Math.round(it.z * 10) / 10,
    Math.round(it.rotY * 100) / 100,
  ]);
  const json = JSON.stringify(compact);
  try {
    return btoa(json).replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeSandboxCode(code: string): SandboxItemDef[] {
  const kindMap: Record<string, SandboxItemDef['kind']> = {
    s: 'spring',
    r: 'ramp',
    b: 'bumper',
    m: 'magnet',
    f: 'fountain',
  };
  try {
    const clean = code.replace(/^#?room=/, '').trim();
    const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded));
    if (!Array.isArray(parsed)) return [];
    const out: SandboxItemDef[] = [];
    parsed.slice(0, 40).forEach((row, i) => {
      if (!Array.isArray(row) || row.length < 4) return;
      const kind = kindMap[String(row[0])];
      if (!kind) return;
      out.push({
        id: `sb_${i}_${Date.now()}`,
        kind,
        x: Number(row[1]) || 0,
        y: Number(row[2]) || 0,
        z: Number(row[3]) || 0,
        rotY: Number(row[4]) || 0,
      });
    });
    return out;
  } catch {
    return [];
  }
}

export function spinMutatorWheel(rng: () => number = Math.random): MutatorId {
  const pool = MUTATORS.filter((m) => m.id !== 'none');
  return pool[Math.floor(rng() * pool.length)].id;
}
