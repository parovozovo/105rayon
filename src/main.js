import * as THREE from 'three';
import './style.css';
import osmData from './data/osmDistrict.json';
import { DISTRICT_COORDS, createDistrictBase } from './world/mapLayout.js';
import { createPsychedelicAtmosphere } from './world/psychedelicSky.js';
import { createHeroTower16 } from './world/buildings/HeroTower16.js';
import { createHeroKiosks } from './world/buildings/HeroKiosks.js';
import { createPolygonPanelkas } from './world/buildings/PolygonPanelka.js';
import { createOsmBuildings } from './world/buildings/OsmBuildings.js';
import { createEnvironmentProps } from './world/environment.js';
import { createDesktopControls } from './controls/DesktopControls.js';
import { createTouchControls } from './controls/TouchControls.js';
import { createVRControls } from './controls/VRControls.js';

// --- DOM References ---
const appEl = document.getElementById('app');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-btn');
const hudEl = document.getElementById('hud');
const crosshairEl = document.getElementById('crosshair');
const modeBadge = document.getElementById('mode-badge');
const tripBadge = document.getElementById('trip-badge');
const mobileControlsEl = document.getElementById('mobile-controls');
const joyBaseEl = document.getElementById('joy-base');
const joyKnobEl = document.getElementById('joy-knob');
const mobSpotBtn = document.getElementById('mob-spot-btn');
const mobVibeBtn = document.getElementById('mob-vibe-btn');
const mobMenuBtn = document.getElementById('mob-menu-btn');

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({
  antialias: !isTouchDevice,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouchDevice ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
appEl.appendChild(renderer.domElement);

// --- Scene & Camera ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b051c);
scene.fog = new THREE.FogExp2(0x160a2e, 0.0036);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.25, 700);
camera.rotation.order = 'YXZ';
camera.position.copy(DISTRICT_COORDS.spawn);
camera.lookAt(DISTRICT_COORDS.spawnLookAt);

// --- Night-Only Neon Lighting ---
const hemiLight = new THREE.HemisphereLight(0x8868d8, 0x162b26, 0.85);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xaad4ff, 0.92);
moonLight.position.set(-75, 90, -45);
moonLight.castShadow = true;
const shadowRes = isTouchDevice ? 1024 : 2048;
moonLight.shadow.mapSize.set(shadowRes, shadowRes);
moonLight.shadow.camera.near = 15;
moonLight.shadow.camera.far = 310;
const shadowExtent = 135;
moonLight.shadow.camera.left = -shadowExtent;
moonLight.shadow.camera.right = shadowExtent;
moonLight.shadow.camera.top = shadowExtent;
moonLight.shadow.camera.bottom = -shadowExtent;
moonLight.shadow.bias = -0.0005;
moonLight.target.position.set(15, 0, 10);
scene.add(moonLight);
scene.add(moonLight.target);

// --- Partition OSM Buildings ---
const KIOSK_IDS = new Set([793184472, 793184473, 793184474, 793184475]);
const PANEL9_IDS = new Set([205878982, 205879008, 292488229, 337257275, 337257274]);

const tower16Data = osmData.buildings.find((b) => b.id === 292488204);
const kioskList = osmData.buildings.filter((b) => KIOSK_IDS.has(b.id));
const panel9List = osmData.buildings.filter(
  (b) => PANEL9_IDS.has(b.id) || b.tags['building:levels'] === '9'
);
const usedIds = new Set([
  ...(tower16Data ? [tower16Data.id] : []),
  ...kioskList.map((b) => b.id),
  ...panel9List.map((b) => b.id),
]);
const otherBuildings = osmData.buildings.filter((b) => !usedIds.has(b.id));

// --- World Construction ---
const atmosphere = createPsychedelicAtmosphere();
scene.add(atmosphere.group);

const districtBase = createDistrictBase();
scene.add(districtBase.group);

const heroTower16 = tower16Data ? createHeroTower16(tower16Data) : null;
if (heroTower16) scene.add(heroTower16.group);

const heroKiosks = createHeroKiosks(kioskList);
scene.add(heroKiosks);

const panelkas = createPolygonPanelkas(panel9List);
scene.add(panelkas.group);

const osmBuildings = createOsmBuildings(otherBuildings);
scene.add(osmBuildings);

const envProps = createEnvironmentProps();
scene.add(envProps.group);

// --- Neon Atmosphere Toggle (G) ---
let neonVibe = true;
function getNeonIntensity() {
  return neonVibe ? 1.0 : 0.22;
}

function applyVibeState() {
  if (neonVibe) {
    scene.fog.color.setHex(0x180930);
    scene.fog.density = 0.0036;
    hemiLight.color.setHex(0x946ee8);
    hemiLight.groundColor.setHex(0x163029);
    hemiLight.intensity = 0.9;
    tripBadge.textContent = 'Неоновий вайб';
  } else {
    scene.fog.color.setHex(0x111526);
    scene.fog.density = 0.003;
    hemiLight.color.setHex(0x6e84b8);
    hemiLight.groundColor.setHex(0x1a2024);
    hemiLight.intensity = 0.7;
    tripBadge.textContent = 'Спокійна ніч';
  }
}

applyVibeState();

// --- Quick Bookmarks (1-5) ---
const BOOKMARKS = {
  1: { pos: new THREE.Vector3(0, 1.68, 0), lookAt: new THREE.Vector3(-24, 11, 4) },
  2: { pos: new THREE.Vector3(46, 1.68, -28), lookAt: new THREE.Vector3(56, 9, -8) },
  3: { pos: new THREE.Vector3(108, 1.68, 112), lookAt: new THREE.Vector3(82, 7, 146) },
  4: { pos: new THREE.Vector3(-12, 1.68, -214), lookAt: new THREE.Vector3(32, 6, -162) },
  5: { pos: new THREE.Vector3(24, 56, 36), lookAt: new THREE.Vector3(-12, 6, -4) },
};
let currentBookmark = 1;

function teleportTo(num) {
  const bm = BOOKMARKS[num];
  if (!bm) return;
  currentBookmark = num;
  if (bm.pos.y > 2.5) {
    desktopControls.setFlyMode(true);
  } else if (desktopControls.isFlyMode()) {
    desktopControls.setFlyMode(false);
  }
  camera.position.copy(bm.pos);
  camera.lookAt(bm.lookAt);
}

// --- Controls (Desktop + Mobile Touch + WebXR Quest 2) ---
const vrControls = createVRControls(renderer, scene, camera);

const desktopControls = createDesktopControls(camera, renderer.domElement, {
  onLockChange: (locked) => {
    if (renderer.xr.isPresenting || touchControls.isActive()) return;
    startOverlay.classList.toggle('hidden', locked);
    hudEl.classList.toggle('hidden', !locked);
    crosshairEl.classList.toggle('hidden', !locked);
  },
  onToggleFly: (fly) => {
    modeBadge.textContent = fly ? 'Політ' : 'Пішки';
  },
  onToggleTrip: () => {
    neonVibe = !neonVibe;
    applyVibeState();
  },
  onTeleport: teleportTo,
});

const touchControls = createTouchControls(camera, renderer.domElement, {
  joyBase: joyBaseEl,
  joyKnob: joyKnobEl,
  spotBtn: mobSpotBtn,
  vibeBtn: mobVibeBtn,
  menuBtn: mobMenuBtn,
  onCycleSpot: () => {
    const next = (currentBookmark % 5) + 1;
    teleportTo(next);
  },
  onToggleVibe: () => {
    neonVibe = !neonVibe;
    applyVibeState();
  },
  onOpenMenu: () => {
    startOverlay.classList.remove('hidden');
    hudEl.classList.add('hidden');
    mobileControlsEl.classList.add('hidden');
  },
});

startBtn.addEventListener('click', () => {
  if (isTouchDevice) {
    startOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    mobileControlsEl.classList.remove('hidden');
    crosshairEl.classList.add('hidden');
    touchControls.setActive(true);
  } else {
    desktopControls.lock();
  }
});

renderer.xr.addEventListener('sessionstart', () => {
  touchControls.setActive(false);
  startOverlay.classList.add('hidden');
  hudEl.classList.add('hidden');
  mobileControlsEl.classList.add('hidden');
  crosshairEl.classList.add('hidden');
});

renderer.xr.addEventListener('sessionend', () => {
  startOverlay.classList.remove('hidden');
});

// --- Resize Handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Render Loop (WebXR compatible) ---
const clock = new THREE.Clock();
let elapsedTime = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsedTime += dt;
  const neon = getNeonIntensity();

  if (renderer.xr.isPresenting) {
    vrControls.update(dt);
  } else if (touchControls.isActive()) {
    touchControls.update(dt);
  } else {
    desktopControls.update(dt);
  }

  atmosphere.update(elapsedTime, neon);
  districtBase.update(elapsedTime);
  heroTower16?.update(elapsedTime, neon);
  panelkas.update(elapsedTime, neon);
  envProps.update(elapsedTime, neon);

  renderer.render(scene, camera);
});
