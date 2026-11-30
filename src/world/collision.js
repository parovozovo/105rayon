import osmData from '../data/osmDistrict.json';
import { getPolygonBounds, pointInPolygon } from './geometryUtils.js';

const collidableBuildings = osmData.buildings.map((b) => ({
  id: b.id,
  outer: b.outer,
  holes: b.holes || [],
  bounds: getPolygonBounds(b.outer),
}));

// Lyceum 34 walkable underpass corridor (between 336633234 & 3503418)
const UNDERPASS_CX = -10.8;
const UNDERPASS_CZ = -121.5;
const UNDERPASS_YAW = -0.45;
const UNDERPASS_COS = Math.cos(-UNDERPASS_YAW);
const UNDERPASS_SIN = Math.sin(-UNDERPASS_YAW);

function isInsideSchoolUnderpass(x, z) {
  const dx = x - UNDERPASS_CX;
  const dz = z - UNDERPASS_CZ;
  const lx = dx * UNDERPASS_COS - dz * UNDERPASS_SIN;
  const lz = dx * UNDERPASS_SIN + dz * UNDERPASS_COS;
  return Math.abs(lx) < 5.7 && Math.abs(lz) < 6.5;
}

// Static circular colliders (pillars under school bridge, billboard, parcel locker, etc.)
const staticCircles = [
  { x: 11.4, z: 25.8, radius: 1.05 }, // ОЛДІ billboard plinth
  { x: 15.2, z: 42.5, radius: 1.45 }, // Nova Poshta locker
];

for (const px of [-4.2, -1.4, 1.4, 4.2]) {
  for (const pz of [-4.6, 4.6]) {
    const wx = UNDERPASS_CX + px * Math.cos(UNDERPASS_YAW) - pz * Math.sin(UNDERPASS_YAW);
    const wz = UNDERPASS_CZ + px * Math.sin(UNDERPASS_YAW) + pz * Math.cos(UNDERPASS_YAW);
    staticCircles.push({ x: wx, z: wz, radius: 0.42 });
  }
}

// Rotated OBBs (Кафе Валерія on west side of Юрія Вороного St)
const staticOBBs = [
  { cx: -77.5, cz: 133.5, yaw: 1.08, halfW: 7.5, halfD: 4.9 },
];

function closestPointOnRing(x, z, ring) {
  let bestDistSq = Infinity;
  let bestX = x;
  let bestZ = z;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const lenSq = vx * vx + vz * vz;
    let t = 0;
    if (lenSq > 1e-8) {
      t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / lenSq));
    }
    const cx = a[0] + t * vx;
    const cz = a[1] + t * vz;
    const dSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestZ = cz;
    }
  }
  return { x: bestX, z: bestZ, distSq: bestDistSq };
}

function pushOutCircle(pos, cx, cz, minDist) {
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq >= minDist * minDist) return;
  const dist = Math.sqrt(dSq);
  if (dist > 1e-5) {
    const push = minDist - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    pos.x += minDist;
  }
}

function pushOutOBB(pos, obb, radius) {
  const cos = Math.cos(-obb.yaw);
  const sin = Math.sin(-obb.yaw);
  const dx = pos.x - obb.cx;
  const dz = pos.z - obb.cz;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const clampedX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
  const clampedZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));

  let rx = lx - clampedX;
  let rz = lz - clampedZ;
  const dSq = rx * rx + rz * rz;

  if (dSq >= radius * radius) return;

  let newLx = lx;
  let newLz = lz;
  if (dSq > 1e-6) {
    const d = Math.sqrt(dSq);
    const push = radius - d;
    newLx += (rx / d) * push;
    newLz += (rz / d) * push;
  } else {
    // Deep inside OBB: push to nearest face
    const penX = obb.halfW - Math.abs(lx);
    const penZ = obb.halfD - Math.abs(lz);
    if (penX < penZ) {
      newLx = (lx >= 0 ? 1 : -1) * (obb.halfW + radius);
    } else {
      newLz = (lz >= 0 ? 1 : -1) * (obb.halfD + radius);
    }
  }

  const invCos = Math.cos(obb.yaw);
  const invSin = Math.sin(obb.yaw);
  pos.x = obb.cx + (newLx * invCos - newLz * invSin);
  pos.z = obb.cz + (newLx * invSin + newLz * invCos);
}

/**
 * Smooth XZ wall-sliding collision against all OSM buildings, props, and vehicles.
 * Automatically skipped when flying above ground level (pos.y >= 3.5).
 */
export function resolveCollisionXZ(pos, radius = 0.55, dynamicCircles = []) {
  if (pos.y >= 3.5) return;

  for (let pass = 0; pass < 2; pass++) {
    const inUnderpass = isInsideSchoolUnderpass(pos.x, pos.z);

    // 1. OSM Buildings
    for (const b of collidableBuildings) {
      if (inUnderpass && (b.id === 336633234 || b.id === 3503418)) continue;
      if (
        pos.x < b.bounds.minX - radius ||
        pos.x > b.bounds.maxX + radius ||
        pos.z < b.bounds.minZ - radius ||
        pos.z > b.bounds.maxZ + radius
      ) {
        continue;
      }

      const insideOuter = pointInPolygon(pos.x, pos.z, b.outer);
      if (insideOuter) {
        let insideHole = false;
        for (const hole of b.holes) {
          if (pointInPolygon(pos.x, pos.z, hole)) {
            insideHole = true;
            const c = closestPointOnRing(pos.x, pos.z, hole);
            if (c.distSq < radius * radius) {
              pushOutCircle(pos, c.x, c.z, radius);
            }
            break;
          }
        }
        if (!insideHole) {
          const c = closestPointOnRing(pos.x, pos.z, b.outer);
          const dx = c.x - pos.x;
          const dz = c.z - pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1e-5) {
            pos.x = c.x + (dx / d) * radius;
            pos.z = c.z + (dz / d) * radius;
          } else {
            pos.x += radius;
          }
        }
      } else {
        const c = closestPointOnRing(pos.x, pos.z, b.outer);
        if (c.distSq < radius * radius) {
          pushOutCircle(pos, c.x, c.z, radius);
        }
      }
    }

    // 2. Static OBBs & Props
    for (const obb of staticOBBs) {
      pushOutOBB(pos, obb, radius);
    }
    for (const sc of staticCircles) {
      pushOutCircle(pos, sc.x, sc.z, radius + sc.radius);
    }

    // 3. Dynamic Vehicles (moving cars/marshrutkas + parked cars)
    for (const vc of dynamicCircles) {
      pushOutCircle(pos, vc.x, vc.z, radius + vc.radius);
    }
  }
}
