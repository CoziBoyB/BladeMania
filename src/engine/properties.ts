// Turns a blade's physical state into performance numbers. `computeProperties`
// is the TRUTH (includes every hidden defect) and is only used by the Test
// Grounds. `appraise` is what the smith can estimate at the bench: textbook
// numbers for the chosen steels and geometry, blind to process mistakes.

import { bendingSection, bladeVolumeMm3, getBladeType } from "./blades.js";
import {
  edgeSection, phaseComposition, QUENCH_MEDIA, type Blade, type Defect, type Phase, type QuenchMedium,
} from "./forge.js";
import { density, getMaterial, isAustenitic, youngsGPa, type Composition, type Material } from "./materials.js";
import {
  baseToughnessFtLb, crackingCarbideVol, catraTcc, corrosionScore, criticalTemps, grainToughnessFactor,
  hardenedFraction, hollomonJaffe, hrcFromHv, hvFromHrc, idealDiameterInch, kIcFromFtLb, martensiteFraction,
  martensiteHRC, msTemp, pearliteHRC, raTransformC, secondaryHardening, solutionState, temperLoss, tmeSeverity,
  utsFromHv, type Carbides,
} from "./metallurgy.js";
import { PATTERNS } from "./patterns.js";
import { clamp, Rng, smoothstep } from "./util.js";

export interface ZoneState {
  hrc: number;
  hv: number;
  martensite: number;
  retainedAustenite: number;
  hardenedFrac: number;
  carbides: Carbides;
  sol: Composition;
  untempered: boolean;
  tme: number;
  maxTemperC: number;
  toughnessFtLb: number;
}

export interface BladeProperties {
  edgeHRC: number;
  spineHRC: number;
  /** Hardness of the outermost edge skin (decarb, grinding burn). */
  edgeSkinHRC: number;
  edgeSkinDepthMm: number;
  edgeYieldMPa: number;
  spineYieldMPa: number;
  spineUtsMPa: number;
  edgeToughness: number; // ft-lb (KSN scale)
  spineToughness: number;
  edgeKIc: number; // MPa√m
  spineKIc: number;
  /** CATRA total card cut (mm) — KSN regression. */
  tccMm: number;
  carbideVol: number;
  carbideSizeUm: number;
  corrosion: number; // 0..10
  apexUm: number;
  bess: number; // grams
  massG: number;
  youngsGPa: number;
  sectionZmm3: number;
  lengthMm: number;
  edgeAngle: number;
  behindEdgeMm: number;
  warpMm: number;
  /** Crack-like flaws for fracture mechanics. */
  flaws: { defectId: string | null; sizeMm: number; location: string }[];
  /** Ductile strain the spine can take before cracking. */
  spineDuctility: number;
  edgeDuctility: number;
  structure: string;
  layers: number;
  bondQuality: number;
}

// ---------------------------------------------------------------------------
// Non-ferrous & special materials
// ---------------------------------------------------------------------------
function fixedToughness(m: Material): number {
  switch (m.base) {
    case "Ni": return 120;
    case "Cu": return m.id === "copper" ? 100 : 55;
    case "Ag": case "Au": return 80;
    case "Ti": return m.id === "ti-cp" ? 90 : 55;
    case "Co": return 8;
    case "ceramic": return 0.6;
    case "glass": return 0.04;
    default: return isAustenitic(m.comp) ? 150 : 60;
  }
}

const NO_CARBIDES: Carbides = { M3C: 0, CrC: 0, MC: 0, M6C: 0, MN: 0, CrN: 0, total: 0, sizeUm: 0.3 };

// ---------------------------------------------------------------------------
// One phase in one zone (edge or spine)
// ---------------------------------------------------------------------------
export function zoneState(b: Blade, ph: Phase, zone: "edge" | "spine"): ZoneState {
  const m = getMaterial(ph.materialId);
  const comp = phaseComposition(b, ph);
  if (m.base !== "Fe" || isAustenitic(m.comp) || m.hvFixed) {
    const hv = m.hvFixed ?? 170;
    return {
      hrc: hrcFromHv(hv), hv, martensite: 0, retainedAustenite: 0, hardenedFrac: 0, carbides: m.base === "Co" ? { ...NO_CARBIDES, CrC: 12, total: 12, sizeUm: 3 } : NO_CARBIDES,
      sol: comp, untempered: false, tme: 0, maxTemperC: 0, toughnessFtLb: fixedToughness(m),
    };
  }
  const ht = b.ht;
  const annealedSS = solutionState(comp, null, m.pm);
  if (ht.austenitizeC === null || ht.quench === null) {
    // Never hardened: annealed/normalised ferrite + carbides/pearlite.
    const base = b.structure === "normalized" || b.structure === "forged" ? pearliteHRC(comp.C ?? 0) - 6 : 12 + 8 * Math.min(comp.C ?? 0, 1);
    const hv = hvFromHrc(base) + 3 * annealedSS.carbides.total;
    return {
      hrc: hrcFromHv(hv), hv, martensite: 0, retainedAustenite: 0, hardenedFrac: 0, carbides: annealedSS.carbides, sol: comp,
      untempered: false, tme: 0, maxTemperC: 0, toughnessFtLb: 30 * Math.exp(-0.04 * annealedSS.carbides.total) * grainToughnessFactor(ph.grainUm) ** 0.5,
    };
  }
  // ---- Austenitise ----------------------------------------------------------
  const alloyed = (comp.Cr ?? 0) + (comp.Mo ?? 0) + (comp.V ?? 0) + (comp.W ?? 0) > 3;
  const Ta = ht.austenitizeC - 45 * Math.exp(-ht.soakS / (alloyed ? 600 : 120));
  const ss = solutionState(comp, Ta, m.pm);
  // Critical temperatures of the matrix (alloy locked in carbides doesn't shift them).
  const ct = criticalTemps(ss.sol);
  const fAust = (comp.C ?? 0) >= 0.77 ? smoothstep(ct.ac1, ct.ac1 + 25, Ta) : smoothstep(ct.ac1, ct.ac3, Ta);
  // ---- Quench ---------------------------------------------------------------
  const DI = idealDiameterInch(ss.sol, ph.grainUm);
  const zoneH = zone === "spine" && ht.clay ? ht.H * 0.12 : ht.H;
  const thick = zone === "edge" ? ht.edgeAtQuenchMm : ht.spineAtQuenchMm;
  const hardFrac = hardenedFraction(thick, zoneH, DI) * fAust;
  const ms = msTemp(ss.sol);
  let fm = martensiteFraction(ms, ht.quenchedToC);
  if (ht.cryoC !== null) {
    const fmCryo = martensiteFraction(ms, ht.cryoC);
    fm = fm + (fmCryo - fm) * ht.cryoEfficiency;
  }
  let ra = 1 - fm;
  // ---- Temper ---------------------------------------------------------------
  const tMax = ht.tempers.length ? Math.max(...ht.tempers.map((t) => t.tempC)) : 0;
  const hoursAtMax = ht.tempers.filter((t) => t.tempC >= tMax - 15).reduce((s, t) => s + t.hours, 0);
  let hrcM = martensiteHRC(ss.sol);
  let untempered = ht.tempers.length === 0;
  let tme = 0;
  if (!untempered) {
    const P = hollomonJaffe(tMax, hoursAtMax);
    hrcM = hrcM - temperLoss(P) + secondaryHardening(ss.sol, tMax);
    tme = tmeSeverity(tMax, ss.sol) * (alloyed ? 0.6 : 1);
    // Retained austenite transforms above its temperature; one cycle leaves fresh martensite.
    const ttr = raTransformC(ss.sol);
    const transformedPerCycle = smoothstep(ttr - 40, ttr + 40, tMax);
    const cycles = ht.tempers.filter((t) => t.tempC >= tMax - 15).length;
    const raBefore = ra;
    ra = ra * Math.pow(1 - 0.85 * transformedPerCycle, cycles);
    if (cycles === 1 && raBefore - ra > 0.08) untempered = true; // fresh martensite from RA never got tempered
  }
  const hvMart = hvFromHrc(hrcM);
  const hvPearl = hvFromHrc(pearliteHRC(ss.sol.C ?? 0));
  let hv = hardFrac * ((1 - ra) * hvMart + ra * 270) + (1 - hardFrac) * hvPearl;
  hv += 4 * ss.carbides.total;
  // ---- Toughness -------------------------------------------------------------
  const hrc = hrcFromHv(hv);
  let T = baseToughnessFtLb(hrc, crackingCarbideVol(ss.carbides), !!m.pm) * grainToughnessFactor(ph.grainUm);
  if (untempered) T *= 0.3;
  else if (tMax < 150) T *= 0.55;
  else if (tMax < 175) T *= 0.8;
  T *= 1 - 0.45 * tme;
  T = hardFrac * T + (1 - hardFrac) * 20; // pearlite/ferrite back: bends before it breaks
  T *= Math.exp(-1.5 * (m.inclusions ?? 0.05));
  return {
    hrc, hv, martensite: fm, retainedAustenite: hardFrac * ra, hardenedFrac: hardFrac, carbides: ss.carbides, sol: ss.sol,
    untempered, tme, maxTemperC: tMax, toughnessFtLb: T,
  };
}

// ---------------------------------------------------------------------------
// Whole blade
// ---------------------------------------------------------------------------
const CRACKLIKE = new Set([
  "quench-crack", "forging-crack", "cold-shut", "incomplete-weld", "inclusions", "burnt", "intermetallic",
  "liquid-metal-embrittlement", "twist-tear", "stress-riser", "non-bonding-material",
]);

function weighted<T>(items: { w: number; v: T }[], f: (v: T) => number) {
  const tw = items.reduce((s, x) => s + x.w, 0) || 1;
  return items.reduce((s, x) => s + x.w * f(x.v), 0) / tw;
}

export function computeProperties(b: Blade): BladeProperties {
  const edgeRole = edgeSection(b);
  const edgePhases = b.phases.filter((p) => p.section === edgeRole);
  const allPhases = b.phases;
  const edgeZones = edgePhases.map((p) => ({ w: p.frac, v: zoneState(b, p, "edge"), m: getMaterial(p.materialId) }));
  const spineZones = allPhases.map((p) => ({ w: p.frac * (p.section === "body" ? 0.65 : 0.35), v: zoneState(b, p, "spine"), m: getMaterial(p.materialId) }));
  const multi = allPhases.length > 1 || b.sections.length > 1;

  const edgeHV = weighted(edgeZones, (z) => z.hv);
  const spineHV = weighted(spineZones, (z) => z.hv);
  // Edge retention: each layer's own TCC, averaged (soft nickel layers contribute little).
  const angle = b.geometry.edgeAngle;
  let tcc = weighted(edgeZones, (z) => catraTcc(z.hrc, angle, z.carbides));
  const carbideVol = weighted(edgeZones, (z) => z.carbides.total);
  const carbideSize = Math.max(...edgeZones.map((z) => z.v.carbides.sizeUm));
  // Toughness: a laminate is about as tough as its weaker steel; layer count adds a little.
  const steelEdge = edgeZones.filter((z) => z.m.base === "Fe" || z.m.base === "Co" || z.m.base === "ceramic" || z.m.base === "glass");
  const minT = (arr: typeof edgeZones) => Math.min(...arr.filter((z) => z.w > 0.04).map((z) => z.v.toughnessFtLb));
  const layers = b.sections.reduce((s, x) => s + x.layers, 0);
  const layerBonus = multi ? 1.03 + 0.03 * Math.log10(Math.max(1, layers)) : 1;
  const bondF = multi ? 0.35 + 0.65 * b.bond.mean : 1;
  let edgeT = (steelEdge.length ? minT(steelEdge) : minT(edgeZones)) * layerBonus * bondF;
  let spineT = weighted(spineZones, (z) => z.toughnessFtLb) * 0.5 + minT(spineZones) * 0.5;
  spineT *= bondF;
  const patT = PATTERNS[b.pattern.kind]?.toughness ?? 1;
  edgeT *= patT; spineT *= patT;
  const defects = b.defects;
  const sevOf = (k: Defect["kind"]) => defects.filter((d) => d.kind === k).reduce((s, d) => Math.max(s, d.severity), 0);
  const burnt = sevOf("burnt");
  if (burnt) { edgeT *= 1 - 0.8 * burnt; spineT *= 1 - 0.8 * burnt; }
  const inter = sevOf("intermetallic");
  if (inter) { edgeT *= 1 - 0.7 * inter; spineT *= 1 - 0.7 * inter; }
  const lme = sevOf("liquid-metal-embrittlement");
  if (lme) { edgeT *= 0.15; spineT *= 0.15; }
  const incl = b.bond.inclusionFrac * (multi ? 1 : 0);
  edgeT *= Math.exp(-0.8 * incl); spineT *= Math.exp(-0.8 * incl);

  // Edge skin: decarb and grinding burns soften (or embrittle) the outermost edge.
  let edgeSkinHRC = hrcFromHv(edgeHV);
  let skinDepth = 0;
  if (b.surfaceDecarbMm > 0.01 && b.ht.quench) {
    const loss = smoothstep(0.01, 0.25, b.surfaceDecarbMm);
    edgeSkinHRC = Math.min(edgeSkinHRC, edgeSkinHRC - 22 * loss);
    skinDepth = b.surfaceDecarbMm;
  }
  if (b.ht.edgeExcursionC > 0 && b.ht.quench) {
    const tMax = b.ht.tempers.length ? Math.max(...b.ht.tempers.map((t) => t.tempC)) : 0;
    if (b.ht.edgeExcursionC > tMax + 40) {
      const loss = b.ht.edgeExcursionC > 720 ? 0 : temperLoss(hollomonJaffe(b.ht.edgeExcursionC, 0.01)) - temperLoss(hollomonJaffe(Math.max(tMax, 100), 2));
      edgeSkinHRC = Math.min(edgeSkinHRC, hrcFromHv(edgeHV) - Math.max(0, loss));
      skinDepth = Math.max(skinDepth, 0.15);
      if (b.ht.edgeExcursionC > 720) { edgeT *= 0.4; } // re-hardened untempered skin
    }
  }

  // Sharpness: carbides and soft steel limit how fine an apex can be.
  const edgeHRC = hrcFromHv(edgeHV);
  const apexFloor = 0.05 + 0.04 * carbideSize + Math.max(0, 55 - edgeHRC) * 0.03;
  const isGlass = edgeZones.every((z) => z.m.base === "glass");
  const apex = isGlass ? 0.02 : Math.max(b.apexUm, apexFloor);
  const bess = 450 * Math.pow(apex, 0.9);

  // Corrosion: the worst layer at the edge sets where rust starts.
  const corr = Math.min(...edgeZones.filter((z) => z.w > 0.05).map((z) => corrosionScore(z.v.sol, isAustenitic(z.m.comp), z.m.base !== "Fe" && z.m.base !== "Co")))
    - 2 * incl - (sevOf("incomplete-weld") ? 1.5 : 0);

  // Mass / stiffness.
  const g = b.geometry;
  const isAxe = b.bladeTypeId ? getBladeType(b.bladeTypeId).cls === "axe" : false;
  const vol = bladeVolumeMm3(g.lengthMm, g.widthMm, g.spineMm, isAxe);
  const rho = weighted(allPhases.map((p) => ({ w: p.frac, v: getMaterial(p.materialId) })), density);
  const E = weighted(allPhases.map((p) => ({ w: p.frac, v: getMaterial(p.materialId) })), youngsGPa);
  const sec = bendingSection(g.widthMm, g.spineMm);

  // Flaws: physical defects plus the intrinsic flaw (carbide / grain size).
  const flaws: BladeProperties["flaws"] = defects.filter((d) => CRACKLIKE.has(d.kind) && d.flawMm > 0).map((d) => ({ defectId: d.id as string | null, sizeMm: d.flawMm * (0.5 + 0.5 * d.severity), location: d.location }));
  const grain = Math.max(...allPhases.map((p) => p.grainUm));
  flaws.push({ defectId: null, sizeMm: Math.max(carbideSize, grain / 2) / 1000 * 4, location: "body" });

  const spineHRC = hrcFromHv(spineHV);
  const ductility = (hrc: number, T: number) => 0.004 + 0.3 * Math.exp(-(hrc - 15) / 7) + 0.0006 * T;
  return {
    edgeHRC, spineHRC, edgeSkinHRC, edgeSkinDepthMm: skinDepth,
    edgeYieldMPa: utsFromHv(edgeHV) * (edgeHRC > 45 ? 0.85 : 0.6),
    spineYieldMPa: utsFromHv(spineHV) * (spineHRC > 45 ? 0.85 : 0.6),
    spineUtsMPa: utsFromHv(spineHV),
    edgeToughness: edgeT, spineToughness: spineT,
    edgeKIc: isGlass ? 0.8 : edgeZones.every((z) => z.m.base === "ceramic") ? 8 : kIcFromFtLb(edgeT),
    spineKIc: kIcFromFtLb(spineT),
    tccMm: tcc, carbideVol, carbideSizeUm: carbideSize,
    corrosion: clamp(corr, 0, 10), apexUm: apex, bess,
    massG: (vol / 1000) * rho, youngsGPa: E, sectionZmm3: sec.Z,
    lengthMm: g.lengthMm, edgeAngle: g.edgeAngle, behindEdgeMm: g.behindEdgeMm, warpMm: b.warpMm,
    flaws, spineDuctility: ductility(spineHRC, spineT), edgeDuctility: ductility(edgeHRC, edgeT),
    structure: b.structure, layers, bondQuality: multi ? b.bond.mean : 1,
  };
}

// ---------------------------------------------------------------------------
// Recommended heat treatment — derived from the chemistry, not a lookup.
// ---------------------------------------------------------------------------
export interface HTRecipe {
  austenitizeC: number;
  soakMin: number;
  quench: QuenchMedium;
  temperC: number;
  temperCycles: number;
  normalizeC: number;
  cryo: boolean;
  notes: string[];
}

export function recommendHeatTreat(materialId: string, edgeMm = 1.5, spineMm = 4.5): HTRecipe {
  const m = getMaterial(materialId);
  const notes: string[] = [];
  if (m.base !== "Fe" || isAustenitic(m.comp) || m.hvFixed) {
    return { austenitizeC: 0, soakMin: 0, quench: "air", temperC: 0, temperCycles: 0, normalizeC: 0, cryo: false, notes: [`${m.name} can't be hardened by quenching.`] };
  }
  const c = m.comp;
  // Critical temperatures from the matrix: carbon/V locked in MC carbides don't count.
  const ct = criticalTemps(solutionState(c, 1000, m.pm).sol);
  const alloyed = (c.Cr ?? 0) + (c.Mo ?? 0) + (c.V ?? 0) + (c.W ?? 0) > 3;
  // Lowest temperature that dissolves enough carbon for a hard, stable martensite (~0.55 %).
  const tCap = (c.Cr ?? 0) >= 10.5 ? 1180 : 1220;
  const csMax = solutionState(c, 1200, m.pm).sol.C ?? 0;
  const target = Math.min(0.55, csMax * 0.97);
  let reach = tCap;
  for (let T = Math.round(ct.ac1 + 25); T <= tCap; T += 5) {
    if ((solutionState(c, T, m.pm).sol.C ?? 0) >= target) { reach = T; break; }
  }
  const Ta = Math.min(tCap, Math.max(reach, ct.ac1 + 75, (c.C ?? 0) < 0.77 ? ct.ac3 + 30 : 0));
  // Slowest quench that still hardens the spine.
  const ss = solutionState(c, Ta, m.pm);
  const DI = idealDiameterInch(ss.sol, m.grainUm ?? 10);
  const order: QuenchMedium[] = ["air", "forced-air", "plate", "canola", "slow-oil", "medium-oil", "fast-oil", "water", "brine"];
  let quench: QuenchMedium = "brine";
  for (const q of order) {
    const h = QUENCH_MEDIA[q].h * 1.3;
    if (hardenedFraction(spineMm, h, DI) > 0.97 && hardenedFraction(edgeMm, h, DI) > 0.99) { quench = q; break; }
  }
  if (quench === "water" || quench === "brine") notes.push("Shallow-hardening steel: needs water/brine — high crack risk. Interrupt the quench.");
  if (alloyed) notes.push("Alloyed steel: soak longer so carbides dissolve; foil-wrap to stop decarb.");
  const ms = msTemp(ss.sol);
  const cryo = ms < 140 || (alloyed && ms < 230);
  if (cryo) notes.push(`Low Ms (~${Math.round(ms)} °C): cryo right after the quench to convert retained austenite.`);
  return {
    austenitizeC: Math.round(Ta / 5) * 5,
    soakMin: alloyed ? 20 : 5,
    quench,
    temperC: alloyed && (c.Cr ?? 0) < 10.5 && (c.Mo ?? 0) + (c.W ?? 0) > 3 ? 540 : 200,
    temperCycles: 2,
    normalizeC: Math.round(clamp(ct.upper + 50, 845, 1050) / 5) * 5,
    cryo,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Appraisal — the smith's bench estimate (textbook process, no hidden defects).
// ---------------------------------------------------------------------------
export interface Appraisal {
  edgeHRC: [number, number];
  toughness: [number, number];
  edgeRetention: [number, number];
  corrosion: [number, number];
  massG: number;
  notes: string[];
}

export function appraise(b: Blade): Appraisal {
  // Build an idealised twin: same chemistry & geometry, textbook HT, perfect welds, no defects.
  const ideal: Blade = JSON.parse(JSON.stringify({ ...b, completed: [] }));
  ideal.completed = new Set();
  ideal.defects = [];
  ideal.bond = { mean: 1, worst: 1, inclusionFrac: 0, welded: true };
  ideal.surfaceDecarbMm = 0;
  ideal.warpMm = 0;
  ideal.carbonHomog = b.carbonHomog;
  for (const p of ideal.phases) p.grainUm = getMaterial(p.materialId).grainUm ?? 10;
  const edgeMat = b.phases.filter((p) => p.section === edgeSection(b)).sort((a, c) => c.frac - a.frac)[0];
  const rec = recommendHeatTreat(edgeMat.materialId, 1.5, b.geometry.spineMm);
  ideal.ht = {
    austenitizeC: rec.austenitizeC || null, soakS: rec.soakMin * 60, clay: b.ht.clay, quench: rec.austenitizeC ? rec.quench : null,
    quenchedToC: 25, interrupted: false, cryoC: rec.cryo ? -78 : null, cryoEfficiency: rec.cryo ? 1 : 0,
    tempers: rec.temperCycles ? [{ tempC: rec.temperC, hours: 2 }, { tempC: rec.temperC, hours: 2 }] : [],
    edgeExcursionC: 0, H: QUENCH_MEDIA[rec.quench].h * 1.3, edgeAtQuenchMm: 1.5, spineAtQuenchMm: b.geometry.spineMm,
  };
  ideal.structure = rec.austenitizeC ? "tempered" : "normalized";
  const p = computeProperties(ideal);
  const r = new Rng(b.id);
  const spread = 1 - 0.6 * b.skill;
  const range = (v: number, rel: number, abs = 0): [number, number] => {
    const w = (Math.abs(v) * rel + abs) * spread;
    const c = v + r.normal(0, w * 0.2);
    return [Math.max(0, c - w), c + w];
  };
  return {
    edgeHRC: range(p.edgeHRC, 0, 2),
    toughness: range(p.edgeToughness, 0.25),
    edgeRetention: range(p.tccMm, 0.2),
    corrosion: range(p.corrosion, 0, 0.8),
    massG: Math.round(p.massG),
    notes: rec.notes,
  };
}
