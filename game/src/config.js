// Merapi Dawn Rescue — shared tuning numbers and the three rescue legs.
// All distances in metres, speeds in m/s, angles in degrees. One knot is
// 0.514444 m/s and one foot is 0.3048 m; the HUD converts for display.
export const WORLD = {
  size: 9000,
  seaLevel: 0,
  gravity: 9.8,
};

export const PLANE = {
  cruiseSpeed: 58,
  maxSpeed: 82,
  stallSpeed: 30,
  stallSpeedFlaps: 24,
  maxPitch: 20,
  maxRoll: 48,
  rollRate: 110,
  pitchRate: 55,
  turnFactor: 0.85,
  throttleAccel: 0.45,
  climbPower: 7.5,
  fuelDrainBase: 0.32,
  fuelDrainThrottle: 0.55,
  fuelCapacity: 100,
  propRadius: 1.6,
};

// A leg is: two glowing approach rings, then a short strip to land on.
// Hikers wait at the strip; landing refuels the plane and boards them.
export const LEGS = [
  {
    name: 'LEG 1 — TERRACE STRIP',
    brief: 'Hikers are stranded on the volcano terraces. Thread the rings, then land on Terrace Strip.',
    startStrip: 'pantai',
    rings: [
      { x: 1500, y: 300, z: 1100, r: 38 },
      { x: 500, y: 520, z: 300, r: 38 },
    ],
    strip: 'terrace',
    hikers: 3,
    parSeconds: 150,
  },
  {
    name: 'LEG 2 — HARBOUR STRIP',
    brief: 'A fishing crew is cut off by the tide on the north island. Fly low over the harbour, then land.',
    startStrip: 'terrace',
    rings: [
      { x: -1400, y: 320, z: 700, r: 38 },
      { x: -2300, y: 260, z: 1700, r: 38 },
    ],
    strip: 'harbour',
    hikers: 4,
    parSeconds: 150,
  },
  {
    name: 'LEG 3 — CORAL STRIP',
    brief: 'Last group: a school trip sheltering on the coral islet. Dawn is breaking — bring them home.',
    startStrip: 'harbour',
    rings: [
      { x: 400, y: 520, z: -600, r: 38 },
      { x: 2100, y: 280, z: -1600, r: 38 },
    ],
    strip: 'coral',
    hikers: 5,
    parSeconds: 150,
  },
];

// Short grass strips carved into the islands. heading is the landing
// direction in degrees (0 = north, 90 = east). alt is the strip height.
export const STRIPS = {
  pantai: {
    name: 'PANTAI STRIP', x: 2300, z: 1900, heading: 270, length: 460, width: 34,
    alt: 14, surface: 'grass',
  },
  terrace: {
    name: 'TERRACE STRIP', x: -950, z: -750, heading: 45, length: 380, width: 30,
    alt: 96, surface: 'grass',
  },
  harbour: {
    name: 'HARBOUR STRIP', x: -2650, z: 2250, heading: 120, length: 400, width: 30,
    alt: 10, surface: 'grass',
  },
  coral: {
    name: 'CORAL STRIP', x: 2850, z: -2250, heading: 200, length: 360, width: 28,
    alt: 8, surface: 'sand',
  },
};

export const SCORES = {
  ring: 250,
  rescuePerHiker: 150,
  landingPerfect: 500,
  landingGood: 300,
  landingRough: 120,
  parBonusPerSecond: 4,
};

export const SUN = { azimuth: 92, elevation: 9 };
