import * as THREE from 'three';
import {
  extrudePolygon,
  getPolygonEdges,
  getPolygonCenter,
} from '../geometryUtils.js';
import {
  createTsarkhlibSignTexture,
  createBillboardTexture,
  createBochkaSignTexture,
  createGlowSpriteTexture,
} from '../textures.js';

/**
 * Illuminated SE Corner Kiosks ("BOCHKA-SHOP", "Пиріжковий рай / Цархліб", 2 adjacent kiosks),
 * 3 glowing green payment terminals, glowing ice-cream freezer, and floodlit ОЛДІ 649.- billboard.
 */
export function createHeroKiosks(kioskBuildings) {
  const group = new THREE.Group();
  group.name = 'HeroKiosks';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  const cyanTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e55b8,
    emissive: 0x2de6ff,
    emissiveIntensity: 0.65,
    roughness: 0.45,
  });
  const redTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcf2922,
    emissive: 0xff2b2b,
    emissiveIntensity: 0.45,
    roughness: 0.55,
  });
  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xdfe2e6, roughness: 0.72 });
  const blueWallMat = new THREE.MeshStandardMaterial({ color: 0x163d82, roughness: 0.68 });
  const greyWallMat = new THREE.MeshStandardMaterial({ color: 0x8e95a2, roughness: 0.75 });

  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb348,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const cyanGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9ef6ff,
    emissive: 0x3ae2ff,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const tsarkhlibTex = createTsarkhlibSignTexture();
  const tsarkhlibMat = new THREE.MeshStandardMaterial({
    map: tsarkhlibTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tsarkhlibTex,
    emissiveIntensity: 0.5,
    roughness: 0.6,
  });

  const bochkaTex = createBochkaSignTexture();
  const bochkaSignMat = new THREE.MeshStandardMaterial({
    map: bochkaTex,
    emissive: new THREE.Color(0x63f5ff),
    emissiveMap: bochkaTex,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });

  for (const b of kioskBuildings) {
    const h = 2.85;
    const isBlueBochka = b.id === 793184472;
    const isTsarkhlibFront = b.id === 793184473;
    const wallMat = isBlueBochka ? blueWallMat : isTsarkhlibFront ? whiteWallMat : greyWallMat;

    const body = new THREE.Mesh(extrudePolygon(b.outer, h), wallMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roofTrim = new THREE.Mesh(
      extrudePolygon(b.outer, 0.28, { yBottom: h }),
      isBlueBochka ? cyanTrimMat : redTrimMat
    );
    roofTrim.scale.set(1.02, 1, 1.02);
    const [cx, cz] = getPolygonCenter(b.outer);
    roofTrim.position.set(-cx * 0.02, 0, -cz * 0.02);
    roofTrim.castShadow = true;
    group.add(roofTrim);

    // Kiosk soft overhead glow sprite
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: isBlueBochka ? 0x3ef2ff : isTsarkhlibFront ? 0xffbb55 : 0xff4f6d,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    halo.position.set(cx, 3.3, cz);
    halo.scale.set(7.5, 7.5, 1);
    group.add(halo);

    const edges = getPolygonEdges(b.outer);
    for (const edge of edges) {
      if (edge.len < 2.2) continue;
      const mx = (edge.p0[0] + edge.p1[0]) * 0.5 + edge.nx * 0.06;
      const mz = (edge.p0[1] + edge.p1[1]) * 0.5 + edge.nz * 0.06;
      const facesStreet = edge.nx < -0.25 || edge.nz < -0.25;

      if (isTsarkhlibFront && facesStreet && edge.nx < -0.4) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(edge.len * 0.88, 2.1), tsarkhlibMat);
        sign.position.set(mx, 1.45, mz);
        sign.rotation.y = edge.yaw;
        group.add(sign);
      } else if (facesStreet) {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(edge.len * 0.56, 1.12),
          isBlueBochka ? cyanGlassMat : warmGlassMat
        );
        win.position.set(mx, 1.52, mz);
        win.rotation.y = edge.yaw;
        group.add(win);

        if (isBlueBochka) {
          const fascia = new THREE.Mesh(new THREE.PlaneGeometry(edge.len * 0.82, 0.55), bochkaSignMat);
          fascia.position.set(mx + edge.nx * 0.02, 2.52, mz + edge.nz * 0.02);
          fascia.rotation.y = edge.yaw;
          group.add(fascia);
        }
      }
    }
  }

  // Blue-and-white glowing ice-cream freezer chest outside Цархліб
  const freezer = new THREE.Group();
  freezer.position.set(17.5, 0, 26.2);
  freezer.rotation.y = -0.45;
  const fBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.88, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x1a5ab8, roughness: 0.55 })
  );
  fBody.position.y = 0.44;
  fBody.castShadow = true;
  const fLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.1, 0.74),
    new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      emissive: 0x52d8ff,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  fLid.position.y = 0.92;
  freezer.add(fBody, fLid);
  group.add(freezer);

  // 3 freestanding green self-service payment terminals with bright glowing cyan screens
  const termMat = new THREE.MeshStandardMaterial({ color: 0x1a743a, roughness: 0.5 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x6ef7ff });
  for (let i = 0; i < 3; i++) {
    const term = new THREE.Group();
    term.position.set(17.6 + i * 0.78, 0, 31.2 + i * 0.45);
    term.rotation.y = -0.75;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.52, 0.44), termMat);
    body.position.y = 0.76;
    body.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.34), screenMat);
    screen.position.set(0, 1.15, 0.225);
    const sHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0x4ef4ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    sHalo.position.set(0, 1.15, 0.28);
    sHalo.scale.set(1.4, 1.4, 1);
    term.add(body, screen, sHalo);
    group.add(term);
  }

  // Tall single-green-post floodlit ОЛДІ 649.- billboard
  const billboard = new THREE.Group();
  billboard.position.set(11.4, 0, 25.8);
  billboard.rotation.y = -0.45;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.42, 1.7),
    new THREE.MeshStandardMaterial({ color: 0x6f7480, roughness: 0.9 })
  );
  plinth.position.y = 0.21;
  billboard.add(plinth);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 4.1, 10),
    new THREE.MeshStandardMaterial({ color: 0x1a5c32, roughness: 0.7 })
  );
  post.position.y = 2.4;
  post.castShadow = true;
  billboard.add(post);

  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(6.1, 3.05, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.75 })
  );
  boardFrame.position.y = 5.4;
  boardFrame.castShadow = true;
  billboard.add(boardFrame);

  const adTex = createBillboardTexture();
  const adMat = new THREE.MeshStandardMaterial({
    map: adTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: adTex,
    emissiveIntensity: 0.72,
    roughness: 0.45,
  });
  const adFront = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 2.88), adMat);
  adFront.position.set(0, 5.4, 0.12);
  const adBack = adFront.clone();
  adBack.position.z = -0.12;
  adBack.rotation.y = Math.PI;
  billboard.add(adFront, adBack);

  // Two floodlight arms above the billboard
  const floodMat = new THREE.MeshStandardMaterial({ color: 0x2e3238, roughness: 0.6 });
  for (const fx of [-1.7, 1.7]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.9), floodMat);
    arm.position.set(fx, 7.0, 0.45);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.1, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xfff7dc })
    );
    bulb.position.set(fx, 6.96, 0.88);
    const fHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0xfff0c2,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    fHalo.position.set(fx, 6.95, 0.92);
    fHalo.scale.set(2.4, 2.4, 1);
    billboard.add(arm, bulb, fHalo);
  }

  group.add(billboard);

  return group;
}
