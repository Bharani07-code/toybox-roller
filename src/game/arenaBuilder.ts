import * as THREE from 'three';
import { COLORS, PALETTE, type SeasonId, type StageId } from './config';
import type { MaterialLibrary } from './materials';
import type { ProceduralTextures } from './textures';
import type { WorldLayout } from './worldLayout';

export interface FortBlockEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  smashed: boolean;
}

export interface JumpPadVisual {
  id: string;
  mesh: THREE.Group;
  springCoil?: THREE.Mesh;
  capMesh: THREE.Mesh;
  pulse: number;
}

export interface TrainCarVisual {
  group: THREE.Group;
  phaseOffset: number;
  isLoco: boolean;
  rolled: boolean;
}

export interface BuiltArena {
  trainCars: TrainCarVisual[];
  fortBlocks: FortBlockEntity[];
  fortBanner: THREE.Group;
  jumpPadVisuals: Map<string, JumpPadVisual>;
  eraserMeshes: THREE.Group[];
  toyboxGroup: THREE.Group;
  toyboxLid: THREE.Mesh;
  bookStackGroup: THREE.Group;
  beanbagGroups: Map<string, THREE.Group>;
  dustMotes: THREE.Points;
  lampLight: THREE.PointLight;
  windowSkyMat: THREE.MeshBasicMaterial;
  rainGroup: THREE.Group;
  puddleMeshes: THREE.Mesh[];
  snowPoints: THREE.Points | null;
  sunbeamMeshes: THREE.Mesh[];
  dispose: () => void;
}

export function buildPlayroomArena(
  parent: THREE.Group,
  layout: WorldLayout,
  mats: MaterialLibrary,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  stageId: StageId = 'playroom',
  seasonId: SeasonId = 'classic'
): BuiltArena {
  // Clean previous arena children & track locally created disposable resources
  while (parent.children.length) parent.remove(parent.children[0]);
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const { halfX, halfZ, wallHeight } = layout;
  const fullW = halfX * 2;
  const fullD = halfZ * 2;

  /* =========================================================
     ZONE 1 — CENTRAL PLAYMAT HUB (Floor, Rug, Train Track)
     ========================================================= */
  const baseFloorMap =
    stageId === 'blanket_fort'
      ? textures.quiltFloorMap
      : stageId === 'sandbox_patio'
        ? textures.deckFloorMap
        : stageId === 'kitchen_counter'
          ? textures.kitchenTileMap
          : textures.woodFloorMap;

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        stageId === 'blanket_fort'
          ? 0xd9dcff
          : stageId === 'attic_clockwork'
            ? 0xc49562
            : 0xffffff,
      map: baseFloorMap,
      ...(stageId === 'kitchen_counter'
        ? {}
        : { bumpMap: textures.woodFloorBump, bumpScale: stageId === 'attic_clockwork' ? 0.06 : 0.04 }),
      ...(stageId === 'playroom' ? { roughnessMap: textures.woodFloorRough } : {}),
      roughness:
        stageId === 'kitchen_counter'
          ? 0.28
          : stageId === 'blanket_fort'
            ? 0.92
            : stageId === 'attic_clockwork'
              ? 0.54
              : 0.68,
      metalness: stageId === 'kitchen_counter' ? 0.08 : stageId === 'attic_clockwork' ? 0.14 : 0.02,
    })
  );
  baseFloorMap.repeat.set(Math.max(4, Math.round(fullW / 8.5)), Math.max(3, Math.round(fullD / 8.5)));
  textures.woodFloorBump.repeat.copy(baseFloorMap.repeat);
  textures.woodFloorRough.repeat.copy(baseFloorMap.repeat);

  const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fullW + 4, fullD + 4)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  parent.add(floorMesh);

  // Stitched circular playmat rug (or soft sand pit on Backyard Sandbox stage!)
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: stageId === 'sandbox_patio' ? COLORS.SAND_TAN : stageId === 'blanket_fort' ? 0x6f74b8 : 0xffffff,
      map: stageId === 'sandbox_patio' ? textures.feltMap : textures.rugMap,
      bumpMap: textures.rugBump,
      bumpScale: stageId === 'sandbox_patio' ? 0.05 : 0.03,
      roughness: stageId === 'sandbox_patio' ? 0.98 : 0.94,
      metalness: 0.0,
    })
  );
  const rugDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(layout.rugRadius, layout.rugRadius + 0.08, 0.055, 42)),
    rugMat
  );
  rugDisc.position.set(0, 0.028, layout.trainTrack.centerZ);
  rugDisc.receiveShadow = true;
  parent.add(rugDisc);

  // Stage-specific floor details: Kitchen butter drift lanes & Sandbox rim
  if (stageId === 'sandbox_patio') {
    const rim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(layout.rugRadius + 0.12, 0.24, 10, 42)),
      mats.get(COLORS.WOOD_DARK, 'wood')
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.14, layout.trainTrack.centerZ);
    parent.add(rim);
  } else if (stageId === 'kitchen_counter') {
    const butterMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: COLORS.BUTTER_YELLOW,
        roughness: 0.14,
        metalness: 0.02,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.85,
      })
    );
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.04, halfZ * 0.6)), butterMat);
      strip.position.set(side * halfX * 0.24, 0.022, (layout.loft.rect.maxZ + layout.fort.centerZ) * 0.5 + 0.6);
      strip.receiveShadow = true;
      parent.add(strip);
    }
  }

  // Interactive Physics Surface Zones (soap foam, plush carpet, magnet strip, rainy puddles)
  const puddleMeshes: THREE.Mesh[] = [];
  for (const sz of layout.surfaceZones) {
    if (sz.kind === 'soap') {
      const soapMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: textures.soapPatchMap,
          transparent: true,
          opacity: 0.88,
          roughness: 0.12,
          clearcoat: 1.0,
          depthWrite: false,
        })
      );
      const patch = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1, 28)), soapMat);
      patch.rotation.x = -Math.PI / 2;
      patch.scale.set(sz.radiusX, sz.radiusZ, 1);
      patch.position.set(sz.x, 0.042, sz.z);
      parent.add(patch);
    } else if (sz.kind === 'carpet') {
      const carpetMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x9b5de5,
          map: textures.feltMap,
          bumpMap: textures.feltBump,
          bumpScale: 0.04,
          roughness: 0.98,
        })
      );
      const patch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1, 1.03, 0.06, 28)), carpetMat);
      patch.scale.set(sz.radiusX, 1, sz.radiusZ);
      patch.position.set(sz.x, 0.03, sz.z);
      patch.receiveShadow = true;
      parent.add(patch);
    } else if (sz.kind === 'magnet_strip') {
      const magMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: textures.magnetStripMap,
          emissive: new THREE.Color(0x4da8e0),
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.45,
        })
      );
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sz.radiusX * 2, 0.048, sz.radiusZ * 2)), magMat);
      strip.position.set(sz.x, 0.025, sz.z);
      parent.add(strip);
    } else if (sz.kind === 'puddle') {
      const pudMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x72b6e6,
          roughness: 0.06,
          metalness: 0.15,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        })
      );
      const pud = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1, 24)), pudMat);
      pud.rotation.x = -Math.PI / 2;
      pud.scale.set(sz.radiusX, sz.radiusZ, 1);
      pud.position.set(sz.x, 0.046, sz.z);
      pud.visible = false;
      parent.add(pud);
      puddleMeshes.push(pud);
    }
  }

  // Miniature wooden train oval track loop (Instanced sleepers + smooth rail curves)
  const { radiusX, radiusZ, centerX, centerZ } = layout.trainTrack;
  const sleeperCount = 44;
  const sleeperGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.045, 0.68));
  const sleeperMat = mats.get(COLORS.WOOD_DARK, 'wood');
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  sleepers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const a = (i / sleeperCount) * Math.PI * 2;
    const tx = centerX + Math.cos(a) * radiusX;
    const tz = centerZ + Math.sin(a) * radiusZ;
    const nextA = ((i + 0.2) / sleeperCount) * Math.PI * 2;
    const nx = centerX + Math.cos(nextA) * radiusX;
    const nz = centerZ + Math.sin(nextA) * radiusZ;
    dummy.position.set(tx, 0.025, tz);
    dummy.rotation.set(0, Math.atan2(nx - tx, nz - tz) + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.computeBoundingSphere();
  parent.add(sleepers);

  // Dual miniature wooden rails (tube curves)
  const makeRail = (rxOff: number, rzOff: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(centerX + Math.cos(a) * (radiusX + rxOff), 0.055, centerZ + Math.sin(a) * (radiusZ + rzOff)));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(curve, 72, 0.036, 6, true)),
      mats.get(COLORS.WOOD_LIGHT, 'wood')
    );
    tube.receiveShadow = true;
    return tube;
  };
  parent.add(makeRail(-0.22, -0.22));
  parent.add(makeRail(0.22, 0.22));

  // Animated miniature wooden train cars (each individually rollable at Tier 3+!)
  const trainCars: TrainCarVisual[] = [];
  const buildMiniCar = (color: number, isLoco: boolean, phaseOffset: number) => {
    const car = new THREE.Group();
    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.54, 0.24, isLoco ? 0.96 : 0.78)),
      mats.get(color, 'wood')
    );
    base.position.y = 0.24;
    base.castShadow = !isSoftwareGl;
    car.add(base);
    if (isLoco) {
      const boiler = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.54, 10)),
        mats.get(COLORS.CORAL, 'plastic')
      );
      boiler.rotation.x = Math.PI / 2;
      boiler.position.set(0, 0.45, 0.2);
      car.add(boiler);
      const cab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.46, 0.38, 0.38)),
        mats.get(COLORS.YELLOW, 'wood')
      );
      cab.position.set(0, 0.49, -0.24);
      car.add(cab);
      const stack = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8)),
        mats.get(COLORS.DARK, 'metal')
      );
      stack.position.set(0, 0.65, 0.3);
      car.add(stack);
    } else {
      const cargo = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 0.26, 0.48)),
        mats.get(COLORS.YELLOW, 'plastic')
      );
      cargo.position.set(0, 0.45, 0);
      car.add(cargo);
    }
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10));
    const wMat = mats.get(COLORS.DARK, 'rubber');
    [
      [-0.28, 0.11, 0.24],
      [0.28, 0.11, 0.24],
      [-0.28, 0.11, -0.24],
      [0.28, 0.11, -0.24],
    ].forEach(([x, y, z]) => {
      const w = new THREE.Mesh(wheelGeo, wMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, y, z);
      car.add(w);
    });
    parent.add(car);
    trainCars.push({ group: car, phaseOffset, isLoco, rolled: false });
  };
  buildMiniCar(COLORS.SKY, true, 0);
  buildMiniCar(COLORS.MINT, false, -0.22);
  buildMiniCar(COLORS.ORANGE, false, -0.42);
  buildMiniCar(COLORS.PURPLE, false, -0.62);

  /* =========================================================
     ZONE 2 — ELEVATED LOFT PLAY TABLE & BOOK / RULER RAMPS
     ========================================================= */
  const lr = layout.loft.rect;
  const loftW = lr.maxX - lr.minX;
  const loftD = lr.maxZ - lr.minZ;
  const loftH = layout.loft.height;
  const loftCX = (lr.minX + lr.maxX) / 2;
  const loftCZ = (lr.minZ + lr.maxZ) / 2;

  const loftTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.loftWoodMap,
      bumpMap: textures.woodFloorBump,
      bumpScale: 0.03,
      roughness: 0.56,
    })
  );
  const loftDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(loftW, loftH, loftD)), loftTopMat);
  loftDeck.position.set(loftCX, loftH / 2, loftCZ);
  loftDeck.receiveShadow = true;
  loftDeck.castShadow = !isSoftwareGl;
  parent.add(loftDeck);

  // Decorative wooden lip trim & pastel cubby drawer fronts along loft front skirt
  const lipTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(loftW + 0.3, 0.24, loftD + 0.3)),
    mats.get(COLORS.WOOD_DARK, 'wood')
  );
  lipTrim.position.set(loftCX, loftH - 0.19, loftCZ);
  lipTrim.receiveShadow = true;
  parent.add(lipTrim);

  // Recessed colorful cubby drawers on the front face (south edge of loft)
  const cubbyCount = Math.max(6, Math.min(16, Math.round(loftW / 5.4)));
  const cubbyW = (loftW - 2.4) / cubbyCount;
  const cubbyGeo = trackGeo(new THREE.BoxGeometry(cubbyW - 0.45, loftH * 0.62, 0.18));
  const knobGeo = trackGeo(new THREE.SphereGeometry(Math.max(0.14, loftH * 0.055), 10, 8));
  for (let i = 0; i < cubbyCount; i++) {
    const cx = lr.minX + 1.2 + cubbyW * (i + 0.5);
    const col = PALETTE[i % PALETTE.length];
    const drawer = new THREE.Mesh(cubbyGeo, mats.get(col, 'wood'));
    drawer.position.set(cx, loftH * 0.44, lr.maxZ + 0.09);
    drawer.receiveShadow = true;
    parent.add(drawer);
    const knob = new THREE.Mesh(knobGeo, mats.get(COLORS.CREAM, 'plastic'));
    knob.position.set(cx, loftH * 0.48, lr.maxZ + 0.24);
    parent.add(knob);
  }

  // Slanted decorative side fence rails along the loft's outer east/west edges
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.72, 0.24));
  const sideRailGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.18, loftD - 0.4));
  [-1, 1].forEach((side) => {
    const rx = side < 0 ? lr.minX + 0.16 : lr.maxX - 0.16;
    const topBar = new THREE.Mesh(sideRailGeo, mats.get(COLORS.CREAM, 'wood'));
    topBar.position.set(rx, loftH + 0.68, loftCZ);
    parent.add(topBar);
    for (let p = 0; p < 4; p++) {
      const pz = lr.minZ + 0.8 + (p / 3) * (loftD - 1.6);
      const post = new THREE.Mesh(railPostGeo, mats.get(COLORS.WOOD_DARK, 'wood'));
      post.position.set(rx, loftH + 0.36, pz);
      parent.add(post);
    }
  });

  // Wide slanted Picture-Book & Wooden-Ruler Ramps
  for (const ramp of layout.ramps) {
    const w = ramp.maxX - ramp.minX;
    const len = ramp.zLow - ramp.zHigh;
    const slopeLen = Math.hypot(len, ramp.height);
    const angle = Math.atan2(ramp.height, len);
    const rCX = (ramp.minX + ramp.maxX) / 2;
    const rCZ = (ramp.zLow + ramp.zHigh) / 2;
    const rCY = ramp.height / 2;

    const rampGroup = new THREE.Group();
    rampGroup.position.set(rCX, rCY, rCZ);
    rampGroup.rotation.x = angle;

    const isBook = ramp.id === 'book';
    const rampTopMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: isBook ? textures.bookRampMap : textures.rulerRampMap,
        roughness: isBook ? 0.64 : 0.56,
        bumpMap: textures.paintedWoodBump,
        bumpScale: 0.015,
      })
    );
    const sideMat = mats.get(isBook ? COLORS.CORAL : COLORS.WOOD_DARK, 'wood');
    const wedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.32, slopeLen)), [
      sideMat,
      sideMat,
      rampTopMat,
      sideMat,
      sideMat,
      sideMat,
    ]);
    wedge.position.y = -0.16;
    wedge.receiveShadow = true;
    wedge.castShadow = !isSoftwareGl;
    rampGroup.add(wedge);

    // Subtle raised side curbs along the ramp edges
    const curbGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.24, slopeLen));
    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(curbGeo, mats.get(isBook ? COLORS.CREAM : COLORS.WOOD_DARK, 'wood'));
      curb.position.set(side * (w / 2 - 0.11), 0.06, 0);
      curb.receiveShadow = true;
      rampGroup.add(curb);
    });

    parent.add(rampGroup);

    // Solid wedge cheek filler recessed cleanly below the slanted ramp deck
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len - 0.35, 0);
    shape.lineTo(0, Math.max(0.2, ramp.height - 0.34));
    shape.closePath();
    const wedgeGeo = trackGeo(
      new THREE.ExtrudeGeometry(shape, { depth: w - 0.34, bevelEnabled: false })
    );
    wedgeGeo.rotateY(-Math.PI / 2);
    const support = new THREE.Mesh(wedgeGeo, mats.get(isBook ? COLORS.CREAM : COLORS.WOOD_LIGHT, 'wood'));
    support.position.set(rCX + (w - 0.34) / 2, 0, ramp.zHigh);
    support.receiveShadow = true;
    parent.add(support);
  }

  // Glossy Curved Plastic Toy Slides swooping down from Loft deck edges
  for (const slide of layout.slides) {
    const pts: THREE.Vector3[] = [];
    const segs = 16;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const sx =
        slide.startX +
        (slide.endX - slide.startX) * t +
        Math.sin(t * Math.PI) * (slide.startX < 0 ? -0.9 : 0.9);
      const sy = slide.startY * Math.pow(1 - t, 1.45) + 0.06;
      const sz = slide.startZ + (slide.endZ - slide.startZ) * t;
      pts.push(new THREE.Vector3(sx, sy, sz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const chuteMat = mats.get(slide.colorHex, 'plastic', 0.06);
    const railMatS = mats.get(COLORS.YELLOW, 'plastic');
    const bedPts = pts.map((p) => p.clone());
    const leftPts = pts.map((p) => new THREE.Vector3(p.x - slide.width * 0.44, p.y + 0.24, p.z));
    const rightPts = pts.map((p) => new THREE.Vector3(p.x + slide.width * 0.44, p.y + 0.24, p.z));

    const bedGeo = trackGeo(new THREE.BufferGeometry());
    const bedVerts: number[] = [];
    const bedIdx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const p = pts[i];
      const hw = slide.width * 0.44;
      bedVerts.push(p.x - hw, p.y, p.z, p.x + hw, p.y, p.z);
      if (i < segs) {
        const a = i * 2;
        bedIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bedVerts, 3));
    bedGeo.setIndex(bedIdx);
    bedGeo.computeVertexNormals();
    const bedMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: slide.colorHex,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.65,
        side: THREE.DoubleSide,
      })
    );
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.receiveShadow = true;
    bed.castShadow = !isSoftwareGl;
    parent.add(bed);

    const railL = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 26, 0.14, 7, false)), railMatS);
    const railR = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 26, 0.14, 7, false)), railMatS);
    railL.castShadow = !isSoftwareGl;
    railR.castShadow = !isSoftwareGl;
    parent.add(railL, railR);

    // Subtle arched entrance pillars at top of slide
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 8));
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(postGeo, railMatS);
      post.position.set(slide.startX + side * slide.width * 0.44, slide.startY + 0.55, slide.startZ);
      parent.add(post);
    });
    // Support leg midway down
    const mid = curve.getPoint(0.42);
    if (mid.y > 0.35) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, mid.y, 8)), mats.get(COLORS.CREAM, 'plastic'));
      leg.position.set(mid.x, mid.y / 2, mid.z);
      parent.add(leg);
    }
  }

  /* =========================================================
     ZONE 3 — READING NOOK ALCOVE (West Wing)
     ========================================================= */
  const nookRugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.nookRugMap,
      bumpMap: textures.rugBump,
      bumpScale: 0.03,
      roughness: 0.94,
    })
  );
  const nookRugW = halfX * 0.48;
  const nookRugD = halfZ * 1.15;
  const nookRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(nookRugW, 0.05, nookRugD)), nookRugMat);
  nookRug.position.set(-halfX + nookRugW / 2 + 0.5, 0.025, halfZ * 0.28);
  nookRug.receiveShadow = true;
  parent.add(nookRug);

  // Giant stacked storybooks along the west wall (rollable at Tier 4 MEGA!)
  const bs = layout.bookStackPos;
  const bookStackGroup = new THREE.Group();
  bookStackGroup.position.set(bs.x, 0, bs.z);
  const bookColors = [COLORS.CORAL, COLORS.SKY, COLORS.MINT, COLORS.PURPLE];
  let bookY = 0;
  for (let i = 0; i < 4; i++) {
    const bw = bs.w - i * 0.2;
    const bd = bs.d - i * 0.22;
    const bh = 0.58;
    const bookGrp = new THREE.Group();
    const cover = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bw, bh, bd)),
      mats.get(bookColors[i], 'matte')
    );
    cover.castShadow = !isSoftwareGl;
    cover.receiveShadow = true;
    bookGrp.add(cover);
    const pages = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bw - 0.22, bh - 0.14, bd - 0.18)),
      mats.get(COLORS.CREAM, 'matte')
    );
    pages.position.x = 0.13;
    bookGrp.add(pages);
    bookGrp.position.set(i % 2 === 0 ? 0.08 : -0.1, bookY + bh / 2, (i % 2) * 0.15);
    bookGrp.rotation.y = (i - 1.5) * 0.14;
    bookStackGroup.add(bookGrp);
    bookY += bh;
  }
  parent.add(bookStackGroup);

  // Cozy warm arched Reading Nook desk lamp
  const lampGrp = new THREE.Group();
  lampGrp.position.set(layout.nookLampPos.x, 0, layout.nookLampPos.z);
  const lampBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 0.34, 18)), mats.get(COLORS.WOOD_DARK, 'wood'));
  lampBase.position.y = 0.17;
  lampBase.castShadow = !isSoftwareGl;
  lampGrp.add(lampBase);
  const lampPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 4.9, 10)), mats.get(COLORS.WOOD, 'wood'));
  lampPole.position.y = 2.6;
  lampPole.rotation.z = -0.16;
  lampGrp.add(lampPole);
  const lampShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: COLORS.YELLOW,
      roughness: 0.72,
      emissive: COLORS.YELLOW,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  const lampShade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(1.15, 1.2, 20, 1, true)),
    lampShadeMat
  );
  lampShade.position.set(0.62, 4.95, 0);
  lampShade.rotation.z = 0.22;
  lampGrp.add(lampShade);
  const lampBulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.34, 12, 10)),
    mats.get(0xfff1c4, 'plastic', 1.4)
  );
  lampBulb.position.set(0.62, 4.72, 0);
  lampGrp.add(lampBulb);
  parent.add(lampGrp);

  const lampLight = new THREE.PointLight(0xffcf7a, 16, 16, 1.4);
  lampLight.position.set(layout.nookLampPos.x + 1.1, 4.2, layout.nookLampPos.z);
  parent.add(lampLight);

  /* =========================================================
     ZONE 4 — CRAFT DESK & TOYBOX CORNER (East Wing)
     ========================================================= */
  // Scattered pastel art mats on the floor
  const artMatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.artMatMap,
      roughness: 0.72,
    })
  );
  const artMat1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.045, 4.6)), artMatMat);
  artMat1.position.set(halfX * 0.68, 0.024, halfZ * 0.46);
  artMat1.rotation.y = 0.14;
  artMat1.receiveShadow = true;
  parent.add(artMat1);

  const artMat2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 0.045, 3.0)),
    mats.get(0xffe1e8, 'matte')
  );
  artMat2.position.set(halfX * 0.64, 0.028, -halfZ * 0.02);
  artMat2.rotation.y = -0.22;
  artMat2.receiveShadow = true;
  parent.add(artMat2);

  // Oversized open wooden Toy Chest against the east wall
  const tb = layout.toyboxPos;
  const toyboxGrp = new THREE.Group();
  toyboxGrp.position.set(tb.x, 0, tb.z);
  const chestMat = mats.get(COLORS.WOOD, 'wood');
  const chestTrim = mats.get(COLORS.SKY, 'wood');
  const chestInside = mats.get(COLORS.CREAM, 'matte');
  // Four hollow chest walls + base
  const cw = tb.w;
  const cd = tb.d;
  const ch = 2.4;
  const tWall = 0.28;
  const chestBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw, 0.35, cd)), chestInside);
  chestBase.position.y = 0.18;
  toyboxGrp.add(chestBase);
  const frontW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tWall, ch, cd)), chestMat);
  frontW.position.set(-cw / 2 + tWall / 2, ch / 2, 0);
  frontW.castShadow = !isSoftwareGl;
  toyboxGrp.add(frontW);
  const backW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(tWall, ch, cd)), chestMat);
  backW.position.set(cw / 2 - tWall / 2, ch / 2, 0);
  toyboxGrp.add(backW);
  [-1, 1].forEach((side) => {
    const endW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw, ch, tWall)), chestMat);
    endW.position.set(0, ch / 2, side * (cd / 2 - tWall / 2));
    toyboxGrp.add(endW);
  });
  // Colorful chest trim stripe
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.42, cd + 0.12)), chestTrim);
  stripe.position.set(-cw / 2 - 0.02, ch * 0.56, 0);
  toyboxGrp.add(stripe);
  // Propped-open hinged lid (flips wide open during Toybox Overflow frenzy!)
  const toyboxLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw + 0.18, 0.28, cd + 0.18)), chestTrim);
  toyboxLid.position.set(cw / 2 - 0.35, ch + 1.15, 0);
  toyboxLid.rotation.z = -1.1;
  toyboxLid.castShadow = !isSoftwareGl;
  toyboxGrp.add(toyboxLid);
  // Decorative giant plush peeking out of the open chest
  const peekBall = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.75, 14, 12)), mats.get(COLORS.YELLOW, 'plastic'));
  peekBall.position.set(-0.2, 2.25, -1.1);
  toyboxGrp.add(peekBall);
  const peekCube = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.1, 1.1)), mats.get(COLORS.CORAL, 'wood'));
  peekCube.position.set(0.15, 2.1, 1.2);
  peekCube.rotation.set(0.25, 0.4, 0.15);
  toyboxGrp.add(peekCube);
  parent.add(toyboxGrp);

  // Giant Crayon Holder Cup packed with oversized crayons
  const cr = layout.crayonPos;
  const cupGrp = new THREE.Group();
  cupGrp.position.set(cr.x, 0, cr.z);
  const cupBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(cr.radius * 0.92, cr.radius * 0.78, 2.25, 18)),
    mats.get(COLORS.CREAM, 'plastic')
  );
  cupBody.position.y = 1.12;
  cupBody.castShadow = !isSoftwareGl;
  cupGrp.add(cupBody);
  const cupBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(cr.radius * 0.935, cr.radius * 0.9, 0.4, 18)),
    mats.get(COLORS.TEAL, 'plastic')
  );
  cupBand.position.y = 1.65;
  cupGrp.add(cupBand);
  const cColors = [COLORS.CORAL, COLORS.YELLOW, COLORS.SKY, COLORS.MINT, COLORS.PURPLE, COLORS.ORANGE];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const cStick = new THREE.Group();
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 3.2, 10)), mats.get(cColors[i], 'matte'));
    shaft.position.y = 1.6;
    const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.72, 10)), mats.get(cColors[i], 'plastic'));
    tip.position.y = 3.56;
    cStick.add(shaft, tip);
    cStick.position.set(Math.cos(a) * 0.56, 0.65, Math.sin(a) * 0.56);
    cStick.rotation.z = Math.cos(a) * -0.18;
    cStick.rotation.x = Math.sin(a) * 0.18;
    cupGrp.add(cStick);
  }
  parent.add(cupGrp);

  // Bouncy Pink & Blue Rubber Eraser Bumpers guarding bonus Gold Stars
  const eraserMeshes: THREE.Group[] = [];
  for (const e of layout.eraserPositions) {
    const eg = new THREE.Group();
    eg.position.set(e.x, 0, e.z);
    eg.rotation.y = e.rotY;
    const pinkPart = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(e.w * 0.65, 1.1, e.d)),
      mats.get(COLORS.ERASER_PINK, 'rubber')
    );
    pinkPart.position.set(-e.w * 0.175, 0.55, 0);
    pinkPart.castShadow = !isSoftwareGl;
    pinkPart.receiveShadow = true;
    const bluePart = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(e.w * 0.35, 1.1, e.d)),
      mats.get(COLORS.ERASER_BLUE, 'rubber')
    );
    bluePart.position.set(e.w * 0.325, 0.55, 0);
    bluePart.castShadow = !isSoftwareGl;
    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(e.w * 0.25, 1.14, e.d + 0.06)),
      mats.get(COLORS.CREAM, 'matte')
    );
    sleeve.position.set(e.w * 0.08, 0.55, 0);
    eg.add(pinkPart, bluePart, sleeve);
    parent.add(eg);
    eraserMeshes.push(eg);
  }

  /* =========================================================
     JUMP-PAD SPRINGS & BEANBAG CUSHIONS
     ========================================================= */
  const jumpPadVisuals = new Map<string, JumpPadVisual>();
  const beanbagGroups = new Map<string, THREE.Group>();
  for (const jp of layout.jumpPads) {
    const g = new THREE.Group();
    g.position.set(jp.x, jp.y, jp.z);
    let capMesh: THREE.Mesh;
    let springCoil: THREE.Mesh | undefined;

    if (jp.kind === 'spring') {
      const baseRing = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(jp.radius * 0.96, jp.radius * 1.05, 0.18, 20)),
        mats.get(COLORS.DARK, 'metal')
      );
      baseRing.position.y = 0.09;
      g.add(baseRing);

      springCoil = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(jp.radius * 0.58, jp.radius * 0.58, 0.36, 14)),
        mats.get(COLORS.CREAM, 'metal')
      );
      springCoil.position.y = 0.28;
      g.add(springCoil);

      capMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(jp.radius * 0.92, jp.radius * 0.92, 0.22, 22)),
        mats.get(jp.colorHex, 'plastic', 0.18)
      );
      capMesh.position.y = 0.44;
      capMesh.castShadow = !isSoftwareGl;
      g.add(capMesh);

      const stripeRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(jp.radius * 0.62, 0.075, 8, 20)),
        mats.get(COLORS.CREAM, 'plastic')
      );
      stripeRing.rotation.x = Math.PI / 2;
      stripeRing.position.y = 0.55;
      g.add(stripeRing);
    } else {
      // Plush felt Beanbag Cushion (rollable at Tier 4 MEGA!)
      capMesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(jp.radius, 18, 12)),
        mats.get(jp.colorHex, 'felt')
      );
      capMesh.scale.set(1.0, 0.48, 1.0);
      capMesh.position.y = jp.radius * 0.32;
      capMesh.castShadow = !isSoftwareGl;
      capMesh.receiveShadow = true;
      g.add(capMesh);

      const tuft = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.18, 8, 6)),
        mats.get(COLORS.CREAM, 'felt')
      );
      tuft.scale.set(1, 0.4, 1);
      tuft.position.y = jp.radius * 0.74;
      g.add(tuft);
      beanbagGroups.set(jp.id, g);
    }

    parent.add(g);
    jumpPadVisuals.set(jp.id, { id: jp.id, mesh: g, springCoil, capMesh, pulse: 0 });
  }

  /* =========================================================
     ZONE 5 — SUNLIT WINDOW BAY & SMASHABLE CARDBOARD FORT
     ========================================================= */
  const cbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.cardboardMap,
      bumpMap: textures.cardboardBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const fort = layout.fort;
  const fortBlocks: FortBlockEntity[] = [];

  const addFortBrick = (w: number, h: number, d: number, x: number, y: number, z: number, smashable: boolean) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), cbMat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    if (smashable) {
      fortBlocks.push({
        mesh: m,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        homePos: new THREE.Vector3(x, y, z),
        homeRot: new THREE.Euler(0, 0, 0),
        smashed: false,
      });
    }
  };

  // Solid side pillars (never block player vision, sturdy frame)
  for (const side of [-1, 1]) {
    const px = side * ((fort.halfWidth + fort.openingHalfWidth) / 2);
    const pw = fort.halfWidth - fort.openingHalfWidth;
    for (let row = 0; row < 4; row++) {
      addFortBrick(pw, 0.88, fort.depth, px, 0.44 + row * 0.9, fort.centerZ, false);
    }
    // Crenellation merlon on top of pillar
    addFortBrick(pw * 0.72, 0.52, fort.depth * 0.85, px, fort.height + 0.28, fort.centerZ, false);
  }

  // Smashable cardboard gate bricks filling the archway opening
  const openW = fort.openingHalfWidth * 2;
  const cols = 4;
  const rows = 3;
  const bw = openW / cols - 0.08;
  const bh = 0.84;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = -openW / 2 + (c + 0.5) * (openW / cols);
      const by = 0.42 + r * (bh + 0.04);
      addFortBrick(bw, bh, fort.depth * 0.62, bx, by, fort.centerZ, true);
    }
  }
  // Arch bridge lintel (smashable centerpiece too!)
  addFortBrick(openW + 0.25, 0.72, fort.depth * 0.88, 0, rows * (bh + 0.04) + 0.42, fort.centerZ, true);

  // Cute pennant banner ribbon mounted on the front face of the fort gate
  const fortBanner = new THREE.Group();
  fortBanner.position.set(0, 2.55, fort.centerZ - fort.depth * 0.46);
  const signPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(Math.min(4.6, openW * 0.82), 0.72, 0.12)),
    mats.get(COLORS.YELLOW, 'matte', 0.1)
  );
  fortBanner.add(signPlate);
  // Three little triangle pennants underneath
  const penGeo = trackGeo(new THREE.ConeGeometry(0.28, 0.55, 3));
  [-1.2, 0, 1.2].forEach((px, i) => {
    const p = new THREE.Mesh(penGeo, mats.get([COLORS.CORAL, COLORS.SKY, COLORS.MINT][i], 'felt'));
    p.rotation.x = Math.PI;
    p.position.set(px, -0.58, 0);
    fortBanner.add(p);
  });
  parent.add(fortBanner);

  // Painted golden sunbeam pools streaming from the sunlit Bay Window & West side window
  const sunbeamMeshes: THREE.Mesh[] = [];
  const sunbeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffdf8c,
      map: textures.sunbeamFloorMap,
      transparent: true,
      opacity: stageId === 'blanket_fort' ? 0.08 : 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const beamPositions: Array<[number, number, number, number, number]> = [
    [-halfX * 0.14, halfZ * 0.68, 5.4, 7.2, 0.12],
    [halfX * 0.14, halfZ * 0.68, 5.4, 7.2, -0.12],
    [-halfX * 0.64, halfZ * 0.26, 5.2, 7.5, -Math.PI / 2 + 0.18],
  ];
  for (const [bx, bz, w, l, rot] of beamPositions) {
    const pool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, l)), sunbeamMat);
    pool.rotation.x = -Math.PI / 2;
    pool.rotation.z = rot;
    pool.position.set(bx, 0.064, bz);
    parent.add(pool);
    sunbeamMeshes.push(pool);
  }

  // Soft feathered sunbeam glow near the South Bay Window (kept far from center rug)
  const shaftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe6a3,
      map: textures.sunbeamFloorMap,
      transparent: true,
      opacity: isSoftwareGl ? 0.08 : 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  for (let i = 0; i < 2; i++) {
    const shaft = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 7.5)), shaftMat);
    shaft.position.set(-2.4 + i * 4.8, 3.6, halfZ - 2.1);
    shaft.rotation.set(-0.55, 0, 0);
    parent.add(shaft);
  }

  /* =========================================================
     PLAYROOM WALLS, BASEBOARDS, BAY WINDOW & BUNTING
     ========================================================= */
  const wallT = 0.9;
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallWainscotMap,
      roughness: 0.88,
    })
  );
  const trimMat = mats.get(COLORS.WOOD, 'wood');
  const railMat = mats.get(COLORS.CREAM, 'wood');

  const addWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.08, 0.65, d + 0.08)), trimMat);
    base.position.set(x, 0.325, z);
    parent.add(base);
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.32, d + 0.14)), railMat);
    crown.position.set(x, h + 0.12, z);
    parent.add(crown);
  };

  // North, West, East full walls
  addWall(fullW + wallT * 2, wallHeight, wallT, 0, wallHeight / 2, -halfZ - wallT / 2);
  addWall(wallT, wallHeight, fullD + wallT * 2, -halfX - wallT / 2, wallHeight / 2, 0);
  addWall(wallT, wallHeight, fullD + wallT * 2, halfX + wallT / 2, wallHeight / 2, 0);

  // South wall split around the bright Sunlit Bay Window
  const bayHalf = layout.windowBayXHalf;
  const wingW = halfX - bayHalf + wallT;
  addWall(wingW, wallHeight, wallT, -bayHalf - wingW / 2, wallHeight / 2, halfZ + wallT / 2);
  addWall(wingW, wallHeight, wallT, bayHalf + wingW / 2, wallHeight / 2, halfZ + wallT / 2);
  // Lower bay window wainscot sill
  addWall(bayHalf * 2, 1.35, wallT, 0, 0.675, halfZ + wallT / 2);

  // Bright sky pane behind the bay window (toggled for twilight/night/rainy modes!)
  const windowSkyMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: stageId === 'blanket_fort' ? textures.nightSkyMap : textures.windowSkyMap,
    })
  );
  const windowPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bayHalf * 2, wallHeight - 1.1)), windowSkyMat);
  windowPane.position.set(0, 1.35 + (wallHeight - 1.1) / 2, halfZ + wallT * 0.72);
  windowPane.rotation.y = Math.PI;
  parent.add(windowPane);

  // Rain streaks displayed outside the bay window during Rainy Afternoon
  const rainGroup = new THREE.Group();
  const rainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xd4ecff,
      transparent: true,
      opacity: 0.65,
    })
  );
  const rainGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.75, 0.06));
  for (let i = 0; i < 42; i++) {
    const drop = new THREE.Mesh(rainGeo, rainMat);
    drop.position.set(
      (Math.random() * 2 - 1) * bayHalf * 0.92,
      1.6 + Math.random() * (wallHeight - 1.2),
      halfZ + wallT * 0.52
    );
    drop.rotation.z = 0.14;
    rainGroup.add(drop);
  }
  rainGroup.visible = false;
  parent.add(rainGroup);

  // Crisp white window mullions/muntins
  const mullionW = bayHalf * 2;
  for (let i = -1; i <= 1; i++) {
    const vBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, wallHeight - 1.1, 0.34)), railMat);
    vBar.position.set(i * (bayHalf * 0.5), 1.35 + (wallHeight - 1.1) / 2, halfZ + wallT * 0.48);
    parent.add(vBar);
  }
  const hBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mullionW, 0.22, 0.34)), railMat);
  hBar.position.set(0, 3.25, halfZ + wallT * 0.48);
  parent.add(hBar);

  // Warm sunlit window panel on the West wall (above the Reading Nook) for golden side lighting feel
  const sideWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 2.9)), windowSkyMat);
  sideWin.position.set(-halfX + 0.04, 3.5, halfZ * 0.32);
  sideWin.rotation.y = Math.PI / 2;
  parent.add(sideWin);
  const sideFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.2, 7.6)), railMat);
  sideFrame.position.set(-halfX - 0.05, 3.5, halfZ * 0.32);
  parent.add(sideFrame);

  // Festive playroom bunting pennants along the North wall above the Loft Play Table
  const flagScale = Math.max(1, Math.min(1.8, layout.arenaSize / 56));
  const flagGeo = trackGeo(new THREE.ConeGeometry(0.55 * flagScale, 1.1 * flagScale, 3));
  const flagCount = Math.max(12, Math.min(28, Math.round(fullW / 4.2)));
  for (let i = 0; i < flagCount; i++) {
    const t = i / (flagCount - 1);
    const fx = -halfX * 0.86 + t * (halfX * 1.72);
    const fy = wallHeight - 0.2 - Math.sin(t * Math.PI) * (0.9 * flagScale);
    const flag = new THREE.Mesh(flagGeo, mats.get(PALETTE[i % PALETTE.length], 'felt'));
    flag.position.set(fx, fy - 0.55 * flagScale, -halfZ + 0.28);
    flag.rotation.z = Math.PI;
    parent.add(flag);
  }

  /* =========================================================
     FLOATING SUNLIT DUST MOTES
     ========================================================= */
  const moteCount = Math.min(150, Math.max(90, Math.round(layout.arenaSize * 1.35)));
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() * 2 - 1) * halfX * 0.92;
    motePositions[i * 3 + 1] = 0.8 + Math.random() * (wallHeight * 0.82);
    motePositions[i * 3 + 2] = (Math.random() * 2 - 1) * halfZ * 0.92;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfff3c4,
      map: textures.particleSoftMap,
      size: 0.36,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  parent.add(dustMotes);

  // Stage-specific ambient set-dressing (Fairy lights, Cereal boxes, Rolling pin bumpers)
  if (stageId === 'blanket_fort') {
    const bulbGeo = trackGeo(new THREE.SphereGeometry(0.22, 8, 6));
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const lx = -halfX * 0.85 + t * halfX * 1.7;
      const ly = wallHeight - 0.8 - Math.sin(t * Math.PI) * 0.7;
      const color = [0xffe082, 0xffab91, 0xb39ddb, 0x80deea][i % 4];
      const bulb = new THREE.Mesh(bulbGeo, mats.get(color, 'plastic', 1.4));
      bulb.position.set(lx, ly, -halfZ + 0.45);
      parent.add(bulb);
    }
  } else if (stageId === 'kitchen_counter') {
    // Giant cereal boxes flanking the North loft wall
    const cerealColors = [COLORS.CORAL, COLORS.YELLOW, COLORS.SKY];
    for (let i = 0; i < 3; i++) {
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.6, 4.1, 1.1)),
        mats.get(cerealColors[i], 'matte')
      );
      box.position.set(-halfX * 0.56 + i * halfX * 0.56, loftH + 2.05, -halfZ + 0.8);
      parent.add(box);
    }
    // Giant wooden rolling pin props near the window bay
    for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 3.6, 14)),
        mats.get(COLORS.WOOD_LIGHT, 'wood')
      );
      pin.rotation.z = Math.PI / 2;
      pin.position.set(side * (halfX * 0.46), 0.42, halfZ * 0.78);
      parent.add(pin);
    }
  }

  // Seasonal room skins (Winter Snow-Globe, Lantern Festival, Spooky Attic)
  let snowPoints: THREE.Points | null = null;
  if (seasonId === 'winter') {
    const sc = isSoftwareGl ? 65 : 140;
    const sp = new Float32Array(sc * 3);
    for (let i = 0; i < sc; i++) {
      sp[i * 3] = (Math.random() * 2 - 1) * halfX * 0.94;
      sp[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      sp[i * 3 + 2] = (Math.random() * 2 - 1) * halfZ * 0.94;
    }
    const sg = trackGeo(new THREE.BufferGeometry());
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sm = trackMat(
      new THREE.PointsMaterial({
        color: 0xffffff,
        map: textures.particleSoftMap,
        size: 0.45,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    snowPoints = new THREE.Points(sg, sm);
    parent.add(snowPoints);
    // Candy-cane corner poles
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 4.8, 12));
    [
      [-halfX + 1.2, -halfZ + 1.2],
      [halfX - 1.2, -halfZ + 1.2],
      [-halfX + 1.2, halfZ - 1.2],
      [halfX - 1.2, halfZ - 1.2],
    ].forEach(([px, pz], idx) => {
      const pole = new THREE.Mesh(poleGeo, mats.get(idx % 2 === 0 ? COLORS.CORAL : COLORS.CREAM, 'plastic'));
      pole.position.set(px, 2.4, pz);
      parent.add(pole);
    });
  } else if (seasonId === 'lantern') {
    const lGeo = trackGeo(new THREE.SphereGeometry(0.65, 14, 12));
    for (let i = 0; i < 6; i++) {
      const lx = -halfX * 0.72 + (i / 5) * halfX * 1.44;
      const lantern = new THREE.Mesh(lGeo, mats.get(i % 2 === 0 ? COLORS.CORAL : COLORS.GOLD, 'matte', 1.0));
      lantern.scale.set(0.95, 1.18, 0.95);
      lantern.position.set(lx, wallHeight - 1.1, -halfZ + 2.2);
      parent.add(lantern);
    }
  } else if (seasonId === 'spooky') {
    const pGeo = trackGeo(new THREE.SphereGeometry(0.68, 14, 10));
    const stemGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 0.35, 8));
    [
      [-halfX * 0.45, halfZ * 0.65],
      [halfX * 0.45, halfZ * 0.65],
      [-halfX * 0.72, -halfZ * 0.28],
      [halfX * 0.72, -halfZ * 0.28],
    ].forEach(([px, pz]) => {
      const pk = new THREE.Mesh(pGeo, mats.get(COLORS.ORANGE, 'matte', 0.28));
      pk.scale.set(1.1, 0.85, 1.1);
      pk.position.set(px, 0.56, pz);
      const st = new THREE.Mesh(stemGeo, mats.get(COLORS.MINT, 'wood'));
      st.position.set(px, 1.18, pz);
      parent.add(pk, st);
    });
  }

  return {
    trainCars,
    fortBlocks,
    fortBanner,
    jumpPadVisuals,
    eraserMeshes,
    toyboxGroup: toyboxGrp,
    toyboxLid,
    bookStackGroup,
    beanbagGroups,
    dustMotes,
    lampLight,
    windowSkyMat,
    rainGroup,
    puddleMeshes,
    snowPoints,
    sunbeamMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
