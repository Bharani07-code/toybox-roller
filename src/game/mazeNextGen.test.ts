import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMazeRank,
  computeWardenDangerIntensity,
  computeWardenHearRadius,
  dailyMapIndexFromDateKey,
  dailySeedFromDateKey,
  downsampleGhostSamples,
  formatDateKey,
  formatShareCode,
  isEchoUnlocked,
  parseShareCode,
  pickPortalArchYaw,
  sampleEchoAtTime,
  sampleGhostAtTime,
  updateDailyStreak,
} from './mazeNextGen';

test('Echo recorder unlocks on Medium, Hard, and Impossible maps only', () => {
  assert.equal(isEchoUnlocked(0), false);
  assert.equal(isEchoUnlocked(1), false);
  assert.equal(isEchoUnlocked(2), true);
  assert.equal(isEchoUnlocked(3), true);
  assert.equal(isEchoUnlocked(4), true);
});

test('Echo and PB Ghost samplers interpolate smoothly across same-level samples', () => {
  const echo = sampleEchoAtTime(
    [
      { t: 0, x: 0, y: 0.5, z: 0, level: 0, yaw: 0 },
      { t: 1, x: 4, y: 0.5, z: -2, level: 0, yaw: Math.PI / 2 },
    ],
    0.5,
  );
  assert.ok(echo);
  assert.equal(echo.x, 2);
  assert.equal(echo.z, -1);
  assert.ok(Math.abs(echo.yaw - Math.PI / 4) < 1e-4);

  const ghost = sampleGhostAtTime(
    [
      { t: 0, x: 0, y: 0.5, z: 0, level: 0 },
      { t: 2, x: 10, y: 0.5, z: 0, level: 0 },
    ],
    0.5,
  );
  assert.ok(ghost);
  assert.equal(ghost.x, 2.5);
});

test('downsampleGhostSamples caps storage length while keeping endpoints', () => {
  const raw = Array.from({ length: 400 }, (_, i) => ({ t: i * 0.1, x: i, y: 0.5, z: 0, level: 0 }));
  const ds = downsampleGhostSamples(raw, 120);
  assert.equal(ds.length, 120);
  assert.equal(ds[0].x, 0);
  assert.equal(ds[ds.length - 1].x, 399);
});

test('Daily seed, map index, share codes, and streak tracking work deterministically', () => {
  const key = formatDateKey(new Date('2026-12-30T12:00:00Z'));
  const s1 = dailySeedFromDateKey(key);
  const s2 = dailySeedFromDateKey(key);
  assert.equal(s1, s2);
  assert.ok(s1 >= 1000 && s1 <= 9999);
  const mapIdx = dailyMapIndexFromDateKey(key);
  assert.ok(mapIdx >= 1 && mapIdx <= 4);

  const code = formatShareCode(4821);
  assert.equal(code, 'KBT-4821');
  assert.equal(parseShareCode('kbt-4821'), 4821);
  assert.equal(parseShareCode('#4821'), 4821);
  assert.equal(parseShareCode('4821'), 4821);
  assert.equal(parseShareCode('invalid!'), null);

  assert.deepEqual(updateDailyStreak(null, 0, '2026-12-30'), { streak: 1, isNewDay: true });
  assert.deepEqual(updateDailyStreak('2026-12-30', 3, '2026-12-30'), { streak: 3, isNewDay: false });
  assert.deepEqual(updateDailyStreak('2026-12-29', 3, '2026-12-30'), { streak: 4, isNewDay: true });
  assert.deepEqual(updateDailyStreak('2026-12-20', 5, '2026-12-30'), { streak: 1, isNewDay: true });
});

test('Speedrun ranks reward fast hint-free clears', () => {
  assert.equal(computeMazeRank(40, 60, 100, 0), 'S+');
  assert.equal(computeMazeRank(55, 60, 100, 0), 'S');
  assert.equal(computeMazeRank(55, 60, 100, 1), 'A');
  assert.equal(computeMazeRank(90, 60, 100, 0), 'A');
  assert.equal(computeMazeRank(120, 60, 100, 0), 'B');
});

test('Warden hearing radius and danger vignette pulse behave accurately', () => {
  assert.equal(computeWardenHearRadius('roll'), 0);
  assert.ok(computeWardenHearRadius('dash') > 10);
  assert.ok(computeWardenHearRadius('bell') > computeWardenHearRadius('dash'));
  assert.equal(computeWardenDangerIntensity(12, 1, 8.5), 0);
  assert.ok(computeWardenDangerIntensity(2.5, 0.9, 8.5) > computeWardenDangerIntensity(2.5, 0.1, 8.5));
});

test('pickPortalArchYaw aligns portals perpendicular to surrounding walls', () => {
  const nsCorridor = [
    [1, 0, 1],
    [1, 0, 1],
    [1, 0, 1],
  ];
  assert.equal(pickPortalArchYaw(nsCorridor, 1, 1), 0);
  const ewCorridor = [
    [1, 1, 1],
    [0, 0, 0],
    [1, 1, 1],
  ];
  assert.equal(pickPortalArchYaw(ewCorridor, 1, 1), Math.PI / 2);
});
