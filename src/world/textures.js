import * as THREE from 'three';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Light warm-gray weathered Soviet concrete panel slab texture with dark seams.
 * Represents 1x1 panel module when repeated across the facade.
 */
export function createPanelTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(1042);

  ctx.fillStyle = '#c8c8c0';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete mottling
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 18;
    const v = 185 + Math.floor((rand() - 0.5) * 28);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v - 5}, 0.12)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint vertical rain streaks
  for (let i = 0; i < 36; i++) {
    const x = rand() * size;
    const h = 40 + rand() * 140;
    const y = rand() * (size - h);
    ctx.fillStyle = 'rgba(70, 72, 68, 0.06)';
    ctx.fillRect(x, y, 2 + rand() * 4, h);
  }

  // Panel joint mortar seams (slightly irregular dark gray)
  ctx.fillStyle = '#6f706b';
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 5, size, 5);
  ctx.fillRect(0, 0, 6, size);
  ctx.fillRect(size - 5, 0, 5, size);

  // Lighter bevel edge next to seam
  ctx.fillStyle = 'rgba(230, 230, 224, 0.35)';
  ctx.fillRect(6, 6, size - 11, 2);
  ctx.fillRect(6, 6, 2, size - 11);

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Faded terracotta / ochre-brown painted basement plinth with dark vent grilles.
 */
export function createPlinthTexture(repeatX = 1, repeatY = 1) {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = createRng(2099);

  ctx.fillStyle = '#a86746';
  ctx.fillRect(0, 0, w, h);

  // Paint wear & damp patches near bottom
  for (let i = 0; i < 300; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rw = 6 + rand() * 20;
    const rh = 4 + rand() * 12;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? 'rgba(65, 42, 30, 0.12)' : 'rgba(195, 138, 102, 0.12)';
    ctx.fillRect(x, y, rw, rh);
  }

  // Damp base strip
  const grad = ctx.createLinearGradient(0, h * 0.65, 0, h);
  grad.addColorStop(0, 'rgba(48, 42, 36, 0)');
  grad.addColorStop(1, 'rgba(48, 42, 36, 0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Basement vent opening
  ctx.fillStyle = '#242220';
  ctx.fillRect(108, 46, 40, 22);
  ctx.strokeStyle = '#554c46';
  ctx.lineWidth = 2;
  ctx.strokeRect(108, 46, 40, 22);
  for (let gx = 116; gx < 146; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(gx, 46);
    ctx.lineTo(gx, 68);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Ribbed precast concrete frieze for the technical attic floor at the roof line.
 */
export function createAtticFriezeTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(3105);

  ctx.fillStyle = '#a7a79e';
  ctx.fillRect(0, 0, size, size);

  // Vertical concrete ribs / relief slots
  for (let x = 10; x < size; x += 32) {
    ctx.fillStyle = '#7e7e76';
    ctx.fillRect(x, 22, 16, size - 44);
    ctx.fillStyle = '#b9b9b0';
    ctx.fillRect(x + 2, 24, 12, size - 48);
    // Small ventilation slot inside every second rib
    if (((x - 10) / 32) % 2 === 0) {
      ctx.fillStyle = '#333430';
      ctx.fillRect(x + 5, 84, 6, 46);
    }
  }

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(60,60,55,${0.05 + rand() * 0.08})`;
    ctx.fillRect(rand() * size, rand() * size, 4 + rand() * 14, 4 + rand() * 14);
  }

  // Panel joints
  ctx.fillStyle = '#63645f';
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 6, size, 6);
  ctx.fillRect(0, 0, 5, size);

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * White / off-white silicate brick pattern for entrance porches.
 */
export function createSilicateBrickTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(4011);

  ctx.fillStyle = '#b4b2a9'; // mortar
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 6;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 216 + Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 7})`;
      ctx.fillRect(c * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Dark wet midnight-indigo asphalt road surface for nocturnal neon reflections.
 */
export function createAsphaltTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(5102);

  ctx.fillStyle = '#1d2130';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 24 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 16}, 0.5)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Wet damp patches
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 20;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(14,16,28,0.22)' : 'rgba(54,68,98,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Deep nocturnal emerald-teal grass with subtle glowing bioluminescent moss flecks.
 */
export function createGrassTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(6203);

  ctx.fillStyle = '#1b3e33';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 16;
    const g = 55 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.38)}, ${g}, ${Math.floor(g * 0.78)}, 0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle bioluminescent cyan/violet spore flecks in grass
  for (let i = 0; i < 75; i++) {
    const pick = rand();
    ctx.fillStyle =
      pick > 0.88
        ? 'rgba(72, 245, 255, 0.34)'
        : pick > 0.78
          ? 'rgba(218, 92, 255, 0.28)'
          : 'rgba(16, 42, 34, 0.45)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

const WINDOW_TINTS = {
  amber: ['#ffef9c', '#e68c2e'],
  cyan: ['#9ef9ff', '#28a9d6'],
  magenta: ['#ff9bf5', '#c826a8'],
  violet: ['#c8a6ff', '#7238d4'],
  lime: ['#d8ff8a', '#5ac234'],
};

/**
 * Multi-pane apartment window texture with dark night glass or psychedelic lit tints.
 * tint: 'amber' | 'cyan' | 'magenta' | 'violet' | 'lime'
 */
export function createWindowTexture({ lit = false, style = 'pvc', warm = true, tint } = {}) {
  const w = 128;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#5d5f66';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = style === 'pvc' ? '#d9dce0' : '#593d2c';
  ctx.fillRect(6, 6, w - 12, h - 12);

  const effectiveTint = tint || (warm ? 'amber' : 'cyan');
  const [topCol, botCol] = WINDOW_TINTS[effectiveTint] || WINDOW_TINTS.amber;

  const drawPane = (px, py, pw, ph) => {
    if (lit) {
      const g = ctx.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, topCol);
      g.addColorStop(1, botCol);
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(px, py, px + pw, py + ph);
      g.addColorStop(0, '#1e283b');
      g.addColorStop(0.55, '#131a28');
      g.addColorStop(1, '#0c101a');
      ctx.fillStyle = g;
    }
    ctx.fillRect(px, py, pw, ph);

    if (!lit) {
      ctx.fillStyle = 'rgba(140, 170, 220, 0.1)';
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.2, py);
      ctx.lineTo(px + pw * 0.55, py);
      ctx.lineTo(px + pw * 0.15, py + ph);
      ctx.lineTo(px, py + ph);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawPane(13, 13, 47, 102);
  drawPane(68, 13, 47, 102);

  ctx.fillStyle = '#b9bcc2';
  ctx.fillRect(3, h - 7, w - 6, 7);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Balcony parapet cladding variants seen on the building photos.
 * variant: 'concrete' | 'pvc' | 'wood' | 'metal'
 */
export function createBalconyCladdingTexture(variant = 'concrete') {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(variant.length * 913 + 77);

  if (variant === 'concrete') {
    ctx.fillStyle = '#aeb0a8';
    ctx.fillRect(0, 0, size, size);
    // Textured pebble/mosaic tiles visible on some Soviet balconies
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 16) {
        const s = 152 + Math.floor((rand() - 0.5) * 28);
        ctx.fillStyle = `rgb(${s}, ${s}, ${s - 6})`;
        ctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
  } else if (variant === 'pvc') {
    ctx.fillStyle = '#dfe3e2';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(150, 158, 162, 0.35)';
    for (let x = 0; x < size; x += 12) {
      ctx.fillRect(x, 0, 2, size);
    }
  } else if (variant === 'wood') {
    ctx.fillStyle = '#7c5338';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 14) {
      const s = 92 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgb(${s + 22}, ${s - 10}, ${s - 34})`;
      ctx.fillRect(0, y + 1, size, 12);
    }
  } else {
    // Corrugated dark/gray metal siding
    ctx.fillStyle = '#8b8f91';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(25,28,32,0.18)';
      ctx.fillRect(x, 0, 4, size);
    }
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * 16-story tower ("свічка") pinkish-beige precast panels with subtle rust-red spandrel bands.
 */
export function createTower16WallTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(7015);

  ctx.fillStyle = '#c7b09d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const v = 185 + Math.floor((rand() - 0.5) * 24);
    ctx.fillStyle = `rgba(${v + 12}, ${v - 4}, ${v - 18}, 0.12)`;
    ctx.fillRect(rand() * size, rand() * size, 6 + rand() * 16, 4 + rand() * 12);
  }

  // Subtle horizontal rust-red spandrel band across lower portion of panel
  ctx.fillStyle = 'rgba(157, 77, 62, 0.28)';
  ctx.fillRect(6, size * 0.68, size - 12, size * 0.25);

  // Panel seams
  ctx.fillStyle = '#75685f';
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 5, size, 5);
  ctx.fillRect(0, 0, 6, size);
  ctx.fillRect(size - 5, 0, 5, size);

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Lyceum No. 34 3-story Soviet school facade with nighttime lit classroom & corridor windows.
 */
export function createSchoolFacadeTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(3404);

  ctx.fillStyle = '#bdb8b0';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#cecbc4';
  ctx.fillRect(0, size * 0.68, size, size * 0.32);

  ctx.fillStyle = '#9e533e';
  ctx.fillRect(0, 0, 26, size);

  for (let row = 0; row < 3; row++) {
    const wy = 18 + row * 82;
    for (let col = 0; col < 3; col++) {
      const wx = 38 + col * 70;
      ctx.fillStyle = '#d8dad6';
      ctx.fillRect(wx, wy, 54, 46);
      const lit = rand() < 0.34;
      ctx.fillStyle = lit ? (rand() < 0.6 ? '#ffd27d' : '#6aefff') : '#151c29';
      ctx.fillRect(wx + 4, wy + 4, 21, 38);
      ctx.fillRect(wx + 29, wy + 4, 21, 38);
      if (row < 2) {
        ctx.fillStyle = '#9e533e';
        ctx.fillRect(wx, wy + 48, 54, 16);
      }
    }
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * 5-story Khrushchyovka brick/panel wall with nocturnal lit/dark apartment windows.
 */
export function createKhrushchyovkaTexture(repeatX = 1, repeatY = 1) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = createRng(9201);

  ctx.fillStyle = '#b4a592';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 300; i++) {
    const shade = 162 + Math.floor((rand() - 0.5) * 26);
    ctx.fillStyle = `rgba(${shade}, ${shade - 12}, ${shade - 26}, 0.16)`;
    ctx.fillRect(rand() * size, rand() * size, 8, 4);
  }

  const litColors = ['#ffc96b', '#5cf2ff', '#ff6de3', '#b88aff'];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const wx = 24 + col * 128;
      const wy = 24 + row * 128;
      ctx.fillStyle = '#cbcac4';
      ctx.fillRect(wx, wy, 74, 78);
      const isLit = rand() < 0.45;
      ctx.fillStyle = isLit ? litColors[Math.floor(rand() * litColors.length)] : '#151b28';
      ctx.fillRect(wx + 6, wy + 6, 29, 66);
      ctx.fillRect(wx + 39, wy + 6, 29, 66);
    }
  }

  return finalizeTexture(canvas, { repeatX, repeatY });
}

/**
 * Crisp white kiosk panel with red roof fascia & bold oval "Цархліб" bakery sign (step_20.png).
 */
export function createTsarkhlibSignTexture() {
  const w = 256;
  const h = 160;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#f2f3f0';
  ctx.fillRect(0, 0, w, h);

  // Red fascia trim at top
  ctx.fillStyle = '#cf2922';
  ctx.fillRect(0, 0, w, 24);

  // Base skirt
  ctx.fillStyle = '#6c7278';
  ctx.fillRect(0, h - 14, w, 14);

  // Oval bakery badge
  ctx.save();
  ctx.translate(w * 0.5, h * 0.56);
  ctx.scale(1.65, 1.0);
  ctx.fillStyle = '#f8c838';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c4241c';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#9e1915';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Цархліб', w * 0.5, h * 0.57);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Roadside billboard texture ("ОЛДІ / КОМПАКТ 649.-") from step_20.png.
 */
export function createBillboardTexture() {
  const w = 512;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);

  // Left yellow half
  ctx.fillStyle = '#f3cd2c';
  ctx.fillRect(0, 0, w * 0.54, h);

  // Right red half
  ctx.fillStyle = '#d32920';
  ctx.fillRect(w * 0.54, 0, w * 0.46, h);

  // Red label banner left
  ctx.fillStyle = '#c9231b';
  ctx.fillRect(18, 178, 172, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('КОМПАКТ', 104, 207);

  // White ceramic silhouette hint on yellow
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.roundRect(128, 38, 118, 138, 18);
  ctx.fill();
  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(142, 115, 90, 44);

  // "ОЛДІ" house mark & price "649.-"
  ctx.fillStyle = '#ffd538';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('ОЛДІ', 392, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 88px sans-serif';
  ctx.fillText('649.-', 392, 178);

  // Outer metal frame
  ctx.strokeStyle = '#33363a';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, w, h);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Red-and-white diagonal hazard chevron sign at NE corner of Ivana Mazepy (step_16.png).
 */
export function createChevronSignTexture() {
  const w = 256;
  const h = 96;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#f0f0ec';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d12620';
  for (let x = -40; x < w + 40; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 56, h * 0.5);
    ctx.lineTo(x + 32, h);
    ctx.lineTo(x, h);
    ctx.lineTo(x + 24, h * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#404347';
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, w, h);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Vivid green-and-yellow/white glowing "ПОЛІССЯ-ПРОДУКТ" supermarket facade
 * on Юрія Вороного 5.
 */
export function createPolissyaProduktTexture() {
  const w = 512;
  const h = 144;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#243038';
  ctx.fillRect(0, 0, w, h);

  // Bright supermarket green fascia banner
  ctx.fillStyle = '#0f8a3c';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#f8d22a';
  ctx.fillRect(0, 42, w, 5);

  // Stylized cart icon + bold title
  ctx.strokeStyle = '#ffea5c';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 14, 24, 16);
  ctx.fillStyle = '#ffea5c';
  ctx.beginPath();
  ctx.arc(28, 34, 3, 0, Math.PI * 2);
  ctx.arc(44, 34, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ПОЛІССЯ-ПРОДУКТ', w * 0.54, 23);

  // Illuminated grocery storefront windows + central double glass entrance
  for (let x = 22; x < w - 50; x += 82) {
    const isDoor = x > 180 && x < 280;
    ctx.fillStyle = isDoor ? '#c8f6ff' : '#ffe8a8';
    ctx.fillRect(x, 56, isDoor ? 72 : 64, isDoor ? 84 : 66);
    ctx.strokeStyle = isDoor ? '#0f8a3c' : '#d8e0e6';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 56, isDoor ? 72 : 64, isDoor ? 84 : 66);
    if (isDoor) {
      ctx.beginPath();
      ctx.moveTo(x + 36, 56);
      ctx.lineTo(x + 36, 140);
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Warm glowing orange-amber "КАФЕ ВАЛЕРІЯ" storefront sign on вул. Івана Мазепи 5/1.
 */
export function createCafeValeriyaSignTexture() {
  const w = 384;
  const h = 112;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#332018';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#ea5c14';
  ctx.fillRect(0, 0, w, 40);

  ctx.fillStyle = '#fff5b8';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('КАФЕ ВАЛЕРІЯ', w * 0.5, 21);

  for (let x = 26; x < w - 48; x += 96) {
    ctx.fillStyle = '#ffc76b';
    ctx.fillRect(x, 50, 68, 52);
    ctx.strokeStyle = '#f2c185';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 50, 68, 52);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Smooth radial soft glow texture for Quest-2-safe additive halo sprites.
 */
export function createGlowSpriteTexture(colorHex = '#ffffff') {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.55)`);
  grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, 0.14)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Tall Soviet stairwell vertical window glowing eerie pale cyan or sodium-amber.
 */
export function createStairwellWindowTexture(tint = 'cyan') {
  const w = 64;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#4e525c';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (tint === 'cyan') {
    grad.addColorStop(0, '#aefbff');
    grad.addColorStop(1, '#44b8d8');
  } else {
    grad.addColorStop(0, '#ffe49e');
    grad.addColorStop(1, '#d98a38');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(6, 6, w - 12, h - 12);

  // Horizontal transom bars
  ctx.fillStyle = '#3b424c';
  ctx.fillRect(6, 44, w - 12, 4);
  ctx.fillRect(6, 86, w - 12, 4);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Illuminated blue-and-white Soviet entrance number plaque ("ПІД'ЇЗД N").
 */
export function createPorchNumberTexture(num = 1) {
  const w = 160;
  const h = 56;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#144aa8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d9ecff';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`ПІД'ЇЗД ${num}`, w * 0.5, h * 0.52);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Glowing cobalt/cyan neon "BOCHKA-SHOP" kiosk fascia sign.
 */
export function createBochkaSignTexture() {
  const w = 256;
  const h = 64;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#0d2e70';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#48f3ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.fillStyle = '#68f7ff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOCHKA-SHOP', w * 0.5, h * 0.52);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}

/**
 * Illuminated "ЛІЦЕЙ № 34" entrance plaque.
 */
export function createSchoolSignTexture() {
  const w = 256;
  const h = 72;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#1b3d82';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#fff5b8';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ЛІЦЕЙ № 34', w * 0.5, h * 0.52);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1 });
}
