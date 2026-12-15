// The Test Grounds — the ONLY place hidden defects surface. A session holds the
// blade's true properties and evolving damage (dulling, rolls, chips, bends);
// each test simulates cuts/impacts with energy-balance cutting, power-law
// blunting calibrated to the KSN CATRA regression, contact-stress edge
// rolling/chipping, and beam bending + fracture mechanics for the body.

import { getBladeType } from "./blades.js";
import { edgeSection, type Blade, type Defect, type DefectKind } from "./forge.js";
import { hvFromHrc, utsFromHv } from "./metallurgy.js";
import { computeProperties, recommendHeatTreat, zoneState, type BladeProperties } from "./properties.js";
import { getTarget, getTest, type Target, type TestDef } from "./targets.js";
import { clamp, Rng, smoothstep } from "./util.js";

export type EventType =
  | "cut" | "partial" | "stall" | "slip" | "roll" | "chip" | "flex-ok" | "set" | "crack" | "snap"
  | "delaminate" | "wander" | "rust" | "clean" | "skin-through" | "teardown" | "shave" | "info";

export interface TestEvent {
  rep: number;
  type: EventType;
  message: string;
  revealed: string[];
}

export interface TestReport {
  testId: string;
  testName: string;
  repsRun: number;
  cutsThrough: number;
  bessBefore: number;
  bessAfter: number;
  events: TestEvent[];
  /** Defects that surfaced during THIS test. */
  revealed: Defect[];
  destroyed: boolean;
  verdict: string;
  score: number;
}

export interface Session {
  blade: Blade;
  props: BladeProperties;
  rngState: number;
  r0: number;
  cardCum: number;
  rRoll: number;
  chips: number[];
  rolledCount: number;
  setDeg: number;
  cracked: boolean;
  destroyed: boolean;
  delaminated: boolean;
  skinGone: boolean;
  history: TestReport[];
}

const R_DULL = 2.2; // µm apex radius at "needs sharpening" (~BESS 900)

// ---------------------------------------------------------------------------
// Session setup: diagnose the process-state defects (still hidden).
// ---------------------------------------------------------------------------
function diagnose(b: Blade, props: BladeProperties): Defect[] {
  const out: Defect[] = [];
  let n = 0;
  const add = (kind: DefectKind, severity: number, description: string, location: Defect["location"] = "edge") =>
    out.push({ id: `x${++n}`, kind, stage: "heat-treat", severity: clamp(severity), location, posU: 0.5, flawMm: 0, revealed: false, description });
  const steelPhases = b.phases.filter((p) => p.section === edgeSection(b));
  const zs = steelPhases.map((p) => ({ p, z: zoneState(b, p, "edge") })).filter((x) => x.z.hardenedFrac > 0 || x.z.maxTemperC >= 0);
  const hardenable = steelPhases.some((p) => {
    const rec = recommendHeatTreat(p.materialId);
    return rec.austenitizeC > 0;
  });
  if (!hardenable) return out;
  const ht = b.ht;
  if (ht.quench === null || ht.austenitizeC === null) {
    add("not-hardened", 1, ht.austenitizeC === null ? "The blade was never hardened — no austenitise and quench." : "Heated for hardening but never quenched.");
    return out;
  }
  const hf = zs.reduce((s, x) => s + x.z.hardenedFrac * x.p.frac, 0);
  if (hf < 0.9) add("incomplete-hardening", 1 - hf, `Only ~${Math.round(hf * 100)}% of the edge became martensite: the quench was too slow for this steel and thickness, or the austenitising heat too low.`);
  if (zs.some((x) => x.z.untempered)) add("untempered", 1, ht.tempers.length ? "A single temper left fresh, untempered martensite from retained austenite. Glass-brittle." : "Never tempered — untempered martensite is as brittle as glass.");
  const tMax = ht.tempers.length ? Math.max(...ht.tempers.map((t) => t.tempC)) : 0;
  if (ht.tempers.length && tMax < 150) add("under-tempered", (150 - tMax) / 100, `Tempered at only ${Math.round(tMax)} °C — barely stress-relieved, still brittle.`);
  const tme = Math.max(...zs.map((x) => x.z.tme), 0);
  if (tme > 0.35) add("temper-embrittlement", tme, `Tempered at ${Math.round(tMax)} °C, inside the tempered-martensite-embrittlement band (~230–370 °C): softer AND more brittle.`);
  const ra = Math.max(...zs.map((x) => x.z.retainedAustenite), 0);
  if (ra > 0.15) add("retained-austenite", (ra - 0.1) * 3, `${Math.round(ra * 100)}% retained austenite: soft, unstable edge that burrs and rolls.`);
  const rec = recommendHeatTreat(steelPhases.sort((a, c) => c.frac - a.frac)[0].materialId);
  if (rec.austenitizeC && ht.austenitizeC > rec.austenitizeC + 45) add("over-austenitized", (ht.austenitizeC - rec.austenitizeC) / 150, `Austenitised at ${Math.round(ht.austenitizeC)} °C, ~${Math.round(ht.austenitizeC - rec.austenitizeC)} °C too hot: grain growth and retained austenite.`);
  const grain = Math.max(...b.phases.map((p) => p.grainUm));
  if (grain > 20) add("coarse-grain", smoothstep(20, 70, grain), `Coarse grain (~${Math.round(grain)} µm): the fracture face sparkles. Toughness collapses.`, "body");
  if (props.edgeHRC < 52 && tMax > 300) add("over-tempered", (55 - props.edgeHRC) / 15, `Tempered at ${Math.round(tMax)} °C — too hot for a cutting edge (${props.edgeHRC.toFixed(0)} HRC).`);
  if (props.edgeSkinDepthMm > 0.04 && b.surfaceDecarbMm > 0.03) add("decarb", smoothstep(0.03, 0.25, b.surfaceDecarbMm), `Decarburised skin ~${b.surfaceDecarbMm.toFixed(2)} mm deep: soft edge until it's ground or worn away.`);
  return out;
}

export function startSession(blade: Blade, seed?: number | string): Session {
  const b: Blade = JSON.parse(JSON.stringify({ ...blade, completed: [...blade.completed] }));
  b.completed = new Set(blade.completed);
  const props = computeProperties(b);
  b.defects = [...b.defects.map((d) => ({ ...d })), ...diagnose(b, props)];
  const rng = new Rng(seed ?? b.id + ":tg");
  return {
    blade: b, props, rngState: rng.state, r0: props.apexUm, cardCum: 0, rRoll: 0, chips: [], rolledCount: 0,
    setDeg: 0, cracked: false, destroyed: false, delaminated: false, skinGone: props.edgeSkinDepthMm <= 0, history: [],
  };
}

/** Re-sharpen between tests: removes wear, rolls, small chips and some decarb skin. */
export function resharpen(s: Session) {
  s.cardCum = 0;
  s.rRoll = 0;
  s.chips = s.chips.map((c) => c - 0.3).filter((c) => c > 0.05);
  s.r0 = s.props.apexUm;
  if (s.props.edgeSkinDepthMm < 0.1) s.skinGone = true;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export const bessOf = (apexUm: number) => 450 * Math.pow(apexUm, 0.9);

function currentApex(s: Session, tccLocal: number) {
  const p = clamp(s.cardCum / Math.max(5, tccLocal), 0, 3);
  const wear = s.r0 + (R_DULL - s.r0) * Math.pow(p, 0.6);
  const chipPenalty = s.chips.reduce((a, c) => a + c, 0) * 2;
  return wear + s.rRoll + chipPenalty;
}

function reveal(s: Session, kinds: DefectKind[], filter?: (d: Defect) => boolean): Defect[] {
  const found = s.blade.defects.filter((d) => !d.revealed && kinds.includes(d.kind) && (!filter || filter(d)));
  for (const d of found) d.revealed = true;
  return found;
}

interface Local { hrc: number; yieldMPa: number; kic: number; tcc: number; u: number; skin: boolean }

function localEdge(s: Session, r: Rng): Local {
  const p = s.props;
  const u = r.next();
  let hrc = p.edgeHRC;
  let skin = false;
  if (!s.skinGone && p.edgeSkinDepthMm > 0) {
    hrc = p.edgeSkinHRC;
    skin = true;
  }
  for (const d of s.blade.defects) {
    if (d.kind === "soft-spot" && Math.abs(u - d.posU) < 0.08 + 0.12 * d.severity) hrc = Math.min(hrc, p.edgeHRC - 20 * d.severity);
    if (d.kind === "cladding-at-edge" && u > d.posU - 0.25 * d.severity && u < d.posU + 0.1) hrc = Math.min(hrc, p.spineHRC - 5);
  }
  const hv = hvFromHrc(hrc);
  return {
    hrc, u, skin,
    yieldMPa: utsFromHv(hv) * (hrc > 45 ? 0.85 : 0.6),
    kic: p.edgeKIc,
    tcc: Math.max(5, p.tccMm + 15.8 * (hrc - p.edgeHRC)),
  };
}

function chopEnergyJ(b: Blade, p: BladeProperties) {
  const bt = b.bladeTypeId ? getBladeType(b.bladeTypeId) : null;
  const v = bt?.swingMs ?? 10;
  const m = p.massG / 1000;
  return 0.5 * (0.35 * m + 0.12) * v * v;
}

// ---------------------------------------------------------------------------
// Running a test
// ---------------------------------------------------------------------------
export function runTest(s: Session, testId: string): TestReport {
  const test = getTest(testId);
  const r = new Rng(1);
  r.state = s.rngState;
  const p = s.props;
  const b = s.blade;
  const events: TestEvent[] = [];
  const revealedAll: Defect[] = [];
  const ev = (rep: number, type: EventType, message: string, rev: Defect[] = []) => {
    revealedAll.push(...rev);
    events.push({ rep, type, message, revealed: rev.map((d) => d.description) });
  };
  const bessBefore = bessOf(currentApex(s, p.tccMm));
  let cutsThrough = 0;
  let repsRun = 0;

  if (s.destroyed) {
    return { testId, testName: test.name, repsRun: 0, cutsThrough: 0, bessBefore, bessAfter: bessBefore, events: [{ rep: 0, type: "info", message: "The blade is broken.", revealed: [] }], revealed: [], destroyed: true, verdict: "Broken blades can't be tested.", score: 0 };
  }

  // Warp shows up as soon as the blade is used for anything that needs to track straight.
  if (s.props.warpMm > 0.6 && test.mode !== "soak" && test.mode !== "teardown") {
    const rv = reveal(s, ["warp"]);
    if (rv.length) ev(0, "wander", `The blade pulls off line — it's ${p.warpMm.toFixed(1)} mm out of true.`, rv);
  }

  switch (test.mode) {
    case "soak": {
      repsRun = 1;
      const c = p.corrosion + r.normal(0, 0.4);
      if (c < 3) ev(1, "rust", "Orange rust bloomed across the blade overnight.", reveal(s, ["inclusions", "incomplete-weld", "cold-shut"]));
      else if (c < 6) ev(1, "rust", "Light rust spotting, worst along the edge.", reveal(s, ["inclusions", "incomplete-weld"]));
      else ev(1, "clean", "Came out clean.");
      if (b.defects.some((d) => d.kind === "incomplete-weld" || d.kind === "cold-shut") && c >= 3) {
        ev(1, "rust", "Rust is bleeding out of fine lines in the pattern — water got inside unwelded layers.", reveal(s, ["incomplete-weld", "cold-shut"]));
      }
      break;
    }
    case "teardown": {
      repsRun = 1;
      const all = b.defects.filter((d) => !d.revealed);
      for (const d of all) d.revealed = true;
      s.destroyed = true;
      const grain = Math.max(...b.phases.map((x) => x.grainUm));
      ev(1, "teardown", `Snapped in the vise and etched. Grain ~${Math.round(grain)} µm, edge ${p.edgeHRC.toFixed(1)} HRC, spine ${p.spineHRC.toFixed(1)} HRC, ${p.layers} layers, weld bond ${Math.round(p.bondQuality * 100)}%.${all.length ? "" : " No hidden flaws found."}`, all);
      break;
    }
    case "flex": {
      repsRun = 1;
      runFlex(s, r, ev);
      break;
    }
    case "pry": case "spine-whack": {
      for (let i = 1; i <= test.reps && !s.destroyed; i++) {
        repsRun = i;
        bodyLoad(s, r, ev, i, test.mode === "pry" ? pryStress(s) : whackStress(s), test.mode);
      }
      break;
    }
    default: {
      const t = getTarget(test.targetId!);
      for (let i = 1; i <= test.reps && !s.destroyed; i++) {
        repsRun = i;
        if (cutOnce(s, r, ev, i, test, t)) cutsThrough++;
      }
    }
  }
  s.rngState = r.state;
  const bessAfter = bessOf(currentApex(s, p.tccMm));
  const verdict = makeVerdict(test, repsRun, cutsThrough, bessBefore, bessAfter, events, s);
  const report: TestReport = {
    testId, testName: test.name, repsRun, cutsThrough, bessBefore, bessAfter, events, revealed: revealedAll,
    destroyed: s.destroyed, verdict: verdict.text, score: verdict.score,
  };
  s.history.push(report);
  return report;
}

// ---------------------------------------------------------------------------
// Cutting
// ---------------------------------------------------------------------------
function cutOnce(s: Session, r: Rng, ev: (rep: number, t: EventType, m: string, d?: Defect[]) => void, rep: number, test: TestDef, t: Target): boolean {
  const p = s.props;
  const b = s.blade;
  const loc = localEdge(s, r);
  const apex = currentApex(s, loc.tcc);
  const angleRad = (p.edgeAngle * Math.PI) / 180;
  // ---- Does it bite? -------------------------------------------------------
  if (t.needsBiteUm && apex > t.needsBiteUm) {
    if (test.mode === "shave") ev(rep, "slip", `Skates over the hair (apex ~${apex.toFixed(2)} µm, BESS ${Math.round(bessOf(apex))}).`);
    else if (rep <= 2 || rep === test.reps) ev(rep, "slip", `Won't bite ${t.name.toLowerCase()} — the edge skids (BESS ${Math.round(bessOf(apex))}).`);
    wearBy(s, t, 0.1 * t.thicknessMm);
    return false;
  }
  // ---- Energy balance ----------------------------------------------------------
  const sharpF = 0.6 + 0.8 * Math.pow(apex / 0.3, 0.8);
  const wedgeF = 1 + t.wedge * (Math.tan(angleRad / 2) * 2 + p.behindEdgeMm) * (t.thicknessMm > 5 ? 1 : 0.3);
  const warpF = 1 + p.warpMm / 8;
  const engaged = Math.min(t.engagedMm, p.lengthMm * 0.6);
  const round = ["manila", "nylon", "bottle", "bamboo", "tatami", "copper-wire", "brass-rod", "nail", "bone"].includes(t.id) ? 0.8 : 1;
  const area = engaged * t.thicknessMm * round * 1e-6; // m²
  const needJ = t.gc * 1000 * area * sharpF * wedgeF * warpF;
  const isChop = test.mode === "chop";
  const sliceJ = (45 * Math.min(p.lengthMm, 160) * 0.6) / 1000;
  // Soft targets can be draw-cut by short blades; wood, bone and metal must be chopped.
  const sliceable = t.hv < 40 && t.gc < 20;
  const availJ = isChop ? Math.max(chopEnergyJ(b, p), sliceable ? sliceJ : 0) : test.mode === "push" ? 0.06 * 25 : test.mode === "shave" ? 0.5 : sliceJ;
  const frac = clamp(availJ / needJ);
  const depthMm = t.thicknessMm * frac;
  const through = frac >= 1;
  if (test.mode === "shave") {
    ev(rep, "shave", `Shaves cleanly (BESS ${Math.round(bessOf(apex))}).`);
  } else if (through) {
    if (rep === 1 || rep % Math.max(1, Math.floor(test.reps / 4)) === 0) ev(rep, "cut", `Cut through ${t.name.toLowerCase()} (${Math.round((needJ / availJ) * 100)}% effort, BESS ${Math.round(bessOf(apex))}).`);
  } else if (frac > 0.25) {
    if (rep <= 2 || rep === test.reps) ev(rep, "partial", `Only got ${Math.round(frac * 100)}% through (${depthMm.toFixed(0)} mm).`);
  } else if (rep <= 2 || rep === test.reps) {
    ev(rep, "stall", `Barely marks it — ${depthMm.toFixed(1)} mm deep.`);
  }
  // Edge wear ∝ distance the apex slides through abrasive stock (draw cuts slide ~2× the depth).
  wearBy(s, t, depthMm * (isChop ? 1 : 2));
  // Decarb skin wearing through.
  if (!s.skinGone && s.cardCum > 2000 * p.edgeSkinDepthMm) {
    s.skinGone = true;
    ev(rep, "skin-through", "The edge suddenly holds better — it has worn through a soft outer skin.", reveal(s, ["decarb", "grinding-burn"]));
  }
  // ---- Edge contact stress ------------------------------------------------------
  let hv = t.hv;
  let localised = 1;
  if (t.hardHitChance && r.chance(t.hardHitChance)) {
    hv = t.hardHitHv;
    localised = t.hardHitHv > 500 ? 0.25 : 2.5; // fine grit vs. a knot/bone fleck
  }
  const load = isChop ? Math.pow(Math.max(availJ, 0.05) / 20, 0.25) : test.mode === "push" ? (t.id === "brass-rod" ? 1.1 : 0.4) : 0.5;
  const thin = Math.pow(30 / p.edgeAngle, 1.2) * Math.pow(0.4 / Math.max(0.08, p.behindEdgeMm), 0.4);
  const sigma = hv * 9.8 * 1.5 * load * thin * localised * (0.85 + 0.3 * r.next());
  const flawUm = Math.max(4 * p.carbideSizeUm, 12) + (b.defects.some((d) => d.kind === "inclusions") ? 25 : 0);
  const K = 1.12 * sigma * Math.sqrt(Math.PI * flawUm * 1e-6) * Math.sqrt(thin);
  if (K > loc.kic) {
    const depth = Math.min(2, (0.03 + 0.15 * (K / loc.kic - 1)) * (loc.hrc / 60) ** 2);
    s.chips.push(depth);
    ev(rep, "chip", `Edge chipped (${depth.toFixed(2)} mm)${hv > t.hv ? " on something hard inside the target" : ""}.`,
      reveal(s, ["untempered", "under-tempered", "temper-embrittlement", "coarse-grain", "over-austenitized", "burnt", "intermetallic", "inclusions", "liquid-metal-embrittlement"]).concat(
        loc.skin && p.edgeSkinHRC > p.edgeHRC ? reveal(s, ["grinding-burn"]) : []));
  } else if (sigma > loc.yieldMPa) {
    const sev = sigma / loc.yieldMPa - 1;
    s.rRoll += 0.25 + 0.6 * Math.min(sev, 3);
    s.rolledCount++;
    const rv = reveal(s, ["not-hardened", "incomplete-hardening", "over-tempered", "retained-austenite"])
      .concat(reveal(s, ["soft-spot", "cladding-at-edge"], (d) => Math.abs(d.posU - loc.u) < 0.3))
      .concat(loc.skin ? reveal(s, ["decarb", "grinding-burn"]) : []);
    if (test.targetId === "brass-rod") ev(rep, "roll", `The edge took a set on the brass and stayed bent (${loc.hrc.toFixed(0)} HRC here).`, rv);
    else if (rv.length || s.rolledCount <= 2 || rep === test.reps) ev(rep, "roll", `Edge rolled${hv > t.hv ? " on a hard spot" : ""} — ${loc.hrc < 50 ? "it's soft here" : "it deformed"}.`, rv);
  } else if (test.targetId === "brass-rod") {
    ev(rep, "flex-ok", "The edge flexed against the rod and sprang back straight.");
  }
  // ---- Body loading from impacts ----------------------------------------------------
  if (isChop) {
    // Cutting through: the target only resists with its cutting force. Stopping short: the blade absorbs the rest.
    // Stopping short: arm, grip and target compliance spread the stop over ≥15 mm.
    const F = through ? Math.min(60000, (needJ * 1000) / t.thicknessMm) : Math.min(60000, (availJ * 1000) / Math.max(15, depthMm));
    const lateral = (through ? 0.02 : 0.03) + 0.04 * r.next() + (p.warpMm > 1 ? 0.05 : 0);
    const M = F * lateral * 0.5 * p.lengthMm;
    bodyLoad(s, r, ev, rep, M / p.sectionZmm3, "chop");
  }
  return through && test.mode !== "shave";
}

function wearBy(s: Session, t: Target, cutMm: number) {
  s.cardCum += t.abrasive * cutMm;
}

// ---------------------------------------------------------------------------
// Body loading — flex, set, crack, snap, delaminate
// ---------------------------------------------------------------------------
function pryStress(s: Session) {
  const p = s.props;
  const M = 220 * 0.7 * p.lengthMm;
  return M / p.sectionZmm3;
}
function whackStress(s: Session) {
  const p = s.props;
  const g = s.blade.geometry;
  const E = 0.5 * (0.35 * p.massG / 1000 + 0.12) * 36;
  const F = (E * 1000) / 3;
  const Ze = (g.spineMm * g.widthMm ** 2) / 12;
  return (F * 0.3 * p.lengthMm) / Ze;
}

function largestFlaw(s: Session, mode: string) {
  const locs = mode === "flex" || mode === "spine-whack" ? ["spine", "body", "ricasso", "edge", "core", "tang"] : ["spine", "body", "ricasso", "core", "tang"];
  let best = { sizeMm: 0.02, defectId: null as string | null, location: "body" };
  for (const f of s.props.flaws) if (locs.includes(f.location) && f.sizeMm > best.sizeMm) best = f;
  return best;
}

function bodyLoad(s: Session, r: Rng, ev: (rep: number, t: EventType, m: string, d?: Defect[]) => void, rep: number, sigma: number, mode: string) {
  const p = s.props;
  const flaw = largestFlaw(s, mode);
  const K = 1.12 * sigma * Math.sqrt(Math.PI * flaw.sizeMm * 1e-3);
  const brittleKinds: DefectKind[] = ["coarse-grain", "burnt", "untempered", "temper-embrittlement", "over-austenitized", "intermetallic", "liquid-metal-embrittlement"];
  // Delamination of bad welds under impact or bending.
  const weld = s.blade.defects.find((d) => (d.kind === "incomplete-weld" || d.kind === "cold-shut" || d.kind === "twist-tear") && !s.delaminated);
  if (weld && sigma > 0.25 * p.spineYieldMPa && r.chance(0.25 + 0.6 * weld.severity)) {
    s.delaminated = true;
    ev(rep, "delaminate", "The layers split open along a seam — a weld that never took.", reveal(s, ["incomplete-weld", "cold-shut", "twist-tear", "inclusions"]));
  }
  if (K > p.spineKIc) {
    s.destroyed = true;
    const flawDef = s.blade.defects.find((d) => d.id === flaw.defectId);
    const rv = (flawDef ? reveal(s, [flawDef.kind], (d) => d.id === flawDef.id) : []).concat(reveal(s, brittleKinds));
    const where = flaw.location === "ricasso" ? "at the plunge line" : flaw.location === "tang" ? "at the tang" : "through the blade";
    ev(rep, "snap", `SNAP — the blade broke ${where}.${flawDef ? "" : " Brittle fracture from the steel itself."}`, rv);
    return;
  }
  if (sigma > p.spineYieldMPa) {
    const eps = ((sigma - p.spineYieldMPa) / (p.youngsGPa * 1000)) * 4;
    if (eps > p.spineDuctility) {
      s.destroyed = true;
      ev(rep, "snap", "It bent, cracked, and broke.", reveal(s, brittleKinds.concat(["quench-crack", "forging-crack"])));
      return;
    }
    const deg = eps * 900;
    s.setDeg += deg;
    ev(rep, "set", `Took a ${deg.toFixed(1)}° permanent bend.`, reveal(s, ["not-hardened", "over-tempered", "incomplete-hardening"]));
  } else if (mode !== "chop") {
    ev(rep, "flex-ok", `Flexed and returned (${Math.round((sigma / p.spineYieldMPa) * 100)}% of yield).`);
  }
}

function runFlex(s: Session, r: Rng, ev: (rep: number, t: EventType, m: string, d?: Defect[]) => void) {
  const p = s.props;
  const g = s.blade.geometry;
  // Bending to 90° over the blade length: surface strain = t / (2R), R = 2L/π.
  const R = (2 * p.lengthMm) / Math.PI;
  const eps = g.spineMm / (2 * R);
  const sigma = Math.min(p.youngsGPa * 1000 * eps, p.spineUtsMPa * 1.05);
  const edgeEps = eps * 0.8;
  const flaw = largestFlaw(s, "flex");
  const K = 1.12 * Math.min(sigma, p.spineYieldMPa * 1.05) * Math.sqrt(Math.PI * flaw.sizeMm * 1e-3);
  const brittle: DefectKind[] = ["coarse-grain", "burnt", "untempered", "temper-embrittlement", "over-austenitized", "intermetallic", "liquid-metal-embrittlement", "quench-crack", "forging-crack", "twist-tear"];
  const weld = s.blade.defects.find((d) => d.kind === "incomplete-weld" || d.kind === "cold-shut");
  if (weld && r.chance(0.5 + 0.5 * weld.severity)) {
    s.delaminated = true;
    ev(1, "delaminate", "Layers peeled apart along the bend.", reveal(s, ["incomplete-weld", "cold-shut", "inclusions"]));
  }
  const plastic = eps - p.spineYieldMPa / (p.youngsGPa * 1000);
  if (K > p.spineKIc || plastic > p.spineDuctility) {
    s.destroyed = true;
    const fd = s.blade.defects.find((d) => d.id === flaw.defectId);
    ev(1, "snap", `Snapped before reaching 90°${fd ? " — at a hidden flaw" : " — the spine is too hard to bend"}.`, (fd ? reveal(s, [fd.kind], (d) => d.id === fd.id) : []).concat(reveal(s, brittle)));
    return;
  }
  if (edgeEps - p.spineYieldMPa / (p.youngsGPa * 1000) > p.edgeDuctility) {
    s.cracked = true;
    ev(1, "crack", "Bent to 90° — the hard edge cracked in places, but the soft spine held it together (that's a pass).", reveal(s, ["untempered", "under-tempered"]));
  } else if (plastic > 0) {
    s.setDeg += 90;
    ev(1, "set", "Bent to 90° without breaking.", reveal(s, ["not-hardened", "over-tempered"]));
  } else {
    ev(1, "flex-ok", "Flexed to 90° and sprang back — spring temper.");
  }
}

// ---------------------------------------------------------------------------
// Verdict & score
// ---------------------------------------------------------------------------
function makeVerdict(test: TestDef, reps: number, through: number, b0: number, b1: number, events: TestEvent[], s: Session) {
  const chips = events.filter((e) => e.type === "chip").length;
  const rolls = events.filter((e) => e.type === "roll").length;
  if (s.destroyed && test.mode !== "teardown") return { text: "FAILED — the blade broke.", score: 0 };
  switch (test.mode) {
    case "soak": {
      const rust = events.some((e) => e.type === "rust");
      return { text: rust ? "Corroded." : "No corrosion.", score: rust ? 30 : 100 };
    }
    case "teardown": return { text: "Torn down for inspection.", score: 0 };
    case "flex": {
      const pass = !s.destroyed;
      return { text: pass ? "PASSED the 90° bend." : "FAILED the bend.", score: pass ? 100 : 0 };
    }
    case "pry": case "spine-whack": {
      // Pass = every load came back true. A permanent set costs; a break already scored 0 above.
      const ok = events.filter((e) => e.type === "flex-ok").length;
      const sets = events.filter((e) => e.type === "set").length;
      const what = test.mode === "pry" ? "lever" : "blow";
      return {
        text: ok === reps ? `PASSED — took every ${what} and came back true.` : sets ? `Took a permanent ${s.setDeg.toFixed(1)}° set.` : `Survived ${ok}/${reps}.`,
        score: Math.round(clamp((ok / Math.max(1, reps)) * 100 - (sets ? 25 : 0), 0, 100)),
      };
    }
    case "shave": {
      const ok = events.filter((e) => e.type === "shave").length;
      return { text: ok === reps ? "Shaves." : ok ? "Shaves patchily." : "Won't shave.", score: Math.round((ok / reps) * 100) };
    }
    default: {
      if (test.targetId === "brass-rod") {
        const ok = events.filter((e) => e.type === "flex-ok").length;
        return { text: ok === reps ? "PASSED — edge flexed and returned every time." : chips ? "FAILED — the edge chipped on the rod." : "FAILED — the edge stayed bent.", score: Math.round((ok / reps) * 100) };
      }
      const rate = reps ? through / reps : 0;
      const sharpKept = clamp(1 - (b1 - b0) / 900);
      const score = Math.round(100 * (0.55 * rate + 0.3 * sharpKept + 0.15 * clamp(1 - (chips * 0.3 + rolls * 0.1))));
      const parts = [`${through}/${reps} clean cuts`, `BESS ${Math.round(b0)} → ${Math.round(b1)}`];
      if (chips) parts.push(`${chips} chip${chips > 1 ? "s" : ""}`);
      if (rolls) parts.push(`${rolls} roll${rolls > 1 ? "s" : ""}`);
      return { text: parts.join(", ") + ".", score };
    }
  }
}

/** Current sharpness of the blade on the bench (BESS grams). */
export const currentBess = (s: Session) => bessOf(currentApex(s, s.props.tccMm));

/** Every defect the session has uncovered so far. */
export const revealedDefects = (s: Session) => s.blade.defects.filter((d) => d.revealed);
