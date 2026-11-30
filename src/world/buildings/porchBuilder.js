import * as THREE from 'three';
import { createPorchNumberTexture } from '../textures.js';

const cachedPlaqueMats = new Map();

function getPlaqueMaterial(num) {
  if (!cachedPlaqueMats.has(num)) {
    const tex = createPorchNumberTexture(num);
    cachedPlaqueMats.set(
      num,
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0x9bd8ff),
        emissiveIntensity: 0.9,
        roughness: 0.45,
      })
    );
  }
  return cachedPlaqueMats.get(num);
}

/**
 * Detailed illuminated Ukrainian apartment entrance ("під'їзд"):
 * silicate-brick vestibule, concrete canopy, steps + metal handrail, heavy metal door,
 * glowing intercom keypad ("домофон"), illuminated entrance plaque ("ПІД'ЇЗД N"),
 * ceiling lamp + additive glow halo, wooden bench ("лавочка"), trash bin, and low fence.
 */
export function createDetailedPorch({
  entranceNumber = 1,
  brickMat,
  concreteMat,
  darkMetalMat,
  winMat,
  woodMat,
  glowTexture,
  lampTint = 0xffb85c,
  withBench = true,
} = {}) {
  const porch = new THREE.Group();

  // Silicate-brick vestibule
  const vest = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.45, 2.0), brickMat);
  vest.position.set(0, 1.725, 1.0);
  vest.castShadow = true;
  vest.receiveShadow = true;
  porch.add(vest);

  // Overhanging concrete canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 2.55), concreteMat);
  canopy.position.set(0, 3.57, 1.24);
  canopy.castShadow = true;
  porch.add(canopy);

  // Two grated vestibule windows
  for (const wx of [-1.25, -0.1]) {
    const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.12), winMat);
    wMesh.position.set(wx, 2.02, 2.02);
    porch.add(wMesh);

    for (let bx = -0.3; bx <= 0.3; bx += 0.3) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.12, 0.025), darkMetalMat);
      bar.position.set(wx + bx, 2.02, 2.04);
      porch.add(bar);
    }
  }

  // Metal entrance door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.15, 0.08), darkMetalMat);
  door.position.set(1.25, 1.42, 2.02);
  porch.add(door);

  // Glowing intercom ("домофон") keypad beside door
  const intercom = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.24, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.5 })
  );
  intercom.position.set(0.62, 1.48, 2.04);
  const intercomLed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.06, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x3cff6e })
  );
  intercomLed.position.set(0.62, 1.54, 2.07);
  porch.add(intercom, intercomLed);

  // Illuminated entrance number plaque above door
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.28),
    getPlaqueMaterial(entranceNumber)
  );
  plaque.position.set(1.25, 2.74, 2.03);
  porch.add(plaque);

  // Glowing ceiling lamp under canopy + soft additive glow sprite
  const lampBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.22),
    new THREE.MeshBasicMaterial({ color: lampTint })
  );
  lampBulb.position.set(1.25, 3.42, 2.22);
  porch.add(lampBulb);

  if (glowTexture) {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: lampTint,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    halo.position.set(1.25, 3.32, 2.28);
    halo.scale.set(2.8, 2.8, 1);
    porch.add(halo);
  }

  // 3 Concrete steps + metal handrail
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.13, 0.34),
      concreteMat
    );
    step.position.set(1.25, 0.065 + (2 - s) * 0.12, 2.2 + s * 0.34);
    step.receiveShadow = true;
    porch.add(step);
  }

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.85, 1.05), darkMetalMat);
  rail.position.set(1.98, 0.75, 2.52);
  porch.add(rail);

  // Low wrought-iron garden fence flanking the left of porch
  const fenceTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 0.04), darkMetalMat);
  fenceTop.position.set(-2.9, 0.5, 2.15);
  porch.add(fenceTop);
  for (let fx = -4.5; fx <= -1.3; fx += 0.8) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.04), darkMetalMat);
    post.position.set(fx, 0.26, 2.15);
    porch.add(post);
  }

  // Courtyard wooden bench ("лавочка") & small metal trash bin ("урна")
  if (withBench) {
    const bench = new THREE.Group();
    bench.position.set(-1.35, 0, 2.62);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.42), woodMat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 0.06), woodMat);
    back.position.set(0, 0.72, -0.18);
    back.rotation.x = -0.14;
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.4), darkMetalMat);
    leg1.position.set(-0.62, 0.225, 0);
    const leg2 = leg1.clone();
    leg2.position.x = 0.62;
    bench.add(seat, back, leg1, leg2);
    porch.add(bench);

    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.52, 8), darkMetalMat);
    urn.position.set(-0.35, 0.26, 2.55);
    porch.add(urn);
  }

  return porch;
}
