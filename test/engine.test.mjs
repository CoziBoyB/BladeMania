import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../dist/engine/index.js";

test("every material has sane chemistry and physical constants", () => {
  for (const m of E.MATERIALS) {
    const sum = Object.entries(m.comp).filter(([k]) => k !== "Fe").reduce((s, [, v]) => s + v, 0);
    assert.ok(sum <= 100.01, `${m.id} composition sums to ${sum}`);
    assert.ok(E.density(m) > 2 && E.density(m) < 20, `${m.id} density`);
    assert.ok(Number.isFinite(E.solidusC(m)), `${m.id} solidus`);
  }
});

test("KSN edge-retention regression is reproduced exactly", () => {
  const none = { M3C: 0, CrC: 0, MC: 0, M6C: 0, MN: 0, CrN: 0, total: 0, sizeUm: 0.3 };
  assert.equal(Math.round(E.catraTcc(60, 30, none)), -157 + 15.8 * 60 - 17.8 * 30);
  assert.equal(Math.round(E.catraTcc(60, 30, { ...none, MC: 10 })), Math.round(-157 + 948 - 534 + 262));
});

test("joining physics: classic, stainless, titanium and copper pairings", () => {
  const j = E.analyzeJoin(E.getMaterial("1084"), E.getMaterial("15n20"));
  assert.equal(j.method, "forge-weld");
  assert.ok(j.window.max > 1260 && j.window.max < 1340, `1084/15N20 weld max ${j.window.max}`);
  assert.ok(!j.needsInert);
  assert.ok(E.analyzeJoin(E.getMaterial("aebl"), E.getMaterial("304")).needsInert, "stainless needs a can");
  assert.ok(E.analyzeJoin(E.getMaterial("1095"), E.getMaterial("ti-cp")).intermetallic > 0.8, "Fe–Ti intermetallic");
  assert.ok(E.analyzeJoin(E.getMaterial("1095"), E.getMaterial("copper")).liquidPhaseC === 1083, "copper melts below weld heat");
  assert.equal(E.analyzeJoin(E.getMaterial("copper"), E.getMaterial("silver")).liquidPhaseC, 779, "Cu–Ag eutectic");
  assert.equal(E.analyzeJoin(E.getMaterial("1084"), E.getMaterial("zirconia")).method, "impossible");
});

test("recommended heat treatments come out of the chemistry sensibly", () => {
  const r1084 = E.recommendHeatTreat("1084");
  assert.ok(r1084.austenitizeC >= 780 && r1084.austenitizeC <= 840, `1084 ${r1084.austenitizeC}`);
  assert.ok(["canola", "slow-oil", "medium-oil", "fast-oil"].includes(r1084.quench));
  const aebl = E.recommendHeatTreat("aebl");
  assert.ok(aebl.austenitizeC > 1000, `AEB-L ${aebl.austenitizeC}`);
  assert.ok(["air", "forced-air", "plate"].includes(aebl.quench));
  assert.ok(E.recommendHeatTreat("d2").quench === "air", "D2 air hardens");
  assert.equal(E.recommendHeatTreat("copper").austenitizeC, 0);
});

test("textbook Damascus recipe: hard, tough, no hidden defects", () => {
  const b = E.runRecipe(E.CLASSIC_DAMASCUS, { seed: 11 });
  const p = E.computeProperties(b);
  assert.ok(p.edgeHRC > 59 && p.edgeHRC < 63.5, `HRC ${p.edgeHRC}`);
  assert.ok(p.edgeToughness > 20, `toughness ${p.edgeToughness}`);
  assert.equal(b.defects.length, 0, b.defects.map((d) => d.kind).join());
  const s = E.startSession(b, 1);
  assert.equal(s.blade.defects.length, 0);
});

test("hidden defects never leak into the forge log or bench appraisal", () => {
  let b = E.createBillet({ construction: "pattern-welded", body: [{ materialId: "1095", weight: 1 }, { materialId: "15n20", weight: 1 }], bladeTypeId: "bowie", seed: 3, skill: 0.1 });
  b = E.prepBillet(b, { cleanliness: 0.2, atmosphere: "open" });
  b = E.forgeWeld(b, { tempC: 1100, seconds: 10, pressure: 0.3 });
  b = E.forgeToShape(b, { forgedEdgeMm: 0.6, tempC: 1150, finishTempC: 650, heats: 4 });
  b = E.roughGrind(b, { removalMm: 0.1, behindEdgeMm: 0.5, symmetry: 0.5, plungeRadiusMm: 0.2 });
  b = E.austenitize(b, { tempC: 920, soakS: 900, atmosphere: "open-forge" });
  b = E.quench(b, { medium: "brine", agitation: 0, straightEntry: 0.5 });
  assert.ok(b.defects.length > 0, "sloppy work plants defects");
  const text = JSON.stringify({ log: b.log, appraisal: E.appraise(b) });
  for (const d of b.defects) {
    assert.ok(!text.includes(d.description), `leaked: ${d.kind}`);
    assert.equal(d.revealed, false);
  }
  for (const word of ["crack", "defect", "burnt", "untempered", "delamin"]) assert.ok(!text.toLowerCase().includes(word), `log mentions '${word}'`);
});

test("defects surface only at the test grounds, and teardown reveals everything", () => {
  let b = E.createBillet({ construction: "mono", body: [{ materialId: "1095", weight: 1 }], bladeTypeId: "hunter", seed: 4, skill: 0.5 });
  b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 850, heats: 4 });
  b = E.normalize(b, { tempC: 870, cycles: 1 });
  b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  b = E.austenitize(b, { tempC: 805, soakS: 300, atmosphere: "foil" });
  b = E.quench(b, { medium: "fast-oil", agitation: 0.5, straightEntry: 1 });
  // never tempered!
  b = E.sharpen(b, { grit: 1000, strop: true, consistency: 1 });
  const s = E.startSession(b, 2);
  const untempered = s.blade.defects.find((d) => d.kind === "untempered");
  assert.ok(untempered && !untempered.revealed, "untempered is diagnosed but hidden");
  for (const t of ["bone", "nail"]) E.runTest(s, t);
  if (!untempered.revealed) E.runTest(s, "spine");
  const s2 = E.startSession(b, 3);
  E.runTest(s2, "teardown");
  assert.ok(s2.blade.defects.every((d) => d.revealed));
  assert.ok(s2.destroyed);
});

test("untempered steel chips far more than tempered steel", () => {
  const make = (tempered) => {
    let b = E.createBillet({ construction: "mono", body: [{ materialId: "1084", weight: 1 }], bladeTypeId: "chefs", seed: 8, skill: 1 });
    b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 850, heats: 4 });
    b = E.normalize(b, { tempC: 870, cycles: 1, refineCycles: 2 });
    b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
    b = E.austenitize(b, { tempC: 815, soakS: 300, atmosphere: "foil" });
    b = E.quench(b, { medium: "medium-oil", agitation: 0.5, straightEntry: 1 });
    if (tempered) b = E.temper(b, { tempC: 200, hours: 2, cycles: 2 });
    b = E.finalGrind(b, { behindEdgeMm: 0.25, edgeAngle: 28, coolant: "wet", aggression: 0.2 });
    return E.computeProperties(b);
  };
  const hard = make(false), good = make(true);
  assert.ok(hard.edgeToughness < good.edgeToughness * 0.5, `${hard.edgeToughness} vs ${good.edgeToughness}`);
});

test("deterministic: same seed, same blade, same test results", () => {
  const a = E.runRecipe(E.CLASSIC_DAMASCUS, { seed: 99 });
  const b = E.runRecipe(E.CLASSIC_DAMASCUS, { seed: 99 });
  const ra = E.runTest(E.startSession(a, 5), "rope");
  const rb = E.runTest(E.startSession(b, 5), "rope");
  assert.deepEqual(ra.events, rb.events);
});

test("no limits: random combinations of ANY materials run the whole pipeline", () => {
  const rng = new E.Rng(1234);
  const constructions = ["mono", "pattern-welded", "san-mai", "warikomi", "canister", "mokume"];
  for (let i = 0; i < 120; i++) {
    const n = 1 + Math.floor(rng.next() * 6);
    const body = Array.from({ length: n }, () => ({ materialId: rng.pick(E.MATERIALS).id, weight: 0.2 + rng.next() }));
    const core = [{ materialId: rng.pick(E.MATERIALS).id, weight: 1 }];
    let b = E.createBillet({ construction: rng.pick(constructions), body, core, bladeTypeId: rng.pick(E.BLADE_TYPES).id, seed: i, skill: rng.next() });
    b = E.prepBillet(b, { cleanliness: rng.next(), atmosphere: rng.pick(["open", "flux", "canister", "inert"]) });
    b = E.forgeWeld(b, { tempC: 700 + rng.next() * 700, seconds: 30, pressure: rng.next() });
    b = E.restack(b, { pieces: 2 + Math.floor(rng.next() * 4), tempC: 1000 + rng.next() * 300, seconds: 20, pressure: 0.7 });
    b = E.manipulatePattern(b, { kind: rng.pick(Object.keys(E.PATTERNS)), tempC: 900 + rng.next() * 300 });
    b = E.forgeToShape(b, { forgedEdgeMm: 0.4 + rng.next() * 2, tempC: 800 + rng.next() * 400, finishTempC: 750 + rng.next() * 200, heats: 3 });
    b = E.normalize(b, { tempC: 800 + rng.next() * 200, cycles: 1 });
    b = E.roughGrind(b, { removalMm: rng.next(), behindEdgeMm: 0.5 + rng.next(), symmetry: rng.next(), plungeRadiusMm: rng.next() * 3 });
    b = E.austenitize(b, { tempC: 700 + rng.next() * 500, soakS: 60 + rng.next() * 1800, atmosphere: rng.pick(["open-forge", "oven", "foil", "salt"]), clay: rng.chance(0.2) });
    b = E.quench(b, { medium: rng.pick(Object.keys(E.QUENCH_MEDIA)), agitation: rng.next(), straightEntry: rng.next(), interrupted: rng.chance(0.3) });
    if (rng.chance(0.5)) b = E.cryo(b, { tempC: rng.pick([-78, -196]), delayHours: rng.next() * 10 });
    if (rng.chance(0.8)) b = E.temper(b, { tempC: 100 + rng.next() * 550, hours: 2, cycles: 1 + Math.floor(rng.next() * 3) });
    b = E.finalGrind(b, { behindEdgeMm: 0.1 + rng.next(), edgeAngle: 15 + rng.next() * 40, coolant: rng.pick(["none", "dunk", "wet"]), aggression: rng.next() });
    b = E.applyFinish(b, { etchant: rng.pick(["none", "ferric-chloride", "coffee"]), etchDepth: rng.next(), anodizeV: rng.chance(0.3) ? 60 : null });
    b = E.sharpen(b, { grit: rng.pick([220, 600, 1000, 3000, 8000]), strop: rng.chance(0.5), consistency: rng.next() });
    const p = E.computeProperties(b);
    for (const [k, v] of Object.entries(p)) if (typeof v === "number") assert.ok(Number.isFinite(v), `combo ${i}: ${k} = ${v}`);
    const s = E.startSession(b, i);
    for (const t of ["paper", "rope", "pine", "flex", "soak"]) E.runTest(s, t);
    for (const l of [0.1, 0.5, 0.9]) for (const m of b.phases) E.layerColor(m.materialId, b.finish), E.patternCoord(b.pattern, l, l);
  }
});
