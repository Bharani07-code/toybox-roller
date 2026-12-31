import * as THREE from 'three';
import { CELL_SIZE } from './mazeConfig';
import { cellToWorld, findShortestMazePath, type GridCoord, type MazeLayout } from './mazeGenerator';

export type BeaconIconKind =
  | 'key'
  | 'switch'
  | 'timer'
  | 'lever'
  | 'rotate'
  | 'mirror'
  | 'block'
  | 'plate'
  | 'portal'
  | 'checkpoint'
  | 'glyph';

/** Pure helper: returns world-space polyline points along the shortest open corridor path for floor guide cables. */
export function buildGuideCablePoints(
  layout: Pick<MazeLayout, 'levels' | 'size' | 'teleporters' | 'ramps'>,
  from: GridCoord,
  to: GridCoord,
): Array<{ x: number; z: number; level: number }> {
  const path = findShortestMazePath(layout, from, to);
  if (path.length >= 2) {
    // Only route same-level segments cleanly so cables never float across floors
    const sameLevel: Array<{ x: number; z: number; level: number }> = [];
    for (const node of path) {
      if (node.level !== from.level) break;
      const w = cellToWorld(node.col, node.row, layout.size, CELL_SIZE);
      sameLevel.push({ x: w.x, z: w.z, level: node.level });
    }
    if (sameLevel.length >= 2) return sameLevel;
  }
  const a = cellToWorld(from.col, from.row, layout.size, CELL_SIZE);
  const b = cellToWorld(to.col, to.row, layout.size, CELL_SIZE);
  return [
    { x: a.x, z: a.z, level: from.level },
    { x: b.x, z: b.z, level: from.level },
  ];
}

/** Pure helper: crisp press-down & rebound offset for floor buttons (t in [0, 1]). */
export function computeButtonBounceOffset(animT: number): number {
  const t = Math.max(0, Math.min(1, animT));
  if (t <= 0) return 0;
  // Quick dip down, slight spring overshoot up, settle to 0
  return -Math.sin(t * Math.PI * 1.5) * (1 - t) * 0.22;
}

/** Creates a high-contrast floating hologram icon sprite texture readable down FPP corridors. */
export function createHologramIconTexture(kind: BeaconIconKind, accentCss: string, subLabel?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 160, 160);

  // Soft outer radial glow halo
  const grad = ctx.createRadialGradient(80, 68, 12, 80, 68, 66);
  grad.addColorStop(0, `${accentCss}CC`);
  grad.addColorStop(0.55, `${accentCss}38`);
  grad.addColorStop(1, `${accentCss}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(80, 68, 66, 0, Math.PI * 2);
  ctx.fill();

  // Dark rounded badge disc so icons pop cleanly on bright AND dark walls
  ctx.fillStyle = 'rgba(13, 17, 42, 0.88)';
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(80, 68, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF8EB';
  ctx.strokeStyle = accentCss;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'key': {
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(64, 68, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(77, 68);
      ctx.lineTo(108, 68);
      ctx.moveTo(96, 68);
      ctx.lineTo(96, 80);
      ctx.moveTo(106, 68);
      ctx.lineTo(106, 78);
      ctx.stroke();
      break;
    }
    case 'switch': {
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.roundRect(54, 58, 52, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#FFF8EB';
      ctx.beginPath();
      ctx.roundRect(62, 46, 36, 16, 6);
      ctx.fill();
      break;
    }
    case 'timer': {
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(80, 72, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 44);
      ctx.lineTo(88, 44);
      ctx.moveTo(80, 72);
      ctx.lineTo(80, 58);
      ctx.moveTo(80, 72);
      ctx.lineTo(92, 76);
      ctx.stroke();
      break;
    }
    case 'lever': {
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(64, 86);
      ctx.lineTo(94, 50);
      ctx.stroke();
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.arc(96, 48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(58, 82, 44, 10);
      break;
    }
    case 'rotate': {
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(80, 68, 20, -Math.PI * 0.25, Math.PI * 1.3);
      ctx.stroke();
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.moveTo(100, 52);
      ctx.lineTo(108, 70);
      ctx.lineTo(88, 66);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mirror': {
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.moveTo(80, 42);
      ctx.lineTo(106, 68);
      ctx.lineTo(80, 94);
      ctx.lineTo(54, 68);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    }
    case 'block': {
      ctx.fillStyle = accentCss;
      ctx.fillRect(58, 48, 44, 42);
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 5;
      ctx.strokeRect(58, 48, 44, 42);
      ctx.beginPath();
      ctx.moveTo(68, 69);
      ctx.lineTo(92, 69);
      ctx.moveTo(84, 60);
      ctx.lineTo(93, 69);
      ctx.lineTo(84, 78);
      ctx.stroke();
      break;
    }
    case 'plate': {
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 6;
      ctx.strokeRect(56, 54, 48, 30);
      ctx.fillStyle = '#FFF8EB';
      ctx.beginPath();
      ctx.moveTo(80, 40);
      ctx.lineTo(80, 68);
      ctx.moveTo(69, 57);
      ctx.lineTo(80, 69);
      ctx.lineTo(91, 57);
      ctx.stroke();
      break;
    }
    case 'checkpoint': {
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(66, 92);
      ctx.lineTo(66, 44);
      ctx.stroke();
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.moveTo(69, 44);
      ctx.lineTo(106, 55);
      ctx.lineTo(69, 68);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'glyph': {
      ctx.fillStyle = accentCss;
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◇', 80, 69);
      break;
    }
    case 'portal':
    default: {
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(80, 68, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFF8EB';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(80, 68, 12, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  if (subLabel) {
    ctx.fillStyle = 'rgba(13, 17, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(22, 118, 116, 30, 10);
    ctx.fill();
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FFF8EB';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subLabel.toUpperCase(), 80, 134);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a concentric glowing floor ring texture for unactivated buttons and pedestals. */
export function createFloorRingTexture(accentCss: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
  grad.addColorStop(0, `${accentCss}00`);
  grad.addColorStop(0.55, `${accentCss}30`);
  grad.addColorStop(0.75, `${accentCss}E8`);
  grad.addColorStop(0.84, `${accentCss}28`);
  grad.addColorStop(1, `${accentCss}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a tileable dotted-glow texture for animated floor guide cables. */
export function createGuideCableTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 32);

  // Subtle base runner strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, 11, 128, 10);

  // Bright animated dashes/chevrons
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(8, 6, 44, 20, 10);
  ctx.roundRect(72, 6, 44, 20, 10);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a reusable soft vertical light pillar mesh (additive shimmer). */
export function createLightPillar(
  height: number,
  radius: number,
  colorHex: number,
  disposables: Array<{ dispose: () => void }>,
): { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
  const geo = new THREE.CylinderGeometry(radius * 0.55, radius, height, 14, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = height * 0.5;
  disposables.push(geo, mat);
  return { mesh, mat };
}

/** Soft radial glow texture for sunlit drifting FPP dust motes. */
export function createDustMoteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,248,215,0.95)');
  grad.addColorStop(0.4, 'rgba(255,220,130,0.45)');
  grad.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Glowing geometric rune engraving texture for portal arches and key walls. */
export function createRuneEngravingTexture(accentCss: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 4;
  ctx.shadowColor = accentCss;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(106, 64);
  ctx.lineTo(64, 112);
  ctx.lineTo(22, 64);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 64, 14, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Frosted translucent glass sky-bridge deck grid showing shifting walls below. */
export function createGlassDeckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(148, 210, 255, 0.18)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(200, 235, 255, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
