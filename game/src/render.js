// Merapi Dawn Rescue — the chase-view renderer: dawn sky, sea, the
// island heightfield, strips, town, volcano smoke, clouds, glowing rings
// and the rescue plane itself, all projected from one 3D camera.
import { STRIPS, SUN } from './config.js';
import { terrainHeight, terrainColor, TOWN, CLOUDS, VOLCANO } from './terrain.js';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// Camera sits behind and above the plane, looking along its nose, and
// banks part-way with it so turns feel like turns.
export function makeCamera(plane, W, H) {
  const hd = (plane.heading * Math.PI) / 180;
  const pd = (plane.pitch * Math.PI) / 180;
  const fwd = { x: Math.sin(hd) * Math.cos(pd), y: Math.sin(pd), z: -Math.cos(hd) * Math.cos(pd) };
  const right = { x: Math.cos(hd), y: 0, z: Math.sin(hd) };
  const up = {
    x: -Math.sin(hd) * Math.sin(pd), y: Math.cos(pd), z: Math.cos(hd) * Math.sin(pd),
  };
  const back = 17, lift = 5.2;
  const pos = {
    x: plane.x - fwd.x * back + up.x * lift,
    y: plane.y - fwd.y * back + up.y * lift,
    z: plane.z - fwd.z * back + up.z * lift,
  };
  const f = (H / 2) / Math.tan((62 * Math.PI) / 360);
  return { pos, fwd, right, up, f, W, H, roll: plane.roll };
}

// Project a world point to screen space; null when behind the camera.
function project(cam, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 6) return null;
  let sx = cam.W / 2 + (cx / cz) * cam.f;
  let sy = cam.H / 2 - (cy / cz) * cam.f;
  // Roll the picture around the centre, part-way with the plane.
  const roll = (cam.roll * Math.PI) / 180 * 0.55;
  const ox = sx - cam.W / 2, oy = sy - cam.H / 2;
  const c = Math.cos(roll), s = Math.sin(roll);
  sx = cam.W / 2 + ox * c - oy * s;
  sy = cam.H / 2 + ox * s + oy * c;
  return { x: sx, y: sy, d: cz };
}

function drawSky(ctx, cam, W, H, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a3f66');
  g.addColorStop(0.35, '#7d8fb5');
  g.addColorStop(0.55, '#e8a56b');
  g.addColorStop(0.68, '#f7c489');
  g.addColorStop(1, '#3d5a80');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Dawn sun, low in the east, with a wide glow.
  const az = (SUN.azimuth * Math.PI) / 180, el = (SUN.elevation * Math.PI) / 180;
  const sunDir = { x: Math.sin(az) * Math.cos(el), y: Math.sin(el), z: -Math.cos(az) * Math.cos(el) };
  const sp = project(cam, cam.pos.x + sunDir.x * 6000, cam.pos.y + sunDir.y * 6000, cam.pos.z + sunDir.z * 6000);
  if (sp) {
    const glow = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 260);
    glow.addColorStop(0, 'rgba(255, 214, 140, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 170, 90, 0.45)');
    glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - 280, sp.y - 280, 560, 560);
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint stars still up in the high west.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 613) % 1000) / 1000 * W;
    const sy = ((i * 377) % 1000) / 1000 * H * 0.22;
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
}

function drawSea(ctx, cam, W, H) {
  // The horizon line: two far points at sea level, left and right.
  const L = project(cam, cam.pos.x - cam.right.x * 7000, 0, cam.pos.z - cam.right.z * 7000);
  const R = project(cam, cam.pos.x + cam.right.x * 7000, 0, cam.pos.z + cam.right.z * 7000);
  if (!L || !R) return;
  const g = ctx.createLinearGradient(0, Math.min(L.y, R.y), 0, H);
  g.addColorStop(0, '#e8965a');
  g.addColorStop(0.18, '#7d94a8');
  g.addColorStop(0.55, '#2e6b8f');
  g.addColorStop(1, '#174a6b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-20, L.y);
  ctx.lineTo(W + 20, R.y);
  ctx.lineTo(W + 20, H + 20);
  ctx.lineTo(-20, H + 20);
  ctx.closePath();
  ctx.fill();
  // Sun glitter on the water.
  const az = (SUN.azimuth * Math.PI) / 180;
  const gx = W / 2 + Math.sin(az - (Math.atan2(cam.fwd.x, -cam.fwd.z))) * W * 0.3;
  ctx.fillStyle = 'rgba(255, 210, 140, 0.20)';
  for (let i = 0; i < 26; i++) {
    const wob = Math.sin(i * 12.9898) * 140;
    const yy = Math.max(Math.min(L.y, R.y) + 30, 0) + i * ((H - Math.min(L.y, R.y)) / 26);
    const ww = 8 + ((i * 7) % 30);
    ctx.fillRect(gx + wob - ww / 2, yy, ww, 2.5);
  }
}

function drawDistantPeaks(ctx, cam, plane) {
  // Mountains beyond the terrain mesh (it only covers ±2250 m around the
  // plane) are drawn as hazed silhouettes so the volcano and far islands
  // still read on the horizon from out at sea.
  function silhouette(cx, cz, baseY, peakY, halfWidth, colorTop, colorBase) {
    const dist = Math.hypot(plane.x - cx, plane.z - cz);
    if (dist < 2000) return;
    const toX = cx - cam.pos.x, toZ = cz - cam.pos.z;
    const len = Math.hypot(toX, toZ) || 1;
    const px = -toZ / len, pz = toX / len;
    const summit = project(cam, cx, peakY, cz);
    const left = project(cam, cx - px * halfWidth, baseY, cz - pz * halfWidth);
    const right = project(cam, cx + px * halfWidth, baseY, cz + pz * halfWidth);
    if (!summit || !left || !right) return;
    const g = ctx.createLinearGradient(0, summit.y, 0, Math.max(left.y, right.y));
    g.addColorStop(0, colorTop);
    g.addColorStop(1, colorBase);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(summit.x, summit.y);
    ctx.lineTo(right.x, right.y);
    ctx.closePath();
    ctx.fill();
    return { summit, left, right };
  }
  const v = silhouette(VOLCANO.x, VOLCANO.z, 40, 868, 1500, '#8a7f78', '#7d8aa5');
  if (v) {
    // Snow cap on the summit.
    const cap = 0.22;
    const lx = v.left.x + (v.summit.x - v.left.x) * (1 - cap);
    const ly = v.left.y + (v.summit.y - v.left.y) * (1 - cap);
    const rx = v.right.x + (v.summit.x - v.right.x) * (1 - cap);
    const ry = v.right.y + (v.summit.y - v.right.y) * (1 - cap);
    ctx.fillStyle = 'rgba(232, 228, 218, 0.92)';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(v.summit.x, v.summit.y);
    ctx.lineTo(rx, ry);
    ctx.closePath();
    ctx.fill();
  }
  silhouette(-2650, 2250, 0, 130, 950, '#6f8a6a', '#7d8aa5');
  silhouette(2850, -2250, 0, 95, 850, '#6f8a6a', '#7d8aa5');
}

function drawTerrain(ctx, cam, plane) {
  const step = 150, half = 2250;
  const n = Math.floor((half * 2) / step) + 1;
  const ox = Math.round((plane.x - half) / step) * step;
  const oz = Math.round((plane.z - half) / step) * step;
  const pts = new Array(n * n);
  const hs = new Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ox + i * step, z = oz + j * step;
      const h = terrainHeight(x, z);
      hs[j * n + i] = h;
      pts[j * n + i] = h > 1.5 ? project(cam, x, h, z) : null;
    }
  }
  const quads = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      const hm = Math.max(hs[a], hs[b], hs[c], hs[d]);
      if (hm <= 1.5) continue;
      const p0 = pts[a], p1 = pts[b], p2 = pts[d], p3 = pts[c];
      if (!p0 || !p1 || !p2 || !p3) continue;
      const depth = (p0.d + p1.d + p2.d + p3.d) / 4;
      quads.push({ p0, p1, p2, p3, depth, x: ox + (i + 0.5) * step, z: oz + (j + 0.5) * step, h: hm });
    }
  }
  quads.sort((u, v) => v.depth - u.depth);
  for (const q of quads) {
    ctx.fillStyle = terrainColor(q.x, q.z, q.h);
    ctx.beginPath();
    ctx.moveTo(q.p0.x, q.p0.y);
    ctx.lineTo(q.p1.x, q.p1.y);
    ctx.lineTo(q.p2.x, q.p2.y);
    ctx.lineTo(q.p3.x, q.p3.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStrip(ctx, cam, key, plane) {
  const s = STRIPS[key];
  const dist = Math.hypot(plane.x - s.x, plane.z - s.z);
  if (dist > 4200) return;
  const hd = (s.heading * Math.PI) / 180;
  const fx = Math.sin(hd), fz = -Math.cos(hd);
  const rx = -fz, rz = fx;
  const corners = [];
  for (const [al, ac] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = s.x + fx * al * s.length / 2 + rx * ac * s.width / 2;
    const z = s.z + fz * al * s.length / 2 + rz * ac * s.width / 2;
    corners.push(project(cam, x, s.alt + 0.4, z));
  }
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = s.surface === 'sand' ? '#cbb98a' : '#43484f';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, 900 / dist);
  const dashes = 9;
  for (let i = 0; i < dashes; i++) {
    const t0 = -0.42 + (i / dashes) * 0.84;
    const t1 = t0 + 0.84 / dashes / 2;
    const a = project(cam, s.x + fx * t0 * s.length, s.alt + 0.5, s.z + fz * t0 * s.length);
    const b = project(cam, s.x + fx * t1 * s.length, s.alt + 0.5, s.z + fz * t1 * s.length);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Edge lights, glowing at dawn.
  if (dist < 1800) {
    ctx.fillStyle = '#ffd76a';
    ctx.shadowColor = '#ffb52e';
    ctx.shadowBlur = 10;
    for (let i = 0; i <= 8; i++) {
      const t = -0.5 + (i / 8);
      for (const side of [-1, 1]) {
        const p = project(cam,
          s.x + fx * t * s.length + rx * side * s.width / 2,
          s.alt + 1.2,
          s.z + fz * t * s.length + rz * side * s.width / 2);
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.5, 500 / dist), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
  }
  // Windsock at the strip entrance.
  const ws = project(cam, s.x - fx * s.length / 2 - rx * (s.width / 2 + 14), s.alt + 9, s.z - fz * s.length / 2 - rz * (s.width / 2 + 14));
  if (ws) {
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y + 14);
    ctx.lineTo(ws.x, ws.y - 6);
    ctx.stroke();
    ctx.fillStyle = '#ff7a2e';
    ctx.beginPath();
    ctx.moveTo(ws.x, ws.y - 6);
    ctx.lineTo(ws.x + 16, ws.y - 2);
    ctx.lineTo(ws.x, ws.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTown(ctx, cam, plane) {
  for (const b of TOWN) {
    const dist = Math.hypot(plane.x - b.x, plane.z - b.z);
    if (dist > 3200) continue;
    const p = project(cam, b.x, b.y + b.hgt, b.z);
    const pb = project(cam, b.x, b.y, b.z);
    if (!p || !pb) continue;
    const w = Math.max(2, (b.w * cam.f) / p.d);
    const h = Math.max(3, ((pb.y - p.y)));
    ctx.fillStyle = '#e6ddc9';
    ctx.fillRect(p.x - w / 2, p.y, w, h);
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2 - 1, p.y);
    ctx.lineTo(p.x, p.y - h * 0.45);
    ctx.lineTo(p.x + w / 2 + 1, p.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSmoke(ctx, cam, time) {
  for (let i = 0; i < 7; i++) {
    const t = ((time * 0.05 + i / 7) % 1);
    const y = VOLCANO.peak + 40 + t * 420;
    const x = VOLCANO.x + Math.sin(i * 2.4 + time * 0.1) * 30 + t * 160;
    const z = VOLCANO.z + Math.cos(i * 1.7) * 30 + t * 60;
    const p = project(cam, x, y, z);
    if (!p) continue;
    const r = (26 + t * 90) * cam.f / p.d;
    if (r < 2) continue;
    ctx.fillStyle = `rgba(120, 116, 112, ${0.34 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds(ctx, cam, time) {
  const list = [];
  for (const c of CLOUDS) {
    const x = c.x + ((time * c.drift) % 9000);
    const p = project(cam, x, c.y, c.z);
    if (!p) continue;
    list.push({ p, s: c.s, d: p.d });
  }
  list.sort((a, b) => b.d - a.d);
  for (const c of list) {
    const r = (c.s * cam.f) / c.d;
    if (r < 4) continue;
    ctx.fillStyle = 'rgba(255, 248, 238, 0.92)';
    for (const [ox, oy, k] of [[-0.5, 0.1, 0.55], [0, -0.08, 0.7], [0.5, 0.12, 0.5], [0.15, 0.18, 0.45]]) {
      ctx.beginPath();
      ctx.ellipse(c.p.x + ox * r, c.p.y + oy * r, r * k, r * k * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, cam, rings, plane, time) {
  for (const ring of rings) {
    if (ring.done) continue; // Collected rings are gone from the sky.
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) {
      if (ring.done) continue;
      // Off-screen or behind: an edge arrow points the way.
      const dx = ring.x - plane.x, dz = ring.z - plane.z;
      const brg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const rel = ((brg - plane.heading + 540) % 360) - 180;
      const edgeX = cam.W / 2 + Math.sin((rel * Math.PI) / 180) * cam.W * 0.42;
      ctx.fillStyle = ring.done ? 'rgba(120,220,140,0.9)' : 'rgba(255, 205, 92, 0.95)';
      ctx.beginPath();
      ctx.moveTo(edgeX, 84);
      ctx.lineTo(edgeX - 12, 66);
      ctx.lineTo(edgeX + 12, 66);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    const r = (ring.r * cam.f) / p.d;
    if (r < 3) continue;
    const pulse = 1 + Math.sin(time * 3 + ring.x) * 0.06;
    const rr = r * pulse;
    ctx.save();
    ctx.strokeStyle = ring.done ? 'rgba(120, 230, 150, 0.9)' : 'rgba(255, 205, 92, 0.95)';
    ctx.shadowColor = ring.done ? '#4ade80' : '#ffb52e';
    ctx.shadowBlur = 18;
    ctx.lineWidth = Math.max(3, rr * 0.14);
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ring.done ? 'rgba(120, 230, 150, 0.5)' : 'rgba(255, 240, 200, 0.55)';
    ctx.lineWidth = Math.max(1.5, rr * 0.05);
    ctx.setLineDash([rr * 0.28, rr * 0.2]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (!ring.done && p.d < 1400) {
      ctx.fillStyle = '#fff3d0';
      ctx.font = `bold ${Math.max(13, Math.min(22, 9000 / p.d))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(p.d)} m`, p.x, p.y - rr - 10);
    }
  }
}

function drawPlaneShadow(ctx, cam, plane, spriteX, spriteY) {
  const g = terrainHeight(plane.x, plane.z);
  if (plane.y - g > 500) return;
  if (plane.onGround) {
    // Parked on a strip: the shadow sits right under the drawn plane.
    ctx.fillStyle = 'rgba(10, 20, 30, 0.32)';
    ctx.beginPath();
    ctx.ellipse(spriteX, spriteY + 92, 74, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const p = project(cam, plane.x, g + 1, plane.z);
  if (!p) return;
  const r = clamp((26 * cam.f) / p.d, 4, 90) * clamp(1 - (plane.y - g) / 500, 0.25, 1);
  ctx.fillStyle = `rgba(10, 20, 30, ${0.30 * clamp(1 - (plane.y - g) / 500, 0.2, 1)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The rescue plane, drawn in chase view: red-and-white STOL bush plane
// with a rescue-cross roundel, spinning prop and blinking nav lights.
// cyFrac puts it lower on title screens so the text clears it.
export function drawPlane(ctx, plane, W, H, time, cyFrac = 0.60, scale = 1, cxFrac = 0.5) {
  const cx = W * cxFrac, cy = H * cyFrac;
  const size = Math.min(W, H) * 0.46 * scale;
  const u = size / 340;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((plane.roll * Math.PI) / 180 * 0.9 - (plane.pitch * Math.PI) / 180 * 0.25);
  ctx.scale(1, 1);
  // Wings.
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(-168 * u, -6 * u);
  ctx.quadraticCurveTo(-120 * u, -26 * u, 0, -22 * u);
  ctx.quadraticCurveTo(120 * u, -26 * u, 168 * u, -6 * u);
  ctx.quadraticCurveTo(120 * u, 6 * u, 0, 8 * u);
  ctx.quadraticCurveTo(-120 * u, 6 * u, -168 * u, -6 * u);
  ctx.fill();
  // Red wingtips with the rescue-cross roundel on the left wing.
  ctx.fillStyle = '#d23b2e';
  ctx.beginPath();
  ctx.moveTo(-168 * u, -6 * u);
  ctx.lineTo(-138 * u, -20 * u);
  ctx.lineTo(-138 * u, 2 * u);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(168 * u, -6 * u);
  ctx.lineTo(138 * u, -20 * u);
  ctx.lineTo(138 * u, 2 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d23b2e';
  ctx.beginPath();
  ctx.arc(-108 * u, -10 * u, 13 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-112 * u, -12.5 * u, 8 * u, 5 * u);
  ctx.fillRect(-110.5 * u, -14 * u, 5 * u, 8 * u);
  // Fuselage: wide at the tail (near the viewer), tapering to the nose.
  const fg = ctx.createLinearGradient(0, 30 * u, 0, -120 * u);
  fg.addColorStop(0, '#c93327');
  fg.addColorStop(0.45, '#e8e4da');
  fg.addColorStop(1, '#f4f1e8');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-30 * u, 66 * u);
  ctx.quadraticCurveTo(-34 * u, -40 * u, -16 * u, -118 * u);
  ctx.quadraticCurveTo(0, -128 * u, 16 * u, -118 * u);
  ctx.quadraticCurveTo(34 * u, -40 * u, 30 * u, 66 * u);
  ctx.quadraticCurveTo(0, 78 * u, -30 * u, 66 * u);
  ctx.fill();
  // Red cheatline down the fuselage.
  ctx.fillStyle = '#d23b2e';
  ctx.fillRect(-31 * u, 8 * u, 62 * u, 7 * u);
  // Windshield.
  ctx.fillStyle = '#22303e';
  ctx.beginPath();
  ctx.moveTo(-13 * u, -96 * u);
  ctx.lineTo(13 * u, -96 * u);
  ctx.lineTo(17 * u, -72 * u);
  ctx.lineTo(-17 * u, -72 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-11 * u, -94 * u, 22 * u, 4 * u);
  // Registration.
  ctx.fillStyle = '#1d2733';
  ctx.font = `bold ${13 * u}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('CENDRA-7', 0, 44 * u);
  // Tail: horizontal stabiliser and red fin.
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(-62 * u, 52 * u);
  ctx.lineTo(62 * u, 52 * u);
  ctx.lineTo(48 * u, 70 * u);
  ctx.lineTo(-48 * u, 70 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d23b2e';
  ctx.beginPath();
  ctx.moveTo(-14 * u, 60 * u);
  ctx.lineTo(-8 * u, 96 * u);
  ctx.lineTo(8 * u, 96 * u);
  ctx.lineTo(14 * u, 60 * u);
  ctx.closePath();
  ctx.fill();
  // Propeller: translucent disc and two blades spinning.
  ctx.save();
  ctx.translate(0, -122 * u);
  ctx.fillStyle = 'rgba(200, 210, 220, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 40 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = 'rgba(40, 44, 50, 0.75)';
  ctx.fillRect(-3 * u, -40 * u, 6 * u, 80 * u);
  ctx.rotate(Math.PI / 2);
  ctx.fillRect(-3 * u, -40 * u, 6 * u, 80 * u);
  ctx.restore();
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(0, -122 * u, 7 * u, 0, Math.PI * 2);
  ctx.fill();
  // Nav lights: red left, green right, blinking white tail.
  const blink = Math.sin(time * 6) > 0;
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath(); ctx.arc(-168 * u, -6 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2eff5e';
  ctx.beginPath(); ctx.arc(168 * u, -6 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 74 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, game, W, H, time) {
  const cam = makeCamera(game.plane, W, H);
  drawSky(ctx, cam, W, H, time);
  drawSea(ctx, cam, W, H);
  drawDistantPeaks(ctx, cam, game.plane);
  drawTerrain(ctx, cam, game.plane);
  for (const key of Object.keys(STRIPS)) drawStrip(ctx, cam, key, game.plane);
  drawTown(ctx, cam, game.plane);
  drawSmoke(ctx, cam, time);
  drawClouds(ctx, cam, time);
  drawRings(ctx, cam, game.rings, game.plane, time);
  const spriteX = W * (game.planeCx ?? 0.5);
  const spriteY = H * (game.planeCy ?? 0.60);
  drawPlaneShadow(ctx, cam, game.plane, spriteX, spriteY);
  drawPlane(ctx, game.plane, W, H, time, game.planeCy ?? 0.60, game.planeScale ?? 1, game.planeCx ?? 0.5);
  return cam;
}

export { project, clamp };
