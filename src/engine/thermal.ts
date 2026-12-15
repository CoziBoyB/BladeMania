// Heat transfer for the live forge: how fast a bar heats in the fire and cools
// on the anvil, the colour hot steel glows, and the cooling curve of a quench.
// These are presentation-grade physics (they drive the touch mini-games and
// the renderer); the blade's TRUE outcome is still decided by the pure steps in
// forge.ts, which receive the temperatures the player actually achieved.
//
// Constants: ε = 0.8 for scaled steel (U), σ = 5.67e-8 (C), ρ = 7850 kg/m³ (C),
// c(T) for carbon steel with the magnetic (Curie) peak near 750 °C (D, from the
// usual handbook curve), CIE 1931 colour matching via the Wyman–Sloan–Shirley
// multi-lobe fit (C), Planck's law (C). Boiling-stage quench factors are G,
// tuned so the effective time through 700→500 °C tracks coolingTimeS().

import { QUENCH_MEDIA, type QuenchMedium } from "./forge.js";
import { clamp, gauss, toK } from "./util.js";

const SIGMA = 5.670374e-8;
const EPS = 0.8;
const RHO = 7850;

/** Specific heat of steel (J/kg·K) with the Curie-point peak. */
export function specificHeat(tempC: number): number {
  const base = 450 + 0.28 * clamp(tempC, 0, 1300);
  return base + 520 * gauss(tempC, 750, 35);
}

/** Heat flux (W/m²) out of a surface at T into surroundings at Tenv: radiation + natural convection. */
function airFlux(tC: number, envC: number) {
  const rad = EPS * SIGMA * (toK(tC) ** 4 - toK(envC) ** 4);
  const dT = tC - envC;
  const hConv = 6 + 1.3 * Math.cbrt(Math.max(0, Math.abs(dT)));
  return rad + hConv * dT;
}

/** Bar cooling in still air on the anvil (both faces lose heat). Returns the new temperature. */
export function coolInAir(tempC: number, thicknessMm: number, dtS: number, envC = 25): number {
  let T = tempC;
  const steps = Math.max(1, Math.ceil(dtS / 0.05));
  const h = dtS / steps;
  const t = Math.max(0.3, thicknessMm) / 1000;
  for (let i = 0; i < steps; i++) T -= (2 * airFlux(T, envC) * h) / (RHO * specificHeat(T) * t);
  return Math.max(envC, T);
}

/** Bar heating in a forge/kiln held at forgeC. Returns the new temperature. */
export function heatInForge(tempC: number, thicknessMm: number, dtS: number, forgeC = 1300): number {
  let T = tempC;
  const steps = Math.max(1, Math.ceil(dtS / 0.05));
  const h = dtS / steps;
  const t = Math.max(0.3, thicknessMm) / 1000;
  for (let i = 0; i < steps; i++) T += (2 * -airFlux(T, forgeC) * 1.6 * h) / (RHO * specificHeat(T) * t);
  return Math.min(forgeC, T);
}

/** Cooling rate (°C/s) of a bar in air at this temperature — handy for UI. */
export const airCoolingRate = (tempC: number, thicknessMm: number) => (2 * airFlux(tempC, 25)) / (RHO * specificHeat(tempC) * (Math.max(0.3, thicknessMm) / 1000));

// ---------------------------------------------------------------------------
// Incandescence: Planck spectrum → CIE XYZ → sRGB
// ---------------------------------------------------------------------------
const lobe = (l: number, mu: number, s1: number, s2: number) => Math.exp(-0.5 * ((l - mu) / (l < mu ? s1 : s2)) ** 2);
const cieX = (l: number) => 1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2);
const cieY = (l: number) => 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1);
const cieZ = (l: number) => 1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8);

function planckXYZ(tempK: number) {
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) {
    const lm = l * 1e-9;
    const B = 1 / (lm ** 5 * (Math.exp(0.014387769 / (lm * tempK)) - 1));
    X += B * cieX(l); Y += B * cieY(l); Z += B * cieZ(l);
  }
  return [X, Y, Z];
}

const Y_REF = planckXYZ(toK(1300))[1];
const gammaEnc = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

export interface Glow {
  /** Linear-light chromaticity, max channel = 1. */
  rgb: [number, number, number];
  /** sRGB hex for UI. */
  hex: string;
  /** Visible luminance relative to steel at 1300 °C (white heat ≈ 1). */
  luminance: number;
}

/** The colour and brightness steel glows at this temperature (Draper point ≈ 525 °C). */
export function incandescence(tempC: number): Glow {
  if (tempC < 400) return { rgb: [0, 0, 0], hex: "#000000", luminance: 0 };
  const [X, Y, Z] = planckXYZ(toK(tempC));
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  r = Math.max(0, r); g = Math.max(0, g); b = Math.max(0, b);
  const m = Math.max(r, g, b) || 1;
  const rgb: [number, number, number] = [r / m, g / m, b / m];
  const hex = "#" + rgb.map((c) => Math.round(clamp(gammaEnc(c)) * 255).toString(16).padStart(2, "0")).join("");
  return { rgb, hex, luminance: Y / Y_REF };
}

/** The colour name a smith would call this heat. */
export function heatName(tempC: number): string {
  if (tempC < 480) return "black heat";
  if (tempC < 600) return "faint red";
  if (tempC < 700) return "blood red";
  if (tempC < 800) return "cherry red";
  if (tempC < 900) return "bright cherry";
  if (tempC < 1000) return "orange";
  if (tempC < 1100) return "yellow-orange";
  if (tempC < 1250) return "yellow";
  return "white heat";
}

// ---------------------------------------------------------------------------
// Quench cooling curve (vapour blanket → nucleate boiling → convection)
// ---------------------------------------------------------------------------
const BOIL: Record<QuenchMedium, { bathC: number; boilC: number; leidenfrostC: number; conv: number }> = {
  water: { bathC: 25, boilC: 100, leidenfrostC: 420, conv: 0.06 },
  brine: { bathC: 25, boilC: 105, leidenfrostC: 560, conv: 0.07 },
  "fast-oil": { bathC: 50, boilC: 300, leidenfrostC: 650, conv: 0.12 },
  "medium-oil": { bathC: 50, boilC: 300, leidenfrostC: 620, conv: 0.12 },
  "slow-oil": { bathC: 50, boilC: 300, leidenfrostC: 600, conv: 0.12 },
  canola: { bathC: 50, boilC: 320, leidenfrostC: 560, conv: 0.1 },
  "hot-oil": { bathC: 150, boilC: 330, leidenfrostC: 620, conv: 0.14 },
  salt: { bathC: 200, boilC: -1, leidenfrostC: -1, conv: 1 },
  plate: { bathC: 25, boilC: -1, leidenfrostC: -1, conv: 1 },
  "forced-air": { bathC: 25, boilC: -1, leidenfrostC: -1, conv: 1 },
  air: { bathC: 25, boilC: -1, leidenfrostC: -1, conv: 1 },
};

export type QuenchStage = "vapour" | "boiling" | "convection";

/** Effective h (W/m²K) of a quenchant at surface temperature T, and the stage it's in. */
export function quenchH(medium: QuenchMedium, agitation: number, tempC: number): { h: number; stage: QuenchStage } {
  const q = QUENCH_MEDIA[medium];
  const bp = BOIL[medium];
  const H = q.h * 1000 * (1 + 0.6 * agitation);
  if (bp.boilC < 0) return { h: H, stage: "convection" };
  // Agitation strips the vapour jacket earlier (raises the effective Leidenfrost point).
  const lf = bp.leidenfrostC + 160 * agitation;
  if (tempC > lf) return { h: H * clamp(1 - 1.5 * q.vapor * (1 - 0.7 * agitation), 0.18, 1) * 0.55, stage: "vapour" };
  if (tempC > bp.boilC) return { h: H * 1.35, stage: "boiling" };
  return { h: H * bp.conv, stage: "convection" };
}

export interface QuenchCurve {
  t: number[];
  edge: number[];
  spine: number[];
  stage: QuenchStage[];
  bathC: number;
  /** Seconds for edge / spine to fall through 700 → 500 °C. */
  edgeNoseS: number;
  spineNoseS: number;
}

/** Lumped-capacitance cooling of the edge and spine sections in a quenchant. */
export function quenchCurve(opts: { medium: QuenchMedium; agitation: number; edgeMm: number; spineMm: number; startC: number; seconds?: number; samples?: number }): QuenchCurve {
  const seconds = opts.seconds ?? 30;
  const samples = opts.samples ?? 240;
  const bp = BOIL[opts.medium];
  const out: QuenchCurve = { t: [], edge: [], spine: [], stage: [], bathC: bp.bathC, edgeNoseS: NaN, spineNoseS: NaN };
  let te = opts.startC, ts = opts.startC;
  const dt = 0.004;
  let tNext = 0, t = 0;
  let e700 = NaN, s700 = NaN;
  const step = (T: number, mm: number) => {
    const { h } = quenchH(opts.medium, opts.agitation, T);
    const rad = EPS * SIGMA * (toK(T) ** 4 - toK(bp.bathC) ** 4);
    return (2 * (h * (T - bp.bathC) + rad) * dt) / (RHO * specificHeat(T) * (Math.max(0.15, mm) / 1000));
  };
  while (t <= seconds + 1e-9) {
    if (t >= tNext) {
      out.t.push(t); out.edge.push(te); out.spine.push(ts); out.stage.push(quenchH(opts.medium, opts.agitation, ts).stage);
      tNext += seconds / samples;
    }
    const pe = te, ps = ts;
    te = Math.max(bp.bathC, te - step(te, opts.edgeMm));
    ts = Math.max(bp.bathC, ts - step(ts, opts.spineMm));
    if (pe > 700 && te <= 700) e700 = t;
    if (ps > 700 && ts <= 700) s700 = t;
    if (pe > 500 && te <= 500 && Number.isNaN(out.edgeNoseS)) out.edgeNoseS = t - (Number.isNaN(e700) ? 0 : e700);
    if (ps > 500 && ts <= 500 && Number.isNaN(out.spineNoseS)) out.spineNoseS = t - (Number.isNaN(s700) ? 0 : s700);
    t += dt;
  }
  if (Number.isNaN(out.edgeNoseS)) out.edgeNoseS = Infinity;
  if (Number.isNaN(out.spineNoseS)) out.spineNoseS = Infinity;
  return out;
}
