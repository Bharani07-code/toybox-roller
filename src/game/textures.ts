import * as THREE from 'three';

export interface ProceduralTextures {
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  woodFloorRough: THREE.CanvasTexture;
  loftWoodMap: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
  rugBump: THREE.CanvasTexture;
  nookRugMap: THREE.CanvasTexture;
  paintedWoodBump: THREE.CanvasTexture;
  feltBump: THREE.CanvasTexture;
  feltMap: THREE.CanvasTexture;
  cardboardMap: THREE.CanvasTexture;
  cardboardBump: THREE.CanvasTexture;
  rulerRampMap: THREE.CanvasTexture;
  bookRampMap: THREE.CanvasTexture;
  artMatMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  sunbeamFloorMap: THREE.CanvasTexture;
  particleSoftMap: THREE.CanvasTexture;
  wallWainscotMap: THREE.CanvasTexture;
  windowSkyMap: THREE.CanvasTexture;
  skinSoccerMap: THREE.CanvasTexture;
  skinCandyMap: THREE.CanvasTexture;
  skinLegoMap: THREE.CanvasTexture;
  skinLegoBump: THREE.CanvasTexture;
  skinDiscoMap: THREE.CanvasTexture;
  skinGalaxyMap: THREE.CanvasTexture;
  // v4–v6 Stage & Surface textures
  quiltFloorMap: THREE.CanvasTexture;
  deckFloorMap: THREE.CanvasTexture;
  kitchenTileMap: THREE.CanvasTexture;
  soapPatchMap: THREE.CanvasTexture;
  magnetStripMap: THREE.CanvasTexture;
  nightSkyMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Honey wood-grain planks
  const [wfC, wfCtx] = makeCanvas(512, 512);
  const [wbC, wbCtx] = makeCanvas(512, 512);
  const [wrC, wrCtx] = makeCanvas(512, 512);
  const rngW = mulberry32(1042);

  wfCtx.fillStyle = '#cf9e60';
  wfCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#d8d8d8';
  wbCtx.fillRect(0, 0, 512, 512);
  wrCtx.fillStyle = '#bcbcbc';
  wrCtx.fillRect(0, 0, 512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  const honeyTones = ['#d4a468', '#c89558', '#cfa064', '#be8a4f', '#d9ac72', '#c59254'];

  for (let row = 0; row < plankCount; row++) {
    const y0 = row * plankH;
    const offset = (row % 2 === 0 ? 0 : 128) + Math.floor(rngW() * 90);
    for (let seg = -1; seg <= 2; seg++) {
      const x0 = seg * 256 + offset;
      const tone = honeyTones[Math.floor(rngW() * honeyTones.length)];
      wfCtx.fillStyle = tone;
      wfCtx.fillRect(x0, y0, 256, plankH);

      const rVal = 165 + Math.floor(rngW() * 38);
      wrCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      wrCtx.fillRect(x0, y0, 256, plankH);

      wfCtx.save();
      wfCtx.beginPath();
      wfCtx.rect(x0, y0, 256, plankH);
      wfCtx.clip();
      for (let g = 0; g < 18; g++) {
        const gy = y0 + (g / 18) * plankH + (rngW() - 0.5) * 4;
        const alpha = 0.09 + rngW() * 0.1;
        wfCtx.strokeStyle = rngW() > 0.3 ? `rgba(110, 62, 22, ${alpha})` : `rgba(255, 228, 178, ${alpha * 0.85})`;
        wfCtx.lineWidth = 1.2 + rngW() * 1.9;
        wfCtx.beginPath();
        wfCtx.moveTo(x0 - 8, gy);
        wfCtx.bezierCurveTo(x0 + 80, gy + (rngW() - 0.5) * 6, x0 + 170, gy + (rngW() - 0.5) * 6, x0 + 264, gy);
        wfCtx.stroke();
        wbCtx.strokeStyle = `rgba(95, 95, 95, ${alpha * 1.6})`;
        wbCtx.lineWidth = 1.2;
        wbCtx.beginPath();
        wbCtx.moveTo(x0 - 8, gy);
        wbCtx.lineTo(x0 + 264, gy);
        wbCtx.stroke();
      }
      wfCtx.restore();

      wfCtx.fillStyle = 'rgba(92, 54, 22, 0.45)';
      wfCtx.fillRect(x0, y0, 2.5, plankH);
      wfCtx.fillStyle = 'rgba(255, 232, 188, 0.25)';
      wfCtx.fillRect(x0 + 2.5, y0, 1.5, plankH);
      wbCtx.fillStyle = '#303030';
      wbCtx.fillRect(x0, y0, 3, plankH);
      wrCtx.fillStyle = '#f2f2f2';
      wrCtx.fillRect(x0, y0, 3, plankH);
    }
    wfCtx.fillStyle = 'rgba(88, 50, 18, 0.48)';
    wfCtx.fillRect(0, y0, 512, 2.5);
    wfCtx.fillStyle = 'rgba(255, 232, 188, 0.28)';
    wfCtx.fillRect(0, y0 + 2.5, 512, 1.8);
    wbCtx.fillStyle = '#282828';
    wbCtx.fillRect(0, y0, 512, 3);
    wrCtx.fillStyle = '#f2f2f2';
    wrCtx.fillRect(0, y0, 512, 3);
  }

  const woodFloorMap = track(finalizeTex(wfC, true, aniso, 5, 4));
  const woodFloorBump = track(finalizeTex(wbC, false, aniso, 5, 4));
  const woodFloorRough = track(finalizeTex(wrC, false, aniso, 5, 4));

  const [lwC, lwCtx] = makeCanvas(256, 256);
  lwCtx.drawImage(wfC, 0, 0, 256, 256);
  lwCtx.fillStyle = 'rgba(235, 198, 138, 0.28)';
  lwCtx.fillRect(0, 0, 256, 256);
  const loftWoodMap = track(finalizeTex(lwC, true, aniso, 3, 2));

  // 2. Stitched circular playmat rug
  const [rugC, rugCtx] = makeCanvas(512, 512);
  const [rugBC, rugBCtx] = makeCanvas(512, 512);
  rugCtx.fillStyle = '#ec6ea3';
  rugCtx.fillRect(0, 0, 512, 512);
  rugBCtx.fillStyle = '#909090';
  rugBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 4) {
    rugCtx.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(110,30,65,0.08)';
    rugCtx.fillRect(0, i, 512, 2);
    rugCtx.fillRect(i, 0, 2, 512);
    rugBCtx.fillStyle = i % 8 === 0 ? '#bcbcbc' : '#686868';
    rugBCtx.fillRect(0, i, 512, 2);
    rugBCtx.fillStyle = i % 8 === 0 ? '#c8c8c8' : '#5e5e5e';
    rugBCtx.fillRect(i, 0, 2, 512);
  }
  const cx = 256;
  const cy = 256;
  const ringDefs: Array<[number, string]> = [
    [248, '#d95b91'],
    [232, '#f282b2'],
    [206, '#f6ead2'],
    [166, '#f5c044'],
    [146, '#f7ebd4'],
    [102, '#4ba8de'],
    [76, '#f7ebd4'],
  ];
  for (const [r, col] of ringDefs) {
    rugCtx.beginPath();
    rugCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rugCtx.fillStyle = col;
    rugCtx.fill();
  }
  const drawStitch = (r: number, color: string, lw = 4) => {
    rugCtx.save();
    rugCtx.strokeStyle = color;
    rugCtx.lineWidth = lw;
    rugCtx.setLineDash([12, 9]);
    rugCtx.beginPath();
    rugCtx.arc(cx, cy, r, 0, Math.PI * 2);
    rugCtx.stroke();
    rugCtx.restore();
  };
  drawStitch(240, '#fff4df', 4.5);
  drawStitch(198, '#d95b91', 3.5);
  drawStitch(138, '#e39622', 3.5);
  drawStitch(68, '#2d82b5', 3.5);
  rugCtx.save();
  rugCtx.translate(cx, cy);
  rugCtx.fillStyle = '#f5b82e';
  rugCtx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr = i % 2 === 0 ? 48 : 22;
    if (i === 0) rugCtx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else rugCtx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  rugCtx.closePath();
  rugCtx.fill();
  rugCtx.restore();

  const rugMap = track(finalizeTex(rugC, true, aniso, 1, 1, false));
  const rugBump = track(finalizeTex(rugBC, false, aniso, 3, 3, true));

  // Reading nook rug
  const [nrC, nrCtx] = makeCanvas(256, 256);
  nrCtx.fillStyle = '#efe5fa';
  nrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 6) {
    nrCtx.fillStyle = i % 12 === 0 ? 'rgba(155,93,229,0.09)' : 'rgba(255,255,255,0.22)';
    nrCtx.fillRect(0, i, 256, 3);
    nrCtx.fillRect(i, 0, 3, 256);
  }
  nrCtx.strokeStyle = '#b695f0';
  nrCtx.lineWidth = 10;
  nrCtx.strokeRect(14, 14, 228, 228);
  nrCtx.strokeStyle = '#fdf5e3';
  nrCtx.lineWidth = 3;
  nrCtx.setLineDash([8, 6]);
  nrCtx.strokeRect(24, 24, 208, 208);
  const nookRugMap = track(finalizeTex(nrC, true, aniso, 1, 1, false));

  // 3. Painted wood bump
  const [pwC, pwCtx] = makeCanvas(256, 256);
  const rngP = mulberry32(2088);
  pwCtx.fillStyle = '#808080';
  pwCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 112 + Math.floor(rngP() * 34);
    pwCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    pwCtx.fillRect(0, y, 256, 2);
  }
  const paintedWoodBump = track(finalizeTex(pwC, false, aniso, 2, 2));

  // 4. Soft felt texture
  const [fC, fCtx] = makeCanvas(256, 256);
  const [fbC, fbCtx] = makeCanvas(256, 256);
  const rngF = mulberry32(3141);
  fCtx.fillStyle = '#ffffff';
  fCtx.fillRect(0, 0, 256, 256);
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = rngF() * 256;
    const y = rngF() * 256;
    const len = 2 + rngF() * 5;
    const a = rngF() * Math.PI;
    const v = 225 + Math.floor(rngF() * 30);
    fCtx.strokeStyle = `rgba(${v},${v - 5},${v - 12},0.35)`;
    fCtx.lineWidth = 1;
    fCtx.beginPath();
    fCtx.moveTo(x, y);
    fCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    fCtx.stroke();
    const bv = 95 + Math.floor(rngF() * 85);
    fbCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    fbCtx.beginPath();
    fbCtx.moveTo(x, y);
    fbCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    fbCtx.stroke();
  }
  const feltMap = track(finalizeTex(fC, true, aniso, 2, 2));
  const feltBump = track(finalizeTex(fbC, false, aniso, 2, 2));

  // 5. Cardboard texture
  const [cbC, cbCtx] = makeCanvas(256, 256);
  const [cbbC, cbbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#d2a670';
  cbCtx.fillRect(0, 0, 256, 256);
  cbbCtx.fillStyle = '#808080';
  cbbCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    cbCtx.fillStyle = x % 12 === 0 ? 'rgba(130,85,40,0.12)' : 'rgba(255,235,200,0.1)';
    cbCtx.fillRect(x, 0, 3, 256);
    cbbCtx.fillStyle = x % 12 === 0 ? '#5c5c5c' : '#a8a8a8';
    cbbCtx.fillRect(x, 0, 3, 256);
  }
  cbCtx.strokeStyle = 'rgba(105,65,28,0.35)';
  cbCtx.lineWidth = 6;
  cbCtx.strokeRect(3, 3, 250, 250);
  cbCtx.fillStyle = 'rgba(244, 224, 182, 0.48)';
  cbCtx.fillRect(0, 114, 256, 28);
  const cardboardMap = track(finalizeTex(cbC, true, aniso, 1, 1, false));
  const cardboardBump = track(finalizeTex(cbbC, false, aniso, 2, 2));

  // 6. Ruler Ramp
  const [rlC, rlCtx] = makeCanvas(256, 512);
  rlCtx.fillStyle = '#e0ab48';
  rlCtx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 40; i++) {
    rlCtx.fillStyle = i % 2 === 0 ? 'rgba(135,80,22,0.1)' : 'rgba(255,240,195,0.08)';
    rlCtx.fillRect(i * 6.4, 0, 3, 512);
  }
  rlCtx.fillStyle = '#b97b24';
  rlCtx.fillRect(0, 0, 14, 512);
  rlCtx.fillRect(242, 0, 14, 512);
  rlCtx.fillStyle = '#2d2015';
  for (let y = 16; y < 504; y += 16) {
    const isMajor = (y / 16) % 4 === 0;
    const w = isMajor ? 52 : 26;
    rlCtx.fillRect(14, y, w, isMajor ? 5.5 : 3.5);
    rlCtx.fillRect(242 - w, y, w, isMajor ? 5.5 : 3.5);
    if (isMajor) {
      rlCtx.font = 'bold 28px system-ui, sans-serif';
      rlCtx.fillStyle = '#2f1f10';
      rlCtx.fillText(String(Math.floor(y / 64)), 74, y + 10);
      rlCtx.fillStyle = '#2d2015';
    }
  }
  rlCtx.strokeStyle = 'rgba(255, 250, 232, 0.72)';
  rlCtx.lineWidth = 8;
  for (let y = 120; y < 440; y += 110) {
    rlCtx.beginPath();
    rlCtx.moveTo(92, y + 26);
    rlCtx.lineTo(128, y);
    rlCtx.lineTo(164, y + 26);
    rlCtx.stroke();
  }
  const rulerRampMap = track(finalizeTex(rlC, true, aniso, 1, 1, false));

  // 7. Book Ramp
  const [bkC, bkCtx] = makeCanvas(256, 512);
  const bgGrad = bkCtx.createLinearGradient(0, 0, 0, 512);
  bgGrad.addColorStop(0, '#3a8fd1');
  bgGrad.addColorStop(1, '#68b4eb');
  bkCtx.fillStyle = bgGrad;
  bkCtx.fillRect(0, 0, 256, 512);
  bkCtx.fillStyle = '#e55454';
  bkCtx.fillRect(0, 0, 30, 512);
  bkCtx.fillStyle = '#f5c23d';
  bkCtx.fillRect(30, 0, 10, 512);
  bkCtx.fillStyle = '#f9efe0';
  bkCtx.fillRect(58, 86, 152, 220);
  bkCtx.strokeStyle = '#e55454';
  bkCtx.lineWidth = 7;
  bkCtx.strokeRect(58, 86, 152, 220);
  bkCtx.fillStyle = '#f5ba29';
  bkCtx.beginPath();
  bkCtx.arc(134, 165, 32, 0, Math.PI * 2);
  bkCtx.fill();
  bkCtx.fillStyle = '#48b058';
  bkCtx.beginPath();
  bkCtx.arc(96, 290, 56, Math.PI, 0);
  bkCtx.arc(178, 295, 62, Math.PI, 0);
  bkCtx.fill();
  bkCtx.strokeStyle = 'rgba(255,255,255,0.82)';
  bkCtx.lineWidth = 8;
  for (let y = 370; y <= 460; y += 64) {
    bkCtx.beginPath();
    bkCtx.moveTo(98, y + 22);
    bkCtx.lineTo(134, y);
    bkCtx.lineTo(170, y + 22);
    bkCtx.stroke();
  }
  const bookRampMap = track(finalizeTex(bkC, true, aniso, 1, 1, false));

  // 8. Craft Desk art mat
  const [amC, amCtx] = makeCanvas(256, 256);
  amCtx.fillStyle = '#9fdcd2';
  amCtx.fillRect(0, 0, 256, 256);
  amCtx.strokeStyle = 'rgba(30, 108, 100, 0.32)';
  amCtx.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 24) {
    amCtx.beginPath();
    amCtx.moveTo(i, 0);
    amCtx.lineTo(i, 256);
    amCtx.moveTo(0, i);
    amCtx.lineTo(256, i);
    amCtx.stroke();
  }
  amCtx.strokeStyle = '#27a39b';
  amCtx.lineWidth = 8;
  amCtx.strokeRect(4, 4, 248, 248);
  for (const [sx, sy, sr, col] of [
    [68, 82, 24, 'rgba(235, 84, 84, 0.72)'],
    [184, 152, 28, 'rgba(245, 194, 44, 0.76)'],
    [118, 194, 20, 'rgba(135, 75, 210, 0.62)'],
  ] as Array<[number, number, number, string]>) {
    amCtx.fillStyle = col;
    amCtx.beginPath();
    amCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    amCtx.fill();
  }
  const artMatMap = track(finalizeTex(amC, true, aniso, 1, 1, false));

  // 9. Contact shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const csG = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csG.addColorStop(0, 'rgba(38, 28, 22, 0.74)');
  csG.addColorStop(0.55, 'rgba(38, 28, 22, 0.36)');
  csG.addColorStop(1, 'rgba(38, 28, 22, 0)');
  csCtx.fillStyle = csG;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(finalizeTex(csC, false, 1, 1, 1, false));

  // 10. Sunbeam pool
  const [sbC, sbCtx] = makeCanvas(256, 256);
  const sbG = sbCtx.createLinearGradient(0, 0, 0, 256);
  sbG.addColorStop(0, 'rgba(255, 228, 148, 0.45)');
  sbG.addColorStop(0.6, 'rgba(255, 218, 128, 0.18)');
  sbG.addColorStop(1, 'rgba(255, 218, 128, 0)');
  sbCtx.fillStyle = sbG;
  sbCtx.fillRect(20, 0, 216, 256);
  sbCtx.globalCompositeOperation = 'destination-out';
  sbCtx.fillStyle = 'rgba(0,0,0,0.6)';
  sbCtx.fillRect(121, 0, 14, 256);
  sbCtx.fillRect(0, 118, 256, 12);
  sbCtx.globalCompositeOperation = 'source-over';
  const sunbeamFloorMap = track(finalizeTex(sbC, true, aniso, 1, 1, false));

  // 11. Particle soft sprite
  const [ptC, ptCtx] = makeCanvas(64, 64);
  const ptG = ptCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  ptG.addColorStop(0, 'rgba(255,255,255,1)');
  ptG.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  ptG.addColorStop(1, 'rgba(255,255,255,0)');
  ptCtx.fillStyle = ptG;
  ptCtx.fillRect(0, 0, 64, 64);
  const particleSoftMap = track(finalizeTex(ptC, true, 1, 1, 1, false));

  // 12. Wall wallpaper
  const [wwC, wwCtx] = makeCanvas(256, 256);
  wwCtx.fillStyle = '#f6e7c9';
  wwCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    wwCtx.fillStyle = 'rgba(220, 184, 124, 0.28)';
    wwCtx.fillRect(x, 0, 14, 256);
  }
  const wallWainscotMap = track(finalizeTex(wwC, true, aniso, 6, 1));

  // 13. Sky pane
  const [skC, skCtx] = makeCanvas(256, 256);
  const skyG = skCtx.createLinearGradient(0, 0, 0, 256);
  skyG.addColorStop(0, '#7cc6f5');
  skyG.addColorStop(0.68, '#d4efff');
  skyG.addColorStop(1, '#fff4cf');
  skCtx.fillStyle = skyG;
  skCtx.fillRect(0, 0, 256, 256);
  skCtx.fillStyle = 'rgba(255,255,255,0.88)';
  const cloud = (x: number, y: number, r: number) => {
    skCtx.beginPath();
    skCtx.arc(x, y, r, 0, Math.PI * 2);
    skCtx.arc(x + r * 0.9, y + r * 0.15, r * 0.78, 0, Math.PI * 2);
    skCtx.arc(x - r * 0.85, y + r * 0.2, r * 0.72, 0, Math.PI * 2);
    skCtx.fill();
  };
  cloud(78, 128, 28);
  cloud(186, 98, 24);
  const windowSkyMap = track(finalizeTex(skC, true, 1, 1, 1, false));

  // 14–18. Ball Skins
  const [socC, socCtx] = makeCanvas(512, 256);
  socCtx.fillStyle = '#faf8f2';
  socCtx.fillRect(0, 0, 512, 256);
  socCtx.strokeStyle = '#333847';
  socCtx.lineWidth = 4;
  socCtx.fillStyle = '#262b38';
  const drawPoly = (px: number, py: number, r: number) => {
    socCtx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const vx = px + Math.cos(a) * r;
      const vy = py + Math.sin(a) * r;
      if (i === 0) socCtx.moveTo(vx, vy);
      else socCtx.lineTo(vx, vy);
    }
    socCtx.closePath();
    socCtx.fill();
    socCtx.stroke();
  };
  for (let gx = 0; gx < 6; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      drawPoly(gx * 86 + (gy % 2) * 43 + 12, gy * 86 + 38, 24);
    }
  }
  const skinSoccerMap = track(finalizeTex(socC, true, aniso, 1, 1, true));

  const [cndC, cndCtx] = makeCanvas(512, 256);
  cndCtx.fillStyle = '#fff8fb';
  cndCtx.fillRect(0, 0, 512, 256);
  const candyCols = ['#ff6b9e', '#ffd93d', '#4da8e0', '#ff8fbd'];
  for (let i = -8; i < 20; i++) {
    cndCtx.fillStyle = candyCols[(i + 16) % candyCols.length];
    cndCtx.beginPath();
    cndCtx.moveTo(i * 44, 0);
    cndCtx.lineTo(i * 44 + 22, 0);
    cndCtx.lineTo(i * 44 + 148, 256);
    cndCtx.lineTo(i * 44 + 126, 256);
    cndCtx.closePath();
    cndCtx.fill();
  }
  const skinCandyMap = track(finalizeTex(cndC, true, aniso, 1, 1, true));

  const [lgC, lgCtx] = makeCanvas(256, 256);
  const [lgBC, lgBCtx] = makeCanvas(256, 256);
  lgCtx.fillStyle = '#f5c227';
  lgCtx.fillRect(0, 0, 256, 256);
  lgBCtx.fillStyle = '#707070';
  lgBCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const px = gx * 64 + 32;
      const py = gy * 64 + 32;
      lgCtx.fillStyle = ['#ff6b6b', '#4da8e0', '#6bcb77', '#ffd93d'][(gx + gy) % 4];
      lgCtx.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
      lgCtx.beginPath();
      lgCtx.arc(px, py, 16, 0, Math.PI * 2);
      lgCtx.fillStyle = 'rgba(255,255,255,0.28)';
      lgCtx.fill();
      lgCtx.strokeStyle = 'rgba(0,0,0,0.22)';
      lgCtx.lineWidth = 3;
      lgCtx.stroke();
      lgBCtx.beginPath();
      lgBCtx.arc(px, py, 16, 0, Math.PI * 2);
      lgBCtx.fillStyle = '#f5f5f5';
      lgBCtx.fill();
    }
  }
  const skinLegoMap = track(finalizeTex(lgC, true, aniso, 2, 1, true));
  const skinLegoBump = track(finalizeTex(lgBC, false, aniso, 2, 1, true));

  const [dsC, dsCtx] = makeCanvas(256, 256);
  const rngD = mulberry32(8899);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const b = 185 + Math.floor(rngD() * 68);
      dsCtx.fillStyle =
        rngD() > 0.72
          ? `rgb(${b}, ${Math.min(255, b + 15)}, 255)`
          : rngD() > 0.55
            ? `rgb(255, ${b}, 235)`
            : `rgb(${b},${b},${b + 8})`;
      dsCtx.fillRect(x + 1, y + 1, 14, 14);
      dsCtx.strokeStyle = '#5f6c82';
      dsCtx.lineWidth = 1.5;
      dsCtx.strokeRect(x, y, 16, 16);
    }
  }
  const skinDiscoMap = track(finalizeTex(dsC, true, aniso, 2, 1, true));

  const [gxC, gxCtx] = makeCanvas(512, 256);
  const gxGrad = gxCtx.createLinearGradient(0, 0, 512, 256);
  gxGrad.addColorStop(0, '#1e1b4b');
  gxGrad.addColorStop(0.35, '#6b21a8');
  gxGrad.addColorStop(0.68, '#0284c7');
  gxGrad.addColorStop(1, '#312e81');
  gxCtx.fillStyle = gxGrad;
  gxCtx.fillRect(0, 0, 512, 256);
  const rngG = mulberry32(7733);
  for (let i = 0; i < 16; i++) {
    const g = gxCtx.createRadialGradient(rngG() * 512, rngG() * 256, 4, rngG() * 512, rngG() * 256, 60 + rngG() * 70);
    g.addColorStop(0, rngG() > 0.5 ? 'rgba(244, 114, 182, 0.45)' : 'rgba(56, 189, 248, 0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    gxCtx.fillStyle = g;
    gxCtx.fillRect(0, 0, 512, 256);
  }
  for (let i = 0; i < 240; i++) {
    gxCtx.fillStyle = `rgba(255, 250, 220, ${0.45 + rngG() * 0.55})`;
    gxCtx.beginPath();
    gxCtx.arc(rngG() * 512, rngG() * 256, rngG() > 0.9 ? 2.6 : 1.3, 0, Math.PI * 2);
    gxCtx.fill();
  }
  const skinGalaxyMap = track(finalizeTex(gxC, true, aniso, 1, 1, true));

  // 19. Stage 2 — Bedtime Blanket Fort quilted patchwork carpet
  const [qtC, qtCtx] = makeCanvas(256, 256);
  const qCols = ['#3d4470', '#584b86', '#46528f', '#6b5399'];
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      qtCtx.fillStyle = qCols[(gx + gy * 2) % qCols.length];
      qtCtx.fillRect(gx * 64, gy * 64, 64, 64);
      qtCtx.strokeStyle = 'rgba(255, 238, 190, 0.28)';
      qtCtx.lineWidth = 2;
      qtCtx.setLineDash([6, 5]);
      qtCtx.strokeRect(gx * 64 + 4, gy * 64 + 4, 56, 56);
      if ((gx + gy) % 2 === 0) {
        qtCtx.fillStyle = 'rgba(255, 228, 130, 0.45)';
        qtCtx.beginPath();
        qtCtx.arc(gx * 64 + 32, gy * 64 + 32, 6, 0, Math.PI * 2);
        qtCtx.fill();
      }
    }
  }
  const quiltFloorMap = track(finalizeTex(qtC, true, aniso, 5, 4));

  // 20. Stage 3 — Backyard patio wooden deck planks
  const [dkC, dkCtx] = makeCanvas(256, 256);
  const dkTones = ['#c79763', '#bd8b57', '#d1a371', '#b3814e'];
  for (let r = 0; r < 8; r++) {
    dkCtx.fillStyle = dkTones[r % dkTones.length];
    dkCtx.fillRect(0, r * 32, 256, 30);
    dkCtx.fillStyle = 'rgba(72, 42, 18, 0.55)';
    dkCtx.fillRect(0, r * 32 + 30, 256, 2);
    dkCtx.fillStyle = 'rgba(255,235,205,0.16)';
    dkCtx.fillRect(0, r * 32 + 4, 256, 4);
  }
  const deckFloorMap = track(finalizeTex(dkC, true, aniso, 6, 5));

  // 21. Stage 4 — Giant Kitchen Counter glossy checkered tiles
  const [ktC, ktCtx] = makeCanvas(256, 256);
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const light = (gx + gy) % 2 === 0;
      ktCtx.fillStyle = light ? '#faf5eb' : '#d5e6eb';
      ktCtx.fillRect(gx * 64, gy * 64, 64, 64);
      ktCtx.strokeStyle = 'rgba(130, 145, 155, 0.35)';
      ktCtx.lineWidth = 2;
      ktCtx.strokeRect(gx * 64, gy * 64, 64, 64);
    }
  }
  const kitchenTileMap = track(finalizeTex(ktC, true, aniso, 6, 5));

  // 22. Interactive Soap Bubble foam patch
  const [spC, spCtx] = makeCanvas(256, 256);
  const spG = spCtx.createRadialGradient(128, 128, 20, 128, 128, 124);
  spG.addColorStop(0, 'rgba(190, 244, 255, 0.85)');
  spG.addColorStop(0.7, 'rgba(128, 224, 255, 0.55)');
  spG.addColorStop(1, 'rgba(255, 255, 255, 0)');
  spCtx.fillStyle = spG;
  spCtx.fillRect(0, 0, 256, 256);
  const rngS = mulberry32(4242);
  for (let i = 0; i < 42; i++) {
    const a = rngS() * Math.PI * 2;
    const rad = rngS() * 98;
    const br = 6 + rngS() * 16;
    spCtx.beginPath();
    spCtx.arc(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, br, 0, Math.PI * 2);
    spCtx.fillStyle = 'rgba(255,255,255,0.45)';
    spCtx.fill();
    spCtx.strokeStyle = 'rgba(255,255,255,0.8)';
    spCtx.lineWidth = 2;
    spCtx.stroke();
  }
  const soapPatchMap = track(finalizeTex(spC, true, aniso, 1, 1, false));

  // 23. Glowing magnetic floor strip
  const [mgC, mgCtx] = makeCanvas(256, 64);
  mgCtx.fillStyle = '#334155';
  mgCtx.fillRect(0, 0, 256, 64);
  for (let x = -32; x < 288; x += 32) {
    mgCtx.fillStyle = x % 64 === 0 ? '#4da8e0' : '#e63946';
    mgCtx.beginPath();
    mgCtx.moveTo(x, 0);
    mgCtx.lineTo(x + 16, 0);
    mgCtx.lineTo(x + 36, 32);
    mgCtx.lineTo(x + 16, 64);
    mgCtx.lineTo(x, 64);
    mgCtx.lineTo(x + 20, 32);
    mgCtx.closePath();
    mgCtx.fill();
  }
  const magnetStripMap = track(finalizeTex(mgC, true, aniso, 3, 1, true));

  // 24. Twilight / Starlight night sky pane
  const [nsC, nsCtx] = makeCanvas(256, 256);
  const nsG = nsCtx.createLinearGradient(0, 0, 0, 256);
  nsG.addColorStop(0, '#0f172a');
  nsG.addColorStop(0.65, '#1e2b58');
  nsG.addColorStop(1, '#3b3770');
  nsCtx.fillStyle = nsG;
  nsCtx.fillRect(0, 0, 256, 256);
  nsCtx.fillStyle = '#fff6c2';
  nsCtx.beginPath();
  nsCtx.arc(192, 68, 22, 0, Math.PI * 2);
  nsCtx.fill();
  for (let i = 0; i < 65; i++) {
    nsCtx.fillStyle = `rgba(255, 250, 220, ${0.4 + rngG() * 0.6})`;
    nsCtx.beginPath();
    nsCtx.arc(rngG() * 256, rngG() * 220, rngG() > 0.85 ? 2.4 : 1.2, 0, Math.PI * 2);
    nsCtx.fill();
  }
  const nightSkyMap = track(finalizeTex(nsC, true, 1, 1, 1, false));

  return {
    woodFloorMap,
    woodFloorBump,
    woodFloorRough,
    loftWoodMap,
    rugMap,
    rugBump,
    nookRugMap,
    paintedWoodBump,
    feltBump,
    feltMap,
    cardboardMap,
    cardboardBump,
    rulerRampMap,
    bookRampMap,
    artMatMap,
    contactShadowMap,
    sunbeamFloorMap,
    particleSoftMap,
    wallWainscotMap,
    windowSkyMap,
    skinSoccerMap,
    skinCandyMap,
    skinLegoMap,
    skinLegoBump,
    skinDiscoMap,
    skinGalaxyMap,
    quiltFloorMap,
    deckFloorMap,
    kitchenTileMap,
    soapPatchMap,
    magnetStripMap,
    nightSkyMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
