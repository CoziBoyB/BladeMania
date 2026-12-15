// How two materials behave when joined in a billet. Works for ANY pair: it reasons
// from base metal, melting points, oxide chemistry and known intermetallic systems,
// so player-invented alloys get sensible behaviour automatically.
//
// Cited rules (docs/RESEARCH.md §2): carbon equalises between steel layers in
// seconds; nickel/manganese drive etch contrast; Ti + Fe forms brittle FeTi/Fe2Ti;
// Cu melts at 1083 °C (below steel's weld heat) and runs into grain boundaries;
// stainless (Cr oxide) can't be fluxed — needs a sealed can/inert gas; Cu–Ag
// eutectic at 779 °C caps silver mokume; Cu/Cu bonds at 825–920 °C.

import { burnC, cte, forgingWindow, isMetal, solidusC, type Material } from "./materials.js";
import { clamp, smoothstep } from "./util.js";

export type JoinMethod = "forge-weld" | "diffusion-bond" | "impossible";
export type Atmosphere = "open" | "flux" | "canister" | "inert";

export interface JoinAnalysis {
  method: JoinMethod;
  /** Best bonding temperature window (°C). min > max ⇒ no workable window. */
  window: { min: number; max: number };
  /** Needs oxygen excluded (stainless, titanium) — flux alone won't do. */
  needsInert: boolean;
  /** Brittle intermetallic forms at the interface. 0 none .. 1 severe. */
  intermetallic: number;
  /** One side melts / liquid-metal-embrittles the other at weld heat. */
  liquidPhaseC: number | null;
  /** Thermal-expansion mismatch (1e-6/K) → quench & cooling stress. */
  cteMismatch: number;
  warnings: string[];
}

const hasCr = (m: Material) => (m.comp.Cr ?? 0) >= 10.5;
const has = (m: Material, el: keyof Material["comp"], min: number) => (m.comp[el] ?? 0) >= min;

export function analyzeJoin(a: Material, b: Material): JoinAnalysis {
  const warnings: string[] = [];
  const res: JoinAnalysis = {
    method: "forge-weld", window: { min: 0, max: 0 }, needsInert: false, intermetallic: 0,
    liquidPhaseC: null, cteMismatch: Math.abs(cte(a) - cte(b)), warnings,
  };
  if (!isMetal(a) || !isMetal(b)) {
    res.method = "impossible";
    res.window = { min: 1, max: 0 };
    warnings.push(`${!isMetal(a) ? a.name : b.name} is not a metal — it cannot bond in a billet and will crack or melt out.`);
    return res;
  }
  const ferrousA = a.base === "Fe", ferrousB = b.base === "Fe";
  const lowMelt = Math.min(solidusC(a), solidusC(b));

  if (ferrousA && ferrousB) {
    // Steel to steel: weld just below the lower burn point, needs plasticity (≥ ~1150 °C).
    const max = Math.min(burnC(a), burnC(b)) - 15;
    const min = Math.max(1120, max - 140);
    res.window = { min, max };
    if (hasCr(a) || hasCr(b)) {
      res.needsInert = true;
      warnings.push("Chromium oxide won't flux away — weld stainless in a sealed canister or inert gas.");
    }
  } else if (ferrousA !== ferrousB) {
    const other = ferrousA ? b : a;
    const steel = ferrousA ? a : b;
    switch (other.base) {
      case "Ni":
        res.window = { min: 1150, max: Math.min(burnC(steel), solidusC(other) - 60) - 15 };
        break;
      case "Ti":
        res.intermetallic = 0.95;
        res.needsInert = true;
        res.window = { min: 850, max: 1000 };
        warnings.push("Titanium + iron forms brittle FeTi/Fe₂Ti at the interface — the bond will be glass-weak.");
        break;
      case "Cu": case "Ag": case "Au":
        res.liquidPhaseC = solidusC(other);
        res.window = { min: Math.round(0.6 * solidusC(other)), max: Math.round(solidusC(other) - 80) };
        warnings.push(`${other.name} melts at ${Math.round(solidusC(other))} °C, below steel's welding heat: at weld heat it runs into the steel's grain boundaries (liquid-metal embrittlement). Below it, the bond is weak.`);
        break;
      case "Co":
        res.window = { min: 1150, max: Math.min(burnC(steel), solidusC(other) - 40) };
        res.intermetallic = 0.3;
        warnings.push("Cobalt alloys are cast, not forged — expect cracking under the hammer.");
        break;
    }
  } else {
    // Non-ferrous to non-ferrous: solid-state diffusion bond at ~0.8–0.9 of the lower melting point.
    res.method = "diffusion-bond";
    let max = lowMelt - 60;
    let min = Math.round(0.72 * (lowMelt + 273) - 273);
    const cuAg = (has(a, "Cu", 5) && has(b, "Ag", 5)) || (has(b, "Cu", 5) && has(a, "Ag", 5));
    if (cuAg) {
      max = Math.min(max, 779 - 25);
      res.liquidPhaseC = 779;
      warnings.push("Copper + silver melt together at 779 °C (eutectic) — stay well under it.");
    }
    if ((a.base === "Ti") !== (b.base === "Ti")) {
      res.intermetallic = Math.max(res.intermetallic, 0.8);
      warnings.push("Titanium forms brittle intermetallics with copper/nickel/silver.");
    }
    if (a.base === "Ti" || b.base === "Ti") {
      res.needsInert = true;
      if (a.base === "Ti" && b.base === "Ti") {
        min = 850; max = 1000; // Timascus/Mokuti diffusion bonding
      }
    }
    if (min > max) min = max - 40;
    res.window = { min, max };
  }
  const fa = forgingWindow(a), fb = forgingWindow(b);
  if (!fa.forgeable) warnings.push(`${a.name} can't really be forged.`);
  if (b !== a && !fb.forgeable) warnings.push(`${b.name} can't really be forged.`);
  if (res.cteMismatch > 4) warnings.push(`Big expansion mismatch (${res.cteMismatch.toFixed(1)}×10⁻⁶/K) — layers fight each other when cooling.`);
  if (res.window.min >= res.window.max) res.method = "impossible";
  return res;
}

export interface BondInput {
  tempC: number;
  /** Seconds held at heat (soak + hammering). */
  seconds: number;
  /** 0 light hammer .. 1 hydraulic press. */
  pressure: number;
  /** Surface prep 0 (mill scale, oil) .. 1 (fresh-ground, degreased). */
  cleanliness: number;
  atmosphere: Atmosphere;
  /** 0..1 smith skill; reduces scatter. */
  skill: number;
}

export interface BondResult {
  /** 0 no bond .. 1 perfect metallurgical bond. */
  quality: number;
  /** Fraction of interface left with trapped scale/flux (inclusions). */
  inclusionFrac: number;
  /** Interface melted / burned. */
  overheated: boolean;
  liquidAttack: boolean;
}

/** Deterministic bond quality model; caller adds randomness. */
export function bondQuality(j: JoinAnalysis, p: BondInput, noise = 0): BondResult {
  if (j.method === "impossible" && j.window.min >= j.window.max && j.intermetallic === 0 && j.liquidPhaseC === null) {
    return { quality: 0, inclusionFrac: 1, overheated: p.tempC > j.window.max, liquidAttack: false };
  }
  const { min, max } = j.window;
  // Temperature: ramps in from min-80 to min, flat to max, collapses beyond.
  const tFactor = smoothstep(min - 90, min, p.tempC) * (1 - smoothstep(max, max + 60, p.tempC));
  const time = smoothstep(0, j.method === "diffusion-bond" ? 2400 : 25, p.seconds);
  const press = 0.7 + 0.3 * p.pressure;
  let atm: number;
  switch (p.atmosphere) {
    case "open": atm = j.needsInert ? 0.12 : 0.45; break;
    case "flux": atm = j.needsInert ? 0.3 : 0.95; break;
    case "canister": atm = 1.0; break;
    case "inert": atm = 1.0; break;
  }
  const clean = 0.55 + 0.45 * p.cleanliness;
  let q = tFactor * time * press * atm * clean;
  q *= 1 - 0.85 * j.intermetallic;
  const liquidAttack = j.liquidPhaseC !== null && p.tempC >= j.liquidPhaseC;
  if (liquidAttack) q *= 0.15;
  q = clamp(q + noise * (1 - 0.7 * p.skill));
  const inclusionFrac = clamp((1 - atm) * 0.6 + (1 - p.cleanliness) * 0.4) * (1 - 0.5 * p.pressure);
  return { quality: q, inclusionFrac, overheated: p.tempC > max + 20, liquidAttack };
}
