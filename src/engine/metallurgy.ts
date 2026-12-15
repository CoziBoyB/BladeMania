// Metallurgy model: everything a blade's steel does is computed from its
// chemistry and its thermal history. Formulas and calibration anchors are
// listed in docs/PHYSICS.md (sources: Knife Steel Nerds, Andrews, Grossmann,
// Hollomon–Jaffe, Koistinen–Marburger). Values tagged G in the research report
// are game-balance fits, tuned to reproduce the cited anchor data.

import type { Composition } from "./materials.js";
import { clamp, gauss, interp, smoothstep, toK } from "./util.js";

const g = (c: Composition, e: keyof Composition) => c[e] ?? 0;

// ---------------------------------------------------------------------------
// Hardness conversions
// ---------------------------------------------------------------------------
const HRC_HV: [number, number][] = [
  [-20, 100], [0, 200], [10, 205], [20, 238], [30, 302], [40, 392], [45, 446], [50, 513], [55, 595],
  [58, 653], [60, 697], [62, 746], [64, 800], [66, 865], [68, 940], [70, 1076], [72, 1200],
];
const HV_HRC = HRC_HV.map(([a, b]) => [b, a] as [number, number]);
export const hvFromHrc = (hrc: number) => interp(HRC_HV, hrc);
export const hrcFromHv = (hv: number) => interp(HV_HRC, hv);

/** Ultimate tensile strength (MPa) ≈ 3.2 × HV; yield ratio depends on structure. */
export const utsFromHv = (hv: number) => 3.2 * hv;

// ---------------------------------------------------------------------------
// Critical temperatures (Andrews 1965; tagged U in research)
// ---------------------------------------------------------------------------
export function criticalTemps(c: Composition) {
  const C = g(c, "C");
  const ac1 = 727 - 10.7 * g(c, "Mn") - 16.9 * g(c, "Ni") + 29.1 * g(c, "Si") + 16.9 * g(c, "Cr") + 6.38 * g(c, "W");
  const ac3 = 910 - 203 * Math.sqrt(Math.min(C, 0.77)) - 15.2 * g(c, "Ni") + 44.7 * g(c, "Si") + 104 * g(c, "V") + 31.5 * g(c, "Mo") + 13.1 * g(c, "W");
  const cM = Math.min(C, 1.3); // carbon locked in alloy carbides doesn't raise Acm
  const acm = C > 0.77 ? 727 + (cM - 0.77) * (1148 - 727) / (2.11 - 0.77) : ac3;
  return { ac1, ac3: Math.max(ac3, ac1 + 5), acm, upper: C > 0.77 ? acm : Math.max(ac3, ac1 + 5) };
}

/** Carbon soluble in austenite at T for (near) plain steel, the Acm line. */
const carbonSolubility = (T: number) => (T < 727 ? 0.02 : 0.77 + ((T - 727) * (2.11 - 0.77)) / (1148 - 727));

// ---------------------------------------------------------------------------
// Carbides & what's in solution
// ---------------------------------------------------------------------------
export interface Carbides {
  /** Carbide/nitride volume % by KSN class. */
  M3C: number; CrC: number; MC: number; M6C: number; MN: number; CrN: number;
  total: number;
  /** Mean carbide size µm (drives chipping & sharpenability). */
  sizeUm: number;
}
export interface SolutionState {
  /** Elements dissolved in the austenite/martensite matrix (wt%). */
  sol: Composition;
  carbides: Carbides;
}

/**
 * Partition carbon/nitrogen between carbides and matrix.
 * @param T austenitizing temperature, or null for the annealed (spheroidized) state.
 */
export function solutionState(c: Composition, T: number | null, pm = false): SolutionState {
  let C = g(c, "C");
  let N = g(c, "N");
  const ret: Record<string, number> = { Cr: g(c, "Cr"), Mo: g(c, "Mo"), V: g(c, "V"), W: g(c, "W"), Nb: g(c, "Nb"), Ti: g(c, "Ti") };
  const mass = { M3C: 0, CrC: 0, MC: 0, M6C: 0, MN: 0, CrN: 0 };
  const take = (el: string, perUnitC: number, frac: number, phase: keyof typeof mass, isN = false) => {
    const pool = isN ? N : C;
    const metal = Math.min(ret[el] * frac, pool / perUnitC);
    if (metal <= 0) return;
    const x = metal * perUnitC;
    if (isN) N -= x; else C -= x;
    ret[el] -= metal;
    mass[phase] += metal + x;
  };
  // Dissolution fractions by austenitizing temperature (stable carbides barely dissolve).
  const dis = (on: number, full: number) => (T === null ? 0 : smoothstep(on, full, T));
  const fMC = 1 - 0.5 * dis(1100, 1350);
  const fNb = 1;
  const fM6C = 1 - dis(1000, 1290);
  const fCr = 1 - dis(900, 1260);
  // Nitrides first (N is a strong former), then MC, M6C/M2C, Cr carbides, cementite.
  take("Nb", 0.15, fNb, "MN", true);
  take("V", 0.27, 0.9 * fMC, "MN", true);
  if (ret.Cr > 10) take("Cr", 0.135, 0.3 * fCr, "CrN", true);
  take("Nb", 0.129, fNb, "MC");
  take("Ti", 0.25, fNb, "MC");
  take("V", 0.2, 0.75 * fMC, "MC");
  take("W", 0.033, 0.6 * fM6C, "M6C");
  take("Mo", 0.0625, 0.5 * fM6C, "M6C");
  void fCr;
  const crTot = g(c, "Cr");
  if (crTot > 3) {
    // Chromium carbides: matrix carbon solubility rises with T, falls with Cr content.
    const cap = T === null ? 0.02 : 0.02 + Math.max(0, T - 900) * 0.004 * (12 / crTot);
    if (C > cap) {
      const crNeeded = (C - cap) / 0.099;
      const crUsed = Math.min(crNeeded, ret.Cr * 0.85);
      mass.CrC += crUsed * 1.099;
      C -= crUsed * 0.099;
      ret.Cr -= crUsed;
    }
  }
  // Remaining carbon dissolves up to the (Cr-shifted) Acm solubility; the rest stays as alloyed cementite.
  const sCap = T === null ? 0.02 : Math.max(0.02, carbonSolubility(T) - 0.35 * Math.min(crTot, 3));
  if (C > sCap) {
    mass.M3C += (C - sCap) * 15; // Fe3C is 6.67 % C
    C = sCap;
  }
  // Annealed state keeps (almost) all carbon in carbides.
  const vol = {
    M3C: mass.M3C * (7.8 / 7.7), CrC: mass.CrC * (7.8 / 6.9), MC: mass.MC * (7.8 / 5.9),
    M6C: mass.M6C * (7.8 / 9.5), MN: mass.MN * (7.8 / 6.1), CrN: mass.CrN * (7.8 / 6.1),
  };
  const total = vol.M3C + vol.CrC + vol.MC + vol.M6C + vol.MN + vol.CrN;
  // Ingot steels with lots of Cr carbide (D2, 440C) have big carbides; PM is fine.
  const sizeUm = total < 0.5 ? 0.3 : pm ? 1.2 + 0.04 * total : 1.0 + 0.45 * (vol.CrC + vol.MC + vol.M6C) + 0.05 * vol.M3C;
  const sol: Composition = { ...c, C, N, Cr: ret.Cr, Mo: ret.Mo, V: ret.V, W: ret.W, Nb: ret.Nb, Ti: ret.Ti };
  return { sol, carbides: { ...vol, total, sizeUm } };
}

// ---------------------------------------------------------------------------
// Martensite
// ---------------------------------------------------------------------------
/** Martensite start temperature (Andrews linear), using dissolved elements. */
export function msTemp(sol: Composition): number {
  const C = g(sol, "C") + 0.85 * g(sol, "N");
  const Cr = g(sol, "Cr");
  const crTerm = 12.1 * Math.min(Cr, 3) + 5 * Math.max(0, Cr - 3); // Andrews' Cr term over-predicts for stainless
  return 539 - 423 * C - 30.4 * g(sol, "Mn") - 17.7 * g(sol, "Ni") - crTerm - 7.5 * g(sol, "Mo") + 10 * g(sol, "Co") - 7.5 * g(sol, "Si");
}

/** Koistinen–Marburger martensite fraction after cooling to Tq. */
export const martensiteFraction = (ms: number, tq: number) => (ms <= tq ? 0 : 1 - Math.exp(-0.011 * (ms - tq)));

/** Fresh martensite hardness from interstitials in solution (fit to classic Krauss data). */
export function martensiteHRC(sol: Composition): number {
  const cEq = g(sol, "C") + 0.8 * g(sol, "N");
  return Math.min(68.5, 67 - 45 * Math.exp(-cEq / 0.2)) + 0.15 * g(sol, "Co");
}

/** Fine pearlite / bainite hardness when the quench was too slow. */
export const pearliteHRC = (C: number) => clamp(12 + 30 * Math.min(C, 0.9), 5, 40);

// ---------------------------------------------------------------------------
// Hardenability (Grossmann ideal critical diameter, multiplying factors)
// ---------------------------------------------------------------------------
export function idealDiameterInch(sol: Composition, grainUm: number): number {
  const C = g(sol, "C") + 0.8 * g(sol, "N");
  const Cr = g(sol, "Cr");
  return (
    0.16 * Math.sqrt(Math.max(C, 0.05)) *
    (1 + 2.5 * g(sol, "Mn")) * (1 + 0.7 * g(sol, "Si")) * (1 + 0.36 * g(sol, "Ni")) *
    (1 + 2.16 * Math.min(Cr, 1.75) + 0.6 * Math.max(0, Cr - 1.75)) *
    (1 + 3 * g(sol, "Mo")) * (1 + 1.73 * g(sol, "V")) * (1 + 0.5 * g(sol, "W")) * (1 + 0.3 * g(sol, "Cu")) *
    Math.pow(Math.max(grainUm, 3) / 10, 0.2)
  );
}

/**
 * Pearlite-nose time (s): how long the steel can take to cool past ~550 °C and
 * still make martensite. Scales with hardenability. Calibrated so 3 mm 1095
 * hardens in medium oil but 6 mm doesn't in fast oil, canola fails 3 mm 1084,
 * and A2/D2 air-harden (KSN quench-oil tests).
 */
export const noseTimeS = (DI: number) => {
  const r = DI / 0.35;
  return 1.45 * r * (1 + (r / 8) ** 2);
};

/** Time (s) for a section of thickness t (mm) to cool through the nose, given h (kW/m²K). */
export const coolingTimeS = (tMm: number, hKW: number) => (3.6e6 * (tMm / 1000)) / (2 * hKW * 1000) * 1.2 + 0.01 * tMm * tMm;

/** Fraction of a section that becomes martensite (vs. pearlite/bainite). */
export const hardenedFraction = (tMm: number, hKW: number, DI: number) => {
  const crit = 1.3 * noseTimeS(DI);
  return 1 - smoothstep(0.9 * crit, 1.6 * crit, coolingTimeS(tMm, hKW));
};

// ---------------------------------------------------------------------------
// Grain growth
// ---------------------------------------------------------------------------
/**
 * Equilibrium austenite grain size at T (µm). Each steel has a grain-coarsening
 * temperature Tc (just above its proper austenitising temperature, where pinning
 * carbides start dissolving); grain explodes above it. Calibrated on KSN's Caldie
 * data: 11 µm at the right temperature, 16 µm at +30 °C, 45 µm at +55 °C.
 */
export function grainTargetUm(T: number, coarsenC: number): number {
  return Math.min(300, Math.max(4, 9 * Math.exp((T - coarsenC) / 35)));
}
/** Grow grain toward target over `seconds` (never shrinks — only recrystallisation refines). */
export function growGrain(d: number, T: number, seconds: number, coarsenC: number): number {
  const target = grainTargetUm(T, coarsenC);
  if (target <= d) return d;
  return d + (target - d) * (1 - Math.exp(-seconds / 240));
}

export const grainToughnessFactor = (d: number) =>
  interp([[3, 1.2], [5, 1.15], [8, 1.07], [11, 1.0], [16, 0.84], [25, 0.55], [45, 0.24], [100, 0.1], [300, 0.05]], d);

// ---------------------------------------------------------------------------
// Tempering (Hollomon–Jaffe with secondary hardening)
// ---------------------------------------------------------------------------
export function hollomonJaffe(tempC: number, totalHours: number) {
  return toK(tempC) * (20 + Math.log10(Math.max(totalHours, 0.05)));
}
/** Hardness loss of martensite for a temper parameter P (calibrated on 52100 + MagnaCut). */
export function temperLoss(P: number): number {
  return Math.max(0, 0.0016 * (P - 7500)) + 1.2e-7 * Math.max(0, P - 10000) ** 2;
}
/** Secondary hardening from Mo/W/V/Cr in solution, peaking near 530 °C. */
export function secondaryHardening(sol: Composition, tempC: number): number {
  const A = 5 * g(sol, "Mo") + 2.5 * g(sol, "W") + 8 * g(sol, "V") + 1.0 * Math.max(0, g(sol, "Cr") - 3) + 0.4 * g(sol, "Co");
  return Math.min(A, 22) * gauss(tempC, 530, 45);
}
/** Temperature at which retained austenite transforms during tempering. */
export const raTransformC = (sol: Composition) =>
  Math.min(520, 205 + 25 * (g(sol, "Cr") + g(sol, "Mo") + 2 * g(sol, "V") + g(sol, "W")));

/** Tempered-martensite-embrittlement severity 0..1 (band ~230–370 °C, shifted up by Si). */
export const tmeSeverity = (tempC: number, sol: Composition) => gauss(tempC, 300 + 40 * Math.min(g(sol, "Si"), 2), 40);

// ---------------------------------------------------------------------------
// Toughness (KSN subsize unnotched Charpy, ft-lb)
// ---------------------------------------------------------------------------
export function baseToughnessFtLb(hrc: number, carbideVol: number, pm: boolean): number {
  const k = pm ? 0.1 : 0.13;
  return 40 * Math.exp(-0.15 * (hrc - 60)) * Math.exp(-k * carbideVol);
}
/** Carbide volume that hurts toughness: fine cementite counts ~30%. */
export function crackingCarbideVol(k: { M3C: number; total: number }) {
  return k.total - 0.7 * k.M3C;
}
/** Fracture toughness MPa·√m from Charpy-style toughness (game fit, U). */
export const kIcFromFtLb = (t: number) => 5.5 * Math.pow(Math.max(t, 0.05), 0.6);

// ---------------------------------------------------------------------------
// Corrosion
// ---------------------------------------------------------------------------
/** Pitting resistance equivalent number from what's dissolved in the matrix. */
export const pren = (sol: Composition) => g(sol, "Cr") + 2 * g(sol, "Mo") + 10 * g(sol, "N");
/** 0 (rusts overnight) .. 10 (essentially rust-proof). */
export function corrosionScore(sol: Composition, austenitic = false, nonFerrous = false): number {
  if (nonFerrous) return 9.5;
  const p = pren(sol);
  const s = clamp((p - 9.5) / 0.6, 0, 10); // fit to KSN corrosion ratings (D2 ~1, AEB-L ~5, LC200N 10)
  return austenitic ? Math.max(s, 9) : s;
}

// ---------------------------------------------------------------------------
// Edge retention (KSN regression, C)
// ---------------------------------------------------------------------------
export function catraTcc(hrc: number, edgeAngleInclusive: number, k: Carbides): number {
  const tcc =
    -157 + 15.8 * hrc - 17.8 * edgeAngleInclusive +
    11.2 * k.CrC + 26.2 * k.MC + 9.5 * k.M6C + 20.9 * k.MN + 19.4 * k.CrN + 5 * k.M3C;
  return Math.max(5, tcc);
}

/** Carbon diffusion coefficient in austenite, m²/s (D0 2.3e-5, Q 148 kJ/mol). */
export const carbonDiffusivity = (T: number) => 2.3e-5 * Math.exp(-148000 / (8.314 * toK(T)));
