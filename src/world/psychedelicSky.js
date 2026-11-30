import * as THREE from 'three';
import { createGlowSpriteTexture } from './textures.js';

/**
 * Breathing cosmic aurora sky dome, surreal pastel-violet moon with dual halo,
 * and 950 floating 3D bioluminescent spores for Quest 2 (zero EffectComposer overhead).
 */
export function createPsychedelicAtmosphere() {
  const group = new THREE.Group();
  group.name = 'PsychedelicAtmosphere';

  // --- 1. Custom GLSL Aurora Sky Dome ---
  const skyUniforms = {
    uTime: { value: 0 },
    uTrip: { value: 1.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTrip;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Deep midnight indigo zenith -> ultraviolet magenta horizon
        vec3 zenith = vec3(0.025, 0.008, 0.08);
        vec3 midSky = vec3(0.08, 0.025, 0.22);
        vec3 horizon = mix(vec3(0.14, 0.05, 0.28), vec3(0.24, 0.06, 0.36), uTrip);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.32, h));
        col = mix(col, zenith, smoothstep(0.28, 0.88, h));

        // Animated psychedelic aurora ribbons
        float t = uTime * 0.18;
        float n1 = noise(vec3(d.x * 3.2 + t, d.z * 3.2 - t * 0.7, d.y * 2.4 + t * 0.3));
        float n2 = noise(vec3(d.x * 5.8 - t * 1.1, d.z * 5.4 + t * 0.8, d.y * 4.2));
        float wave = sin(d.x * 4.5 + d.z * 3.5 + n1 * 4.2 + t * 2.0);
        float ribbon = smoothstep(0.15, 0.92, wave * 0.5 + 0.5) * smoothstep(0.02, 0.28, h) * (1.0 - smoothstep(0.55, 0.95, h));

        vec3 auroraCyan = vec3(0.12, 0.95, 0.88);
        vec3 auroraMag = vec3(0.96, 0.22, 0.78);
        vec3 auroraViolet = vec3(0.55, 0.25, 1.0);
        vec3 auroraCol = mix(auroraViolet, auroraCyan, smoothstep(0.3, 0.75, n1));
        auroraCol = mix(auroraCol, auroraMag, smoothstep(0.42, 0.82, n2));

        col += auroraCol * ribbon * (0.28 + 0.45 * uTrip);

        // Subtle horizon neon haze band
        float horizGlow = exp(-abs(d.y) * 9.5);
        col += vec3(0.32, 0.08, 0.42) * horizGlow * (0.3 + 0.35 * uTrip);

        // Twinkling procedural starfield in upper sky (round soft pinpoints)
        vec3 starGrid = d * 175.0;
        vec3 starCell = floor(starGrid);
        float starVal = hash(starCell);
        if (starVal > 0.986 && h > 0.08) {
          vec3 cellCenter = starCell + vec3(0.5);
          float distToStar = length(starGrid - cellCenter);
          float dotMask = smoothstep(0.32, 0.05, distToStar);
          float twinkle = 0.55 + 0.45 * sin(uTime * 2.5 + starVal * 100.0);
          col += vec3(0.88, 0.94, 1.0) * dotMask * twinkle * smoothstep(0.08, 0.32, h);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(470, 32, 24), skyMat);
  group.add(skyDome);

  // --- 2. Surreal Luminous Moon Behind the 16-Story Tower ---
  const moonPos = new THREE.Vector3(-170, 128, -95);
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(11.5, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xf4dcff, fog: false })
  );
  moonMesh.position.copy(moonPos);
  group.add(moonMesh);

  const haloViolet = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowSpriteTexture('#c97cff'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      fog: false,
    })
  );
  haloViolet.position.copy(moonPos);
  haloViolet.scale.set(90, 90, 1);
  group.add(haloViolet);

  const haloCyan = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowSpriteTexture('#5bf6ff'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: false,
    })
  );
  haloCyan.position.copy(moonPos);
  haloCyan.scale.set(140, 140, 1);
  group.add(haloCyan);

  // --- 3. Floating 3D Bioluminescent Spores / Fireflies ---
  const sporeCount = 950;
  const positions = new Float32Array(sporeCount * 3);
  const phases = new Float32Array(sporeCount);
  const colors = new Float32Array(sporeCount * 3);
  const sizes = new Float32Array(sporeCount);

  const palette = [
    new THREE.Color('#3af5ff'), // electric cyan
    new THREE.Color('#ff49db'), // neon magenta
    new THREE.Color('#b6ff4d'), // acid lime
    new THREE.Color('#9e6eff'), // ultraviolet
    new THREE.Color('#ffba49'), // warm spore amber
  ];

  let s = 42421;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < sporeCount; i++) {
    // Cluster 60% around central neighborhood, 40% wider
    const tight = rand() < 0.62;
    const rx = tight ? -90 + rand() * 210 : -170 + rand() * 380;
    const rz = tight ? -110 + rand() * 230 : -180 + rand() * 380;
    const ry = 0.7 + Math.pow(rand(), 1.4) * 38;

    positions[i * 3] = rx;
    positions[i * 3 + 1] = ry;
    positions[i * 3 + 2] = rz;
    phases[i] = rand() * Math.PI * 2;
    sizes[i] = 18 + rand() * 34;

    const c = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  sporeGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  sporeGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  sporeGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const sporeUniforms = {
    uTime: { value: 0 },
    uTrip: { value: 1.0 },
  };

  const sporeMat = new THREE.ShaderMaterial({
    uniforms: sporeUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTrip;
      attribute float aPhase;
      attribute vec3 aColor;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float t = uTime * 0.55 + aPhase;
        p.x += sin(t * 0.9) * 1.4;
        p.z += cos(t * 0.75) * 1.4;
        p.y += sin(t * 1.3) * 0.85;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * (14.0 / max(4.0, -mvPosition.z)) * (0.75 + 0.45 * uTrip);
        vColor = aColor;
        vAlpha = (0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.8 + aPhase * 3.0))) * (0.45 + 0.55 * uTrip);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, soft * vAlpha);
      }
    `,
  });

  const spores = new THREE.Points(sporeGeo, sporeMat);
  group.add(spores);

  // --- 4. Animated Shooting Stars Across Upper Sky ---
  const meteors = [];
  for (let i = 0; i < 2; i++) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(14, 4, 0),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: i === 0 ? 0x70f8ff : 0xff70e8,
      transparent: true,
      opacity: 0,
    });
    const line = new THREE.Line(lineGeo, mat);
    group.add(line);
    meteors.push({ line, mat, offset: i * 4.7 });
  }

  function update(elapsedTime, tripIntensity = 1.0) {
    skyUniforms.uTime.value = elapsedTime;
    skyUniforms.uTrip.value = tripIntensity;
    sporeUniforms.uTime.value = elapsedTime;
    sporeUniforms.uTrip.value = tripIntensity;
    haloViolet.material.opacity = 0.4 + 0.3 * tripIntensity;
    haloCyan.material.opacity = 0.2 + 0.22 * tripIntensity;

    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      const cycle = (elapsedTime + m.offset) % 9.0;
      if (cycle < 1.15) {
        const p = cycle / 1.15;
        const startX = i === 0 ? -180 : 120;
        const startZ = i === 0 ? -160 : -180;
        const dir = i === 0 ? 1 : -1;
        m.line.position.set(
          startX + dir * p * 210,
          145 - p * 48,
          startZ + p * 75
        );
        m.line.rotation.y = i === 0 ? -0.35 : 2.75;
        m.mat.opacity = Math.sin(p * Math.PI) * 0.95;
      } else {
        m.mat.opacity = 0;
      }
    }
  }

  return { group, update };
}
