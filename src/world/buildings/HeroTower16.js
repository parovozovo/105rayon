import * as THREE from 'three';
import {
  extrudePolygon,
  getPolygonEdges,
  getPolygonCenter,
} from '../geometryUtils.js';
import {
  createTower16WallTexture,
  createWindowTexture,
  createBalconyCladdingTexture,
  createSilicateBrickTexture,
  createStairwellWindowTexture,
  createGlowSpriteTexture,
} from '../textures.js';
import { createDetailedPorch } from './porchBuilder.js';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 16-story residential point-block tower ("Свічка", вул. Івана Мазепи, 13/2, OSM way 292488204)
 * in psychedelic night mode: illuminated north entrance porch, glazed colorful balconies,
 * glowing stairwell core, 5-color lit windows, and pulsing red aviation beacons with halos.
 */
export function createHeroTower16(buildingData) {
  const rand = createRng(16132);
  const group = new THREE.Group();
  group.name = 'HeroTower16';

  const outer = buildingData.outer;
  const [cx, cz] = getPolygonCenter(outer);

  const plinthH = 1.8;
  const floors = 16;
  const floorH = 2.85;
  const bodyH = floors * floorH;
  const parapetH = 1.4;
  const totalH = plinthH + bodyH + parapetH;

  const glowWhite = createGlowSpriteTexture('#ffffff');

  // 1. Concrete plinth
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x6f707a, roughness: 0.92 });
  const plinthMesh = new THREE.Mesh(extrudePolygon(outer, plinthH), plinthMat);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 2. Main 16-story dusty pinkish-beige precast panel body
  const wallTex = createTower16WallTexture(0.25, 0.35);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: 0xd0c2ce,
    roughness: 0.88,
  });
  const bodyMesh = new THREE.Mesh(extrudePolygon(outer, bodyH, { yBottom: plinthH }), bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 3. Roof parapet + elevator machine penthouse + antennas + pulsing red beacons
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x9aa0ae, roughness: 0.88 });
  const parapetMesh = new THREE.Mesh(
    extrudePolygon(outer, parapetH, { yBottom: plinthH + bodyH }),
    parapetMat
  );
  parapetMesh.castShadow = true;
  group.add(parapetMesh);

  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.6, 8.5), parapetMat);
  penthouse.position.set(cx, totalH + 1.8, cz);
  penthouse.rotation.y = 0.33;
  penthouse.castShadow = true;
  group.add(penthouse);

  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x242832, roughness: 0.6 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2846 });
  const beaconHalos = [];
  for (const bx of [-4.2, 4.2]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.0, 6), darkMetalMat);
    mast.position.set(cx + bx, totalH + 5.0, cz);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), beaconMat);
    beacon.position.set(cx + bx, totalH + 6.5, cz);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0xff2846,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    halo.position.set(cx + bx, totalH + 6.5, cz);
    halo.scale.set(6.5, 6.5, 1);
    beaconHalos.push(halo);
    group.add(mast, beacon, halo);
  }

  // 4. SE corner terraced red-brick basement ramp & illuminated North Main Entrance Porch
  const brickRedMat = new THREE.MeshStandardMaterial({ color: 0x7d3d34, roughness: 0.9 });
  const rampWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 0.45), brickRedMat);
  rampWall.position.set(-29.2, 0.75, 8.2);
  rampWall.rotation.y = 0.35;
  rampWall.castShadow = true;
  group.add(rampWall);

  // Softly lit basement doorway on SE corner
  const rampDoorHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowWhite,
      color: 0xffb34d,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  rampDoorHalo.position.set(-28.8, 1.4, 7.6);
  rampDoorHalo.scale.set(2.8, 2.8, 1);
  group.add(rampDoorHalo);

  // Window materials
  const winPvcTex = createWindowTexture({ lit: false, style: 'pvc' });
  const winPvcMat = new THREE.MeshStandardMaterial({
    map: winPvcTex,
    roughness: 0.3,
    metalness: 0.2,
  });
  const winWoodMat = new THREE.MeshStandardMaterial({
    map: createWindowTexture({ lit: false, style: 'wood' }),
    roughness: 0.4,
  });

  const makeLitWinMat = (tint, emissiveHex, baseIntensity) => {
    const tex = createWindowTexture({ lit: true, style: 'pvc', tint });
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(emissiveHex),
      emissiveMap: tex,
      emissiveIntensity: baseIntensity,
      roughness: 0.35,
    });
  };

  const winLitAmberMat = makeLitWinMat('amber', 0xffba52, 1.1);
  const winLitCyanMat = makeLitWinMat('cyan', 0x3ef2ff, 1.2);
  const winLitMagentaMat = makeLitWinMat('magenta', 0xff46d4, 1.25);
  const winLitVioletMat = makeLitWinMat('violet', 0xa266ff, 1.15);

  const stairAmberTex = createStairwellWindowTexture('amber');
  const stairAmberMat = new THREE.MeshStandardMaterial({
    map: stairAmberTex,
    emissive: new THREE.Color(0xffca6a),
    emissiveMap: stairAmberTex,
    emissiveIntensity: 0.95,
    roughness: 0.4,
  });

  // Detailed North Entrance Porch facing 2nd Hospitalnyi Ln
  const porchBrickMat = new THREE.MeshStandardMaterial({
    map: createSilicateBrickTexture(2.2, 1.8),
    roughness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.85 });
  const mainPorch = createDetailedPorch({
    entranceNumber: 1,
    brickMat: porchBrickMat,
    concreteMat: parapetMat,
    darkMetalMat,
    winMat: winPvcMat,
    woodMat,
    glowTexture: glowWhite,
    lampTint: 0x56f2ff,
    withBench: true,
  });
  mainPorch.position.set(-46.5, 0, -7.2);
  mainPorch.rotation.y = Math.PI + 0.34;
  group.add(mainPorch);

  const rustMat = new THREE.MeshStandardMaterial({ color: 0x873c32, roughness: 0.85 });
  const ochreMat = new THREE.MeshStandardMaterial({ color: 0xc29e4c, roughness: 0.88 });
  const balconyWhiteMat = new THREE.MeshStandardMaterial({
    map: createBalconyCladdingTexture('pvc'),
    roughness: 0.75,
  });
  const balconyWoodMat = new THREE.MeshStandardMaterial({
    map: createBalconyCladdingTexture('wood'),
    roughness: 0.82,
  });

  const winBuckets = { pvc: [], wood: [], amber: [], cyan: [], magenta: [], violet: [], stair: [] };
  const rustTransforms = [];
  const ochreTransforms = [];
  const balconyTransforms = [];
  const balconyGlazing = [];
  const dummy = new THREE.Object3D();

  const edges = getPolygonEdges(outer);
  for (const edge of edges) {
    if (edge.len < 1.8) continue;

    const midX = (edge.p0[0] + edge.p1[0]) * 0.5;
    const midZ = (edge.p0[1] + edge.p1[1]) * 0.5;
    const isNorthCore = midZ < -5 && midX > -49.5 && midX < -42 && edge.len < 4.5;

    if (isNorthCore) {
      dummy.position.set(midX + edge.nx * 0.06, plinthH + 14.5, midZ + edge.nz * 0.06);
      dummy.rotation.set(0, edge.yaw, 0);
      dummy.scale.set(Math.max(1.2, edge.len - 0.1), 16, 0.12);
      dummy.updateMatrix();
      ochreTransforms.push(dummy.matrix.clone());
    }

    const usableLen = edge.len - 0.8;
    const cols = Math.max(1, Math.floor(usableLen / 2.65));
    const step = usableLen / cols;
    const isBalconyFacet = edge.len >= 2.0 && edge.len <= 6.6 && !isNorthCore;

    for (let c = 0; c < cols; c++) {
      const t = (0.4 + (c + 0.5) * step) / edge.len;
      const wx = edge.p0[0] + edge.dx * t;
      const wz = edge.p0[1] + edge.dz * t;
      const colStyle = rand();

      for (let f = 0; f < floors; f++) {
        const fy = plinthH + f * floorH;

        if (isNorthCore && f >= 1) {
          dummy.position.set(wx + edge.nx * 0.1, fy + 1.5, wz + edge.nz * 0.1);
          dummy.rotation.set(0, edge.yaw, 0);
          dummy.scale.set(1.05, 1.8, 1);
          dummy.updateMatrix();
          winBuckets.stair.push(dummy.matrix.clone());
          continue;
        }

        const hasBalcony = isBalconyFacet && f >= 1 && (c === 0 || cols === 1) && colStyle < 0.82;
        const winOutOffset = hasBalcony ? 0.94 : 0.08;
        const winY = hasBalcony ? fy + 1.7 : fy + 1.55;
        const winW = hasBalcony ? Math.min(2.0, step * 0.74) : 1.45;
        const winH = hasBalcony ? 1.22 : 1.48;

        dummy.position.set(wx + edge.nx * winOutOffset, winY, wz + edge.nz * winOutOffset);
        dummy.rotation.set(0, edge.yaw, 0);
        dummy.scale.set(winW, winH, 1);
        dummy.updateMatrix();

        const r = rand();
        if (r < 0.22) winBuckets.amber.push(dummy.matrix.clone());
        else if (r < 0.36) winBuckets.cyan.push(dummy.matrix.clone());
        else if (r < 0.47) winBuckets.magenta.push(dummy.matrix.clone());
        else if (r < 0.57) winBuckets.violet.push(dummy.matrix.clone());
        else if (r > 0.78) winBuckets.wood.push(dummy.matrix.clone());
        else winBuckets.pvc.push(dummy.matrix.clone());

        if (!isNorthCore) {
          dummy.position.set(wx + edge.nx * 0.05, fy + 0.42, wz + edge.nz * 0.05);
          dummy.rotation.set(0, edge.yaw, 0);
          dummy.scale.set(1.5, 0.72, 0.06);
          dummy.updateMatrix();
          rustTransforms.push(dummy.matrix.clone());
        }

        if (hasBalcony) {
          const bW = Math.min(2.2, step * 0.82);
          dummy.position.set(wx + edge.nx * 0.46, fy + 0.55, wz + edge.nz * 0.46);
          dummy.rotation.set(0, edge.yaw, 0);
          dummy.scale.set(bW, 1.05, 0.88);
          dummy.updateMatrix();
          balconyTransforms.push({
            matrix: dummy.matrix.clone(),
            variant: rand() < 0.45 ? 0 : rand() < 0.78 ? 1 : 2,
          });

          dummy.position.set(wx + edge.nx * 0.46, fy + 1.7, wz + edge.nz * 0.46);
          dummy.rotation.set(0, edge.yaw, 0);
          dummy.scale.set(bW - 0.08, 1.32, 0.82);
          dummy.updateMatrix();
          balconyGlazing.push(dummy.matrix.clone());
        }
      }
    }
  }

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const addWinInst = (list, mat) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(planeGeo, mat, list.length);
    for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, list[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };
  addWinInst(winBuckets.pvc, winPvcMat);
  addWinInst(winBuckets.wood, winWoodMat);
  addWinInst(winBuckets.amber, winLitAmberMat);
  addWinInst(winBuckets.cyan, winLitCyanMat);
  addWinInst(winBuckets.magenta, winLitMagentaMat);
  addWinInst(winBuckets.violet, winLitVioletMat);
  addWinInst(winBuckets.stair, stairAmberMat);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addBoxInst = (list, mat, shadows = false) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(boxGeo, mat, list.length);
    inst.castShadow = shadows;
    inst.receiveShadow = shadows;
    for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, list[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  addBoxInst(rustTransforms, rustMat, false);
  addBoxInst(ochreTransforms, ochreMat, false);
  addBoxInst(balconyTransforms.filter((b) => b.variant === 0).map((b) => b.matrix), rustMat, true);
  addBoxInst(balconyTransforms.filter((b) => b.variant === 1).map((b) => b.matrix), balconyWhiteMat, true);
  addBoxInst(balconyTransforms.filter((b) => b.variant === 2).map((b) => b.matrix), balconyWoodMat, true);
  addBoxInst(
    balconyGlazing,
    new THREE.MeshStandardMaterial({ color: 0xaab2c4, roughness: 0.55 }),
    false
  );

  function update(elapsedTime, tripIntensity = 1.0) {
    const pulse = 0.85 + 0.35 * Math.cos(elapsedTime * 1.35) * tripIntensity;
    winLitMagentaMat.emissiveIntensity = (0.8 + 0.55 * tripIntensity) * pulse;
    winLitCyanMat.emissiveIntensity = 0.85 + 0.45 * tripIntensity;
    winLitVioletMat.emissiveIntensity = 0.75 + 0.5 * tripIntensity;

    const beaconPulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(elapsedTime * 3.1));
    for (const h of beaconHalos) {
      h.material.opacity = beaconPulse;
    }
  }

  return { group, update };
}
