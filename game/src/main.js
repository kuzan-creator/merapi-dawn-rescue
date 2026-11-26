// Merapi Dawn Rescue — the game: screens, the three-leg rescue mission,
// rings, landings, fuel, score and the main loop.
import { LEGS, STRIPS, SCORES, PLANE } from './config.js';
import { makePlane, placeOnStrip, placeInAir, stepPlane, bearingTo } from './physics.js';
import { terrainHeight } from './terrain.js';
import { makeSound } from './audio.js';
import { makeInput } from './input.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawPause, drawEnd } from './hud.js';
import { stageShot } from './shots.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_PAUSE = 'pause';
const SCREEN_END = 'end';

function makeGame() {
  return {
    screen: SCREEN_TITLE,
    plane: makePlane(),
    legIndex: 0,
    leg: LEGS[0],
    rings: [],
    ringIndex: 0,
    ringsFlown: 0,
    landings: 0,
    rescued: 0,
    totalHikers: LEGS.reduce((n, l) => n + l.hikers, 0),
    score: 0,
    fuel: PLANE.fuelCapacity,
    timeLeft: LEGS[0].parSeconds,
    legTime: 0,
    groundClearance: 9999,
    nextTarget: null,
    bannerTitle: '',
    bannerText: '',
    bannerUntil: 0,
    endReason: '',
    best: 0,
    time: 0,
    pickupTimer: 0,
    landingQuality: '',
    won: false,
    muted: false,
  };
}

function startLeg(game, index, fromStrip) {
  game.legIndex = index;
  game.leg = LEGS[index];
  game.rings = game.leg.rings.map((r) => ({ ...r, done: false }));
  game.ringIndex = 0;
  game.timeLeft = game.leg.parSeconds;
  game.legTime = 0;
  game.pickupTimer = 0;
  const strip = STRIPS[fromStrip || game.leg.startStrip];
  placeOnStrip(game.plane, strip, 0);
  game.planeCy = 0.60;
  game.planeScale = 1;
  game.planeCx = 0.5;
  game.hideTopCentre = false;
  game.bannerTitle = game.leg.name;
  game.bannerText = game.leg.brief;
  game.bannerUntil = game.time + 5;
  updateTarget(game);
}

function updateTarget(game) {
  if (game.ringIndex < game.rings.length) {
    const r = game.rings[game.ringIndex];
    game.nextTarget = { kind: 'ring', x: r.x, z: r.z };
  } else {
    const s = STRIPS[game.leg.strip];
    game.nextTarget = { kind: 'strip', name: s.name, x: s.x, z: s.z };
  }
}

function endGame(game, won, reason) {
  game.screen = SCREEN_END;
  game.won = won;
  game.endReason = reason;
  if (won) game.sound.win();
  else game.sound.crash();
  try {
    const best = Number(localStorage.getItem('merapi-dawn-rescue-best') || 0);
    if (game.score > best) localStorage.setItem('merapi-dawn-rescue-best', String(game.score));
    game.best = Math.max(best, game.score);
  } catch { /* storage unavailable: best stays in memory */ }
}

function landPlane(game, stripKey, quality) {
  game.landings += 1;
  game.landingQuality = quality;
  game.sound.touchdown();
  const points = quality === 'perfect' ? SCORES.landingPerfect
    : quality === 'good' ? SCORES.landingGood : SCORES.landingRough;
  game.score += points;
  game.pickupTimer = 2.2;
  game.bannerTitle = quality === 'perfect' ? 'PERFECT LANDING  +' + points
    : quality === 'good' ? 'GOOD LANDING  +' + points : 'ROUGH LANDING  +' + points;
  game.bannerText = 'Hikers boarding — refuelling…';
  game.bannerUntil = game.time + 2.2;
}

function finishLeg(game) {
  const leg = game.leg;
  game.rescued += leg.hikers;
  game.score += leg.hikers * SCORES.rescuePerHiker;
  game.score += Math.max(0, Math.round(game.timeLeft)) * SCORES.parBonusPerSecond;
  game.fuel = PLANE.fuelCapacity;
  game.sound.pickup();
  if (game.legIndex + 1 >= LEGS.length) {
    endGame(game, true, '');
    return;
  }
  startLeg(game, game.legIndex + 1, game.leg.strip);
}

function stepGame(game, input, dt) {
  const p = game.plane;
  game.time += dt;
  game.legTime += dt;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    endGame(game, false, 'OUT OF TIME');
    return;
  }
  // Fuel drains with throttle; empty tanks end the flight.
  game.fuel -= (PLANE.fuelDrainBase + p.throttle * PLANE.fuelDrainThrottle) * dt;
  if (game.fuel <= 0) {
    game.fuel = 0;
    if (!p.onGround) {
      endGame(game, false, 'OUT OF FUEL');
      return;
    }
  }
  const ground = terrainHeight(p.x, p.z);
  game.groundClearance = p.y - ground;
  const event = stepPlane(p, input, dt);
  if (event.startsWith('landed:')) {
    const [, stripKey, quality] = event.split(':');
    if (stripKey === game.leg.strip && game.ringIndex >= game.rings.length) {
      landPlane(game, stripKey, quality);
    } else if (stripKey === game.leg.strip) {
      game.bannerTitle = 'WRONG ORDER — FLY THE RINGS FIRST';
      game.bannerText = 'The hikers need you to thread the golden rings before you land.';
      game.bannerUntil = game.time + 3;
      p.onGround = false;
      p.y = ground + 12;
      p.speed = Math.max(p.speed, 40);
    } else {
      game.bannerTitle = 'WRONG STRIP';
      game.bannerText = 'This is not the strip the hikers are waiting on. Take off and follow the rings.';
      game.bannerUntil = game.time + 3;
      p.onGround = false;
      p.y = ground + 12;
      p.speed = Math.max(p.speed, 40);
    }
  } else if (event === 'crashed') {
    endGame(game, false, 'CRASHED INTO TERRAIN');
    return;
  } else if (event === 'ditched') {
    endGame(game, false, 'DITCHED IN THE SEA');
    return;
  }
  // Rings: crossing the ring's plane inside its radius collects it.
  if (game.ringIndex < game.rings.length) {
    const ring = game.rings[game.ringIndex];
    const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < ring.r) {
      ring.done = true;
      game.ringIndex += 1;
      game.ringsFlown += 1;
      game.score += SCORES.ring;
      game.sound.ring();
      updateTarget(game);
    }
  }
  // Boarding: once stopped on the right strip after the rings, the leg ends.
  if (game.pickupTimer > 0) {
    game.pickupTimer -= dt;
    p.speed = Math.max(0, p.speed - 30 * dt);
    p.throttle = 0;
    if (game.pickupTimer <= 0 && p.speed < 2) finishLeg(game);
  }
  if (p.stalled && Math.sin(game.time * 8) > 0.6) game.sound.stall();
  game.sound.update(p.throttle, p.speed, p.onGround);
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const game = makeGame();
  game.sound = makeSound();
  const input = makeInput(canvas);
  try {
    game.best = Number(localStorage.getItem('merapi-dawn-rescue-best') || 0);
  } catch { /* no storage */ }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // Screenshot staging: ?shot=start|play|land|end&seed=N renders a fixed
  // moment of the real game, the way the kit's starter does it.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    const staged = stageShot(shot, game);
    drawWorld(ctx, game, canvas.width, canvas.height, staged.time);
    // Every screenshot keeps the HUD on screen: altitude, speed and heading
    // stay visible even behind the title and end overlays.
    if (staged.screen === SCREEN_TITLE) {
      drawHUD(ctx, game, canvas.width, canvas.height, staged.time);
      drawTitle(ctx, game, canvas.width, canvas.height, staged.time);
    } else if (staged.screen === SCREEN_END) {
      drawHUD(ctx, game, canvas.width, canvas.height, staged.time);
      drawEnd(ctx, game, canvas.width, canvas.height, staged.won);
    } else drawHUD(ctx, game, canvas.width, canvas.height, staged.time);
    document.title = 'Merapi Dawn Rescue — ' + shot;
    return;
  }

  startLeg(game, 0, 'pantai');
  game.screen = SCREEN_TITLE;
  let last = performance.now();
  let stallWarned = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const keys = input.poll();
    if (input.isDown('p') && !game.pPressed) {
      game.pPressed = true;
      if (game.screen === SCREEN_PLAY) game.screen = SCREEN_PAUSE;
      else if (game.screen === SCREEN_PAUSE) game.screen = SCREEN_PLAY;
    }
    if (!input.isDown('p')) game.pPressed = false;
    if (input.isDown('m') && !game.mPressed) {
      game.mPressed = true;
      game.muted = !game.muted;
      game.sound.setMuted(game.muted);
    }
    if (!input.isDown('m')) game.mPressed = false;
    if (input.isDown('r') && !game.rPressed) {
      game.rPressed = true;
      const fresh = makeGame();
      fresh.sound = game.sound;
      fresh.best = game.best;
      Object.assign(game, fresh);
      startLeg(game, 0, 'pantai');
      game.screen = SCREEN_PLAY;
    }
    if (!input.isDown('r')) game.rPressed = false;

    if (game.screen === SCREEN_TITLE) {
      // The title idles over a slow dawn cruise: the plane orbits over the
      // sea toward the volcano, prop turning, so the cover stays alive.
      if (!game.titleVista) {
        placeInAir(game.plane, 3400, 420, 2900, 311, 52, 0.55);
        game.titleVista = true;
      }
      game.hideTopCentre = true;
      game.time += dt;
      const tp = game.plane;
      tp.propAngle += dt * 4;
      tp.throttle = 0.55;
      tp.speed = 52;
      tp.heading = (tp.heading + 1.1 * dt) % 360;
      const thd = (tp.heading * Math.PI) / 180;
      tp.x += Math.sin(thd) * 52 * dt;
      tp.z -= Math.cos(thd) * 52 * dt;
      tp.y = 380 + Math.sin(game.time * 0.3) * 10;
      game.planeCy = 0.72;
      game.planeScale = 0.8;
      game.groundClearance = tp.y - terrainHeight(tp.x, tp.z);
      if (Math.hypot(tp.x, tp.z) > 5200) {
        placeInAir(tp, 3400, 420, 2900, 311, 52, 0.55);
      }
      drawWorld(ctx, game, canvas.width, canvas.height, game.time);
      drawHUD(ctx, game, canvas.width, canvas.height, game.time);
      drawTitle(ctx, game, canvas.width, canvas.height, game.time);
      if (input.consumeClick() || input.isDown('enter')) {
        game.sound.unlock();
        game.sound.click();
        game.screen = SCREEN_PLAY;
        startLeg(game, 0, 'pantai');
        game.plane.throttle = 0.55;
      }
    } else if (game.screen === SCREEN_PLAY) {
      game.sound.unlock();
      if (keys.flaps) game.sound.click();
      stepGame(game, keys, dt);
      drawWorld(ctx, game, canvas.width, canvas.height, game.time);
      drawHUD(ctx, game, canvas.width, canvas.height, game.time);
      if (game.plane.stalled && !stallWarned) stallWarned = true;
      if (!game.plane.stalled) stallWarned = false;
    } else if (game.screen === SCREEN_PAUSE) {
      drawWorld(ctx, game, canvas.width, canvas.height, game.time);
      drawHUD(ctx, game, canvas.width, canvas.height, game.time);
      drawPause(ctx, canvas.width, canvas.height);
    } else if (game.screen === SCREEN_END) {
      drawWorld(ctx, game, canvas.width, canvas.height, game.time);
      drawEnd(ctx, game, canvas.width, canvas.height, game.won);
      if (input.consumeClick() || input.isDown('enter')) {
        const fresh = makeGame();
        fresh.sound = game.sound;
        fresh.best = game.best;
        Object.assign(game, fresh);
        startLeg(game, 0, 'pantai');
        game.screen = SCREEN_PLAY;
      }
    }
    status.textContent = `Merapi Dawn Rescue: score ${game.score}, rescued ${game.rescued} of ${game.totalHikers}, fuel ${Math.round(game.fuel)} percent`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
