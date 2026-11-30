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

  // --- 2. Zhytomyr Trolleybus + Moving Night Cars on Real OSM Roads ---
  function buildPathSampler(pts) {
    const segs = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0];
      const dz = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      segs.push({ x0: pts[i][0], z0: pts[i][1], x1: pts[i + 1][0], z1: pts[i + 1][1], len, start: totalLen });
      totalLen += len;
    }
    return {
      totalLen,
      sample(dist, laneOffset = 2.0) {
        const d = ((dist % totalLen) + totalLen) % totalLen;
        for (const s of segs) {
          if (d <= s.start + s.len) {
            const t = (d - s.start) / s.len;
            const dx = s.x1 - s.x0;
            const dz = s.z1 - s.z0;
            const nx = -dz / s.len;
            const nz = dx / s.len;
            return {
              x: s.x0 + dx * t + nx * laneOffset,
              z: s.z0 + dz * t + nz * laneOffset,
              yaw: Math.atan2(dx, dz),
            };
          }
        }
        return { x: 0, z: 0, yaw: 0 };
      },
    };
  }

  const rNorth = osmData.roads.find((r) => r.id === 809029578)?.points || [];
  const rSouth = osmData.roads.find((r) => r.id === 86289551)?.points || [];
  const rMazepy = osmData.roads.find((r) => r.id === 272094222)?.points || [];
  const voronohoRoute = buildPathSampler([...rNorth, ...rSouth]);
  const mazepyRoute = buildPathSampler([...rNorth, ...rMazepy]);

  // Iconic Yellow Zhytomyr "Рута" Marshrutka (boxy minibus with GAZelle nose & route board)
  function createMarshrutkaRuta(routeLabel = '19') {
    const bus = new THREE.Group();
    const yellowBody = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.45 });
    const whiteRoof = new THREE.MeshStandardMaterial({ color: 0xecf0f5, roughness: 0.48 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.85 });
    const winGlow = new THREE.MeshBasicMaterial({ color: 0xffe49e });

    // Route sign canvas texture
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 48);
    ctx.strokeStyle = '#144aa8';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 44);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`№ ${routeLabel}`, 64, 25);
    const routeTex = new THREE.CanvasTexture(c);
    routeTex.colorSpace = THREE.SRGBColorSpace;
    const routeMat = new THREE.MeshBasicMaterial({ map: routeTex });

    // GAZelle front hood / nose + bumper
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.92, 1.05), yellowBody);
    nose.position.set(0, 0.78, 2.72);
    nose.castShadow = true;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.36, 0.08), darkMat);
    grille.position.set(0, 0.7, 3.26);
    bus.add(nose, grille);

    // Main yellow passenger cabin + white raised roof
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.85, 5.15), yellowBody);
    cabin.position.set(0, 1.38, -0.35);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.24, 5.0), whiteRoof);
    roof.position.set(0, 2.42, -0.35);
    bus.add(cabin, roof);

    // Warm lit passenger windows on both sides
    for (const side of [-1, 1]) {
      for (let wz = -2.2; wz <= 1.5; wz += 1.2) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.78), winGlow);
        w.position.set(side * 1.09, 1.72, wz);
        w.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        bus.add(w);
      }
    }

    // Front windshield + illuminated route sign + headlights + taillights
    const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.85), winGlow);
    wind.position.set(0, 1.76, 2.24);
    const routeSign = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.28), routeMat);
    routeSign.position.set(0, 2.34, 2.24);
    bus.add(wind, routeSign);

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2838 });
    for (const sx of [-0.74, 0.74]) {
      const h = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), headMat);
      h.position.set(sx, 0.78, 3.26);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), tailMat);
      t.position.set(sx, 0.86, -2.94);
      t.rotation.y = Math.PI;
      bus.add(h, t);
    }

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
    for (const wx of [-0.98, 0.98]) {
      for (const wz of [-1.85, 2.15]) {
        const wh = new THREE.Mesh(wheelGeo, darkMat);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(wx, 0.36, wz);
        bus.add(wh);
      }
    }

    const headGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0xfff0c4,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    headGlow.position.set(0, 0.78, 4.1);
    headGlow.scale.set(5.5, 3.0, 1);
    bus.add(headGlow);

    return bus;
  }

  const ruta19 = createMarshrutkaRuta('19');
  const ruta25 = createMarshrutkaRuta('25');
  group.add(ruta19, ruta25);

  // --- 2B. High-Flying UFO with Periodic Tractor-Beam Spotlight (well above 52m tower) ---
  const ufo = new THREE.Group();
  const ufoMetal = new THREE.MeshStandardMaterial({
    color: 0x7c8aa6,
    roughness: 0.22,
    metalness: 0.85,
  });
  const ufoDomeMat = new THREE.MeshStandardMaterial({
    color: 0x62f8ff,
    emissive: 0x26d8ff,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 1.15, 20), ufoMetal);
  const saucerBottom = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 2.0, 0.7, 20), ufoMetal);
  saucerBottom.position.y = -0.9;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    ufoDomeMat
  );
  dome.position.y = 0.5;
  ufo.add(saucer, saucerBottom, dome);

  const rimColors = [0x3ef2ff, 0xff46d4, 0x9eff48];
  const ufoRimLights = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 6, 6),
      new THREE.MeshBasicMaterial({ color: rimColors[i % rimColors.length] })
    );
    led.position.set(Math.cos(a) * 4.3, -0.3, Math.sin(a) * 4.3);
    ufo.add(led);
    ufoRimLights.push(led);
  }

  const ufoHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowWhite,
      color: 0x4ef4ff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  ufoHalo.scale.set(22, 14, 1);
  ufo.add(ufoHalo);

  // Periodic Tractor-Beam Spotlight Cone beaming down toward the streets
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x56f7ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ufoBeam = new THREE.Mesh(new THREE.ConeGeometry(11.5, 64, 18, 1, true), beamMat);
  ufoBeam.position.y = -33;
  ufo.add(ufoBeam);
  group.add(ufo);

  // --- 2B2. Launching Korolyov R-7 Rocket on the Distant Northern Horizon ---
  const r7Group = new THREE.Group();
  const r7White = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.55 });
  const r7Grey = new THREE.MeshStandardMaterial({ color: 0x4e5666, roughness: 0.65 });
  const r7Core = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 22, 12), r7White);
  r7Core.position.y = 14;
  const r7Fairing = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.2, 12), r7White);
  r7Fairing.position.y = 27.6;
  const r7Band = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.8, 12), r7Grey);
  r7Band.position.y = 23.5;
  r7Group.add(r7Core, r7Fairing, r7Band);

  // 4 Signature R-7 Strap-On Conical Side Boosters
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2;
    const booster = new THREE.Mesh(new THREE.ConeGeometry(1.15, 14.5, 10), r7White);
    booster.position.set(Math.cos(a) * 1.95, 9.2, Math.sin(a) * 1.95);
    r7Group.add(booster);
  }

  // Fiery R-7 Exhaust Plume + Bright Additive Halo
  const r7FlameMat = new THREE.MeshBasicMaterial({
    color: 0xffa838,
    transparent: true,
    opacity: 0.9,
  });
  const r7Flame = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 12), r7FlameMat);
  r7Flame.rotation.x = Math.PI;
  r7Flame.position.y = -6.0;
  const r7Halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowWhite,
      color: 0xff8828,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  r7Halo.position.y = -3.0;
  r7Halo.scale.set(28, 28, 1);
  r7Group.add(r7Flame, r7Halo);
  group.add(r7Group);

  // --- 2C. Formal Bus Stop Sign Post on West Side of Юрія Вороного (NO shelter building!) ---
  const stopSignGroup = new THREE.Group();
  stopSignGroup.position.set(-22.4, 0, 42.5);
  stopSignGroup.rotation.y = 1.08;
  const metalFrameMat = new THREE.MeshStandardMaterial({ color: 0x5c6475, roughness: 0.65 });
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.75, 8), metalFrameMat);
  signPole.position.y = 1.375;

  const stopCanvas = document.createElement('canvas');
  stopCanvas.width = 96;
  stopCanvas.height = 128;
  const sCtx = stopCanvas.getContext('2d');
  sCtx.fillStyle = '#1254b8';
  sCtx.fillRect(0, 0, 96, 128);
  sCtx.strokeStyle = '#ffffff';
  sCtx.lineWidth = 5;
  sCtx.strokeRect(4, 4, 88, 120);
  sCtx.fillStyle = '#ffffff';
  sCtx.fillRect(18, 22, 60, 42);
  sCtx.fillStyle = '#1254b8';
  sCtx.fillRect(24, 28, 22, 18);
  sCtx.fillRect(50, 28, 22, 18);
  sCtx.fillStyle = '#ffdf38';
  sCtx.font = 'bold 26px sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('А', 48, 102);
  const stopTex = new THREE.CanvasTexture(stopCanvas);
  stopTex.colorSpace = THREE.SRGBColorSpace;

  const stopBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.64, 0.04),
    new THREE.MeshStandardMaterial({
      map: stopTex,
      emissive: new THREE.Color(0x5ab0ff),
      emissiveMap: stopTex,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    })
  );
  stopBoard.position.y = 2.45;
  const schedPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.42, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe8c438, roughness: 0.6 })
  );
  schedPlaque.position.y = 1.65;
  stopSignGroup.add(signPole, stopBoard, schedPlaque);
  group.add(stopSignGroup);

  // Nova Poshta Parcel Locker outside Полісся-Продукт
  const locker = new THREE.Group();
  locker.position.set(15.2, 0, 42.5);
  locker.rotation.y = -2.02;
  const npRed = new THREE.MeshStandardMaterial({
    color: 0xd8222a,
    emissive: 0x620c10,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  const npWhite = new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.45 });
  const lockerBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.15, 0.65), npWhite);
  lockerBody.position.y = 1.075;
  const lockerTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.28, 0.72), npRed);
  lockerTop.position.y = 2.25;
  const lockerScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x7ef5ff })
  );
  lockerScreen.position.set(0, 1.35, 0.33);
  const npHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowWhite,
      color: 0xff3b46,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  npHalo.position.set(0, 1.8, 0.55);
  npHalo.scale.set(3.5, 3.5, 1);
  locker.add(lockerBody, lockerTop, lockerScreen, npHalo);
  group.add(locker);

  // --- 2D. Festive Overhead String Lights ("Гірлянди") ---
  function addStringLights(p1, p2, bulbColors = [0xffc44d, 0x4ef4ff, 0xff4ad8]) {
    const pts = [];
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = new THREE.Vector3().lerpVectors(p1, p2, u);
      p.y -= Math.sin(u * Math.PI) * 0.55;
      pts.push(p);
      if (i > 0 && i < segs) {
        const col = bulbColors[i % bulbColors.length];
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 6, 6),
          new THREE.MeshBasicMaterial({ color: col })
        );
        bulb.position.copy(p);
        group.add(bulb);
      }
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x202636 })
      )
    );
  }
  addStringLights(new THREE.Vector3(18.5, 3.7, 22.0), new THREE.Vector3(31.5, 3.7, 26.5));
  addStringLights(new THREE.Vector3(19.0, 3.7, 25.0), new THREE.Vector3(25.5, 3.7, 32.5));
  addStringLights(new THREE.Vector3(-73.0, 3.9, 126.5), new THREE.Vector3(-70.0, 3.9, 139.0), [
    0xffa83b,
    0xffd56b,
  ]);

  // --- 2E. Courtyard Workout Bars ("Турніки / Бруси") ---
  const workout = new THREE.Group();
  workout.position.set(88.0, 0, 124.0);
  workout.rotation.y = -0.35;
  const barMat = new THREE.MeshStandardMaterial({ color: 0x4580d8, roughness: 0.5 });
  for (const bx of [-1.4, 0, 1.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.35, 6), barMat);
    post.position.set(bx, 1.175, 0);
    workout.add(post);
  }
  const highBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.4, 6), barMat);
  highBar.rotation.z = Math.PI / 2;
  highBar.position.set(-0.7, 2.3, 0);
  const lowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.4, 6), barMat);
  lowBar.rotation.z = Math.PI / 2;
  lowBar.position.set(0.7, 1.85, 0);
  workout.add(highBar, lowBar);
  group.add(workout);

  // --- 2F. Glowing-Eyed Night Courtyard Cats ---
  const catMat = new THREE.MeshStandardMaterial({ color: 0x0d0e14, roughness: 0.9 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb8ff3c });
  for (const [cx, cz, cyaw] of [
    [16.2, 24.5, -0.8],
    [52.5, -9.2, 2.6],
    [-71.2, 136.0, 1.1],
  ]) {
    const cat = new THREE.Group();
    cat.position.set(cx, 0, cz);
    cat.rotation.y = cyaw;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.34), catMat);
    body.position.y = 0.14;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), catMat);
    head.position.set(0, 0.3, 0.15);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.28, 5), catMat);
    tail.position.set(0, 0.24, -0.2);
    tail.rotation.x = -0.6;
    for (const ex of [-0.035, 0.035]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
      eye.position.set(ex, 0.32, 0.24);
      cat.add(eye);
    }
    cat.add(body, head, tail);
    group.add(cat);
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
    { x: 31.0, z: 35.5, yaw: 1.11, color: 0x244280 },
    { x: 36.0, z: 38.2, yaw: 1.11, color: 0x1e2228 },
  ];
  const parkedColliders = [
    { x: asxPos.x, z: asxPos.z, radius: 2.15 },
  ];
  for (const c of cars) {
    if (isPointInAnyBuilding(c.x, c.z, 1.2)) continue;
    const car = createCar(c.color);
    car.position.set(c.x, 0, c.z);
    car.rotation.y = c.yaw;
    group.add(car);
    parkedColliders.push({ x: c.x, z: c.z, radius: 2.05 });
  }

  // Diverse animated night cars cruising both directions along Ivana Mazepy St & Yuriia Voronoho St
  const movingCar1 = createCar(0x9a2e46); // dark red sedan eastbound Mazepy
  const movingCar2 = createCar(0x28627a); // teal car northbound Voronoho
  const movingCar3 = createCar(0x9ea8b8); // silver hatchback westbound Mazepy
  const movingCar4 = createCar(0x222634); // dark sedan southbound Voronoho
  group.add(movingCar1, movingCar2, movingCar3, movingCar4);

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  const trafficVehicles = [
    { mesh: ruta19, route: voronohoRoute, dir: 1, lane: 2.1, dist: 50, speed: 7.5, maxSpeed: 7.8, radius: 2.7, isVoronoho: true, yawInit: false },
    { mesh: movingCar4, route: voronohoRoute, dir: 1, lane: 2.1, dist: 215, speed: 9.5, maxSpeed: 10.2, radius: 2.1, isVoronoho: true, yawInit: false },
    { mesh: ruta25, route: voronohoRoute, dir: -1, lane: -2.1, dist: 130, speed: 7.2, maxSpeed: 7.4, radius: 2.7, isVoronoho: true, yawInit: false },
    { mesh: movingCar2, route: voronohoRoute, dir: -1, lane: -2.1, dist: 310, speed: 9.5, maxSpeed: 10.5, radius: 2.1, isVoronoho: true, yawInit: false },
    { mesh: movingCar1, route: mazepyRoute, dir: 1, lane: 1.8, dist: 85, speed: 9.0, maxSpeed: 9.6, radius: 2.1, isVoronoho: false, yawInit: false },
    { mesh: movingCar3, route: mazepyRoute, dir: -1, lane: -1.8, dist: 245, speed: 8.8, maxSpeed: 9.2, radius: 2.1, isVoronoho: false, yawInit: false },
  ];

  // Initialize initial positions for collision queries on frame 0
  for (const v of trafficVehicles) {
    if (v.route.totalLen <= 10) continue;
    const pose = v.route.sample(v.dist, v.lane);
    v.mesh.position.set(pose.x, 0, pose.z);
    v.mesh.rotation.y = v.dir === 1 ? pose.yaw : pose.yaw + Math.PI;
    v.yawInit = true;
  }

  function getVehicleColliders() {
    const list = [...parkedColliders];
    for (const v of trafficVehicles) {
      list.push({
        x: v.mesh.position.x,
        z: v.mesh.position.z,
        radius: v.radius,
      });
    }
    return list;
  }

  let beatPulse = 0;
  function setBeatPulse(val) {
    beatPulse = val;
  }

  function update(dt, elapsedTime, tripIntensity = 1.0, playerPos = null) {
    const safeDt = Math.min(dt, 0.08);
    const JUNC_X = 0.64;
    const JUNC_Z = 2.0;

    // 1. Stateful Braking & Yielding Traffic Controller (zero vehicle collisions!)
    const voronohoInJunction = trafficVehicles.some(
      (v) => v.isVoronoho && Math.hypot(v.mesh.position.x - JUNC_X, v.mesh.position.z - JUNC_Z) < 19.5
    );

    for (const v of trafficVehicles) {
      if (v.route.totalLen <= 10) continue;
      let targetSpeed = v.maxSpeed;
      const len = v.route.totalLen;

      // Same-lane following distance check
      for (const other of trafficVehicles) {
        if (other === v || other.route !== v.route || other.dir !== v.dir) continue;
        const ahead = v.dir === 1
          ? (other.dist - v.dist + len) % len
          : (v.dist - other.dist + len) % len;
        if (ahead > 0.1 && ahead < 18.0) {
          if (ahead < 10.0) {
            targetSpeed = 0;
          } else {
            targetSpeed = Math.min(targetSpeed, other.speed * 0.85);
          }
        }
      }

      // Current pose & forward vector
      const vx = v.mesh.position.x;
      const vz = v.mesh.position.z;
      const fx = Math.sin(v.mesh.rotation.y);
      const fz = Math.cos(v.mesh.rotation.y);

      // Intersection yield: Mazepy vehicles approaching junction yield to Voronoho traffic
      const distToJunc = Math.hypot(JUNC_X - vx, JUNC_Z - vz);
      const headingTowardJunc = (JUNC_X - vx) * fx + (JUNC_Z - vz) * fz > 0;
      if (!v.isVoronoho && voronohoInJunction && headingTowardJunc && distToJunc > 7.5 && distToJunc < 18.5) {
        targetSpeed = 0;
      }

      // Cross-traffic proximity brake so no two cars ever intersect even during turns
      for (const other of trafficVehicles) {
        if (other === v || other.route === v.route) continue;
        const dx = other.mesh.position.x - vx;
        const dz = other.mesh.position.z - vz;
        const d = Math.hypot(dx, dz);
        const fwdDot = d > 0.01 ? (dx * fx + dz * fz) / d : 0;
        if (d < 11.5 && fwdDot > 0.35) {
          targetSpeed = 0;
        }
      }

      // Pedestrian yield for the player when walking near ground level
      if (playerPos && playerPos.y < 3.5) {
        const pdx = playerPos.x - vx;
        const pdz = playerPos.z - vz;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 10.5 && pDist > 0.1) {
          const fwd = pdx * fx + pdz * fz;
          const lat = Math.abs(-pdx * fz + pdz * fx);
          if (fwd > 0 && fwd < 10.0 && lat < 2.5) {
            targetSpeed = 0;
          }
        }
      }

      const accelRate = targetSpeed < v.speed ? 14.0 : 5.5;
      if (v.speed < targetSpeed) {
        v.speed = Math.min(targetSpeed, v.speed + accelRate * safeDt);
      } else {
        v.speed = Math.max(targetSpeed, v.speed - accelRate * safeDt);
      }

      v.dist = (v.dist + v.dir * v.speed * safeDt + len) % len;
      const pose = v.route.sample(v.dist, v.lane);
      v.mesh.position.set(pose.x, 0, pose.z);
      const targetYaw = v.dir === 1 ? pose.yaw : pose.yaw + Math.PI;
      v.mesh.rotation.y = v.yawInit ? lerpAngle(v.mesh.rotation.y, targetYaw, Math.min(1, safeDt * 7.5)) : targetYaw;
      v.yawInit = true;
    }

    // 3. High-Flying UFO (y=68m, well above 52m 16-story tower) + Periodic Tractor-Beam Spotlight
    const ufoAngle = elapsedTime * 0.28;
    ufo.position.set(
      -8 + Math.cos(ufoAngle) * 56,
      68 + Math.sin(elapsedTime * 0.8) * 2.5,
      -4 + Math.sin(ufoAngle) * 38
    );
    ufo.rotation.y = elapsedTime * 1.1;

    const beamCycle = elapsedTime % 11.0;
    if (beamCycle > 5.0 && beamCycle < 9.2) {
      const fade = Math.sin(((beamCycle - 5.0) / 4.2) * Math.PI);
      beamMat.opacity = fade * 0.26;
      ufoBeam.visible = true;
    } else {
      beamMat.opacity = 0;
      ufoBeam.visible = false;
    }

    // 4. Distant Launching Korolyov R-7 Rocket (28s looping launch on northern horizon)
    const launchCycle = elapsedTime % 28.0;
    if (launchCycle < 4.0) {
      // Pad ignition shimmer
      const p = launchCycle / 4.0;
      r7Group.visible = true;
      r7Group.position.set(125 + (Math.random() - 0.5) * 0.15 * p, 0, -255);
      r7Group.rotation.z = 0;
      r7Flame.scale.set(0.7 + p * 0.5, 0.5 + p * 0.6, 0.7 + p * 0.5);
      r7FlameMat.opacity = 0.4 + p * 0.55;
      r7Halo.material.opacity = 0.45 + p * 0.55;
    } else if (launchCycle < 22.0) {
      // Accelerating liftoff with gentle eastward gravity turn
      const t = launchCycle - 4.0;
      const altitude = 0.72 * t * t;
      const tilt = Math.min(0.28, t * 0.015);
      r7Group.visible = true;
      r7Group.position.set(125 + altitude * 0.18, altitude, -255);
      r7Group.rotation.z = -tilt;
      const flicker = 0.9 + 0.22 * Math.sin(elapsedTime * 35);
      r7Flame.scale.set(1.1 * flicker, 1.35 * flicker, 1.1 * flicker);
      r7FlameMat.opacity = 0.92;
      r7Halo.material.opacity = 0.9;
    } else {
      r7Group.visible = false;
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

  return { group, update, asxPosition: asxPos, setBeatPulse, getVehicleColliders };
}
