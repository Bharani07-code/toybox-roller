import type { PuzzleKeyColor, StageId } from './config';

export interface PuzzleSizeGateDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  maxTier: number;
  hint: string;
}

export interface PuzzleShrinkPadDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface PuzzlePlateDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  requiredTier: number;
  acceptsBlock: boolean;
  acceptsRoomba: boolean;
  latch: boolean;
  targetId: string;
  hint: string;
}

export interface PuzzleKeyDef {
  id: string;
  color: PuzzleKeyColor;
  x: number;
  y: number;
  z: number;
  hint: string;
}

export interface PuzzlePedestalDef {
  id: string;
  color: PuzzleKeyColor;
  x: number;
  y: number;
  z: number;
  targetId: string;
  hint: string;
}

export interface PuzzlePushBlockDef {
  id: string;
  kind: 'wood_cube' | 'giant_marble';
  x: number;
  y: number;
  z: number;
  size: number;
  mass: number;
}

export interface PuzzleSeeSawDef {
  id: string;
  x: number;
  y: number;
  z: number;
  length: number;
  width: number;
  axis: 'x' | 'z';
}

export interface PuzzleConveyorDef {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  dirX: number;
  dirZ: number;
  speed: number;
  switchId: string;
}

export interface PuzzleSwitchToggleDef {
  id: string;
  kind: 'conveyor' | 'nightlight' | 'domino_target' | 'timed_gate';
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  durationSec?: number;
  targetId: string;
  hint: string;
}

export interface PuzzleCannonDef {
  id: string;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  flightSec: number;
}

export interface PuzzleBarrierDef {
  id: string;
  kind: 'cardboard' | 'glass';
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  minTier: number;
}

export interface PuzzleBridgeDef {
  id: string;
  kind: 'starlight' | 'drawbridge' | 'gate';
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  requiredSwitches: number;
}

export interface PuzzleClockGearDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  teeth: number;
  speed: number;
}

export interface PuzzleRelicDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

export interface PuzzleCableDef {
  id: string;
  fromId: string;
  toId: string;
  points: Array<{ x: number; y: number; z: number }>;
}

export interface PuzzleVaultDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  requiredLockIds: string[];
  mandatoryRelics: boolean;
}

export interface PuzzleCheckpointDef {
  id: string;
  chamberName: string;
  x: number;
  y: number;
  z: number;
}

export interface PuzzleMapLayout {
  stageId: StageId;
  title: string;
  subtitle: string;
  diffIdx: number;
  arenaSize: number;
  halfX: number;
  halfZ: number;
  parTimeSec: number;
  timedGateDurationSec: number;
  showPassiveCables: boolean;
  mandatoryRelics: boolean;
  patrolCount: number;
  roombaCount: number;
  bumperCount: number;
  checkpoints: PuzzleCheckpointDef[];
  sizeGates: PuzzleSizeGateDef[];
  shrinkPads: PuzzleShrinkPadDef[];
  plates: PuzzlePlateDef[];
  keys: PuzzleKeyDef[];
  pedestals: PuzzlePedestalDef[];
  pushBlocks: PuzzlePushBlockDef[];
  seeSaws: PuzzleSeeSawDef[];
  conveyors: PuzzleConveyorDef[];
  switches: PuzzleSwitchToggleDef[];
  cannons: PuzzleCannonDef[];
  barriers: PuzzleBarrierDef[];
  bridges: PuzzleBridgeDef[];
  clockGears: PuzzleClockGearDef[];
  relics: PuzzleRelicDef[];
  cables: PuzzleCableDef[];
  vault: PuzzleVaultDef;
  totalObjectives: number;
}

export const PUZZLE_ARENA_SIZES = [60, 70, 82, 96, 110] as const;

export function getPuzzleArenaSize(diffIdx: number): number {
  const idx = Math.max(0, Math.min(PUZZLE_ARENA_SIZES.length - 1, Math.floor(diffIdx)));
  return PUZZLE_ARENA_SIZES[idx];
}

export function getPuzzleDifficultyTuning(diffIdx: number) {
  const idx = Math.max(0, Math.min(4, Math.floor(diffIdx)));
  return {
    arenaSize: PUZZLE_ARENA_SIZES[idx],
    timedGateDurationSec: [12, 10, 8, 7, 6][idx],
    showPassiveCables: idx < 4, // Impossible hides cables until Hint Stage 2+
    mandatoryRelics: idx === 4,
    parTimeSec: [150, 175, 200, 225, 270][idx],
    patrolCount: [0, 1, 2, 2, 3][idx],
    roombaCount: [0, 0, 1, 2, 3][idx],
    bumperCount: [2, 4, 6, 10, 14][idx],
  };
}

/**
 * Pure helper: creates a neat orthogonal + elevated floor cable path connecting two points.
 */
function makeCablePoints(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): Array<{ x: number; y: number; z: number }> {
  const sameLevel = Math.abs(by - ay) < 0.2;
  if (sameLevel) {
    const midZ = (az + bz) * 0.5;
    return [
      { x: ax, y: ay + 0.07, z: az },
      { x: ax, y: ay + 0.07, z: midZ },
      { x: bx, y: by + 0.07, z: midZ },
      { x: bx, y: by + 0.07, z: bz },
    ];
  }
  // Hug lower floor up to the loft front edge, climb vertically straight up the wall, then hug loft deck
  const wallZ = Math.min(az - 0.5, bz + (az - bz) * 0.38);
  const lowY = Math.min(ay, by) + 0.07;
  const highY = Math.max(ay, by) + 0.07;
  return [
    { x: ax, y: lowY, z: az },
    { x: ax, y: lowY, z: wallZ },
    { x: ax, y: highY, z: wallZ },
    { x: bx, y: highY, z: wallZ },
    { x: bx, y: highY, z: bz },
  ];
}

export function buildPuzzleMapLayout(stageId: StageId, diffIdx: number): PuzzleMapLayout {
  const safeDiff = Math.max(0, Math.min(4, Math.floor(diffIdx)));
  const tuning = getPuzzleDifficultyTuning(safeDiff);
  const arenaSize = tuning.arenaSize;
  const halfX = arenaSize * 0.56;
  const halfZ = arenaSize * 0.5;
  const loftHeight = Math.max(2.65, Math.min(4.2, 2.3 + arenaSize * 0.017));
  const loftFrontZ = -halfZ * 0.46;
  const loftZ = (loftFrontZ - halfZ) * 0.54;

  const sizeGates: PuzzleSizeGateDef[] = [];
  const shrinkPads: PuzzleShrinkPadDef[] = [];
  const plates: PuzzlePlateDef[] = [];
  const keys: PuzzleKeyDef[] = [];
  const pedestals: PuzzlePedestalDef[] = [];
  const pushBlocks: PuzzlePushBlockDef[] = [];
  const seeSaws: PuzzleSeeSawDef[] = [];
  const conveyors: PuzzleConveyorDef[] = [];
  const switches: PuzzleSwitchToggleDef[] = [];
  const cannons: PuzzleCannonDef[] = [];
  const barriers: PuzzleBarrierDef[] = [];
  const bridges: PuzzleBridgeDef[] = [];
  const clockGears: PuzzleClockGearDef[] = [];
  const relics: PuzzleRelicDef[] = [];
  const checkpoints: PuzzleCheckpointDef[] = [];

  const vaultPos = { x: 0, y: loftHeight, z: loftZ };
  const requiredLockIds: string[] = [];

  // Base hub checkpoint (always Chamber 1)
  checkpoints.push({
    id: 'cp_hub',
    chamberName: 'Central Hub',
    x: 0,
    y: 0,
    z: Math.max(4.5, halfZ * 0.25),
  });

  // Always place an anti-softlock Shrink Pad cleanly near the Central Hub / tiny-tunnel wing
  shrinkPads.push({
    id: 'shrink_hub',
    x: -halfX * 0.24,
    y: 0,
    z: halfZ * 0.12,
    radius: 2.1,
  });

  let title = 'Sunlit Playroom';
  let subtitle = 'Weight & Tunnel Trial';

  if (stageId === 'playroom') {
    title = 'Sunlit Playroom';
    subtitle = 'Weight & Tunnel Trial';
    checkpoints.push(
      { id: 'cp_west', chamberName: 'Tunnel Shelf', x: -halfX * 0.55, y: 0, z: halfZ * 0.08 },
      { id: 'cp_east', chamberName: 'Chest Gallery', x: halfX * 0.52, y: 0, z: halfZ * 0.08 },
      { id: 'cp_vault', chamberName: 'Vault Loft', x: 0, y: loftHeight, z: loftFrontZ - 3.2 }
    );

    // 1. Tiny under-shelf tunnel for Red Key
    sizeGates.push({
      id: 'gate_tiny_play',
      label: 'T1 TUNNEL',
      x: -halfX * 0.58,
      y: 0,
      z: halfZ * 0.18,
      width: 3.4,
      depth: 2.6,
      maxTier: 1,
      hint: 'Use the Shrink Pad (hold F) to roll through the T1 tunnel!',
    });
    keys.push({
      id: 'key_red',
      color: 'red',
      x: -halfX * 0.72,
      y: 0,
      z: halfZ * 0.42,
      hint: 'Grab the Red Key tucked behind the T1 tunnel!',
    });
    pedestals.push({
      id: 'ped_red',
      color: 'red',
      x: -halfX * 0.22,
      y: 0,
      z: loftFrontZ + 4.4,
      targetId: 'vault_main',
      hint: 'Bring the Red Key to the Red Socket near the loft!',
    });
    requiredLockIds.push('ped_red');

    // 2. Wooden ruler see-saw bridge on the east lane
    seeSaws.push({
      id: 'seesaw_play',
      x: halfX * 0.34,
      y: 0.45,
      z: halfZ * 0.28,
      length: 7.4,
      width: 2.6,
      axis: 'x',
    });

    // 3. Domino chain switch to unlock Blue Key barrier
    switches.push({
      id: 'sw_domino_play',
      kind: 'domino_target',
      label: 'CHEST SWITCH',
      x: halfX * 0.62,
      y: 0,
      z: halfZ * 0.02,
      radius: 1.5,
      targetId: 'barrier_chest',
      hint: 'Dash through the dominoes or hit the East Chest Switch!',
    });
    barriers.push({
      id: 'barrier_chest',
      kind: 'cardboard',
      x: halfX * 0.54,
      y: 0,
      z: halfZ * 0.42,
      width: 5.2,
      height: 3.1,
      depth: 1.1,
      minTier: 2,
    });
    keys.push({
      id: 'key_blue',
      color: 'blue',
      x: halfX * 0.66,
      y: 0,
      z: halfZ * 0.62,
      hint: 'Crack the cardboard barrier for the Blue Key!',
    });
    pedestals.push({
      id: 'ped_blue',
      color: 'blue',
      x: halfX * 0.22,
      y: 0,
      z: loftFrontZ + 4.4,
      targetId: 'vault_main',
      hint: 'Slot the Blue Key into the Blue Socket!',
    });
    requiredLockIds.push('ped_blue');

    // 4. Two-plate weight lock + pushable Wooden Block
    pushBlocks.push({
      id: 'blk_play_1',
      kind: 'wood_cube',
      x: -halfX * 0.38,
      y: 0,
      z: halfZ * 0.56,
      size: 1.5,
      mass: 2,
    });
    plates.push(
      {
        id: 'plate_play_1',
        label: 'T2 WEIGHT',
        x: -halfX * 0.14,
        y: 0,
        z: halfZ * 0.44,
        radius: 1.65,
        requiredTier: 2,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Roll at Tier 2+ or push the Wooden Cube onto the West Plate!',
      },
      {
        id: 'plate_play_2',
        label: 'T1 PLATE',
        x: halfX * 0.14,
        y: 0,
        z: halfZ * 0.44,
        radius: 1.65,
        requiredTier: 1,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Step on the East Weight Plate to power the vault!',
      }
    );
    requiredLockIds.push('plate_play_1', 'plate_play_2');

    // Secret Golden Relics (1–3)
    relics.push(
      { id: 'relic_play_1', label: 'Nook Relic', x: -halfX * 0.78, y: 0.4, z: -halfZ * 0.08 },
      { id: 'relic_play_2', label: 'Loft Relic', x: -halfX * 0.68, y: loftHeight + 0.5, z: loftZ - 2.0 },
      { id: 'relic_play_3', label: 'Bay Relic', x: 0, y: 0.4, z: halfZ * 0.78 }
    );

    // Extra timed gate & shrink pad for Medium+
    if (safeDiff >= 2) {
      shrinkPads.push({ id: 'shrink_east', x: halfX * 0.4, y: 0, z: halfZ * 0.54, radius: 1.9 });
      switches.push({
        id: 'sw_timed_play',
        kind: 'timed_gate',
        label: 'VAULT GATE',
        x: 0,
        y: 0,
        z: halfZ * 0.24,
        radius: 1.45,
        durationSec: tuning.timedGateDurationSec,
        targetId: 'gate_vault_timed',
        hint: 'Hit the Timed Switch and Dash through before it closes!',
      });
      bridges.push({
        id: 'gate_vault_timed',
        kind: 'gate',
        x: 0,
        y: loftHeight,
        z: loftFrontZ + 1.0,
        width: 5.5,
        height: 3.6,
        depth: 0.9,
        requiredSwitches: 1,
      });
    }
  } else if (stageId === 'blanket_fort') {
    title = 'Bedtime Blanket Fort';
    subtitle = 'Light, Bounce & Bridge Puzzle';
    checkpoints.push(
      { id: 'cp_west', chamberName: 'Lantern Wing', x: -halfX * 0.55, y: 0, z: halfZ * 0.1 },
      { id: 'cp_east', chamberName: 'Starlight Loft', x: halfX * 0.55, y: 0, z: halfZ * 0.1 },
      { id: 'cp_vault', chamberName: 'Pillow Crown', x: 0, y: loftHeight, z: loftFrontZ - 3.2 }
    );

    // Night-light switches solidifying starlight bridges
    switches.push(
      {
        id: 'sw_light_1',
        kind: 'nightlight',
        label: 'STAR LAMP A',
        x: -halfX * 0.55,
        y: 0,
        z: halfZ * 0.34,
        radius: 1.6,
        targetId: 'bridge_star_west',
        hint: 'Light Star Lamp A to solidify the West Starlight Bridge!',
      },
      {
        id: 'sw_light_2',
        kind: 'nightlight',
        label: 'STAR LAMP B',
        x: halfX * 0.55,
        y: 0,
        z: halfZ * 0.34,
        radius: 1.6,
        targetId: 'bridge_star_east',
        hint: 'Light Star Lamp B to solidify the East Starlight Bridge!',
      }
    );
    bridges.push(
      {
        id: 'bridge_star_west',
        kind: 'starlight',
        x: -halfX * 0.42,
        y: loftHeight * 0.55,
        z: loftFrontZ + 4.8,
        width: 4.0,
        height: 0.35,
        depth: 6.2,
        requiredSwitches: 1,
      },
      {
        id: 'bridge_star_east',
        kind: 'starlight',
        x: halfX * 0.42,
        y: loftHeight * 0.55,
        z: loftFrontZ + 4.8,
        width: 4.0,
        height: 0.35,
        depth: 6.2,
        requiredSwitches: 1,
      }
    );

    // Pillow cannon launch to upper fort loft
    cannons.push({
      id: 'cannon_fort_w',
      x: -halfX * 0.68,
      y: 0,
      z: halfZ * 0.56,
      targetX: -halfX * 0.52,
      targetY: loftHeight + 0.3,
      targetZ: loftZ,
      flightSec: 1.1,
    });
    cannons.push({
      id: 'cannon_fort_e',
      x: halfX * 0.68,
      y: 0,
      z: halfZ * 0.56,
      targetX: halfX * 0.52,
      targetY: loftHeight + 0.3,
      targetZ: loftZ,
      flightSec: 1.1,
    });

    // 3-Color Key Sequence
    keys.push(
      { id: 'key_red', color: 'red', x: -halfX * 0.52, y: loftHeight, z: loftZ + 1.0, hint: 'Bounce up or launch to grab the Red Key!' },
      { id: 'key_blue', color: 'blue', x: halfX * 0.52, y: loftHeight, z: loftZ + 1.0, hint: 'Launch from the East Cannon for the Blue Key!' },
      { id: 'key_mint', color: 'mint', x: 0, y: 0, z: halfZ * 0.68, hint: 'Find the Mint Key tucked inside the South Blanket Bay!' }
    );
    pedestals.push(
      { id: 'ped_red', color: 'red', x: -halfX * 0.25, y: 0, z: halfZ * 0.22, targetId: 'vault_main', hint: 'Bring the Red Key to the Red Pedestal!' },
      { id: 'ped_blue', color: 'blue', x: 0, y: 0, z: halfZ * 0.44, targetId: 'vault_main', hint: 'Bring the Blue Key to the Blue Pedestal!' },
      { id: 'ped_mint', color: 'mint', x: halfX * 0.25, y: 0, z: halfZ * 0.22, targetId: 'vault_main', hint: 'Bring the Mint Key to the Mint Pedestal!' }
    );
    requiredLockIds.push('ped_red', 'ped_blue', 'ped_mint');

    sizeGates.push({
      id: 'gate_tiny_fort',
      label: 'T1 FORT HOLE',
      x: 0,
      y: 0,
      z: halfZ * 0.56,
      width: 3.4,
      depth: 2.5,
      maxTier: 1,
      hint: 'Shrink down to slip through the blanket mouse-hole!',
    });

    relics.push(
      { id: 'relic_fort_1', label: 'Moon Relic', x: -halfX * 0.72, y: loftHeight + 0.5, z: loftZ - 1.5 },
      { id: 'relic_fort_2', label: 'Pillow Relic', x: halfX * 0.72, y: loftHeight + 0.5, z: loftZ - 1.5 },
      { id: 'relic_fort_3', label: 'Cloud Relic', x: -halfX * 0.34, y: 0.4, z: halfZ * 0.76 }
    );
  } else if (stageId === 'sandbox_patio') {
    title = 'Backyard Sandbox & Patio';
    subtitle = 'Momentum, Conveyor & Cannon Lab';
    checkpoints.push(
      { id: 'cp_west', chamberName: 'Conveyor Deck', x: -halfX * 0.52, y: 0, z: halfZ * 0.14 },
      { id: 'cp_east', chamberName: 'Cannon Terrace', x: halfX * 0.52, y: 0, z: halfZ * 0.14 },
      { id: 'cp_vault', chamberName: 'Deck Summit', x: 0, y: loftHeight, z: loftFrontZ - 3.2 }
    );

    // Reversible conveyor belts + wall toggle switches
    switches.push(
      {
        id: 'sw_conv_w',
        kind: 'conveyor',
        label: 'BELT FLIP W',
        x: -halfX * 0.64,
        y: 0,
        z: halfZ * 0.08,
        radius: 1.5,
        targetId: 'conv_west',
        hint: 'Hit Belt Flip W to reverse the West Conveyor!',
      },
      {
        id: 'sw_conv_e',
        kind: 'conveyor',
        label: 'BELT FLIP E',
        x: halfX * 0.64,
        y: 0,
        z: halfZ * 0.08,
        radius: 1.5,
        targetId: 'conv_east',
        hint: 'Hit Belt Flip E to redirect the East Conveyor!',
      }
    );
    conveyors.push(
      {
        id: 'conv_west',
        x: -halfX * 0.44,
        y: 0,
        z: halfZ * 0.34,
        width: 3.4,
        depth: 10.5,
        dirX: 0,
        dirZ: -1,
        speed: 7.5,
        switchId: 'sw_conv_w',
      },
      {
        id: 'conv_east',
        x: halfX * 0.44,
        y: 0,
        z: halfZ * 0.34,
        width: 3.4,
        depth: 10.5,
        dirX: 0,
        dirZ: 1,
        speed: 7.5,
        switchId: 'sw_conv_e',
      }
    );

    pushBlocks.push(
      { id: 'blk_sand_1', kind: 'giant_marble', x: -halfX * 0.44, y: 0, z: halfZ * 0.56, size: 1.45, mass: 2 },
      { id: 'blk_sand_2', kind: 'wood_cube', x: halfX * 0.44, y: 0, z: halfZ * 0.2, size: 1.5, mass: 2 }
    );
    plates.push(
      {
        id: 'plate_sand_1',
        label: 'DECK PLATE W',
        x: -halfX * 0.44,
        y: 0,
        z: loftFrontZ + 3.6,
        radius: 1.85,
        requiredTier: 2,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Roll the Giant Marble along the West Conveyor onto the plate!',
      },
      {
        id: 'plate_sand_2',
        label: 'DECK PLATE E',
        x: halfX * 0.44,
        y: 0,
        z: halfZ * 0.68,
        radius: 1.85,
        requiredTier: 2,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Let the East Conveyor carry the cube onto the South Deck Plate!',
      }
    );
    requiredLockIds.push('plate_sand_1', 'plate_sand_2');

    // Aimed Toy Cannons across patio gaps
    cannons.push(
      {
        id: 'cannon_sand_1',
        x: -halfX * 0.72,
        y: 0,
        z: halfZ * 0.52,
        targetX: 0,
        targetY: loftHeight + 0.4,
        targetZ: loftZ + 2.2,
        flightSec: 1.25,
      },
      {
        id: 'cannon_sand_2',
        x: halfX * 0.72,
        y: 0,
        z: halfZ * 0.52,
        targetX: halfX * 0.55,
        targetY: loftHeight + 0.4,
        targetZ: loftZ,
        flightSec: 1.15,
      }
    );

    keys.push({
      id: 'key_gold',
      color: 'gold',
      x: halfX * 0.55,
      y: loftHeight,
      z: loftZ,
      hint: 'Fire the East Toy Cannon to reach the Gold Key!',
    });
    pedestals.push({
      id: 'ped_gold',
      color: 'gold',
      x: 0,
      y: 0,
      z: halfZ * 0.5,
      targetId: 'vault_main',
      hint: 'Deliver the Gold Key to the Patio Pedestal!',
    });
    requiredLockIds.push('ped_gold');

    relics.push(
      { id: 'relic_sand_1', label: 'Shell Relic', x: -halfX * 0.76, y: 0.4, z: halfZ * 0.74 },
      { id: 'relic_sand_2', label: 'Bucket Relic', x: halfX * 0.76, y: 0.4, z: halfZ * 0.74 },
      { id: 'relic_sand_3', label: 'Sun Relic', x: -halfX * 0.68, y: loftHeight + 0.5, z: loftZ - 1.2 }
    );
  } else if (stageId === 'kitchen_counter') {
    title = 'Giant Kitchen Counter';
    subtitle = 'Butter-Drift, Shrink-Gate & Timing';
    checkpoints.push(
      { id: 'cp_west', chamberName: 'Pantry Tunnel', x: -halfX * 0.52, y: 0, z: halfZ * 0.14 },
      { id: 'cp_east', chamberName: 'Butter Drift Lane', x: halfX * 0.52, y: 0, z: halfZ * 0.14 },
      { id: 'cp_vault', chamberName: 'Cookie Vault', x: 0, y: loftHeight, z: loftFrontZ - 3.2 }
    );

    shrinkPads.push({ id: 'shrink_pantry', x: halfX * 0.34, y: 0, z: halfZ * 0.42, radius: 2.0 });

    // Dual tiny pantry gates + glass barriers
    sizeGates.push(
      {
        id: 'gate_pantry_w',
        label: 'T1 PANTRY W',
        x: -halfX * 0.58,
        y: 0,
        z: halfZ * 0.28,
        width: 3.4,
        depth: 2.5,
        maxTier: 1,
        hint: 'Shrink on the pad to slip into the West Pantry!',
      },
      {
        id: 'gate_pantry_e',
        label: 'T1 PANTRY E',
        x: halfX * 0.58,
        y: 0,
        z: halfZ * 0.28,
        width: 3.4,
        depth: 2.5,
        maxTier: 1,
        hint: 'Shrink on the pad to slip into the East Pantry!',
      }
    );
    barriers.push(
      {
        id: 'glass_kitchen_1',
        kind: 'glass',
        x: -halfX * 0.24,
        y: 0,
        z: halfZ * 0.46,
        width: 4.8,
        height: 3.0,
        depth: 0.7,
        minTier: 3,
      },
      {
        id: 'glass_kitchen_2',
        kind: 'glass',
        x: halfX * 0.24,
        y: 0,
        z: halfZ * 0.46,
        width: 4.8,
        height: 3.0,
        depth: 0.7,
        minTier: 3,
      }
    );

    // Timed Cookie Jar gate switch
    switches.push({
      id: 'sw_cookie_timer',
      kind: 'timed_gate',
      label: 'TIMER SWITCH',
      x: 0,
      y: 0,
      z: halfZ * 0.62,
      radius: 1.6,
      durationSec: tuning.timedGateDurationSec,
      targetId: 'gate_cookie_timed',
      hint: 'Hit the Timer Switch and butter-drift north before the gate shuts!',
    });
    bridges.push({
      id: 'gate_cookie_timed',
      kind: 'gate',
      x: 0,
      y: loftHeight,
      z: loftFrontZ + 1.0,
      width: 6.0,
      height: 3.6,
      depth: 0.9,
      requiredSwitches: 1,
    });

    keys.push(
      { id: 'key_red', color: 'red', x: -halfX * 0.7, y: 0, z: halfZ * 0.52, hint: 'West Pantry holds the Red Key!' },
      { id: 'key_mint', color: 'mint', x: halfX * 0.7, y: 0, z: halfZ * 0.52, hint: 'East Pantry holds the Mint Key!' }
    );
    pedestals.push(
      { id: 'ped_red', color: 'red', x: -halfX * 0.3, y: 0, z: loftFrontZ + 4.4, targetId: 'vault_main', hint: 'Socket the Red Key at the North Counter!' },
      { id: 'ped_mint', color: 'mint', x: halfX * 0.3, y: 0, z: loftFrontZ + 4.4, targetId: 'vault_main', hint: 'Socket the Mint Key at the North Counter!' }
    );
    requiredLockIds.push('ped_red', 'ped_mint');

    seeSaws.push({
      id: 'seesaw_kitchen',
      x: 0,
      y: 0.48,
      z: halfZ * 0.32,
      length: 7.8,
      width: 2.8,
      axis: 'z',
    });

    plates.push({
      id: 'plate_kitchen_big',
      label: 'T3 WEIGHT',
      x: -halfX * 0.24,
      y: 0,
      z: halfZ * 0.68,
      radius: 1.9,
      requiredTier: 3,
      acceptsBlock: true,
      acceptsRoomba: false,
      latch: true,
      targetId: 'vault_main',
      hint: 'Smash the glass barrier and weigh down the T3 plate!',
    });
    requiredLockIds.push('plate_kitchen_big');

    relics.push(
      { id: 'relic_kitch_1', label: 'Honey Relic', x: -halfX * 0.76, y: 0.4, z: halfZ * 0.76 },
      { id: 'relic_kitch_2', label: 'Cookie Relic', x: halfX * 0.76, y: 0.4, z: halfZ * 0.76 },
      { id: 'relic_kitch_3', label: 'Whisk Relic', x: 0, y: loftHeight + 0.5, z: loftZ - 2.6 }
    );
  } else {
    // Map 5: Grand Attic Clockwork — Advanced Master Finale
    title = 'Grand Attic Clockwork';
    subtitle = 'Gears, Roomba Herding & 3-Switch Core';
    checkpoints.push(
      { id: 'cp_west', chamberName: 'Mainspring West', x: -halfX * 0.54, y: 0, z: halfZ * 0.14 },
      { id: 'cp_east', chamberName: 'Gearworks East', x: halfX * 0.54, y: 0, z: halfZ * 0.14 },
      { id: 'cp_vault', chamberName: 'Clockwork Core', x: 0, y: loftHeight, z: loftFrontZ - 3.2 }
    );

    // Interlocking giant rotating wooden clock gears placed ahead of the starting hub
    clockGears.push(
      { id: 'gear_c', x: 0, y: 0.14, z: -halfZ * 0.14, radius: 5.2, teeth: 14, speed: 0.45 },
      { id: 'gear_w', x: -9.6, y: 0.14, z: -halfZ * 0.14, radius: 4.4, teeth: 12, speed: -0.54 },
      { id: 'gear_e', x: 9.6, y: 0.14, z: -halfZ * 0.14, radius: 4.4, teeth: 12, speed: -0.54 }
    );

    // Synchronized multi-plate weight lock + Roomba herding plate
    pushBlocks.push(
      { id: 'blk_clock_1', kind: 'wood_cube', x: -halfX * 0.58, y: 0, z: halfZ * 0.56, size: 1.55, mass: 2 },
      { id: 'blk_clock_2', kind: 'giant_marble', x: halfX * 0.58, y: 0, z: halfZ * 0.56, size: 1.5, mass: 3 }
    );
    plates.push(
      {
        id: 'plate_clock_1',
        label: 'T2 GEAR W',
        x: -halfX * 0.34,
        y: 0,
        z: halfZ * 0.58,
        radius: 1.85,
        requiredTier: 2,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Push the Wooden Cube or grow to T2 on the West Gear Plate!',
      },
      {
        id: 'plate_clock_2',
        label: 'ROOMBA PAD',
        x: 0,
        y: 0,
        z: halfZ * 0.66,
        radius: 2.0,
        requiredTier: 2,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Lure a Roomba or roll at T2+ onto the Center Core Plate!',
      },
      {
        id: 'plate_clock_3',
        label: 'T3 GEAR E',
        x: halfX * 0.34,
        y: 0,
        z: halfZ * 0.58,
        radius: 1.85,
        requiredTier: 3,
        acceptsBlock: true,
        acceptsRoomba: true,
        latch: true,
        targetId: 'vault_main',
        hint: 'Roll the Giant Marble or reach T3 on the East Gear Plate!',
      }
    );
    requiredLockIds.push('plate_clock_1', 'plate_clock_2', 'plate_clock_3');

    // Final Gold Key behind T1 tunnel + cannon escape
    sizeGates.push({
      id: 'gate_clock_t1',
      label: 'T1 CHIME',
      x: -halfX * 0.62,
      y: 0,
      z: halfZ * 0.14,
      width: 3.3,
      depth: 2.5,
      maxTier: 1,
      hint: 'Shrink on the pad to enter the Mainspring Tunnel!',
    });
    keys.push({
      id: 'key_gold',
      color: 'gold',
      x: -halfX * 0.72,
      y: 0,
      z: halfZ * 0.36,
      hint: 'Collect the Master Gold Key inside the Mainspring!',
    });
    pedestals.push({
      id: 'ped_gold',
      color: 'gold',
      x: 0,
      y: 0,
      z: loftFrontZ + 4.4,
      targetId: 'vault_main',
      hint: 'Socket the Master Gold Key directly below the Vault!',
    });
    requiredLockIds.push('ped_gold');

    cannons.push({
      id: 'cannon_clock_e',
      x: halfX * 0.72,
      y: 0,
      z: halfZ * 0.24,
      targetX: 0,
      targetY: loftHeight + 0.3,
      targetZ: loftZ + 2.4,
      flightSec: 1.25,
    });

    relics.push(
      { id: 'relic_clock_1', label: 'Pendulum Relic', x: -halfX * 0.74, y: loftHeight + 0.5, z: loftZ },
      { id: 'relic_clock_2', label: 'Gear Relic', x: halfX * 0.74, y: loftHeight + 0.5, z: loftZ },
      { id: 'relic_clock_3', label: 'Crown Relic', x: 0, y: 0.4, z: halfZ * 0.8 }
    );
  }

  const vault: PuzzleVaultDef = {
    id: 'vault_main',
    x: vaultPos.x,
    y: vaultPos.y,
    z: vaultPos.z,
    radius: 2.4,
    requiredLockIds,
    mandatoryRelics: tuning.mandatoryRelics,
  };

  // Build glowing dotted floor cables connecting EVERY lock trigger -> its target!
  const targetCoords = new Map<string, { x: number; y: number; z: number }>();
  targetCoords.set(vault.id, vaultPos);
  for (const b of bridges) targetCoords.set(b.id, { x: b.x, y: b.y, z: b.z });
  for (const bar of barriers) targetCoords.set(bar.id, { x: bar.x, y: bar.y, z: bar.z });
  for (const c of conveyors) targetCoords.set(c.id, { x: c.x, y: c.y, z: c.z });

  const cables: PuzzleCableDef[] = [];
  for (const p of plates) {
    const tgt = targetCoords.get(p.targetId) ?? vaultPos;
    cables.push({
      id: `cable_${p.id}`,
      fromId: p.id,
      toId: p.targetId,
      points: makeCablePoints(p.x, p.y, p.z, tgt.x, tgt.y, tgt.z),
    });
  }
  for (const ped of pedestals) {
    const tgt = targetCoords.get(ped.targetId) ?? vaultPos;
    cables.push({
      id: `cable_${ped.id}`,
      fromId: ped.id,
      toId: ped.targetId,
      points: makeCablePoints(ped.x, ped.y, ped.z, tgt.x, tgt.y, tgt.z),
    });
  }
  for (const sw of switches) {
    const tgt = targetCoords.get(sw.targetId) ?? vaultPos;
    cables.push({
      id: `cable_${sw.id}`,
      fromId: sw.id,
      toId: sw.targetId,
      points: makeCablePoints(sw.x, sw.y, sw.z, tgt.x, tgt.y, tgt.z),
    });
  }

  return {
    stageId,
    title,
    subtitle,
    diffIdx: safeDiff,
    arenaSize,
    halfX,
    halfZ,
    parTimeSec: tuning.parTimeSec,
    timedGateDurationSec: tuning.timedGateDurationSec,
    showPassiveCables: tuning.showPassiveCables,
    mandatoryRelics: tuning.mandatoryRelics,
    patrolCount: tuning.patrolCount,
    roombaCount: tuning.roombaCount,
    bumperCount: tuning.bumperCount,
    checkpoints,
    sizeGates,
    shrinkPads,
    plates,
    keys,
    pedestals,
    pushBlocks,
    seeSaws,
    conveyors,
    switches,
    cannons,
    barriers,
    bridges,
    clockGears,
    relics,
    cables,
    vault,
    totalObjectives: requiredLockIds.length,
  };
}

/* ================= PURE PUZZLE RULE HELPERS ================= */

export function canPassSizeGate(playerTier: number, gateMaxTier: number): boolean {
  return playerTier <= gateMaxTier;
}

export function canActivatePlate(
  plate: Pick<PuzzlePlateDef, 'requiredTier' | 'acceptsBlock' | 'acceptsRoomba'>,
  opts: { playerOnTier?: number; blockPresent?: boolean; roombaPresent?: boolean }
): boolean {
  if (opts.playerOnTier !== undefined && opts.playerOnTier >= plate.requiredTier) return true;
  if (plate.acceptsBlock && opts.blockPresent) return true;
  if (plate.acceptsRoomba && opts.roombaPresent) return true;
  return false;
}

export function canShatterBarrier(
  barrierMinTier: number,
  playerTier: number,
  isDashBurst: boolean,
  hasIronForm: boolean
): boolean {
  return isDashBurst || hasIronForm || playerTier >= barrierMinTier;
}

export function isVaultUnlocked(
  vault: PuzzleVaultDef,
  activeLockIds: Set<string>,
  relicsCollected: number,
  totalRelics: number
): boolean {
  for (const id of vault.requiredLockIds) {
    if (!activeLockIds.has(id)) return false;
  }
  if (vault.mandatoryRelics && totalRelics > 0 && relicsCollected < totalRelics) {
    return false;
  }
  return true;
}

export interface PuzzleMasteryResult {
  stars: number;
  rank: 'S+' | 'S' | 'A' | 'B';
}

export function computePuzzleMastery(opts: {
  cleared: boolean;
  relicsCollected: number;
  totalRelics: number;
  hintsUsed: number;
  elapsedSec: number;
  parTimeSec: number;
}): PuzzleMasteryResult {
  if (!opts.cleared) return { stars: 0, rank: 'B' };
  const allRelics = opts.totalRelics === 0 || opts.relicsCollected >= opts.totalRelics;
  const underPar = opts.elapsedSec <= opts.parTimeSec;
  const zeroHints = opts.hintsUsed === 0;

  if (allRelics && underPar && zeroHints) return { stars: 3, rank: 'S+' };
  if ((allRelics && zeroHints) || (underPar && zeroHints) || (allRelics && underPar)) {
    return { stars: 3, rank: 'S' };
  }
  if (underPar || zeroHints || opts.relicsCollected > 0) return { stars: 2, rank: 'A' };
  return { stars: 1, rank: 'B' };
}

export interface PuzzleHintTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  clue: string;
}

export function getNextUnsolvedTarget(
  layout: PuzzleMapLayout,
  state: {
    activeLocks: Set<string>;
    collectedKeys: Set<string>;
    heldKeys: Set<PuzzleKeyColor>;
    collectedRelics: Set<string>;
    vaultOpen: boolean;
  }
): PuzzleHintTarget {
  // 1. If holding a key, point straight to its matching socket pedestal
  for (const ped of layout.pedestals) {
    if (!state.activeLocks.has(ped.id) && state.heldKeys.has(ped.color)) {
      return { id: ped.id, x: ped.x, y: ped.y, z: ped.z, clue: ped.hint };
    }
  }
  // 2. Otherwise point to an uncollected key
  for (const k of layout.keys) {
    if (!state.collectedKeys.has(k.id)) {
      return { id: k.id, x: k.x, y: k.y, z: k.z, clue: k.hint };
    }
  }
  // 3. Otherwise point to an inactive required pressure plate
  for (const p of layout.plates) {
    if (!state.activeLocks.has(p.id)) {
      return { id: p.id, x: p.x, y: p.y, z: p.z, clue: p.hint };
    }
  }
  // 4. Mandatory relics before exit on Impossible
  if (layout.mandatoryRelics) {
    for (const r of layout.relics) {
      if (!state.collectedRelics.has(r.id)) {
        return {
          id: r.id,
          x: r.x,
          y: r.y,
          z: r.z,
          clue: `Collect Golden Relic (${r.label}) to unlock the Vault!`,
        };
      }
    }
  }
  // 5. Vault open — head straight to the Master Goal Vault!
  if (state.vaultOpen) {
    return {
      id: layout.vault.id,
      x: layout.vault.x,
      y: layout.vault.y,
      z: layout.vault.z,
      clue: 'The Master Vault is OPEN — roll inside to clear!',
    };
  }
  // 6. Fallback to first unsolved switch
  for (const sw of layout.switches) {
    if (!state.activeLocks.has(sw.id)) {
      return { id: sw.id, x: sw.x, y: sw.y, z: sw.z, clue: sw.hint };
    }
  }
  return {
    id: layout.vault.id,
    x: layout.vault.x,
    y: layout.vault.y,
    z: layout.vault.z,
    clue: 'Roll into the glowing Master Vault on the upper loft!',
  };
}
