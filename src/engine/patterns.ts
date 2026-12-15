// Damascus/mokume pattern geometry and surface colour (etch, heat colour,
// anodizing, patina). Pure functions so the UI can render any billet.

import { getMaterial, type Material } from "./materials.js";
import { clamp, interp } from "./util.js";

export type PatternKind =
  | "mono" | "random" | "ladder" | "raindrop" | "twist" | "ws" | "feather" | "chevron"
  | "basketweave" | "mosaic" | "explosion" | "turkish" | "accordion" | "canister" | "mokume" | "wootz";

export const PATTERNS: Record<PatternKind, { name: string; how: string; toughness: number; minLayers: number }> = {
  mono: { name: "Mono-steel", how: "Single bar, no pattern.", toughness: 1, minLayers: 1 },
  random: { name: "Random", how: "Stack, weld, fold or cut-and-restack; grinding the bevel reveals natural waviness.", toughness: 1.0, minLayers: 3 },
  ladder: { name: "Ladder", how: "Press grooves ~2× finished thickness deep (or grind ~⅓ bar) across the bar, forge flat.", toughness: 0.93, minLayers: 20 },
  raindrop: { name: "Raindrop", how: "Drill or press dimples in a grid, then forge flat.", toughness: 0.95, minLayers: 20 },
  twist: { name: "Twist", how: "Square the bar, knock corners off, twist near welding heat; each turn centres a star.", toughness: 0.97, minLayers: 10 },
  ws: { name: "W's", how: "Weld, rotate 90°, draw, cut, restack, weld — repeat.", toughness: 1.0, minLayers: 10 },
  feather: { name: "Feather", how: "W's billet split down the middle with a wedge and forged closed.", toughness: 0.95, minLayers: 50 },
  chevron: { name: "Chevron", how: "Two bars twisted in opposite directions, welded side by side.", toughness: 0.94, minLayers: 10 },
  basketweave: { name: "Basket Weave", how: "Quarter a 5–9 layer billet, restack with alternating orientation.", toughness: 0.95, minLayers: 5 },
  mosaic: { name: "Mosaic", how: "Tile 16–64 pattern pieces in a grid, weld in a can or with flux.", toughness: 0.9, minLayers: 16 },
  explosion: { name: "Explosion", how: "Raindrop variant with radial cuts — bursts of layers.", toughness: 0.92, minLayers: 50 },
  turkish: { name: "Turkish Twist", how: "Several twisted rods of alternate direction welded together.", toughness: 0.93, minLayers: 10 },
  accordion: { name: "Accordion", how: "Saw alternating triangles, flatten at welding heat.", toughness: 0.94, minLayers: 20 },
  canister: { name: "Canister / Powder", how: "Pack a sealed can with powder, chain or bearings; forge solid.", toughness: 0.95, minLayers: 1 },
  mokume: { name: "Mokume-gane", how: "Diffusion-bonded non-ferrous stack, carved and flattened like raindrop.", toughness: 1, minLayers: 3 },
  wootz: { name: "Wootz", how: "Grown, not welded: carbide bands appear after cycling below Acm.", toughness: 0.9, minLayers: 1 },
};

/** L = L0 × Π mᵢ (folding is m = 2). */
export const layerCount = (initial: number, restacks: number[]) => restacks.reduce((n, m) => n * m, initial);

// ---------------------------------------------------------------------------
// Pattern field: maps blade coordinates (u along length 0..1, v across width
// 0..1) to a continuous layer coordinate s. Layer index = floor(s · L).
// ---------------------------------------------------------------------------
const frac = (x: number) => x - Math.floor(x);
const tri = (x: number) => Math.abs(frac(x) - 0.5) * 2;
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export interface PatternParams {
  kind: PatternKind;
  /** Density of features (ladder rungs, twists, drops) along the blade. */
  frequency?: number;
  /** How far features distort the layers 0..1. */
  amplitude?: number;
  seed?: number;
  /** 0..1 how far badly aligned folds have skewed and stepped the layers (visible on the steel). */
  drift?: number;
}

export function patternCoord(p: PatternParams, u: number, v: number): number {
  const base = patternCoordBase(p, u, v);
  const d = p.drift ?? 0;
  if (!d || p.kind === "mono") return base;
  // Misaligned folds: layers step and wander instead of running parallel.
  const s0 = p.seed ?? 0;
  const step = Math.floor(u * 5 + vnoise(s0, 3.1) * 3);
  return base + d * (0.06 * Math.sin(u * 7 + s0) + 0.05 * (vnoise(u * 4 + s0, v * 2) - 0.5) + 0.03 * (step % 2 ? 1 : -1));
}

function patternCoordBase(p: PatternParams, u: number, v: number): number {
  const f = p.frequency ?? 6;
  const A = p.amplitude ?? 0.5;
  const s0 = p.seed ?? 0;
  const n = (k: number) => vnoise(u * k + s0, v * k * 0.6 + s0 * 1.7);
  switch (p.kind) {
    case "mono": return 0;
    case "random": return v + 0.06 * A * (n(9) - 0.5) + 0.02 * (n(23) - 0.5);
    case "ladder": return v + 0.12 * A * (1 - tri(u * f)) ** 2;
    case "raindrop": case "mokume": {
      const gx = u * f * 2.4, gy = v * f * 0.8;
      const dx = frac(gx) - 0.5, dy = frac(gy + 0.5 * (Math.floor(gx) % 2)) - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy);
      return v + 0.12 * A * Math.max(0, 0.45 - r) * 3 + (p.kind === "mokume" ? 0.03 * (n(5) - 0.5) : 0.01 * (n(20) - 0.5));
    }
    case "explosion": {
      const gx = u * f * 1.5, cx = Math.floor(gx) + 0.5;
      const dx = gx - cx, dy = (v - 0.5) * 2;
      const ang = Math.atan2(dy, dx);
      return Math.sqrt(dx * dx + dy * dy) * 0.5 + 0.08 * A * Math.sin(ang * 9);
    }
    case "twist": return frac((v - 0.5) * 0.6 + u * f * 0.5) + 0.25 * A * Math.abs(Math.sin(Math.PI * (v - 0.5) * 2)) * tri(u * f * 0.5);
    case "turkish": {
      const band = Math.floor(v * 4);
      const dir = band % 2 === 0 ? 1 : -1;
      return frac(dir * (frac(v * 4) - 0.5) * 0.6 + u * f * 0.5) + band * 0.37;
    }
    case "chevron": {
      const dir = v < 0.5 ? 1 : -1;
      return frac(dir * (v - 0.5) * 0.8 + u * f * 0.4);
    }
    case "ws": return v + 0.3 * A * tri(u * f * 1.5 + v * 0.2) + 0.015 * (n(15) - 0.5);
    case "feather": return Math.abs(v - 0.5) * 2 + 0.5 * A * tri(u * f) * (1 - Math.abs(v - 0.5)) + 0.01 * (n(30) - 0.5);
    case "basketweave": {
      const cx = Math.floor(u * f), cy = Math.floor(v * 3);
      return (cx + cy) % 2 === 0 ? frac(u * f) * 0.3 : frac(v * 3) * 0.3 + 0.5;
    }
    case "mosaic": {
      const cx = frac(u * f * 1.2) - 0.5, cy = frac(v * 4) - 0.5;
      return Math.max(Math.abs(cx), Math.abs(cy)) * 0.6 + 0.2 * (Math.floor(u * f * 1.2) % 2);
    }
    case "accordion": return v + 0.18 * A * tri(u * f * 2) * (v < 0.5 ? 1 : -1);
    case "canister": return n(14) * 0.6 + n(40) * 0.25;
    case "wootz": return v * 0.3 + 0.5 * n(8) + 0.25 * n(25);
  }
}

// ---------------------------------------------------------------------------
// Surface colour
// ---------------------------------------------------------------------------
export type Etchant = "none" | "ferric-chloride" | "coffee" | "muriatic";
export interface Finish {
  etchant: Etchant;
  /** Etch depth 0..1 (minutes in the bath, normalised). */
  etchDepth: number;
  /** Heat-colouring temperature (°C) or null. Steel only. */
  heatColorC?: number | null;
  /** Titanium anodizing voltage or null. */
  anodizeV?: number | null;
  /** Mokume/copper-alloy patina. */
  patina?: boolean;
  /** Leave forge scale on the flats (kurouchi). */
  kurouchi?: boolean;
}

/** 0 (black) .. 1 (bright) after etch. Ni/Cr brighten, Mn darkens; carbon is ignored (it equalises). */
export function etchTone(m: Material): number {
  if (m.base !== "Fe") return m.base === "Ni" ? 1 : 0.85;
  const c = m.comp;
  if ((c.Cr ?? 0) >= 10.5) return 0.8 + 0.01 * Math.min(c.Ni ?? 0, 10);
  return clamp(0.42 + 0.17 * (c.Ni ?? 0) - 0.15 * (c.Mn ?? 0) + 0.02 * (c.Cr ?? 0) - 0.4 * (c.P ?? 0));
}

const hex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join("");
const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const mix = (a: string, b: string, t: number) => {
  const x = parse(a), y = parse(b);
  return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
};

/** Temper / heat colours of carbon steel (West Yorkshire Steel table). Stainless needs ~+250 °C. */
const HEAT_COLORS: [number, string][] = [
  [190, "#b9bcc0"], [210, "#e8dca0"], [220, "#d9c27a"], [240, "#c9a15a"], [255, "#a8743f"],
  [270, "#7a3f6e"], [290, "#2f3f8f"], [310, "#5a86c4"], [320, "#7c8fa3"], [360, "#8a9298"],
];
export function heatColor(tempC: number, stainless: boolean): string {
  const t = stainless ? tempC - 250 : tempC;
  if (t < HEAT_COLORS[0][0]) return HEAT_COLORS[0][1];
  for (let i = 1; i < HEAT_COLORS.length; i++) {
    if (t <= HEAT_COLORS[i][0]) {
      const [t0, c0] = HEAT_COLORS[i - 1], [t1, c1] = HEAT_COLORS[i];
      return mix(c0, c1, (t - t0) / (t1 - t0));
    }
  }
  return HEAT_COLORS[HEAT_COLORS.length - 1][1];
}

/** Titanium anodizing: ~2.5 nm oxide per volt; colour table 10–120 V. */
const ANODIZE: [number, string][] = [
  [0, "#a7a49e"], [10, "#9c7a4a"], [20, "#6b3f8f"], [30, "#2a4fb0"], [45, "#6aa8e0"], [60, "#c9d65a"],
  [75, "#d9b23c"], [90, "#c2367f"], [110, "#3fc2c9"], [120, "#4fbf6a"],
];
export function anodizeColor(volts: number, alloyed: boolean): string {
  const v = volts + (alloyed ? 6 : 0); // alloy grows oxide slightly differently → second hue in Timascus
  for (let i = 1; i < ANODIZE.length; i++) {
    if (v <= ANODIZE[i][0]) {
      const [v0, c0] = ANODIZE[i - 1], [v1, c1] = ANODIZE[i];
      return mix(c0, c1, (v - v0) / (v1 - v0));
    }
  }
  return ANODIZE[ANODIZE.length - 1][1];
}

const PATINA: Record<string, string> = {
  copper: "#6e2f1c", brass: "#8a6a2a", bronze: "#5c3d22", nickelsilver: "#b9b8b0",
  shakudo: "#1b1f2e", shibuichi: "#6f7a6c", silver: "#e6e6e6", sterling: "#9a9a96", gold: "#e6b93c",
};

/** Final colour of one material's layer under a finish. */
export function layerColor(materialId: string, f: Finish): string {
  const m = getMaterial(materialId);
  let col = m.color;
  if (m.base === "Fe") {
    const tone = etchTone(m);
    const depth = f.etchant === "none" ? 0 : clamp(f.etchDepth) * (f.etchant === "coffee" ? 1.25 : f.etchant === "muriatic" ? 0.9 : 1);
    const dark = f.etchant === "coffee" ? "#141210" : "#202326";
    col = mix(m.color, dark, clamp(depth * (1 - tone) * 1.5));
    if (f.etchant !== "none") col = mix(col, "#eef1f3", clamp(depth * tone * 0.6));
    if (f.heatColorC) col = mix(col, heatColor(f.heatColorC, (m.comp.Cr ?? 0) >= 10.5), 0.75);
    if (f.kurouchi) col = mix(col, "#1a1c1f", 0.85);
  } else if (m.base === "Ti") {
    if (f.anodizeV) col = anodizeColor(f.anodizeV, (m.comp.Al ?? 0) > 1);
    else if (f.heatColorC) col = anodizeColor(interp([[300, 5], [500, 20], [700, 45], [850, 80]], f.heatColorC), (m.comp.Al ?? 0) > 1);
  } else if (f.patina) {
    col = PATINA[m.id] ?? mix(m.color, "#30302c", 0.4);
  }
  return col;
}
