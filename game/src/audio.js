// SONAR DEPTH — WebAudio sound, all synthesized, no assets. The ping's pitch
// falls as the lure sinks, so depth is audible: shallow water chirps, the
// Midnight Trench answers with a low bell.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, durS, type = 'sine', gainPeak = 0.16, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durS);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durS + 0.05);
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensureContext(); },
    // Sonar ping: 980 Hz at the surface sliding down to ~420 Hz at 240 m.
    ping(depthM) {
      const f = 980 - (depthM / 240) * 560;
      tone(f, 0.55, 'sine', 0.2, 0, f * 0.82);
      tone(f * 2, 0.3, 'sine', 0.05);
    },
    echoBlip(value) { tone(620 + Math.min(600, value * 1.6), 0.16, 'triangle', 0.1); },
    strike() { tone(240, 0.18, 'square', 0.1, 0, 520); },
    whiff() { tone(300, 0.2, 'sine', 0.07, 0, 170); },
    surgeWarning() { tone(880, 0.14, 'square', 0.08); tone(880, 0.14, 'square', 0.08, 0.18); },
    lineSnap() { tone(1400, 0.3, 'sawtooth', 0.14, 0, 90); },
    catchJingle(value) {
      const base = value >= 200 ? 523 : 440;
      [0, 4, 7, 12].forEach((semi, i) => tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.15, i * 0.09));
    },
    buy() { tone(784, 0.16, 'triangle', 0.14); tone(1175, 0.26, 'triangle', 0.14, 0.1); },
    denied() { tone(196, 0.22, 'square', 0.08); },
    dayEnd(won) {
      const notes = won ? [523, 659, 784, 1047] : [392, 330, 262];
      notes.forEach((f, i) => tone(f, 0.45, 'triangle', 0.15, i * 0.16));
    },
  };
}
