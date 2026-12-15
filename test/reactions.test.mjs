import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../dist/engine/index.js";

const BANNED = ["crack", "defect", "burnt", "untempered", "delamin", "slag trapped", "dirty", "inclusion"];

test("smelting mixes by mass and burns off elements in Ellingham order", () => {
  const charge = [{ materialId: "1084", kg: 1 }, { materialId: "nickel", kg: 0.1 }];
  const sealed = E.smelt(charge, { tempC: 1600, minutes: 30, crucible: "clay", cover: "argon", seed: 1, skill: 1 });
  assert.ok(sealed.material, "it melts");
  assert.equal(sealed.material.base, "Fe");
  assert.ok(Math.abs((sealed.assay.Ni ?? 0) - 9.1) < 0.6, `Ni ≈ 9%: ${sealed.assay.Ni}`);
  const open = E.smelt(charge, { tempC: 1600, minutes: 90, crucible: "clay", cover: "open", seed: 1, skill: 1 });
  const lossFrac = (el) => 1 - (open.assay[el] ?? 0) / (open.chargeComp[el] ?? 1);
  assert.ok(lossFrac("Si") > lossFrac("Mn") * 0.9, "Si goes before Mn");
  assert.ok(lossFrac("Mn") > lossFrac("Ni"), "Mn burns, Ni doesn't");
  assert.ok((open.assay.Ni ?? 0) >= (open.chargeComp.Ni ?? 0) - 0.05, "nickel never oxidises");
  assert.ok((open.assay.C ?? 0) < (sealed.assay.C ?? 0), "carbon boils off in open air");
});

test("zinc boils out of brass; carbon-free iron + charcoal becomes crucible steel", () => {
  const brass = E.smelt([{ materialId: "brass", kg: 1 }], { tempC: 1050, minutes: 30, crucible: "clay", cover: "open", seed: 2 });
  assert.ok(brass.material && brass.material.base === "Cu");
  assert.ok((brass.assay.Zn ?? 0) < 25, `Zn lost: ${brass.assay.Zn}`);
  const wootz = E.smelt([{ materialId: "pureiron", kg: 1 }], { tempC: 1580, minutes: 90, crucible: "clay", cover: "glass-flux", charcoalKg: 0.03, seed: 3 });
  assert.ok((wootz.assay.C ?? 0) > 1.0, `carburised: ${wootz.assay.C}`);
  assert.ok(E.recommendHeatTreat(wootz.material.id).austenitizeC > 0, "now hardenable");
  const cold = E.smelt([{ materialId: "1084", kg: 1 }], { tempC: 1100, minutes: 60, crucible: "clay", cover: "open", seed: 4 });
  assert.equal(cold.material, null, "steel doesn't melt at 1100 °C");
});

test("a rushed open-air melt leaves hidden slag that only the test grounds reveal", () => {
  const res = E.smelt([{ materialId: "1084", kg: 1 }, { materialId: "52100", kg: 1 }], { tempC: 1650, minutes: 4, crucible: "clay", cover: "open", seed: 5, skill: 0.1 });
  assert.ok(res.material.castSlag > 0.12, `slag ${res.material.castSlag}`);
  const text = JSON.stringify(res.log).toLowerCase();
  for (const w of BANNED) assert.ok(!text.includes(w), `smelt log mentions '${w}'`);
  let b = E.createBillet({ construction: "mono", body: [{ materialId: res.material.id, weight: 1 }], bladeTypeId: "hunter", seed: 1, skill: 0.5 });
  const d = b.defects.find((x) => x.kind === "inclusions");
  assert.ok(d && !d.revealed, "planted, hidden");
  b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 870, heats: 3 });
  assert.ok(b.defects.some((x) => x.kind === "inclusions" && x.stage === "smelt"), "survives forging");
  const bench = JSON.stringify({ log: b.log, a: E.appraise(b) }).toLowerCase();
  assert.ok(!bench.includes(d.description.toLowerCase()));
  const s = E.startSession(b, 1);
  E.runTest(s, "teardown");
  assert.ok(E.revealedDefects(s).some((x) => x.kind === "inclusions"), "teardown finds it");
});

test("combo analysis reasons about every interface", () => {
  const classic = E.analyzeCombo(["1084", "15n20"]);
  assert.equal(classic.method, "forge-weld");
  assert.ok(classic.etchContrast > 0.3, "1084/15N20 etches high contrast");
  assert.ok(classic.window.max > 1200 && classic.window.min >= 1120);
  const ti = E.analyzeCombo(["1084", "ti-cp"]);
  assert.ok(ti.intermetallic > 0.5 && ti.needsInert);
  const cu = E.analyzeCombo(["1084", "copper", "15n20"]);
  assert.ok(cu.liquidPhaseC !== null && cu.delaminationRisk > classic.delaminationRisk);
  assert.equal(E.comboKey(["15n20", "1084", "15n20"]), E.comboKey(["1084", "15n20"]));
  const rng = new E.Rng(77);
  for (let i = 0; i < 150; i++) {
    const ids = Array.from({ length: 2 + Math.floor(rng.next() * 3) }, () => rng.pick(E.MATERIALS).id);
    const c = E.analyzeCombo(ids);
    for (const [k, v] of Object.entries(c)) if (typeof v === "number") assert.ok(Number.isFinite(v), `${ids}: ${k}=${v}`);
    assert.ok(c.name.length > 3);
  }
  assert.ok(E.comboSpace(82, 4) > 1_800_000);
});

test("predicted combo appraisal is blind to defects", () => {
  const a = E.predictCombo(["1084", "copper"], "pattern-welded", "chefs");
  for (const v of [...a.edgeHRC, ...a.toughness]) assert.ok(Number.isFinite(v));
  assert.ok(!JSON.stringify(a).toLowerCase().includes("embrittle"));
});

test("thermal physics: incandescence, air cooling and quench curves", () => {
  assert.ok(E.incandescence(500).luminance < 0.002, "barely visible at 500 °C");
  const red = E.incandescence(800), yellow = E.incandescence(1200);
  assert.ok(red.rgb[1] < yellow.rgb[1] && red.rgb[2] <= yellow.rgb[2], "hotter = whiter");
  assert.ok(yellow.luminance > 50 * red.luminance);
  const rate = E.airCoolingRate(1100, 6);
  assert.ok(rate > 6 && rate < 30, `6 mm bar at 1100 °C cools ${rate.toFixed(1)} °C/s`);
  assert.ok(E.coolInAir(1100, 3, 10) < E.coolInAir(1100, 8, 10), "thin bars cool faster");
  assert.ok(E.heatInForge(25, 6, 60, 1300) > 700, "a minute in the fire");
  const w = E.quenchCurve({ medium: "water", agitation: 0.5, edgeMm: 1, spineMm: 5, startC: 820 });
  const o = E.quenchCurve({ medium: "canola", agitation: 0.5, edgeMm: 1, spineMm: 5, startC: 820 });
  const a = E.quenchCurve({ medium: "air", agitation: 0, edgeMm: 1, spineMm: 5, startC: 820 });
  assert.ok(w.spineNoseS < o.spineNoseS && o.spineNoseS < a.spineNoseS, "water < oil < air");
  assert.ok(w.edgeNoseS < w.spineNoseS, "edge beats spine");
  assert.ok(o.stage.includes("vapour") && o.stage.includes("boiling"), "boiling stages");
});

test("touch-forge heat log: hammering cold raises crack odds", () => {
  let cold = 0, hot = 0;
  for (let i = 0; i < 60; i++) {
    const b0 = E.createBillet({ construction: "mono", body: [{ materialId: "1095", weight: 1 }], bladeTypeId: "bowie", seed: i, skill: 0.3 });
    const c = E.forgeToShape(b0, { forgedEdgeMm: 1.5, tempC: 0, finishTempC: 0, heats: 0, heatLog: [1100, 620, 600, 640] });
    const h = E.forgeToShape(b0, { forgedEdgeMm: 1.5, tempC: 0, finishTempC: 0, heats: 0, heatLog: [1100, 1080, 1050, 900] });
    cold += c.defects.some((d) => d.kind === "forging-crack") ? 1 : 0;
    hot += h.defects.some((d) => d.kind === "forging-crack") ? 1 : 0;
    assert.ok(!JSON.stringify(c.log).toLowerCase().includes("crack"));
  }
  assert.ok(cold > hot + 10, `cold ${cold} vs hot ${hot}`);
});
