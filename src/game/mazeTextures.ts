import * as THREE from 'three';
import type { MazeMapId, MazeTextureTheme } from './mazeConfig';

export interface MazeWallFloorTextures {
  wallMaps: THREE.CanvasTexture[];
  wallEmissiveMaps?: THREE.CanvasTexture[];
  floorMap: THREE.CanvasTexture;
  floorUpperMap?: THREE.CanvasTexture;
  dispose: () => void;
}

export interface MazeThemeTextures extends MazeWallFloorTextures {
  wallBump?: THREE.CanvasTexture;
  ballMap: THREE.CanvasTexture;
  conveyorMap: THREE.CanvasTexture;
  butterMap: THREE.CanvasTexture;
  portalMap: THREE.CanvasTexture;
  disposeProps: () => void;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawNoiseDots(ctx: CanvasRenderingContext2D, size: number, count: number, alpha: number, light = true): void {
  ctx.fillStyle = light ? `rgba(255,255,255,${alpha})` : `rgba(20,14,10,${alpha})`;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.5;
    ctx.fillRect(x, y, r, r);
  }
}

function createAlphabetBlockWall(
  letter: string,
  accent: string,
  woodTint: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);

  // Warm wood base
  ctx.fillStyle = woodTint;
  ctx.fillRect(0, 0, size, size);

  // Subtle wood grain
  ctx.strokeStyle = 'rgba(130, 82, 38, 0.14)';
  ctx.lineWidth = 4;
  for (let y = 12; y < size; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.3, y + Math.sin(y) * 8, size * 0.7, y - Math.cos(y) * 8, size, y);
    ctx.stroke();
  }

  // Thick painted bevel border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 44;
  ctx.strokeRect(22, 22, size - 44, size - 44);

  // Inner carved lip
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  ctx.strokeStyle = 'rgba(60,36,16,0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(56, 56, size - 112, size - 112);

  // Corner brass pin dots
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  const pin = 22;
  for (const [px, py] of [
    [pin, pin],
    [size - pin, pin],
    [pin, size - pin],
    [size - pin, size - pin],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold toy block letter
  ctx.font = 'bold 265px "Lilita One", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(40,22,10,0.18)';
  ctx.fillText(letter, size / 2 + 8, size / 2 + 12);
  ctx.fillStyle = accent;
  ctx.fillText(letter, size / 2, size / 2 + 4);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#FFF9EE';
  ctx.strokeText(letter, size / 2, size / 2 + 4);

  drawNoiseDots(ctx, size, 160, 0.05, false);
  return finalizeTexture(c, anisotropy, true);
}

function createSunlitWoodFloor(anisotropy: number, repeat: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#EBCBA0';
  ctx.fillRect(0, 0, size, size);

  const planks = 4;
  const pw = size / planks;
  const tones = ['#E9C698', '#E2BC8C', '#ECCCA2', '#DFB684'];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(i * pw, 0, pw, size);
    // grain lines
    ctx.strokeStyle = 'rgba(130, 82, 36, 0.14)';
    ctx.lineWidth = 2;
    for (let g = 8; g < pw - 6; g += 14) {
      ctx.beginPath();
      ctx.moveTo(i * pw + g, 0);
      ctx.bezierCurveTo(
        i * pw + g + 4,
        size * 0.35,
        i * pw + g - 4,
        size * 0.65,
        i * pw + g,
        size,
      );
      ctx.stroke();
    }
    // plank seam
    ctx.fillStyle = 'rgba(110, 68, 30, 0.28)';
    ctx.fillRect(i * pw, 0, 3, size);
    // staggered horizontal joint
    const jointY = (i % 2 === 0 ? 0.32 : 0.74) * size;
    ctx.fillRect(i * pw, jointY, pw, 3);
  }
  drawNoiseDots(ctx, size, 220, 0.035, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

function createQuiltedFabricWall(primary: string, stitch: string, anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven linen crosshatch
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < size; y += 8) ctx.fillRect(0, y, size, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < size; x += 8) ctx.fillRect(x, 0, 2, size);

  // Diamond quilt seams
  const step = 128;
  ctx.strokeStyle = 'rgba(18,12,38,0.32)';
  ctx.lineWidth = 6;
  for (let k = -size; k < size * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k, size);
    ctx.lineTo(k + size, 0);
    ctx.stroke();
  }

  // Dashed pastel stitch highlights
  ctx.save();
  ctx.setLineDash([12, 12]);
  ctx.strokeStyle = stitch;
  ctx.lineWidth = 3;
  for (let k = -size; k < size * 2; k += step) {
    ctx.beginPath();
    ctx.moveTo(k + 5, 0);
    ctx.lineTo(k + size + 5, size);
    ctx.stroke();
  }
  ctx.restore();

  // Tufted fabric buttons at intersections
  for (let x = step / 2; x < size; x += step) {
    for (let y = step / 2; y < size; y += step) {
      ctx.fillStyle = 'rgba(12,8,24,0.35)';
      ctx.beginPath();
      ctx.arc(x, y + 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stitch;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(c, anisotropy, true);
}

function createFortFloor(anisotropy: number, repeat: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#332C54';
  ctx.fillRect(0, 0, size, size);

  const cell = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#3C3362' : '#312A50';
      ctx.fillRect(col * cell, r * cell, cell, cell);
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.14)';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cell + 8, r * cell + 8, cell - 16, cell - 16);
    }
  }
  drawNoiseDots(ctx, size, 260, 0.04, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

function createToyHedgeWall(anisotropy: number, variant = 0): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const bg = variant === 0 ? '#2E7D44' : '#256F3C';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Layered rounded plastic/felt leaf clusters
  const greens = ['#3FA34D', '#52B75B', '#2B7A3F', '#6DCB64', '#236634'];
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 18 + Math.random() * 24;
    const ry = 12 + Math.random() * 18;
    const rot = Math.random() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,56,28,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Cheerful tiny blossoms on variant 1
  if (variant === 1) {
    const petals = ['#FF85A1', '#FFD166', '#FFF3B0'];
    for (let i = 0; i < 18; i++) {
      const fx = 36 + Math.random() * (size - 72);
      const fy = 36 + Math.random() * (size - 72);
      ctx.fillStyle = petals[i % petals.length];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(c, anisotropy, true);
}

function createPatioDeckFloor(anisotropy: number, repeat: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#C99663';
  ctx.fillRect(0, 0, size, size);

  const boards = 6;
  const bh = size / boards;
  const palette = ['#CFA06C', '#C4905B', '#D5A776', '#BD8854'];
  for (let i = 0; i < boards; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(0, i * bh, size, bh);
    ctx.fillStyle = 'rgba(70, 44, 20, 0.34)';
    ctx.fillRect(0, i * bh, size, 5);
    // nail heads
    ctx.fillStyle = 'rgba(60, 42, 26, 0.45)';
    for (const nx of [42, 256, 470]) {
      ctx.beginPath();
      ctx.arc(nx, i * bh + bh * 0.3, 4, 0, Math.PI * 2);
      ctx.arc(nx, i * bh + bh * 0.72, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawNoiseDots(ctx, size, 160, 0.04, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

function createPantryTileWall(anisotropy: number, accent: string): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#F5F0E6';
  ctx.fillRect(0, 0, size, size);

  // Subway tiles
  const rows = 8;
  const rh = size / rows;
  const tw = size / 4;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : tw / 2;
    for (let x = -tw; x < size + tw; x += tw) {
      ctx.fillStyle = (r === 2 || r === 5) ? accent : (r % 2 === 0 ? '#FAF6EE' : '#F0EAE0');
      ctx.fillRect(x + offset + 3, r * rh + 3, tw - 6, rh - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x + offset + 6, r * rh + 6, tw - 16, 6);
    }
  }
  ctx.strokeStyle = 'rgba(130, 122, 112, 0.25)';
  ctx.lineWidth = 4;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rh);
    ctx.lineTo(size, r * rh);
    ctx.stroke();
  }
  return finalizeTexture(c, anisotropy, true);
}

function createCheckerFloor(anisotropy: number, repeat: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const sq = size / 4;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#FAF5EC' : '#40607D';
      ctx.fillRect(col * sq, r * sq, sq, sq);
      ctx.strokeStyle = 'rgba(24,34,46,0.16)';
      ctx.lineWidth = 4;
      ctx.strokeRect(col * sq, r * sq, sq, sq);
    }
  }
  drawNoiseDots(ctx, size, 120, 0.04, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

function createClockworkWall(anisotropy: number, accent: string): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  // Warm walnut timber
  ctx.fillStyle = '#523426';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(30, 16, 10, 0.35)';
  ctx.lineWidth = 4;
  for (let y = 16; y < size; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + Math.sin(y) * 5);
    ctx.stroke();
  }

  // Brass corner frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, size - 28, size - 28);

  // Inner brass clockwork gear motif
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(244, 198, 92, 0.72)';
  ctx.fillStyle = 'rgba(218, 162, 58, 0.22)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#D9A441';
    ctx.fillRect(-14, -148, 28, 34);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#3B231A';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Rivets
  ctx.fillStyle = '#F3C969';
  for (const [rx, ry] of [
    [28, 28],
    [size - 28, 28],
    [28, size - 28],
    [size - 28, size - 28],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, anisotropy, true);
}

function createAtticPlankFloor(anisotropy: number, repeat: number, tint = '#6E4C38'): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, size, size);

  const planks = 4;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,175,0.06)' : 'rgba(20,10,5,0.12)';
    ctx.fillRect(i * pw, 0, pw, size);
    ctx.fillStyle = 'rgba(24,12,6,0.42)';
    ctx.fillRect(i * pw, 0, 4, size);
    const jy = (i % 2 === 0 ? 0.25 : 0.68) * size;
    ctx.fillRect(i * pw, jy, pw, 4);
  }
  drawNoiseDots(ctx, size, 160, 0.045, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

function createMarbleBallTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  // Bright readable painted toyball stripes so rotation is unmistakable
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#FF6B4A');
  grad.addColorStop(0.5, '#FF8C61');
  grad.addColorStop(1, '#E84F35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Bold cream equator band + meridian arcs
  ctx.fillStyle = '#FFF5DC';
  ctx.fillRect(0, size * 0.42, size, size * 0.16);

  ctx.fillStyle = '#FFD166';
  for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * (size / 4);
    ctx.beginPath();
    ctx.arc(cx, size / 2, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B2240';
    ctx.beginPath();
    ctx.arc(cx, size / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
  }

  // Polar stars
  ctx.fillStyle = '#FFF5DC';
  for (let i = 0; i < 8; i++) {
    const cx = (i + 0.5) * (size / 8);
    ctx.beginPath();
    ctx.arc(cx, size * 0.2, 14, 0, Math.PI * 2);
    ctx.arc(cx, size * 0.8, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c, anisotropy, true);
}

function createConveyorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#26323F';
  ctx.fillRect(0, 0, size, size);

  // Side hazard rails
  ctx.fillStyle = '#F5B700';
  ctx.fillRect(0, 0, 20, size);
  ctx.fillRect(size - 20, 0, 20, size);

  // Moving chevron arrows pointing toward -Y (scrolled by offset.y)
  ctx.strokeStyle = '#53E2D5';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 32; y < size + 64; y += 128) {
    ctx.beginPath();
    ctx.moveTo(52, y + 48);
    ctx.lineTo(size / 2, y - 6);
    ctx.lineTo(size - 52, y + 48);
    ctx.stroke();
  }
  return finalizeTexture(c, anisotropy, true);
}

function createButterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#FFF199');
  grad.addColorStop(0.6, '#FFD95A');
  grad.addColorStop(1, '#F2BE32');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(size * 0.34, size * 0.28, 38, 16, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size * 0.7, size * 0.68, 22, 10, -0.35, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, anisotropy, true);
}

function createPortalSwirlTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.28, '#9BF6FF');
  grad.addColorStop(0.62, '#4CC9F0');
  grad.addColorStop(0.85, '#7209B7');
  grad.addColorStop(1, 'rgba(58, 12, 163, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Spiral arms
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    const base = (arm / 4) * Math.PI * 2;
    ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.04) {
      const r = 18 + t * 200;
      const a = base + t * 3.1;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finalizeTexture(c, anisotropy, true);
}

// ================= NEON CYBERPUNK THEME =================

function createNeonCyberWall(
  anisotropy: number,
  primaryHex: string,
  secondaryHex: string,
  variant: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [ec, ectx] = makeCanvas(size);

  // Dark obsidian metallic base plate
  const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0, '#0D132B');
  bgGrad.addColorStop(0.5, '#080C1E');
  bgGrad.addColorStop(1, '#0F1633');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Subtle brushed metal horizontal scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < size; y += 6) ctx.fillRect(0, y, size, 1);

  // Recessed armored tech panels
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, size - 72, size - 72);
  ctx.strokeRect(64, 64, size - 128, size - 128);

  // Glowing outer neon frame on BOTH diffuse and emissive maps
  const drawGlowRect = (target: CanvasRenderingContext2D, inset: number, lw: number, color: string) => {
    target.save();
    target.strokeStyle = color;
    target.lineWidth = lw;
    target.shadowColor = color;
    target.shadowBlur = 14;
    target.strokeRect(inset, inset, size - inset * 2, size - inset * 2);
    target.restore();
  };
  drawGlowRect(ctx, 18, 10, primaryHex);
  drawGlowRect(ectx, 18, 10, primaryHex);

  // Inner angled corner brackets
  const drawCornerBrackets = (target: CanvasRenderingContext2D, color: string) => {
    target.save();
    target.strokeStyle = color;
    target.lineWidth = 6;
    target.shadowColor = color;
    target.shadowBlur = 10;
    const len = 56;
    const pad = 54;
    const corners: Array<[number, number, number, number]> = [
      [pad, pad, 1, 1],
      [size - pad, pad, -1, 1],
      [pad, size - pad, 1, -1],
      [size - pad, size - pad, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      target.beginPath();
      target.moveTo(cx, cy + dy * len);
      target.lineTo(cx, cy);
      target.lineTo(cx + dx * len, cy);
      target.stroke();
    }
    target.restore();
  };
  drawCornerBrackets(ctx, secondaryHex);
  drawCornerBrackets(ectx, secondaryHex);

  // Glowing circuit board traces + data nodes
  const drawCircuits = (target: CanvasRenderingContext2D) => {
    target.save();
    target.lineCap = 'round';
    target.lineJoin = 'round';
    target.lineWidth = 5;
    target.strokeStyle = primaryHex;
    target.shadowColor = primaryHex;
    target.shadowBlur = 8;

    const paths: Array<Array<[number, number]>> = [
      [[92, 160], [180, 160], [218, 198], [218, 256]],
      [[420, 160], [332, 160], [294, 198], [294, 256]],
      [[92, 352], [176, 352], [214, 314], [214, 272]],
      [[420, 352], [336, 352], [298, 314], [298, 272]],
    ];
    for (const pts of paths) {
      target.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? target.moveTo(x, y) : target.lineTo(x, y)));
      target.stroke();
      const [ex, ey] = pts[0];
      target.fillStyle = secondaryHex;
      target.beginPath();
      target.arc(ex, ey, 8, 0, Math.PI * 2);
      target.fill();
    }

    // Center cyberpunk emblem (varies by tile index)
    const cx = size / 2;
    const cy = size / 2;
    target.strokeStyle = secondaryHex;
    target.shadowColor = secondaryHex;
    target.shadowBlur = 14;
    target.lineWidth = 8;
    target.beginPath();
    if (variant % 3 === 0) {
      // Hexagon core
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const px = cx + Math.cos(a) * 66;
        const py = cy + Math.sin(a) * 66;
        if (i === 0) target.moveTo(px, py);
        else target.lineTo(px, py);
      }
      target.closePath();
    } else if (variant % 3 === 1) {
      // Diamond matrix
      target.moveTo(cx, cy - 72);
      target.lineTo(cx + 72, cy);
      target.lineTo(cx, cy + 72);
      target.lineTo(cx - 72, cy);
      target.closePath();
    } else {
      // Concentric visor rings
      target.arc(cx, cy, 62, 0, Math.PI * 2);
    }
    target.stroke();

    // Inner bright core pulse bar
    target.fillStyle = primaryHex;
    target.shadowColor = primaryHex;
    target.fillRect(cx - 28, cy - 7, 56, 14);
    target.restore();
  };
  drawCircuits(ctx);
  drawCircuits(ectx);

  // Horizontal accent data stripes at bottom
  ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
  ectx.fillStyle = primaryHex;
  for (let i = 0; i < 5; i++) {
    const sx = 126 + i * 56;
    ctx.fillRect(sx, size - 78, 32, 8);
    ectx.fillRect(sx, size - 78, 32, 8);
  }

  return {
    map: finalizeTexture(c, anisotropy, true),
    emissiveMap: finalizeTexture(ec, anisotropy, true),
  };
}

function createNeonCyberFloor(
  anisotropy: number,
  repeat: number,
  gridColor: string,
  nodeColor: string,
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);

  ctx.fillStyle = '#070B19';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed dark deck tiles
  const step = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#0A1024' : '#080D1F';
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
    }
  }

  // Glowing neon perspective grid lines
  ctx.save();
  ctx.strokeStyle = gridColor;
  ctx.shadowColor = gridColor;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Faint secondary sub-grid
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 64; i < size; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Node dots at grid intersections
  ctx.fillStyle = nodeColor;
  ctx.shadowColor = nodeColor;
  ctx.shadowBlur = 8;
  for (let r = 0; r <= 4; r++) {
    for (let col = 0; col <= 4; col++) {
      ctx.beginPath();
      ctx.arc(col * step, r * step, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

// ================= CLASSIC WOOD THEME =================

function createClassicWoodWall(
  anisotropy: number,
  baseHex: string,
  grainHex: string,
  panelHex: string,
  brassHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);

  // Rich timber base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Organic wood grain sweeps
  ctx.strokeStyle = grainHex;
  for (let x = 8; x < size; x += 10) {
    ctx.lineWidth = 1.5 + (x % 3) * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(x * 0.08) * 14,
      size * 0.35,
      x - Math.cos(x * 0.06) * 12,
      size * 0.68,
      x,
      size,
    );
    ctx.stroke();
  }

  // Outer carved wainscoting stile & rail frame
  ctx.strokeStyle = 'rgba(26, 14, 6, 0.55)';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, size - 18, size - 18);

  // Inner raised center panel (classic upper + lower wainscoting)
  const drawRaisedPanel = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = panelHex;
    ctx.fillRect(x, y, w, h);

    // Subtle horizontal grain inside raised panel
    ctx.strokeStyle = 'rgba(28, 15, 6, 0.16)';
    ctx.lineWidth = 2;
    for (let gy = y + 10; gy < y + h - 8; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(x + 4, gy);
      ctx.bezierCurveTo(x + w * 0.35, gy + Math.sin(gy) * 4, x + w * 0.7, gy - Math.cos(gy) * 4, x + w - 4, gy);
      ctx.stroke();
    }

    // Bevel shadow & sunlit highlight
    ctx.strokeStyle = 'rgba(255, 226, 178, 0.34)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 10, 4, 0.52)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.stroke();
  };

  drawRaisedPanel(52, 50, size - 104, 240);
  drawRaisedPanel(52, 326, size - 104, 134);

  // Subtle brass corner joinery rivets
  ctx.fillStyle = brassHex;
  for (const [rx, ry] of [
    [28, 28],
    [size - 28, 28],
    [28, size - 28],
    [size - 28, size - 28],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,245,214,0.55)';
    ctx.beginPath();
    ctx.arc(rx - 2, ry - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = brassHex;
  }

  // Carved horizontal chair-rail molding
  const railGrad = ctx.createLinearGradient(0, 294, 0, 322);
  railGrad.addColorStop(0, 'rgba(255,224,176,0.28)');
  railGrad.addColorStop(0.5, 'rgba(40,22,10,0.2)');
  railGrad.addColorStop(1, 'rgba(18,8,2,0.48)');
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, 294, size, 28);

  drawNoiseDots(ctx, size, 180, 0.04, false);
  return finalizeTexture(c, anisotropy, true);
}

function createClassicWoodParquetFloor(
  anisotropy: number,
  repeat: number,
  tones: [string, string, string],
): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = tones[0];
  ctx.fillRect(0, 0, size, size);

  // Basketweave / wide waxed oak parquetry blocks
  const block = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const x = col * block;
      const y = r * block;
      const horizontal = (r + col) % 2 === 0;
      const slats = 4;
      for (let s = 0; s < slats; s++) {
        ctx.fillStyle = tones[(r + col + s) % tones.length];
        if (horizontal) {
          const sh = block / slats;
          ctx.fillRect(x, y + s * sh, block, sh);
          ctx.strokeStyle = 'rgba(42, 24, 10, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, y + s * sh + sh * 0.5);
          ctx.bezierCurveTo(x + block * 0.3, y + s * sh + sh * 0.3, x + block * 0.7, y + s * sh + sh * 0.7, x + block, y + s * sh + sh * 0.5);
          ctx.stroke();
          ctx.fillStyle = 'rgba(28, 16, 6, 0.36)';
          ctx.fillRect(x, y + s * sh, block, 2);
        } else {
          const sw = block / slats;
          ctx.fillRect(x + s * sw, y, sw, block);
          ctx.strokeStyle = 'rgba(42, 24, 10, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + s * sw + sw * 0.5, y);
          ctx.bezierCurveTo(x + s * sw + sw * 0.3, y + block * 0.3, x + s * sw + sw * 0.7, y + block * 0.7, x + s * sw + sw * 0.5, y + block);
          ctx.stroke();
          ctx.fillStyle = 'rgba(28, 16, 6, 0.36)';
          ctx.fillRect(x + s * sw, y, 2, block);
        }
      }
      ctx.strokeStyle = 'rgba(24, 12, 4, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, block, block);
    }
  }

  drawNoiseDots(ctx, size, 160, 0.035, true);
  return finalizeTexture(c, anisotropy, true, repeat, repeat);
}

/** Builds only the wall + floor texture bundle for any theme (supports zero-leak live swapping). */
export function createWallAndFloorTexturesForTheme(
  theme: MazeTextureTheme,
  mapId: MazeMapId,
  gridSize: number,
  maxAnisotropy: number,
): MazeWallFloorTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const repeat = Math.max(4, Math.round(gridSize * 0.5));
  const wallMaps: THREE.CanvasTexture[] = [];
  let wallEmissiveMaps: THREE.CanvasTexture[] | undefined;
  let floorMap: THREE.CanvasTexture;
  let floorUpperMap: THREE.CanvasTexture | undefined;

  if (theme === 'neon') {
    const pairs = [
      createNeonCyberWall(aniso, '#00F0FF', '#FF2BD6', 0),
      createNeonCyberWall(aniso, '#FF2BD6', '#00F0FF', 1),
      createNeonCyberWall(aniso, '#39FF14', '#00F0FF', 2),
      createNeonCyberWall(aniso, '#A855F7', '#FF2BD6', 3),
    ];
    for (const p of pairs) wallMaps.push(p.map);
    wallEmissiveMaps = pairs.map((p) => p.emissiveMap);
    floorMap = createNeonCyberFloor(aniso, repeat, '#00F0FF', '#FF2BD6');
    if (mapId === 'attic_clockwork') {
      floorUpperMap = createNeonCyberFloor(aniso, repeat, '#C084FC', '#00F0FF');
    }
  } else if (theme === 'wood') {
    wallMaps.push(
      createClassicWoodWall(aniso, '#7A4F2E', 'rgba(42,22,10,0.22)', '#8D5E39', '#D9A441'),
      createClassicWoodWall(aniso, '#623D24', 'rgba(34,16,8,0.25)', '#744A2C', '#E0B253'),
      createClassicWoodWall(aniso, '#885836', 'rgba(48,26,12,0.2)', '#9B6842', '#C9963C'),
    );
    floorMap = createClassicWoodParquetFloor(aniso, repeat, ['#B07D4F', '#9D6D42', '#C08E5C']);
    if (mapId === 'attic_clockwork') {
      floorUpperMap = createClassicWoodParquetFloor(aniso, repeat, ['#C49464', '#B28052', '#CFA072']);
    }
  } else {
    // Default: 'toybox' (preserves every map's signature handcrafted Toybox look)
    if (mapId === 'wooden_blocks') {
      wallMaps.push(
        createAlphabetBlockWall('A', '#E63946', '#F4DFB8', aniso),
        createAlphabetBlockWall('B', '#2B7CD3', '#F4E5C8', aniso),
        createAlphabetBlockWall('C', '#2A9D8F', '#F2DCB2', aniso),
        createAlphabetBlockWall('D', '#E9A027', '#F6E6C6', aniso),
      );
      floorMap = createSunlitWoodFloor(aniso, repeat);
    } else if (mapId === 'blanket_fort') {
      wallMaps.push(
        createQuiltedFabricWall('#524387', '#FFE099', aniso),
        createQuiltedFabricWall('#6F4278', '#FFB5C5', aniso),
        createQuiltedFabricWall('#3F5989', '#A8E6CF', aniso),
      );
      floorMap = createFortFloor(aniso, repeat);
    } else if (mapId === 'hedge_patio') {
      wallMaps.push(
        createToyHedgeWall(aniso, 0),
        createToyHedgeWall(aniso, 1),
      );
      floorMap = createPatioDeckFloor(aniso, repeat);
    } else if (mapId === 'kitchen_pantry') {
      wallMaps.push(
        createPantryTileWall(aniso, '#E07A5F'),
        createPantryTileWall(aniso, '#5FA8D3'),
        createPantryTileWall(aniso, '#81B29A'),
      );
      floorMap = createCheckerFloor(aniso, repeat);
    } else {
      wallMaps.push(
        createClockworkWall(aniso, '#D9A441'),
        createClockworkWall(aniso, '#B57B3A'),
      );
      floorMap = createAtticPlankFloor(aniso, repeat, '#6F4C36');
      floorUpperMap = createAtticPlankFloor(aniso, repeat, '#846046');
    }
  }

  return {
    wallMaps,
    wallEmissiveMaps,
    floorMap,
    floorUpperMap,
    dispose: () => {
      for (const t of wallMaps) t.dispose();
      if (wallEmissiveMaps) {
        for (const t of wallEmissiveMaps) t.dispose();
      }
      floorMap.dispose();
      floorUpperMap?.dispose();
    },
  };
}

export function createMazeThemeTextures(
  mapId: MazeMapId,
  gridSize: number,
  maxAnisotropy: number,
  theme: MazeTextureTheme = 'toybox',
): MazeThemeTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const wf = createWallAndFloorTexturesForTheme(theme, mapId, gridSize, aniso);

  const ballMap = createMarbleBallTexture(aniso);
  const conveyorMap = createConveyorTexture(aniso);
  const butterMap = createButterTexture(aniso);
  const portalMap = createPortalSwirlTexture(aniso);

  const disposeProps = () => {
    ballMap.dispose();
    conveyorMap.dispose();
    butterMap.dispose();
    portalMap.dispose();
  };

  return {
    ...wf,
    ballMap,
    conveyorMap,
    butterMap,
    portalMap,
    disposeProps,
    dispose: () => {
      wf.dispose();
      disposeProps();
    },
  };
}

