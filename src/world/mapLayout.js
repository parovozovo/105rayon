import * as THREE from 'three';
import osmData from '../data/osmDistrict.json';
import {
  createAsphaltTexture,
  createGrassTexture,
  createChevronSignTexture,
  createGlowSpriteTexture,
} from './textures.js';
import {
  extrudePolygon,
  pointInPolygon,
  distToPolygonEdge,
  distToSegmentSq,
  getPolygonCenter,
  getPolygonBounds,
} from './geometryUtils.js';

export const DISTRICT_COORDS = {
  spawn: new THREE.Vector3(0, 1.68, 0),
  spawnLookAt: new THREE.Vector3(-24, 14, 6),
};

const ROAD_STYLE = {
  primary: { width: 9.2, baseY: 0.056, kind: 'main', curbs: true },
  secondary: { width: 8.6, baseY: 0.054, kind: 'main', curbs: true },
  tertiary: { width: 7.4, baseY: 0.046, kind: 'main', curbs: true },
  residential: { width: 7.2, baseY: 0.044, kind: 'main', curbs: true },
  living_street: { width: 5.2, baseY: 0.036, kind: 'lane', curbs: true },
  unclassified: { width: 6.4, baseY: 0.042, kind: 'lane', curbs: true },
  service: { width: 4.4, baseY: 0.033, kind: 'lane', curbs: false },
  footway: { width: 2.0, baseY: 0.064, kind: 'walk', curbs: false },
  path: { width: 1.5, baseY: 0.062, kind: 'walk', curbs: false },
  cycleway: { width: 2.0, baseY: 0.063, kind: 'walk', curbs: false },
};

function getRoadStyle(highway) {
  return ROAD_STYLE[highway] || { width: 4.5, baseY: 0.032, kind: 'lane', curbs: false };
}

const buildingBounds = osmData.buildings.map((b) => ({
  id: b.id,
  outer: b.outer,
  bounds: getPolygonBounds(b.outer),
}));

export function isPointInAnyBuilding(x, z, margin = 2.0, excludeId = null) {
  for (const { id, outer, bounds } of buildingBounds) {
    if (excludeId !== null && id === excludeId) continue;
    if (
      x < bounds.minX - margin ||
      x > bounds.maxX + margin ||
      z < bounds.minZ - margin ||
      z > bounds.maxZ + margin
    ) {
      continue;
    }
    if (pointInPolygon(x, z, outer)) return true;
    if (margin > 0 && distToPolygonEdge(x, z, outer) < margin) return true;
  }
  return false;
}

export function isPointNearAnyRoad(x, z, margin = 1.6) {
  for (const r of osmData.roads) {
    const style = getRoadStyle(r.highway);
    const limit = style.width * 0.5 + margin;
    const limitSq = limit * limit;
    const pts = r.points;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < limitSq) {
        return true;
      }
    }
  }
  return false;
}

export function isPointNearMainRoad(x, z, margin = 1.2) {
  for (const r of osmData.roads) {
    const style = getRoadStyle(r.highway);
    if (style.kind !== 'main') continue;
    const limit = style.width * 0.5 + margin;
    const limitSq = limit * limit;
    const pts = r.points;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < limitSq) {
        return true;
      }
    }
  }
  return false;
}

function buildRoadRibbonGeometry(points, width, y) {
  const positions = [];
  const uvs = [];
  const indices = [];
  let vertOffset = 0;
  let accumLen = 0;
  const halfW = width * 0.5;

  for (let i = 0; i < points.length - 1; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    const nx = (-dz / len) * halfW;
    const nz = (dx / len) * halfW;
    const u0 = accumLen / width;
    const u1 = (accumLen + len) / width;
    accumLen += len;

    positions.push(
      x1 - nx, y, z1 - nz,
      x1 + nx, y, z1 + nz,
      x2 + nx, y, z2 + nz,
      x2 - nx, y, z2 - nz
    );
    uvs.push(u0, 0, u0, 1, u1, 1, u1, 0);
    indices.push(
      vertOffset, vertOffset + 1, vertOffset + 2,
      vertOffset, vertOffset + 2, vertOffset + 3
    );
    vertOffset += 4;
  }

  const capSegs = 12;
  for (let i = 0; i < points.length; i++) {
    const [cx, cz] = points[i];
    const centerIdx = vertOffset;
    positions.push(cx, y, cz);
    uvs.push(0.5, 0.5);
    vertOffset++;

    for (let s = 0; s <= capSegs; s++) {
      const a = (s / capSegs) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * halfW, y, cz + Math.sin(a) * halfW);
      uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
      vertOffset++;
    }
    for (let s = 0; s < capSegs; s++) {
      indices.push(centerIdx, centerIdx + 2 + s, centerIdx + 1 + s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCrosswalkStripes(x, z, yaw, width = 8.4) {
  const g = new THREE.Group();
  g.position.set(x, 0.068, z);
  g.rotation.y = yaw;
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd4def2,
    emissive: 0x385080,
    emissiveIntensity: 0.25,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const count = Math.floor(width / 1.05);
  const startX = -((count - 1) * 1.05) * 0.5;
  for (let i = 0; i < count; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 2.5), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.x = startX + i * 1.05;
    g.add(stripe);
  }
  return g;
}

export function createDistrictBase() {
  const group = new THREE.Group();
  group.name = 'DistrictBase';

  // 1. Nocturnal grass ground plane (900m x 900m)
  const grassTex = createGrassTexture(110, 110);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Wet midnight-indigo asphalt & sidewalk materials
  const mainRoadMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(1, 1),
    roughness: 0.42,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const laneRoadMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(1, 1),
    color: 0xb2b8cc,
    roughness: 0.52,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const walkMat = new THREE.MeshStandardMaterial({
    color: 0x3b4054,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x6c7288,
    roughness: 0.8,
  });

  const curbTransforms = [];
  const dummy = new THREE.Object3D();

  osmData.roads.forEach((road, idx) => {
    const style = getRoadStyle(road.highway);
    const y = style.baseY + (idx % 23) * 0.0005;
    const mat =
      style.kind === 'main' ? mainRoadMat : style.kind === 'walk' ? walkMat : laneRoadMat;

    const geo = buildRoadRibbonGeometry(road.points, style.width, y);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (style.curbs) {
      const pts = road.points;
      const offset = style.width * 0.5 + 0.07;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 1.2) continue;

        const angle = Math.atan2(dx, dz);
        const nx = (dz / len) * offset;
        const nz = (-dx / len) * offset;
        const chunks = Math.max(1, Math.ceil(len / 2.2));
        const chunkLen = len / chunks;

        for (let c = 0; c < chunks; c++) {
          const t = (c + 0.5) / chunks;
          const mx = x1 + dx * t;
          const mz = z1 + dz * t;

          for (const side of [-1, 1]) {
            const cx = mx + side * nx;
            const cz = mz + side * nz;
            if (isInsideOtherRoad(cx, cz, road.id)) continue;
            dummy.position.set(cx, 0.075, cz);
            dummy.rotation.set(0, angle, 0);
            dummy.scale.set(0.14, 0.13, chunkLen + 0.22);
            dummy.updateMatrix();
            curbTransforms.push(dummy.matrix.clone());
          }
        }
      }
    }
  });

  if (curbTransforms.length > 0) {
    const curbGeo = new THREE.BoxGeometry(1, 1, 1);
    const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbTransforms.length);
    curbInst.receiveShadow = true;
    for (let i = 0; i < curbTransforms.length; i++) {
      curbInst.setMatrixAt(i, curbTransforms[i]);
    }
    curbInst.instanceMatrix.needsUpdate = true;
    group.add(curbInst);
  }

  // 2. Render OSM Areas (parking, stadium pitch, playgrounds)
  const parkingMat = new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.65 });
  const playgroundMat = new THREE.MeshStandardMaterial({ color: 0x3b3348, roughness: 0.9 });
  const pitchMat = new THREE.MeshStandardMaterial({ color: 0x1e5c42, roughness: 0.9 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x5c2d42, roughness: 0.9 });

  const glowWhite = createGlowSpriteTexture('#ffffff');

  for (const area of osmData.areas) {
    if (area.kind === 'parking') {
      const geo = extrudePolygon(area.outer, 0.028, { yBottom: 0.002 });
      const mesh = new THREE.Mesh(geo, parkingMat);
      mesh.receiveShadow = true;
      group.add(mesh);
    } else if (area.kind === 'playground') {
      const geo = extrudePolygon(area.outer, 0.025, { yBottom: 0.002 });
      const mesh = new THREE.Mesh(geo, playgroundMat);
      mesh.receiveShadow = true;
      group.add(mesh);
    } else if (area.kind === 'pitch' || area.kind === 'track') {
      const geo = extrudePolygon(area.outer, 0.032, { yBottom: 0.004 });
      const mesh = new THREE.Mesh(geo, area.kind === 'track' ? trackMat : pitchMat);
      mesh.receiveShadow = true;
      group.add(mesh);

      // Lyceum No. 34 Stadium (way 260938175): glowing goals & 4 stadium floodlight poles
      if (area.id === 260938175) {
        const [cx, cz] = getPolygonCenter(area.outer);
        const p0 = area.outer[0];
        const p1 = area.outer[1];
        const yaw = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        const goalMat = new THREE.MeshStandardMaterial({
          color: 0xe2f7ff,
          emissive: 0x28a4c8,
          emissiveIntensity: 0.35,
          roughness: 0.45,
        });
        const stadiumExtras = new THREE.Group();
        stadiumExtras.position.set(cx, 0.036, cz);
        stadiumExtras.rotation.y = -yaw;

        for (const side of [-1, 1]) {
          const goal = new THREE.Group();
          goal.position.set(side * 24, 0, 0);
          const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8);
          const g1 = new THREE.Mesh(postGeo, goalMat);
          g1.position.set(0, 1.1, -2.5);
          const g2 = new THREE.Mesh(postGeo, goalMat);
          g2.position.set(0, 1.1, 2.5);
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.1, 8), goalMat);
          bar.rotation.x = Math.PI / 2;
          bar.position.set(0, 2.2, 0);
          goal.add(g1, g2, bar);
          stadiumExtras.add(goal);
        }

        // 4 Stadium Floodlights
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x4f5666, roughness: 0.7 });
        for (const [fx, fz] of [[-26, -18], [26, -18], [-26, 18], [26, 18]]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 11.5, 7), poleMat);
          pole.position.set(fx, 5.75, fz);
          stadiumExtras.add(pole);

          const lampHead = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.45, 0.3),
            new THREE.MeshBasicMaterial({ color: 0xc2f6ff })
          );
          lampHead.position.set(fx, 11.5, fz);
          stadiumExtras.add(lampHead);

          const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowWhite,
              color: 0x86f5ff,
              blending: THREE.AdditiveBlending,
              transparent: true,
              opacity: 0.8,
              depthWrite: false,
            })
          );
          halo.position.set(fx, 11.5, fz);
          halo.scale.set(14, 14, 1);
          stadiumExtras.add(halo);
        }

        group.add(stadiumExtras);
      }
    }
  }

  // 3. Pedestrian Plaza Apron under SE Kiosks
  const kioskPlaza = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.04, 21),
    new THREE.MeshStandardMaterial({ color: 0x393f52, roughness: 0.72 })
  );
  kioskPlaza.position.set(24, 0.015, 27.5);
  kioskPlaza.rotation.y = -0.45;
  kioskPlaza.receiveShadow = true;
  group.add(kioskPlaza);

  // 4. White Zebra Crosswalks at Main Intersection Arms
  group.add(createCrosswalkStripes(-4.2, -9.5, -0.46, 8.2)); // North arm
  group.add(createCrosswalkStripes(-2.5, 10.5, 0.44, 8.2));  // South arm
  group.add(createCrosswalkStripes(9.5, 5.1, 1.12, 7.0));    // East arm (Ivana Mazepy)

  // 5. NE Corner Red-and-White Chevron Sign
  const chevronGroup = new THREE.Group();
  chevronGroup.position.set(8.8, 0, -9.2);
  chevronGroup.rotation.y = -0.82;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5c6270, roughness: 0.7 });
  for (const px of [-0.75, 0.75]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), postMat);
    p.position.set(px, 0.675, 0);
    chevronGroup.add(p);
  }
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.72, 0.04),
    new THREE.MeshStandardMaterial({
      map: createChevronSignTexture(),
      emissive: 0x381212,
      emissiveIntensity: 0.35,
      roughness: 0.5,
    })
  );
  signBoard.position.set(0, 1.05, 0);
  chevronGroup.add(signBoard);
  group.add(chevronGroup);

  // 6. Glowing Cycling Traffic Light ("Світлофор") at the Intersection
  const trafficGroup = new THREE.Group();
  trafficGroup.position.set(5.6, 0, -4.6);
  trafficGroup.rotation.y = -0.6;

  const tfPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 8), postMat);
  tfPole.position.y = 2.2;
  const tfBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.96, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.6 })
  );
  tfBox.position.y = 3.8;
  trafficGroup.add(tfPole, tfBox);

  const redLensMat = new THREE.MeshBasicMaterial({ color: 0xff2c38 });
  const yellowLensMat = new THREE.MeshBasicMaterial({ color: 0x3d2e08 });
  const greenLensMat = new THREE.MeshBasicMaterial({ color: 0x0a3820 });

  const redLens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), redLensMat);
  redLens.position.set(0, 4.1, 0.145);
  const yellowLens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), yellowLensMat);
  yellowLens.position.set(0, 3.8, 0.145);
  const greenLens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), greenLensMat);
  greenLens.position.set(0, 3.5, 0.145);
  trafficGroup.add(redLens, yellowLens, greenLens);

  const tfHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowWhite,
      color: 0xff2c38,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  tfHalo.position.set(0, 4.1, 0.25);
  tfHalo.scale.set(2.4, 2.4, 1);
  trafficGroup.add(tfHalo);
  group.add(trafficGroup);

  function update(elapsedTime) {
    // 10-second traffic light cycle
    const phase = elapsedTime % 10;
    if (phase < 4.5) {
      redLensMat.color.setHex(0xff2c38);
      yellowLensMat.color.setHex(0x3a2c0a);
      greenLensMat.color.setHex(0x0b361e);
      tfHalo.position.y = 4.1;
      tfHalo.material.color.setHex(0xff2c38);
    } else if (phase < 5.5) {
      redLensMat.color.setHex(0x3a1014);
      yellowLensMat.color.setHex(0xffc928);
      greenLensMat.color.setHex(0x0b361e);
      tfHalo.position.y = 3.8;
      tfHalo.material.color.setHex(0xffc928);
    } else if (phase < 9.0) {
      redLensMat.color.setHex(0x3a1014);
      yellowLensMat.color.setHex(0x3a2c0a);
      greenLensMat.color.setHex(0x28ff78);
      tfHalo.position.y = 3.5;
      tfHalo.material.color.setHex(0x28ff78);
    } else {
      redLensMat.color.setHex(0x3a1014);
      yellowLensMat.color.setHex(0xffc928);
      greenLensMat.color.setHex(0x0b361e);
      tfHalo.position.y = 3.8;
      tfHalo.material.color.setHex(0xffc928);
    }
  }

  return { group, update };
}

function isInsideOtherRoad(x, z, selfRoadId) {
  for (const r of osmData.roads) {
    if (r.id === selfRoadId) continue;
    const style = getRoadStyle(r.highway);
    if (style.kind === 'walk') continue;
    const thresh = style.width * 0.5 + 0.55;
    const threshSq = thresh * thresh;
    const pts = r.points;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegmentSq(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < threshSq) {
        return true;
      }
    }
  }
  return false;
}
