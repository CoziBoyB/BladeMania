import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../dist/engine/index.js";

test("ten famous blades, half real and half legend, all forge without NaN and repeat exactly", () => {
  assert.equal(E.FAMOUS_BLADES.length, 10);
  assert.equal(E.FAMOUS_BLADES.filter((f) => f.origin === "history").length, 5);
  for (const f of E.FAMOUS_BLADES) {
    const p = E.computeProperties(E.forgeFamous(f.id)), q = E.computeProperties(E.forgeFamous(f.id));
    for (const k of ["edgeHRC", "edgeToughness", "tccMm", "corrosion", "massG"]) {
      assert.ok(Number.isFinite(p[k]), `${f.id}.${k} = ${p[k]}`);
      assert.equal(p[k], q[k]);
    }
    assert.ok(E.getTest(f.trial));
    assert.equal(E.forgeFamous(f.id).defects.length, 0, f.id);
  }
});

test("famous blades behave like their metal", () => {
  const p = Object.fromEntries(E.FAMOUS_BLADES.map((f) => [f.id, E.computeProperties(E.forgeFamous(f.id))]));
  assert.ok(p.vorpal.edgeHRC > 64, "Rex 121 is very hard");
  assert.ok(p.goujian.edgeHRC < 35 && p["tut-dagger"].edgeHRC < 35, "bronze and meteoric iron are soft");
  assert.ok(p.excalibur.edgeToughness > p.vorpal.edgeToughness * 2, "3V is far tougher than Rex 121");
  assert.ok(p.masamune.edgeHRC > p.masamune.spineHRC + 10, "clay quench leaves a soft back");
});

test("difficulty: easier levels are more forgiving and more skilled", () => {
  const D = E.DIFFICULTIES;
  for (let i = 1; i < D.length; i++) { assert.ok(D[i].skill < D[i - 1].skill); assert.ok(D[i].tolerance < D[i - 1].tolerance); assert.ok(D[i].reward > D[i - 1].reward); }
  assert.ok(E.stepQuality(1, "apprentice") > E.stepQuality(1, "legend"));
  assert.equal(E.stepQuality(0, "legend"), 1);
});
