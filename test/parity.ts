// The same cases run on the TypeScript engine and on its GDScript translation.
// tools/ts2gd.mjs translates this file too, so both sides do exactly the same work.
import { MATERIALS, solidusC, forgingWindow, getMaterial } from "../src/engine/materials.js";
import { recommendHeatTreat, computeProperties, appraise } from "../src/engine/properties.js";
import { BLADE_TYPES } from "../src/engine/blades.js";
import { TESTS } from "../src/engine/targets.js";
import { createBillet, prepBillet, forgeWeld, restack, manipulatePattern, forgeToShape, normalize, roughGrind, austenitize, quench, cryo, temper, finalGrind, applyFinish, sharpen, wootzCycle, type Blade, type QuenchMedium, type Construction } from "../src/engine/forge.js";
import { startSession, runTest, strikeDummy, resharpen, currentBess, DUMMY_ZONES, DUMMY_OUTFITS, type DummyAttack, type DummyZone, type DummyOutfit } from "../src/engine/testgrounds.js";
import { analyzeCombo, textbookBlade, smelt, type SmeltParams } from "../src/engine/reactions.js";
import { quenchCurve, incandescence, heatName } from "../src/engine/thermal.js";
import { patternCoord, layerColor, PATTERNS, type PatternKind } from "../src/engine/patterns.js";
import { surfaceSigns } from "../src/engine/inspect.js";
import { FAMOUS_BLADES, forgeFamous } from "../src/engine/famous.js";
import { DIFFICULTIES, stepQuality } from "../src/engine/difficulty.js";
import { Rng } from "../src/engine/util.js";
import { CLASSIC_DAMASCUS, runRecipe } from "../src/engine/recipes.js";

const bladeOut = (b: Blade) => ({
  id: b.id, name: b.name, rng: b.rngState, log: b.log, structure: b.structure, warp: b.warpMm, decarb: b.surfaceDecarbMm, geometry: b.geometry,
  phases: b.phases, bond: b.bond, ht: b.ht, defects: b.defects, props: computeProperties(b), appraisal: appraise(b), signs: surfaceSigns(b),
});

export function parityCases(part: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (part === 0) {
    for (const m of MATERIALS) {
      const w = forgingWindow(m);
      out[`mat:${m.id}`] = { sol: solidusC(m), win: [w.min, w.max, w.forgeable], rec: recommendHeatTreat(m.id), layer: layerColor(m.id, { etchant: "ferric-chloride", etchDepth: 0.8 }) };
    }
    for (const T of [300, 450, 620, 760, 905, 1105, 1290]) out[`glow:${T}`] = [incandescence(T), heatName(T)];
    out["curve"] = quenchCurve({ medium: "fast-oil", agitation: 0.5, edgeMm: 1.2, spineMm: 4, startC: 815, seconds: 6, samples: 40 });
    for (const k of Object.keys(PATTERNS)) for (const u of [0.1, 0.37, 0.81]) out[`pat:${k}:${u}`] = patternCoord({ kind: k as PatternKind, seed: 3.7, drift: 0.4 }, u, 0.62);
    for (const d of DIFFICULTIES) out[`diff:${d.id}`] = [0, 0.3, 0.8, 1.7].map((x) => stepQuality(x, d.id));
    return out;
  }
  const ids = MATERIALS.map((m) => m.id);
  if (part === 1) {
    // Random stacks and careless smithing: exercises defects, hot-short metals and failures.
    const media: QuenchMedium[] = ["water", "brine", "fast-oil", "medium-oil", "slow-oil", "canola", "salt", "plate", "forced-air", "air", "hot-oil"];
    const kinds: Construction[] = ["mono", "pattern-welded", "san-mai", "warikomi", "canister", "mokume", "wootz"];
    const pk = Object.keys(PATTERNS) as PatternKind[];
    for (let i = 0; i < 70; i++) {
      const r = new Rng(`parity:${i}`);
      const con = kinds[i % kinds.length];
      const n = con === "mono" || con === "wootz" ? 1 : 2 + Math.floor(r.next() * 3);
      const body: { materialId: string; weight: number }[] = [];
      for (let k = 0; k < n; k++) body.push({ materialId: i % 3 === 0 ? r.pick(ids) : r.pick(["1084", "15n20", "1095", "aebl", "d2", "52100", "wootz", "magnacut"]), weight: 1 + r.next() });
      let b = createBillet({ construction: con, body, core: con === "san-mai" || con === "warikomi" ? [{ materialId: r.pick(["white2", "52100", "aebl"]), weight: 1 }] : undefined, bladeTypeId: r.pick(BLADE_TYPES).id, seed: `p${i}`, skill: r.next() });
      b = prepBillet(b, { cleanliness: r.next(), atmosphere: r.pick(["open", "flux", "canister", "inert"]) });
      b = forgeWeld(b, { tempC: r.range(900, 1350), seconds: r.range(5, 60), pressure: r.next() });
      b = restack(b, { pieces: 2 + Math.floor(r.next() * 4), times: 1 + Math.floor(r.next() * 3), tempC: r.range(1000, 1300), seconds: 30, pressure: r.next() });
      if (con === "wootz") b = wootzCycle(b, { tempC: r.range(700, 1000), cycles: 4 });
      if (r.chance(0.5)) b = manipulatePattern(b, { kind: r.pick(pk), tempC: r.range(850, 1200), amplitude: r.next() });
      b = forgeToShape(b, r.chance(0.5) ? { forgedEdgeMm: r.range(0.5, 2.5), tempC: r.range(800, 1200), finishTempC: r.range(700, 1000), heats: 4 }
        : { forgedEdgeMm: 1.4, tempC: 1000, finishTempC: 850, heats: 3, heatLog: [{ peakC: 1100, strikeC: r.range(700, 1000) }, { peakC: 1080, strikeC: r.range(650, 950) }] });
      b = normalize(b, { tempC: r.range(800, 950), cycles: 2, refineCycles: 1 });
      b = roughGrind(b, { removalMm: r.range(0.1, 0.7), behindEdgeMm: 1, symmetry: r.next(), plungeRadiusMm: r.range(0.2, 4) });
      b = austenitize(b, { tempC: r.range(740, 1150), soakS: r.range(60, 1800), atmosphere: r.pick(["open-forge", "oven", "foil"]) as "foil", clay: r.chance(0.3) });
      b = quench(b, { medium: r.pick(media), agitation: r.next(), straightEntry: r.next(), interrupted: r.chance(0.3) });
      if (r.chance(0.3)) b = cryo(b, { tempC: -78, delayHours: r.range(0, 8) });
      b = temper(b, { tempC: r.range(120, 560), hours: 2, cycles: 1 + Math.floor(r.next() * 3) });
      b = finalGrind(b, { behindEdgeMm: r.range(0.2, 1), edgeAngle: Math.round(r.range(24, 50)), coolant: r.pick(["none", "dunk", "wet"]), aggression: r.next() });
      b = applyFinish(b, { etchant: r.pick(["none", "ferric-chloride", "coffee"]), etchDepth: r.next(), heatColorC: r.chance(0.2) ? 280 : null });
      b = sharpen(b, { grit: r.pick([400, 1000, 3000, 8000]), strop: r.chance(0.5), consistency: r.next() });
      out[`forge:${i}`] = bladeOut(b);
      const s = startSession(b);
      const reports: unknown[] = [];
      for (let k = 0; k < 5; k++) reports.push(runTest(s, r.pick(TESTS).id));
      resharpen(s);
      out[`test:${i}`] = [reports, currentBess(s)];
    }
    return out;
  }
  if (part === 2) {
    for (const f of FAMOUS_BLADES) {
      const b = forgeFamous(f.id);
      out[`famous:${f.id}`] = bladeOut(b);
      out[`famous-tests:${f.id}`] = TESTS.map((t) => runTest(startSession(b, "x"), t.id));
    }
    out["classic"] = bladeOut(runRecipe(CLASSIC_DAMASCUS, { seed: 7 }));
    return out;
  }
  for (const bt of ["edc", "bowie", "katana", "felling-axe", "spear"]) {
    const b = textbookBlade(["5160"], "mono", bt);
    for (const z of Object.keys(DUMMY_ZONES)) for (const o of Object.keys(DUMMY_OUTFITS)) {
      out[`dummy:${bt}:${z}:${o}`] = (["slash", "chop", "stab", "draw", "lunge", "twist"] as DummyAttack[]).map((a) => strikeDummy(startSession(b, "d"), a, z as DummyZone, 0.9, o as DummyOutfit));
    }
  }
  for (let i = 0; i < 40; i++) {
    const r = new Rng(`combo:${i}`);
    const pick: string[] = [];
    for (let k = 0; k < 2 + (i % 3); k++) pick.push(r.pick(ids));
    out[`combo:${i}`] = analyzeCombo(pick);
    const cover = r.pick(["open", "open", "glass-flux", "argon", "vacuum"]) as SmeltParams["cover"];
    const got = smelt(pick.map((materialId) => ({ materialId, kg: r.range(0.2, 3) })), { tempC: r.range(1000, 1750), minutes: r.range(10, 200), crucible: r.pick(["clay", "graphite"]) as SmeltParams["crucible"], cover, charcoalKg: r.chance(0.4) ? 0.05 : 0, seed: `s${i}` } as SmeltParams);
    out[`smelt:${i}`] = got;
    if (got.material && getMaterial(got.material.id).base === "Fe") out[`smelt-blade:${i}`] = bladeOut(textbookBlade([got.material.id, "1084"], "pattern-welded", "hunter"));
  }
  return out;
}
