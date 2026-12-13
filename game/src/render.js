// SONAR DEPTH — all drawing. The trench is blind: fish are painted only from
// their echo strength, so a fresh ping paints bright labelled silhouettes that
// sink back into the dark as the echo memory fades. Big type everywhere so the
// depth ruler, catch counter and species labels survive thumbnail size.

import { BANDS, MAX_DEPTH_M, SPECIES, UPGRADES, VIEW, WATER, depthToY } from './config.js';
import { tensionMaxForLevel } from './sonar-logic.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function pill(ctx, x, y, w, h, r, fill, stroke = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

// One fish silhouette, painted from its species table entry. `dir` is +1 facing
// right, -1 facing left. Marks: stripes, spots, lantern dots, eel body, angler
// lure stalk, crown spikes.
export function drawFish(ctx, x, y, species, dir, alpha, glow = false) {
  const s = species.size;
  const h = species.mark === 'eel' ? s * 0.22 : s * 0.46;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (glow) { ctx.shadowColor = species.color; ctx.shadowBlur = 26; }

  // Tail fin.
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, 0);
  ctx.lineTo(-s * 0.72, -h * 0.85);
  ctx.lineTo(-s * 0.62, 0);
  ctx.lineTo(-s * 0.72, h * 0.85);
  ctx.closePath();
  ctx.fillStyle = species.color;
  ctx.fill();

  // Body.
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.quadraticCurveTo(-s * 0.1, -h, s * 0.34, -h * 0.55);
  ctx.quadraticCurveTo(s * 0.56, -h * 0.1, s * 0.56, 0);
  ctx.quadraticCurveTo(s * 0.56, h * 0.1, s * 0.34, h * 0.55);
  ctx.quadraticCurveTo(-s * 0.1, h, -s * 0.5, 0);
  ctx.closePath();
  ctx.fillStyle = species.color;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Belly.
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, h * 0.28);
  ctx.quadraticCurveTo(s * 0.05, h * 0.72, s * 0.4, h * 0.3);
  ctx.quadraticCurveTo(s * 0.05, h * 0.44, -s * 0.34, h * 0.28);
  ctx.closePath();
  ctx.fillStyle = species.belly;
  ctx.globalAlpha *= 0.85;
  ctx.fill();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, -h * 0.72);
  ctx.lineTo(s * 0.08, -h * 1.25);
  ctx.lineTo(s * 0.22, -h * 0.62);
  ctx.closePath();
  ctx.fillStyle = species.color;
  ctx.fill();

  // Species marks.
  ctx.fillStyle = 'rgba(4,24,44,0.55)';
  if (species.mark === 'stripes') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-s * 0.18 + i * s * 0.2, 0, s * 0.045, h * 0.62, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.mark === 'spots') {
    for (const [px, py] of [[-0.25, -0.2], [-0.02, 0.15], [0.16, -0.28], [0.05, -0.05]]) {
      ctx.beginPath();
      ctx.arc(s * px, h * py, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.mark === 'lantern') {
    ctx.fillStyle = '#fff6a8';
    ctx.shadowColor = '#ffe95e';
    ctx.shadowBlur = 14;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-s * 0.3 + i * s * 0.16, h * 0.42, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else if (species.mark === 'crown') {
    ctx.fillStyle = '#ffd94d';
    for (let i = 0; i < 4; i++) {
      const cx = s * (0.02 + i * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx, -h * 0.78);
      ctx.lineTo(cx + s * 0.05, -h * 1.5);
      ctx.lineTo(cx + s * 0.1, -h * 0.78);
      ctx.closePath();
      ctx.fill();
    }
  } else if (species.mark === 'angler') {
    // Lure stalk + glowing bulb, and a toothy underbite.
    ctx.strokeStyle = species.color;
    ctx.lineWidth = Math.max(3, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(s * 0.18, -h * 0.7);
    ctx.quadraticCurveTo(s * 0.42, -h * 1.7, s * 0.62, -h * 1.15);
    ctx.stroke();
    ctx.fillStyle = '#aef7ff';
    ctx.shadowColor = '#7df2ff';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(s * 0.64, -h * 1.08, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const tx = s * (0.3 + i * 0.08);
      ctx.beginPath();
      ctx.moveTo(tx, h * 0.34);
      ctx.lineTo(tx + s * 0.035, h * 0.02);
      ctx.lineTo(tx + s * 0.07, h * 0.34);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Eye.
  ctx.fillStyle = '#04182c';
  ctx.beginPath();
  ctx.arc(s * 0.36, -h * 0.18, Math.max(3, s * 0.055), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s * 0.38, -h * 0.24, Math.max(1.4, s * 0.022), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBandsAndScenery(ctx, state) {
  for (const band of BANDS) {
    const y0 = depthToY(band.fromM);
    const y1 = depthToY(band.toM);
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, band.top);
    grad.addColorStop(1, band.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(WATER.left, y0, WATER.right - WATER.left, y1 - y0);
    // Band name, large, right side — the depth map reads at thumbnail size.
    ctx.globalAlpha = 0.5;
    text(ctx, band.name, WATER.right - 16, y0 + 30, 30, band.label, 'right');
    text(ctx, `${band.fromM}–${band.toM}m`, WATER.right - 16, y0 + 62, 22, band.label, 'right', 700);
    ctx.globalAlpha = 1;
    if (band.fromM > 0) {
      ctx.strokeStyle = 'rgba(160,230,255,0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(WATER.left, y0);
      ctx.lineTo(WATER.right, y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Sun rays in the shelf band.
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#c8f4ff';
  for (let i = 0; i < 5; i++) {
    const rx = WATER.left + 90 + i * 175;
    ctx.beginPath();
    ctx.moveTo(rx, WATER.surfaceY);
    ctx.lineTo(rx + 46, WATER.surfaceY);
    ctx.lineTo(rx + 120, depthToY(60));
    ctx.lineTo(rx + 30, depthToY(60));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Kelp silhouettes (Kelp Shade), reef rocks (Echo Reef), trench vents.
  ctx.strokeStyle = 'rgba(20,90,50,0.75)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const kx = WATER.left + 60 + i * 128 + ((i * 37) % 40);
    const sway = Math.sin(state.time * 0.7 + i * 1.7) * 10;
    ctx.beginPath();
    ctx.moveTo(kx, depthToY(120));
    ctx.quadraticCurveTo(kx + sway, depthToY(92), kx - sway, depthToY(66));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,34,54,0.9)';
  for (let i = 0; i < 6; i++) {
    const rx = WATER.left + 40 + i * 150 + ((i * 53) % 50);
    ctx.beginPath();
    ctx.moveTo(rx, depthToY(180));
    ctx.lineTo(rx + 34, depthToY(180) - 44 - (i % 3) * 14);
    ctx.lineTo(rx + 78, depthToY(180));
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const vx = WATER.left + 130 + i * 210;
    const vy = WATER.floorY - 6;
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 2.2 + i * 2.1);
    const g = ctx.createRadialGradient(vx, vy, 2, vx, vy, 58);
    g.addColorStop(0, `rgba(255,140,60,${0.75 * pulse})`);
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(vx, vy, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a1e30';
    ctx.beginPath();
    ctx.moveTo(vx - 26, vy + 6);
    ctx.lineTo(vx, vy - 30);
    ctx.lineTo(vx + 26, vy + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Plankton motes drifting in the beam of the surface light.
  ctx.fillStyle = 'rgba(200,240,255,0.5)';
  for (const p of state.plankton) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Trench floor.
  ctx.fillStyle = '#03101e';
  ctx.fillRect(WATER.left, WATER.floorY, VIEW.width - WATER.left, VIEW.height - WATER.floorY);
}

function drawDepthRuler(ctx, state) {
  ctx.fillStyle = '#06263e';
  ctx.fillRect(0, 64, WATER.left, VIEW.height - 64);
  ctx.strokeStyle = 'rgba(125,242,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(WATER.left, 64);
  ctx.lineTo(WATER.left, VIEW.height);
  ctx.stroke();
  text(ctx, 'DEPTH', WATER.left / 2, 88, 17, '#7df2ff', 'center');
  for (let m = 0; m <= MAX_DEPTH_M; m += 20) {
    const y = depthToY(m);
    const major = m % 60 === 0;
    ctx.strokeStyle = major ? '#bfeaff' : 'rgba(160,220,255,0.45)';
    ctx.lineWidth = major ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(WATER.left - (major ? 18 : 10), y);
    ctx.lineTo(WATER.left, y);
    ctx.stroke();
    if (major) text(ctx, `${m}m`, WATER.left - 22, y, 21, '#eaf9ff', 'right');
  }
  // Lure depth marker.
  const ly = depthToY(state.lure.depthM);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(WATER.left, ly);
  ctx.lineTo(WATER.left - 16, ly - 10);
  ctx.lineTo(WATER.left - 16, ly + 10);
  ctx.closePath();
  ctx.fill();
}

function drawBoatAndLine(ctx, state) {
  const bx = state.boatX;
  const by = WATER.surfaceY;
  const bob = Math.sin(state.time * 1.4) * 3;
  // Surface waves.
  ctx.strokeStyle = 'rgba(190,240,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = WATER.left; x <= WATER.right; x += 14) {
    const y = by + Math.sin(x * 0.045 + state.time * 2.4) * 4;
    if (x === WATER.left) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Fishing line from the winch drum down to the lure, slight current bow.
  const lureX = state.lure.x;
  const lureY = depthToY(state.lure.depthM);
  const tensionRatio = state.hooked ? state.tension / tensionMaxForLevel(state.levels.line || 0) : 0;
  ctx.strokeStyle = tensionRatio > 0.75 ? '#ff5a4d' : tensionRatio > 0.45 ? '#ffb84d' : 'rgba(235,250,255,0.9)';
  ctx.lineWidth = state.hooked ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.moveTo(bx + 44, by - 19 + bob);
  const bow = state.hooked ? 0 : Math.sin(state.time * 0.9) * 14;
  ctx.quadraticCurveTo((bx + 44 + lureX) / 2 + bow, (by + lureY) / 2, lureX, lureY);
  ctx.stroke();

  // Hull.
  ctx.save();
  ctx.translate(bx, by + bob);
  ctx.scale(1, 0.74); // squashed cartoon boat: mast stays clear of the HUD bar
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-78, -8);
  ctx.lineTo(84, -8);
  ctx.lineTo(58, 26);
  ctx.lineTo(-52, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(-78, -18, 162, 11);
  // Cabin + window (kept below the HUD bar: surface is y=118, HUD ends at 64).
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(-54, -44, 58, 30);
  ctx.fillStyle = '#123a56';
  ctx.fillRect(-47, -38, 26, 17);
  ctx.fillRect(-14, -38, 12, 17);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-60, -51, 70, 8);
  // Short mast + sonar dish + blinking beacon.
  ctx.strokeStyle = '#dfe9f2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-24, -51);
  ctx.lineTo(-24, -66);
  ctx.stroke();
  ctx.strokeStyle = '#7df2ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-24, -68, 13, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  const blink = Math.sin(state.time * 4) > 0;
  ctx.fillStyle = blink ? '#7df2ff' : '#1d6f8e';
  ctx.beginPath();
  ctx.arc(-24, -71, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Hull stripe + portholes.
  ctx.fillStyle = '#123a56';
  ctx.fillRect(-66, 6, 132, 5);
  ctx.fillStyle = '#ffe9b0';
  for (const pxo of [-38, -14, 10]) {
    ctx.beginPath();
    ctx.arc(pxo, 17, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Winch drum the line pays out from.
  ctx.fillStyle = '#123a56';
  ctx.beginPath();
  ctx.arc(44, -26, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(44, -26, 10, state.time * (state.winching ? 6 : 0.6), state.time * (state.winching ? 6 : 0.6) + 4.2);
  ctx.stroke();
  ctx.restore();

  // The lure: a glowing jig that is the only light down there.
  const pulse = 0.7 + 0.3 * Math.sin(state.time * 5);
  const g = ctx.createRadialGradient(lureX, lureY, 2, lureX, lureY, 46 * pulse);
  g.addColorStop(0, 'rgba(255,240,160,0.95)');
  g.addColorStop(0.35, 'rgba(255,217,77,0.45)');
  g.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(lureX, lureY, 46 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.ellipse(lureX, lureY, 9, 15, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eaf9ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(lureX + 6, lureY + 16, 8, Math.PI * 0.1, Math.PI * 1.25);
  ctx.stroke();
  // Lure depth tag.
  const tag = `${Math.round(state.lure.depthM)}m`;
  ctx.font = `800 26px ${FONT}`;
  const tw = ctx.measureText(tag).width + 22;
  pill(ctx, lureX + 18, lureY - 19, tw, 38, 10, 'rgba(3,20,36,0.88)', '#ffd94d');
  text(ctx, tag, lureX + 18 + tw / 2, lureY + 1, 26, '#ffd94d', 'center');
}

function drawSonarRings(ctx, state) {
  for (const ring of state.rings) {
    const fade = 1 - ring.r / ring.max;
    ctx.strokeStyle = `rgba(125,242,255,${0.15 + 0.75 * fade})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125,242,255,${0.35 * fade})`;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, Math.max(1, ring.r - 12), 0, Math.PI * 2);
    ctx.stroke();
    // Bearing ticks on the ring.
    ctx.strokeStyle = `rgba(234,249,255,${0.8 * fade})`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(ring.x + Math.cos(a) * (ring.r - 9), ring.y + Math.sin(a) * (ring.r - 9));
      ctx.lineTo(ring.x + Math.cos(a) * (ring.r + 9), ring.y + Math.sin(a) * (ring.r + 9));
      ctx.stroke();
    }
  }
}

function drawEchoFish(ctx, state) {
  for (const fish of state.fish) {
    const y = depthToY(fish.depthM);
    const dir = fish.vx >= 0 ? 1 : -1;
    if (fish.hooked) {
      const shake = state.phase === 'surge' ? Math.sin(state.time * 40) * 5 : Math.sin(state.time * 9) * 2;
      drawFish(ctx, fish.x + shake, y, fish.species, dir, 1, true);
      labelFish(ctx, fish, y, 1);
    } else if (fish.echo > 0.02) {
      drawFish(ctx, fish.x, y, fish.species, dir, 0.15 + 0.85 * fish.echo, fish.echo > 0.6);
      if (fish.echo > 0.32) labelFish(ctx, fish, y, fish.echo);
    }
  }
}

function labelFish(ctx, fish, y, alpha) {
  const s = fish.species;
  const label = `${s.name}  $${s.value}`;
  ctx.font = `800 24px ${FONT}`;
  const w = ctx.measureText(label).width + 26;
  const lx = Math.max(WATER.left + 4, Math.min(WATER.right - w - 4, fish.x - w / 2));
  const ly = y - s.size * 0.42 - 40;
  ctx.globalAlpha = Math.min(1, alpha + 0.15);
  pill(ctx, lx, ly, w, 36, 10, 'rgba(3,20,36,0.9)', s.color);
  text(ctx, label, lx + w / 2, ly + 19, 24, '#ffffff', 'center');
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#04182c';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#0e4260';
  ctx.fillRect(0, 62, VIEW.width, 3);
  text(ctx, 'SONAR DEPTH', 18, 33, 42, '#7df2ff', 'left');
  text(ctx, 'blind-trench fishing', 330, 36, 20, '#9fd8f2', 'left', 600);

  // Daylight / battery timer.
  const frac = Math.max(0, state.timer / state.daySeconds);
  text(ctx, 'DAYLIGHT', 560, 20, 16, '#9fd8f2', 'left', 700);
  pill(ctx, 560, 32, 220, 20, 9, '#0a2c44', 'rgba(125,242,255,0.6)');
  if (frac > 0) pill(ctx, 562, 34, 216 * frac, 16, 8, frac < 0.2 ? '#ff5a4d' : '#ffd94d');
  text(ctx, `${Math.ceil(state.timer)}s`, 792, 42, 28, '#ffffff', 'left');

  // Coins + ping readiness.
  text(ctx, `$${state.book.coins}`, 880, 33, 30, '#ffd94d', 'left');
  const pingReady = state.pingCd <= 0 && !state.hooked;
  pill(ctx, 1046, 12, 216, 40, 12, pingReady ? '#0d5c46' : '#233240', pingReady ? '#69d97a' : '#5a6b7a');
  text(ctx, pingReady ? '◉ PING READY [SPACE]' : '◌ SONAR CHARGING…', 1154, 33, 19, pingReady ? '#c9ffe0' : '#9fb4c4', 'center');
}

function drawSidePanel(ctx, state) {
  const px = 920;
  ctx.fillStyle = '#06263e';
  ctx.fillRect(px, 64, VIEW.width - px, VIEW.height - 64);
  ctx.strokeStyle = 'rgba(125,242,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, 64);
  ctx.lineTo(px, VIEW.height);
  ctx.stroke();
  const cx = px + (VIEW.width - px) / 2;

  text(ctx, 'CATCHED', cx, 92, 24, '#9fd8f2', 'center');
  text(ctx, String(state.book.count), cx, 140, 72, '#ffffff', 'center');
  text(ctx, `DAY'S WORTH  $${state.book.dayWorth}`, cx, 192, 27, '#ffd94d', 'center');
  const qf = Math.min(1, state.book.dayWorth / state.quota);
  pill(ctx, px + 24, 212, VIEW.width - px - 48, 22, 10, '#0a2c44', 'rgba(255,217,77,0.6)');
  if (qf > 0) pill(ctx, px + 26, 214, (VIEW.width - px - 52) * qf, 18, 9, qf >= 1 ? '#69d97a' : '#ffb84d');
  text(ctx, qf >= 1 ? `QUOTA $${state.quota} MET ✓` : `quota $${state.quota}`, cx, 252, 19, qf >= 1 ? '#69d97a' : '#9fd8f2', 'center', 700);

  text(ctx, 'SONAR LOGBOOK', px + 24, 284, 22, '#7df2ff', 'left');
  SPECIES.forEach((sp, i) => {
    const ry = 312 + i * 29;
    const n = state.book.logbook[sp.id] || 0;
    ctx.globalAlpha = n > 0 ? 1 : 0.45;
    drawFish(ctx, px + 44, ry, { ...sp, size: 34 }, 1, 1, false);
    const shortName = { 'reef-lanternfish': 'Lanternfish', 'trench-crownfish': 'Crownfish' }[sp.id] || sp.name;
    text(ctx, shortName, px + 76, ry, 18, '#eaf9ff', 'left', 700);
    text(ctx, `$${sp.value}`, px + 268, ry, 17, '#ffd94d', 'right', 700);
    text(ctx, `×${n}`, VIEW.width - 24, ry, 20, n > 0 ? '#69d97a' : '#7a93a8', 'right');
    ctx.globalAlpha = 1;
  });

  text(ctx, 'SHOP — press 1 · 2 · 3', px + 24, 548, 22, '#7df2ff', 'left');
  UPGRADES.forEach((up, i) => {
    const ry = 592 + i * 56;
    const lvl = state.levels[up.id] || 0;
    const price = lvl < up.prices.length ? up.prices[lvl] : null;
    const afford = price !== null && state.book.coins >= price;
    pill(ctx, px + 16, ry - 24, VIEW.width - px - 32, 50, 12, '#0a2c44', afford ? '#69d97a' : 'rgba(125,242,255,0.35)');
    pill(ctx, px + 26, ry - 15, 32, 32, 8, '#ffd94d');
    text(ctx, up.key, px + 42, ry + 2, 22, '#04182c', 'center');
    text(ctx, up.name, px + 68, ry - 8, 20, '#ffffff', 'left');
    text(ctx, up.desc, px + 68, ry + 14, 15, '#9fd8f2', 'left', 600);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < lvl ? '#69d97a' : '#233240';
      ctx.beginPath();
      ctx.arc(px + 252 + p * 20, ry - 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, price === null ? 'MAX' : `$${price}`, VIEW.width - 28, ry + 14, 20, price === null ? '#69d97a' : afford ? '#ffd94d' : '#ff8a7a', 'right');
  });

  text(ctx, 'A/D steer · W/S winch · SPACE ping', cx, 764, 16, '#9fd8f2', 'center', 600);
  text(ctx, 'F strike · hold R reel · P · M · H', cx, 786, 16, '#9fd8f2', 'center', 600);
}

function drawFightBar(ctx, state) {
  if (!state.hooked) return;
  const max = tensionMaxForLevel(state.levels.line || 0);
  const frac = Math.min(1, state.tension / max);
  const x = WATER.left + 90;
  const w = WATER.right - WATER.left - 180;
  const y = VIEW.height - 58;
  pill(ctx, x - 14, y - 34, w + 28, 74, 14, 'rgba(3,20,36,0.92)', state.phase === 'surge' ? '#ff5a4d' : 'rgba(125,242,255,0.6)');
  const headline = state.phase === 'surge'
    ? '⚠ SURGE — LET GO OF R!'
    : state.phase === 'telegraph'
      ? '…surge coming — ease off…'
      : `HOLD R TO REEL — ${state.hooked.species.name} $${state.hooked.species.value}`;
  text(ctx, headline, x + w / 2, y - 16, 26, state.phase === 'surge' ? '#ff8a7a' : '#ffffff', 'center');
  pill(ctx, x, y + 2, w, 24, 11, '#0a2c44', 'rgba(255,255,255,0.35)');
  if (frac > 0) {
    pill(ctx, x + 2, y + 4, (w - 4) * frac, 20, 10, frac > 0.78 ? '#ff5a4d' : frac > 0.5 ? '#ffb84d' : '#69d97a');
  }
  text(ctx, 'LINE TENSION', x + 8, y + 15, 16, '#04182c', 'left');
  if (frac > 0.78) text(ctx, 'SNAP RISK!', x + w - 8, y + 15, 18, '#ffffff', 'right');
}

function drawBannerAndPrompts(ctx, state) {
  const lureY = depthToY(state.lure.depthM);
  if (state.strikeReady && !state.hooked) {
    const label = '» STRIKE!  [F]';
    ctx.font = `900 30px ${FONT}`;
    const w = ctx.measureText(label).width + 36;
    const bx = Math.max(WATER.left + 6, Math.min(WATER.right - w - 6, state.lure.x - w / 2));
    const by = Math.min(VIEW.height - 130, lureY + 58);
    pill(ctx, bx, by, w, 48, 14, '#ffd94d', '#ffffff');
    text(ctx, label, bx + w / 2, by + 25, 30, '#04182c', 'center');
  }
  if (state.banner && state.time < state.banner.until) {
    const b = state.banner;
    ctx.font = `900 44px ${FONT}`;
    const w = Math.max(ctx.measureText(b.text).width, b.sub ? ctx.measureText(b.sub).width * 0.62 : 0) + 56;
    const bx = (WATER.left + WATER.right) / 2 - w / 2;
    pill(ctx, bx, 150, w, b.sub ? 104 : 72, 18, 'rgba(3,20,36,0.92)', b.color || '#7df2ff');
    text(ctx, b.text, bx + w / 2, b.sub ? 188 : 187, 44, b.color || '#ffffff', 'center');
    if (b.sub) text(ctx, b.sub, bx + w / 2, 228, 24, '#cfeeff', 'center', 700);
  } else if (state.message) {
    text(ctx, state.message, (WATER.left + WATER.right) / 2, 92, 24, '#eaf9ff', 'center', 700);
  }
}

function drawShopOverlay(ctx, state) {
  if (!state.shopFocus) return;
  const x = 150;
  const y = 238;
  const w = 688;
  pill(ctx, x, y, w, 372, 22, 'rgba(4,26,44,0.96)', '#ffd94d');
  text(ctx, 'SONAR SHOP', x + w / 2, y + 44, 42, '#ffd94d', 'center');
  text(ctx, `coins $${state.book.coins} — press 1 · 2 · 3 to buy`, x + w / 2, y + 86, 24, '#cfeeff', 'center', 700);
  const icons = { echo: '◉', winch: '⚙', line: '≋' };
  UPGRADES.forEach((up, i) => {
    const cy = y + 118 + i * 82;
    const lvl = state.levels[up.id] || 0;
    const price = lvl < up.prices.length ? up.prices[lvl] : null;
    const afford = price !== null && state.book.coins >= price;
    pill(ctx, x + 28, cy, w - 56, 70, 14, '#0a2c44', afford ? '#69d97a' : 'rgba(125,242,255,0.4)');
    text(ctx, icons[up.id], x + 76, cy + 36, 40, '#7df2ff', 'center');
    pill(ctx, x + 108, cy + 17, 38, 38, 9, '#ffd94d');
    text(ctx, up.key, x + 127, cy + 37, 24, '#04182c', 'center');
    text(ctx, up.name, x + 162, cy + 24, 28, '#ffffff', 'left');
    text(ctx, up.desc, x + 162, cy + 52, 20, '#9fd8f2', 'left', 600);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < lvl ? '#69d97a' : '#233240';
      ctx.beginPath();
      ctx.arc(x + w - 196 + p * 28, cy + 24, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, price === null ? 'MAX ✓' : `$${price}`, x + w - 44, cy + 48, 30, price === null ? '#69d97a' : afford ? '#ffd94d' : '#ff8a7a', 'right');
  });
}

function drawOverlays(ctx, state) {
  const cx = (WATER.left + WATER.right) / 2;
  if (state.mode === 'title') {
    ctx.fillStyle = 'rgba(2,14,26,0.72)';
    ctx.fillRect(WATER.left, 64, WATER.right - WATER.left, VIEW.height - 64);
    text(ctx, 'SONAR DEPTH', cx, 240, 84, '#7df2ff', 'center');
    text(ctx, 'The trench is blind. Ping, read the echoes, strike before they fade.', cx, 306, 26, '#eaf9ff', 'center', 700);
    const lines = [
      'A / D steer the lure      W / S winch it down and up',
      'SPACE  sonar ping — echoes paint fish, then fade',
      'F  strike a burning echo      hold R  reel (let go on a surge!)',
      '1 · 2 · 3  shop upgrades      deeper fish pay more',
      `Land $${state.quota} of fish before daylight runs out.`,
    ];
    lines.forEach((line, i) => text(ctx, line, cx, 368 + i * 42, 25, '#cfeeff', 'center', 600));
    pill(ctx, cx - 190, 592, 380, 64, 16, '#ffd94d');
    text(ctx, '▶  CLICK OR PRESS ENTER', cx, 625, 30, '#04182c', 'center');
  }
  if (state.help && state.mode === 'play') {
    pill(ctx, 150, 170, 688, 430, 22, 'rgba(4,26,44,0.97)', '#7df2ff');
    text(ctx, 'HOW TO FISH BLIND', cx, 222, 40, '#7df2ff', 'center');
    const lines = [
      'Fish are invisible until a sonar ring crosses them.',
      'The echo shows species, value and exact depth — then fades.',
      'Winch the lure (W/S) to the echo depth, steer (A/D) onto it,',
      'and press F while the echo still burns to hook the fish.',
      'Hold R (or mouse) to reel. On a SURGE, let go or the line snaps.',
      'Deeper bands pay far more, but fight far harder.',
      'Spend coins: 1 Echo Memory · 2 Turbo Winch · 3 Strong Line.',
      'P pause · M mute · H help · N new day',
    ];
    lines.forEach((line, i) => text(ctx, line, cx, 282 + i * 40, 24, '#eaf9ff', 'center', 600));
  }
  if (state.paused && state.mode === 'play') {
    ctx.fillStyle = 'rgba(2,14,26,0.6)';
    ctx.fillRect(WATER.left, 64, WATER.right - WATER.left, VIEW.height - 64);
    text(ctx, 'PAUSED', cx, 400, 64, '#ffffff', 'center');
    text(ctx, 'press P to resume', cx, 456, 26, '#cfeeff', 'center', 600);
  }
  if (state.mode === 'end') {
    ctx.fillStyle = 'rgba(2,14,26,0.78)';
    ctx.fillRect(WATER.left, 64, WATER.right - WATER.left, VIEW.height - 64);
    text(ctx, state.won ? 'QUOTA LANDED!' : 'DAYLIGHT GONE', cx, 250, 64, state.won ? '#69d97a' : '#ffb84d', 'center');
    text(ctx, `${state.book.count} fish · day's worth $${state.book.dayWorth} · quota $${state.quota}`, cx, 330, 32, '#ffffff', 'center');
    const best = SPECIES.filter((s) => state.book.logbook[s.id]).slice(-1)[0];
    if (best) text(ctx, `deepest prize: ${best.name} ($${best.value})`, cx, 384, 26, '#cfeeff', 'center', 600);
    pill(ctx, cx - 210, 452, 420, 64, 16, '#ffd94d');
    text(ctx, '↻  NEW DAY  [N / CLICK]', cx, 485, 30, '#04182c', 'center');
  }
  if (state.muted) text(ctx, 'muted [M]', WATER.right - 16, 92, 20, '#9fb4c4', 'right', 700);
}

export function drawScene(ctx, state) {
  ctx.fillStyle = '#02101e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBandsAndScenery(ctx, state);
  drawSonarRings(ctx, state);
  drawEchoFish(ctx, state);
  drawBoatAndLine(ctx, state);
  drawParticles(ctx, state);
  drawDepthRuler(ctx, state);
  drawHud(ctx, state);
  drawSidePanel(ctx, state);
  drawFightBar(ctx, state);
  drawBannerAndPrompts(ctx, state);
  drawShopOverlay(ctx, state);
  drawOverlays(ctx, state);
}
