// Every sound of assets/tones is made here, from sine waves and noise: nothing recorded, nothing borrowed. node scripts/make-tones.mjs
import { writeFileSync } from "node:fs";
const RATE = 32000, TAU = Math.PI * 2;
const note = (name) => { const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name); return 440 * 2 ** (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (sharp ? 1 : 0) - 9) / 12 + (Number(octave) - 4)); };
/** Partials: [ratio, level, seconds to fade]. */
const voices = {
  soft: [[1, 1, 0.9], [2, 0.18, 0.5], [3, 0.05, 0.3]],
  wood: [[1, 1, 0.32], [3.93, 0.35, 0.09], [9.2, 0.12, 0.04]],
  string: [[1, 1, 0.8], [2, 0.5, 0.5], [3, 0.3, 0.35], [4, 0.18, 0.25], [5, 0.1, 0.18]],
  glass: [[1, 1, 1.3], [2.76, 0.45, 0.7], [5.4, 0.22, 0.35], [8.9, 0.1, 0.18]],
};
function sound(seconds, build) {
  const out = new Float64Array(Math.round(seconds * RATE));
  const play = (voice, at, pitch, level = 1, attack = 0.004) => {
    const from = Math.round(at * RATE), hz = typeof pitch === "string" ? note(pitch) : pitch;
    for (const [ratio, share, fade] of voices[voice]) for (let i = from; i < out.length; i++) { const t = (i - from) / RATE; out[i] += Math.sin(TAU * hz * ratio * t) * share * level * Math.min(1, t / attack) * Math.exp(-t / (fade * 0.36)); }
  };
  const glide = (at, long, start, end, level = 1, bend = 1) => {
    let phase = 0;
    for (let i = 0; i < long * RATE && Math.round(at * RATE) + i < out.length; i++) { const t = i / (long * RATE); phase += (TAU * (start * (end / start) ** (t ** bend))) / RATE; out[Math.round(at * RATE) + i] += Math.sin(phase) * level * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7; }
  };
  build(play, glide);
  // A short room behind, then the ends brought to zero.
  for (const [delay, gain] of [[0.061, 0.22], [0.097, 0.15], [0.149, 0.1]]) for (let i = out.length - 1, d = Math.round(delay * RATE); i >= d; i--) out[i] += out[i - d] * gain;
  for (let i = 0; i < 900; i++) out[out.length - 1 - i] *= i / 900;
  const top = out.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  return out.map((value) => (value / top) * 0.82);
}
function save(name, wave) {
  const data = Buffer.alloc(44 + wave.length * 2);
  data.write("RIFF", 0); data.writeUInt32LE(36 + wave.length * 2, 4); data.write("WAVEfmt ", 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write("data", 36); data.writeUInt32LE(wave.length * 2, 40);
  wave.forEach((value, index) => data.writeInt16LE(Math.round(value * 32767), 44 + index * 2));
  writeFileSync(new URL(`../assets/tones/${name}.wav`, import.meta.url), data);
  console.log(name, (data.length / 1024).toFixed(0) + " KB");
}
const run = (voice, notes, step, level = 0.8) => (play) => notes.forEach((one, index) => play(voice, index * step, one, level));
save("dawn", sound(1.7, (play) => { ["D4", "A4", "D5", "F#5"].forEach((one, i) => play("soft", i * 0.13, one, 0.7, 0.05)); }));
save("marimba", sound(1.1, run("wood", ["G4", "B4", "D5", "G5"], 0.095)));
save("harp", sound(1.6, run("string", ["C5", "E5", "G5", "B5", "D6"], 0.07, 0.6)));
save("bubble", sound(0.7, (_, glide) => { glide(0, 0.11, 340, 900, 1, 1.6); glide(0.15, 0.13, 420, 1300, 0.9, 1.6); }));
save("comet", sound(1.2, (play, glide) => { glide(0, 0.42, 1900, 620, 0.5, 0.6); play("glass", 0.34, "E5", 0.8); play("glass", 0.34, "B5", 0.4); }));
save("bell", sound(1.8, (play) => { play("glass", 0, "A5", 0.9); play("glass", 0.22, "E5", 0.7); }));
save("tick", sound(0.35, (play) => { play("wood", 0, "C6", 1); play("wood", 0.09, "G6", 0.8); }));
save("bloom", sound(1.9, (play) => { ["C4", "G4", "E5"].forEach((one) => play("soft", 0, one, 0.55, 0.09)); ["G5", "C6"].forEach((one, i) => play("soft", 0.34 + i * 0.16, one, 0.5, 0.03)); }));
// Inside the app, quieter and shorter.
save("ui-done", sound(0.6, run("soft", ["E5", "B5"], 0.08, 0.6)).map((value) => value * 0.5));
save("ui-go", sound(0.45, (_, glide) => glide(0, 0.2, 420, 980, 0.8, 1.3)).map((value) => value * 0.45));
save("ui-oops", sound(0.5, run("wood", ["E4", "C4"], 0.11, 0.8)).map((value) => value * 0.5));
