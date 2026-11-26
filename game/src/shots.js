// Merapi Dawn Rescue — the screenshot scenes behind ?shot=start|play|land|end.
// Each one sets up a real moment of the game and flies it forward with a
// simple autopilot, so the frame is what playing really looks like and the
// same seed always gives the same frame.
import { LEGS, STRIPS, SCORES } from './config.js';
import { makePlane, placeOnStrip, placeInAir, stepPlane, bearingTo, angleDelta } from './physics.js';
import { terrainHeight } from './terrain.js';

const STEP = 1 / 60;

// Steer toward the current target: bank toward its bearing, pitch to hold
// its altitude, throttle to hold cruise speed.
function autopilot(game, dt) {
  const p = game.plane;
  const target = game.nextTarget;
  let desiredHeading = p.heading;
  let desiredAlt = p.y;
  if (target) {
    let tx = target.x, tz = target.z;
    if (target.kind === 'strip' && game.approachOffset) {
      // Fly the approach offset from the centreline so the strip stays
      // visible beside the plane instead of hiding behind it.
      const s = STRIPS[game.leg.strip];
      const hd = (s.heading * Math.PI) / 180;
      const rx = Math.cos(hd), rz = Math.sin(hd);
      tx += rx * game.approachOffset;
      tz += rz * game.approachOffset;
    }
    const { dist, brg } = bearingTo(p, tx, tz);
    desiredHeading = brg;
    if (target.kind === 'ring') {
      const ring = game.rings[game.ringIndex];
      // Hold a little below the ring so it stays visible above the plane.
      desiredAlt = (ring ? ring.y : 320) - 45;
    } else {
      // Mountain-strip approach: stay high while far out, then glide down
      // to the strip instead of flying into the slope below it.
      const s = STRIPS[game.leg.strip];
      desiredAlt = s.alt + (dist > 500 ? 220 : 30 + dist * 0.12);
    }
  }
  const turn = angleDelta(p.heading, desiredHeading);
  const roll = Math.max(-1, Math.min(1, turn / 25));
  const altErr = desiredAlt - p.y;
  const pitch = Math.max(-1, Math.min(1, altErr / 60));
  let throttle = 0;
  if (p.speed < 52) throttle = 1;
  else if (p.speed > 62) throttle = -1;
  if (p.onGround) throttle = 1;
  return { pitch, roll, rudder: 0, throttle, flaps: false };
}

function flyForward(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const input = autopilot(game, STEP);
    const event = stepPlane(game.plane, input, STEP);
    if (event.startsWith('landed:')) break;
    if (event === 'crashed' || event === 'ditched') break;
    // Ring collection, as the game does it.
    if (game.ringIndex < game.rings.length) {
      const ring = game.rings[game.ringIndex];
      const dx = game.plane.x - ring.x, dy = game.plane.y - ring.y, dz = game.plane.z - ring.z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < ring.r) {
        ring.done = true;
        game.ringIndex += 1;
        game.ringsFlown += 1;
        game.score += SCORES.ring;
        if (game.ringIndex < game.rings.length) {
          const r = game.rings[game.ringIndex];
          game.nextTarget = { kind: 'ring', x: r.x, z: r.z };
        } else {
          const s = STRIPS[game.leg.strip];
          game.nextTarget = { kind: 'strip', name: s.name, x: s.x, z: s.z };
        }
      }
    }
    game.time += STEP;
  }
}

function setLeg(game, index, score, rescued, fuel, timeLeft) {
  game.legIndex = index;
  game.leg = LEGS[index];
  game.rings = game.leg.rings.map((r) => ({ ...r, done: false }));
  game.ringIndex = 0;
  game.score = score;
  game.rescued = rescued;
  game.fuel = fuel;
  game.timeLeft = timeLeft;
  game.time = 12.5;
  game.bannerUntil = 0;
  game.bannerTitle = '';
  game.bannerText = '';
}

// Set `game` to the named scene and return the screen to draw and the time.
export function stageShot(name, game) {
  game.plane = makePlane();
  if (name === 'play') {
    // Mid-flight on leg 1: closing on the first ring with Terrace Strip
    // and the volcano beyond it.
    setLeg(game, 0, 1000, 0, 78, 96);
    game.nextTarget = { kind: 'ring', x: game.rings[0].x, z: game.rings[0].z };
    placeInAir(game.plane, 2200, 330, 1600, 306, 56, 0.66);
    flyForward(game, 6);
    return { screen: 'play', time: game.time, won: false };
  }
  if (name === 'land') {
    // Final approach to Terrace Strip: flaps out, ring flown, the strip
    // filling the frame ahead and the terraces below. The plane flies 70 m
    // left of the centreline so the strip stays visible beside it.
    setLeg(game, 1, 2350, 7, 64, 71);
    game.rings.forEach((r) => { r.done = true; });
    game.ringIndex = 2;
    game.ringsFlown = 3;
    const s = STRIPS.terrace;
    game.nextTarget = { kind: 'strip', name: s.name, x: s.x, z: s.z };
    game.approachOffset = -70;
    game.planeCx = 0.44;
    const hd = (s.heading * Math.PI) / 180;
    const fx = Math.sin(hd), fz = -Math.cos(hd);
    const rx = Math.cos(hd), rz = Math.sin(hd);
    placeInAir(game.plane,
      s.x - fx * 650 - rx * 70, s.alt + 200, s.z - fz * 650 - rz * 70,
      s.heading, 44, 0.42);
    game.plane.flaps = true;
    flyForward(game, 6);
    return { screen: 'play', time: game.time, won: false };
  }
  if (name === 'end') {
    // Mission complete: the plane sits on Coral Strip at dawn, every
    // hiker home, score tallied.
    setLeg(game, 2, 4860, 12, 100, 42);
    game.rings.forEach((r) => { r.done = true; });
    game.ringIndex = 2;
    game.ringsFlown = 6;
    game.landings = 3;
    game.rescued = 12;
    game.won = true;
    game.endReason = '';
    game.planeCx = 0.68;
    placeOnStrip(game.plane, STRIPS.coral, 0);
    game.plane.heading = 200;
    game.groundClearance = 0;
    return { screen: 'end', time: game.time, won: true };
  }
  // start: title over a dawn vista — the plane cruises over the sea toward
  // the volcano and its terraces, the first ring ahead.
  setLeg(game, 0, 0, 0, 100, 150);
  game.nextTarget = { kind: 'ring', x: game.rings[0].x, z: game.rings[0].z };
  game.hideTopCentre = true;
  placeInAir(game.plane, 3400, 420, 2900, 311, 52, 0.55);
  game.plane.propAngle = 2.4;
  game.groundClearance = 380;
  game.time = 8.6; // Timed so the title's blinking prompt is lit.
  game.planeCy = 0.72;
  game.planeScale = 0.8;
  return { screen: 'title', time: game.time, won: false };
}

export { terrainHeight };
