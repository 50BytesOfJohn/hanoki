// The wave behind a playing song's knob, as a filmstrip: every frame of one turn, drawn once, one
// under the other. Showing the next frame only moves the strip, which costs a quarter of the CPU
// that drawing a new line does (DECISIONS.md, Music player).
export const WAVE_FRAMES = 48;
export const WAVE_FRAME_MS = 50;
export const WAVE_HEIGHT = 20;
export const MAX_WAVE_LENGTH = 150;
const MIN_WAVE_LENGTH = 40;
const WAVELENGTH = 26;
const AMPLITUDE = 4.2;

const paths = new Map<number, string>();

/** How much of the played part is wave, in steps of 10 px so few strips are ever drawn. */
export function getWaveLength(played: number): number {
  const length = Math.min(MAX_WAVE_LENGTH, Math.floor(played / 10) * 10);
  return length < MIN_WAVE_LENGTH ? 0 : length;
}

export function getWavePath(length: number): string {
  let path = paths.get(length);
  if (path === undefined) {
    path = Array.from({ length: WAVE_FRAMES }, (_, frame) => drawFrame(length, frame)).join("");
    paths.set(length, path);
  }
  return path;
}

function drawFrame(length: number, frame: number): string {
  const middle = frame * WAVE_HEIGHT + WAVE_HEIGHT / 2;
  let path = `M0 ${middle}`;
  for (let x = 2; x <= length; x += 2) {
    const toKnob = length - x;
    // Highest near the knob, level where it meets it, and level again at the far end.
    const height =
      AMPLITUDE *
      smooth(1 - toKnob / MAX_WAVE_LENGTH) *
      Math.min(1, toKnob / 16) *
      Math.min(1, x / 18);
    const turn = toKnob / WAVELENGTH + frame / WAVE_FRAMES;
    path += `L${x} ${(middle - Math.sin(turn * Math.PI * 2) * height).toFixed(2)}`;
  }
  return path;
}

function smooth(value: number): number {
  return value * value * (3 - 2 * value);
}
