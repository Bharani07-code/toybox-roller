import test from 'node:test';
import assert from 'node:assert/strict';
import type { StageId } from './config';
import {
  buildPuzzleMapLayout,
  canActivatePlate,
  canPassSizeGate,
  canShatterBarrier,
  computePuzzleMastery,
  getNextUnsolvedTarget,
  isVaultUnlocked,
  PUZZLE_ARENA_SIZES,
} from './puzzleLayout';

const ALL_STAGES: StageId[] = [
  'playroom',
  'blanket_fort',
  'sandbox_patio',
  'kitchen_counter',
  'attic_clockwork',
];

test('all 5 puzzle maps scale across 60x60 to 110x110 and satisfy anti-softlock invariants', () => {
  for (const stage of ALL_STAGES) {
    for (let diff = 0; diff < 5; diff++) {
      const layout = buildPuzzleMapLayout(stage, diff);
      assert.equal(layout.arenaSize, PUZZLE_ARENA_SIZES[diff]);
      assert.ok(layout.checkpoints.length >= 1, `${stage} missing checkpoints`);
      assert.ok(layout.relics.length >= 1 && layout.relics.length <= 3, `${stage} relics out of 1-3 range`);
      assert.ok(layout.vault.requiredLockIds.length >= 2, `${stage} vault needs >=2 locks`);
      assert.ok(layout.cables.length >= layout.vault.requiredLockIds.length, `${stage} cables missing`);

      // If map has a T1 tunnel/sizeGate, verify at least one Shrink Pad exists
      if (layout.sizeGates.some((g) => g.maxTier <= 1)) {
        assert.ok(layout.shrinkPads.length >= 1, `${stage} missing Shrink Pad for T1 tunnel`);
      }

      // Every key color must have a matching pedestal
      const pedColors = new Set(layout.pedestals.map((p) => p.color));
      for (const k of layout.keys) {
        assert.ok(pedColors.has(k.color), `${stage} key ${k.id} has no matching pedestal`);
      }

      // Difficulty scaling flags
      assert.equal(layout.showPassiveCables, diff < 4);
      assert.equal(layout.mandatoryRelics, diff === 4);
      assert.equal(layout.vault.mandatoryRelics, diff === 4);
    }
  }
});

test('size gates restrict larger balls while allowing small balls', () => {
  assert.equal(canPassSizeGate(1, 1), true);
  assert.equal(canPassSizeGate(2, 1), false);
  assert.equal(canPassSizeGate(4, 1), false);
});

test('weight pressure plates activate via sufficient ball tier, block, or Roomba', () => {
  const plate = { requiredTier: 2, acceptsBlock: true, acceptsRoomba: true };
  assert.equal(canActivatePlate(plate, { playerOnTier: 1 }), false);
  assert.equal(canActivatePlate(plate, { playerOnTier: 2 }), true);
  assert.equal(canActivatePlate(plate, { blockPresent: true }), true);
  assert.equal(canActivatePlate(plate, { roombaPresent: true }), true);
  assert.equal(
    canActivatePlate({ requiredTier: 3, acceptsBlock: true, acceptsRoomba: false }, { roombaPresent: true }),
    false
  );
});

test('cracked barriers shatter on Dash, Iron Form, or sufficient tier', () => {
  assert.equal(canShatterBarrier(3, 1, false, false), false);
  assert.equal(canShatterBarrier(3, 1, true, false), true);
  assert.equal(canShatterBarrier(3, 1, false, true), true);
  assert.equal(canShatterBarrier(3, 3, false, false), true);
});

test('vault unlock requires all locks and mandatory relics on Impossible', () => {
  const easy = buildPuzzleMapLayout('playroom', 0);
  const partial = new Set([easy.vault.requiredLockIds[0]]);
  assert.equal(isVaultUnlocked(easy.vault, partial, 0, easy.relics.length), false);
  assert.equal(isVaultUnlocked(easy.vault, new Set(easy.vault.requiredLockIds), 0, easy.relics.length), true);

  const imp = buildPuzzleMapLayout('attic_clockwork', 4);
  const allLocks = new Set(imp.vault.requiredLockIds);
  assert.equal(isVaultUnlocked(imp.vault, allLocks, 2, 3), false);
  assert.equal(isVaultUnlocked(imp.vault, allLocks, 3, 3), true);
});

test('puzzle mastery awards 3 stars S+ only for full relics, zero hints, and under par', () => {
  const sp = computePuzzleMastery({
    cleared: true,
    relicsCollected: 3,
    totalRelics: 3,
    hintsUsed: 0,
    elapsedSec: 120,
    parTimeSec: 150,
  });
  assert.deepEqual(sp, { stars: 3, rank: 'S+' });

  const b = computePuzzleMastery({
    cleared: true,
    relicsCollected: 0,
    totalRelics: 3,
    hintsUsed: 2,
    elapsedSec: 300,
    parTimeSec: 150,
  });
  assert.deepEqual(b, { stars: 1, rank: 'B' });
});

test('smart hint prioritizes held key pedestal over uncollected keys and plates', () => {
  const layout = buildPuzzleMapLayout('playroom', 1);
  const tgt1 = getNextUnsolvedTarget(layout, {
    activeLocks: new Set(),
    collectedKeys: new Set(['key_red']),
    heldKeys: new Set(['red']),
    collectedRelics: new Set(),
    vaultOpen: false,
  });
  assert.equal(tgt1.id, 'ped_red');

  const tgt2 = getNextUnsolvedTarget(layout, {
    activeLocks: new Set(layout.vault.requiredLockIds),
    collectedKeys: new Set(['key_red', 'key_blue']),
    heldKeys: new Set(),
    collectedRelics: new Set(),
    vaultOpen: true,
  });
  assert.equal(tgt2.id, 'vault_main');
});
