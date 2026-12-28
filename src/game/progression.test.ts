import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blendYawToward,
  computeRank,
  createDefaultSave,
  createSeededRng,
  pickDailyMissions,
  rollPrizeCapsule,
  sampleGhostAt,
  shortestAngleDelta,
} from './progression';
import { createWorldLayout, sampleSlidePoint } from './worldLayout';

test('seeded PRNG produces deterministic identical sequences for daily challenge', () => {
  const r1 = createSeededRng(123456);
  const r2 = createSeededRng(123456);
  for (let i = 0; i < 8; i++) {
    assert.equal(r1(), r2());
  }
});

test('daily mission picker always selects 3 distinct missions deterministically', () => {
  const m1 = pickDailyMissions('2026-12-28');
  const m2 = pickDailyMissions('2026-12-28');
  assert.equal(m1.length, 3);
  assert.deepEqual(m1, m2);
  assert.equal(new Set(m1.map((m) => m.id)).size, 3);
});

test('rank computation awards S+, S, A, and B accurately', () => {
  assert.equal(
    computeRank({ pct: 1.0, targetPct: 0.9, elapsed: 45, maxCombo: 18, hintsUsed: 0, mode: 'classic' }),
    'S+'
  );
  assert.equal(
    computeRank({ pct: 0.94, targetPct: 0.9, elapsed: 70, maxCombo: 10, hintsUsed: 1, mode: 'classic' }),
    'A'
  );
  assert.equal(
    computeRank({ pct: 0.9, targetPct: 0.9, elapsed: 140, maxCombo: 4, hintsUsed: 2, mode: 'classic' }),
    'B'
  );
});

test('prize capsule rolls unlocked cosmetic or coin jackpot when all unlocked', () => {
  const save = createDefaultSave('2026-12-28');
  const reward = rollPrizeCapsule(save, createSeededRng(77));
  assert.ok(['skin', 'trail', 'golden_toy'].includes(reward.kind));
});

test('shortestAngleDelta and blendYawToward wrap cleanly across +-PI', () => {
  const d = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(d - 0.2) < 0.001);
  const blended = blendYawToward(0, Math.PI / 2, 0.5);
  assert.ok(Math.abs(blended - Math.PI / 4) < 0.001);
});

test('sampleGhostAt smoothly interpolates recorded personal best ghost coordinates', () => {
  const samples = [
    { t: 0, x: 0, y: 0, z: 0, r: 0.5 },
    { t: 2, x: 10, y: 2, z: -4, r: 1.0 },
  ];
  const mid = sampleGhostAt(samples, 1);
  assert.ok(mid);
  assert.ok(Math.abs(mid.x - 5) < 0.001);
  assert.ok(Math.abs(mid.y - 1) < 0.001);
  assert.ok(Math.abs(mid.r - 0.75) < 0.001);
});

test('toy slides start flush on loft deck and end on floor', () => {
  const layout = createWorldLayout(34);
  assert.equal(layout.slides.length, 2);
  for (const slide of layout.slides) {
    const start = sampleSlidePoint(slide, 0);
    const end = sampleSlidePoint(slide, 1);
    assert.ok(Math.abs(start.y - layout.loft.height) < 0.001);
    assert.ok(Math.abs(end.y) < 0.001);
  }
});
