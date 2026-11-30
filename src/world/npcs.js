import * as THREE from 'three';
import { createGlowSpriteTexture } from './textures.js';
import { resolveCollisionXZ } from './collision.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Diverse nocturnal Zhytomyr NPCs ("люди з района") with real steering,
 * personal-space separation, vehicle avoidance, and building collision:
 * - 4 handcrafted unique fixed characters (Дімон, Сєрий, Вася, Аліна)
 * - 14 randomized male & female walkers along verified clear sidewalks & courtyards
 */
export function createNeighborhoodNPCs() {
  const group = new THREE.Group();
  group.name = 'NeighborhoodNPCs';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b799, roughness: 0.78 });
  const sneakerMat = new THREE.MeshStandardMaterial({ color: 0xe6eaf2, roughness: 0.6 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x19171c, roughness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.65 });
  const beerGlassMat = new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.2, metalness: 0.15 });
  const beerCanMat = new THREE.MeshStandardMaterial({ color: 0xd9a828, roughness: 0.35, metalness: 0.75 });
  const cigPaperMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.85 });
  const coffeeCupMat = new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.7 });
  const phoneMat = new THREE.MeshBasicMaterial({ color: 0x8ef5ff });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xc8d2e6,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const legGeo = new THREE.BoxGeometry(0.155, 0.78, 0.165);
  const shoeGeo = new THREE.BoxGeometry(0.165, 0.1, 0.25);
  const armGeo = new THREE.BoxGeometry(0.125, 0.58, 0.135);
  const torsoGeo = new THREE.BoxGeometry(0.4, 0.62, 0.23);
  const headGeo = new THREE.SphereGeometry(0.13, 10, 8);

  const animatedWalkers = [];
  const fixedPeople = [];
  const beatListeners = [];
  const smokeItems = [];
  const cigEmbers = [];

  function createPerson({
    gender = 'male',
    topColor = 0x202636,
    bottomColor = 0x161922,
    hairColor = 0x2c201a,
    hatType = 'none',
    hatColor = 0x181b24,
    hairStyle = 'short',
    outerwear = 'hoodie',
    skirt = false,
    scarfColor = null,
    bagType = 'none',
    prop = 'none',
    hasCig = false,
    squat = false,
  } = {}) {
    const npc = new THREE.Group();
    const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.82 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.86 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.88 });
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.8 });

    const bodyRoot = new THREE.Group();
    if (gender === 'female') {
      bodyRoot.scale.set(0.93, 0.96, 0.93);
    }
    npc.add(bodyRoot);

    const shoeMaterial = gender === 'female' && outerwear === 'coat' ? bootMat : sneakerMat;

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.105, 0.82, 0);
    const lLegMesh = new THREE.Mesh(legGeo, skirt ? skinMat : bottomMat);
    lLegMesh.position.y = -0.39;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, shoeMaterial);
    lShoe.position.set(0, -0.77, 0.04);
    leftLeg.add(lLegMesh, lShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.105, 0.82, 0);
    const rLegMesh = new THREE.Mesh(legGeo, skirt ? skinMat : bottomMat);
    rLegMesh.position.y = -0.39;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, shoeMaterial);
    rShoe.position.set(0, -0.77, 0.04);
    rightLeg.add(rLegMesh, rShoe);

    if (outerwear === 'tracksuit' && !skirt) {
      const stripeGeo = new THREE.BoxGeometry(0.028, 0.7, 0.04);
      const ls = new THREE.Mesh(stripeGeo, stripeMat);
      ls.position.set(-0.082, -0.38, 0);
      const rs = new THREE.Mesh(stripeGeo, stripeMat);
      rs.position.set(0.082, -0.38, 0);
      leftLeg.add(ls);
      rightLeg.add(rs);
    }

    bodyRoot.add(leftLeg, rightLeg);

    if (skirt) {
      const skirtMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 0.38, 10),
        bottomMat
      );
      skirtMesh.position.y = 0.72;
      bodyRoot.add(skirtMesh);
    } else if (outerwear === 'coat') {
      const coatHem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.25, 0.34, 10),
        topMat
      );
      coatHem.position.y = 0.75;
      bodyRoot.add(coatHem);
    }

    const torso = new THREE.Mesh(torsoGeo, topMat);
    torso.position.y = 1.13;
    if (outerwear === 'puffer') {
      torso.scale.set(1.12, 1.02, 1.18);
    }
    torso.castShadow = true;
    bodyRoot.add(torso);

    if (scarfColor !== null) {
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.048, 6, 12),
        new THREE.MeshStandardMaterial({ color: scarfColor, roughness: 0.9 })
      );
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 1.44, 0);
      bodyRoot.add(scarf);
    }

    if (bagType === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.4, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x1a1e28, roughness: 0.85 })
      );
      pack.position.set(0, 1.16, -0.18);
      bodyRoot.add(pack);
    } else if (bagType === 'purse') {
      const purse = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.22, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x3b232a, roughness: 0.65 })
      );
      purse.position.set(-0.24, 0.86, 0.02);
      bodyRoot.add(purse);
    }

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.27, 1.4, 0);
    const lArmMesh = new THREE.Mesh(armGeo, topMat);
    lArmMesh.position.y = -0.26;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 6, 6), skinMat);
    lHand.position.y = -0.57;
    leftArm.add(lArmMesh, lHand);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.27, 1.4, 0);
    const rArmMesh = new THREE.Mesh(armGeo, topMat);
    rArmMesh.position.y = -0.26;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 6, 6), skinMat);
    rHand.position.y = -0.57;
    rightArm.add(rArmMesh, rHand);

    if (outerwear === 'tracksuit') {
      const aStripeGeo = new THREE.BoxGeometry(0.024, 0.5, 0.04);
      const las = new THREE.Mesh(aStripeGeo, stripeMat);
      las.position.set(-0.066, -0.25, 0);
      const ras = new THREE.Mesh(aStripeGeo, stripeMat);
      ras.position.set(0.066, -0.25, 0);
      leftArm.add(las);
      rightArm.add(ras);
    }

    const hasRightProp = prop !== 'none';
    if (prop === 'beer_bottle' || prop === 'beer_can') {
      rightArm.rotation.x = -0.68;
      if (prop === 'beer_bottle') {
        const bottle = new THREE.Group();
        bottle.position.set(0, -0.58, 0.08);
        bottle.rotation.x = 0.65;
        const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 8), beerGlassMat);
        const bNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.032, 0.08, 8), beerGlassMat);
        bNeck.position.y = 0.12;
        const bLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 8), stripeMat);
        bLabel.position.y = 0.01;
        bottle.add(bBody, bNeck, bLabel);
        rightArm.add(bottle);
      } else {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.14, 8), beerCanMat);
        can.position.set(0, -0.58, 0.07);
        can.rotation.x = 0.65;
        rightArm.add(can);
      }
    } else if (prop === 'coffee') {
      rightArm.rotation.x = -0.65;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.12, 8), coffeeCupMat);
      cup.position.set(0, -0.58, 0.07);
      cup.rotation.x = 0.6;
      rightArm.add(cup);
    } else if (prop === 'phone') {
      rightArm.rotation.x = -0.95;
      rightArm.rotation.z = 0.25;
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.015, 0.14), phoneMat);
      phone.position.set(-0.04, -0.56, 0.08);
      const pHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowWhite,
          color: 0x70f2ff,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      pHalo.position.set(-0.04, -0.52, 0.1);
      pHalo.scale.set(0.45, 0.45, 1);
      rightArm.add(phone, pHalo);
    }

    bodyRoot.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.56, 0);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headGroup.add(headMesh);

    if (hatType === 'beanie') {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.142, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hatMat
      );
      beanie.position.y = 0.02;
      headGroup.add(beanie);
    } else if (hatType === 'cap') {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hatMat
      );
      crown.position.y = 0.02;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.14), hatMat);
      visor.position.set(0, 0.04, 0.14);
      headGroup.add(crown, visor);
    } else {
      const capHair = new THREE.Mesh(
        new THREE.SphereGeometry(0.138, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hairMat
      );
      capHair.position.y = 0.02;
      headGroup.add(capHair);
    }

    if (hairStyle === 'long') {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.12), hairMat);
      backHair.position.set(0, -0.09, -0.1);
      headGroup.add(backHair);
    } else if (hairStyle === 'bob') {
      const bob = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.22, 0.14), hairMat);
      bob.position.set(0, -0.03, -0.08);
      headGroup.add(bob);
    } else if (hairStyle === 'ponytail') {
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 0.28, 7), hairMat);
      tail.position.set(0, -0.04, -0.17);
      tail.rotation.x = 0.45;
      headGroup.add(tail);
    }

    if (prop === 'phone') {
      headGroup.rotation.x = 0.32;
    }

    if (hasCig) {
      const cig = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), cigPaperMat);
      cig.rotation.x = Math.PI / 2 + 0.12;
      cig.rotation.z = -0.22;
      cig.position.set(0.03, -0.04, 0.17);
      headGroup.add(cig);

      const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5418 });
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), emberMat);
      ember.position.set(0.04, -0.045, 0.215);
      headGroup.add(ember);

      const emberHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowWhite,
          color: 0xff5e1a,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        })
      );
      emberHalo.position.copy(ember.position);
      emberHalo.scale.set(0.28, 0.28, 1);
      headGroup.add(emberHalo);
      cigEmbers.push({ emberMat, emberHalo, phase: Math.random() * Math.PI * 2 });

      for (let p = 0; p < 2; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), smokeMat.clone());
        headGroup.add(puff);
        smokeItems.push({
          puff,
          origin: new THREE.Vector3(0.04, -0.02, 0.22),
          phase: p * 1.4 + Math.random() * 2.0,
        });
      }
    }

    bodyRoot.add(headGroup);

    if (squat) {
      bodyRoot.position.y = -0.44;
      torso.rotation.x = 0.22;
      headGroup.position.z = 0.14;
      leftLeg.rotation.x = -1.15;
      rightLeg.rotation.x = -1.15;
      leftLeg.rotation.z = 0.18;
      rightLeg.rotation.z = -0.18;
      leftArm.rotation.x = -0.55;
      if (!hasRightProp) rightArm.rotation.x = -0.55;
    }

    return { npc, leftLeg, rightLeg, leftArm, rightArm, headGroup, hasRightProp };
  }

  // --- A. 4 Handcrafted Planned Fixed Characters ---
  const addFixed = (char, x, z, yaw) => {
    char.npc.position.set(x, 0, z);
    char.npc.rotation.y = yaw;
    group.add(char.npc);
    fixedPeople.push({ x, z });
  };

  // 1. Дімон beside white Mitsubishi ASX
  const dimon = createPerson({
    gender: 'male',
    topColor: 0x161a24,
    bottomColor: 0x141720,
    hatType: 'cap',
    hatColor: 0xeaf0f6,
    outerwear: 'puffer',
    prop: 'beer_bottle',
  });
  addFixed(dimon, 8.4, 49.0, 1.25);
  beatListeners.push(dimon);

  // 2. Сєрий beside white Mitsubishi ASX
  const seryi = createPerson({
    gender: 'male',
    topColor: 0x5c1d2e,
    bottomColor: 0x1d2638,
    hatType: 'beanie',
    hatColor: 0x15171c,
    outerwear: 'hoodie',
    hasCig: true,
  });
  addFixed(seryi, 9.0, 52.2, 2.05);
  beatListeners.push(seryi);

  // 3. Вася на корточках near SE kiosks
  const vasya = createPerson({
    gender: 'male',
    topColor: 0x19253e,
    bottomColor: 0x162038,
    hatType: 'cap',
    hatColor: 0x161820,
    outerwear: 'tracksuit',
    prop: 'beer_bottle',
    hasCig: true,
    squat: true,
  });
  addFixed(vasya, 19.2, 29.8, -0.6);

  // 4. Аліна at formal west bus stop
  const alina = createPerson({
    gender: 'female',
    topColor: 0xc2938d,
    bottomColor: 0x181a24,
    hairColor: 0xd9b86c,
    hairStyle: 'ponytail',
    outerwear: 'coat',
    scarfColor: 0xdce4ee,
    bagType: 'purse',
    prop: 'phone',
  });
  addFixed(alina, -23.3, 42.5, 1.08);

  // --- B. 14 Randomized Walkers on Verified Clear Sidewalk & Courtyard Routes ---
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const maleTops = [0x1b202c, 0x2a3b52, 0x3b2a3e, 0x1f3834, 0x4b3228, 0x262830];
  const femaleTops = [0xa84862, 0x48788a, 0xc7a38c, 0x623b78, 0x2b5c4e, 0x242836, 0x8f3444];
  const bottoms = [0x161922, 0x202a3d, 0x1b1c22, 0x2c252c];
  const hairColors = [0x1c1715, 0x4a3222, 0xd4b26a, 0x7c3b28];
  const scarfColors = [null, null, 0xc4384e, 0xd8dce6, 0x2e6f7a, 0xd8a842];

  const walkerRoutes = [
    [14.5, 20.5, 16.0, 34.5],    // SE kiosk plaza west walkway
    [12.5, 42.5, 5.5, 58.5],     // Полісся-Продукт front walkway
    [14.0, -3.5, 54.0, 16.5],    // Івана Мазепи north sidewalk
    [26.0, -24.5, 72.0, -2.5],   // Мазепи 4 courtyard past 5 entrances
    [-13.0, -8.0, -18.0, 18.0],  // Юрія Вороного lawn near 16-story tower
    [-7.5, 36.0, -15.5, 54.0],   // Юрія Вороного east sidewalk
    [-48.0, 78.0, -54.0, 88.0],  // Юрія Вороного west sidewalk north of Вороного 7
    [76.0, 122.0, 96.0, 134.0],  // Central playground / Мазепи 3-А
    [-14.5, -123.5, -6.5, -119.5], // Walkable Lyceum 34 concrete-pillar underpass
    [32.0, 10.5, 52.0, 20.5],    // Івана Мазепи north verge east
    [-26.0, 18.0, -22.0, -2.0],  // 16-story tower east lawn path
    [8.0, 56.0, 2.0, 72.0],      // Полісся-Продукт south-west plaza
    [36.0, -21.0, 64.0, -7.0],   // Мазепи 4 courtyard mid path
    [60.0, 114.0, 84.0, 126.0],  // Central courtyard walkway
  ];

  walkerRoutes.forEach(([ax, az, bx, bz], idx) => {
    const isFemale = Math.random() < 0.48;
    const outerwear = isFemale
      ? pick(['coat', 'puffer', 'hoodie'])
      : pick(['hoodie', 'puffer', 'tracksuit', 'coat']);

    const propRoll = Math.random();
    const prop = isFemale
      ? propRoll < 0.35
        ? 'coffee'
        : propRoll < 0.65
          ? 'phone'
          : 'none'
      : propRoll < 0.35
        ? pick(['beer_bottle', 'beer_can'])
        : propRoll < 0.55
          ? 'phone'
          : 'none';

    const char = createPerson({
      gender: isFemale ? 'female' : 'male',
      topColor: pick(isFemale ? femaleTops : maleTops),
      bottomColor: pick(bottoms),
      hairColor: pick(hairColors),
      hatType: isFemale ? pick(['none', 'none', 'beanie']) : pick(['cap', 'beanie', 'none']),
      hatColor: pick([0x161820, 0x2c3648, 0xd8dce4, 0x5c202c]),
      hairStyle: isFemale ? pick(['long', 'ponytail', 'bob']) : 'short',
      outerwear,
      skirt: isFemale && outerwear !== 'puffer' && Math.random() < 0.35,
      scarfColor: pick(scarfColors),
      bagType: isFemale ? pick(['purse', 'none', 'backpack']) : pick(['none', 'backpack']),
      prop,
      hasCig: !isFemale ? Math.random() < 0.4 : Math.random() < 0.15,
    });

    const startT = (idx / walkerRoutes.length) % 1;
    const sx = ax + (bx - ax) * startT;
    const sz = az + (bz - az) * startT;
    const yaw = Math.atan2(bx - ax, bz - az);
    char.npc.position.set(sx, 0, sz);
    char.npc.rotation.y = yaw;
    group.add(char.npc);

    animatedWalkers.push({
      char,
      ax,
      az,
      bx,
      bz,
      goingToB: true,
      speed: 1.15 + Math.random() * 0.38,
      stridePhase: idx * 1.3,
      pos: new THREE.Vector3(sx, 0, sz),
    });
  });

  function update(dt, elapsedTime, beatPulse = 0, playerPos = null, vehicleColliders = []) {
    const safeDt = Math.min(dt, 0.08);

    // 1. Stateful Walking NPCs with Personal-Space Separation, Vehicle Yield & Building Collision
    for (let i = 0; i < animatedWalkers.length; i++) {
      const w = animatedWalkers[i];
      const tx = w.goingToB ? w.bx : w.ax;
      const tz = w.goingToB ? w.bz : w.az;

      let dx = tx - w.pos.x;
      let dz = tz - w.pos.z;
      const distToTarget = Math.hypot(dx, dz);

      if (distToTarget < 0.85) {
        w.goingToB = !w.goingToB;
      } else if (distToTarget > 0.01) {
        dx /= distToTarget;
        dz /= distToTarget;
      }

      // Personal-space separation from other walkers
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < animatedWalkers.length; j++) {
        if (i === j) continue;
        const o = animatedWalkers[j];
        const ox = w.pos.x - o.pos.x;
        const oz = w.pos.z - o.pos.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 1.35) {
          const push = (1.35 - od) * 1.8;
          sepX += (ox / od) * push;
          sepZ += (oz / od) * push;
        }
      }

      // Separation from fixed characters (Дімон, Сєрий, Вася, Аліна)
      for (const fp of fixedPeople) {
        const ox = w.pos.x - fp.x;
        const oz = w.pos.z - fp.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 1.3) {
          const push = (1.3 - od) * 1.8;
          sepX += (ox / od) * push;
          sepZ += (oz / od) * push;
        }
      }

      // Sidestep around the player when walking nearby
      if (playerPos && playerPos.y < 3.5) {
        const px = w.pos.x - playerPos.x;
        const pz = w.pos.z - playerPos.z;
        const pd = Math.hypot(px, pz);
        if (pd > 0.01 && pd < 1.35) {
          const push = (1.35 - pd) * 2.2;
          sepX += (px / pd) * push;
          sepZ += (pz / pd) * push;
        }
      }

      // Pause / steer away if a car is right in front
      let speedFactor = 1.0;
      for (const vc of vehicleColliders) {
        const vx = w.pos.x - vc.x;
        const vz = w.pos.z - vc.z;
        const vd = Math.hypot(vx, vz);
        if (vd < vc.radius + 2.6) {
          speedFactor = vd < vc.radius + 1.2 ? 0.0 : 0.45;
          if (vd > 0.01) {
            const push = (vc.radius + 2.6 - vd) * 1.5;
            sepX += (vx / vd) * push;
            sepZ += (vz / vd) * push;
          }
        }
      }

      let moveX = dx + sepX;
      let moveZ = dz + sepZ;
      const moveLen = Math.hypot(moveX, moveZ);
      if (moveLen > 0.01) {
        moveX /= moveLen;
        moveZ /= moveLen;
      }

      const actualSpeed = w.speed * speedFactor;
      const prevX = w.pos.x;
      const prevZ = w.pos.z;
      w.pos.x += moveX * actualSpeed * safeDt;
      w.pos.z += moveZ * actualSpeed * safeDt;

      // Resolve against buildings, kiosks, props, and cars
      resolveCollisionXZ(w.pos, 0.42, vehicleColliders);

      const movedDist = Math.hypot(w.pos.x - prevX, w.pos.z - prevZ);
      const effSpeed = safeDt > 0 ? Math.min(w.speed, movedDist / safeDt) : 0;

      w.char.npc.position.set(w.pos.x, 0, w.pos.z);
      if (moveLen > 0.05 && actualSpeed > 0.1) {
        const targetYaw = Math.atan2(moveX, moveZ);
        w.char.npc.rotation.y = lerpAngle(w.char.npc.rotation.y, targetYaw, Math.min(1, safeDt * 6.5));
      }

      // Natural walk cycle scaled by actual speed (stops swinging legs when waiting)
      const strideAmp = (effSpeed / w.speed) * 0.48;
      w.stridePhase += effSpeed * 4.8 * safeDt;
      const stride = Math.sin(w.stridePhase) * strideAmp;
      w.char.leftLeg.rotation.x = stride;
      w.char.rightLeg.rotation.x = -stride;
      w.char.leftArm.rotation.x = -stride * 0.65;
      if (!w.char.hasRightProp) {
        w.char.rightArm.rotation.x = stride * 0.65;
      }
    }

    // 2. ASX buddies nod their heads in rhythm with the rap beat
    for (const buddy of beatListeners) {
      buddy.headGroup.rotation.x = beatPulse * 0.24;
    }

    // 3. Cigarette embers & rising smoke wisps
    for (const ce of cigEmbers) {
      const drag = 0.55 + 0.45 * Math.sin(elapsedTime * 2.2 + ce.phase);
      ce.emberMat.color.setRGB(1.0, 0.28 + drag * 0.25, 0.08);
      ce.emberHalo.material.opacity = 0.35 + drag * 0.55;
    }

    for (const sm of smokeItems) {
      const u = (elapsedTime * 0.48 + sm.phase) % 1.0;
      sm.puff.position.set(
        sm.origin.x + Math.sin(elapsedTime * 2.5 + sm.phase) * 0.04,
        sm.origin.y + u * 0.45,
        sm.origin.z + u * 0.06
      );
      sm.puff.scale.setScalar(0.6 + u * 1.4);
      sm.puff.material.opacity = (1 - u) * 0.28;
    }
  }

  return { group, update };
}
