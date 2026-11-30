import * as THREE from 'three';
import {
  extrudePolygon,
  getPolygonEdges,
} from '../geometryUtils.js';
import {
  createSchoolFacadeTexture,
  createKhrushchyovkaTexture,
  createSilicateBrickTexture,
  createWindowTexture,
  createSchoolSignTexture,
  createStairwellWindowTexture,
  createGlowSpriteTexture,
} from '../textures.js';
import { createDetailedPorch } from './porchBuilder.js';
import { isPointInAnyBuilding, isPointNearMainRoad } from '../mapLayout.js';

// Exact inner courtyard edges for 5-story Khrushchyovkas
const KHRUSHCH_PORCH_EDGES = {
  292488208: new Set([1, 2, 3, 4]), // Юрія Вороного 7 (4 під'їзди, внутр. двір)
  1271081410: new Set([1, 4, 5, 6]), // Івана Мазепи 3 (4 під'їзди, внутр. двір)
};

/**
 * Remaining OSM buildings in nocturnal psychedelic style:
 * - Ліцей № 34 (relation 3503418): glowing classroom windows + illuminated "ЛІЦЕЙ № 34" entrance portico
 * - 5-story Khrushchyovkas (Юрія Вороного 7, Івана Мазепи 3): illuminated porches ("під'їзди") + stairwell windows
 * - Kindergarten № 70 & neighborhood houses with cozy glowing windows
 */
export function createOsmBuildings(buildings) {
  const group = new THREE.Group();
  group.name = 'OsmBuildings';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  const schoolTex = createSchoolFacadeTexture(0.14, 0.09);
  const schoolWallMat = new THREE.MeshStandardMaterial({
    map: schoolTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: schoolTex,
    emissiveIntensity: 0.25,
    roughness: 0.88,
  });
  const schoolRoofMat = new THREE.MeshStandardMaterial({ color: 0x323640, roughness: 0.92 });
  const concreteTrimMat = new THREE.MeshStandardMaterial({ color: 0x9aa0b0, roughness: 0.88 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x242832, roughness: 0.55 });
  const brickPorchMat = new THREE.MeshStandardMaterial({
    map: createSilicateBrickTexture(2.2, 1.8),
    roughness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.85 });
  const winPvcMat = new THREE.MeshStandardMaterial({
    map: createWindowTexture({ lit: false, style: 'pvc' }),
    roughness: 0.35,
  });

  const kinderMat = new THREE.MeshStandardMaterial({ color: 0xa69b8f, roughness: 0.88 });
  const khrushchTex = createKhrushchyovkaTexture(0.18, 0.18);
  const khrushchMat = new THREE.MeshStandardMaterial({
    map: khrushchTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: khrushchTex,
    emissiveIntensity: 0.3,
    roughness: 0.88,
  });

  const stairAmberTex = createStairwellWindowTexture('amber');
  const stairAmberMat = new THREE.MeshStandardMaterial({
    map: stairAmberTex,
    emissive: new THREE.Color(0xffca6a),
    emissiveMap: stairAmberTex,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });

  const brickUtilityMat = new THREE.MeshStandardMaterial({ color: 0x633834, roughness: 0.92 });
  const houseWalls = [
    new THREE.MeshStandardMaterial({ color: 0x8e8682, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x7e7a84, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x857c76, roughness: 0.9 }),
  ];
  const houseRoofMat = new THREE.MeshStandardMaterial({ color: 0x452d36, roughness: 0.88 });
  const garageMat = new THREE.MeshStandardMaterial({ color: 0x5c606c, roughness: 0.92 });

  const cozyWinTex = createWindowTexture({ lit: true, style: 'wood', tint: 'amber' });
  const cozyWinMat = new THREE.MeshStandardMaterial({
    map: cozyWinTex,
    emissive: new THREE.Color(0xffb44c),
    emissiveMap: cozyWinTex,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });

  const schoolSignTex = createSchoolSignTexture();
  const schoolSignMat = new THREE.MeshStandardMaterial({
    map: schoolSignTex,
    emissive: new THREE.Color(0xffe082),
    emissiveMap: schoolSignTex,
    emissiveIntensity: 0.75,
    roughness: 0.45,
  });

  const stairList = [];
  const cozyWinList = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const t = b.tags || {};
    const levels = parseInt(t['building:levels'] || '0', 10);

    // 1. Ліцей № 34 (relation 3503418)
    if (b.id === 3503418 || t.building === 'school') {
      const h = (levels || 3) * 3.6;
      const body = new THREE.Mesh(
        extrudePolygon(b.outer, h, { holes: b.holes }),
        schoolWallMat
      );
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const roof = new THREE.Mesh(
        extrudePolygon(b.outer, 0.35, { holes: b.holes, yBottom: h }),
        schoolRoofMat
      );
      group.add(roof);

      // Front entrance portico & glowing "ЛІЦЕЙ № 34" sign facing south/west
      if (b.id === 3503418) {
        const edges = getPolygonEdges(b.outer);
        const frontEdge = edges.find((e) => e.len > 22 && e.nz > 0.4);
        if (frontEdge) {
          const mx = (frontEdge.p0[0] + frontEdge.p1[0]) * 0.5;
          const mz = (frontEdge.p0[1] + frontEdge.p1[1]) * 0.5;
          const portico = new THREE.Group();
          portico.position.set(mx, 0, mz);
          portico.rotation.y = frontEdge.yaw;

          const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 2.8), concreteTrimMat);
          canopy.position.set(0, 3.8, 1.4);
          const steps = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 1.8), concreteTrimMat);
          steps.position.set(0, 0.25, 0.9);
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), schoolSignMat);
          sign.position.set(0, 4.45, 2.75);
          const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowWhite,
              color: 0xffd27a,
              blending: THREE.AdditiveBlending,
              transparent: true,
              opacity: 0.75,
              depthWrite: false,
            })
          );
          halo.position.set(0, 3.4, 2.2);
          halo.scale.set(4.5, 4.5, 1);
          portico.add(canopy, steps, sign, halo);
          group.add(portico);
        }
      }
      continue;
    }

    // 2. Kindergartens (Дитячий садок № 70 & № 57)
    if (t.building === 'kindergarten') {
      const h = (levels || 2) * 3.5;
      const body = new THREE.Mesh(extrudePolygon(b.outer, h), kinderMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      const roof = new THREE.Mesh(extrudePolygon(b.outer, 0.24, { yBottom: h }), houseRoofMat);
      group.add(roof);

      for (const edge of getPolygonEdges(b.outer)) {
        if (edge.len < 8) continue;
        const count = Math.floor((edge.len - 2) / 3.8);
        for (let k = 0; k < count; k++) {
          const frac = (k + 0.5) / count;
          const wx = edge.p0[0] + edge.dx * frac + edge.nx * 0.08;
          const wz = edge.p0[1] + edge.dz * frac + edge.nz * 0.08;
          if ((k + i) % 2 === 0) {
            dummy.position.set(wx, 1.9, wz);
            dummy.rotation.set(0, edge.yaw, 0);
            dummy.scale.set(1.6, 1.4, 1);
            dummy.updateMatrix();
            cozyWinList.push(dummy.matrix.clone());
          }
        }
      }
      continue;
    }

    // 3. 5-story Khrushchyovkas with real illuminated porches ("під'їзди") & stairwell windows
    if (levels >= 4 && levels <= 6) {
      const h = levels * 3.05;
      const body = new THREE.Mesh(extrudePolygon(b.outer, h), khrushchMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      const roof = new THREE.Mesh(extrudePolygon(b.outer, 0.25, { yBottom: h }), schoolRoofMat);
      group.add(roof);

      const edges = getPolygonEdges(b.outer);
      const explicitSet = KHRUSHCH_PORCH_EDGES[b.id];
      let porchNum = 1;
      for (const edge of edges) {
        const useEdge = explicitSet ? explicitSet.has(edge.index) : edge.len >= 15;
        if (!useEdge) continue;
        const count = explicitSet ? 1 : Math.max(1, Math.round(edge.len / 18));
        for (let p = 0; p < count; p++) {
          const frac = (p + 0.5) / count;
          const px = edge.p0[0] + edge.dx * frac;
          const pz = edge.p0[1] + edge.dz * frac;
          const testX = px + edge.nx * 2.6;
          const testZ = pz + edge.nz * 2.6;

          const clearCheck = explicitSet
            ? true
            : !isPointNearMainRoad(testX, testZ, 0.4) && !isPointInAnyBuilding(testX, testZ, 0.3, b.id);

          if (clearCheck) {
            const porch = createDetailedPorch({
              entranceNumber: porchNum++,
              brickMat: brickPorchMat,
              concreteMat: concreteTrimMat,
              darkMetalMat,
              winMat: winPvcMat,
              woodMat,
              glowTexture: glowWhite,
              lampTint: 0xffb34d,
              withBench: true,
            });
            porch.position.set(px, 0, pz);
            porch.rotation.y = edge.yaw;
            group.add(porch);

            for (let f = 1; f < levels; f++) {
              dummy.position.set(px + edge.nx * 0.09, 1.4 + f * 3.0, pz + edge.nz * 0.09);
              dummy.rotation.set(0, edge.yaw, 0);
              dummy.scale.set(1.1, 1.65, 1);
              dummy.updateMatrix();
              stairList.push(dummy.matrix.clone());
            }
          }
        }
      }
      continue;
    }

    // 4. Garages & small red-brick utility sheds
    if (t.building === 'garage' || t.building === 'garages') {
      const body = new THREE.Mesh(extrudePolygon(b.outer, 2.7), garageMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      continue;
    }

    const edges = getPolygonEdges(b.outer);
    const perimeter = edges.reduce((s, e) => s + e.len, 0);
    if (!levels && perimeter < 36 && !t['addr:housenumber']) {
      const body = new THREE.Mesh(extrudePolygon(b.outer, 3.2), brickUtilityMat);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      continue;
    }

    // 5. Private houses & commercial 1-3 story buildings with occasional warm lit windows
    const effLevels = levels > 0 ? levels : t.building === 'commercial' ? 2 : 1;
    const h = effLevels * 3.2 + 0.4;
    const wallMat = houseWalls[i % houseWalls.length];

    const body = new THREE.Mesh(extrudePolygon(b.outer, h), wallMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(extrudePolygon(b.outer, 0.35, { yBottom: h }), houseRoofMat);
    group.add(roof);

    if (edges.length > 0 && i % 2 === 0) {
      const e = edges[0];
      if (e.len > 4.2) {
        const mx = (e.p0[0] + e.p1[0]) * 0.5 + e.nx * 0.08;
        const mz = (e.p0[1] + e.p1[1]) * 0.5 + e.nz * 0.08;
        dummy.position.set(mx, 1.85, mz);
        dummy.rotation.set(0, e.yaw, 0);
        dummy.scale.set(1.25, 1.25, 1);
        dummy.updateMatrix();
        cozyWinList.push(dummy.matrix.clone());
      }
    }
  }

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  if (stairList.length > 0) {
    const inst = new THREE.InstancedMesh(planeGeo, stairAmberMat, stairList.length);
    for (let i = 0; i < stairList.length; i++) inst.setMatrixAt(i, stairList[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  if (cozyWinList.length > 0) {
    const inst = new THREE.InstancedMesh(planeGeo, cozyWinMat, cozyWinList.length);
    for (let i = 0; i < cozyWinList.length; i++) inst.setMatrixAt(i, cozyWinList[i]);
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  return group;
}
