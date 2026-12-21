// The forging process. Each step takes the player's choices, updates the
// blade's physical state and may plant HIDDEN defects. Nothing here tells the
// player a defect exists — the log only says what was done. Defects surface
// only at the Test Grounds (testgrounds.ts).

import { analyzeJoin, bondQuality, type Atmosphere } from "./joining.js";
import {
  burnC, cte, density, forgingWindow, getMaterial, isAustenitic, isMetal, type Composition, type Material,
} from "./materials.js";
import {
  carbonDiffusivity, criticalTemps, growGrain, msTemp, solutionState,
} from "./metallurgy.js";
import { coarseningC } from "./coarsening.js";
import { PATTERNS, type Finish, type PatternKind, type PatternParams } from "./patterns.js";
import { getBladeType, type Grind } from "./blades.js";
import { clamp, Rng, sigmoid, smoothstep } from "./util.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type Construction = "mono" | "pattern-welded" | "san-mai" | "warikomi" | "canister" | "mokume" | "wootz";
export type SectionRole = "body" | "core";

export interface StackItem { materialId: string; weight: number }
export interface Section { role: SectionRole; items: StackItem[]; layers: number }

export type DefectKind =
  | "incomplete-weld" | "inclusions" | "cold-shut" | "forging-crack" | "burnt" | "coarse-grain"
  | "decarb" | "quench-crack" | "warp" | "soft-spot" | "incomplete-hardening" | "not-hardened"
  | "untempered" | "under-tempered" | "over-tempered" | "temper-embrittlement" | "retained-austenite"
  | "grinding-burn" | "stress-riser" | "intermetallic" | "liquid-metal-embrittlement" | "twist-tear"
  | "cladding-at-edge" | "residual-stress" | "non-bonding-material" | "pattern-lost" | "over-austenitized";

export type Location = "edge" | "spine" | "body" | "tang" | "ricasso" | "core";

export interface Defect {
  id: string;
  kind: DefectKind;
  stage: string;
  /** 0..1 */
  severity: number;
  location: Location;
  /** Position along the blade 0 (tang) .. 1 (tip). */
  posU: number;
  /** Physical flaw size for fracture mechanics (mm), 0 if not a crack-like flaw. */
  flawMm: number;
  revealed: boolean;
  /** Text shown only once revealed at the Test Grounds. */
  description: string;
}

export interface Phase {
  key: string;
  section: SectionRole;
  materialId: string;
  /** Mass fraction within its section. */
  frac: number;
  grainUm: number;
}

export type Structure = "annealed" | "forged" | "normalized" | "austenitized" | "hardened" | "tempered";

export type QuenchMedium =
  | "water" | "brine" | "fast-oil" | "medium-oil" | "slow-oil" | "canola" | "hot-oil" | "salt" | "plate" | "air" | "forced-air";

/** h = effective heat-transfer coefficient (kW/m²K) through the pearlite nose. */
export const QUENCH_MEDIA: Record<QuenchMedium, { name: string; h: number; vapor: number; crack: number }> = {
  water: { name: "Water", h: 20, vapor: 0.5, crack: 1.0 },
  brine: { name: "Brine", h: 35, vapor: 0.2, crack: 1.15 },
  "fast-oil": { name: "Fast oil (Parks 50)", h: 6, vapor: 0.05, crack: 0.55 },
  "medium-oil": { name: "Medium oil (Parks AAA)", h: 4.5, vapor: 0.05, crack: 0.42 },
  "slow-oil": { name: "Slow oil (Quenchall)", h: 3, vapor: 0.04, crack: 0.33 },
  canola: { name: "Canola oil", h: 2.2, vapor: 0.08, crack: 0.3 },
  "hot-oil": { name: "Hot oil (150 °C)", h: 2.5, vapor: 0.02, crack: 0.25 },
  salt: { name: "Molten salt (marquench)", h: 3.5, vapor: 0, crack: 0.15 },
  plate: { name: "Aluminium plates", h: 0.6, vapor: 0, crack: 0.12 },
  "forced-air": { name: "Forced air", h: 0.18, vapor: 0, crack: 0.07 },
  air: { name: "Still air", h: 0.07, vapor: 0, crack: 0.05 },
};

export interface HeatTreatRecord {
  austenitizeC: number | null;
  soakS: number;
  clay: boolean;
  quench: QuenchMedium | null;
  quenchedToC: number;
  interrupted: boolean;
  cryoC: number | null;
  cryoEfficiency: number;
  tempers: { tempC: number; hours: number }[];
  /** Highest temperature the edge saw after hardening (grinding burns). */
  edgeExcursionC: number;
  /** Effective heat-transfer coefficient h (kW/m²K) and section thicknesses at the quench. */
  H: number;
  edgeAtQuenchMm: number;
  spineAtQuenchMm: number;
}

export interface Blade {
  id: string;
  name: string;
  seed: number;
  rngState: number;
  skill: number;
  construction: Construction;
  sections: Section[];
  phases: Phase[];
  pattern: PatternParams;
  bladeTypeId: string | null;
  geometry: {
    lengthMm: number; widthMm: number; spineMm: number;
    behindEdgeMm: number; edgeAngle: number; grind: Grind; plungeRadiusMm: number;
    singleBevel: boolean;
    /** 0 = matched bevels, 1 = badly lopsided (set by rough grinding; visible). */
    bevelSkew?: number;
  };
  /** Mean / worst bond quality across all weld interfaces (1 if mono). */
  bond: { mean: number; worst: number; inclusionFrac: number; welded: boolean };
  prep: { cleanliness: number; atmosphere: Atmosphere };
  /** 0..1 how far carbon has equalised between steel layers. */
  carbonHomog: number;
  /** Total time at forging heat, seconds. */
  heatSeconds: number;
  surfaceDecarbMm: number;
  residualStress: number;
  structure: Structure;
  ht: HeatTreatRecord;
  warpMm: number;
  wootzCycles: number;
  finish: Finish;
  apexUm: number;
  sharpenedGrit: number;
  defects: Defect[];
  /** Player-visible log: actions only, never outcomes. */
  log: string[];
  completed: Set<string>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
let defectCounter = 0;
function rngOf(b: Blade) {
  const r = new Rng(1);
  r.state = b.rngState;
  return r;
}
function saveRng(b: Blade, r: Rng) {
  b.rngState = r.state;
}
function addDefect(b: Blade, r: Rng, d: Omit<Defect, "id" | "revealed" | "posU"> & { posU?: number }) {
  // Merge with an existing defect of the same kind & location: keep the worse one.
  const existing = b.defects.find((x) => x.kind === d.kind && x.location === d.location);
  if (existing) {
    existing.severity = Math.max(existing.severity, d.severity);
    existing.flawMm = Math.max(existing.flawMm, d.flawMm);
    return existing;
  }
  const def: Defect = { ...d, posU: d.posU ?? r.range(0.1, 0.9), id: `d${++defectCounter}`, revealed: false };
  b.defects.push(def);
  return def;
}
const removeDefects = (b: Blade, kinds: DefectKind[]) => {
  b.defects = b.defects.filter((d) => !kinds.includes(d.kind));
};
const clone = (b: Blade): Blade => {
  const c: Blade = JSON.parse(JSON.stringify({ ...b, completed: [...b.completed] }));
  c.completed = new Set(b.completed);
  return c;
};

/** Mass-weighted composition of a section, with carbon partly equalised across steel layers. */
export function phaseComposition(b: Blade, p: Phase): Composition {
  const m = getMaterial(p.materialId);
  if (m.base !== "Fe") return m.comp;
  // Carbon equalises across ALL steel in the billet (core & cladding too — that's carbon migration).
  const steelPhases = b.phases.filter((x) => getMaterial(x.materialId).base === "Fe");
  const totalW = steelPhases.reduce((s, x) => s + x.frac * sectionShare(b, x.section), 0) || 1;
  // Fine pattern-welded layers equalise fully; thick san-mai only migrates near the interface.
  const meanC = steelPhases.reduce((s, x) => s + (getMaterial(x.materialId).comp.C ?? 0) * x.frac * sectionShare(b, x.section), 0) / totalW;
  const sameSectionPhases = steelPhases.filter((x) => x.section === p.section);
  const secW = sameSectionPhases.reduce((s, x) => s + x.frac, 0) || 1;
  const secC = sameSectionPhases.reduce((s, x) => s + (getMaterial(x.materialId).comp.C ?? 0) * x.frac, 0) / secW;
  const h = b.carbonHomog;
  const crossSection = b.construction === "san-mai" || b.construction === "warikomi" ? 0.12 * h : h;
  const withinC = (m.comp.C ?? 0) + (secC - (m.comp.C ?? 0)) * h;
  const C = withinC + (meanC - withinC) * crossSection;
  // Surface decarb pulls average carbon down a little in very thin blades (handled at the edge separately).
  return { ...m.comp, C: Math.max(0.005, C) };
}

function sectionShare(b: Blade, role: SectionRole) {
  if (b.sections.length === 1) return 1;
  // Core ≈ 35% of thickness for san-mai/warikomi.
  return role === "core" ? 0.35 : 0.65;
}

/** The section whose steel forms the cutting edge. */
export const edgeSection = (b: Blade): SectionRole =>
  b.construction === "san-mai" || b.construction === "warikomi" ? "core" : "body";

function primaryMaterials(b: Blade): Material[] {
  return [...new Set(b.phases.map((p) => p.materialId))].map(getMaterial);
}

/** Minimum and maximum safe forging temperature across all materials in the billet. */
export function billetForgingWindow(b: Blade) {
  let min = 0, max = 9999;
  for (const m of primaryMaterials(b)) {
    const w = forgingWindow(m);
    if (!w.forgeable && isMetal(m)) continue;
    if (Number.isNaN(w.min)) continue;
    min = Math.max(min, w.min);
    max = Math.min(max, w.max);
  }
  return { min, max };
}

/** One heat in the forge: grain growth, decarb, burning, forging too cold. */
function applyHeat(b: Blade, r: Rng, stage: string, tempC: number, seconds: number, hammer: number) {
  b.heatSeconds += seconds;
  // Carbon equalisation: tau = h²/(π² D) for current layer thickness.
  const layerMm = Math.max(0.0005, b.geometry.spineMm / Math.max(1, totalLayers(b)) * 6);
  const D = carbonDiffusivity(tempC); // m²/s
  const tau = (layerMm / 1000) ** 2 / (Math.PI ** 2 * D);
  b.carbonHomog = 1 - (1 - b.carbonHomog) * Math.exp(-seconds / Math.max(tau, 1e-3));
  // Decarb grows as √(D t) in an oxidising fire, slowed by flux/scale.
  const atmo = b.prep.atmosphere === "canister" || b.prep.atmosphere === "inert" ? 0.1 : b.prep.atmosphere === "flux" ? 0.6 : 1;
  b.surfaceDecarbMm = Math.sqrt(b.surfaceDecarbMm ** 2 + 0.4 * D * 1e6 * seconds * atmo);
  // Grain growth per phase (pinned by carbides).
  for (const p of b.phases) {
    const m = getMaterial(p.materialId);
    if (m.base !== "Fe") continue;
    p.grainUm = growGrain(p.grainUm, tempC, seconds, coarseningC(m.id));
  }
  // Burning: grain-boundary melting/oxidation above the burn point. Irreversible.
  for (const m of primaryMaterials(b)) {
    if (!isMetal(m)) continue;
    const burn = m.base === "Fe" ? burnC(m) : Infinity; // non-ferrous: melting handled below
    if (tempC > burn) {
      const sev = clamp((tempC - burn) / 60 + 0.25);
      addDefect(b, r, {
        kind: "burnt", stage, severity: sev, location: "body", flawMm: 0.5 + 2 * sev,
        description: `Burnt steel: ${m.name} went past ~${Math.round(burn)} °C and its grain boundaries oxidised. Normalising cannot fix this.`,
      });
    }
    if (m.base !== "Fe" && tempC > (m.meltC ?? 9999)) {
      addDefect(b, r, {
        kind: "liquid-metal-embrittlement", stage, severity: 1, location: "body", flawMm: 4,
        description: `${m.name} melted (≥${m.meltC} °C) and ran into the steel's grain boundaries.`,
      });
    }
  }
  // Hammering below the forging window opens surface cracks.
  const w = billetForgingWindow(b);
  if (hammer > 0 && tempC < w.min) {
    const p = clamp(((w.min - tempC) / 120) * hammer * (1.2 - b.skill));
    if (r.chance(p)) {
      addDefect(b, r, {
        kind: "forging-crack", stage, severity: clamp(p + 0.2), location: r.pick(["edge", "spine", "body"] as Location[]),
        flawMm: 0.4 + 2.5 * p,
        description: `Forging crack: hammered at ${Math.round(tempC)} °C, below the ~${Math.round(w.min)} °C the steel needs.`,
      });
    }
  }
  if (b.structure === "hardened" || b.structure === "tempered" || b.structure === "austenitized") {
    if (tempC > 700) {
      // Re-forging after heat treatment wipes it out.
      b.ht = freshHT();
      b.structure = "forged";
    }
  } else {
    b.structure = "forged";
  }
  b.residualStress = clamp(b.residualStress + 0.08 * hammer);
}

export const totalLayers = (b: Blade) => b.sections.reduce((s, x) => s + x.layers, 0);

function freshHT(): HeatTreatRecord {
  return { austenitizeC: null, soakS: 0, clay: false, quench: null, quenchedToC: 25, interrupted: false, cryoC: null, cryoEfficiency: 0, tempers: [], edgeExcursionC: 0, H: 0, edgeAtQuenchMm: 0, spineAtQuenchMm: 0 };
}

// ---------------------------------------------------------------------------
// Step 1: design the billet
// ---------------------------------------------------------------------------
export interface BilletSpec {
  name?: string;
  construction: Construction;
  /** Layer recipe for the body (or cladding for san-mai/warikomi). */
  body: StackItem[];
  /** Hard core for san-mai/warikomi. */
  core?: StackItem[];
  bladeTypeId?: string;
  seed?: number | string;
  /** 0..1 smith skill (idle-game upgrades raise this). */
  skill?: number;
}

export function createBillet(spec: BilletSpec): Blade {
  const r = new Rng(spec.seed ?? Date.now());
  const bt = spec.bladeTypeId ? getBladeType(spec.bladeTypeId) : null;
  const sections: Section[] = [];
  const norm = (items: StackItem[]) => {
    const s = items.reduce((a, x) => a + x.weight, 0) || 1;
    return items.map((x) => ({ materialId: x.materialId, weight: x.weight / s }));
  };
  const body = norm(spec.body);
  sections.push({ role: "body", items: body, layers: spec.construction === "mono" || spec.construction === "wootz" ? 1 : body.length });
  if ((spec.construction === "san-mai" || spec.construction === "warikomi") && spec.core?.length) {
    const core = norm(spec.core);
    sections.push({ role: "core", items: core, layers: core.length });
  }
  const phases: Phase[] = [];
  for (const s of sections) {
    // merge duplicates by material
    const acc = new Map<string, number>();
    for (const it of s.items) {
      const m = getMaterial(it.materialId);
      acc.set(it.materialId, (acc.get(it.materialId) ?? 0) + it.weight * density(m));
    }
    const tot = [...acc.values()].reduce((a, x) => a + x, 0) || 1;
    for (const [id, w] of acc) phases.push({ key: `${s.role}:${id}`, section: s.role, materialId: id, frac: w / tot, grainUm: getMaterial(id).grainUm ?? 10 });
  }
  const pattern: PatternParams = {
    kind: spec.construction === "mono" ? "mono" : spec.construction === "mokume" ? "mokume" : spec.construction === "wootz" ? "wootz" : spec.construction === "canister" ? "canister" : "random",
    seed: r.next() * 100,
  };
  const multiMaterial = phases.length > 1 || sections.length > 1;
  const b: Blade = {
    id: `blade_${Math.floor(r.next() * 1e9).toString(36)}`,
    name: spec.name ?? "Unnamed blade",
    seed: typeof spec.seed === "number" ? spec.seed : 0,
    rngState: r.state,
    skill: clamp(spec.skill ?? 0.5),
    construction: spec.construction,
    sections, phases, pattern,
    bladeTypeId: bt?.id ?? null,
    geometry: {
      lengthMm: bt?.lengthMm ?? 200, widthMm: bt?.widthMm ?? 35, spineMm: (bt?.spineMm ?? 4) * 1.6 + 1,
      behindEdgeMm: 3, edgeAngle: bt?.edgeAngle ?? 40, grind: bt?.grind ?? "flat", plungeRadiusMm: 3,
      singleBevel: bt?.singleBevel ?? false,
    },
    bond: { mean: multiMaterial ? 0 : 1, worst: multiMaterial ? 0 : 1, inclusionFrac: 0, welded: !multiMaterial },
    prep: { cleanliness: 0.5, atmosphere: "open" },
    carbonHomog: 0, heatSeconds: 0, surfaceDecarbMm: 0, residualStress: 0.1,
    structure: "annealed", ht: freshHT(), warpMm: 0, wootzCycles: 0,
    finish: { etchant: "none", etchDepth: 0 }, apexUm: 8, sharpenedGrit: 0,
    defects: [], log: [], completed: new Set(),
  };
  // Materials that can't be in a billet at all.
  for (const p of phases) {
    const m = getMaterial(p.materialId);
    if (!isMetal(m) && multiMaterial) {
      addDefect(b, r, {
        kind: "non-bonding-material", stage: "billet", severity: 1, location: "body", flawMm: 5,
        description: `${m.name} isn't a metal: it never bonded to the rest of the billet and left a void.`,
      });
    }
  }
  // Home-smelted ingots carry whatever slag never floated out (hidden until a test exposes it).
  for (const p of phases) {
    const m = getMaterial(p.materialId);
    const slag = (m.castSlag ?? 0) * Math.sqrt(p.frac);
    if (slag > 0.12) {
      addDefect(b, r, {
        kind: "inclusions", stage: "smelt", severity: clamp(slag), location: "body", flawMm: 0.2 + 1.5 * slag,
        description: `Dirty ingot: oxide slag from smelting ${m.name} never floated out of the melt and is strung through the steel.`,
      });
    }
  }
  b.log.push(`Designed a ${spec.construction} billet: ${phases.map((p) => `${getMaterial(p.materialId).name} ${(p.frac * 100).toFixed(0)}%`).join(", ")}${bt ? ` for a ${bt.name}` : ""}.`);
  b.completed.add("billet");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 2: prep (clean surfaces, choose flux / can)
// ---------------------------------------------------------------------------
export function prepBillet(b0: Blade, p: { cleanliness: number; atmosphere: Atmosphere }): Blade {
  const b = clone(b0);
  b.prep = { cleanliness: clamp(p.cleanliness), atmosphere: p.atmosphere };
  b.log.push(`Prepped surfaces (${Math.round(p.cleanliness * 100)}% clean), ${p.atmosphere === "flux" ? "borax flux" : p.atmosphere === "canister" ? "sealed canister" : p.atmosphere === "inert" ? "inert gas" : "no flux"}.`);
  b.completed.add("prep");
  return b;
}

// ---------------------------------------------------------------------------
// Step 3: forge weld (set the weld). Can be repeated after each restack.
// ---------------------------------------------------------------------------
export interface WeldParams { tempC: number; seconds: number; pressure: number }

function interfacesOf(b: Blade): [Material, Material, number][] {
  const out: [Material, Material, number][] = [];
  for (const s of b.sections) {
    const ids = s.items.map((i) => i.materialId);
    if (ids.length < 2 && b.sections.length === 1) continue;
    for (let i = 0; i < ids.length; i++) {
      const a = getMaterial(ids[i]), c = getMaterial(ids[(i + 1) % ids.length]);
      if (ids.length === 2 && i === 1) break;
      out.push([a, c, 1]);
    }
  }
  if (b.sections.length > 1) {
    const core = b.sections.find((s) => s.role === "core")!;
    const body = b.sections.find((s) => s.role === "body")!;
    out.push([getMaterial(core.items[0].materialId), getMaterial(body.items[body.items.length - 1].materialId), 2]);
  }
  return out;
}

export function forgeWeld(b0: Blade, p: WeldParams): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  const ifaces = interfacesOf(b);
  let worst = 1, sum = 0, n = 0, incl = 0;
  for (const [a, c] of ifaces) {
    const j = analyzeJoin(a, c);
    const q = bondQuality(j, { tempC: p.tempC, seconds: p.seconds, pressure: p.pressure, cleanliness: b.prep.cleanliness, atmosphere: b.prep.atmosphere, skill: b.skill }, r.normal(0, 0.08));
    // Repeated welding heats can only improve an existing bond.
    const prev = b.bond.welded ? b.bond.mean : 0;
    const quality = Math.max(q.quality, prev * 0.98);
    worst = Math.min(worst, quality);
    sum += quality; n++;
    incl = Math.max(incl, q.inclusionFrac);
    if (j.intermetallic > 0.5) {
      addDefect(b, r, {
        kind: "intermetallic", stage: "forge-weld", severity: j.intermetallic, location: "body", flawMm: 3,
        description: `${a.name} and ${c.name} formed brittle intermetallic compounds at their interface.`,
      });
    }
    if (q.liquidAttack) {
      addDefect(b, r, {
        kind: "liquid-metal-embrittlement", stage: "forge-weld", severity: 1, location: "body", flawMm: 4,
        description: `${a.base === "Fe" ? c.name : a.name} went liquid at welding heat and attacked the steel's grain boundaries.`,
      });
    }
  }
  b.bond = { mean: n ? sum / n : 1, worst: n ? worst : 1, inclusionFrac: incl, welded: true };
  applyHeat(b, r, "forge-weld", p.tempC, p.seconds, p.pressure);
  b.log.push(`Forge-welded at ${Math.round(p.tempC)} °C for ${Math.round(p.seconds)} s (${p.pressure > 0.7 ? "press" : p.pressure > 0.4 ? "heavy hammer" : "light hammer"}).`);
  b.completed.add("forge-weld");
  syncWeldDefects(b, r);
  saveRng(b, r);
  return b;
}

function syncWeldDefects(b: Blade, r: Rng) {
  // Only weld inclusions are re-assessed; slag from a smelted ingot stays.
  b.defects = b.defects.filter((d) => !(d.kind === "incomplete-weld" || (d.kind === "inclusions" && d.stage !== "smelt")));
  if (b.phases.length < 2 && b.sections.length < 2) return;
  if (b.bond.worst < 0.75) {
    const sev = clamp((0.75 - b.bond.worst) / 0.6);
    addDefect(b, r, {
      kind: "incomplete-weld", stage: "forge-weld", severity: sev, location: r.pick(["edge", "body", "spine"] as Location[]),
      flawMm: 1 + 12 * sev,
      description: `Incomplete forge weld: some layers never fused (bond ~${Math.round(b.bond.worst * 100)}%). Delaminates under impact and rusts from inside.`,
    });
  }
  if (b.bond.inclusionFrac > 0.25) {
    addDefect(b, r, {
      kind: "inclusions", stage: "forge-weld", severity: clamp(b.bond.inclusionFrac), location: "body", flawMm: 0.2 + b.bond.inclusionFrac,
      description: "Scale and flux trapped in the welds as slag inclusions — black lines in the etch and crack starters.",
    });
  }
}

// ---------------------------------------------------------------------------
// Step 4: draw out, cut and restack (or fold)
// ---------------------------------------------------------------------------
/** One hand-made fold from the touch forge: how square it landed and how hot it was welded. */
export interface FoldAction { alignment: number; tempC: number; cutOffset?: number }
export interface RestackParams { pieces: number; tempC: number; seconds: number; pressure: number; times?: number; folds?: FoldAction[] }

export function restack(b0: Blade, p: RestackParams): Blade {
  let b = clone(b0);
  const folds = p.folds?.filter((f) => Number.isFinite(f.alignment) && Number.isFinite(f.tempC));
  const times = folds?.length ? folds.length : Math.max(1, Math.round(p.times ?? 1));
  const pieces = folds?.length ? 2 : Math.max(2, Math.round(p.pieces));
  for (let i = 0; i < times; i++) {
    const f = folds?.[i];
    for (const s of b.sections) if (s.role === "body" || b.construction === "pattern-welded") s.layers *= pieces;
    const r = rngOf(b);
    // Folding over badly traps scale → cold shut. A crooked fold leaves a scaled lip at the edges of the bar.
    const misalign = f ? clamp(1 - f.alignment) : 0;
    const p0 = 0.08 * (1 - b.skill) * (b.prep.atmosphere === "open" ? 2 : 1) * (1.3 - b.prep.cleanliness) + 0.55 * misalign ** 1.5 * (1.1 - b.skill);
    if (r.chance(clamp(p0))) {
      addDefect(b, r, {
        kind: "cold-shut", stage: "restack", severity: clamp(r.range(0.3, 0.8) + 0.3 * misalign), location: misalign > 0.3 ? "edge" : r.pick(["edge", "body"] as Location[]), flawMm: r.range(1, 4) + 3 * misalign,
        description: misalign > 0.25
          ? `Cold shut: fold ${i + 1} landed ${Math.round(misalign * 100)}% off square and the overhanging lip lapped over scale — a hidden seam.`
          : "Cold shut: a fold lapped over scale and never welded — a hidden seam.",
      });
    }
    if (f) b.pattern = { ...b.pattern, drift: clamp((b.pattern.drift ?? 0) + 0.45 * misalign + 0.25 * clamp(Math.abs(f.cutOffset ?? 0) * 2)) };
    saveRng(b, r);
    b = forgeWeld(b, { tempC: f ? f.tempC : p.tempC, seconds: p.seconds, pressure: p.pressure });
    b.log.pop();
  }
  b.log.push(folds?.length
    ? `Folded the billet by hand ${times} time${times > 1 ? "s" : ""} → ${totalLayers(b)} layers.`
    : `Cut and restacked ×${p.pieces}${times > 1 ? `, ${times} times` : ""} → ${totalLayers(b)} layers.`);
  b.completed.add("restack");
  return b;
}

// ---------------------------------------------------------------------------
// Step 5: pattern manipulation (twist, ladder, raindrop…)
// ---------------------------------------------------------------------------
export function manipulatePattern(b0: Blade, p: { kind: PatternKind; tempC: number; frequency?: number; amplitude?: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  b.pattern = { ...b.pattern, kind: p.kind, frequency: p.frequency ?? 6, amplitude: p.amplitude ?? 0.6 };
  const twisty = p.kind === "twist" || p.kind === "turkish" || p.kind === "chevron";
  applyHeat(b, r, "pattern", p.tempC, twisty ? 90 : 45, twisty ? 0.6 : 0.5);
  const w = billetForgingWindow(b);
  if (twisty) {
    // Twisting below near-welding heat, or with weak welds, tears the bar.
    const cold = clamp((w.max - 60 - p.tempC) / 200);
    const pTear = clamp(cold * 0.8 + (1 - b.bond.worst) * 0.9) * (1.1 - b.skill);
    if (r.chance(pTear)) {
      addDefect(b, r, {
        kind: "twist-tear", stage: "pattern", severity: clamp(pTear + 0.2), location: "body", flawMm: 1 + 4 * pTear,
        description: `Twist tear: the bar was twisted at ${Math.round(p.tempC)} °C and the layers sheared apart inside.`,
      });
    }
  }
  const layers = totalLayers(b);
  if (layers < PATTERNS[p.kind].minLayers) b.log.push(`(Only ${layers} layers — the ${PATTERNS[p.kind].name} pattern will look sparse.)`);
  b.log.push(`Worked a ${PATTERNS[p.kind].name} pattern at ${Math.round(p.tempC)} °C.`);
  b.completed.add("pattern");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 5b: wootz cycling (crucible steel only)
// ---------------------------------------------------------------------------
export function wootzCycle(b0: Blade, p: { tempC: number; cycles: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  const m = getMaterial(b.phases[0].materialId);
  const acm = criticalTemps(m.comp).acm;
  for (let i = 0; i < p.cycles; i++) {
    applyHeat(b, r, "wootz", p.tempC, 60, 0.4);
    if (p.tempC > acm + 10) {
      b.wootzCycles = 0;
      addDefect(b, r, { kind: "pattern-lost", stage: "wootz", severity: 0.6, location: "body", flawMm: 0, description: `Wootz banding dissolved: cycled at ${Math.round(p.tempC)} °C, above Acm (~${Math.round(acm)} °C).` });
    } else if (p.tempC > acm - 120) b.wootzCycles++;
  }
  b.log.push(`Cycled the wootz ${p.cycles}× at ${Math.round(p.tempC)} °C.`);
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 6: forge to shape
// ---------------------------------------------------------------------------
export interface ShapeParams {
  bladeTypeId?: string;
  lengthMm?: number; widthMm?: number; spineMm?: number;
  /** Edge thickness left by forging the bevels (mm). Too thin decarbs/overheats. */
  forgedEdgeMm: number;
  tempC: number;
  /** Optional: the coldest strike temperature of each heat, as actually hammered (touch forge). Overrides tempC/finishTempC/heats. */
  heatLog?: (number | { peakC: number; strikeC: number })[];
  /** Final heats are cooler — lower finishing temp refines grain. */
  finishTempC: number;
  heats: number;
}

export function forgeToShape(b0: Blade, p: ShapeParams): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  const bt = p.bladeTypeId ? getBladeType(p.bladeTypeId) : b.bladeTypeId ? getBladeType(b.bladeTypeId) : null;
  if (bt) {
    b.bladeTypeId = bt.id;
    b.geometry = { ...b.geometry, lengthMm: bt.lengthMm, widthMm: bt.widthMm, spineMm: bt.spineMm + 1.0, edgeAngle: bt.edgeAngle, grind: bt.grind, singleBevel: !!bt.singleBevel };
  }
  if (p.lengthMm) b.geometry.lengthMm = p.lengthMm;
  if (p.widthMm) b.geometry.widthMm = p.widthMm;
  if (p.spineMm) b.geometry.spineMm = p.spineMm;
  b.geometry.behindEdgeMm = Math.max(0.2, p.forgedEdgeMm);
  // A heat from the touch forge: soak at its peak (grain growth, burning), then hammer down to the coldest strike.
  const log = p.heatLog
    ?.map((x) => (typeof x === "number" ? { peakC: x, strikeC: x } : x))
    .filter((x) => Number.isFinite(x.peakC) && Number.isFinite(x.strikeC));
  if (log && log.length) {
    const strikes = log.map((x) => x.strikeC);
    p = { ...p, heats: log.length, tempC: strikes.slice(0, -1).reduce((a, x) => a + x, 0) / Math.max(1, strikes.length - 1) || strikes[0], finishTempC: strikes[strikes.length - 1] };
  }
  const heats = Math.max(1, Math.round(p.heats));
  for (let i = 0; i < heats; i++) {
    if (log && log.length) {
      const h = log[i];
      if (h.peakC > h.strikeC + 5) applyHeat(b, r, "shaping", h.peakC, 15, 0);
      applyHeat(b, r, "shaping", h.strikeC, h.peakC > h.strikeC + 5 ? 25 : 40, 0.6);
    } else applyHeat(b, r, "shaping", i === heats - 1 ? p.finishTempC : p.tempC, 40, 0.6);
  }
  // Grain after forging is set by the last (finishing) heat: deformation recrystallises it.
  for (const ph of b.phases) {
    const m = getMaterial(ph.materialId);
    if (m.base !== "Fe") continue;
    const ss = solutionState(phaseComposition(b, ph), p.finishTempC, m.pm);
    const pin = ss.carbides.MC + ss.carbides.MN + 0.3 * (ss.carbides.CrC + ss.carbides.M6C);
    ph.grainUm = Math.max(4, Math.min(ph.grainUm, 6 * Math.exp((p.finishTempC - 800) / 190) / (1 + 0.3 * pin)));
  }
  // Thin forged edges burn & decarb through.
  if (p.forgedEdgeMm < 1.0 && p.tempC > 1000) {
    b.surfaceDecarbMm += (1.0 - p.forgedEdgeMm) * 0.25;
  }
  // Clad steel squeezed through to the edge in san-mai if forged off-centre.
  if (b.construction === "san-mai" || b.construction === "warikomi") {
    const pOff = 0.25 * (1 - b.skill) + (p.forgedEdgeMm < 0.8 ? 0.2 : 0);
    if (r.chance(pOff)) {
      addDefect(b, r, {
        kind: "cladding-at-edge", stage: "shaping", severity: r.range(0.3, 0.9), location: "edge", flawMm: 0, posU: r.range(0.3, 0.95),
        description: "The core drifted off-centre: soft cladding steel reaches the edge along part of the blade.",
      });
    }
  }
  b.log.push(`Forged a ${bt?.name ?? "custom blade"} over ${heats} heats at ${Math.round(p.tempC)} °C, finishing at ${Math.round(p.finishTempC)} °C; edge left ${p.forgedEdgeMm.toFixed(1)} mm.`);
  b.completed.add("shape");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 7: normalise & grain-refine cycles; anneal
// ---------------------------------------------------------------------------
export function normalize(b0: Blade, p: { tempC: number; cycles: number; refineCycles?: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  for (let i = 0; i < p.cycles; i++) {
    applyHeat(b, r, "normalize", p.tempC, 600, 0);
    // Air-cooling from above the upper critical recrystallises the grain.
    for (const ph of b.phases) {
      const m = getMaterial(ph.materialId);
      if (m.base !== "Fe" || isAustenitic(m.comp)) continue;
      const ss = solutionState(phaseComposition(b, ph), p.tempC, m.pm);
      const ct = criticalTemps(ss.sol);
      if (p.tempC > ct.ac3 - 10) {
        const pin = ss.carbides.MC + ss.carbides.MN + 0.3 * (ss.carbides.CrC + ss.carbides.M6C);
        ph.grainUm = Math.max(4, Math.min(ph.grainUm, 7 * Math.exp((p.tempC - 800) / 165) / (1 + 0.35 * pin)));
      }
    }
  }
  // Sub-critical-ish grain-refining cycles (e.g. 870 → 845 → 815 °C).
  for (const ph of b.phases) {
    const m = getMaterial(ph.materialId);
    if (m.base !== "Fe" || isAustenitic(m.comp)) continue;
    for (let i = 0; i < (p.refineCycles ?? 0); i++) ph.grainUm = Math.max(m.pm ? 3 : 4, ph.grainUm * 0.75);
  }
  b.residualStress = clamp(b.residualStress * 0.3);
  b.structure = "normalized";
  b.log.push(`Normalised ${p.cycles}× at ${Math.round(p.tempC)} °C${p.refineCycles ? ` + ${p.refineCycles} grain-refining cycles` : ""}.`);
  b.completed.add("normalize");
  saveRng(b, r);
  return b;
}

export function anneal(b0: Blade, p: { tempC: number }): Blade {
  const b = clone(b0);
  b.structure = "annealed";
  b.residualStress = clamp(b.residualStress * 0.2);
  b.log.push(`Annealed at ${Math.round(p.tempC)} °C and slow-cooled.`);
  b.completed.add("anneal");
  return b;
}

// ---------------------------------------------------------------------------
// Step 8: rough grind (pre heat treat)
// ---------------------------------------------------------------------------
export function roughGrind(b0: Blade, p: { removalMm: number; behindEdgeMm: number; symmetry: number; plungeRadiusMm: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  b.surfaceDecarbMm = Math.max(0, b.surfaceDecarbMm - p.removalMm);
  b.geometry.spineMm = Math.max(1, b.geometry.spineMm - p.removalMm * 2);
  b.geometry.behindEdgeMm = Math.max(0.15, p.behindEdgeMm);
  b.geometry.plungeRadiusMm = p.plungeRadiusMm;
  // Asymmetric bevels → warp later in the quench (stored as residual asymmetry).
  b.residualStress = clamp(b.residualStress + (1 - p.symmetry) * 0.4);
  b.geometry.bevelSkew = clamp(1 - p.symmetry);
  // Surface flaws shallower than the grind are removed.
  b.defects = b.defects.filter((d) => !(d.kind === "forging-crack" && d.flawMm < p.removalMm));
  if (p.plungeRadiusMm < 1) {
    addDefect(b, r, {
      kind: "stress-riser", stage: "rough-grind", severity: clamp(1 - p.plungeRadiusMm), location: "ricasso", posU: 0.02, flawMm: 0.3 + (1 - p.plungeRadiusMm),
      description: `Sharp plunge line (radius ${p.plungeRadiusMm.toFixed(1)} mm) — a stress riser where the blade meets the ricasso.`,
    });
  } else removeDefects(b, ["stress-riser"]);
  b.log.push(`Rough ground: removed ${p.removalMm.toFixed(1)} mm per side, ${p.behindEdgeMm.toFixed(1)} mm left at the edge, plunge radius ${p.plungeRadiusMm.toFixed(1)} mm.`);
  b.completed.add("rough-grind");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 9: harden — austenitise
// ---------------------------------------------------------------------------
export type HTAtmosphere = "open-forge" | "oven" | "foil" | "salt";

export function austenitize(b0: Blade, p: { tempC: number; soakS: number; atmosphere: HTAtmosphere; clay?: boolean }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  b.ht = { ...freshHT(), austenitizeC: p.tempC, soakS: p.soakS, clay: !!p.clay };
  const atmoDecarb = p.atmosphere === "open-forge" ? 1 : p.atmosphere === "oven" ? 0.7 : p.atmosphere === "foil" ? 0.08 : 0.03;
  const D = carbonDiffusivity(p.tempC);
  b.surfaceDecarbMm = Math.sqrt(b.surfaceDecarbMm ** 2 + 0.4 * D * 1e6 * p.soakS * atmoDecarb);
  // Uneven forge heat → soft spots (KSN: uneven heating is a major variability source).
  if (p.atmosphere === "open-forge" && r.chance(0.35 * (1.1 - b.skill))) {
    addDefect(b, r, {
      kind: "soft-spot", stage: "austenitize", severity: r.range(0.3, 0.7), location: "edge", flawMm: 0,
      description: "Uneven forge heat: part of the edge never got hot enough and stayed soft.",
    });
  }
  for (const ph of b.phases) {
    const m = getMaterial(ph.materialId);
    if (m.base !== "Fe") continue;
    ph.grainUm = growGrain(ph.grainUm, p.tempC, p.soakS, coarseningC(m.id));
  }
  b.structure = "austenitized";
  b.log.push(`Austenitised at ${Math.round(p.tempC)} °C for ${Math.round(p.soakS / 60)} min (${p.atmosphere}${p.clay ? ", clay-coated" : ""}).`);
  b.completed.add("austenitize");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 10: quench
// ---------------------------------------------------------------------------
export function quench(b0: Blade, p: { medium: QuenchMedium; agitation: number; interrupted?: boolean; straightEntry: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  const q = QUENCH_MEDIA[p.medium];
  b.log.push(`Quenched in ${q.name}${p.interrupted ? " (interrupted)" : ""}, agitation ${Math.round(p.agitation * 100)}%.`);
  b.completed.add("quench");
  if (b.structure !== "austenitized" || b.ht.austenitizeC === null) {
    // Quenching cold steel does nothing.
    saveRng(b, r);
    return b;
  }
  b.ht.quench = p.medium;
  b.ht.interrupted = !!p.interrupted;
  b.structure = "hardened";
  // Peak carbon in solution among edge phases drives cracking.
  const edgeRole = edgeSection(b);
  let cSol = 0, alloy = 0;
  for (const ph of b.phases.filter((x) => x.section === edgeRole)) {
    const m = getMaterial(ph.materialId);
    if (m.base !== "Fe") continue;
    const ss = solutionState(phaseComposition(b, ph), b.ht.austenitizeC, m.pm);
    cSol = Math.max(cSol, ss.sol.C ?? 0);
    alloy = Math.max(alloy, msTemp(ss.sol));
  }
  const H = q.h * (1 + 0.6 * p.agitation);
  b.ht.H = H;
  b.ht.edgeAtQuenchMm = b.geometry.behindEdgeMm;
  b.ht.spineAtQuenchMm = b.geometry.spineMm;
  b.ht.quenchedToC = p.medium === "salt" || p.medium === "hot-oil" ? 60 : 25;
  // --- Quench cracking ---------------------------------------------------
  const thicknessRatio = b.geometry.spineMm / Math.max(0.2, b.geometry.behindEdgeMm);
  const grain = Math.max(...b.phases.map((x) => x.grainUm));
  const cteMix = cteSpread(b);
  let S = Math.pow(q.crack * (1 + 0.3 * p.agitation), 2.4) * Math.pow(cSol / 0.75, 1.5);
  S *= 0.75 + 0.06 * Math.min(thicknessRatio, 12);
  S *= 1 + 0.8 * b.residualStress;
  S *= b.defects.some((d) => d.kind === "stress-riser") ? 1.35 : 1;
  S *= 1 + 0.4 * smoothstep(15, 60, grain);
  S *= 1 + 0.08 * cteMix;
  S *= 1 + (alloy < 150 ? 0.25 : 0);
  if (p.interrupted) S *= 0.6;
  if (b.ht.clay) S *= 1.15;
  const pCrack = sigmoid((S - 1.0) * 6) * (1.15 - 0.3 * b.skill);
  if (r.chance(pCrack)) {
    const sev = clamp(r.range(0.4, 1));
    addDefect(b, r, {
      kind: "quench-crack", stage: "quench", severity: sev, location: r.next() < 0.6 ? "edge" : "spine", flawMm: 1 + 6 * sev,
      description: `Quench crack: ${q.name} was too violent for this steel (${cSol.toFixed(2)}% C in solution). Temper scale on the crack face — it cracked in the quench.`,
    });
  }
  // --- Warp ------------------------------------------------------------------
  const lengthF = b.geometry.lengthMm / 250;
  const Hrel = H / 20;
  const warpIdx = (1 - p.straightEntry) * 1.5 + b.residualStress + 0.15 * cteMix + (p.medium === "plate" ? -0.6 : 0) + (b.ht.clay ? 0.3 : 0);
  b.warpMm = Math.max(0, (Hrel ** 0.4) * lengthF * warpIdx * r.range(0.5, 1.5) * (1.1 - b.skill));
  if (b.ht.clay) b.warpMm *= 0.5; // much of clay curvature is intended sori
  if (b.warpMm > 0.6) {
    addDefect(b, r, {
      kind: "warp", stage: "quench", severity: clamp(b.warpMm / 4), location: "body", flawMm: 0,
      description: `Warped ${b.warpMm.toFixed(1)} mm out of true in the quench.`,
    });
  }
  // --- Vapour jacket soft spots --------------------------------------------
  if (r.chance(q.vapor * (1 - p.agitation) * (1.1 - b.skill))) {
    addDefect(b, r, {
      kind: "soft-spot", stage: "quench", severity: r.range(0.4, 0.9), location: "edge", flawMm: 0,
      description: "Vapour jacket: steam insulated part of the edge in the quench and it never hardened.",
    });
  }
  b.residualStress = clamp(b.residualStress + 0.3);
  saveRng(b, r);
  return b;
}

/** Spread in thermal expansion across the billet's materials. */
export function cteSpread(b: Blade) {
  const vals = primaryMaterials(b).map(cte);
  return Math.max(...vals) - Math.min(...vals);
}

// ---------------------------------------------------------------------------
// Step 11: cryo
// ---------------------------------------------------------------------------
export function cryo(b0: Blade, p: { tempC: number; delayHours: number }): Blade {
  const b = clone(b0);
  b.ht.cryoC = p.tempC;
  // Delay and tempering-before-cryo stabilise retained austenite.
  b.ht.cryoEfficiency = Math.exp(-p.delayHours / 6) * (b.ht.tempers.length ? 0.4 : 1);
  b.log.push(`Cryo at ${Math.round(p.tempC)} °C${p.delayHours ? ` after ${p.delayHours} h` : ""}.`);
  b.completed.add("cryo");
  return b;
}

// ---------------------------------------------------------------------------
// Step 12: temper
// ---------------------------------------------------------------------------
export function temper(b0: Blade, p: { tempC: number; hours: number; cycles: number; straighten?: boolean }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  for (let i = 0; i < p.cycles; i++) b.ht.tempers.push({ tempC: p.tempC, hours: p.hours });
  if (b.structure === "hardened") b.structure = "tempered";
  b.residualStress = clamp(b.residualStress * (p.tempC > 150 ? 0.5 : 0.85));
  if (p.straighten && b.warpMm > 0) {
    // Straightening a hot, freshly tempered blade works; too-cold attempts crack it.
    if (p.tempC < 150 && r.chance(0.4)) {
      addDefect(b, r, { kind: "quench-crack", stage: "temper", severity: 0.6, location: "spine", flawMm: 3, description: "Cracked while being straightened before it was tempered enough." });
    }
    b.warpMm *= 0.3;
    if (b.warpMm < 0.6) removeDefects(b, ["warp"]);
  }
  b.log.push(`Tempered ${p.cycles}× ${p.hours} h at ${Math.round(p.tempC)} °C${p.straighten ? " (straightened between cycles)" : ""}.`);
  b.completed.add("temper");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 13: final grind
// ---------------------------------------------------------------------------
export function finalGrind(b0: Blade, p: { behindEdgeMm: number; edgeAngle: number; grind?: Grind; coolant: "none" | "dunk" | "wet"; aggression: number; removalMm?: number }): Blade {
  const b = clone(b0);
  const r = rngOf(b);
  const removal = p.removalMm ?? 0.3;
  b.surfaceDecarbMm = Math.max(0, b.surfaceDecarbMm - removal);
  b.geometry.behindEdgeMm = Math.max(0.05, p.behindEdgeMm);
  b.geometry.edgeAngle = clamp(p.edgeAngle, 8, 80);
  if (p.grind) b.geometry.grind = p.grind;
  // Grinding heat: thin edge + no coolant + aggressive belt = burnt temper.
  if (b.structure === "tempered" || b.structure === "hardened") {
    const cool = p.coolant === "wet" ? 0.15 : p.coolant === "dunk" ? 0.5 : 1;
    const peak = 120 + 650 * p.aggression * cool / Math.sqrt(Math.max(0.1, p.behindEdgeMm) / 0.3) + r.normal(0, 30);
    b.ht.edgeExcursionC = Math.max(b.ht.edgeExcursionC, peak);
    const lastTemper = Math.max(0, ...b.ht.tempers.map((t) => t.tempC));
    if (peak > lastTemper + 40 && peak > 200) {
      addDefect(b, r, {
        kind: "grinding-burn", stage: "final-grind", severity: clamp((peak - lastTemper) / 300), location: "edge", flawMm: 0,
        description: `Grinding burn: the thin edge flashed to ~${Math.round(peak)} °C on the belt, re-tempering it soft${peak > 700 ? " and re-hardening a brittle skin" : ""}.`,
      });
    }
  }
  b.log.push(`Final ground to ${p.behindEdgeMm.toFixed(2)} mm behind a ${p.edgeAngle}° edge (${p.coolant === "none" ? "dry" : p.coolant}).`);
  b.completed.add("final-grind");
  saveRng(b, r);
  return b;
}

// ---------------------------------------------------------------------------
// Step 14: finish (etch / colour)
// ---------------------------------------------------------------------------
export function applyFinish(b0: Blade, f: Finish): Blade {
  const b = clone(b0);
  b.finish = { ...f };
  const bits = [
    f.etchant !== "none" ? `${f.etchant} etch` : "",
    f.heatColorC ? `heat-coloured at ${f.heatColorC} °C` : "",
    f.anodizeV ? `anodised at ${f.anodizeV} V` : "",
    f.patina ? "patinated" : "",
    f.kurouchi ? "kurouchi finish" : "",
  ].filter(Boolean);
  b.log.push(`Finished: ${bits.join(", ") || "polished"}.`);
  b.completed.add("finish");
  // Heat colouring above the last temper softens the steel (it IS a temper).
  if (f.heatColorC && f.heatColorC > Math.max(0, ...b.ht.tempers.map((t) => t.tempC))) {
    b.ht.tempers.push({ tempC: f.heatColorC, hours: 0.1 });
  }
  return b;
}

// ---------------------------------------------------------------------------
// Step 15: sharpen
// ---------------------------------------------------------------------------
export function sharpen(b0: Blade, p: { grit: number; strop: boolean; consistency: number; edgeAngle?: number }): Blade {
  const b = clone(b0);
  if (p.edgeAngle) b.geometry.edgeAngle = p.edgeAngle;
  b.sharpenedGrit = p.grit;
  // Apex radius from abrasive grit: 400 → ~1 µm, 1000 → 0.5, 3000 → 0.3, 8000 → 0.15; strop halves the burr.
  let apex = 420 / Math.pow(p.grit, 0.93);
  if (p.strop) apex *= 0.6;
  apex *= 1 + (1 - clamp(p.consistency)) * 0.8;
  b.apexUm = apex; // carbide/hardness floor is applied in properties
  b.log.push(`Sharpened to ${p.grit} grit${p.strop ? " and stropped" : ""}.`);
  b.completed.add("sharpen");
  return b;
}

/** Canonical full process order, for UI and idle automation. */
export const PROCESS_ORDER = [
  "billet", "prep", "forge-weld", "restack", "pattern", "shape", "normalize", "anneal", "rough-grind",
  "austenitize", "quench", "cryo", "temper", "final-grind", "finish", "sharpen",
] as const;
