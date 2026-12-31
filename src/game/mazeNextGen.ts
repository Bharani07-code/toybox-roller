/**
 * Pure, unit-testable logic for KBT 3D Changing Maze Puzzle (Next-Gen Edition):
 * - Ghost Echo Clone (6s recorder unlocked on Medium/Hard/Impossible)
 * - Deterministic Daily Seeded Maze & streak tracking
 * - Shareable KBT-XXXX maze seed codes & speedrun ranks (S+ / S / A / B)
 * - PB Speedrun Ghost downsampling & interpolation
 * - Labyrinth Warden sound-awareness & spotlight danger intensity
 */

export const ECHO_DURATION_SEC = 6.0;
export const ECHO_SAMPLE_INTERVAL_SEC = 0.08;
export const ECHO_MIN_MAP_INDEX = 2; // Medium (2), Hard (3), Impossible (4)

export const DECOY_BELL_DURATION_SEC = 6.0;
export const DECOY_BELL_COOLDOWN_SEC = 8.0;
export const DECOY_BELL_HEAR_RADIUS = 20.0;

export const WARDEN_DASH_HEAR_RADIUS = 13.5;
export const WARDEN_SMASH_HEAR_RADIUS = 16.0;

export type MazeRank = 'S+' | 'S' | 'A' | 'B';
export type WardenAiState = 'patrol' | 'investigate' | 'alert' | 'trapped';

export interface EchoSample {
  t: number;
  x: number;
  y: number;
  z: number;
  level: number;
  yaw: number;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  level: number;
}

/** Echo Recorder is unlocked on Medium, Hard, and Impossible maps. */
export function isEchoUnlocked(mapIndex: number): boolean {
  return mapIndex >= ECHO_MIN_MAP_INDEX;
}

/** Interpolates an Echo Clone sample smoothly at playback time `t`. */
export function sampleEchoAtTime(samples: EchoSample[], t: number): EchoSample | null {
  if (samples.length === 0) return null;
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
  if (a.level !== b.level) return a;
  const span = Math.max(1e-4, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (t - a.t) / span));

  // Shortest-angle yaw lerp
  let dyaw = b.yaw - a.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;

  return {
    t,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    level: a.level,
    yaw: a.yaw + dyaw * alpha,
  };
}

/** Interpolates a PB Speedrun Ghost sample smoothly at elapsed time `t`. */
export function sampleGhostAtTime(samples: GhostSample[], t: number): GhostSample | null {
  if (samples.length === 0) return null;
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
  if (a.level !== b.level) return a;
  const span = Math.max(1e-4, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (t - a.t) / span));

  return {
    t,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    level: a.level,
  };
}

/** Downsamples a recorded run path cleanly to fit lightweight localStorage budgets. */
export function downsampleGhostSamples(samples: GhostSample[], maxSamples = 180): GhostSample[] {
  if (samples.length <= maxSamples) {
    return samples.map((s) => ({
      t: Math.round(s.t * 100) / 100,
      x: Math.round(s.x * 100) / 100,
      y: Math.round(s.y * 100) / 100,
      z: Math.round(s.z * 100) / 100,
      level: s.level,
    }));
  }
  const out: GhostSample[] = [];
  const step = (samples.length - 1) / (maxSamples - 1);
  for (let i = 0; i < maxSamples; i++) {
    const s = samples[Math.round(i * step)];
    out.push({
      t: Math.round(s.t * 100) / 100,
      x: Math.round(s.x * 100) / 100,
      y: Math.round(s.y * 100) / 100,
      z: Math.round(s.z * 100) / 100,
      level: s.level,
    });
  }
  return out;
}

/** Formats local date key as YYYY-MM-DD. */
export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Deterministic FNV-1a hash converting YYYY-MM-DD into a 4-digit maze seed (1000..9999). */
export function dailySeedFromDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 1000 + ((hash >>> 0) % 9000);
}

/** Selects the deterministic map index (1..4) for a Daily Challenge date key. */
export function dailyMapIndexFromDateKey(dateKey: string): number {
  const seed = dailySeedFromDateKey(`${dateKey}:map`);
  return 1 + (seed % 4); // Normal..Impossible for crisp daily variety
}

/** Updates daily completion streak cleanly across consecutive calendar days. */
export function updateDailyStreak(
  lastCompletedDate: string | null,
  currentStreak: number,
  todayDateKey: string,
): { streak: number; isNewDay: boolean } {
  if (lastCompletedDate === todayDateKey) {
    return { streak: Math.max(1, currentStreak), isNewDay: false };
  }
  if (!lastCompletedDate) {
    return { streak: 1, isNewDay: true };
  }
  const prev = new Date(`${lastCompletedDate}T00:00:00`);
  const curr = new Date(`${todayDateKey}T00:00:00`);
  const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return { streak: Math.max(0, currentStreak) + 1, isNewDay: true };
  }
  return { streak: 1, isNewDay: true };
}

/** Formats a shareable short maze code such as `KBT-4821`. */
export function formatShareCode(seed: number): string {
  const clean = Math.abs(Math.floor(seed)) % 10000;
  return `KBT-${clean.toString().padStart(4, '0')}`;
}

/** Parses `KBT-4821`, `#4821`, or `4821` into a valid positive seed, or null if invalid. */
export function parseShareCode(raw: string): number | null {
  const trimmed = raw.trim().toUpperCase();
  const match = trimmed.match(/^(?:KBT[-_\s]*)?#?(\d{1,6})$/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.max(1, Math.min(999999, Math.floor(num)));
}

/** Computes indie speedrun rank based on clear time vs par thresholds and hint usage. */
export function computeMazeRank(
  elapsedSec: number,
  parTimeSec: number,
  twoStarTimeSec: number,
  hintsUsed: number,
): MazeRank {
  if (hintsUsed === 0 && elapsedSec <= parTimeSec * 0.78) return 'S+';
  if (hintsUsed === 0 && elapsedSec <= parTimeSec) return 'S';
  if (elapsedSec <= twoStarTimeSec) return 'A';
  return 'B';
}

/** Returns sound ripple hearing radius for the Labyrinth Warden. */
export function computeWardenHearRadius(kind: 'roll' | 'dash' | 'smash' | 'bell'): number {
  switch (kind) {
    case 'roll':
      return 0; // Quiet rolling never alerts Wardens
    case 'dash':
      return WARDEN_DASH_HEAR_RADIUS;
    case 'smash':
      return WARDEN_SMASH_HEAR_RADIUS;
    case 'bell':
      return DECOY_BELL_HEAR_RADIUS;
  }
}

/** Smooth 0..1 danger pulse intensity for the low-heartbeat vignette near a Warden spotlight. */
export function computeWardenDangerIntensity(
  distToWarden: number,
  dotToPlayer: number,
  maxRange = 8.5,
): number {
  if (distToWarden >= maxRange) return 0;
  const distFactor = Math.max(0, 1 - distToWarden / maxRange);
  const coneFactor = dotToPlayer > 0.35 ? 1.0 : 0.48;
  return Math.max(0, Math.min(1, distFactor * distFactor * 1.15 * coneFactor));
}

/** Picks clean walk-through archway rotation aligned perpendicular to corridor walls. */
export function pickPortalArchYaw(grid: number[][], col: number, row: number): number {
  const n = grid[row - 1]?.[col] === 1 ? 1 : 0;
  const s = grid[row + 1]?.[col] === 1 ? 1 : 0;
  const e = grid[row]?.[col + 1] === 1 ? 1 : 0;
  const w = grid[row]?.[col - 1] === 1 ? 1 : 0;
  // If walls are on East/West, corridor runs North-South -> arch faces Z (yaw 0)
  if (e + w >= n + s) return 0;
  // Otherwise corridor runs East-West -> arch faces X (yaw PI/2)
  return Math.PI / 2;
}
