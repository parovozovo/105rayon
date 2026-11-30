import * as THREE from 'three';
import { extrudePolygon, getPolygonEdges } from '../geometryUtils.js';
import {
  createSchoolFacadeTexture,
  createSchoolSignTexture,
  createWindowTexture,
  createGlowSpriteTexture,
} from '../textures.js';

/**
 * Detailed Lyceum No. 34 compound:
 * - New main 3-story courtyard building (3503418, вул. Івана Мазепи 18): grey/cream stucco + terracotta pilasters
 * - Old historic 3-story west building (336633234, вул. Івана Мазепи 22): warm peach-cream classic stucco + dark sloped cornice
 * - Walkable elevated bridge gallery on concrete pillars ("прохід ПІД корпусом на бетонних опорах")
 * - Neighboring 2/22 wing (260938181) and white/green perimeter school fence
 */
export function createHeroSchool34(schoolBuildings) {
  const group = new THREE.Group();
  group.name = 'HeroSchool34';

  const glowWhite = createGlowSpriteTexture('#ffffff');

  const newSchoolData = schoolBuildings.find((b) => b.id === 3503418);
  const oldSchoolData = schoolBuildings.find((b) => b.id === 336633234);
  const wing222Data = schoolBuildings.find((b) => b.id === 260938181);

  const newTex = createSchoolFacadeTexture(0.14, 0.09);
  const newWallMat = new THREE.MeshStandardMaterial({
    map: newTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: newTex,
    emissiveIntensity: 0.25,
    roughness: 0.88,
  });

  // Historic warm cream-ochre brick/stucco for old school wing
  const oldWallMat = new THREE.MeshStandardMaterial({
    color: 0xd6bfa2,
    roughness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x323640, roughness: 0.92 });
  const oldRoofMat = new THREE.MeshStandardMaterial({ color: 0x543632, roughness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa0b0, roughness: 0.86 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8d93a2, roughness: 0.88 });

  const schoolSignTex = createSchoolSignTexture();
  const schoolSignMat = new THREE.MeshStandardMaterial({
    map: schoolSignTex,
    emissive: new THREE.Color(0xffe082),
    emissiveMap: schoolSignTex,
    emissiveIntensity: 0.78,
    roughness: 0.45,
  });

  const warmWinTex = createWindowTexture({ lit: true, style: 'pvc', tint: 'amber' });
  const warmWinMat = new THREE.MeshStandardMaterial({
    map: warmWinTex,
    emissive: new THREE.Color(0xffc96b),
    emissiveMap: warmWinTex,
    emissiveIntensity: 0.72,
    roughness: 0.4,
  });
  const darkWinMat = new THREE.MeshStandardMaterial({
    map: createWindowTexture({ lit: false, style: 'pvc' }),
    roughness: 0.35,
  });

  // 1. New Main Building (3503418)
  if (newSchoolData) {
    const h = 10.8;
    const body = new THREE.Mesh(
      extrudePolygon(newSchoolData.outer, h, { holes: newSchoolData.holes }),
      newWallMat
    );
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(
      extrudePolygon(newSchoolData.outer, 0.35, { holes: newSchoolData.holes, yBottom: h }),
      roofMat
    );
    group.add(roof);

    // Main front entrance portico with "ЛІЦЕЙ № 34" sign
    const frontEdge = getPolygonEdges(newSchoolData.outer).find((e) => e.len > 22 && e.nz > 0.4);
    if (frontEdge) {
      const mx = (frontEdge.p0[0] + frontEdge.p1[0]) * 0.5;
      const mz = (frontEdge.p0[1] + frontEdge.p1[1]) * 0.5;
      const portico = new THREE.Group();
      portico.position.set(mx, 0, mz);
      portico.rotation.y = frontEdge.yaw;

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 2.8), concreteMat);
      canopy.position.set(0, 3.8, 1.4);
      const steps = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 1.8), concreteMat);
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

  // 2. Old Historic West Building (336633234, Івана Мазепи 22)
  if (oldSchoolData) {
    const h = 10.2;
    const body = new THREE.Mesh(extrudePolygon(oldSchoolData.outer, h), oldWallMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Decorative overhanging cornice & sloped roof cap
    const cornice = new THREE.Mesh(
      extrudePolygon(oldSchoolData.outer, 0.32, { yBottom: h }),
      concreteMat
    );
    const roof = new THREE.Mesh(
      extrudePolygon(oldSchoolData.outer, 0.65, { yBottom: h + 0.32 }),
      oldRoofMat
    );
    group.add(cornice, roof);

    // Classic tall 3-story windows along the old building's outer edges
    const winGeo = new THREE.PlaneGeometry(1.45, 1.95);
    const edges = getPolygonEdges(oldSchoolData.outer);
    for (const edge of edges) {
      if (edge.len < 8) continue;
      const cols = Math.floor((edge.len - 2.4) / 3.4);
      for (let c = 0; c < cols; c++) {
        const t = (c + 0.5) / cols;
        const wx = edge.p0[0] + edge.dx * t + edge.nx * 0.08;
        const wz = edge.p0[1] + edge.dz * t + edge.nz * 0.08;
        for (let f = 0; f < 3; f++) {
          const isLit = (c + f) % 3 === 0;
          const win = new THREE.Mesh(winGeo, isLit ? warmWinMat : darkWinMat);
          win.position.set(wx, 1.85 + f * 3.15, wz);
          win.rotation.y = edge.yaw;
          group.add(win);
        }
      }
    }
  }

  // 3. Walkable Covered Passage UNDER Connecting Bridge on Concrete Pillars ("прохід під корпусом")
  // Spans the recessed courtyard gap between old building (336633234) and new building (3503418)
  const underpass = new THREE.Group();
  underpass.position.set(-10.8, 0, -121.5);
  underpass.rotation.y = -0.45; // aligned with school wing axis

  const bridgeW = 11.5;
  const bridgeD = 12.0;
  const clearanceH = 3.85;
  const upperH = 6.2;

  // Paved walkway slab underneath
  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW + 2.5, 0.08, bridgeD + 4.0),
    new THREE.MeshStandardMaterial({ color: 0x3b4052, roughness: 0.78 })
  );
  walkway.position.y = 0.04;
  walkway.receiveShadow = true;
  underpass.add(walkway);

  // Two neat rows of thick concrete pillars ("бетонні опори") supporting the upper floors
  for (const px of [-4.2, -1.4, 1.4, 4.2]) {
    for (const pz of [-4.6, 4.6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.58, clearanceH, 0.58), pillarMat);
      pillar.position.set(px, clearanceH * 0.5, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      underpass.add(pillar);
    }
  }

  // Elevated 2nd & 3rd floor gallery spanning over the pillars
  const bridgeSlab = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW, 0.35, bridgeD),
    concreteMat
  );
  bridgeSlab.position.y = clearanceH + 0.175;
  bridgeSlab.castShadow = true;
  underpass.add(bridgeSlab);

  const bridgeBody = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW, upperH, bridgeD),
    oldWallMat
  );
  bridgeBody.position.y = clearanceH + 0.35 + upperH * 0.5;
  bridgeBody.castShadow = true;
  underpass.add(bridgeBody);

  const bridgeRoof = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW + 0.3, 0.3, bridgeD + 0.3),
    roofMat
  );
  bridgeRoof.position.y = clearanceH + 0.35 + upperH + 0.15;
  underpass.add(bridgeRoof);

  // Lit corridor windows on both sides of the elevated bridge
  for (const side of [-1, 1]) {
    for (const wx of [-3.4, 0, 3.4]) {
      for (const wy of [clearanceH + 1.8, clearanceH + 4.6]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.6), warmWinMat);
        win.position.set(wx, wy, side * (bridgeD * 0.5 + 0.04));
        if (side < 0) win.rotation.y = Math.PI;
        underpass.add(win);
      }
    }
  }

  // Glowing underpass ceiling lights under the bridge so the passage is inviting at night
  for (const lx of [-2.4, 2.4]) {
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.1, 0.25),
      new THREE.MeshBasicMaterial({ color: 0x8ef5ff })
    );
    lamp.position.set(lx, clearanceH - 0.04, 0);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowWhite,
        color: 0x62f2ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    halo.position.set(lx, clearanceH - 0.35, 0);
    halo.scale.set(4.5, 4.5, 1);
    underpass.add(lamp, halo);
  }

  group.add(underpass);

  // 4. Neighboring 2/22 Wing (260938181)
  if (wing222Data) {
    const h = 7.4;
    const body = new THREE.Mesh(extrudePolygon(wing222Data.outer, h), oldWallMat);
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(extrudePolygon(wing222Data.outer, 0.3, { yBottom: h }), oldRoofMat);
    group.add(body, roof);
  }

  // 5. Perimeter White-and-Green School Fence along West/Street Edge
  const fenceGroup = new THREE.Group();
  fenceGroup.position.set(-28.0, 0, -112.0);
  fenceGroup.rotation.y = 0.46;
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0xd0d4de, roughness: 0.85 });
  const fenceRailMat = new THREE.MeshStandardMaterial({ color: 0x1d543a, roughness: 0.7 });

  for (let fx = -22; fx <= 22; fx += 3.2) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 0.24), fencePostMat);
    post.position.set(fx, 0.775, 0);
    fenceGroup.add(post);
    if (fx < 20) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.25, 0.05), fenceRailMat);
      panel.position.set(fx + 1.6, 0.72, 0);
      fenceGroup.add(panel);
    }
  }
  group.add(fenceGroup);

  return group;
}
