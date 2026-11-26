// Merapi Dawn Rescue — the flight model: an arcade STOL plane with throttle,
// pitch, banked turns, rudder, flaps, stall sink and ground handling.
import { PLANE, WORLD } from './config.js';
import { terrainHeight, stripAt } from './terrain.js';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function angleDelta(a, b) {
  let d = ((b - a + 540) % 360) - 180;
  return d;
}

export function makePlane() {
  return {
    x: 0, y: 0, z: 0,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    flaps: false, gearDown: true,
    verticalSpeed: 0,
    onGround: true,
    stalled: false,
    propAngle: 0,
  };
}

// Place the plane on a strip, facing its heading, ready to roll.
export function placeOnStrip(plane, strip, throttle = 0) {
  plane.x = strip.x;
  plane.z = strip.z;
  plane.y = strip.alt + 1.6;
  plane.heading = strip.heading;
  plane.pitch = 0;
  plane.roll = 0;
  plane.speed = 0;
  plane.throttle = throttle;
  plane.verticalSpeed = 0;
  plane.onGround = true;
  plane.stalled = false;
}

export function placeInAir(plane, x, y, z, heading, speed, throttle = 0.62) {
  plane.x = x; plane.y = y; plane.z = z;
  plane.heading = heading;
  plane.pitch = 0;
  plane.roll = 0;
  plane.speed = speed;
  plane.throttle = throttle;
  plane.verticalSpeed = 0;
  plane.onGround = false;
  plane.stalled = false;
}

// One fixed step. input: { pitch: -1..1, roll: -1..1, rudder: -1..1,
// throttle: -1..1 (change), flaps: bool }. Returns an event string or ''.
export function stepPlane(plane, input, dt) {
  const stallSpeed = plane.flaps ? PLANE.stallSpeedFlaps : PLANE.stallSpeed;

  plane.throttle = clamp(plane.throttle + input.throttle * PLANE.throttleAccel * dt, 0, 1);
  if (input.flaps) plane.flaps = !plane.flaps;

  // Attitude follows the stick, easing back toward level hands-off.
  const targetRoll = input.roll * PLANE.maxRoll;
  plane.roll += clamp(targetRoll - plane.roll, -PLANE.rollRate * dt, PLANE.rollRate * dt);
  if (input.roll === 0) plane.roll *= Math.max(0, 1 - 0.55 * dt);
  const targetPitch = input.pitch * PLANE.maxPitch;
  plane.pitch += clamp(targetPitch - plane.pitch, -PLANE.pitchRate * dt, PLANE.pitchRate * dt);
  if (input.pitch === 0) plane.pitch *= Math.max(0, 1 - 0.25 * dt);

  // Banked turn plus a touch of rudder: banking right turns right.
  plane.heading = (plane.heading + plane.roll * PLANE.turnFactor * dt
    + input.rudder * 14 * dt + 360) % 360;

  // Speed chases the throttle, trading with climb and dive.
  const vTarget = 22 + plane.throttle * (PLANE.maxSpeed - 22) - (plane.flaps ? 9 : 0);
  plane.speed += (vTarget - plane.speed) * 0.45 * dt;
  plane.speed -= Math.sin((plane.pitch * Math.PI) / 180) * WORLD.gravity * 0.55 * dt;
  if (plane.onGround) plane.speed = Math.max(0, plane.speed - 2.5 * dt);
  plane.speed = clamp(plane.speed, 0, PLANE.maxSpeed + 12);

  // Vertical speed: pitch and power lift, stall sinks.
  plane.stalled = !plane.onGround && plane.speed < stallSpeed;
  let vy = plane.speed * Math.sin((plane.pitch * Math.PI) / 180)
    + (plane.throttle - 0.32) * PLANE.climbPower;
  if (plane.stalled) vy -= (stallSpeed - plane.speed) * 1.6;
  if (plane.flaps && !plane.onGround) vy -= 1.5;
  plane.verticalSpeed = vy;

  const hd = (plane.heading * Math.PI) / 180;
  const pd = (plane.pitch * Math.PI) / 180;
  const forward = Math.cos(pd) * plane.speed * dt;
  plane.x += Math.sin(hd) * forward;
  plane.z -= Math.cos(hd) * forward;
  if (!plane.onGround) plane.y += vy * dt;
  plane.propAngle += (2 + plane.throttle * 26) * dt;

  // World edge: turn the plane gently back toward the islands.
  const dist = Math.hypot(plane.x, plane.z);
  if (dist > 4300) {
    const home = (Math.atan2(-plane.x, -plane.z) * 180) / Math.PI;
    plane.heading += clamp(angleDelta(plane.heading, home), -30 * dt, 30 * dt);
  }

  // Ground contact.
  const groundNow = terrainHeight(plane.x, plane.z);
  if (plane.y <= groundNow + 1.6) {
    if (plane.onGround) {
      plane.y = groundNow + 1.6;
      return '';
    }
    const strip = stripAt(plane.x, plane.z);
    const align = strip
      ? Math.min(
        Math.abs(angleDelta(plane.heading, strip.strip.heading)),
        Math.abs(angleDelta(plane.heading, (strip.strip.heading + 180) % 360)),
      )
      : 999;
    const gentle = vy > -7 && plane.speed < 58;
    if (strip && gentle && align < 28) {
      plane.onGround = true;
      plane.y = groundNow + 1.6;
      plane.pitch = 0;
      plane.roll = 0;
      const quality = vy > -3 && plane.speed < 45 && align < 10 ? 'perfect'
        : vy > -5 && align < 18 ? 'good' : 'rough';
      return 'landed:' + strip.key + ':' + quality;
    }
    if (groundNow <= 1.2) return 'ditched';
    return 'crashed';
  }
  if (plane.onGround && plane.speed > (plane.flaps ? 26 : 31) && plane.pitch > 2) {
    plane.onGround = false;
    return 'takeoff';
  }
  return '';
}

// Distance and bearing from the plane to a point, for the HUD.
export function bearingTo(plane, tx, tz) {
  const dx = tx - plane.x, dz = tz - plane.z;
  const dist = Math.hypot(dx, dz);
  const brg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return { dist, brg: (brg + 360) % 360 };
}

export { clamp, angleDelta };
