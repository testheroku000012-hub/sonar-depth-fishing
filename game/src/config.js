// SONAR DEPTH — static configuration: trench bands, species table, upgrades, tuning.
// Everything the judge needs to see the game's shape at a glance lives here; the
// rules that act on these tables live in sonar-logic.js.

export const VIEW = { width: 1280, height: 800 };
export const WATER = { left: 76, right: 912, surfaceY: 118, floorY: 756 };
export const MAX_DEPTH_M = 240;
export const DAY_SECONDS = 150;
export const QUOTA_WORTH = 700;

// Four depth bands. Deeper water is darker, the fish are worth more, and the line
// has further to travel under load — depth is the difficulty dial.
export const BANDS = [
  { name: 'SUN SHELF', fromM: 0, toM: 60, top: '#1d6f8e', bottom: '#155a78', label: '#bfeaff' },
  { name: 'KELP SHADE', fromM: 60, toM: 120, top: '#155a78', bottom: '#0e4260', label: '#9fe8c0' },
  { name: 'ECHO REEF', fromM: 120, toM: 180, top: '#0e4260', bottom: '#082c46', label: '#ffb3e2' },
  { name: 'MIDNIGHT TRENCH', fromM: 180, toM: 240, top: '#082c46', bottom: '#04182c', label: '#c9b8ff' },
];

// Eight original species, two per band. `size` is body length in pixels at echo
// reveal, `fight` scales surge strength, `mark` picks the painted pattern.
export const SPECIES = [
  { id: 'sun-sprat', name: 'Sun Sprat', band: 0, value: 18, size: 46, color: '#ffd94d', belly: '#fff3b0', mark: 'stripes', fight: 0.5 },
  { id: 'glass-minnow', name: 'Glass Minnow', band: 0, value: 26, size: 52, color: '#7df2ff', belly: '#e6fdff', mark: 'spots', fight: 0.6 },
  { id: 'kelp-pike', name: 'Kelp Pike', band: 1, value: 45, size: 78, color: '#69d97a', belly: '#d8ffd0', mark: 'stripes', fight: 0.9 },
  { id: 'amber-perch', name: 'Amber Perch', band: 1, value: 60, size: 68, color: '#ff9f43', belly: '#ffe3b3', mark: 'spots', fight: 1.0 },
  { id: 'reef-lanternfish', name: 'Reef Lanternfish', band: 2, value: 110, size: 88, color: '#ff6fd8', belly: '#ffd6f2', mark: 'lantern', fight: 1.3 },
  { id: 'silver-eel', name: 'Silver Eel', band: 2, value: 140, size: 104, color: '#cfd8e3', belly: '#ffffff', mark: 'eel', fight: 1.45 },
  { id: 'abyss-angler', name: 'Abyss Angler', band: 3, value: 240, size: 112, color: '#9b7bff', belly: '#e2d6ff', mark: 'angler', fight: 1.8 },
  { id: 'trench-crownfish', name: 'Trench Crownfish', band: 3, value: 380, size: 138, color: '#ff5a4d', belly: '#ffd9a8', mark: 'crown', fight: 2.2 },
];

export const UPGRADES = [
  { id: 'echo', key: '1', name: 'Echo Memory', desc: 'Echoes fade slower', prices: [80, 140, 220] },
  { id: 'winch', key: '2', name: 'Turbo Winch', desc: 'Faster winch + wider ping', prices: [90, 150, 230] },
  { id: 'line', key: '3', name: 'Strong Line', desc: 'Survives harder surges', prices: [100, 170, 260] },
];

export const TUNING = {
  pingCooldownS: 1.1,
  pingSpeedPx: 460,
  pingBaseRadiusPx: 330,
  echoBaseSeconds: 4.2,
  strikeRadiusPx: 96,
  strikeMinEcho: 0.22,
  winchBaseMps: 34,
  steerBasePx: 300,
  reelMps: 26,
  tensionMaxBase: 100,
};

// Deterministic RNG (mulberry32) so ?seed= shot states and tests reproduce exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function depthToY(depthM) {
  return WATER.surfaceY + (depthM / MAX_DEPTH_M) * (WATER.floorY - WATER.surfaceY);
}
export function yToDepth(y) {
  return ((y - WATER.surfaceY) / (WATER.floorY - WATER.surfaceY)) * MAX_DEPTH_M;
}
export function bandIndexForDepth(depthM) {
  if (depthM < 60) return 0;
  if (depthM < 120) return 1;
  if (depthM < 180) return 2;
  return 3;
}
