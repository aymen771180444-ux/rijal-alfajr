// Generates the reel's sound effects from scratch (no third-party audio, so no licence questions).
// Output: public/sfx/*.wav (mono, 44.1 kHz, 16-bit). Run: node scripts/make-sfx.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44100;
mkdirSync(new URL('../public/sfx/', import.meta.url), { recursive: true });

function wav(name, seconds, fn) {
  const n = Math.round(seconds * RATE);
  const data = Buffer.alloc(n * 2);
  let peak = 0;
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    raw[i] = fn(i / RATE, i);
    peak = Math.max(peak, Math.abs(raw[i]));
  }
  const gain = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < n; i++) data.writeInt16LE(Math.round(raw[i] * gain * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  writeFileSync(new URL(`../public/sfx/${name}.wav`, import.meta.url), Buffer.concat([h, data]));
}

// Deterministic noise so every run gives the same files.
let seed = 12345;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 31 - 1;
};

// Soft dawn breeze: low-passed noise with a slow swell.
{
  let lp = 0;
  let lp2 = 0;
  wav('breeze', 8, (t) => {
    const cutoff = 0.02 + 0.015 * Math.sin(t * 0.9);
    lp += cutoff * (noise() - lp);
    lp2 += cutoff * (lp - lp2);
    const env = Math.min(1, t / 2) * Math.min(1, (8 - t) / 2.5);
    return lp2 * env * (0.7 + 0.3 * Math.sin(t * 1.7));
  });
}

// Whoosh: noise with a rising then falling band, for scene changes.
{
  let lp = 0;
  wav('whoosh', 0.7, (t) => {
    const p = t / 0.7;
    const cutoff = 0.03 + 0.25 * Math.sin(Math.PI * p);
    lp += cutoff * (noise() - lp);
    return lp * Math.sin(Math.PI * p) ** 2;
  });
}

// Scan beep: two short clean tones, like a scanner confirming.
wav('beep', 0.32, (t) => {
  const tone = (f, a, b) =>
    t >= a && t < b ? Math.sin(2 * Math.PI * f * t) * Math.min(1, (t - a) / 0.005, (b - t) / 0.01) : 0;
  return tone(1568, 0, 0.11) + tone(2093, 0.15, 0.3);
});

// Soft tick for the day counter.
wav('tick', 0.09, (t) => Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-t * 60));

// Gentle chime (bell partials, slow decay) when the streak grows / the gift appears.
wav('chime', 2.2, (t) => {
  const partials = [
    [880, 1],
    [1318.5, 0.6],
    [1760, 0.35],
    [2637, 0.2],
  ];
  return partials.reduce(
    (s, [f, a], k) => s + a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (2.2 + k)),
    0,
  ) * Math.min(1, t / 0.004);
});

// Pop for buttons appearing.
wav('pop', 0.18, (t) => Math.sin(2 * Math.PI * (300 + 900 * t) * t) * Math.exp(-t * 28));


// Soft thud when something lands on a pan of the scale (low body + small metal ring).
wav('thud', 0.6, (t) =>
  Math.sin(2 * Math.PI * (70 + 40 * Math.exp(-t * 20)) * t) * Math.exp(-t * 9) +
  0.25 * Math.sin(2 * Math.PI * 1320 * t) * Math.exp(-t * 7),
);

// Gentle falling tone for «توقّف» (the lantern dims).
wav('down', 0.9, (t) => Math.sin(2 * Math.PI * (660 - 300 * t) * t) * Math.exp(-t * 3.5) * Math.min(1, t / 0.02));

console.log('sfx written');
