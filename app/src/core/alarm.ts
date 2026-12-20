// The alarm tone, synthesized as a WAV in memory so every platform plays the same
// sound with no binary asset: two notes, E5 then A5, twice (2.25 s). The waveform
// is QuakeSignal's own and imitates no official alert.

const SAMPLE_RATE = 22_050;
const DURATION_S = 2.25;
const SEGMENTS: [start: number, end: number, frequency: number][] = [
  [0.0, 0.34, 659.25],
  [0.42, 0.82, 880.0],
  [1.1, 1.44, 659.25],
  [1.52, 1.92, 880.0],
];
const ATTACK_S = 0.015;
const RELEASE_S = 0.025;

function sampleAt(time: number): number {
  for (const [start, end, frequency] of SEGMENTS) {
    if (time >= start && time < end) {
      const position = time - start;
      const envelope = Math.min(1, position / ATTACK_S, (end - time) / RELEASE_S);
      const fundamental = Math.sin(2 * Math.PI * frequency * position);
      const harmonic = 0.14 * Math.sin(4 * Math.PI * frequency * position);
      return 0.52 * envelope * (fundamental + harmonic);
    }
  }
  return 0;
}

/** A 16-bit mono PCM WAV file of the alarm. */
export function alarmWav(): Uint8Array {
  const frames = Math.round(DURATION_S * SAMPLE_RATE);
  const dataBytes = frames * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const ascii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i);
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < frames; i++) {
    const value = Math.max(-1, Math.min(1, sampleAt(i / SAMPLE_RATE)));
    view.setInt16(44 + i * 2, Math.round(value * 32767), true);
  }
  return bytes;
}
