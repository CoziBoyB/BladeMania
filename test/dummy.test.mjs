import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../dist/engine/index.js";

const strike = (bt, mats, attack, zone, power = 1) => E.strikeDummy(E.startSession(E.textbookBlade(mats, "mono", bt), "dummy"), attack, zone, power);

test("gel dummy: harder swings go deeper, axes out-chop kitchen knives", () => {
  for (const z of ["head", "neck", "chest", "belly"]) {
    const lo = strike("chefs", ["1084"], "chop", z, 0.4), hi = strike("chefs", ["1084"], "chop", z, 1);
    assert.ok(hi.depthMm >= lo.depthMm, `${z}: ${hi.depthMm} < ${lo.depthMm}`);
    assert.ok(Number.isFinite(hi.depthMm) && hi.lethality >= 0 && hi.lethality <= 100);
  }
  assert.ok(strike("felling-axe", ["5160"], "chop", "head").depthMm > strike("chefs", ["1084"], "chop", "head").depthMm);
});

test("gel dummy: a small knife slash doesn't cut through the skull; stabs need a point", () => {
  assert.equal(strike("edc", ["aebl"], "slash", "head").boneThrough, false);
  assert.ok(strike("dagger", ["80crv2"], "stab", "belly").depthMm > strike("cleaver", ["1084"], "stab", "belly").depthMm);
});

test("gel dummy is deterministic", () => {
  const a = strike("bowie", ["1095"], "slash", "neck", 0.8), b = strike("bowie", ["1095"], "slash", "neck", 0.8);
  assert.equal(a.depthMm, b.depthMm);
  assert.deepEqual(a.pockets.map((p) => p.id), b.pockets.map((p) => p.id));
});
