import * as THREE from 'three';
import { COLORS, PALETTE, type StageId, type ToyType } from './config';
import type { MaterialLibrary } from './materials';

/**
 * Shared geometry pool so repeated toys reuse GPU buffers efficiently.
 */
export class ToyGeometryPool {
  private geos: Record<string, THREE.BufferGeometry> = {};

  constructor() {
    this.geos = {
      cubeOuter: new THREE.BoxGeometry(0.48, 0.48, 0.48),
      cubeBandY: new THREE.BoxGeometry(0.38, 0.51, 0.38),
      cubeBandX: new THREE.BoxGeometry(0.51, 0.38, 0.38),
      cubeBandZ: new THREE.BoxGeometry(0.38, 0.38, 0.51),
      marbleCore: new THREE.SphereGeometry(0.24, 14, 12),
      marbleSwirl: new THREE.TorusGeometry(0.16, 0.045, 7, 14),
      toyRing: new THREE.TorusGeometry(0.27, 0.095, 9, 18),
      starMain: new THREE.OctahedronGeometry(0.29, 0),
      starCross: new THREE.OctahedronGeometry(0.23, 0),
      starAura: new THREE.TorusGeometry(0.44, 0.025, 6, 20),
      carBody: new THREE.BoxGeometry(0.58, 0.24, 0.98),
      carCabin: new THREE.BoxGeometry(0.46, 0.25, 0.48),
      carWheel: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
      carHub: new THREE.CylinderGeometry(0.06, 0.06, 0.11, 8),
      carHeadlight: new THREE.SphereGeometry(0.055, 8, 6),
      duckBody: new THREE.SphereGeometry(0.34, 14, 12),
      duckHead: new THREE.SphereGeometry(0.22, 14, 12),
      duckWing: new THREE.SphereGeometry(0.16, 10, 8),
      duckBeak: new THREE.ConeGeometry(0.095, 0.22, 10),
      duckEye: new THREE.SphereGeometry(0.036, 8, 6),
      cone1: new THREE.CylinderGeometry(0.32, 0.38, 0.2, 14),
      cone2: new THREE.CylinderGeometry(0.24, 0.3, 0.2, 14),
      cone3: new THREE.CylinderGeometry(0.16, 0.22, 0.2, 14),
      coneTop: new THREE.SphereGeometry(0.13, 10, 8),
      crayonBody: new THREE.CylinderGeometry(0.14, 0.14, 0.74, 12),
      crayonWrap: new THREE.CylinderGeometry(0.146, 0.146, 0.34, 12),
      crayonTip: new THREE.ConeGeometry(0.14, 0.25, 12),
      castleBase: new THREE.BoxGeometry(1.06, 0.74, 1.06),
      castleTowerA: new THREE.CylinderGeometry(0.27, 0.27, 1.12, 12),
      castleRoofA: new THREE.ConeGeometry(0.34, 0.56, 12),
      castleTowerB: new THREE.CylinderGeometry(0.23, 0.23, 0.96, 12),
      castleRoofB: new THREE.ConeGeometry(0.3, 0.48, 12),
      castleDoor: new THREE.BoxGeometry(0.3, 0.42, 0.12),
      trainChassis: new THREE.BoxGeometry(0.82, 0.42, 1.48),
      trainCab: new THREE.BoxGeometry(0.74, 0.62, 0.58),
      trainRoof: new THREE.BoxGeometry(0.82, 0.1, 0.66),
      trainBoiler: new THREE.CylinderGeometry(0.28, 0.28, 0.78, 12),
      trainStack: new THREE.CylinderGeometry(0.12, 0.16, 0.34, 10),
      trainWheel: new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12),
      beachCore: new THREE.SphereGeometry(0.62, 16, 14),
      beachBand: new THREE.TorusGeometry(0.57, 0.095, 7, 18),
      beachCap: new THREE.SphereGeometry(0.17, 10, 8),
      teddyTorso: new THREE.SphereGeometry(0.5, 14, 12),
      teddyHead: new THREE.SphereGeometry(0.36, 14, 12),
      teddyEar: new THREE.SphereGeometry(0.14, 10, 8),
      teddySnout: new THREE.SphereGeometry(0.15, 10, 8),
      teddyNose: new THREE.SphereGeometry(0.055, 8, 6),
      teddyArm: new THREE.CapsuleGeometry(0.14, 0.26, 6, 8),
      teddyBow: new THREE.BoxGeometry(0.28, 0.12, 0.12),
      topCone: new THREE.ConeGeometry(0.74, 0.68, 18),
      topRim: new THREE.CylinderGeometry(0.76, 0.76, 0.16, 18),
      topHandle: new THREE.CylinderGeometry(0.12, 0.13, 0.48, 10),
      topCap: new THREE.SphereGeometry(0.15, 10, 8),
      magArch: new THREE.TorusGeometry(0.32, 0.11, 10, 18, Math.PI),
      magLeg: new THREE.BoxGeometry(0.22, 0.34, 0.22),
      magTip: new THREE.BoxGeometry(0.22, 0.15, 0.22),
      robBody: new THREE.BoxGeometry(0.68, 0.68, 0.48),
      robHead: new THREE.BoxGeometry(0.56, 0.44, 0.44),
      robEye: new THREE.SphereGeometry(0.08, 8, 6),
      robArm: new THREE.BoxGeometry(0.16, 0.44, 0.18),
      robKeyRing: new THREE.TorusGeometry(0.14, 0.04, 7, 12),
      rcSpoiler: new THREE.BoxGeometry(0.56, 0.08, 0.2),
      rcAnt: new THREE.CylinderGeometry(0.018, 0.018, 0.65, 6),
      roombaBody: new THREE.CylinderGeometry(0.86, 0.88, 0.26, 22),
      roombaRim: new THREE.TorusGeometry(0.85, 0.06, 8, 22),
      roombaBtn: new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12),
      // v5/v6 Ecosystem, Destructibles & Ball Form Pickups
      frogBody: new THREE.SphereGeometry(0.28, 12, 10),
      frogLeg: new THREE.SphereGeometry(0.13, 8, 6),
      mouseBody: new THREE.SphereGeometry(0.22, 12, 10),
      mouseEar: new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10),
      mouseTail: new THREE.CylinderGeometry(0.018, 0.028, 0.34, 6),
      bugShell: new THREE.SphereGeometry(0.23, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      bugSpot: new THREE.SphereGeometry(0.045, 6, 5),
      dollLower: new THREE.SphereGeometry(0.38, 14, 12),
      dollUpper: new THREE.SphereGeometry(0.27, 14, 12),
      dollFace: new THREE.SphereGeometry(0.16, 10, 8),
      giftBox: new THREE.BoxGeometry(0.68, 0.56, 0.68),
      giftLid: new THREE.BoxGeometry(0.74, 0.14, 0.74),
      giftRibbonX: new THREE.BoxGeometry(0.72, 0.62, 0.12),
      giftRibbonZ: new THREE.BoxGeometry(0.12, 0.62, 0.72),
      heliBody: new THREE.SphereGeometry(0.28, 12, 10),
      heliTail: new THREE.BoxGeometry(0.12, 0.12, 0.55),
      heliRotor: new THREE.BoxGeometry(1.1, 0.04, 0.11),
      planeWing: new THREE.ConeGeometry(0.46, 0.92, 3),
      dominoSlab: new THREE.BoxGeometry(0.16, 0.86, 0.44),
      cupCone: new THREE.CylinderGeometry(0.2, 0.28, 0.52, 14),
      formOrb: new THREE.SphereGeometry(0.32, 14, 12),
      formRing: new THREE.TorusGeometry(0.46, 0.06, 8, 20),
    };
  }

  public get(name: string): THREE.BufferGeometry {
    return this.geos[name];
  }

  public dispose(): void {
    Object.values(this.geos).forEach((g) => g.dispose());
  }
}

function addPart(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export interface BuiltToy {
  group: THREE.Group;
  auraRing?: THREE.Mesh;
}

/**
 * Builds composite 3-12 part stylized PBR toy meshes pivoted at bottom-center (y = 0).
 */
export function buildToyMesh(
  type: ToyType,
  colorIdx: number,
  mats: MaterialLibrary,
  geos: ToyGeometryPool
): BuiltToy {
  const g = new THREE.Group();
  const c1 = PALETTE[colorIdx % PALETTE.length];
  const c2 = PALETTE[(colorIdx + 2) % PALETTE.length];
  const c3 = PALETTE[(colorIdx + 4) % PALETTE.length];
  let auraRing: THREE.Mesh | undefined;

  switch (type) {
    case 'alphabet_cube': {
      addPart(g, geos.get('cubeOuter'), mats.get(COLORS.WOOD_LIGHT, 'wood'), 0, 0.24, 0);
      addPart(g, geos.get('cubeBandY'), mats.get(c1, 'wood'), 0, 0.24, 0);
      addPart(g, geos.get('cubeBandX'), mats.get(c2, 'wood'), 0, 0.24, 0);
      addPart(g, geos.get('cubeBandZ'), mats.get(COLORS.CREAM, 'wood'), 0, 0.24, 0);
      break;
    }
    case 'marble': {
      addPart(g, geos.get('marbleCore'), mats.get(c1, 'plastic'), 0, 0.24, 0);
      addPart(g, geos.get('marbleSwirl'), mats.get(c2, 'plastic'), 0, 0.24, 0, Math.PI / 3, 0.4, 0, false);
      break;
    }
    case 'toy_ring': {
      addPart(g, geos.get('toyRing'), mats.get(c1, 'plastic'), 0, 0.1, 0, Math.PI / 2, 0, 0);
      break;
    }
    case 'gold_star': {
      const goldMat = mats.get(COLORS.GOLD, 'metal', 0.42);
      const innerMat = mats.get(COLORS.YELLOW, 'metal', 0.35);
      addPart(g, geos.get('starMain'), goldMat, 0, 0.34, 0);
      addPart(g, geos.get('starCross'), innerMat, 0, 0.34, 0, 0, Math.PI / 4, Math.PI / 4);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.YELLOW, 'plastic', 0.72),
        0,
        0.34,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      break;
    }
    case 'toy_car': {
      addPart(g, geos.get('carBody'), mats.get(c1, 'plastic'), 0, 0.24, 0);
      addPart(g, geos.get('carCabin'), mats.get(c2, 'plastic'), 0, 0.46, -0.04);
      addPart(g, geos.get('carHeadlight'), mats.get(COLORS.YELLOW, 'plastic', 0.4), -0.18, 0.25, 0.49, 0, 0, 0, false);
      addPart(g, geos.get('carHeadlight'), mats.get(COLORS.YELLOW, 'plastic', 0.4), 0.18, 0.25, 0.49, 0, 0, 0, false);
      const wMat = mats.get(COLORS.DARK, 'rubber');
      const hubMat = mats.get(COLORS.CREAM, 'metal');
      [
        [-0.3, 0.14, 0.29],
        [0.3, 0.14, 0.29],
        [-0.3, 0.14, -0.29],
        [0.3, 0.14, -0.29],
      ].forEach(([x, y, z]) => {
        addPart(g, geos.get('carWheel'), wMat, x, y, z, 0, 0, Math.PI / 2);
        addPart(g, geos.get('carHub'), hubMat, x, y, z, 0, 0, Math.PI / 2, false);
      });
      break;
    }
    case 'rubber_duck': {
      const yellow = mats.get(COLORS.YELLOW, 'plastic');
      const orange = mats.get(COLORS.ORANGE, 'plastic');
      const eye = mats.get(COLORS.DARK, 'plastic');
      addPart(g, geos.get('duckBody'), yellow, 0, 0.31, -0.05);
      addPart(g, geos.get('duckHead'), yellow, 0, 0.63, 0.15);
      addPart(g, geos.get('duckWing'), yellow, -0.28, 0.34, -0.06, 0, 0, 0.35, false);
      addPart(g, geos.get('duckWing'), yellow, 0.28, 0.34, -0.06, 0, 0, -0.35, false);
      addPart(g, geos.get('duckBeak'), orange, 0, 0.6, 0.38, Math.PI / 2, 0, 0);
      addPart(g, geos.get('duckEye'), eye, -0.088, 0.69, 0.31, 0, 0, 0, false);
      addPart(g, geos.get('duckEye'), eye, 0.088, 0.69, 0.31, 0, 0, 0, false);
      break;
    }
    case 'stacking_cones': {
      addPart(g, geos.get('cone1'), mats.get(c1, 'plastic'), 0, 0.1, 0);
      addPart(g, geos.get('cone2'), mats.get(c2, 'plastic'), 0, 0.3, 0);
      addPart(g, geos.get('cone3'), mats.get(c3, 'plastic'), 0, 0.5, 0);
      addPart(g, geos.get('coneTop'), mats.get(COLORS.YELLOW, 'plastic'), 0, 0.68, 0);
      break;
    }
    case 'mini_crayon': {
      addPart(g, geos.get('crayonBody'), mats.get(c1, 'matte'), 0, 0.14, 0, 0, 0, Math.PI / 2);
      addPart(g, geos.get('crayonWrap'), mats.get(COLORS.CREAM, 'matte'), 0, 0.14, 0, 0, 0, Math.PI / 2, false);
      addPart(g, geos.get('crayonTip'), mats.get(c1, 'plastic'), 0.49, 0.14, 0, 0, 0, -Math.PI / 2);
      break;
    }
    case 'castle_block': {
      addPart(g, geos.get('castleBase'), mats.get(COLORS.WOOD_LIGHT, 'wood'), 0, 0.37, 0);
      addPart(g, geos.get('castleDoor'), mats.get(COLORS.WOOD_DARK, 'wood'), 0, 0.21, 0.5, 0, 0, 0, false);
      addPart(g, geos.get('castleTowerA'), mats.get(c1, 'wood'), -0.36, 0.56, -0.36);
      addPart(g, geos.get('castleRoofA'), mats.get(c2, 'wood'), -0.36, 1.38, -0.36);
      addPart(g, geos.get('castleTowerB'), mats.get(c1, 'wood'), 0.36, 0.48, 0.36);
      addPart(g, geos.get('castleRoofB'), mats.get(c2, 'wood'), 0.36, 1.19, 0.36);
      break;
    }
    case 'toy_train': {
      addPart(g, geos.get('trainChassis'), mats.get(c1, 'wood'), 0, 0.36, 0);
      addPart(g, geos.get('trainCab'), mats.get(c2, 'wood'), 0, 0.84, -0.38);
      addPart(g, geos.get('trainRoof'), mats.get(COLORS.WOOD_DARK, 'wood'), 0, 1.17, -0.38);
      addPart(g, geos.get('trainBoiler'), mats.get(c3, 'plastic'), 0, 0.68, 0.24, Math.PI / 2, 0, 0);
      addPart(g, geos.get('trainStack'), mats.get(COLORS.DARK, 'metal'), 0, 1.0, 0.46);
      const wMat = mats.get(COLORS.YELLOW, 'plastic');
      [
        [-0.43, 0.2, 0.42],
        [0.43, 0.2, 0.42],
        [-0.43, 0.2, -0.42],
        [0.43, 0.2, -0.42],
      ].forEach(([x, y, z]) => {
        addPart(g, geos.get('trainWheel'), wMat, x, y, z, 0, 0, Math.PI / 2);
      });
      break;
    }
    case 'beach_ball': {
      addPart(g, geos.get('beachCore'), mats.get(COLORS.CREAM, 'plastic'), 0, 0.62, 0);
      addPart(g, geos.get('beachBand'), mats.get(c1, 'plastic'), 0, 0.62, 0, 0, 0, 0, false);
      addPart(g, geos.get('beachBand'), mats.get(c2, 'plastic'), 0, 0.62, 0, 0, Math.PI / 2, 0, false);
      addPart(g, geos.get('beachCap'), mats.get(c3, 'plastic'), 0, 1.18, 0, 0, 0, 0, false);
      break;
    }
    case 'teddy_block': {
      const fur = mats.get(COLORS.TEDDY, 'felt');
      const lightFur = mats.get(COLORS.TEDDY_LIGHT, 'felt');
      addPart(g, geos.get('teddyTorso'), fur, 0, 0.5, 0);
      addPart(g, geos.get('teddyHead'), fur, 0, 1.08, 0.04);
      addPart(g, geos.get('teddyEar'), fur, -0.28, 1.38, 0);
      addPart(g, geos.get('teddyEar'), fur, 0.28, 1.38, 0);
      addPart(g, geos.get('teddySnout'), lightFur, 0, 1.02, 0.31, 0, 0, 0, false);
      addPart(g, geos.get('teddyNose'), mats.get(COLORS.DARK, 'rubber'), 0, 1.08, 0.44, 0, 0, 0, false);
      addPart(g, geos.get('teddyArm'), fur, -0.45, 0.62, 0.08, 0.3, 0, 0.55);
      addPart(g, geos.get('teddyArm'), fur, 0.45, 0.62, 0.08, 0.3, 0, -0.55);
      addPart(g, geos.get('teddyBow'), mats.get(c1, 'felt'), 0, 0.78, 0.42, 0, 0, 0, false);
      break;
    }
    case 'spinning_top': {
      addPart(g, geos.get('topCone'), mats.get(COLORS.PURPLE, 'metal', 0.14), 0, 0.34, 0, Math.PI, 0, 0);
      addPart(g, geos.get('topRim'), mats.get(COLORS.GOLD, 'metal', 0.35), 0, 0.7, 0);
      addPart(g, geos.get('topHandle'), mats.get(COLORS.CORAL, 'plastic'), 0, 0.98, 0);
      addPart(g, geos.get('topCap'), mats.get(COLORS.YELLOW, 'metal', 0.4), 0, 1.24, 0);
      auraRing = addPart(
        g,
        new THREE.TorusGeometry(0.95, 0.04, 8, 24),
        mats.get(COLORS.GOLD, 'plastic', 0.65),
        0,
        0.16,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      break;
    }
    case 'magnet_pickup': {
      const redMat = mats.get(COLORS.MAGNET_RED, 'plastic', 0.28);
      const silverMat = mats.get(COLORS.ROBOT_SILVER, 'metal', 0.18);
      const holder = new THREE.Group();
      addPart(holder, geos.get('magArch'), redMat, 0, 0.52, 0);
      addPart(holder, geos.get('magLeg'), redMat, -0.32, 0.36, 0);
      addPart(holder, geos.get('magLeg'), redMat, 0.32, 0.36, 0);
      addPart(holder, geos.get('magTip'), silverMat, -0.32, 0.14, 0);
      addPart(holder, geos.get('magTip'), silverMat, 0.32, 0.14, 0);
      holder.rotation.x = 0.18;
      g.add(holder);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.SKY, 'plastic', 0.78),
        0,
        0.38,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      auraRing.scale.setScalar(1.35);
      break;
    }
    case 'wind_up_robot': {
      const bodyMat = mats.get(COLORS.ROBOT_SILVER, 'metal');
      const accentMat = mats.get(COLORS.SKY, 'plastic');
      const eyeMat = mats.get(COLORS.YELLOW, 'plastic', 0.85);
      addPart(g, geos.get('robBody'), bodyMat, 0, 0.52, 0);
      addPart(g, geos.get('robHead'), accentMat, 0, 1.08, 0);
      addPart(g, geos.get('robEye'), eyeMat, -0.14, 1.1, 0.22, 0, 0, 0, false);
      addPart(g, geos.get('robEye'), eyeMat, 0.14, 1.1, 0.22, 0, 0, 0, false);
      addPart(g, geos.get('robArm'), mats.get(COLORS.CORAL, 'plastic'), -0.44, 0.56, 0, 0.25, 0, 0.15);
      addPart(g, geos.get('robArm'), mats.get(COLORS.CORAL, 'plastic'), 0.44, 0.56, 0, -0.25, 0, -0.15);
      addPart(g, geos.get('robArm'), mats.get(COLORS.DARK, 'rubber'), -0.18, 0.22, 0);
      addPart(g, geos.get('robArm'), mats.get(COLORS.DARK, 'rubber'), 0.18, 0.22, 0);
      // Brass wind-up key on back
      const key = addPart(g, geos.get('robKeyRing'), mats.get(COLORS.GOLD, 'metal', 0.25), 0, 0.58, -0.36);
      key.name = 'wind_key';
      break;
    }
    case 'rc_car': {
      addPart(g, geos.get('carBody'), mats.get(COLORS.CORAL, 'plastic', 0.08), 0, 0.24, 0);
      addPart(g, geos.get('carCabin'), mats.get(COLORS.DARK, 'plastic'), 0, 0.45, -0.05);
      addPart(g, geos.get('rcSpoiler'), mats.get(COLORS.YELLOW, 'plastic'), 0, 0.56, -0.42);
      addPart(g, geos.get('rcAnt'), mats.get(COLORS.DARK, 'metal'), -0.2, 0.8, -0.32, 0, 0, 0, false);
      addPart(g, geos.get('carHeadlight'), mats.get(COLORS.GOLD, 'plastic', 0.9), -0.18, 0.26, 0.49, 0, 0, 0, false);
      addPart(g, geos.get('carHeadlight'), mats.get(COLORS.GOLD, 'plastic', 0.9), 0.18, 0.26, 0.49, 0, 0, 0, false);
      const wMat = mats.get(COLORS.DARK, 'rubber');
      [
        [-0.31, 0.14, 0.29],
        [0.31, 0.14, 0.29],
        [-0.31, 0.14, -0.29],
        [0.31, 0.14, -0.29],
      ].forEach(([x, y, z]) => {
        addPart(g, geos.get('carWheel'), wMat, x, y, z, 0, 0, Math.PI / 2);
      });
      break;
    }
    case 'roomba': {
      addPart(g, geos.get('roombaBody'), mats.get(COLORS.ROOMBA_SLATE, 'plastic'), 0, 0.13, 0);
      addPart(g, geos.get('roombaRim'), mats.get(COLORS.DARK, 'rubber'), 0, 0.12, 0, Math.PI / 2, 0, 0);
      addPart(g, geos.get('roombaBtn'), mats.get(COLORS.MINT, 'plastic', 0.65), 0, 0.28, 0, 0, 0, 0, false);
      auraRing = addPart(
        g,
        new THREE.TorusGeometry(0.68, 0.032, 7, 22),
        mats.get(COLORS.TEAL, 'plastic', 0.7),
        0,
        0.27,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      break;
    }
    case 'frog': {
      const green = mats.get(COLORS.FROG_GREEN, 'plastic');
      const cream = mats.get(COLORS.CREAM, 'plastic');
      const dark = mats.get(COLORS.DARK, 'plastic');
      const body = addPart(g, geos.get('frogBody'), green, 0, 0.24, 0);
      body.scale.set(1.05, 0.78, 1.12);
      addPart(g, geos.get('frogLeg'), green, -0.24, 0.14, -0.14);
      addPart(g, geos.get('frogLeg'), green, 0.24, 0.14, -0.14);
      addPart(g, geos.get('duckEye'), cream, -0.12, 0.42, 0.18, 0, 0, 0, false).scale.setScalar(2.1);
      addPart(g, geos.get('duckEye'), cream, 0.12, 0.42, 0.18, 0, 0, 0, false).scale.setScalar(2.1);
      addPart(g, geos.get('duckEye'), dark, -0.12, 0.43, 0.25, 0, 0, 0, false).scale.setScalar(1.05);
      addPart(g, geos.get('duckEye'), dark, 0.12, 0.43, 0.25, 0, 0, 0, false).scale.setScalar(1.05);
      break;
    }
    case 'mouse': {
      const gray = mats.get(COLORS.MOUSE_GRAY, 'felt');
      const pink = mats.get(COLORS.PINK, 'plastic');
      const dark = mats.get(COLORS.DARK, 'plastic');
      const body = addPart(g, geos.get('mouseBody'), gray, 0, 0.18, 0);
      body.scale.set(0.95, 0.8, 1.35);
      addPart(g, geos.get('mouseEar'), gray, -0.14, 0.34, 0.12, Math.PI / 2, 0, 0.2);
      addPart(g, geos.get('mouseEar'), gray, 0.14, 0.34, 0.12, Math.PI / 2, 0, -0.2);
      addPart(g, geos.get('duckEye'), pink, 0, 0.18, 0.31, 0, 0, 0, false).scale.setScalar(1.25);
      addPart(g, geos.get('duckEye'), dark, -0.07, 0.24, 0.22, 0, 0, 0, false);
      addPart(g, geos.get('duckEye'), dark, 0.07, 0.24, 0.22, 0, 0, 0, false);
      addPart(g, geos.get('mouseTail'), pink, 0, 0.13, -0.39, Math.PI / 2 + 0.18, 0, 0, false);
      break;
    }
    case 'bug': {
      const red = mats.get(COLORS.CORAL, 'plastic');
      const dark = mats.get(COLORS.DARK, 'plastic');
      addPart(g, geos.get('bugShell'), red, 0, 0.06, 0).scale.set(1.05, 0.9, 1.18);
      addPart(g, geos.get('bugSpot'), dark, -0.1, 0.2, -0.04, 0, 0, 0, false);
      addPart(g, geos.get('bugSpot'), dark, 0.1, 0.2, 0.05, 0, 0, 0, false);
      addPart(g, geos.get('bugSpot'), dark, 0, 0.25, -0.12, 0, 0, 0, false);
      addPart(g, geos.get('duckEye'), dark, 0, 0.12, 0.24, 0, 0, 0, false).scale.setScalar(2.2);
      break;
    }
    case 'matryoshka': {
      const lower = addPart(g, geos.get('dollLower'), mats.get(c1, 'wood'), 0, 0.36, 0);
      lower.scale.set(0.95, 1.12, 0.95);
      addPart(g, geos.get('dollUpper'), mats.get(COLORS.GOLD, 'wood'), 0, 0.84, 0);
      addPart(g, geos.get('dollFace'), mats.get(COLORS.CREAM, 'wood'), 0, 0.88, 0.14, 0, 0, 0, false);
      addPart(g, geos.get('duckEye'), mats.get(COLORS.DARK, 'plastic'), -0.06, 0.9, 0.28, 0, 0, 0, false);
      addPart(g, geos.get('duckEye'), mats.get(COLORS.DARK, 'plastic'), 0.06, 0.9, 0.28, 0, 0, 0, false);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.GOLD, 'plastic', 0.6),
        0,
        0.1,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      auraRing.scale.setScalar(1.3);
      break;
    }
    case 'gift_box': {
      addPart(g, geos.get('giftBox'), mats.get(c1, 'matte'), 0, 0.28, 0);
      addPart(g, geos.get('giftLid'), mats.get(c2, 'matte'), 0, 0.58, 0);
      addPart(g, geos.get('giftRibbonX'), mats.get(COLORS.GOLD, 'metal', 0.2), 0, 0.31, 0, 0, 0, 0, false);
      addPart(g, geos.get('giftRibbonZ'), mats.get(COLORS.GOLD, 'metal', 0.2), 0, 0.31, 0, 0, 0, 0, false);
      addPart(g, geos.get('starMain'), mats.get(COLORS.GOLD, 'metal', 0.4), 0, 0.78, 0, 0, Math.PI / 4, 0, false).scale.setScalar(0.55);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.PINK, 'plastic', 0.55),
        0,
        0.08,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      auraRing.scale.setScalar(1.38);
      break;
    }
    case 'helicopter': {
      const body = addPart(g, geos.get('heliBody'), mats.get(COLORS.SKY, 'plastic', 0.16), 0, 0.3, 0);
      body.scale.set(0.95, 0.82, 1.35);
      addPart(g, geos.get('heliTail'), mats.get(COLORS.YELLOW, 'plastic'), 0, 0.32, -0.52);
      const rotor = addPart(g, geos.get('heliRotor'), mats.get(COLORS.DARK, 'metal'), 0, 0.58, 0, 0, 0, 0, false);
      rotor.name = 'rotor';
      addPart(g, geos.get('carWheel'), mats.get(COLORS.CORAL, 'plastic'), 0, 0.34, -0.78, 0, 0, Math.PI / 2, false).scale.setScalar(0.9);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.SKY, 'plastic', 0.75),
        0,
        0.08,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      auraRing.scale.setScalar(1.45);
      break;
    }
    case 'paper_plane': {
      const white = mats.get(COLORS.CREAM, 'matte', 0.15);
      const wing = addPart(g, geos.get('planeWing'), white, 0, 0.28, 0, Math.PI / 2, 0, 0);
      wing.scale.set(1.1, 1.0, 0.22);
      const keel = addPart(g, geos.get('giftRibbonZ'), mats.get(COLORS.SKY, 'matte'), 0, 0.18, 0, 0, 0, 0, false);
      keel.scale.set(0.4, 0.28, 1.0);
      auraRing = addPart(
        g,
        geos.get('starAura'),
        mats.get(COLORS.GOLD, 'plastic', 0.65),
        0,
        0.1,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      auraRing.scale.setScalar(1.3);
      break;
    }
    case 'domino': {
      addPart(g, geos.get('dominoSlab'), mats.get(c1, 'wood'), 0, 0.43, 0);
      addPart(g, geos.get('bugSpot'), mats.get(COLORS.CREAM, 'plastic'), 0.085, 0.64, 0, 0, 0, 0, false).scale.setScalar(0.8);
      addPart(g, geos.get('bugSpot'), mats.get(COLORS.CREAM, 'plastic'), -0.085, 0.64, 0, 0, 0, 0, false).scale.setScalar(0.8);
      addPart(g, geos.get('bugSpot'), mats.get(COLORS.CREAM, 'plastic'), 0.085, 0.24, 0, 0, 0, 0, false).scale.setScalar(0.8);
      addPart(g, geos.get('bugSpot'), mats.get(COLORS.CREAM, 'plastic'), -0.085, 0.24, 0, 0, 0, 0, false).scale.setScalar(0.8);
      break;
    }
    case 'cup_piece': {
      addPart(g, geos.get('cupCone'), mats.get(c1, 'plastic'), 0, 0.26, 0);
      break;
    }
    case 'form_turbo':
    case 'form_spring':
    case 'form_bubble':
    case 'form_iron': {
      const hex =
        type === 'form_turbo'
          ? COLORS.CORAL
          : type === 'form_spring'
            ? COLORS.MINT
            : type === 'form_bubble'
              ? COLORS.SOAP_AQUA
              : COLORS.IRON_STEEL;
      addPart(g, geos.get('formOrb'), mats.get(hex, type === 'form_iron' ? 'metal' : 'plastic', 0.45), 0, 0.42, 0);
      auraRing = addPart(
        g,
        geos.get('formRing'),
        mats.get(hex, 'plastic', 0.8),
        0,
        0.42,
        0,
        Math.PI / 2,
        0,
        0,
        false
      );
      break;
    }
  }

  return { group: g, auraRing };
}

export interface BuiltBossToy {
  group: THREE.Group;
  hpParts: THREE.Object3D[];
  auraRing: THREE.Mesh;
}

/**
 * Builds the dramatic centerpiece Boss Toy for each of the 4 playable stages.
 */
export function buildBossToyMesh(
  stageId: StageId,
  mats: MaterialLibrary,
  geos: ToyGeometryPool
): BuiltBossToy {
  const g = new THREE.Group();
  const hpParts: THREE.Object3D[] = [];

  if (stageId === 'blanket_fort') {
    // Plush Dino Boss
    const dinoMat = mats.get(COLORS.DINO_GREEN, 'felt');
    const bellyMat = mats.get(COLORS.YELLOW, 'felt');
    const body = addPart(g, new THREE.SphereGeometry(1.45, 18, 16), dinoMat, 0, 1.5, 0);
    body.scale.set(1.0, 1.25, 0.95);
    const belly = addPart(g, new THREE.SphereGeometry(1.0, 14, 12), bellyMat, 0, 1.35, 0.65);
    belly.scale.set(0.8, 1.0, 0.55);
    const head = addPart(g, new THREE.SphereGeometry(0.95, 16, 14), dinoMat, 0, 3.2, 0.45);
    head.scale.set(0.95, 0.85, 1.2);
    const snout = addPart(g, new THREE.SphereGeometry(0.55, 12, 10), dinoMat, 0, 3.05, 1.3);
    const eyeW = mats.get(COLORS.CREAM, 'plastic');
    const eyeB = mats.get(COLORS.DARK, 'plastic');
    addPart(g, geos.get('duckEye'), eyeW, -0.45, 3.45, 1.0, 0, 0, 0, false).scale.setScalar(5.5);
    addPart(g, geos.get('duckEye'), eyeW, 0.45, 3.45, 1.0, 0, 0, 0, false).scale.setScalar(5.5);
    addPart(g, geos.get('duckEye'), eyeB, -0.45, 3.45, 1.18, 0, 0, 0, false).scale.setScalar(2.6);
    addPart(g, geos.get('duckEye'), eyeB, 0.45, 3.45, 1.18, 0, 0, 0, false).scale.setScalar(2.6);
    // Dorsal spikes act as breakable HP segments
    for (let i = 0; i < 3; i++) {
      const sp = addPart(
        g,
        new THREE.ConeGeometry(0.32, 0.72, 10),
        mats.get(COLORS.PURPLE, 'felt', 0.25),
        0,
        4.1 - i * 0.85,
        -0.1 - i * 0.65,
        -0.6,
        0,
        0
      );
      hpParts.push(sp);
    }
    hpParts.push(snout);
  } else if (stageId === 'sandbox_patio') {
    // Wind-Up Mecha Robot Boss
    const silver = mats.get(COLORS.ROBOT_SILVER, 'metal', 0.08);
    const accent = mats.get(COLORS.CORAL, 'plastic', 0.15);
    const gold = mats.get(COLORS.GOLD, 'metal', 0.3);
    addPart(g, new THREE.BoxGeometry(2.4, 2.2, 1.7), silver, 0, 1.75, 0);
    const chest = addPart(g, new THREE.BoxGeometry(1.4, 0.9, 0.2), mats.get(COLORS.TEAL, 'plastic', 0.55), 0, 1.85, 0.88);
    const head = addPart(g, new THREE.BoxGeometry(1.65, 1.2, 1.3), mats.get(COLORS.SKY, 'metal', 0.12), 0, 3.5, 0);
    addPart(g, new THREE.SphereGeometry(0.24, 10, 8), mats.get(COLORS.YELLOW, 'plastic', 0.9), -0.4, 3.55, 0.66, 0, 0, 0, false);
    addPart(g, new THREE.SphereGeometry(0.24, 10, 8), mats.get(COLORS.YELLOW, 'plastic', 0.9), 0.4, 3.55, 0.66, 0, 0, 0, false);
    const lArm = addPart(g, new THREE.BoxGeometry(0.65, 1.7, 0.65), accent, -1.65, 1.9, 0);
    const rArm = addPart(g, new THREE.BoxGeometry(0.65, 1.7, 0.65), accent, 1.65, 1.9, 0);
    addPart(g, new THREE.BoxGeometry(0.75, 0.85, 0.95), mats.get(COLORS.DARK, 'rubber'), -0.65, 0.42, 0);
    addPart(g, new THREE.BoxGeometry(0.75, 0.85, 0.95), mats.get(COLORS.DARK, 'rubber'), 0.65, 0.42, 0);
    const key = addPart(g, new THREE.TorusGeometry(0.55, 0.13, 8, 16), gold, 0, 2.2, -1.05);
    key.name = 'wind_key';
    hpParts.push(chest, lArm, rArm, head);
  } else if (stageId === 'kitchen_counter') {
    // Mega Cookie Jar Boss
    const jarMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff6e5,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const cookieMat = mats.get(COLORS.COOKIE_BROWN, 'matte');
    const chipMat = mats.get(COLORS.WOOD_DARK, 'matte');
    addPart(g, new THREE.CylinderGeometry(1.55, 1.72, 2.6, 22), jarMat, 0, 1.35, 0);
    addPart(g, new THREE.CylinderGeometry(1.38, 1.5, 0.48, 22), mats.get(COLORS.CORAL, 'plastic'), 0, 2.8, 0);
    addPart(g, new THREE.SphereGeometry(0.45, 12, 10), mats.get(COLORS.GOLD, 'metal', 0.28), 0, 3.35, 0);
    // Decorative giant cookies protruding around the jar rim
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const ck = addPart(
        g,
        new THREE.CylinderGeometry(0.62, 0.62, 0.18, 16),
        cookieMat,
        Math.cos(a) * 1.4,
        2.1 + (i % 2) * 0.4,
        Math.sin(a) * 1.4,
        Math.PI / 2,
        a,
        0
      );
      addPart(g, geos.get('bugSpot'), chipMat, Math.cos(a) * 1.48, 2.15 + (i % 2) * 0.4, Math.sin(a) * 1.48, 0, 0, 0, false).scale.setScalar(2.4);
      hpParts.push(ck);
    }
  } else {
    // Classic Stage 1: Giant Wooden Tower Boss
    const colors = [COLORS.CORAL, COLORS.YELLOW, COLORS.SKY, COLORS.MINT];
    for (let i = 0; i < 3; i++) {
      const size = 2.6 - i * 0.45;
      const blk = addPart(
        g,
        new THREE.BoxGeometry(size, 1.15, size),
        mats.get(colors[i], 'wood', 0.08),
        0,
        0.58 + i * 1.16,
        0
      );
      blk.rotation.y = i * 0.25;
      hpParts.push(blk);
    }
    const crown = addPart(
      g,
      new THREE.ConeGeometry(0.95, 1.35, 14),
      mats.get(COLORS.GOLD, 'metal', 0.35),
      0,
      4.15,
      0
    );
    hpParts.push(crown);
  }

  const auraRing = addPart(
    g,
    new THREE.TorusGeometry(2.35, 0.08, 8, 32),
    mats.get(COLORS.GOLD, 'plastic', 0.85),
    0,
    0.16,
    0,
    Math.PI / 2,
    0,
    0,
    false
  );

  return { group: g, hpParts, auraRing };
}
