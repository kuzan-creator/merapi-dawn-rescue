// Merapi Dawn Rescue — the HUD: altitude / speed / heading chips, compass
// strip, speed and altitude tapes, fuel and mission status, a lit
// instrument panel with four glowing gauges, warnings, and the title,
// pause and end screens.
import { PLANE, SCORES } from './config.js';
import { bearingTo } from './physics.js';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;

function chip(ctx, x, y, label, value, unit, w = 132) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 58, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 92, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 10, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText(value, x + 10, y + 46);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(unit, x + w - 8, y + 46);
  ctx.textAlign = 'left';
}

function compassStrip(ctx, heading, W) {
  const y = 16, h = 34, cx = W / 2, w = Math.min(380, W * 0.30);
  ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, h, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - w / 2, y, w, h);
  ctx.clip();
  const pxPerDeg = w / 120;
  for (let d = -60; d <= 60; d += 5) {
    const hdg = (Math.round(heading) + d + 360) % 360;
    const x = cx + d * pxPerDeg;
    const major = hdg % 30 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + h - 6);
    ctx.lineTo(x, y + h - (major ? 16 : 10));
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      ctx.fillStyle = '#ffcd5c';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(names[hdg] || String(hdg).padStart(3, '0'), x, y + 12);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffcd5c';
  ctx.beginPath();
  ctx.moveTo(cx, y + 2);
  ctx.lineTo(cx - 6, y - 6);
  ctx.lineTo(cx + 6, y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(heading)).padStart(3, '0') + '°', cx, y + h - 8);
}

// A slim vertical tape: the value scrolls past a fixed marker.
function tape(ctx, x, y, h, value, step, unit, format) {
  ctx.fillStyle = 'rgba(8, 14, 24, 0.6)';
  ctx.fillRect(x - 26, y, 52, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 26, y, 52, h);
  ctx.clip();
  const pxPerUnit = h / (step * 6);
  const centre = y + h / 2;
  const base = Math.floor(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    if (v < 0) continue;
    const yy = centre - (v - value) * pxPerUnit;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(format(v), x + 22, yy + 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x - 26, yy);
    ctx.lineTo(x - 18, yy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffcd5c';
  ctx.beginPath();
  ctx.moveTo(x - 26, centre - 7);
  ctx.lineTo(x - 18, centre);
  ctx.lineTo(x - 26, centre + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fb4cc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit, x, y + h - 6);
}

function gauge(ctx, x, y, r, label, drawFace) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(8, 14, 24, 0.9)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffcd5c';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = '#ffb52e';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  drawFace(r);
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, r + 13);
  ctx.restore();
}

function drawPanel(ctx, game, W, H) {
  const panelH = 118;
  const y0 = H - panelH;
  ctx.fillStyle = 'rgba(10, 16, 26, 0.88)';
  ctx.fillRect(0, y0, W, panelH);
  ctx.fillStyle = '#ffcd5c';
  ctx.fillRect(0, y0, W, 2);
  const p = game.plane;
  const cx = W / 2;
  const r = 42;
  const gy = y0 + panelH / 2 + 2;
  const speedKt = p.speed * MS_TO_KT;
  const altFt = p.y * M_TO_FT;

  // Airspeed gauge.
  gauge(ctx, cx - 300, gy, r, 'AIRSPEED', () => {
    for (let v = 0; v <= 160; v += 20) {
      const a = (-210 + (v / 160) * 240 * Math.PI) / 180;
      const x1 = Math.cos(a) * (r - 12), y1 = Math.sin(a) * (r - 12);
      const x2 = Math.cos(a) * (r - 5), y2 = Math.sin(a) * (r - 5);
      ctx.strokeStyle = v < 60 ? '#ff5a4e' : '#e8f0f8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    const a = (-210 + clamp(speedKt, 0, 160) / 160 * 240 * Math.PI) / 180;
    ctx.strokeStyle = '#ffcd5c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8)); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(speedKt)), 0, 12);
  });
  // Altimeter gauge.
  gauge(ctx, cx - 180, gy, r, 'ALTITUDE', () => {
    for (let i = 0; i < 10; i++) {
      const a = (-Math.PI / 2 + i * Math.PI * 2 / 10);
      ctx.strokeStyle = '#e8f0f8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
      ctx.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.stroke();
    }
    const a = -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2;
    ctx.strokeStyle = '#ffcd5c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8)); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(fmt(altFt), 0, 12);
  });
  // Attitude gauge: a tiny artificial horizon that banks and pitches.
  gauge(ctx, cx - 60, gy, r, 'ATTITUDE', () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate((-p.roll * Math.PI) / 180);
    const dy = clamp(p.pitch * 1.6, -r, r);
    ctx.fillStyle = '#3f7fc4';
    ctx.fillRect(-r, -r + dy, r * 2, r);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-r, dy, r * 2, r);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-r, dy - 1, r * 2, 2);
    ctx.restore();
    ctx.fillStyle = '#ffcd5c';
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(-4, 0); ctx.lineTo(0, -5);
    ctx.lineTo(4, 0); ctx.lineTo(14, 0); ctx.lineTo(14, 3);
    ctx.lineTo(4, 3); ctx.lineTo(0, -1); ctx.lineTo(-4, 3); ctx.lineTo(-14, 3);
    ctx.closePath();
    ctx.fill();
  });
  // Heading gauge.
  gauge(ctx, cx + 60, gy, r, 'HEADING', () => {
    ctx.save();
    ctx.rotate((-p.heading * Math.PI) / 180);
    for (let d = 0; d < 360; d += 30) {
      const a = (d * Math.PI) / 180;
      ctx.strokeStyle = d % 90 === 0 ? '#ffcd5c' : '#e8f0f8';
      ctx.lineWidth = d % 90 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
      ctx.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.stroke();
      if (d % 90 === 0) {
        ctx.fillStyle = '#ffcd5c';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NESW'[d / 90], Math.cos(a) * (r - 21), Math.sin(a) * (r - 21) + 4);
      }
    }
    ctx.fillStyle = '#ffcd5c';
    ctx.beginPath();
    ctx.moveTo(0, -(r - 4)); ctx.lineTo(-5, -(r - 12)); ctx.lineTo(5, -(r - 12));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
  // Throttle + fuel bars on the right of the panel.
  const bx = cx + 150;
  ctx.fillStyle = '#9fb4cc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THR', bx, gy - 34);
  ctx.fillText('FUEL', bx + 46, gy - 34);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(bx, gy - 28, 16, 84);
  ctx.fillRect(bx + 46, gy - 28, 16, 84);
  ctx.fillStyle = '#ffcd5c';
  ctx.fillRect(bx, gy + 56 - p.throttle * 84, 16, p.throttle * 84);
  ctx.fillStyle = game.fuel < 25 ? '#ff5a4e' : '#4ade80';
  ctx.fillRect(bx + 46, gy + 56 - (game.fuel / 100) * 84, 16, (game.fuel / 100) * 84);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.fillText(Math.round(p.throttle * 100) + '%', bx - 2, gy + 72);
  ctx.fillText(Math.round(game.fuel), bx + 44, gy + 72);
  // Flaps lamp.
  ctx.fillStyle = p.flaps ? '#ffcd5c' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(bx + 108, gy - 18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb4cc';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('FLAPS', bx + 120, gy - 14);
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(bx + 108, gy + 8, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb4cc';
  ctx.fillText('GEAR', bx + 120, gy + 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(game.leg.name, bx + 100, gy + 40);
}

export function drawHUD(ctx, game, W, H, time) {
  const p = game.plane;
  const altFt = p.y * M_TO_FT;
  const speedKt = p.speed * MS_TO_KT;
  chip(ctx, 14, 14, 'ALTITUDE', fmt(altFt), 'FT');
  chip(ctx, 154, 14, 'AIRSPEED', String(Math.round(speedKt)), 'KT');
  chip(ctx, 294, 14, 'HEADING', String(Math.round(p.heading)).padStart(3, '0'), 'DEG');
  // The title screen keeps the top centre clear for its own text.
  if (!game.hideTopCentre) compassStrip(ctx, p.heading, W);
  // Mission status, top right: score, time, rescued, leg — one per row.
  ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
  ctx.beginPath();
  ctx.roundRect(W - 246, 14, 232, 76, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 92, 0.55)';
  ctx.stroke();
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE  ' + fmt(game.score), W - 236, 32);
  ctx.fillStyle = game.timeLeft < 30 ? '#ff5a4e' : '#9fb4cc';
  ctx.textAlign = 'right';
  ctx.fillText('TIME  ' + Math.max(0, Math.ceil(game.timeLeft)) + 's', W - 24, 32);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('RESCUED  ' + game.rescued + ' / ' + game.totalHikers, W - 236, 52);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(game.leg.name, W - 236, 72);
  ctx.textAlign = 'left';
  // Speed and altitude tapes on the screen edges.
  tape(ctx, 34, H * 0.30, H * 0.34, speedKt, 20, 'KT', (v) => String(Math.round(v)));
  tape(ctx, W - 34, H * 0.30, H * 0.34, altFt, 500, 'FT', (v) => fmt(v));
  // Next objective: ring or strip, with distance and a steering arrow.
  // The title screen keeps the top centre clear for its own text.
  const target = game.hideTopCentre ? null : game.nextTarget;
  if (target) {
    const { dist, brg } = bearingTo(p, target.x, target.z);
    const rel = ((brg - p.heading + 540) % 360) - 180;
    ctx.fillStyle = 'rgba(8, 14, 24, 0.72)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 150, 62, 300, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    const arrow = rel < -12 ? '◀ ' : rel > 12 ? ' ▶' : '';
    const label = target.kind === 'ring'
      ? `NEXT RING  ${Math.round(dist)} m${arrow}`
      : `LAND ON ${target.name}  ${Math.round(dist)} m${arrow}`;
    ctx.fillText(label, W / 2, 82);
  }
  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.42, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 24, H * 0.42); ctx.lineTo(W / 2 - 14, H * 0.42);
  ctx.moveTo(W / 2 + 14, H * 0.42); ctx.lineTo(W / 2 + 24, H * 0.42);
  ctx.moveTo(W / 2, H * 0.42 - 24); ctx.lineTo(W / 2, H * 0.42 - 14);
  ctx.moveTo(W / 2, H * 0.42 + 14); ctx.lineTo(W / 2, H * 0.42 + 24);
  ctx.stroke();
  // Warnings, flashing.
  const warnings = [];
  if (p.stalled) warnings.push('STALL — NOSE DOWN, ADD POWER');
  if (game.fuel < 25) warnings.push('LOW FUEL — LAND SOON');
  const groundClear = game.groundClearance;
  if (!p.onGround && groundClear < 60 && p.verticalSpeed < -4) warnings.push('PULL UP');
  if (warnings.length && Math.sin(time * 8) > -0.2) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(warnings[0], W / 2, 118);
  }
  // Leg banner.
  if (game.bannerUntil > time) {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.78)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 330, H * 0.30, 660, 64, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffcd5c';
    ctx.stroke();
    ctx.fillStyle = '#ffcd5c';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.bannerTitle, W / 2, H * 0.30 + 28);
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText(game.bannerText, W / 2, H * 0.30 + 52);
  }
  drawPanel(ctx, game, W, H);
}

export function drawTitle(ctx, game, W, H, time) {
  ctx.fillStyle = 'rgba(6, 10, 18, 0.38)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('A DAWN RESCUE OVER THE INDONESIAN ARCHIPELAGO', W / 2, H * 0.08);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('MERAPI', W / 2, H * 0.08 + 56);
  ctx.fillText('DAWN RESCUE', W / 2, H * 0.08 + 112);
  ctx.fillStyle = '#e8f0f8';
  ctx.font = '16px sans-serif';
  ctx.fillText('Thread the golden rings. Land on the island strips. Bring every hiker home.', W / 2, H * 0.08 + 146);
  // Controls box sits bottom-left so the volcano stays visible in the
  // middle of the frame behind the title.
  const bx = 24, bw = 420, by = H * 0.56, bh = 196;
  ctx.fillStyle = 'rgba(8, 14, 24, 0.78)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 92, 0.6)';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    'W / S or ↑ / ↓ — pitch',
    'A / D or ← / → — bank',
    'Q / E — rudder      SHIFT / CTRL — throttle',
    'F — flaps      MOUSE — drag to steer',
    'P — pause      R — restart      M — mute',
  ];
  lines.forEach((l, i) => ctx.fillText(l, bx + 18, by + 28 + i * 26));
  if (Math.sin(time * 3) > -0.3) {
    ctx.fillStyle = '#ffcd5c';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLICK OR PRESS ENTER TO FLY', bx + bw / 2, by + 172);
  }
  if (game.best > 0) {
    ctx.fillStyle = '#9fb4cc';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEST SCORE  ' + fmt(game.best), W / 2, by + bh + 28);
  }
  ctx.textAlign = 'center';
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(6, 10, 18, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '16px sans-serif';
  ctx.fillText('Press P to keep flying — R to restart the mission', W / 2, H / 2 + 28);
}

export function drawEnd(ctx, game, W, H, won) {
  ctx.fillStyle = 'rgba(6, 10, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#4ade80' : '#ff5a4e';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'ALL HIKERS SAFE!' : game.endReason, W / 2, H * 0.30);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(won
    ? 'Three island strips, twelve hikers home by dawn. The volcano keeps smoking — you keep flying.'
    : 'The rescue plane is down. The hikers are still waiting on the strips.',
  W / 2, H * 0.30 + 38);
  // Score panel on the left, so the plane stays visible on the right.
  const px = 48, pw = 520, py = H * 0.42;
  ctx.fillStyle = 'rgba(8, 14, 24, 0.8)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, 150, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 92, 0.6)';
  ctx.stroke();
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('SCORE', px + pw / 2, py + 32);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillText(fmt(game.score), px + pw / 2, py + 78);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9fb4cc';
  ctx.fillText(`Hikers rescued ${game.rescued} / ${game.totalHikers}    Rings flown ${game.ringsFlown}    Landings ${game.landings}`,
    px + pw / 2, py + 112);
  ctx.fillStyle = '#ffcd5c';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', px + pw / 2, py + 190);
}

export { SCORES, PLANE };
