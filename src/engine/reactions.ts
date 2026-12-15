// Material reactions for "any combination":
//   • smelt()        — melt ANY charge of materials in a crucible into a new alloy.
//                      Composition mixes by mass; elements burn off by their oxygen
//                      affinity (Ellingham order), zinc boils, graphite/charcoal carburise,
//                      slag that fails to float out stays in the ingot as a HIDDEN flaw.
//   • analyzeCombo() — what happens when any stack of materials is welded together:
//                      every interface's joining physics, the shared weld window, etch
//                      contrast, carbon migration, expansion-mismatch stress.
//   • predictCombo() — bench appraisal of a textbook blade from that stack.
//
// Design rules kept: every behaviour is a rule about ELEMENTS, base metals, melting
// points and expansion — never a table keyed on material pairs. Nothing here reveals
// a hidden defect: the smelt log lists actions only, and the ingot's trapped slag is
// carried on the material (castSlag) and planted as an unrevealed defect by createBillet.
// Numbers: Ellingham ranking and Zn boiling point (907 °C) C; Fe–C saturation
// Csat ≈ 1.3 + 0.00257·T U; rate constants and slag retention G (docs/PHYSICS.md §4).

import { analyzeJoin, type JoinAnalysis, type JoinMethod } from "./joining.js";
import {
  cte, customAlloy, density, getMaterial, ironBalance, isMetal, solidusC, youngsGPa,
  type Base, type Composition, type Element, type Material,
} from "./materials.js";
import { etchTone } from "./patterns.js";
import { appraise, recommendHeatTreat, type Appraisal } from "./properties.js";
import {
  austenitize, createBillet, finalGrind, forgeToShape, forgeWeld, normalize, prepBillet, quench, restack, roughGrind,
  sharpen, temper, cryo, applyFinish, type Construction, type Blade,
} from "./forge.js";
import { clamp, Rng, smoothstep } from "./util.js";

// ---------------------------------------------------------------------------
// Crucible smelting
// ---------------------------------------------------------------------------
export type CrucibleKind = "clay" | "graphite";
export type MeltCover = "open" | "glass-flux" | "argon" | "vacuum";
export type Deoxidizer = "none" | "silicon" | "aluminium";

export interface ChargeItem { materialId: string; kg: number }
export interface SmeltParams {
  tempC: number;
  minutes: number;
  crucible: CrucibleKind;
  cover: MeltCover;
  /** Charcoal added to the charge (kg) — the wootz route. */
  charcoalKg?: number;
  deoxidizer?: Deoxidizer;
  name?: string;
  seed?: number | string;
  /** 0..1 smith skill: steadier temperature, better skimming. */
  skill?: number;
}

export interface SmeltResult {
  /** The new alloy (registered, usable everywhere), or null if nothing melted. */
  material: Material | null;
  /** Spark-test assay of the ingot (wt%). */
  assay: Composition;
  chargeComp: Composition;
  yieldKg: number;
  /** Slag skimmed off the top (kg) — what the smith can see. */
  skimmedKg: number;
  solidusC: number;
  liquidusC: number;
  state: "solid" | "mushy" | "liquid";
  /** wt% points lost (−) or gained (+) per element vs the charge. */
  shifts: Partial<Record<Element, number>>;
  /** Actions only — never outcomes. */
  log: string[];
}

/** Oxygen affinity (per hour at 1550 °C, open air). Ellingham order: Al > Ti > Zr > Si > V > Mn > Cr > C > Fe. */
const AFFINITY: Partial<Record<Element, number>> = {
  Al: 3.2, Ti: 2.6, Zr: 2.6, Si: 1.3, V: 0.95, Mn: 0.9, Nb: 0.5, Cr: 0.42, C: 0.6, P: 0.25, W: 0.06, Mo: 0.12, Fe: 0.025, Sn: 0.2,
};
/** Vapour loss (per hour at its reference T). Zn boils at 907 °C; Mn, Cu, Ag are volatile under vacuum. */
const VOLATILE: Partial<Record<Element, { refC: number; rate: number; vacuumOnly: boolean }>> = {
  Zn: { refC: 907, rate: 4.5, vacuumOnly: false },
  Mn: { refC: 1500, rate: 0.6, vacuumOnly: true },
  Cu: { refC: 1500, rate: 0.12, vacuumOnly: true },
  Ag: { refC: 1400, rate: 0.25, vacuumOnly: true },
  Sn: { refC: 1500, rate: 0.15, vacuumOnly: true },
};
const COVER_O2: Record<MeltCover, number> = { open: 1, "glass-flux": 0.32, argon: 0.06, vacuum: 0.015 };
const METAL_BASES: Base[] = ["Fe", "Ni", "Ti", "Cu", "Ag", "Au", "Co"];

/** Every element including the balance of the base metal, in wt%. */
export function fullComposition(m: Material): Record<string, number> {
  const c: Record<string, number> = { ...(m.comp as Record<string, number>) };
  if (m.base === "Fe") { c.Fe = ironBalance(m.comp); return c; }
  if (METAL_BASES.includes(m.base) && c[m.base] === undefined) {
    let s = 0;
    for (const [k, v] of Object.entries(c)) if (k !== m.base) s += v;
    c[m.base] = Math.max(0, 100 - s);
  }
  return c;
}

function chemLabel(comp: Record<string, number>, base: string) {
  const parts = Object.entries(comp)
    .filter(([k, v]) => k !== base && k !== "O" && v >= (k === "C" ? 0.05 : 0.4))
    .sort((a, b) => (b[0] === "C" ? 99 : b[1]) - (a[0] === "C" ? 99 : a[1]))
    .slice(0, 3)
    .map(([k, v]) => `${v >= 10 ? Math.round(v) : v.toFixed(v < 1 ? 2 : 1)}${k}`);
  return `${base}-${parts.join("-") || "pure"}`;
}

const hexToRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c: number[]) => "#" + c.map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, "0")).join("");

let smeltCounter = 0;

export function smelt(charge: ChargeItem[], p: SmeltParams): SmeltResult {
  const r = new Rng(p.seed ?? `smelt-${charge.map((c) => c.materialId + c.kg).join()}-${p.tempC}-${p.minutes}`);
  const skill = clamp(p.skill ?? 0.6);
  const log: string[] = [];
  const items = charge.filter((c) => c.kg > 0).map((c) => ({ m: getMaterial(c.materialId), kg: c.kg }));
  const metals = items.filter((i) => isMetal(i.m));
  const nonMetals = items.filter((i) => !isMetal(i.m));
  log.push(`Charged a ${p.crucible} crucible with ${items.map((i) => `${i.kg.toFixed(2)} kg ${i.m.name}`).join(", ")}${p.charcoalKg ? ` and ${p.charcoalKg.toFixed(2)} kg charcoal` : ""}.`);

  // ---- mass balance of the metallic charge (kg per element) -------------------
  const kg: Record<string, number> = {};
  let metalKg = 0;
  for (const it of metals) {
    for (const [el, pct] of Object.entries(fullComposition(it.m))) kg[el] = (kg[el] ?? 0) + (it.kg * pct) / 100;
    metalKg += it.kg;
  }
  const empty: SmeltResult = { material: null, assay: {}, chargeComp: {}, yieldKg: 0, skimmedKg: 0, solidusC: 0, liquidusC: 0, state: "solid", shifts: {}, log };
  if (metalKg <= 0) {
    log.push(`Held it at ${Math.round(p.tempC)} °C for ${Math.round(p.minutes)} min.`);
    return empty;
  }
  const pct = (k: Record<string, number>) => {
    const tot = Object.values(k).reduce((a, x) => a + Math.max(0, x), 0) || 1;
    const out: Record<string, number> = {};
    for (const [e, v] of Object.entries(k)) if (v > 1e-6) out[e] = (100 * v) / tot;
    return out;
  };
  const chargePct = pct(kg);
  const baseOf = (c: Record<string, number>): Base => {
    let best: Base = "Fe", bv = -1;
    for (const b of METAL_BASES) if ((c[b] ?? 0) > bv) { bv = c[b] ?? 0; best = b; }
    return best;
  };
  const base = baseOf(chargePct);

  // ---- melting range -------------------------------------------------------
  const probeComp = { ...chargePct } as Composition;
  let sol: number, liq: number;
  if (base === "Fe") {
    delete probeComp.Fe;
    sol = solidusC({ id: "_probe", name: "", family: "low-alloy", base: "Fe", comp: probeComp, color: "#000" });
    liq = sol + 45 + 30 * Math.min(chargePct.C ?? 0, 2);
  } else {
    let wm = 0, w = 0, mx = 0;
    for (const it of metals) { const s = solidusC(it.m); wm += s * it.kg; w += it.kg; if (it.kg / metalKg > 0.05) mx = Math.max(mx, s); }
    sol = (wm / w) * 0.97;
    liq = wm / w + 0.25 * (mx - wm / w);
  }
  const T = p.tempC + r.normal(0, 25 * (1 - skill));
  log.push(`Fired to ${Math.round(p.tempC)} °C under ${p.cover === "open" ? "open air" : p.cover === "glass-flux" ? "a glass-flux cover" : p.cover}, held ${Math.round(p.minutes)} min${p.deoxidizer && p.deoxidizer !== "none" ? `, deoxidised with ${p.deoxidizer}` : ""}.`);
  if (T < sol) {
    return { ...empty, chargeComp: chargePct as Composition, solidusC: sol, liquidusC: liq, state: "solid" };
  }
  const liquidFrac = clamp((T - sol) / Math.max(1, liq - sol));
  const state: SmeltResult["state"] = liquidFrac >= 1 ? "liquid" : "mushy";
  const hours = p.minutes / 60;

  // ---- carburising: graphite crucible / charcoal (Fe, Ni, Co dissolve carbon) ---------
  const carbonSoluble = base === "Fe" || base === "Ni" || base === "Co";
  if (carbonSoluble) {
    const csat = base === "Fe" ? 1.3 + 0.00257 * T : 2.0;
    const cNow = () => (100 * (kg.C ?? 0)) / Object.values(kg).reduce((a, x) => a + x, 0);
    if (p.charcoalKg && p.charcoalKg > 0) {
      const dissolve = p.charcoalKg * 0.65 * (1 - Math.exp(-p.minutes / 15)) * liquidFrac;
      const room = Math.max(0, ((csat - cNow()) / 100) * metalKg);
      kg.C = (kg.C ?? 0) + Math.min(dissolve, room);
    }
    if (p.crucible === "graphite") {
      const room = Math.max(0, ((csat - cNow()) / 100) * metalKg);
      kg.C = (kg.C ?? 0) + room * (1 - Math.exp(-p.minutes / 90)) * liquidFrac * 0.5;
    }
  }

  // ---- oxidation (selective, by affinity) -------------------------------------------
  let A = COVER_O2[p.cover];
  if (nonMetals.some((i) => i.m.base === "glass" && solidusC(i.m) < T)) A = Math.min(A, COVER_O2["glass-flux"]); // molten glass in the charge floats and covers the melt
  const deox = p.deoxidizer ?? "none";
  if (deox === "silicon") { A *= 0.55; kg.Si = (kg.Si ?? 0) + 0.0035 * metalKg; }
  if (deox === "aluminium") { A *= 0.35; kg.Al = (kg.Al ?? 0) + 0.0006 * metalKg; }
  const tF = Math.exp((T - 1550) / 220);
  let oxideKg = 0;
  for (const [el, k] of Object.entries(AFFINITY) as [Element, number][]) {
    if (!kg[el]) continue;
    // Carbon boils as CO only where oxygen gets in; it protects the rest while it's there.
    const loss = kg[el] * (1 - Math.exp(-k * A * tF * hours));
    kg[el] -= loss;
    oxideKg += el === "C" ? 0 : loss * 1.45; // oxide mass > metal mass
  }
  for (const [el, v] of Object.entries(VOLATILE) as [Element, NonNullable<(typeof VOLATILE)[Element]>][]) {
    if (!kg[el]) continue;
    if (v.vacuumOnly && p.cover !== "vacuum") continue;
    const f = 1 - Math.exp(-v.rate * hours * Math.exp((T - v.refC) / 120) * (p.cover === "argon" ? 0.5 : 1));
    kg[el] -= kg[el] * clamp(f);
  }
  // Clay crucibles erode when pushed hot, shedding silicate grit into the melt.
  const erosion = p.crucible === "clay" ? smoothstep(1600, 1750, T) * hours * 0.01 * metalKg : 0;
  // Ceramics never dissolve; they're carried along as lumps. Glass melts and floats off.
  const lumps = nonMetals.filter((i) => !(i.m.base === "glass" && solidusC(i.m) < T)).reduce((a, i) => a + i.kg, 0);
  const glass = nonMetals.reduce((a, i) => a + i.kg, 0) - lumps;

  // ---- what floats out vs what stays (hidden) -------------------------------------------
  const settle = Math.exp(-p.minutes / (18 + 10 * skill));
  const retainedOx = oxideKg * (0.06 + 0.5 * settle) * (p.cover === "glass-flux" ? 0.55 : 1) + erosion * 0.6;
  const yieldKg = Object.values(kg).reduce((a, x) => a + Math.max(0, x), 0);
  let castSlag = (retainedOx / yieldKg) * 60 + (lumps / (yieldKg + lumps)) * 4 + (1 - liquidFrac) * 0.35;
  castSlag = clamp(castSlag + r.normal(0, 0.03 * (1 - skill)));
  const skimmedKg = Math.max(0, oxideKg - retainedOx) + glass + erosion * 0.4;
  log.push(`Skimmed ${skimmedKg.toFixed(2)} kg of slag and poured the ingot.`);

  // ---- the new alloy ---------------------------------------------------------------
  const finalPct = pct(kg);
  const newBase = baseOf(finalPct);
  const comp: Composition = {};
  for (const [e, v] of Object.entries(finalPct)) {
    if (newBase === "Fe" && e === "Fe") continue;
    if (v >= 0.003) comp[e as Element] = Math.round(v * 1000) / 1000;
  }
  const shifts: Partial<Record<Element, number>> = {};
  for (const e of new Set([...Object.keys(chargePct), ...Object.keys(finalPct)])) {
    const d = (finalPct[e] ?? 0) - (chargePct[e] ?? 0);
    if (Math.abs(d) >= 0.01 && e !== newBase) shifts[e as Element] = Math.round(d * 100) / 100;
  }
  // Colour: mass-weighted mix of what went in.
  let rgb = [0, 0, 0];
  for (const it of metals) { const c = hexToRgb(it.m.color); rgb = rgb.map((x, i) => x + (c[i] * it.kg) / metalKg); }
  const label = chemLabel(finalPct, newBase);
  const id = `smelt-${(++smeltCounter).toString(36)}-${Math.floor(r.next() * 1e6).toString(36)}`;
  const extra: Partial<Material> = {
    color: rgbToHex(rgb),
    grainUm: Math.round(45 + 60 * (1 - liquidFrac) + 20 * smoothstep(60, 240, p.minutes)),
    inclusions: 0.05,
    castSlag,
    notes: `Smelted at ${Math.round(p.tempC)} °C for ${Math.round(p.minutes)} min in a ${p.crucible} crucible (${p.cover}). Charge: ${items.map((i) => i.m.name).join(" + ")}.`,
    tags: ["smelted"],
  };
  if (newBase !== "Fe") {
    // Rule-of-mixtures physical constants for non-ferrous melts.
    let vol = 0, Ew = 0, cw = 0, hw = 0;
    for (const it of metals) { vol += it.kg / density(it.m); Ew += youngsGPa(it.m) * it.kg; cw += cte(it.m) * it.kg; hw += (it.m.hvFixed ?? 200) * it.kg; }
    extra.density = metalKg / vol;
    extra.meltC = Math.round(sol);
    extra.E = Ew / metalKg;
    extra.cte = cw / metalKg;
    extra.hvFixed = Math.round((hw / metalKg) * (metals.length > 1 ? 1.25 : 1)); // solid-solution strengthening
  }
  const material = customAlloy(id, p.name?.trim() || label, comp, extra);
  return { material, assay: comp, chargeComp: chargePct as Composition, yieldKg, skimmedKg, solidusC: sol, liquidusC: liq, state, shifts, log };
}

// ---------------------------------------------------------------------------
// Combo analysis — any stack of materials
// ---------------------------------------------------------------------------
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface ComboAnalysis {
  ids: string[];
  /** Order-free key for the combo book. */
  key: string;
  pairs: { a: string; b: string; join: JoinAnalysis }[];
  method: JoinMethod;
  /** Window every interface can weld in at once. */
  window: { min: number; max: number };
  needsInert: boolean;
  intermetallic: number;
  liquidPhaseC: number | null;
  /** 0..1 brightness difference between layers after an etch. */
  etchContrast: number;
  /** Carbon difference between steel layers (wt%) and where it ends up. */
  carbonSpread: number;
  equalisedC: number;
  cteSpread: number;
  /** Interface stress from expansion mismatch on cooling from weld heat (MPa). */
  thermalStressMPa: number;
  delaminationRisk: number;
  difficulty: number;
  rarity: Rarity;
  score: number;
  name: string;
  traits: string[];
}

const ADJ: Record<string, string[]> = {
  contrast: ["Moonlit", "Tiger", "Storm", "Zebra", "Ghost-lined"],
  stainless: ["Mirror", "Tide", "Rain", "Silver", "Frost"],
  carbon: ["Ember", "Coal", "Ash", "Smoke", "Iron"],
  exotic: ["Star", "Comet", "Void", "Aurora", "Nebula"],
  precious: ["Royal", "Sun", "Crown", "Gilded", "Regal"],
  danger: ["Cursed", "Fickle", "Restless", "Fractured", "Wild"],
  super: ["Diamond", "Adamant", "Titan", "Apex", "Obsidian"],
};
const NOUN: Record<string, string[]> = {
  Fe: ["Fang", "Wolf", "Talon", "River", "Ember", "Thorn", "Crest", "Viper"],
  Ni: ["Halo", "Glint", "Shine", "Moon"],
  Ti: ["Feather", "Wraith", "Wing", "Phantom"],
  Cu: ["Rose", "Flame", "Sunset", "Lotus"],
  Ag: ["Mist", "Pearl", "Swan"],
  Au: ["Sun", "Lion", "Crown"],
  Co: ["Anvil", "Bastion"],
  ceramic: ["Shard", "Bone"],
  glass: ["Night", "Shadow"],
};
function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const comboKey = (ids: string[]) => [...new Set(ids)].sort().join("+");

export function analyzeCombo(ids: string[]): ComboAnalysis {
  const uniq = [...new Set(ids)];
  const mats = uniq.map(getMaterial);
  const pairs: ComboAnalysis["pairs"] = [];
  const seen = new Set<string>();
  // Every interface in a restacked billet: each neighbour pair, and the last against the first.
  const ring = ids.length > 2 ? [...ids, ids[0]] : ids;
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i], b = ring[i + 1];
    if (a === b) continue;
    const k = [a, b].sort().join("|");
    if (seen.has(k)) continue;
    seen.add(k);
    pairs.push({ a, b, join: analyzeJoin(getMaterial(a), getMaterial(b)) });
  }
  let method: JoinMethod = pairs.length ? "forge-weld" : "forge-weld";
  let wMin = -Infinity, wMax = Infinity, inert = false, inter = 0;
  let liquid: number | null = null;
  for (const { join } of pairs) {
    if (join.method === "impossible") method = "impossible";
    else if (join.method === "diffusion-bond" && method !== "impossible") method = "diffusion-bond";
    wMin = Math.max(wMin, join.window.min);
    wMax = Math.min(wMax, join.window.max);
    inert ||= join.needsInert;
    inter = Math.max(inter, join.intermetallic);
    if (join.liquidPhaseC !== null) liquid = Math.min(liquid ?? Infinity, join.liquidPhaseC);
  }
  if (!pairs.length) { wMin = 0; wMax = 0; }
  if (pairs.length && wMin >= wMax && method !== "impossible") method = "impossible";
  // Etch contrast: brightness spread after ferric chloride.
  const tones = mats.map((m) => (m.base === "Fe" ? etchTone(m) : m.base === "Ni" ? 1 : m.base === "Cu" || m.base === "Au" ? 0.55 : 0.75));
  const etchContrast = tones.length > 1 ? Math.max(...tones) - Math.min(...tones) : 0;
  const steels = mats.filter((m) => m.base === "Fe");
  const cs = steels.map((m) => m.comp.C ?? 0);
  const carbonSpread = cs.length > 1 ? Math.max(...cs) - Math.min(...cs) : 0;
  const equalisedC = cs.length ? cs.reduce((a, x) => a + x, 0) / cs.length : 0;
  const ctes = mats.map(cte);
  const cteSpread = Math.max(...ctes) - Math.min(...ctes);
  const Eavg = mats.reduce((a, m) => a + youngsGPa(m), 0) / mats.length;
  const dT = Math.max(200, (Number.isFinite(wMax) && wMax > 0 ? wMax : 900) - 25);
  const thermalStressMPa = (Eavg * 1000 * cteSpread * 1e-6 * dT) / (1 - 0.3) / 2;
  const weakYield = Math.min(...mats.map((m) => (m.base === "Fe" && !m.hvFixed ? 380 : (m.hvFixed ?? 150) * 2.4)));
  const delaminationRisk = smoothstep(0.35, 1.3, thermalStressMPa / weakYield);

  const traits: string[] = [];
  if (etchContrast > 0.3) traits.push("High-contrast etch");
  if (steels.length && steels.every((m) => (m.comp.Cr ?? 0) >= 10.5)) traits.push("Fully stainless");
  if (carbonSpread > 0.5) {
    const hi = steels.reduce((a, m) => ((m.comp.C ?? 0) > (a.comp.C ?? 0) ? m : a)), lo = steels.reduce((a, m) => ((m.comp.C ?? 0) < (a.comp.C ?? 0) ? m : a));
    traits.push(`Carbon migrates ${hi.name} → ${lo.name}`);
  }
  if (inert) traits.push("Needs a sealed can");
  if (inter > 0.5) traits.push("Brittle intermetallic interface");
  if (liquid !== null) traits.push(`Liquid phase at ${Math.round(liquid)} °C`);
  if (delaminationRisk > 0.4) traits.push("Layers fight on cooling");
  if (mats.some((m) => m.pm)) traits.push("Powder-metal super steel");
  if (mats.some((m) => m.family === "meteorite")) traits.push("Meteoric iron");
  if (mats.some((m) => m.tags?.includes("smelted"))) traits.push("Home-smelted alloy");
  if (method === "impossible") traits.push("Will not bond");

  const window = { min: Number.isFinite(wMin) ? Math.round(wMin) : 0, max: Number.isFinite(wMax) ? Math.round(wMax) : 0 };
  const windowWidth = window.max - window.min;
  const difficulty = clamp(
    (method === "impossible" ? 0.6 : method === "diffusion-bond" ? 0.3 : 0.1) + (inert ? 0.15 : 0) + 0.5 * inter + (liquid !== null ? 0.2 : 0) +
    0.3 * delaminationRisk + (windowWidth < 60 ? 0.15 : 0) + 0.04 * uniq.length,
  );
  const families = new Set(mats.map((m) => m.family)).size;
  const bases = new Set(mats.map((m) => m.base)).size;
  const exotic = mats.filter((m) => ["meteorite", "titanium", "precious", "cobalt-alloy", "ceramic", "glass", "crucible"].includes(m.family) || m.tags?.includes("smelted")).length;
  const score = Math.round(10 * uniq.length + 12 * families + 18 * (bases - 1) + 20 * exotic + 40 * etchContrast + 25 * difficulty + 8 * mats.filter((m) => m.pm).length);
  const rarity: Rarity = score >= 150 ? "legendary" : score >= 110 ? "epic" : score >= 75 ? "rare" : score >= 50 ? "uncommon" : "common";

  const key = comboKey(ids);
  const h = hashStr(key);
  const mood = method === "impossible" || inter > 0.5 || delaminationRisk > 0.5 ? "danger"
    : mats.some((m) => m.base === "Au" || m.base === "Ag") ? "precious"
    : exotic ? "exotic"
    : etchContrast > 0.3 ? "contrast"
    : mats.some((m) => m.pm) ? "super"
    : steels.length && steels.every((m) => (m.comp.Cr ?? 0) >= 10.5) ? "stainless" : "carbon";
  const domBase = mats.reduce((a, m) => (m.base !== "Fe" && a === "Fe" ? m.base : a), "Fe" as Base);
  const adj = ADJ[mood][h % ADJ[mood].length];
  const noun = NOUN[domBase][(h >>> 8) % NOUN[domBase].length];
  return {
    ids, key, pairs, method, window, needsInert: inert, intermetallic: inter, liquidPhaseC: liquid,
    etchContrast, carbonSpread, equalisedC, cteSpread, thermalStressMPa, delaminationRisk, difficulty, rarity, score,
    name: `${adj} ${noun}`, traits,
  };
}

/** How many distinct material sets exist with up to `maxLayers` different materials. */
export function comboSpace(nMaterials: number, maxLayers = 4) {
  let sets = 0, c = 1;
  for (let k = 1; k <= maxLayers; k++) { c = (c * (nMaterials - k + 1)) / k; if (k >= 2) sets += c; }
  return Math.round(sets);
}

/** Forge a textbook blade from a stack with ideal choices, for the bench estimate. */
export function textbookBlade(ids: string[], construction: Construction, bladeTypeId: string, core?: string[]): Blade {
  const combo = analyzeCombo(core?.length ? [...ids, ...core] : ids);
  let b = createBillet({
    construction, body: ids.map((materialId) => ({ materialId, weight: 1 })), core: core?.map((materialId) => ({ materialId, weight: 1 })),
    bladeTypeId, seed: `textbook:${combo.key}`, skill: 1,
  });
  b = prepBillet(b, { cleanliness: 1, atmosphere: combo.needsInert ? "canister" : "flux" });
  const multi = construction !== "mono" && construction !== "wootz";
  if (multi && combo.window.max > combo.window.min) {
    const tw = combo.window.max - 15;
    b = forgeWeld(b, { tempC: tw, seconds: combo.method === "diffusion-bond" ? 2400 : 40, pressure: 1 });
    if (construction === "pattern-welded") b = restack(b, { pieces: 4, times: 3, tempC: tw - 10, seconds: 30, pressure: 1 });
  }
  const edge = (construction === "san-mai" || construction === "warikomi") && core?.length ? core : ids;
  const steel = edge.map(getMaterial).find((m) => m.base === "Fe" && !m.hvFixed) ?? getMaterial(edge[0]);
  const rec = recommendHeatTreat(steel.id);
  b = forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1080, finishTempC: 860, heats: 5 });
  b = normalize(b, { tempC: rec.normalizeC || 870, cycles: 1, refineCycles: 2 });
  b = roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  if (rec.austenitizeC) {
    b = austenitize(b, { tempC: rec.austenitizeC, soakS: rec.soakMin * 60, atmosphere: "foil" });
    b = quench(b, { medium: rec.quench, agitation: 0.5, straightEntry: 1 });
    if (rec.cryo) b = cryo(b, { tempC: -78, delayHours: 0 });
    b = temper(b, { tempC: rec.temperC, hours: 2, cycles: rec.temperCycles });
  }
  b = finalGrind(b, { behindEdgeMm: 0.35, edgeAngle: 32, coolant: "wet", aggression: 0.3 });
  b = applyFinish(b, { etchant: "ferric-chloride", etchDepth: 0.7 });
  b = sharpen(b, { grit: 3000, strop: true, consistency: 0.9 });
  return b;
}

/** Bench estimate for a combo: textbook process, blind to anything that could go wrong. */
export function predictCombo(ids: string[], construction: Construction = "pattern-welded", bladeTypeId = "chefs", core?: string[]): Appraisal {
  return appraise(textbookBlade(ids, construction, bladeTypeId, core));
}
