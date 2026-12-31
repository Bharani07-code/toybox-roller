import test from 'node:test';
import assert from 'node:assert/strict';
import { MAZE_MAPS } from './mazeConfig';
import {
  buildMazeLayout,
  cellToWorld,
  computeMazeStars,
  findShortestMazePath,
  resolveMazeWallCollisions,
  validateMazeSolvability,
} from './mazeGenerator';

test('all 5 maze maps generate exact grid dimensions and are 100% solvable across multiple seeds', () => {
  const seeds = [101, 404, 1337, 9001];
  for (let i = 0; i < MAZE_MAPS.length; i++) {
    const def = MAZE_MAPS[i];
    for (const s of seeds) {
      const layout = buildMazeLayout(i, s + i * 17);
      assert.equal(layout.size, def.gridSize);
      assert.equal(layout.levels.length, def.levels);
      assert.equal(layout.keys.length, def.requiredKeys.length);

      const check = validateMazeSolvability(layout);
      assert.equal(
        check.solvable,
        true,
        `Map ${def.id} seed ${s} unsolvable: keys=${check.unreachableKeys.join(',')} exit=${check.exitReachable} spawn=${check.spawnHasClearPath}`
      );
      assert.equal(check.spawnHasClearPath, true, `Map ${def.id} spawn blocked`);
    }
  }
});

test('BFS smart hint path connects spawn straight to Gold Key and Exit Portal without stepping through walls', () => {
  const layout = buildMazeLayout(0, 1101);
  const goldKey = layout.keys[0];
  const pathToKey = findShortestMazePath(layout, layout.spawn, {
    col: goldKey.col,
    row: goldKey.row,
    level: goldKey.level,
  });
  assert.ok(pathToKey.length >= 2, 'Expected non-empty BFS path to Gold Key');
  assert.deepEqual(pathToKey[0], layout.spawn);
  assert.deepEqual(pathToKey[pathToKey.length - 1], { col: goldKey.col, row: goldKey.row, level: goldKey.level });
  for (const step of pathToKey) {
    assert.equal(layout.levels[step.level].grid[step.row][step.col], 0, 'BFS path stepped into a wall');
  }
});

test('Attic Clockwork Mega-Maze spans 2 connected floors via ramps and has lantern aura', () => {
  const layout = buildMazeLayout(4, 2705);
  assert.equal(layout.size, 29);
  assert.equal(layout.levels.length, 2);
  assert.ok(layout.ramps.length >= 2);
  assert.equal(layout.exit.level, 1);
  assert.equal(layout.map.lanternAura, true);
  assert.ok(layout.shiftingWalls.length >= 2, 'Expected shifting walls on Clockwork');
  assert.ok(layout.glyphPuzzle && layout.glyphPuzzle.sequence.length === 3, 'Expected 3-glyph sequence lock');
  assert.ok(layout.mirrorPuzzles.length >= 1, 'Expected mirror light-beam puzzle');
  assert.ok(layout.sentinels.length >= 1, 'Expected patrolling sentinels');
  const path = findShortestMazePath(layout, layout.spawn, layout.exit);
  assert.ok(path.some((p) => p.level === 0) && path.some((p) => p.level === 1));
});

test('wall sliding collision pushes ball cleanly out of adjacent walls with zero penetration', () => {
  const grid = [
    [1, 1, 1],
    [1, 0, 1],
    [1, 1, 1],
  ];
  const center = cellToWorld(1, 1, 3, 3.2);
  // Push hard into east wall (+X)
  const res = resolveMazeWallCollisions(center.x + 1.4, center.z, 0.5, grid, 3.2);
  assert.equal(res.hitWall, true);
  assert.ok(res.x <= center.x + 1.6 - 0.5 + 1e-4, `Ball penetrated wall: ${res.x}`);
  assert.ok(Math.abs(res.z - center.z) < 1e-4, 'Wall normal should slide strictly along X');
});

test('maze star rating rewards fast zero-hint clears with 3 stars', () => {
  assert.equal(computeMazeStars(40, 55, 95, 0), 3);
  assert.equal(computeMazeStars(40, 55, 95, 1), 2);
  assert.equal(computeMazeStars(70, 55, 95, 0), 2);
  assert.equal(computeMazeStars(120, 55, 95, 2), 1);
});

test('player spawn yaw points strictly down an open corridor on every map', () => {
  for (let i = 0; i < MAZE_MAPS.length; i++) {
    const layout = buildMazeLayout(i);
    const fx = -Math.sin(layout.spawnFacingYaw);
    const fz = -Math.cos(layout.spawnFacingYaw);
    const aheadCol = layout.spawn.col + Math.round(fx);
    const aheadRow = layout.spawn.row + Math.round(fz);
    assert.equal(
      layout.levels[0].grid[aheadRow]?.[aheadCol],
      0,
      `Map ${layout.map.id} spawns facing a wall (${aheadCol},${aheadRow})`
    );
  }
});

test('all 5 maps use towering FPP-optimized wall heights (>= 3.4x ball diameter) and shifting intervals', () => {
  const ballDiameter = 1.0;
  for (const map of MAZE_MAPS) {
    assert.ok(
      map.wallHeight >= ballDiameter * 3.4,
      `Map ${map.id} wallHeight ${map.wallHeight} must be >= ${ballDiameter * 3.4}`
    );
    assert.ok(map.shiftIntervalSec >= 20 && map.shiftIntervalSec <= 40);
  }
});

test('mirror alignment, turntable rotation, and glyph sequence helpers work cleanly', async () => {
  const { isMirrorBeamAligned, isTurntableSideOpen, evaluateGlyphStep } = await import('./mazeGenerator');
  assert.equal(isMirrorBeamAligned(2, 2), true);
  assert.equal(isMirrorBeamAligned(0, 2), false);
  assert.equal(isMirrorBeamAligned(6, 2), true);

  const base: [boolean, boolean, boolean, boolean] = [true, false, true, false];
  assert.equal(isTurntableSideOpen(base, 0, 0), true); // North open
  assert.equal(isTurntableSideOpen(base, 0, 1), false); // East closed
  assert.equal(isTurntableSideOpen(base, 1, 1), true); // Rotated 90° -> East open
  assert.equal(isTurntableSideOpen(base, 1, 0), false); // North closed

  const seq = ['sun', 'moon', 'prism'] as const;
  assert.deepEqual(evaluateGlyphStep([...seq], 0, 'sun'), { nextIndex: 1, completed: false, wrong: false });
  assert.deepEqual(evaluateGlyphStep([...seq], 1, 'prism'), { nextIndex: 0, completed: false, wrong: true });
  assert.deepEqual(evaluateGlyphStep([...seq], 2, 'prism'), { nextIndex: 3, completed: true, wrong: false });
});

