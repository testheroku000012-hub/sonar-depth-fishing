// SONAR DEPTH — pure game rules. No canvas, no DOM: every function here is unit
// tested in tests/logic.test.js. The trench is blind; a fish exists for the player
// only while its echo (0..1) is alive, lit by a passing sonar ring.

import { BANDS, MAX_DEPTH_M, SPECIES, TUNING, UPGRADES, WATER, bandIndexForDepth, depthToY } from './config.js';

export function speciesForBand(bandIndex) {
  return SPECIES.filter((s) => s.band === bandIndex);
}

export function speciesForDepth(depthM) {
  return speciesForBand(bandIndexForDepth(depthM));
}

// Spawn one fish inside its species' band. Fish drift sideways and bounce off the
// trench walls; `echo` starts at 0 — invisible until a ping ring crosses it.
export function spawnFish(rng, species) {
  const band = BANDS[species.band];
  const margin = 14;
  const depthM = band.fromM + margin + rng() * (band.toM - band.fromM - margin * 2);
  return {
    species,
    x: WATER.left + 70 + rng() * (WATER.right - WATER.left - 140),
    depthM,
    vx: (rng() < 0.5 ? -1 : 1) * (14 + rng() * 26),
    echo: 0,
    hooked: false,
    wobble: rng() * Math.PI * 2,
  };
}

export function moveFish(fish, dt) {
  if (fish.hooked) return fish;
  fish.x += fish.vx * dt;
  const minX = WATER.left + 46;
  const maxX = WATER.right - 46;
  if (fish.x < minX) { fish.x = minX; fish.vx = Math.abs(fish.vx); }
  if (fish.x > maxX) { fish.x = maxX; fish.vx = -Math.abs(fish.vx); }
  return fish;
}

export function fishY(fish) {
  return depthToY(fish.depthM);
}

export function distancePx(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A ping is an expanding ring centred on the lure. The instant the ring's radius
// reaches a fish, that fish's echo ignites to full; brighter the closer it was.
export function pingRevealFish(fish, lureX, lureY, ringRadius, ringPrevRadius) {
  const d = distancePx(fish.x, fishY(fish), lureX, lureY);
  if (d <= ringRadius && d > ringPrevRadius) {
    fish.echo = 1;
    return true;
  }
  return false;
}

// Echo memory: echoes decay linearly over the memory window (upgraded by the
// Echo Memory shop item). Returns the new echo value, clamped at 0.
export function fadeEcho(echo, dt, echoSeconds) {
  return Math.max(0, echo - dt / echoSeconds);
}

export function echoSecondsForLevel(level) {
  return TUNING.echoBaseSeconds + level * 2.4;
}
export function pingRadiusForLevel(level) {
  return TUNING.pingBaseRadiusPx + level * 45;
}
export function winchSpeedForLevel(level) {
  return TUNING.winchBaseMps * (1 + level * 0.35);
}
export function tensionMaxForLevel(level) {
  return TUNING.tensionMaxBase * (1 + level * 0.3);
}

// Strike: the nearest fish whose echo still burns and which sits inside the strike
// radius of the lure can be hooked. A faded echo or a distant fish whiffs.
export function findStrikeTarget(fishList, lureX, lureY) {
  let best = null;
  let bestDist = Infinity;
  for (const fish of fishList) {
    if (fish.hooked || fish.echo < TUNING.strikeMinEcho) continue;
    const d = distancePx(fish.x, fishY(fish), lureX, lureY);
    if (d <= TUNING.strikeRadiusPx && d < bestDist) { best = fish; bestDist = d; }
  }
  return best;
}

// Fight model. While hooked, the fish cycles calm -> telegraph -> surge. Reeling
// lifts the fish and loads the line; reeling through a surge loads it far faster.
// Letting go bleeds tension but the fish wins back a little depth.
export function surgePhaseAt(fightTimeS, fight) {
  const cycle = 3.4 / Math.max(0.6, fight * 0.75);
  const t = fightTimeS % cycle;
  if (t > cycle - 0.85) return 'surge';
  if (t > cycle - 1.45) return 'telegraph';
  return 'calm';
}

export function tensionStep(state, dt, reeling, phase, fight) {
  let tension = state.tension;
  if (reeling) {
    const load = phase === 'surge' ? 62 * fight : phase === 'telegraph' ? 30 * fight : 17 * fight;
    tension += load * dt;
  } else {
    tension -= (phase === 'surge' ? 16 : 34) * dt;
  }
  return Math.max(0, tension);
}

export function reelStep(depthM, dt, reeling, phase) {
  if (reeling) return Math.max(0, depthM - TUNING.reelMps * dt);
  const slip = phase === 'surge' ? 7 : 2.2;
  return Math.min(MAX_DEPTH_M, depthM + slip * dt);
}

export function lineBreaks(tension, lineLevel) {
  return tension >= tensionMaxForLevel(lineLevel);
}

// Catch bookkeeping: coins are spendable, dayWorth is the gross score that the
// quota judges; the logbook counts every species separately.
export function recordCatch(book, species) {
  book.count += 1;
  book.coins += species.value;
  book.dayWorth += species.value;
  book.logbook[species.id] = (book.logbook[species.id] || 0) + 1;
  return book;
}

export function newBook() {
  return { count: 0, coins: 0, dayWorth: 0, logbook: {} };
}

// Shop: three upgrade tracks, three levels each, bought with catch coins.
export function upgradePrice(upgradeId, currentLevel) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up || currentLevel >= up.prices.length) return null;
  return up.prices[currentLevel];
}

export function buyUpgrade(book, levels, upgradeId) {
  const price = upgradePrice(upgradeId, levels[upgradeId] || 0);
  if (price === null) return { ok: false, reason: 'maxed' };
  if (book.coins < price) return { ok: false, reason: 'coins', price };
  book.coins -= price;
  levels[upgradeId] = (levels[upgradeId] || 0) + 1;
  return { ok: true, price, level: levels[upgradeId] };
}

export function quotaMet(book, quotaWorth) {
  return book.dayWorth >= quotaWorth;
}
