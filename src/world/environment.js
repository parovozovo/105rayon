import * as THREE from 'three';
import osmData from '../data/osmDistrict.json';
import { isPointInAnyBuilding, isPointNearAnyRoad } from './mapLayout.js';
import { createGlowSpriteTexture } from './textures.js';
import { getPolygonCenter } from './geometryUtils.js';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildPlaygroundSet(x, z, yaw = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.03, z);
  g.rotation.y = yaw;

  const metalBlue = new THREE.MeshStandardMaterial({ color: 0x2675d8, roughness: 0.55 });
  const metalRed = new THREE.MeshStandardMaterial({ color: 0xd9364e, roughness: 0.55 });
  const metalYellow = new THREE.MeshStandardMaterial({ color: 0xe6b62e, roughness: 0.55 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x735238, roughness: 0.85 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0x6b5d4d, roughness: 0.96 });

  // 1. Swing A-Frame
  const swing = new THREE.Group();
  swing.position.set(-2.6, 0, -1.2);
  const legGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.7, 6);
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(legGeo, metalBlue);
      leg.position.set(sx, 1.3, sz);
      leg.rotation.x = sz > 0 ? 0.24 : -0.24;
      swing.add(leg);
    }
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 8), metalRed);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.y = 2.55;
  swing.add(topBar);
  for (const sx of [-0.55, 0.55]) {
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.85, 0.03), metalYellow);
    chain.position.set(sx, 1.55, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.28), metalRed);
    seat.position.set(sx, 0.6, 0);
    swing.add(chain, seat);
  }
  g.add(swing);

  // 2. Slide
  const slide = new THREE.Group();
  slide.position.set(2.4, 0, -0.8);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.1), woodMat);
  plat.position.set(0, 1.45, -0.9);
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-1.38, -0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6), metalYellow);
      post.position.set(lx, 0.75, lz);
      slide.add(post);
    }
  }
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 2.5), metalRed);
  chute.position.set(0, 0.78, 0.55);
  chute.rotation.x = 0.54;
  slide.add(plat, chute);
  g.add(slide);

  // 3. Wooden Sandbox
  const box = new THREE.Group();
  box.position.set(0, 0, 2.2);
  const sand = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 2.4), sandMat);
  sand.position.y = 0.07;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 2.7), woodMat);
  rim.position.y = 0.12;
  box.add(rim, sand);
  g.add(box);

  return g;
}

/**
 * Rich nocturnal psychedelic courtyard environment:
 * - Multi-lobe organic deciduous trees, tall poplars ("тополі"), and tiered spruces ("ялинки")
 * - ~45 glowing bioluminescent psychedelic mushroom clusters (small + surreal hero caps)
 * - 2 real OSM playgrounds
 * - Colorful neon streetlamps with additive halos & drooping overhead power wires
 * - Parked cars with headlights & taillights
 */
export function createEnvironmentProps() {
  const rand = createRng(50250);
  const group = new THREE.Group();
  group.name = 'EnvironmentProps';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  // --- 1. Multi-Lobe Organic Trees (Deciduous, Poplars, Spruces) ---
  const candidates = [
    // Hero tree on east lawn in front of 16-story tower
    [-19.5, 4.5], [-21.5, -13.0], [-15.5, 19.5], [-26.0, 22.0],
    // Ivana Mazepy St north & south verges
    [13.0, -5.5], [22.0, -1.0], [32.0, 4.0], [44.0, 10.0], [58.0, 17.0], [72.0, 24.0],
    [42.0, 32.0], [56.0, 38.0], [70.0, 45.0],
    // Behind Mazepy 4 & Tykhyi Ln
    [-3.0, -34.0], [28.0, -36.0], [44.0, -28.0], [64.0, -16.0],
    // Around Lyceum 34 & stadium
    [-6.0, -78.0], [18.0, -84.0], [52.0, -86.0], [74.0, -96.0],
    [-12.0, -118.0], [82.0, -142.0], [14.0, -172.0],
    // Courtyard & Mazepy 3-A / Kindergarten 70
    [44.0, 96.0], [58.0, 112.0], [86.0, 128.0], [108.0, 146.0],
    [142.0, 178.0], [156.0, 196.0],
    // Yuriia Voronoho St south
    [-14.0, 56.0], [-28.0, 82.0], [2.0, 74.0], [8.0, 118.0],
  ];

  for (let i = 0; i < 190; i++) {
    candidates.push([-130 + rand() * 320, -195 + rand() * 400]);
  }

  const deciduousTrees = [];
  const poplarTrees = [];
  const spruceTrees = [];
  const allPlacedTrees = [];

  for (const [tx, tz] of candidates) {
    if (isPointNearAnyRoad(tx, tz, 2.2)) continue;
    if (isPointInAnyBuilding(tx, tz, 3.6)) continue;
    if (tx > 10 && tx < 38 && tz > 16 && tz < 40) continue; // clear of kiosk plaza
    if (allPlacedTrees.some(([ox, oz]) => Math.hypot(tx - ox, tz - oz) < 6.4)) continue;

    allPlacedTrees.push([tx, tz]);
    if (tz < -75 && rand() < 0.45) {
      spruceTrees.push([tx, tz]);
    } else if (rand() < 0.28) {
      poplarTrees.push([tx, tz]);
    } else {
      deciduousTrees.push([tx, tz]);
    }
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2c242e, roughness: 0.95 });
  const leafTealMat = new THREE.MeshStandardMaterial({ color: 0x1c5947, roughness: 0.88 });
  const leafVioletMat = new THREE.MeshStandardMaterial({ color: 0x27475e, roughness: 0.88 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x15443c, roughness: 0.9 });
  const dummy = new THREE.Object3D();

  // Deciduous trees: trunk + 3-4 asymmetrical foliage lobes
  if (deciduousTrees.length > 0) {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.14, 0.25, 3.2, 6),
      trunkMat,
      deciduousTrees.length
    );
    trunks.castShadow = true;

    const lobeGeo = new THREE.DodecahedronGeometry(1.55, 1);
    const lobesTeal = [];
    const lobesViolet = [];

    deciduousTrees.forEach(([tx, tz], i) => {
      const s = 0.82 + rand() * 0.48;
      dummy.position.set(tx, 1.6 * s, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      const lobeCount = 3 + (rand() > 0.5 ? 1 : 0);
      for (let l = 0; l < lobeCount; l++) {
        const ang = (l / lobeCount) * Math.PI * 2 + rand() * 0.7;
        const rad = l === 0 ? 0.15 : 0.75 * s;
        const ly = (l === 0 ? 4.2 : 3.35 + rand() * 0.65) * s;
        dummy.position.set(tx + Math.cos(ang) * rad, ly, tz + Math.sin(ang) * rad);
        dummy.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
        const ls = s * (l === 0 ? 1.05 : 0.78 + rand() * 0.24);
        dummy.scale.set(ls * 1.08, ls * 0.92, ls * 1.05);
        dummy.updateMatrix();
        (rand() < 0.65 ? lobesTeal : lobesViolet).push(dummy.matrix.clone());
      }
    });

    trunks.instanceMatrix.needsUpdate = true;
    group.add(trunks);

    for (const [list, mat] of [[lobesTeal, leafTealMat], [lobesViolet, leafVioletMat]]) {
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(lobeGeo, mat, list.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      for (let i = 0; i < list.length; i++) inst.setMatrixAt(i, list[i]);
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }
  }

  // Tall Poplars ("тополі")
  if (poplarTrees.length > 0) {
    const pTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.14, 0.26, 6.2, 6),
      trunkMat,
      poplarTrees.length
    );
    const pCrowns = [];
    const pGeo = new THREE.DodecahedronGeometry(1.15, 1);

    poplarTrees.forEach(([tx, tz], i) => {
      const s = 0.88 + rand() * 0.38;
      dummy.position.set(tx, 3.1 * s, tz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);

      for (let tier = 0; tier < 3; tier++) {
        dummy.position.set(tx + (rand() - 0.5) * 0.35, (4.2 + tier * 2.15) * s, tz + (rand() - 0.5) * 0.35);
        dummy.scale.set(s * (1.0 - tier * 0.14), s * 1.65, s * (1.0 - tier * 0.14));
        dummy.updateMatrix();
        pCrowns.push(dummy.matrix.clone());
      }
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    const pCrownInst = new THREE.InstancedMesh(pGeo, leafTealMat, pCrowns.length);
    pCrownInst.castShadow = true;
    for (let i = 0; i < pCrowns.length; i++) pCrownInst.setMatrixAt(i, pCrowns[i]);
    pCrownInst.instanceMatrix.needsUpdate = true;
    group.add(pTrunks, pCrownInst);
  }

  // Tiered Spruces ("ялинки") near Lyceum 34
  if (spruceTrees.length > 0) {
    const sTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.22, 2.2, 6),
      trunkMat,
      spruceTrees.length
    );
    const sCones = [];
    const coneGeo = new THREE.ConeGeometry(1.65, 2.8, 7);

    spruceTrees.forEach(([tx, tz], i) => {
      const s = 0.85 + rand() * 0.45;
      dummy.position.set(tx, 1.1 * s, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      sTrunks.setMatrixAt(i, dummy.matrix);

      for (let tier = 0; tier < 3; tier++) {
        const ts = s * (1.08 - tier * 0.24);
        dummy.position.set(tx, (2.6 + tier * 1.65) * s, tz);
        dummy.rotation.set(0, tier * 0.6, 0);
        dummy.scale.set(ts, s * 1.1, ts);
        dummy.updateMatrix();
        sCones.push(dummy.matrix.clone());
      }
    });
    sTrunks.instanceMatrix.needsUpdate = true;
    const sConeInst = new THREE.InstancedMesh(coneGeo, pineMat, sCones.length);
    sConeInst.castShadow = true;
    for (let i = 0; i < sCones.length; i++) sConeInst.setMatrixAt(i, sCones[i]);
    sConeInst.instanceMatrix.needsUpdate = true;
    group.add(sTrunks, sConeInst);
  }

  // --- 2. Psychedelic Bioluminescent Mushrooms ("Гриби") ---
  const mushroomCapColors = [
    { hex: 0xff36d2, em: 0xff2ec9 }, // electric magenta
    { hex: 0x2cf5ff, em: 0x26efff }, // acid cyan
    { hex: 0x9b5cff, em: 0x8a48ff }, // neon violet
    { hex: 0xffa63b, em: 0xff8c24 }, // glowing coral-amber
  ];

  const capMats = mushroomCapColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c.hex,
        emissive: c.em,
        emissiveIntensity: 1.25,
        roughness: 0.35,
      })
  );
  const stalkMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0f8,
    emissive: 0x625096,
    emissiveIntensity: 0.45,
    roughness: 0.6,
  });

  const mushroomCandidates = [
    // Surreal hero mushrooms right on the 16-story tower lawn & intersection verges!
    { x: -14.5, z: 6.2, hero: true },
    { x: -17.5, z: -4.2, hero: true },
    { x: -12.0, z: 11.5, hero: true },
    { x: 12.8, z: -13.2, hero: true },
    { x: 13.8, z: 15.2, hero: true },
    { x: 20.5, z: -4.8, hero: true },
    { x: 35.0, z: 3.5, hero: true },
    { x: -34.0, z: -26.0, hero: true },
    { x: 18.0, z: -88.0, hero: true },
    { x: 96.0, z: 122.0, hero: true },
  ];

  // Add ~40 smaller glowing mushroom clusters around trees & courtyards
  for (const [tx, tz] of allPlacedTrees.slice(0, 42)) {
    const ang = rand() * Math.PI * 2;
    mushroomCandidates.push({
      x: tx + Math.cos(ang) * 1.8,
      z: tz + Math.sin(ang) * 1.8,
      hero: false,
    });
  }

  const capGeo = new THREE.SphereGeometry(0.45, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const stalkGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.85, 7);
  const mushroomHalos = [];

  for (const mc of mushroomCandidates) {
    if (isPointNearAnyRoad(mc.x, mc.z, 1.3)) continue;
    if (isPointInAnyBuilding(mc.x, mc.z, 1.4)) continue;

    const cluster = new THREE.Group();
    cluster.position.set(mc.x, 0, mc.z);
    const count = mc.hero ? 3 : 2 + Math.floor(rand() * 2);
    const colorIdx = Math.floor(rand() * capMats.length);
    const capMat = capMats[colorIdx];
    const glowColor = mushroomCapColors[colorIdx].hex;

    for (let k = 0; k < count; k++) {
      const subScale = mc.hero
        ? (k === 0 ? 1.55 : 0.72 + rand() * 0.45)
        : 0.45 + rand() * 0.42;
      const ox = k === 0 ? 0 : (rand() - 0.5) * (mc.hero ? 1.4 : 0.7);
      const oz = k === 0 ? 0 : (rand() - 0.5) * (mc.hero ? 1.4 : 0.7);

      const mush = new THREE.Group();
      mush.position.set(ox, 0, oz);
      mush.rotation.z = (rand() - 0.5) * 0.16;
      mush.scale.setScalar(subScale);

      const stalk = new THREE.Mesh(stalkGeo, stalkMat);
      stalk.position.y = 0.42;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.78;
      mush.add(stalk, cap);
      cluster.add(mush);
    }

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: glowColor,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: mc.hero ? 0.65 : 0.42,
        depthWrite: false,
      })
    );
    halo.position.y = mc.hero ? 1.35 : 0.6;
    const baseScale = mc.hero ? 4.2 : 2.1;
    halo.scale.set(baseScale, baseScale, 1);
    halo.userData = { baseScale, phase: rand() * Math.PI * 2, isHero: mc.hero };
    mushroomHalos.push(halo);
    cluster.add(halo);

    group.add(cluster);
  }

  // --- 3. 2 Real OSM Playgrounds ---
  for (const area of osmData.areas) {
    if (area.kind !== 'playground') continue;
    const [px, pz] = getPolygonCenter(area.outer);
    group.add(buildPlaygroundSet(px, pz, area.id === 793205088 ? 0.4 : -0.35));
  }

  // --- 4. Colorful Neon Streetlamps + Drooping Overhead Power Wires ---
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c6270, roughness: 0.85 });
  const lampPalettes = [
    { color: 0xffb347, hex: '#ffb347' }, // sodium amber
    { color: 0xff4ad8, hex: '#ff4ad8' }, // psychedelic magenta
    { color: 0x3ef2ff, hex: '#3ef2ff' }, // electric cyan
  ];
  const lampBulbMats = lampPalettes.map((p) => new THREE.MeshBasicMaterial({ color: p.color }));
  const lampHalos = [];
  const lampTopsByRoad = new Map();

  let lampIdx = 0;
  for (const r of osmData.roads) {
    if (r.highway !== 'secondary' && r.highway !== 'residential') continue;
    const pts = r.points;
    const roadTops = [];

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 12) continue;

      const count = Math.floor(len / 28);
      for (let k = 0; k <= count; k++) {
        const t = (k + 0.5) / (count + 1);
        const sideOffset = (r.highway === 'secondary' ? 4.3 : 3.6) + 0.55;
        const nx = (-dz / len) * sideOffset;
        const nz = (dx / len) * sideOffset;
        const lx = x1 + dx * t + nx;
        const lz = z1 + dz * t + nz;

        if (Math.hypot(lx, lz) > 260) continue;
        if (isPointInAnyBuilding(lx, lz, 1.5)) continue;
        if (isPointNearAnyRoad(lx, lz, 0.25)) continue;

        let tooClose = false;
        for (const list of lampTopsByRoad.values()) {
          if (list.some((p) => Math.hypot(lx - p.x, lz - p.z) < 18)) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const palIdx = lampIdx % lampPalettes.length;
        lampIdx++;

        const lamp = new THREE.Group();
        lamp.position.set(lx, 0, lz);
        lamp.rotation.y = Math.atan2(-nx, -nz);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.8, 7), poleMat);
        pole.position.y = 3.4;
        pole.castShadow = true;
        lamp.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.25), poleMat);
        arm.position.set(0, 6.65, 0.55);
        arm.rotation.x = -0.22;
        lamp.add(arm);

        const fixture = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.14, 0.5),
          lampBulbMats[palIdx]
        );
        fixture.position.set(0, 6.72, 1.08);
        lamp.add(fixture);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowWhite,
            color: lampPalettes[palIdx].color,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          })
        );
        halo.position.set(0, 6.65, 1.08);
        halo.scale.set(6.8, 6.8, 1);
        halo.userData = { palIdx };
        lampHalos.push(halo);
        lamp.add(halo);

        group.add(lamp);
        roadTops.push(new THREE.Vector3(lx, 6.45, lz));
      }
    }

    if (roadTops.length > 1) {
      lampTopsByRoad.set(r.id, roadTops);
    }
  }

  // Drooping Overhead Power Wires connecting consecutive streetlamps along each road
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x20283d,
    transparent: true,
    opacity: 0.85,
  });
  for (const tops of lampTopsByRoad.values()) {
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i];
      const b = tops[i + 1];
      const dist = a.distanceTo(b);
      if (dist > 45) continue;
      const pts = [];
      const segs = 6;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const p = new THREE.Vector3().lerpVectors(a, b, u);
        // Parabolic catenary sag
        p.y -= Math.sin(u * Math.PI) * Math.min(1.1, dist * 0.025);
        pts.push(p);
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
    }
  }

  // 3 Atmospheric Neon PointLights around key focal zones (Quest 2 safe <= 5 total)
  const pLight1 = new THREE.PointLight(0xff4ad8, 28, 42, 1.5);
  pLight1.position.set(0, 6.8, 0); // main intersection neon glow
  const pLight2 = new THREE.PointLight(0x3ef2ff, 26, 40, 1.5);
  pLight2.position.set(24, 5.5, 22); // SE kiosks
  const pLight3 = new THREE.PointLight(0xffaa44, 24, 40, 1.5);
  pLight3.position.set(42, 6.5, 10); // Ivana Mazepy St
  group.add(pLight1, pLight2, pLight3);

  // --- 5. Parked Cars with Glowing Headlights & Taillights ---
  const createCar = (color) => {
    const car = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.35 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.2, metalness: 0.5 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.64, 4.05), paint);
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    car.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.54, 2.05), glass);
    cabin.position.set(0, 1.06, -0.15);
    car.add(cabin);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2838 });
    for (const sx of [-0.58, 0.58]) {
      const h = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), headMat);
      h.position.set(sx, 0.58, 2.03);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.14), tailMat);
      t.position.set(sx, 0.6, -2.03);
      t.rotation.y = Math.PI;
      car.add(h, t);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.21, 10);
    for (const wx of [-0.8, 0.8]) {
      for (const wz of [-1.22, 1.22]) {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.31, wz);
        car.add(wheel);
      }
    }
    return car;
  };

  // --- 6. White 2010 Mitsubishi ASX outside "Полісся-Продукт" (plays proximity rap beat) ---
  function createMitsubishiASX() {
    const suv = new THREE.Group();
    const pearlWhite = new THREE.MeshStandardMaterial({
      color: 0xf4f6fa,
      roughness: 0.28,
      metalness: 0.22,
    });
    const blackTrim = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.85 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dee8, roughness: 0.25, metalness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x141b28, roughness: 0.15, metalness: 0.55 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.92 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0xbac2cf, roughness: 0.35, metalness: 0.7 });

    // Lower black SUV skirt / rocker cladding
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 4.25), blackTrim);
    skirt.position.y = 0.36;
    suv.add(skirt);

    // Sculpted pearl-white lower body & hood
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.54, 4.28), pearlWhite);
    lowerBody.position.y = 0.72;
    lowerBody.castShadow = true;
    suv.add(lowerBody);

    // White upper SUV cabin + black tinted greenhouse
    const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 2.45), pearlWhite);
    upperCabin.position.set(0, 1.24, -0.25);
    upperCabin.castShadow = true;
    suv.add(upperCabin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.4, 2.28), glassMat);
    glassBand.position.set(0, 1.22, -0.24);
    suv.add(glassBand);

    // Sloped front windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.2, 0.96);
    windshield.rotation.x = -0.68;
    suv.add(windshield);

    // Black roof rails
    for (const rx of [-0.66, 0.66]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.15), blackTrim);
      rail.position.set(rx, 1.54, -0.25);
      suv.add(rail);
    }

    // Signature 2010 Mitsubishi ASX "Jet Fighter" trapezoidal black front grille + chrome rim
    const grilleRim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.52, 0.06), chromeMat);
    grilleRim.position.set(0, 0.62, 2.14);
    const grilleCore = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.08), blackTrim);
    grilleCore.position.set(0, 0.62, 2.15);
    const badge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color: 0xe61c24 })
    );
    badge.position.set(0, 0.74, 2.2);
    suv.add(grilleRim, grilleCore, badge);

    // Sharp angled white/cyan headlights & red wrap-around taillights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2842 });
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), headMat);
      hl.position.set(sx, 0.78, 2.14);
      hl.rotation.y = sx > 0 ? -0.18 : 0.18;
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), tailMat);
      tl.position.set(sx, 0.82, -2.14);
      suv.add(hl, tl);
    }

    // 4 SUV wheels + metallic alloy hubs
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14);
    const hubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.25, 10);
    for (const wx of [-0.84, 0.84]) {
      for (const wz of [-1.32, 1.32]) {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.35, wz);
        const hub = new THREE.Mesh(hubGeo, alloyMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.35, wz);
        suv.add(wheel, hub);
      }
    }

    // Pulsing cyan/violet underglow sprite synced to rap beat
    const beatHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0x3ef2ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    beatHalo.position.set(0, 0.35, 0);
    beatHalo.scale.set(6.5, 4.0, 1);
    suv.add(beatHalo);

    return { suv, beatHalo };
  }

  const asxPos = new THREE.Vector3(10.5, 0, 50.5);
  const { suv: asxCar, beatHalo: asxHalo } = createMitsubishiASX();
  asxCar.position.copy(asxPos);
  asxCar.rotation.y = -2.02; // parked cleanly parallel to Полісся-Продукт west entrance
  group.add(asxCar);

  const cars = [
    { x: 40.5, z: 22.8, yaw: 1.11, color: 0x244280 },
    { x: 46.5, z: 25.8, yaw: 1.11, color: 0x1e2228 },
  ];
  for (const c of cars) {
    if (isPointInAnyBuilding(c.x, c.z, 1.2)) continue;
    const car = createCar(c.color);
    car.position.set(c.x, 0, c.z);
    car.rotation.y = c.yaw;
    group.add(car);
  }

  let beatPulse = 0;
  function setBeatPulse(val) {
    beatPulse = val;
  }

  function update(elapsedTime, tripIntensity = 1.0) {
    // Breathe cap emission
    const capPulse = 0.85 + 0.4 * Math.sin(elapsedTime * 1.9) * tripIntensity;
    for (let i = 0; i < capMats.length; i++) {
      capMats[i].emissiveIntensity = (0.7 + 0.75 * tripIntensity) * capPulse;
    }

    for (const halo of mushroomHalos) {
      const { baseScale, phase, isHero } = halo.userData;
      const b = 1.0 + 0.14 * Math.sin(elapsedTime * 2.1 + phase) * tripIntensity;
      halo.scale.set(baseScale * b, baseScale * b, 1);
      halo.material.opacity = (isHero ? 0.38 : 0.24) + (isHero ? 0.35 : 0.24) * tripIntensity;
    }

    for (const h of lampHalos) {
      const isNeon = h.userData.palIdx !== 0;
      h.material.opacity = isNeon ? 0.4 + 0.42 * tripIntensity : 0.75;
    }

    // Subtle bass suspension bounce & underglow pulse on the white Mitsubishi ASX
    asxCar.position.y = beatPulse * 0.035;
    asxHalo.material.opacity = 0.32 + beatPulse * 0.65;
    const s = 6.2 + beatPulse * 2.6;
    asxHalo.scale.set(s, s * 0.65, 1);

    pLight1.intensity = 14 + 18 * tripIntensity;
    pLight2.intensity = 14 + 16 * tripIntensity;
  }

  return { group, update, asxPosition: asxPos, setBeatPulse };
}
