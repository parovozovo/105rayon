import * as THREE from 'three';
import {
  extrudePolygon,
  getPolygonEdges,
  getPolygonCenter,
} from '../geometryUtils.js';
import {
  createPanelTexture,
  createPlinthTexture,
  createAtticFriezeTexture,
  createSilicateBrickTexture,
  createWindowTexture,
  createBalconyCladdingTexture,
  createPolissyaProduktTexture,
  createStairwellWindowTexture,
  createGlowSpriteTexture,
} from '../textures.js';
import { createDetailedPorch } from './porchBuilder.js';
import { isPointInAnyBuilding, isPointNearMainRoad } from '../mapLayout.js';

// Exact OSM edge indices facing inner courtyards for each apartment block
const PORCH_EDGES = {
  205878982: new Set([3, 4, 5, 7, 8]),   // Івана Мазепи 4 (5 під'їздів)
  205879008: new Set([2, 3, 4, 5, 8]),   // Івана Мазепи 2 (5 під'їздів)
  337257275: new Set([5, 6, 8, 9, 10]),  // Івана Мазепи 3-А (5 під'їздів)
  292488229: new Set([0, 1, 3, 4]),      // Юрія Вороного 5 (4 під'їзди)
  337257274: new Set([0, 3, 19, 21]),    // Івана Мазепи 5/1 (4 під'їзди)
};

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Exact-footprint 9-story Soviet panel apartment buildings in nocturnal psychedelic mode:
 * - Real illuminated entrances ("під'їзди") on EVERY 9-story building (checked clear of main roads/buildings)
 * - Staggered glowing stairwell window columns directly above every entrance
 * - 5-color psychedelic window palette (dark glass, amber, electric cyan, neon magenta, acid violet)
 * - Rooftop glowing beacons + animated breathing neon emission
 */
export function createPolygonPanelkas(buildings) {
  const rand = createRng(9044);
  const group = new THREE.Group();
  group.name = 'PolygonPanelkas';

  const plinthH = 1.4;
  const floors = 9;
  const floorH = 2.8;
  const bodyH = floors * floorH;
  const atticH = 1.6;
  const totalH = plinthH + bodyH + atticH;

  const glowWhite = createGlowSpriteTexture('#ffffff');

  // Materials (nocturnal slightly cool-tinted concrete)
  const plinthMat = new THREE.MeshStandardMaterial({
    map: createPlinthTexture(0.28, 0.7),
    roughness: 0.9,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    map: createPanelTexture(0.32, 0.36),
    color: 0xbac0cf,
    roughness: 0.88,
  });
  const panelBrickMat = new THREE.MeshStandardMaterial({
    map: createPanelTexture(0.32, 0.36),
    color: 0xc8c5d0,
    roughness: 0.88,
  });
  const atticMat = new THREE.MeshStandardMaterial({
    map: createAtticFriezeTexture(0.32, 0.62),
    color: 0xaab0bf,
    roughness: 0.9,
  });
  const roofCapMat = new THREE.MeshStandardMaterial({ color: 0x262934, roughness: 0.95 });
  const concreteTrimMat = new THREE.MeshStandardMaterial({ color: 0x9aa0b0, roughness: 0.88 });
  const brickPorchMat = new THREE.MeshStandardMaterial({
    map: createSilicateBrickTexture(2.2, 1.8),
    roughness: 0.88,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x232732,
    roughness: 0.55,
    metalness: 0.4,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.85 });
  const whitePlasterMat = new THREE.MeshStandardMaterial({ color: 0xd0d4dc, roughness: 0.88 });
  const acWhiteMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd8, roughness: 0.65 });

  // Window materials (always night-lit + dark reflective night glass)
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

  const winLitAmberMat = makeLitWinMat('amber', 0xffb84d, 1.05);
  const winLitCyanMat = makeLitWinMat('cyan', 0x3ef2ff, 1.15);
  const winLitMagentaMat = makeLitWinMat('magenta', 0xff46d4, 1.2);
  const winLitVioletMat = makeLitWinMat('violet', 0xa266ff, 1.1);

  const stairCyanTex = createStairwellWindowTexture('cyan');
  const stairCyanMat = new THREE.MeshStandardMaterial({
    map: stairCyanTex,
    emissive: new THREE.Color(0x63f5ff),
    emissiveMap: stairCyanTex,
    emissiveIntensity: 0.95,
    roughness: 0.4,
  });

  const balconyCladMats = [
    new THREE.MeshStandardMaterial({ map: createBalconyCladdingTexture('concrete'), roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ map: createBalconyCladdingTexture('pvc'), roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ map: createBalconyCladdingTexture('wood'), roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ map: createBalconyCladdingTexture('metal'), roughness: 0.75 }),
  ];

  // Shared InstancedMesh collectors
  const winBuckets = {
    pvc: [],
    wood: [],
    amber: [],
    cyan: [],
    magenta: [],
    violet: [],
    stair: [],
  };
  const balconyBoxes = [[], [], [], []];
  const balconyGlazing = [];
  const acTransforms = [];
  const dummy = new THREE.Object3D();

  const pushWindow = (x, y, z, yaw, w, h, preferWood = false) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    const r = rand();
    if (r < 0.22) winBuckets.amber.push(dummy.matrix.clone());
    else if (r < 0.35) winBuckets.cyan.push(dummy.matrix.clone());
    else if (r < 0.45) winBuckets.magenta.push(dummy.matrix.clone());
    else if (r < 0.54) winBuckets.violet.push(dummy.matrix.clone());
    else if (preferWood || r > 0.8) winBuckets.wood.push(dummy.matrix.clone());
    else winBuckets.pvc.push(dummy.matrix.clone());
  };

  const pushBalcony = (x, y, z, yaw, nx, nz, w, d, variantIdx, glazed) => {
    dummy.position.set(x, y + 0.52, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, 1.04, d);
    dummy.updateMatrix();
    balconyBoxes[variantIdx].push(dummy.matrix.clone());

    if (glazed) {
      dummy.position.set(x, y + 1.72, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(w - 0.08, 1.38, d - 0.06);
      dummy.updateMatrix();
      balconyGlazing.push(dummy.matrix.clone());
    }

    if (rand() < 0.14) {
      dummy.position.set(x + nx * (d * 0.5 + 0.14), y + 0.42, z + nz * (d * 0.5 + 0.14));
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(0.68, 0.48, 0.26);
      dummy.updateMatrix();
      acTransforms.push(dummy.matrix.clone());
    }
  };

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b4b });
  const beaconHalos = [];

  for (const b of buildings) {
    const outer = b.outer;
    const isVoronoho5 = b.id === 292488229;
    const isMazepy4 = b.id === 205878982;

    // 1. Extruded Plinth, 9-Floor Body, Attic Frieze, and Roof Cap
    const plinthMesh = new THREE.Mesh(extrudePolygon(outer, plinthH), plinthMat);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    group.add(plinthMesh);

    const wallMat = isVoronoho5 ? panelBrickMat : panelMat;
    const bodyMesh = new THREE.Mesh(extrudePolygon(outer, bodyH, { yBottom: plinthH }), wallMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const atticMesh = new THREE.Mesh(
      extrudePolygon(outer, atticH, { yBottom: plinthH + bodyH }),
      atticMat
    );
    atticMesh.castShadow = true;
    atticMesh.receiveShadow = true;
    group.add(atticMesh);

    const roofMesh = new THREE.Mesh(extrudePolygon(outer, 0.14, { yBottom: totalH }), roofCapMat);
    group.add(roofMesh);

    // Rooftop elevator penthouse + red warning beacon inside centroid
    const [cx, cz] = getPolygonCenter(outer);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.0, 3.4), concreteTrimMat);
    shaft.position.set(cx, totalH + 1.0, cz);
    shaft.castShadow = true;
    group.add(shaft);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.6, 6), darkMetalMat);
    mast.position.set(cx, totalH + 3.2, cz);
    const bLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
    bLight.position.set(cx, totalH + 4.5, cz);
    const bHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0xff2b4b,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    bHalo.position.set(cx, totalH + 4.5, cz);
    bHalo.scale.set(4.5, 4.5, 1);
    beaconHalos.push(bHalo);
    group.add(mast, bLight, bHalo);

    // 2. Determine edges & place illuminated porches ("під'їзди") on EVERY 9-story building
    const edges = getPolygonEdges(outer);
    const maxEdgeLen = Math.max(...edges.map((e) => e.len));
    let entranceCounter = 1;

    for (const edge of edges) {
      if (edge.len < 6.5) continue;

      const margin = 1.3;
      const usableLen = edge.len - margin * 2;
      if (usableLen < 2.5) continue;

      const midX = (edge.p0[0] + edge.p1[0]) * 0.5;
      const midZ = (edge.p0[1] + edge.p1[1]) * 0.5;

      // Detailed "Полісся-Продукт" supermarket annex on Юрія Вороного 5 (edges 7 & 8)
      const isPolissyaEdge = isVoronoho5 && (edge.index === 7 || edge.index === 8);
      if (isPolissyaEdge) {
        const annexDepth = 3.5;
        const annexW = edge.len * 0.94;
        const shopBox = new THREE.Mesh(
          new THREE.BoxGeometry(annexW, 3.7, annexDepth),
          new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.78 })
        );
        shopBox.position.set(midX + edge.nx * (annexDepth * 0.5), 1.85, midZ + edge.nz * (annexDepth * 0.5));
        shopBox.rotation.y = edge.yaw;
        shopBox.castShadow = true;
        group.add(shopBox);

        // Bright green awning overhang
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(annexW + 0.4, 0.24, 1.3),
          new THREE.MeshStandardMaterial({
            color: 0x0f8a3c,
            emissive: 0x0a5a26,
            emissiveIntensity: 0.45,
            roughness: 0.5,
          })
        );
        awning.position.set(
          midX + edge.nx * (annexDepth + 0.55),
          3.55,
          midZ + edge.nz * (annexDepth + 0.55)
        );
        awning.rotation.y = edge.yaw;
        group.add(awning);

        const polissyaTex = createPolissyaProduktTexture();
        const stripSign = new THREE.Mesh(
          new THREE.PlaneGeometry(annexW * 0.96, 3.35),
          new THREE.MeshStandardMaterial({
            map: polissyaTex,
            emissive: new THREE.Color(0xffffff),
            emissiveMap: polissyaTex,
            emissiveIntensity: 0.92,
            roughness: 0.45,
          })
        );
        stripSign.position.set(
          midX + edge.nx * (annexDepth + 0.04),
          1.72,
          midZ + edge.nz * (annexDepth + 0.04)
        );
        stripSign.rotation.y = edge.yaw;
        group.add(stripSign);

        // Entrance steps & bright warm/green glow sprite on main west facade (e8)
        if (edge.index === 8) {
          const steps = new THREE.Mesh(
            new THREE.BoxGeometry(5.6, 0.28, 1.4),
            concreteTrimMat
          );
          steps.position.set(
            midX + edge.nx * (annexDepth + 0.7),
            0.14,
            midZ + edge.nz * (annexDepth + 0.7)
          );
          steps.rotation.y = edge.yaw;
          group.add(steps);

          const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowWhite,
              color: 0x62ff9e,
              blending: THREE.AdditiveBlending,
              transparent: true,
              opacity: 0.65,
              depthWrite: false,
            })
          );
          halo.position.set(
            midX + edge.nx * (annexDepth + 1.2),
            3.1,
            midZ + edge.nz * (annexDepth + 1.2)
          );
          halo.scale.set(9.0, 9.0, 1);
          group.add(halo);
        }
      }

      // White 1-story annex on brick piers on Mazepy 4 north gable end facing Tykhyi Ln
      if (isMazepy4 && edge.len > 9 && edge.len < 14 && midZ < -45) {
        const annex = createTykhyiAnnex(brickPorchMat, whitePlasterMat, darkMetalMat, acWhiteMat);
        annex.position.set(midX, 0, midZ);
        annex.rotation.y = edge.yaw;
        group.add(annex);

        const flagGroup = new THREE.Group();
        flagGroup.position.set(
          edge.p0[0] + edge.dx * 0.25 + edge.nx * 1.02,
          plinthH + 4 * floorH + 0.55,
          edge.p0[1] + edge.dz * 0.25 + edge.nz * 1.02
        );
        flagGroup.rotation.y = edge.yaw;
        const blue = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.34),
          new THREE.MeshStandardMaterial({ color: 0x005bbb, side: THREE.DoubleSide })
        );
        blue.position.y = 0.17;
        const yellow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.34),
          new THREE.MeshStandardMaterial({ color: 0xffd500, side: THREE.DoubleSide })
        );
        yellow.position.y = -0.17;
        flagGroup.add(blue, yellow);
        group.add(flagGroup);
      }

      // Select exact inner courtyard edges for real entrances ("під'їзди")
      const porchDistsAlongEdge = [];
      const explicitSet = PORCH_EDGES[b.id];
      const isCandidatePorchEdge = explicitSet
        ? explicitSet.has(edge.index)
        : !isPolissyaEdge && edge.len >= 15.5 && !(maxEdgeLen > 55 && edge.len > 55);

      if (isCandidatePorchEdge) {
        const porchCount = explicitSet ? 1 : Math.max(1, Math.round(edge.len / 20));
        for (let p = 0; p < porchCount; p++) {
          const distAlong = ((p + 0.5) / porchCount) * edge.len;
          const t = distAlong / edge.len;
          const px = edge.p0[0] + edge.dx * t;
          const pz = edge.p0[1] + edge.dz * t;
          const testX = px + edge.nx * 2.6;
          const testZ = pz + edge.nz * 2.6;

          const clearCheck = explicitSet
            ? true
            : !isPointNearMainRoad(testX, testZ, 0.5) && !isPointInAnyBuilding(testX, testZ, 0.3, b.id);

          if (clearCheck) {
            porchDistsAlongEdge.push(distAlong);
            const lampTint = entranceCounter % 2 === 0 ? 0x56f2ff : 0xffb34d;
            const porch = createDetailedPorch({
              entranceNumber: entranceCounter++,
              brickMat: brickPorchMat,
              concreteMat: concreteTrimMat,
              darkMetalMat,
              winMat: winPvcMat,
              woodMat,
              glowTexture: glowWhite,
              lampTint,
              withBench: true,
            });
            porch.position.set(px, 0, pz);
            porch.rotation.y = edge.yaw;
            group.add(porch);

            // Staggered glowing stairwell windows directly above the porch!
            for (let f = 1; f < floors; f++) {
              const sy = plinthH + f * floorH + 0.3;
              dummy.position.set(px + edge.nx * 0.09, sy, pz + edge.nz * 0.09);
              dummy.rotation.set(0, edge.yaw, 0);
              dummy.scale.set(1.15, 1.75, 1);
              dummy.updateMatrix();
              winBuckets.stair.push(dummy.matrix.clone());
            }
          }
        }
      }

      // Place apartment windows & balconies along this edge (avoiding porch/stairwell columns)
      const bayCount = Math.max(1, Math.floor(usableLen / 3.35));
      const bayStep = usableLen / bayCount;
      const isLongFacade = edge.len > 16;

      for (let idx = 0; idx < bayCount; idx++) {
        const distAlong = margin + (idx + 0.5) * bayStep;
        if (porchDistsAlongEdge.some((pd) => Math.abs(distAlong - pd) < 2.55)) {
          continue;
        }

        const t = distAlong / edge.len;
        const bx = edge.p0[0] + edge.dx * t;
        const bz = edge.p0[1] + edge.dz * t;

        const isBalconyBay = isLongFacade ? idx % 4 === 0 || idx % 4 === 3 : idx === 0;
        const colVariant = Math.floor(rand() * 4);

        for (let f = 0; f < floors; f++) {
          const fy = plinthH + f * floorH;
          if (f === 0 && (isPolissyaEdge || porchDistsAlongEdge.length > 0)) continue;

          if (isBalconyBay && f >= 1) {
            const variant = rand() < 0.65 ? colVariant : Math.floor(rand() * 4);
            const glazed = rand() < 0.84;
            const bW = Math.min(2.85, bayStep * 0.84);
            const bD = 0.96;
            pushBalcony(
              bx + edge.nx * (bD * 0.5),
              fy,
              bz + edge.nz * (bD * 0.5),
              edge.yaw,
              edge.nx,
              edge.nz,
              bW,
              bD,
              variant,
              glazed
            );
            if (glazed) {
              pushWindow(
                bx + edge.nx * (bD + 0.04),
                fy + 1.72,
                bz + edge.nz * (bD + 0.04),
                edge.yaw,
                bW * 0.88,
                1.24,
                variant === 2
              );
            } else {
              pushWindow(
                bx + edge.nx * 0.08,
                fy + 1.55,
                bz + edge.nz * 0.08,
                edge.yaw,
                1.5,
                1.48,
                variant === 2
              );
            }
          } else {
            pushWindow(
              bx + edge.nx * 0.08,
              fy + 1.52,
              bz + edge.nz * 0.08,
              edge.yaw,
              1.5,
              1.48,
              false
            );
          }
        }
      }
    }
  }

  // Finalize InstancedMeshes
  const winGeo = new THREE.PlaneGeometry(1, 1);
  const addWinInst = (list, mat) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(winGeo, mat, list.length);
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
  addWinInst(winBuckets.stair, stairCyanMat);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let v = 0; v < balconyBoxes.length; v++) {
    const list = balconyBoxes[v];
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(boxGeo, balconyCladMats[v], list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, list[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  if (balconyGlazing.length) {
    const glazeMat = new THREE.MeshStandardMaterial({ color: 0xaab2c4, roughness: 0.55 });
    const inst = new THREE.InstancedMesh(boxGeo, glazeMat, balconyGlazing.length);
    for (let i = 0; i < balconyGlazing.length; i++) inst.setMatrixAt(i, balconyGlazing[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  if (acTransforms.length) {
    const inst = new THREE.InstancedMesh(boxGeo, acWhiteMat, acTransforms.length);
    for (let i = 0; i < acTransforms.length; i++) inst.setMatrixAt(i, acTransforms[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  function update(elapsedTime, tripIntensity = 1.0) {
    const pulse = 0.85 + 0.35 * Math.sin(elapsedTime * 1.4) * tripIntensity;
    winLitMagentaMat.emissiveIntensity = (0.75 + 0.55 * tripIntensity) * pulse;
    winLitCyanMat.emissiveIntensity = 0.8 + 0.45 * tripIntensity;
    winLitVioletMat.emissiveIntensity = (0.7 + 0.5 * tripIntensity) * (1.1 - 0.15 * Math.sin(elapsedTime * 1.1));

    const beaconPulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsedTime * 2.8));
    for (const h of beaconHalos) {
      h.material.opacity = beaconPulse;
    }
  }

  return { group, update };
}

function createTykhyiAnnex(brickMat, whiteMat, darkMetalMat, acMat) {
  const annex = new THREE.Group();
  const w = 7.6;
  const d = 3.8;
  const h = 2.95;

  for (const px of [-3.2, -1.0, 1.0, 3.2]) {
    for (const pz of [0.5, 3.3]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), brickMat);
      pier.position.set(px, 0.275, pz);
      annex.add(pier);
    }
  }

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whiteMat);
  body.position.set(0, 0.55 + h * 0.5, d * 0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  annex.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, d + 0.45), darkMetalMat);
  roof.position.set(0, 0.55 + h + 0.1, d * 0.5 + 0.1);
  roof.rotation.x = 0.07;
  annex.add(roof);

  const annexWinTex = createWindowTexture({ lit: true, style: 'wood', tint: 'amber' });
  const annexWinMat = new THREE.MeshStandardMaterial({
    map: annexWinTex,
    emissive: new THREE.Color(0xffb554),
    emissiveMap: annexWinTex,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  for (const wx of [-2.2, 0.0, 2.2]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.28), annexWinMat);
    win.position.set(wx, 2.1, d + 0.03);
    annex.add(win);
  }

  for (const acX of [-1.0, 3.1]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.26), acMat);
    ac.position.set(acX, 2.65, d + 0.14);
    annex.add(ac);
  }

  return annex;
}
