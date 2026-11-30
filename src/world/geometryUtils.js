import * as THREE from 'three';

/**
 * Compute signed area of a 2D polygon in (x, -z) space.
 * Positive means CCW in Three.js Shape space (u = x, v = -z).
 */
export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * (-z2) - x2 * (-z1);
  }
  return a * 0.5;
}

/**
 * Build a Three.js ExtrudeGeometry for a polygon in world (x, z) coordinates,
 * spanning y = [yBottom, yBottom + height].
 * Uses u = x, v = -z so after rotateX(-PI/2), (u, v, depth) -> (x, depth, z).
 */
export function extrudePolygon(outer, height, { holes = [], yBottom = 0 } = {}) {
  const shape = new THREE.Shape();
  outer.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  for (const hole of holes) {
    if (hole.length < 3) continue;
    const path = new THREE.Path();
    hole.forEach(([x, z], idx) => {
      if (idx === 0) path.moveTo(x, -z);
      else path.lineTo(x, -z);
    });
    path.closePath();
    shape.holes.push(path);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  if (yBottom !== 0) {
    geo.translate(0, yBottom, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Return edges of a polygon with exact outward unit normals (nx, nz) in world XZ plane.
 * Assumes `outer` is wound CCW in (x, -z) space (which is CW in (x, z) screen space),
 * and checks against signedArea to guarantee outward direction regardless of winding.
 */
export function getPolygonEdges(outer) {
  const isCCWInShapeSpace = signedArea(outer) >= 0;
  const edges = [];
  for (let i = 0; i < outer.length; i++) {
    const p0 = outer[i];
    const p1 = outer[(i + 1) % outer.length];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    // In (x, -z), left-hand normal of (dx, -dz) is (dz, dx), so right-hand (outward for CCW) is (-dz, -dx)?
    // Let's verify explicitly:
    // Shape edge vector in (x, z) is (dx, dz).
    // In (x, -z), vector is (dx, -dz). Outward normal of CCW polygon in 2D (u, v) is (dv, -du) = (-dz, -dx) in (u, v) -> (-dz, dx) in (x, z)!
    // Wait: let's test with a unit square [0,0], [1,0], [1,-1], [0,-1] (CCW in (x, -z)):
    // Edge 0: (0,0) -> (1,0), dx=1, dz=0. Outward normal must be (0, +1) in world XZ (south, since interior is z in [-1, 0]).
    // Formula (dz, -dx) -> (0, -1) (north, inward!). Formula (-dz, dx) -> (0, +1) (south, outward!).
    // Edge 1: (1,0) -> (1,-1) in (x,z) means z goes 0 -> -1, so dx=0, dz=-1. Outward must be (+1, 0).
    // Formula (-dz, dx) -> (+1, 0)! Verified!
    const sign = isCCWInShapeSpace ? 1 : -1;
    const nx = ((-dz) / len) * sign;
    const nz = (dx / len) * sign;

    edges.push({
      index: i,
      p0,
      p1,
      dx,
      dz,
      len,
      nx,
      nz,
      // Yaw so a local +Z plane/box face aligns with outward normal (nx, nz)
      yaw: Math.atan2(nx, nz),
    });
  }
  return edges;
}

export function getPolygonCenter(outer) {
  let sx = 0;
  let sz = 0;
  for (const [x, z] of outer) {
    sx += x;
    sz += z;
  }
  return [sx / outer.length, sz / outer.length];
}

export function getPolygonBounds(outer) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of outer) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distToSegmentSq(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return wx * wx + wz * wz;
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return (px - bx) * (px - bx) + (pz - bz) * (pz - bz);
  const t = c1 / c2;
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  return (px - projX) * (px - projX) + (pz - projZ) * (pz - projZ);
}

export function distToPolygonEdge(x, z, poly) {
  let minSq = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dSq = distToSegmentSq(x, z, a[0], a[1], b[0], b[1]);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}
