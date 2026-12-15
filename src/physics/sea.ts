/**
 * Sea surface: the height of the water at any x and time, built from a few sine waves
 * stacked together. Each wave has its own length and speed, so the sum never looks
 * like a simple repeating pattern. Weather sets the strength: calm 0.3, storm 1.6, rough 2.2.
 *
 * Example: waveHeight(50, 2.0, 1) might be +1.3, meaning the water at x=50 is 1.3 pixels
 * BELOW the resting sea line (y grows downward on screens).
 */
const WAVES = [
  { len: 61, speed: 9, amp: 1.0 },
  { len: 23, speed: -6, amp: 0.45 },
  { len: 11, speed: 14, amp: 0.2 },
];

export function waveHeight(x: number, t: number, strength: number): number {
  let h = 0;
  for (const w of WAVES) h += Math.sin(((x + t * w.speed) / w.len) * Math.PI * 2) * w.amp;
  return h * strength;
}

/** Slope of the water at x: used to tilt floating things. */
export function waveSlope(x: number, t: number, strength: number): number {
  return (waveHeight(x + 1, t, strength) - waveHeight(x - 1, t, strength)) / 2;
}
