// SONAR DEPTH — game orchestration: state, the day loop, ping/strike/reel/shop
// actions, and the deterministic ?shot= states used for screenshots. Rules live
// in sonar-logic.js, painting in render.js, sound in audio.js, keys in input.js.
//
// How a day plays: winch the lure into a depth band, ping to paint echoes, strike
// a burning echo, then reel against surges. Daylight (150 s) is the clock; the
// quota is $700 of landed fish. Coins from catches buy Echo Memory, a Turbo
// Winch and a Strong Line mid-day.

import { DAY_SECONDS, MAX_DEPTH_M, QUOTA_WORTH, SPECIES, TUNING, WATER, depthToY, makeRng } from './config.js';
import {
  buyUpgrade, echoSecondsForLevel, fadeEcho, findStrikeTarget, lineBreaks, moveFish,
  newBook, pingRadiusForLevel, pingRevealFish, quotaMet, recordCatch, reelStep,
  spawnFish, surgePhaseAt, tensionStep, winchSpeedForLevel,
} from './sonar-logic.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
const rng = makeRng(seed);

const state = {
  mode: shot ? 'play' : 'title',
  paused: false,
  help: false,
  muted: false,
  shopFocus: false,
  time: 0,
  daySeconds: DAY_SECONDS,
  timer: DAY_SECONDS,
  quota: QUOTA_WORTH,
  boatX: 500,
  lure: { x: 500, depthM: 40 },
  winching: false,
  fish: [],
  rings: [],
  particles: [],
  plankton: [],
  book: newBook(),
  levels: { echo: 0, winch: 0, line: 0 },
  pingCd: 0,
  hooked: null,
  tension: 0,
  phase: 'calm',
  fightTime: 0,
  strikeReady: false,
  banner: null,
  message: '',
  won: false,
};

for (let i = 0; i < 90; i++) {
  state.plankton.push({
    x: WATER.left + rng() * (WATER.right - WATER.left),
    y: WATER.surfaceY + rng() * (WATER.floorY - WATER.surfaceY),
    r: 1 + rng() * 2.4,
    a: 0.15 + rng() * 0.5,
  });
}

function stockTrench() {
  state.fish = [];
  // Two of every species keeps all four bands alive; deeper fish respawn in kind.
  for (const species of SPECIES) {
    state.fish.push(spawnFish(rng, species));
    state.fish.push(spawnFish(rng, species));
  }
}

function banner(text, sub, color = '#7df2ff', seconds = 2.4) {
  state.banner = { text, sub, color, until: state.time + seconds };
}

function splash(x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y,
      vx: (rng() - 0.5) * 260,
      vy: -rng() * 240 - 30,
      r: 2 + rng() * 4,
      life: 0.7 + rng() * 0.6,
      color,
    });
  }
}

function firePing() {
  if (state.mode !== 'play' || state.paused || state.hooked || state.pingCd > 0) return;
  state.pingCd = TUNING.pingCooldownS;
  state.timer = Math.max(0, state.timer - 0.6); // the sonar sips the battery
  state.rings.push({
    x: state.lure.x,
    y: depthToY(state.lure.depthM),
    r: 6,
    prev: 0,
    max: pingRadiusForLevel(state.levels.winch),
  });
  audio.ping(state.lure.depthM);
}

function tryStrike() {
  if (state.mode !== 'play' || state.paused || state.hooked) return;
  const target = findStrikeTarget(state.fish, state.lure.x, depthToY(state.lure.depthM));
  if (!target) {
    audio.whiff();
    state.message = 'Strike whiffed — get the lure onto a burning echo first.';
    return;
  }
  target.hooked = true;
  target.echo = 1;
  state.hooked = target;
  state.tension = 12;
  state.fightTime = 0;
  state.phase = 'calm';
  state.rings = [];
  audio.strike();
  banner(`HOOKED: ${target.species.name}!`, 'Hold R to reel — let go on a surge', target.species.color, 1.8);
}

function landFish() {
  const fish = state.hooked;
  recordCatch(state.book, fish.species);
  splash(fish.x, WATER.surfaceY, fish.species.color, 34);
  splash(state.boatX + 40, WATER.surfaceY - 10, '#bfeaff', 18);
  audio.catchJingle(fish.species.value);
  banner(`+$${fish.species.value} ${fish.species.name.toUpperCase()}!`,
    `${state.book.count} catched · day's worth $${state.book.dayWorth} / $${state.quota}`,
    '#69d97a', 2.6);
  state.fish = state.fish.filter((f) => f !== fish);
  state.fish.push(spawnFish(rng, fish.species));
  state.hooked = null;
  state.tension = 0;
  state.lure.depthM = 24;
}

function snapLine() {
  const fish = state.hooked;
  audio.lineSnap();
  banner('LINE SNAPPED!', `The ${fish.species.name} tore free — ease off during surges`, '#ff5a4d', 2.6);
  fish.hooked = false;
  fish.echo = 0.35;
  fish.depthM = Math.min(MAX_DEPTH_M - 12, fish.depthM + 26);
  state.hooked = null;
  state.tension = 0;
  state.lure.depthM = 18;
}

function buy(id) {
  if (state.mode !== 'play') return;
  const result = buyUpgrade(state.book, state.levels, id);
  if (result.ok) {
    audio.buy();
    state.message = `Upgrade bought for $${result.price} (level ${result.level}).`;
  } else {
    audio.denied();
    state.message = result.reason === 'maxed' ? 'That upgrade is already maxed.' : `Need $${result.price} — land more fish first.`;
  }
}

function newDay() {
  state.mode = 'play';
  state.paused = false;
  state.help = false;
  state.shopFocus = false;
  state.timer = DAY_SECONDS;
  state.book = newBook();
  state.levels = { echo: 0, winch: 0, line: 0 };
  state.hooked = null;
  state.tension = 0;
  state.rings = [];
  state.particles = [];
  state.lure = { x: 500, depthM: 40 };
  state.boatX = 500;
  state.banner = null;
  state.message = 'Winch down (S), ping (SPACE), strike the echo (F).';
  stockTrench();
}

const input = createInput(canvas, {
  onKeyDown(key) {
    audio.unlock();
    if (state.mode === 'title' && (key === 'enter' || key === ' ')) { newDay(); return; }
    if (state.mode === 'end' && (key === 'n' || key === 'enter')) { newDay(); return; }
    if (key === 'p') state.paused = !state.paused;
    else if (key === 'm') state.muted = audio.toggleMute();
    else if (key === 'h') state.help = !state.help;
    else if (key === 'n') newDay();
    else if (key === ' ') firePing();
    else if (key === 'f') tryStrike();
    else if (key === '1') buy('echo');
    else if (key === '2') buy('winch');
    else if (key === '3') buy('line');
  },
  onMouseDown(x, y) {
    audio.unlock();
    if (state.mode === 'title' || state.mode === 'end') { newDay(); return; }
    if (state.mode === 'play' && !state.hooked && x < WATER.right) firePing();
  },
});

function update(dt) {
  state.time += dt;
  if (state.mode !== 'play' || state.paused) return;

  state.timer -= dt;
  if (state.timer <= 0) {
    state.timer = 0;
    state.mode = 'end';
    state.won = quotaMet(state.book, state.quota);
    audio.dayEnd(state.won);
    return;
  }
  state.pingCd = Math.max(0, state.pingCd - dt);

  // Winch + steer. The boat shadows the lure so the line stays believable.
  const winchSpeed = winchSpeedForLevel(state.levels.winch);
  const steerSpeed = TUNING.steerBasePx * (1 + state.levels.winch * 0.18);
  state.winching = false;
  if (!state.hooked) {
    if (input.isDown('s', 'arrowdown')) { state.lure.depthM += winchSpeed * dt; state.winching = true; }
    if (input.isDown('w', 'arrowup')) { state.lure.depthM -= winchSpeed * dt; state.winching = true; }
    if (input.isDown('a', 'arrowleft')) state.lure.x -= steerSpeed * dt;
    if (input.isDown('d', 'arrowright')) state.lure.x += steerSpeed * dt;
    if (input.mouse.inside && input.mouse.x < WATER.right && input.mouse.y > 64) {
      const dx = input.mouse.x - state.lure.x;
      if (Math.abs(dx) > 6) state.lure.x += Math.sign(dx) * Math.min(Math.abs(dx), steerSpeed * dt);
    }
    state.lure.depthM = Math.max(4, Math.min(MAX_DEPTH_M - 4, state.lure.depthM));
    state.lure.x = Math.max(WATER.left + 40, Math.min(WATER.right - 40, state.lure.x));
  }
  state.boatX += (state.lure.x - 44 - state.boatX) * Math.min(1, dt * 2.2);

  // Sonar rings expand and ignite echoes they cross.
  const lureY = depthToY(state.lure.depthM);
  for (const ring of state.rings) {
    ring.prev = ring.r;
    ring.r += TUNING.pingSpeedPx * dt;
    for (const fish of state.fish) {
      if (!fish.hooked && pingRevealFish(fish, ring.x, ring.y, ring.r, ring.prev)) {
        audio.echoBlip(fish.species.value);
      }
    }
  }
  state.rings = state.rings.filter((r) => r.r <= r.max);

  // Fish drift; echoes fade from memory.
  const echoSeconds = echoSecondsForLevel(state.levels.echo);
  for (const fish of state.fish) {
    moveFish(fish, dt);
    if (!fish.hooked) fish.echo = fadeEcho(fish.echo, dt, echoSeconds);
  }

  // The fight: reel against the surge cycle.
  if (state.hooked) {
    const fish = state.hooked;
    state.fightTime += dt;
    const prevPhase = state.phase;
    state.phase = surgePhaseAt(state.fightTime, fish.species.fight);
    if (state.phase === 'telegraph' && prevPhase === 'calm') audio.surgeWarning();
    const reeling = input.isDown('r') || input.mouse.down;
    state.winching = reeling;
    state.tension = tensionStep(state, dt, reeling, state.phase, fish.species.fight);
    fish.depthM = reelStep(fish.depthM, dt, reeling, state.phase);
    fish.x += (state.lure.x - fish.x) * Math.min(1, dt * 1.6);
    state.lure.depthM = Math.max(2, fish.depthM - 3);
    state.lure.x = fish.x + fish.species.size * 0.5;
    if (lineBreaks(state.tension, state.levels.line)) snapLine();
    else if (fish.depthM <= 3) landFish();
  }

  state.strikeReady = !state.hooked && !!findStrikeTarget(state.fish, state.lure.x, lureY);

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
    p.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// ---- deterministic screenshot states (?shot=cover|ping|catch|shop&seed=7) ----
// Each shot is a dense mid-game moment, composed by hand so the cover shows the
// whole loop at once: boat, line, lure at depth, a labelled echo on the hook
// point, a live sonar ring, the depth ruler and the logbook/shop panel.
function shotFish(id, x, depthM, echo, dir = 1) {
  const species = SPECIES.find((s) => s.id === id);
  return { species, x, depthM, vx: dir * 20, echo, hooked: false, wobble: 0 };
}

function setupShot(name) {
  state.time = 12.5;
  state.mode = 'play';
  if (name === 'cover') {
    state.boatX = 476;
    state.lure = { x: 520, depthM: 168 };
    state.timer = 96;
    state.levels = { echo: 1, winch: 1, line: 0 };
    state.book = { count: 7, coins: 214, dayWorth: 486, logbook: { 'sun-sprat': 2, 'glass-minnow': 1, 'kelp-pike': 2, 'amber-perch': 1, 'reef-lanternfish': 1 } };
    state.fish = [
      shotFish('reef-lanternfish', 652, 172, 1, -1),
      shotFish('silver-eel', 318, 148, 0.85, 1),
      shotFish('amber-perch', 672, 92, 0.75, -1),
      shotFish('kelp-pike', 252, 84, 0.6, 1),
      shotFish('sun-sprat', 648, 34, 0.65, -1),
      shotFish('glass-minnow', 372, 46, 0.5, 1),
      shotFish('abyss-angler', 768, 216, 0.9, -1),
      shotFish('trench-crownfish', 258, 228, 0.55, 1),
    ];
    state.rings = [{ x: 520, y: depthToY(168), r: 168, prev: 160, max: 375 }];
    state.strikeReady = true;
    state.message = '';
  } else if (name === 'ping') {
    state.boatX = 426;
    state.lure = { x: 470, depthM: 96 };
    state.timer = 118;
    state.levels = { echo: 0, winch: 0, line: 0 };
    state.book = { count: 3, coins: 96, dayWorth: 132, logbook: { 'sun-sprat': 1, 'glass-minnow': 1, 'kelp-pike': 1 } };
    state.fish = [
      shotFish('kelp-pike', 612, 104, 1, -1),
      shotFish('amber-perch', 322, 82, 0.95, 1),
      shotFish('glass-minnow', 806, 72, 0.8, -1),
      shotFish('reef-lanternfish', 700, 152, 0.9, -1),
      shotFish('silver-eel', 268, 164, 0.65, 1),
      shotFish('abyss-angler', 640, 222, 0.5, -1),
    ];
    state.rings = [{ x: 470, y: depthToY(96), r: 272, prev: 264, max: 330 }];
    state.pingCd = 0.7;
    banner('PING!', 'Echoes paint the blind trench — read them fast', '#7df2ff', 999);
  } else if (name === 'catch') {
    state.boatX = 512;
    state.timer = 64;
    state.levels = { echo: 1, winch: 1, line: 1 };
    state.book = { count: 8, coins: 288, dayWorth: 726, logbook: { 'sun-sprat': 2, 'glass-minnow': 1, 'kelp-pike': 2, 'amber-perch': 1, 'reef-lanternfish': 1, 'silver-eel': 1 } };
    const angler = shotFish('abyss-angler', 540, 90, 1, -1);
    angler.hooked = true;
    state.fish = [
      angler,
      shotFish('reef-lanternfish', 300, 156, 0.7, 1),
      shotFish('amber-perch', 796, 122, 0.6, -1),
      shotFish('kelp-pike', 240, 102, 0.45, 1),
      shotFish('trench-crownfish', 262, 206, 0.8, 1),
    ];
    state.hooked = angler;
    state.phase = 'surge';
    state.tension = 104; // of 130 with Strong Line 1 — deep in the red
    state.lure = { x: 596, depthM: 87 };
    state.rings = [];
    banner('SURGE — LET GO!', 'Reeling through a surge snaps the line', '#ff5a4d', 999);
    splash(540, depthToY(90), '#9b7bff', 16);
    state.particles.forEach((p) => { p.life = 0.9; });
  } else if (name === 'shop') {
    state.boatX = 386;
    state.lure = { x: 430, depthM: 132 };
    state.timer = 82;
    state.levels = { echo: 2, winch: 1, line: 1 };
    state.book = { count: 9, coins: 320, dayWorth: 812, logbook: { 'sun-sprat': 2, 'glass-minnow': 2, 'kelp-pike': 2, 'amber-perch': 1, 'reef-lanternfish': 1, 'silver-eel': 1 } };
    state.fish = [
      shotFish('reef-lanternfish', 700, 146, 0.85, -1),
      shotFish('silver-eel', 262, 168, 0.6, 1),
      shotFish('abyss-angler', 780, 218, 0.75, -1),
      shotFish('amber-perch', 640, 84, 0.55, -1),
      shotFish('sun-sprat', 330, 36, 0.6, 1),
    ];
    state.rings = [{ x: 430, y: depthToY(132), r: 120, prev: 112, max: 375 }];
    state.shopFocus = true;
    state.message = '';
  }
}

if (shot) {
  setupShot(shot);
  drawScene(ctx, state);
  window.__shotReady = true;
} else {
  stockTrench();
  state.message = '';
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
