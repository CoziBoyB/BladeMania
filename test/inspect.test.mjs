import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../dist/engine/index.js";

function sloppy(seed) {
  let b = E.createBillet({ construction: "pattern-welded", body: [{ materialId: "1095", weight: 1 }, { materialId: "15n20", weight: 1 }], bladeTypeId: "chefs", seed, skill: 0.3 });
  b = E.prepBillet(b, { cleanliness: 0.3, atmosphere: "open" });
  b = E.forgeWeld(b, { tempC: 1000, seconds: 10, pressure: 0.2 });
  b = E.restack(b, { pieces: 2, tempC: 1000, seconds: 10, pressure: 0.3, folds: [{ alignment: 0.5, tempC: 980 }, { alignment: 0.6, tempC: 950 }, { alignment: 0.4, tempC: 900 }] });
  b = E.forgeToShape(b, { forgedEdgeMm: 0.4, tempC: 700, finishTempC: 650, heats: 3 });
  b = E.roughGrind(b, { removalMm: 0.2, behindEdgeMm: 2.5, symmetry: 0.3, plungeRadiusMm: 0 });
  b = E.austenitize(b, { tempC: 1000, soakS: 1800, atmosphere: "open-forge" });
  b = E.quench(b, { medium: "brine", agitation: 0, straightEntry: 0.3 });
  b = E.finalGrind(b, { behindEdgeMm: 0.3, edgeAngle: 30, coolant: "none", aggression: 1, grind: "flat" });
  b = E.applyFinish(b, { etchant: "ferric-chloride", etchDepth: 0.8 });
  return b;
}

test("sloppy forging leaves visible evidence on the steel, without naming it", () => {
  const b = sloppy("inspect-1");
  const s = E.surfaceSigns(b);
  assert.ok(s.marks.length >= 2, `marks: ${s.marks.length}`);
  assert.ok(s.warpMm > 0.3 && s.bevelSkew > 0.5 && s.patternDrift > 0.2);
  const text = JSON.stringify(s).toLowerCase();
  for (const d of b.defects) assert.ok(!text.includes(d.description.toLowerCase()));
  for (const w of ["crack", "defect", "burnt", "untempered", "delamin", "cold-shut", "weld", "inclusion"]) assert.ok(!text.includes(w), `signs mention '${w}'`);
  for (const m of s.marks) for (const k of ["u", "v", "len", "strength"]) assert.ok(Number.isFinite(m[k]));
  assert.ok(b.defects.every((d) => !d.revealed), "signs never flip revealed");
});

test("clean forging shows no surface evidence", () => {
  let b = E.createBillet({ construction: "mono", body: [{ materialId: "1084", weight: 1 }], bladeTypeId: "hunter", seed: "inspect-2", skill: 0.9 });
  b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 870, heats: 5 });
  b = E.normalize(b, { tempC: 870, cycles: 1, refineCycles: 2 });
  b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  b = E.austenitize(b, { tempC: 815, soakS: 300, atmosphere: "foil" });
  b = E.quench(b, { medium: "fast-oil", agitation: 0.5, straightEntry: 1 });
  b = E.temper(b, { tempC: 200, hours: 2, cycles: 2 });
  const s = E.surfaceSigns(b);
  assert.equal(s.marks.length, 0);
  assert.ok(s.bevelSkew === 0 && s.patternDrift === 0);
});

test("hand folds: crooked folds step the pattern and trap more cold shuts; the log stays action-only", () => {
  let shutsGood = 0, shutsBad = 0, driftBad = 0;
  for (let i = 0; i < 40; i++) {
    const base = E.forgeWeld(E.createBillet({ construction: "pattern-welded", body: [{ materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }], seed: `fold-${i}`, skill: 0.5 }), { tempC: 1260, seconds: 40, pressure: 0.7 });
    const good = E.restack(base, { pieces: 2, tempC: 1250, seconds: 30, pressure: 0.7, folds: Array.from({ length: 5 }, () => ({ alignment: 1, tempC: 1250 })) });
    const bad = E.restack(base, { pieces: 2, tempC: 1250, seconds: 30, pressure: 0.7, folds: Array.from({ length: 5 }, () => ({ alignment: 0.45, tempC: 1250, cutOffset: 0.2 })) });
    assert.equal(E.totalLayers(good), 64);
    const load = (b) => b.defects.filter((d) => d.kind === "cold-shut").reduce((a, d) => a + d.severity * d.flawMm, 0);
    shutsGood += load(good);
    shutsBad += load(bad);
    driftBad += bad.pattern.drift ?? 0;
    assert.equal(good.pattern.drift ?? 0, 0);
    assert.ok(!bad.log.join(" ").toLowerCase().includes("shut"));
  }
  assert.ok(shutsBad > shutsGood * 2.5, `good ${shutsGood.toFixed(1)} bad ${shutsBad.toFixed(1)}`);
  assert.ok(driftBad / 40 > 0.5);
});
