import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorldLayout,
  sampleGround,
  getZoneAt,
  canSmashFort,
  resolveCircleVsRect,
  clampCameraToArena,
  computeStars,
  formatTime,
  pickZoneSpawn,
} from './worldLayout';
import { DIFFICULTIES } from './config';

test('ramps smoothly connect floor (0) to elevated loft deck height across all difficulties', () => {
  for (const preset of DIFFICULTIES) {
    const layout = createWorldLayout(preset.arenaSize);
    for (const ramp of layout.ramps) {
      const midX = (ramp.minX + ramp.maxX) / 2;
      const sLow = sampleGround(midX, ramp.zLow, layout);
      const sMid = sampleGround(midX, (ramp.zLow + ramp.zHigh) / 2, layout);
      const sHigh = sampleGround(midX, ramp.zHigh, layout);

      assert.ok(Math.abs(sLow.height - 0) < 0.001, `${ramp.id} low edge should touch floor`);
      assert.ok(
        Math.abs(sMid.height - layout.loft.height / 2) < 0.05,
        `${ramp.id} midpoint should be half loft height`
      );
      assert.ok(
        Math.abs(sHigh.height - layout.loft.height) < 0.001,
        `${ramp.id} top edge should meet loft deck flush`
      );
      assert.ok(sMid.slopeNy > 0.7 && sMid.slopeNz > 0.1, 'ramp normal should point up-and-south');
    }
  }
});

test('getZoneAt accurately detects all 5 playroom zones', () => {
  const layout = createWorldLayout(34);
  assert.equal(getZoneAt(0, 0, layout), 'hub');
  assert.equal(getZoneAt(0, -layout.halfZ + 2, layout), 'loft');
  assert.equal(getZoneAt(-layout.halfX + 2.5, 4, layout), 'nook');
  assert.equal(getZoneAt(layout.halfX - 2.5, 4, layout), 'craft');
  assert.equal(getZoneAt(0, layout.halfZ - 2.2, layout), 'bay');
});

test('cardboard fort is smashable only at Tier 2 or Tier 3', () => {
  assert.equal(canSmashFort(1), false);
  assert.equal(canSmashFort(2), true);
  assert.equal(canSmashFort(3), true);
});

test('circle vs rect collision pushes overlapping ball out accurately', () => {
  const res = resolveCircleVsRect(1.5, 0, 1.0, { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
  assert.equal(res.hit, true);
  assert.ok(Math.abs(res.x - 2.0) < 0.001);
  assert.ok(Math.abs(res.nx - 1.0) < 0.001);

  const miss = resolveCircleVsRect(4, 4, 0.5, { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
  assert.equal(miss.hit, false);
});

test('camera clamping pulls inside arena walls and stays above floor/loft surfaces', () => {
  const layout = createWorldLayout(34);
  const clamped = clampCameraToArena(0, 1, -layout.halfZ + 3, 0, 6, -layout.halfZ - 12, layout);
  assert.ok(clamped.z >= -layout.halfZ + 0.74);
  assert.ok(clamped.y >= layout.loft.height + 1.3);
});

test('pickZoneSpawn always places toys inside valid bounds and on matching ground height', () => {
  const layout = createWorldLayout(34);
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (const zone of ['hub', 'loft', 'nook', 'craft', 'bay'] as const) {
    for (let i = 0; i < 15; i++) {
      const s = pickZoneSpawn(zone, layout, rng);
      assert.ok(Math.abs(s.x) <= layout.halfX);
      assert.ok(Math.abs(s.z) <= layout.halfZ);
      const g = sampleGround(s.x, s.z, layout);
      assert.ok(Math.abs(s.y - g.height) < 0.01);
    }
  }
});

test('star rating and time formatting work accurately', () => {
  assert.equal(computeStars(0.92, 0.9, 0, 100, 120), 3);
  assert.equal(computeStars(0.92, 0.9, 0, 145, 120), 2);
  assert.equal(computeStars(0.92, 0.9, 2), 2);
  assert.equal(computeStars(1.0, 0.9, 3), 2);
  assert.equal(computeStars(0.55, 0.9, 1), 1);
  assert.equal(computeStars(0.2, 0.9, 0), 0);
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(125.9), '2:05');
});

test('expanded difficulty presets scale monotonically from 52 to 110 with valid hazards', () => {
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.arenaSize),
    [52, 64, 76, 90, 110]
  );
  assert.deepEqual(
    DIFFICULTIES.map((d) => d.bumperCount),
    [4, 8, 12, 18, 24]
  );
  assert.equal(DIFFICULTIES[4].bossRequired, true);
  assert.equal(DIFFICULTIES[4].targetPct, 0.99);
});

test('surface zones and destructible prop layouts generate valid physics data', async () => {
  const { sampleSurfaceAt, buildDominoLinePoints, buildPyramidOffsets, buildCupTowerOffsets, SpatialGrid } =
    await import('./worldLayout');
  const layout = createWorldLayout(110);
  assert.ok(layout.surfaceZones.length >= 7);
  assert.ok(layout.wallHeight >= 14);
  const soapZone = layout.surfaceZones.find((z) => z.kind === 'soap');
  assert.ok(soapZone);
  const soapSample = sampleSurfaceAt(soapZone.x, soapZone.z, layout, 'playroom', 'morning');
  assert.equal(soapSample.kind, 'soap');
  assert.ok(soapSample.friction < 0.7);

  const dominoes = buildDominoLinePoints(8, 0, 0, 7.0, 1.0);
  assert.equal(dominoes.length, 8);
  assert.ok(Math.abs(dominoes[7].x - dominoes[0].x - 7.0) < 0.001);

  const pyramid = buildPyramidOffsets(3, 0.6);
  assert.equal(pyramid.length, 6); // 3 + 2 + 1
  const cups = buildCupTowerOffsets(3, 0.5, 0.45);
  assert.equal(cups.length, 6); // 3 + 2 + 1

  const grid = new SpatialGrid<{ id: string; pos: { x: number; z: number } }>(8);
  grid.insert({ id: 'near', pos: { x: 2, z: 3 } });
  grid.insert({ id: 'far', pos: { x: 48, z: -45 } });
  const hits = grid.queryRadius(0, 0, 6);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].id, 'near');
});


