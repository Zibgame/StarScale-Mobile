// One sound that already holds several rings, one over the other: Android cuts the sound of an alert when the next one arrives, so the
// articles of one order can only ring together inside a single file. Pure: bytes in, bytes out (16-bit PCM WAV).

/** Seconds between two rings of the same order: close enough to overlap, far enough to be counted. */
export const RING_STEP = 0.3;
/** The files made for one sound: two, three, four and five rings. */
export const CHORDS = [2, 3, 4, 5] as const;

type Wave = { channels: number; rate: number; samples: Int16Array };

export function readWave(bytes: Uint8Array): Wave | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const name = (at: number) => String.fromCharCode(bytes[at]!, bytes[at + 1]!, bytes[at + 2]!, bytes[at + 3]!);
  if (bytes.length < 44 || name(0) !== "RIFF" || name(8) !== "WAVE") return null;
  let format: { channels: number; rate: number } | null = null;
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + 4, true), from = at + 8;
    if (name(at) === "fmt ") {
      if (view.getUint16(from, true) !== 1 || view.getUint16(from + 14, true) !== 16) return null;
      format = { channels: view.getUint16(from + 2, true), rate: view.getUint32(from + 4, true) };
    } else if (name(at) === "data") {
      if (!format || !format.channels || !format.rate) return null;
      const count = Math.floor(Math.min(size, bytes.length - from) / 2 / format.channels) * format.channels, samples = new Int16Array(count);
      for (let i = 0; i < count; i++) samples[i] = view.getInt16(from + i * 2, true);
      return count ? { ...format, samples } : null;
    }
    at = from + size + (size % 2);
  }
  return null;
}

/** The same sound `rings` times, each a little after the one before, as loud as the original at its loudest: never saturated. */
export function chord({ channels, rate, samples }: Wave, rings: number): Uint8Array {
  const step = Math.round(RING_STEP * rate) * channels, mixed = new Float32Array(samples.length + step * (rings - 1));
  let before = 1, after = 1;
  for (let i = 0; i < samples.length; i++) before = Math.max(before, Math.abs(samples[i]!));
  for (let ring = 0; ring < rings; ring++) for (let i = 0, at = ring * step; i < samples.length; i++, at++) mixed[at] = mixed[at]! + samples[i]!;
  for (let i = 0; i < mixed.length; i++) after = Math.max(after, Math.abs(mixed[i]!));
  const gain = Math.min(1, Math.max(before, 29_000) / after), out = new Uint8Array(44 + mixed.length * 2), view = new DataView(out.buffer);
  const word = (at: number, text: string) => { for (let i = 0; i < 4; i++) out[at + i] = text.charCodeAt(i); };
  word(0, "RIFF"); view.setUint32(4, 36 + mixed.length * 2, true); word(8, "WAVE"); word(12, "fmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, channels, true); view.setUint32(24, rate, true); view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true); word(36, "data"); view.setUint32(40, mixed.length * 2, true);
  for (let i = 0; i < mixed.length; i++) view.setInt16(44 + i * 2, Math.round(mixed[i]! * gain), true);
  return out;
}
