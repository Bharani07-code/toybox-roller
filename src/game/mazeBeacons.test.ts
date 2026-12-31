import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEffectiveSfxGain,
  formatSwitchCallout,
  HINT_STUCK_THRESHOLD_SEC,
  shouldPulseHintButton,
} from './mazeConfig';
import { buildGuideCablePoints, computeButtonBounceOffset } from './mazeBeacons';
import { buildMazeLayout } from './mazeGenerator';

test('computeEffectiveSfxGain respects mute, toggle, clamping, and non-finite inputs', () => {
  assert.equal(computeEffectiveSfxGain(false, true, 0.85), 0.85);
  assert.equal(computeEffectiveSfxGain(true, true, 0.85), 0);
  assert.equal(computeEffectiveSfxGain(false, false, 0.85), 0);
  assert.equal(computeEffectiveSfxGain(false, true, 0), 0);
  assert.equal(computeEffectiveSfxGain(false, true, 1.4), 1);
  assert.equal(computeEffectiveSfxGain(false, true, -0.3), 0);
  assert.equal(computeEffectiveSfxGain(false, true, Number.NaN), 0);
});

test('formatSwitchCallout produces readable uppercase progress counters', () => {
  assert.equal(formatSwitchCallout('Switch Activated', 2, 4), 'SWITCH ACTIVATED · 2 / 4');
  assert.equal(formatSwitchCallout('Key', 5, 3), 'KEY · 3 / 3');
  assert.equal(formatSwitchCallout('Glyph Lit', -1, 0), 'GLYPH LIT · 0 / 1');
});

test('shouldPulseHintButton triggers only after threshold when hints are available', () => {
  assert.equal(shouldPulseHintButton(HINT_STUCK_THRESHOLD_SEC - 1, 3, false), false);
  assert.equal(shouldPulseHintButton(HINT_STUCK_THRESHOLD_SEC, 3, false), true);
  assert.equal(shouldPulseHintButton(HINT_STUCK_THRESHOLD_SEC + 10, 0, false), false);
  assert.equal(shouldPulseHintButton(HINT_STUCK_THRESHOLD_SEC + 10, 2, true), false);
});

test('buildGuideCablePoints routes same-level open corridor waypoints', () => {
  const layout = buildMazeLayout(0, 1301);
  const key = layout.keys[0];
  const pts = buildGuideCablePoints(layout, layout.spawn, {
    col: key.col,
    row: key.row,
    level: key.level,
  });
  assert.ok(pts.length >= 2, 'Expected at least start and end waypoints');
  for (const pt of pts) {
    assert.equal(pt.level, layout.spawn.level, 'Cable points must stay on same level');
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.z));
  }
});

test('computeButtonBounceOffset depresses cleanly and settles back to 0', () => {
  assert.equal(computeButtonBounceOffset(0), 0);
  assert.equal(computeButtonBounceOffset(-0.5), 0);
  assert.equal(computeButtonBounceOffset(1), 0);
  assert.ok(computeButtonBounceOffset(0.25) < 0, 'Expected downward press dip early in animation');
  assert.ok(computeButtonBounceOffset(0.85) >= 0, 'Expected slight rebound settle late in animation');
});
