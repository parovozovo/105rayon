import * as THREE from 'three';
import { createGlowSpriteTexture } from './textures.js';

/**
 * Stylized animated local neighborhood guys ("тіпочки з района"):
 * - 10 walking NPCs patrolling sidewalks, courtyards, and the Lyceum 34 underpass
 * - 4 chilling NPCs (2 nodding to the rap beat beside the white Mitsubishi ASX,
 *   1 squatting "на корточках" near the kiosks, 1 smoking by the bus stop)
 * - Beer bottles/cans ("півас") and glowing cigarettes ("сіжки") with rising smoke puffs
 */
export function createNeighborhoodNPCs() {
  const group = new THREE.Group();
  group.name = 'NeighborhoodNPCs';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  // Shared geometries & base materials
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0b394, roughness: 0.78 });
  const sneakerMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.8 });
  const beerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a2c,
    roughness: 0.2,
    metalness: 0.15,
  });
  const beerCanMat = new THREE.MeshStandardMaterial({
    color: 0xd9a828,
    roughness: 0.35,
    metalness: 0.75,
  });
  const cigPaperMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.85 });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xc8d2e6,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const legGeo = new THREE.BoxGeometry(0.16, 0.78, 0.17);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.1, 0.26);
  const armGeo = new THREE.BoxGeometry(0.13, 0.58, 0.14);
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.62, 0.24);
  const headGeo = new THREE.SphereGeometry(0.135, 10, 8);

  const animatedWalkers = [];
  const beatListeners = [];
  const smokeItems = [];
  const cigEmbers = [];

  function createTipochok({
    jacketColor = 0x202636,
    pantsColor = 0x161922,
    hasStripes = true,
    hatType = 'beanie', // 'beanie' | 'cap' | 'none'
    hasBeer = false,
    beerType = 'bottle', // 'bottle' | 'can'
    hasCig = false,
    squat = false,
  } = {}) {
    const npc = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });

    const bodyRoot = new THREE.Group();
    npc.add(bodyRoot);

    // Legs (pivoted at hip y = 0.82)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.11, 0.82, 0);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.39;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(shoeGeo, sneakerMat);
    lShoe.position.set(0, -0.77, 0.04);
    leftLeg.add(lLegMesh, lShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.11, 0.82, 0);
    const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rLegMesh.position.y = -0.39;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(shoeGeo, sneakerMat);
    rShoe.position.set(0, -0.77, 0.04);
    rightLeg.add(rLegMesh, rShoe);

    if (hasStripes) {
      const stripeGeo = new THREE.BoxGeometry(0.03, 0.7, 0.04);
      const ls = new THREE.Mesh(stripeGeo, stripeMat);
      ls.position.set(-0.085, -0.38, 0);
      const rs = new THREE.Mesh(stripeGeo, stripeMat);
      rs.position.set(0.085, -0.38, 0);
      leftLeg.add(ls);
      rightLeg.add(rs);
    }

    bodyRoot.add(leftLeg, rightLeg);

    // Torso
    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    torso.position.y = 1.13;
    torso.castShadow = true;
    bodyRoot.add(torso);

    // Arms (pivoted at shoulder y = 1.40)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.28, 1.4, 0);
    const lArmMesh = new THREE.Mesh(armGeo, jacketMat);
    lArmMesh.position.y = -0.26;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), skinMat);
    lHand.position.y = -0.57;
    leftArm.add(lArmMesh, lHand);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.28, 1.4, 0);
    const rArmMesh = new THREE.Mesh(armGeo, jacketMat);
    rArmMesh.position.y = -0.26;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), skinMat);
    rHand.position.y = -0.57;
    rightArm.add(rArmMesh, rHand);

    if (hasStripes) {
      const aStripeGeo = new THREE.BoxGeometry(0.025, 0.5, 0.04);
      const las = new THREE.Mesh(aStripeGeo, stripeMat);
      las.position.set(-0.068, -0.25, 0);
      const ras = new THREE.Mesh(aStripeGeo, stripeMat);
      ras.position.set(0.068, -0.25, 0);
      leftArm.add(las);
      rightArm.add(ras);
    }

    if (hasBeer) {
      // Hold arm slightly forward with a beer bottle or can
      rightArm.rotation.x = -0.68;
      if (beerType === 'bottle') {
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
    }

    bodyRoot.add(leftArm, rightArm);

    // Head + Hat
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.56, 0);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headGroup.add(headMesh);

    if (hatType === 'beanie') {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.144, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        capMat
      );
      beanie.position.y = 0.02;
      headGroup.add(beanie);
    } else if (hatType === 'cap') {
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.142, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
        capMat
      );
      crown.position.y = 0.02;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.14), capMat);
      visor.position.set(0, 0.04, 0.14);
      headGroup.add(crown, visor);
    }

    // Glowing Cigarette ("сіжка в роті") + rising smoke wisps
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

    // Squatting pose ("на корточках")
    if (squat) {
      bodyRoot.position.y = -0.44;
      torso.rotation.x = 0.22;
      headGroup.position.z = 0.14;
      leftLeg.rotation.x = -1.15;
      rightLeg.rotation.x = -1.15;
      leftLeg.rotation.z = 0.18;
      rightLeg.rotation.z = -0.18;
      leftArm.rotation.x = -0.55;
      if (!hasBeer) rightArm.rotation.x = -0.55;
    }

    return { npc, leftLeg, rightLeg, leftArm, rightArm, headGroup, hasBeer };
  }

  // --- 10 Walking Guys Patrolling Sidewalks, Courtyards & School Underpass ---
  const walkerSpecs = [
    { a: [14.5, 22.0], b: [30.5, 31.5], speed: 1.35, jacket: 0x1e2538, stripes: true, hat: 'cap', beer: true, cig: true },
    { a: [12.5, 42.5], b: [5.5, 58.5], speed: 1.25, jacket: 0x2c3e55, stripes: false, hat: 'beanie', beer: true, cig: false },
    { a: [14.0, -3.5], b: [54.0, 16.5], speed: 1.45, jacket: 0x191c26, stripes: true, hat: 'none', beer: false, cig: true },
    { a: [26.0, -24.5], b: [72.0, -2.5], speed: 1.3, jacket: 0x3b283c, stripes: false, hat: 'beanie', beer: true, cig: false },
    { a: [-13.0, -8.0], b: [-18.0, 18.0], speed: 1.4, jacket: 0x223834, stripes: true, hat: 'cap', beer: false, cig: true },
    { a: [-12.0, 38.0], b: [-17.5, 55.0], speed: 1.2, jacket: 0x1f222c, stripes: true, hat: 'beanie', beer: true, cig: true },
    { a: [-71.5, 126.0], b: [-68.5, 141.0], speed: 1.15, jacket: 0x3f2d28, stripes: false, hat: 'none', beer: true, cig: false },
    { a: [76.0, 122.0], b: [96.0, 134.0], speed: 1.35, jacket: 0x252c44, stripes: true, hat: 'cap', beer: false, cig: true },
    { a: [-15.5, -124.5], b: [-5.5, -118.5], speed: 1.25, jacket: 0x2a3340, stripes: false, hat: 'beanie', beer: true, cig: false }, // walks under Lyceum 34 pillars!
    { a: [28.0, 17.5], b: [48.0, 27.5], speed: 1.3, jacket: 0x1c202a, stripes: true, hat: 'cap', beer: false, cig: true },
  ];

  walkerSpecs.forEach((spec, idx) => {
    const char = createTipochok({
      jacketColor: spec.jacket,
      hasStripes: spec.stripes,
      hatType: spec.hat,
      hasBeer: spec.beer,
      beerType: idx % 2 === 0 ? 'bottle' : 'can',
      hasCig: spec.cig,
    });
    group.add(char.npc);
    const dist = Math.hypot(spec.b[0] - spec.a[0], spec.b[1] - spec.a[1]);
    animatedWalkers.push({
      char,
      ax: spec.a[0],
      az: spec.a[1],
      bx: spec.b[0],
      bz: spec.b[1],
      duration: dist / spec.speed,
      offset: idx * 3.7,
    });
  });

  // --- 4 Hanging-Out / Chilling Guys ---
  // 2 guys chilling right beside the white Mitsubishi ASX nodding to the rap beat!
  const asxBuddy1 = createTipochok({
    jacketColor: 0x1b202e,
    hasStripes: true,
    hatType: 'cap',
    hasBeer: true,
    beerType: 'bottle',
    hasCig: false,
  });
  asxBuddy1.npc.position.set(8.4, 0, 49.0);
  asxBuddy1.npc.rotation.y = 1.25;
  group.add(asxBuddy1.npc);
  beatListeners.push(asxBuddy1);

  const asxBuddy2 = createTipochok({
    jacketColor: 0x352b3f,
    hasStripes: false,
    hatType: 'beanie',
    hasBeer: false,
    hasCig: true,
  });
  asxBuddy2.npc.position.set(9.0, 0, 52.2);
  asxBuddy2.npc.rotation.y = 2.05;
  group.add(asxBuddy2.npc);
  beatListeners.push(asxBuddy2);

  // 1 guy squatting "на корточках" with beer & cigarette near the kiosks
  const squatGuy = createTipochok({
    jacketColor: 0x181c26,
    hasStripes: true,
    hatType: 'beanie',
    hasBeer: true,
    beerType: 'bottle',
    hasCig: true,
    squat: true,
  });
  squatGuy.npc.position.set(19.2, 0, 29.8);
  squatGuy.npc.rotation.y = -0.6;
  group.add(squatGuy.npc);

  // 1 guy smoking at the bus stop
  const stopGuy = createTipochok({
    jacketColor: 0x263242,
    hasStripes: false,
    hatType: 'cap',
    hasBeer: false,
    hasCig: true,
  });
  stopGuy.npc.position.set(-12.6, 0, 45.2);
  stopGuy.npc.rotation.y = -1.1;
  group.add(stopGuy.npc);

  function update(elapsedTime, beatPulse = 0) {
    // Update walking patrols
    for (const w of animatedWalkers) {
      const cycle = (elapsedTime + w.offset) % (w.duration * 2);
      const forward = cycle < w.duration;
      const t = forward ? cycle / w.duration : 1 - (cycle - w.duration) / w.duration;

      const x = w.ax + (w.bx - w.ax) * t;
      const z = w.az + (w.bz - w.az) * t;
      const dx = forward ? w.bx - w.ax : w.ax - w.bx;
      const dz = forward ? w.bz - w.az : w.az - w.bz;

      w.char.npc.position.set(x, 0, z);
      w.char.npc.rotation.y = Math.atan2(dx, dz);

      const stride = Math.sin(elapsedTime * 6.4 + w.offset) * 0.48;
      w.char.leftLeg.rotation.x = stride;
      w.char.rightLeg.rotation.x = -stride;
      w.char.leftArm.rotation.x = -stride * 0.65;
      if (!w.char.hasBeer) {
        w.char.rightArm.rotation.x = stride * 0.65;
      }
    }

    // ASX buddies nod their heads in rhythm with the rap beat!
    for (const buddy of beatListeners) {
      buddy.headGroup.rotation.x = beatPulse * 0.24;
    }

    // Pulse cigarette embers and float rising smoke puffs
    for (const ce of cigEmbers) {
      const drag = 0.55 + 0.45 * Math.sin(elapsedTime * 2.2 + ce.phase);
      ce.emberMat.color.setRGB(1.0, 0.28 + drag * 0.25, 0.08);
      ce.emberHalo.material.opacity = 0.35 + drag * 0.55;
    }

    for (const sm of smokeItems) {
      const u = ((elapsedTime * 0.48 + sm.phase) % 1.0);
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
