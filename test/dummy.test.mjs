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

const dressed = (bt, attack, zone, outfit) => E.strikeDummy(E.startSession(E.textbookBlade(["5160"], "mono", bt), "dummy"), attack, zone, 1, outfit);

test("gel dummy: every attack works on every zone and outfit", () => {
  for (const a of ["slash", "chop", "stab", "draw", "lunge", "twist"]) for (const z of Object.keys(E.DUMMY_ZONES)) for (const o of Object.keys(E.DUMMY_OUTFITS)) {
    const k = dressed("arming", a, z, o);
    assert.ok(Number.isFinite(k.depthMm) && Number.isFinite(k.bleed), `${a} ${z} ${o}`);
  }
});

test("gel dummy: armour protects, lunges go deeper, a big axe takes a limb and a pocket knife doesn't", () => {
  assert.ok(dressed("arming", "slash", "chest", "mail").depthMm < dressed("arming", "slash", "chest", "bare").depthMm);
  assert.equal(dressed("edc", "slash", "belly", "mail").stoppedByOutfit, true);
  assert.ok(dressed("dagger", "lunge", "thigh", "bare").depthMm > dressed("dagger", "stab", "thigh", "bare").depthMm);
  assert.equal(dressed("felling-axe", "chop", "forearm", "bare").severed, true);
  assert.equal(dressed("edc", "chop", "thigh", "bare").severed, false);
});
