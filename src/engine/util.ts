// Small math + RNG helpers shared by every engine module.

export const R_GAS = 8.314; // J/(mol·K)
export const toK = (c: number) => c + 273.15;

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 below a, 1 above b, smooth in between. */
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const gauss = (x: number, mu: number, sigma: number) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2);

/** Piecewise-linear interpolation over sorted [x, y] pairs. */
export function interp(table: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    const [x0, y0] = table[i - 1];
    if (x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return table[table.length - 1][1];
}

/** Deterministic, seedable RNG (mulberry32) so idle-game ticks are reproducible. */
export class Rng {
  private s: number;
  constructor(seed: number | string = 1) {
    if (typeof seed === "string") {
      let h = 2166136261;
      for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
      seed = h >>> 0;
    }
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo: number, hi: number) {
    return lo + (hi - lo) * this.next();
  }
  /** Approximately normal noise (Irwin–Hall, 4 samples). */
  normal(mu = 0, sigma = 1) {
    const s = this.next() + this.next() + this.next() + this.next() - 2;
    return mu + sigma * s * 1.732;
  }
  chance(p: number) {
    return this.next() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  /** Serialisable state for save games. */
  get state() {
    return this.s;
  }
  set state(v: number) {
    this.s = v >>> 0;
  }
}

let idCounter = 0;
export const uid = (prefix = "id") => `${prefix}_${(++idCounter).toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
