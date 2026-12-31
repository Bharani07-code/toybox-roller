import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultMazeSave,
  MAZE_MAPS,
  MAZE_TEXTURE_THEMES,
  normalizeMazeTextureTheme,
  resolveMazeThemeAtmosphere,
} from './mazeConfig';

test('MAZE_TEXTURE_THEMES exposes Toybox, Neon Cyberpunk, and Classic Wood with unique IDs', () => {
  assert.deepEqual(
    MAZE_TEXTURE_THEMES.map((t) => t.id),
    ['toybox', 'neon', 'wood'],
  );
  assert.deepEqual(
    MAZE_TEXTURE_THEMES.map((t) => t.label),
    ['Toybox', 'Neon Cyberpunk', 'Classic Wood'],
  );
});

test('normalizeMazeTextureTheme accepts valid IDs and defaults unknown values to toybox', () => {
  assert.equal(normalizeMazeTextureTheme('toybox'), 'toybox');
  assert.equal(normalizeMazeTextureTheme('neon'), 'neon');
  assert.equal(normalizeMazeTextureTheme('wood'), 'wood');
  assert.equal(normalizeMazeTextureTheme('invalid'), 'toybox');
  assert.equal(normalizeMazeTextureTheme(null), 'toybox');
  assert.equal(normalizeMazeTextureTheme(undefined), 'toybox');
});

test('resolveMazeThemeAtmosphere returns distinct palettes and emissive settings per theme', () => {
  const blocks = MAZE_MAPS[0];
  const toybox = resolveMazeThemeAtmosphere('toybox', blocks);
  const neon = resolveMazeThemeAtmosphere('neon', blocks);
  const wood = resolveMazeThemeAtmosphere('wood', blocks);

  assert.equal(toybox.bgHex, blocks.bgHex);
  assert.equal(toybox.wallEmissiveIntensity, 0);

  assert.notEqual(neon.bgHex, toybox.bgHex);
  assert.ok(neon.wallEmissiveIntensity > 0.5, 'Neon walls should glow via emissive map');
  assert.ok(neon.floorEmissiveIntensity > 0, 'Neon floor should emit subtle grid glow');

  assert.notEqual(wood.surroundHex, toybox.surroundHex);
  assert.notEqual(wood.surroundHex, neon.surroundHex);
  assert.equal(wood.wallEmissiveIntensity, 0);
  assert.ok(wood.wallRoughness > neon.wallRoughness);
});

test('createDefaultMazeSave defaults textureTheme to toybox', () => {
  assert.equal(createDefaultMazeSave().textureTheme, 'toybox');
});
