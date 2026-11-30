import fs from 'node:fs';
import path from 'node:path';

const ORIGIN_LAT = 50.25008142055563;
const ORIGIN_LON = 28.688725355361388;

const METERS_PER_LAT = 111230;
const METERS_PER_LON = 111320 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

function toLocal(lat, lon) {
  const x = Number(((lon - ORIGIN_LON) * METERS_PER_LON).toFixed(2));
  const z = Number((-(lat - ORIGIN_LAT) * METERS_PER_LAT).toFixed(2));
  return [x, z];
}

function signedAreaXZ(pts) {
  // Signed area in (x, -z) space (which maps to THREE.Shape (u=x, v=-z))
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    area += x1 * (-z2) - x2 * (-z1);
  }
  return area * 0.5;
}

function stripClosingPoint(pts) {
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.abs(first[0] - last[0]) < 0.01 && Math.abs(first[1] - last[1]) < 0.01) {
      return pts.slice(0, -1);
    }
  }
  return pts;
}

function ensureWinding(pts, wantCCW = true) {
  const cleaned = stripClosingPoint(pts);
  if (cleaned.length < 3) return cleaned;
  const area = signedAreaXZ(cleaned);
  if ((wantCCW && area < 0) || (!wantCCW && area > 0)) {
    return [...cleaned].reverse();
  }
  return cleaned;
}

function chainWaysToRings(wayList) {
  const remaining = wayList.map((w) => [...w]);
  const rings = [];

  while (remaining.length > 0) {
    let ring = remaining.shift();
    let changed = true;
    while (changed && remaining.length > 0) {
      changed = false;
      const start = ring[0];
      const end = ring[ring.length - 1];
      if (start === end) break;

      for (let i = 0; i < remaining.length; i++) {
        const seg = remaining[i];
        if (seg[0] === end) {
          ring = ring.concat(seg.slice(1));
          remaining.splice(i, 1);
          changed = true;
          break;
        } else if (seg[seg.length - 1] === end) {
          ring = ring.concat([...seg].reverse().slice(1));
          remaining.splice(i, 1);
          changed = true;
          break;
        } else if (seg[seg.length - 1] === start) {
          ring = seg.slice(0, -1).concat(ring);
          remaining.splice(i, 1);
          changed = true;
          break;
        } else if (seg[0] === start) {
          ring = [...seg].reverse().slice(0, -1).concat(ring);
          remaining.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    rings.push(ring);
  }
  return rings;
}

async function main() {
  const bbox = '50.2474,28.6852,50.2534,28.6942';
  const query = `[out:json][timeout:30];(way[building](${bbox});relation[building](${bbox});way[highway](${bbox});way[leisure](${bbox});way[amenity=parking](${bbox});way[landuse=grass](${bbox}););out body;>;out skel qt;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
  ];

  let res = null;
  let lastErr = '';
  for (const url of endpoints) {
    try {
      console.log(`Trying ${url}...`);
      const attempt = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ZhytomyrWebVR/1.0',
        },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(15000),
      });
      if (attempt.ok) {
        res = attempt;
        break;
      }
      lastErr = `${url} -> HTTP ${attempt.status}`;
    } catch (err) {
      lastErr = `${url} -> ${err.message}`;
    }
  }

  if (!res) {
    throw new Error(`All Overpass endpoints failed: ${lastErr}`);
  }

  const data = await res.json();
  const nodes = new Map();
  const ways = new Map();
  const relations = [];

  for (const el of data.elements) {
    if (el.type === 'node') {
      nodes.set(el.id, toLocal(el.lat, el.lon));
    } else if (el.type === 'way') {
      ways.set(el.id, el);
    } else if (el.type === 'relation') {
      relations.push(el);
    }
  }

  const buildings = [];
  const usedRelationWayIds = new Set();

  // Multipolygon relations first (e.g. Lyceum No. 34)
  for (const rel of relations) {
    const t = rel.tags || {};
    if (!t.building) continue;

    const outerNodeLists = [];
    const innerNodeLists = [];
    for (const m of rel.members || []) {
      if (m.type !== 'way') continue;
      const w = ways.get(m.ref);
      if (!w || !w.nodes) continue;
      usedRelationWayIds.add(m.ref);
      if (m.role === 'inner') innerNodeLists.push(w.nodes);
      else outerNodeLists.push(w.nodes);
    }

    const outerRings = chainWaysToRings(outerNodeLists)
      .map((ring) => ensureWinding(ring.map((nid) => nodes.get(nid)).filter(Boolean), true))
      .filter((r) => r.length >= 3);

    const innerRings = chainWaysToRings(innerNodeLists)
      .map((ring) => ensureWinding(ring.map((nid) => nodes.get(nid)).filter(Boolean), false))
      .filter((r) => r.length >= 3);

    if (outerRings.length > 0) {
      buildings.push({
        id: rel.id,
        isRelation: true,
        outer: outerRings[0],
        holes: innerRings,
        tags: t,
      });
    }
  }

  const roads = [];
  const areas = [];

  for (const w of ways.values()) {
    const t = w.tags || {};
    const pts = (w.nodes || []).map((nid) => nodes.get(nid)).filter(Boolean);
    if (pts.length < 2) continue;

    if (t.building && !usedRelationWayIds.has(w.id)) {
      const outer = ensureWinding(pts, true);
      if (outer.length >= 3) {
        buildings.push({
          id: w.id,
          isRelation: false,
          outer,
          holes: [],
          tags: t,
        });
      }
    } else if (t.highway) {
      roads.push({
        id: w.id,
        highway: t.highway,
        name: t.name || '',
        points: pts,
      });
    } else if (t.leisure || t.amenity === 'parking' || t.landuse === 'grass') {
      const outer = ensureWinding(pts, true);
      if (outer.length >= 3) {
        areas.push({
          id: w.id,
          kind: t.leisure || t.amenity || t.landuse,
          name: t.name || '',
          outer,
        });
      }
    }
  }

  const output = {
    origin: { lat: ORIGIN_LAT, lon: ORIGIN_LON },
    buildings,
    roads,
    areas,
  };

  const outDir = path.resolve('src/data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'osmDistrict.json');
  fs.writeFileSync(outPath, JSON.stringify(output), 'utf8');

  console.log(`Saved ${outPath}`);
  console.log(`Buildings: ${buildings.length}, Roads: ${roads.length}, Areas: ${areas.length}`);

  const keyIds = [
    292488204, 793184472, 793184473, 793184474, 793184475,
    205878982, 205879008, 292488229, 337257275, 337257274,
    3503418, 338438461, 1271081410, 292488208,
  ];
  const found = new Set(buildings.map((b) => b.id));
  for (const id of keyIds) {
    const b = buildings.find((item) => item.id === id);
    if (!b) {
      console.warn(`MISSING key ID: ${id}`);
    } else {
      const cx = (b.outer.reduce((s, p) => s + p[0], 0) / b.outer.length).toFixed(1);
      const cz = (b.outer.reduce((s, p) => s + p[1], 0) / b.outer.length).toFixed(1);
      console.log(`OK ${id} (${b.tags['addr:street'] || ''} ${b.tags['addr:housenumber'] || b.tags.name || b.tags.building}) center=[${cx}, ${cz}] holes=${b.holes.length}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
