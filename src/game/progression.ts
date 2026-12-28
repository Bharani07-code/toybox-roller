import {
  BALL_SKINS,
  MISSIONS_POOL,
  ROLL_TRAILS,
  STICKER_ENTRIES,
  type BallSkinId,
  type GameModeId,
  type GhostSample,
  type MissionState,
  type RankGrade,
  type SaveData,
  type TrailId,
} from './config';

/**
 * Deterministic seeded PRNG (Mulberry32) used for Daily 90s Time Attack & tests.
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

export function getDayKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySeed(dayKey = getDayKey()): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i++) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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
    records: {},
    coins: 40, // Friendly starter coins so players can try a Prize Capsule quickly!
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
  };
}

export function sumTotalStars(records: SaveData['records']): number {
  let sum = 0;
  for (const r of Object.values(records)) {
    if (r && typeof r.stars === 'number') sum += r.stars;
  }
  return sum;
}

export function normalizeSave(raw: Partial<SaveData> | null | undefined, dayKey = getDayKey()): SaveData {
  const base = createDefaultSave(dayKey);
  if (!raw || typeof raw !== 'object') return base;
  const records = raw.records && typeof raw.records === 'object' ? raw.records : {};
  const totalStars = sumTotalStars(records);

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

  const missions =
    raw.missionsDay === dayKey && Array.isArray(raw.missions) && raw.missions.length === 3
      ? raw.missions
      : pickDailyMissions(dayKey);

  return {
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
    missions,
    dailyBestTime: typeof raw.dailyBestTime === 'number' ? raw.dailyBestTime : null,
    tinyGiantBestTime: typeof raw.tinyGiantBestTime === 'number' ? raw.tinyGiantBestTime : null,
    endlessBestSize: typeof raw.endlessBestSize === 'number' ? raw.endlessBestSize : 0,
    timeTrialGhost: Array.isArray(raw.timeTrialGhost) ? raw.timeTrialGhost.slice(0, 480) : [],
    timeTrialBestTime: typeof raw.timeTrialBestTime === 'number' ? raw.timeTrialBestTime : null,
    capsulesOpened: typeof raw.capsulesOpened === 'number' ? raw.capsulesOpened : 0,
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

/**
 * Rolls a prize from the 3D Prize Capsule gacha, prioritizing locked cosmetics & rare Golden toys.
 */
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

/**
 * Shortest-angle blending for camera yaw returning smoothly behind the player heading.
 */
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

/**
 * Linearly interpolates a recorded Personal Best Ghost ball sample at time t.
 */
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
