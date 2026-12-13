// SONAR DEPTH — pure-logic tests. Run: node tests/logic.test.js
// Covers species-by-band, echo reveal/fade, the strike window, tension surges
// and line breaks, catch counting with day worth, and shop purchases.

import assert from 'node:assert/strict';
import { SPECIES, depthToY, makeRng } from '../game/src/config.js';
import {
  buyUpgrade, echoSecondsForLevel, fadeEcho, findStrikeTarget, lineBreaks, newBook,
  pingRevealFish, recordCatch, reelStep, spawnFish, speciesForBand, speciesForDepth,
  surgePhaseAt, tensionMaxForLevel, tensionStep, upgradePrice,
} from '../game/src/sonar-logic.js';

let passed = 0;
let total = 0;
function check(name, fn) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log(`ok ${total} - ${name}`);
  } catch (err) {
    console.log(`FAIL ${total} - ${name}: ${err.message}`);
  }
}

check('two species per band, eight total', () => {
  assert.equal(SPECIES.length, 8);
  for (let b = 0; b < 4; b++) assert.equal(speciesForBand(b).length, 2);
});

check('speciesForDepth maps metres to the right band', () => {
  assert.deepEqual(speciesForDepth(10).map((s) => s.id), ['sun-sprat', 'glass-minnow']);
  assert.deepEqual(speciesForDepth(90).map((s) => s.id), ['kelp-pike', 'amber-perch']);
  assert.deepEqual(speciesForDepth(150).map((s) => s.id), ['reef-lanternfish', 'silver-eel']);
  assert.deepEqual(speciesForDepth(239).map((s) => s.id), ['abyss-angler', 'trench-crownfish']);
});

check('deeper species are worth more', () => {
  const bandMax = [0, 1, 2, 3].map((b) => Math.max(...speciesForBand(b).map((s) => s.value)));
  assert.ok(bandMax[0] < bandMax[1] && bandMax[1] < bandMax[2] && bandMax[2] < bandMax[3]);
});

check('spawned fish stay inside their band and start invisible', () => {
  const rng = makeRng(7);
  for (const sp of SPECIES) {
    for (let i = 0; i < 40; i++) {
      const f = spawnFish(rng, sp);
      assert.ok(f.depthM >= sp.band * 60 && f.depthM <= sp.band * 60 + 60, `${sp.id} at ${f.depthM}m`);
      assert.equal(f.echo, 0);
    }
  }
});

check('ping ring ignites echo only when it crosses the fish', () => {
  const fish = { species: SPECIES[0], x: 500, depthM: 100, vx: 10, echo: 0, hooked: false };
  const ly = depthToY(100);
  assert.equal(pingRevealFish(fish, 400, ly, 90, 0), false); // ring short of fish
  assert.equal(fish.echo, 0);
  assert.equal(pingRevealFish(fish, 400, ly, 110, 90), true); // ring crosses 100px
  assert.equal(fish.echo, 1);
  assert.equal(pingRevealFish(fish, 400, ly, 200, 110), false); // already passed
});

check('echo fades to zero over the memory window; upgrade extends it', () => {
  assert.ok(Math.abs(fadeEcho(1, 2.1, echoSecondsForLevel(0)) - 0.5) < 1e-9);
  assert.equal(fadeEcho(0.1, 5, echoSecondsForLevel(0)), 0);
  assert.ok(echoSecondsForLevel(2) > echoSecondsForLevel(0));
  assert.ok(fadeEcho(1, 4.2, echoSecondsForLevel(2)) > 0.5);
});

check('strike needs a burning echo inside the radius', () => {
  const lureY = depthToY(150);
  const near = { species: SPECIES[4], x: 540, depthM: 152, vx: 10, echo: 0.9, hooked: false };
  const far = { species: SPECIES[5], x: 800, depthM: 150, vx: 10, echo: 1, hooked: false };
  const faded = { species: SPECIES[4], x: 510, depthM: 150, vx: 10, echo: 0.1, hooked: false };
  assert.equal(findStrikeTarget([far, faded, near], 500, lureY), near);
  assert.equal(findStrikeTarget([far, faded], 500, lureY), null);
});

check('surge cycle visits calm, telegraph and surge', () => {
  const phases = new Set();
  for (let t = 0; t < 8; t += 0.05) phases.add(surgePhaseAt(t, 1.8));
  assert.deepEqual([...phases].sort(), ['calm', 'surge', 'telegraph']);
});

check('reeling through a surge loads tension far faster than calm reeling', () => {
  const calm = tensionStep({ tension: 0 }, 1, true, 'calm', 1.8);
  const surge = tensionStep({ tension: 0 }, 1, true, 'surge', 1.8);
  assert.ok(surge > calm * 3, `surge ${surge} vs calm ${calm}`);
  assert.ok(tensionStep({ tension: 50 }, 1, false, 'calm', 1.8) < 50); // letting go bleeds tension
  assert.equal(tensionStep({ tension: 5 }, 1, false, 'calm', 1), 0); // never below zero
});

check('line breaks at the (upgradable) tension cap', () => {
  assert.equal(lineBreaks(99, 0), false);
  assert.equal(lineBreaks(100, 0), true);
  assert.equal(lineBreaks(120, 1), false);
  assert.ok(tensionMaxForLevel(3) > tensionMaxForLevel(0));
});

check('reeling lifts the fish; letting go during a surge loses depth', () => {
  assert.ok(reelStep(100, 1, true, 'calm') < 100);
  assert.ok(reelStep(100, 1, false, 'surge') > reelStep(100, 1, false, 'calm'));
  assert.equal(reelStep(10, 1, true, 'calm'), 0);
});

check('catch counting, coins, day worth and logbook move together', () => {
  const book = newBook();
  recordCatch(book, SPECIES[4]); // Reef Lanternfish $110
  recordCatch(book, SPECIES[4]);
  recordCatch(book, SPECIES[6]); // Abyss Angler $240
  assert.equal(book.count, 3);
  assert.equal(book.coins, 460);
  assert.equal(book.dayWorth, 460);
  assert.equal(book.logbook['reef-lanternfish'], 2);
  assert.equal(book.logbook['abyss-angler'], 1);
});

check('shop purchase spends coins and raises the level', () => {
  const book = newBook();
  book.coins = 200;
  const levels = { echo: 0, winch: 0, line: 0 };
  const res = buyUpgrade(book, levels, 'echo');
  assert.equal(res.ok, true);
  assert.equal(levels.echo, 1);
  assert.equal(book.coins, 200 - upgradePrice('echo', 0));
});

check('shop refuses when broke or maxed, without charging', () => {
  const book = newBook();
  book.coins = 50;
  const levels = { echo: 3, winch: 0, line: 0 };
  assert.equal(buyUpgrade(book, levels, 'winch').ok, false);
  assert.equal(book.coins, 50);
  assert.equal(buyUpgrade(book, levels, 'echo').reason, 'maxed');
  assert.equal(book.coins, 50);
});

check('seeded RNG is deterministic for shot states', () => {
  const a = makeRng(7);
  const b = makeRng(7);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});

console.log(`\n${passed}/${total} tests passed`);
process.exitCode = passed === total ? 0 : 1;
