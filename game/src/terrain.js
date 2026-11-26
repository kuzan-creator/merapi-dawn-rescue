// Merapi Dawn Rescue — the archipelago: a seeded heightfield with a smoking
// volcano, stepped rice terraces on its slope, three smaller islands, a
// harbour town, and four short strips flattened into the ground.
import { STRIPS } from './config.js';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function smooth(t) { return t * t * (3 - 2 * t); }

// Cheap deterministic pseudo-noise from integer lattice points.
function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 10000) / 10000;
}
function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const u = smooth(fx), v = smooth(fz);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, z) {
  return noise2(x * 0.0016, z * 0.0016) * 0.6
    + noise2(x * 0.004 + 7, z * 0.004 + 3) * 0.3
    + noise2(x * 0.011 + 13, z * 0.011 + 9) * 0.1;
}

// One island: a smooth radial hill, 1 at the centre, 0 at the edge.
function islandBump(x, z, cx, cz, radius, peak) {
  const dx = x - cx, dz = z - cz;
  const d = Math.sqrt(dx * dx + dz * dz) / radius;
  if (d >= 1) return 0;
  const t = 1 - d * d;
  return peak * t * t * (3 - 2 * t) * 0.5 + peak * 0.5 * t * t;
}

export const VOLCANO = { x: 0, z: -100, peak: 880, craterR: 190 };

function baseHeight(x, z) {
  let h = 0;
  // Main island with the volcano cone on it. The island itself is low and
  // rolling; the cone rises to the summit, so the two never stack.
  const main = islandBump(x, z, 0, 0, 2900, 120);
  h += main;
  const dvx = x - VOLCANO.x, dvz = z - VOLCANO.z;
  const dv = Math.sqrt(dvx * dvx + dvz * dvz);
  if (dv < 1500) {
    const cone = Math.max(0, 1 - dv / 1500);
    h += VOLCANO.peak * cone * cone * 0.85;
    // Crater bowl at the very top.
    if (dv < VOLCANO.craterR) h -= 90 * (1 - dv / VOLCANO.craterR);
  }
  // Smaller islands.
  h += islandBump(x, z, -2650, 2250, 950, 130);
  h += islandBump(x, z, 2850, -2250, 850, 95);
  h += islandBump(x, z, 2300, 1900, 1100, 60);
  h += islandBump(x, z, -1900, -1900, 700, 70);
  // Rolling detail, stronger on land than at sea.
  h += fbm(x, z) * (h > 4 ? 26 : 2);
  return h;
}

// Rice terraces: on the volcano's south-west slope the ground is stepped
// into flat paddies, which read as bright green contour bands from the air.
function terraceStep(x, z, h) {
  const dx = x - VOLCANO.x, dz = z - VOLCANO.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const ang = Math.atan2(dz, dx);
  // South-west quadrant of the slope, between 500 m and 1450 m out.
  if (d < 500 || d > 1450) return h;
  if (ang < 0.35 || ang > 2.5) return h;
  if (h < 40 || h > 620) return h;
  const step = 14;
  return Math.floor(h / step) * step + 3;
}

// A strip flattens the ground under its rectangle, feathered at the edges.
function stripBlend(x, z, h) {
  for (const key of Object.keys(STRIPS)) {
    const s = STRIPS[key];
    const hd = (s.heading * Math.PI) / 180;
    const fx = Math.sin(hd), fz = -Math.cos(hd);
    const rx = -fz, rz = fx;
    const dx = x - s.x, dz = z - s.z;
    const along = dx * fx + dz * fz;
    const across = dx * rx + dz * rz;
    const a = Math.abs(along) / (s.length / 2 + 60);
    const c = Math.abs(across) / (s.width / 2 + 60);
    if (a < 1 && c < 1) {
      const w = smooth(1 - Math.max(a, c));
      return h + (s.alt - h) * w;
    }
  }
  return h;
}

export function terrainHeight(x, z) {
  let h = baseHeight(x, z);
  h = terraceStep(x, z, h);
  h = stripBlend(x, z, h);
  return h;
}

// Which strip, if any, is under this point (for landing checks).
export function stripAt(x, z) {
  for (const key of Object.keys(STRIPS)) {
    const s = STRIPS[key];
    const hd = (s.heading * Math.PI) / 180;
    const fx = Math.sin(hd), fz = -Math.cos(hd);
    const rx = -fz, rz = fx;
    const dx = x - s.x, dz = z - s.z;
    const along = dx * fx + dz * fz;
    const across = dx * rx + dz * rz;
    if (Math.abs(along) <= s.length / 2 && Math.abs(across) <= s.width / 2 + 4) {
      return { key, strip: s, along, across };
    }
  }
  return null;
}

// Ground colour at a point: sand, grass, terrace green, rock, snow.
export function terrainColor(x, z, h) {
  const dvx = x - VOLCANO.x, dvz = z - VOLCANO.z;
  const dv = Math.sqrt(dvx * dvx + dvz * dvz);
  const n = fbm(x * 1.7 + 40, z * 1.7 + 90);
  if (h < 3.5) return shade('#d8c08a', n * 0.06);
  if (h < 8) return shade('#c9b078', n * 0.06);
  if (dv > 420 && dv < 1500 && h > 40 && h < 620) {
    const band = Math.floor(h / 14) % 2 === 0;
    return shade(band ? '#5da24a' : '#79b657', n * 0.05);
  }
  if (h > 780) return shade('#e8e4da', n * 0.03);
  if (h > 560 || dv < 260) return shade('#6f6a66', n * 0.07);
  if (h > 300) return shade('#7d8f5a', n * 0.06);
  return shade('#5d8a48', n * 0.06);
}

function shade(hex, amt) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const f = 1 + amt;
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${cl(r)},${cl(g)},${cl(b)})`;
}

// Harbour town: little rooftops clustered beside Harbour Strip.
export const TOWN = [];
for (let i = 0; i < 46; i++) {
  const a = hash2(i, 3) * Math.PI * 2;
  const r = 120 + hash2(i, 7) * 260;
  const x = -2650 + 190 + Math.cos(a) * r;
  const z = 2250 - 120 + Math.sin(a) * r * 0.7;
  const h = terrainHeight(x, z);
  if (h < 4) continue;
  TOWN.push({
    x, z, y: h,
    w: 14 + hash2(i, 11) * 18, d: 12 + hash2(i, 13) * 14,
    hgt: 8 + hash2(i, 17) * 14,
    roof: ['#b8543f', '#c97e46', '#8f5a3c', '#a34a52'][i % 4],
  });
}

// Clouds: seeded puffs drifting slowly east, drawn as soft billboards.
export const CLOUDS = [];
for (let i = 0; i < 42; i++) {
  CLOUDS.push({
    x: (hash2(i, 21) - 0.5) * 9000,
    z: (hash2(i, 23) - 0.5) * 9000,
    y: 620 + hash2(i, 29) * 420,
    s: 120 + hash2(i, 31) * 260,
    drift: 2 + hash2(i, 37) * 3,
  });
}

export { clamp };
