import * as E from "../dist/engine/index.js";

function show(title, b) {
  console.log(`\n================ ${title} ================`);
  console.log("Visible log:\n  " + b.log.join("\n  "));
  const a = E.appraise(b);
  console.log("Bench appraisal:", JSON.stringify({ hrc: a.edgeHRC.map((x) => x.toFixed(0)), tough: a.toughness.map((x) => x.toFixed(0)), tcc: a.edgeRetention.map((x) => x.toFixed(0)) }));
  const s = E.startSession(b, "seed1");
  console.log("TRUE:", JSON.stringify({ edge: s.props.edgeHRC.toFixed(1), spine: s.props.spineHRC.toFixed(1), T: s.props.edgeToughness.toFixed(1), spineT: s.props.spineToughness.toFixed(1), tcc: Math.round(s.props.tccMm), bess: Math.round(s.props.bess), mass: Math.round(s.props.massG), warp: s.props.warpMm.toFixed(2) }));
  console.log("Hidden defects:", s.blade.defects.map((d) => `${d.kind}(${d.severity.toFixed(2)})`).join(", ") || "none");
  for (const t of ["shave", "paper", "rope", "pine", "brass", "cardboard", "bone", "nail", "spine", "flex", "soak"]) {
    const r = E.runTest(s, t);
    console.log(`- ${r.testName}: ${r.verdict} [score ${r.score}]`);
    for (const e of r.events.filter((e) => e.revealed.length || ["snap", "chip", "delaminate", "set", "crack", "wander", "skin-through"].includes(e.type)).slice(0, 4))
      console.log(`    · (${e.type}) ${e.message}${e.revealed.length ? "\n      REVEALED: " + e.revealed.join(" | ") : ""}`);
    if (r.destroyed) break;
  }
  console.log("Still hidden:", s.blade.defects.filter((d) => !d.revealed).map((d) => d.kind).join(", ") || "none");
}

show("Good Damascus chef (classic recipe)", E.runRecipe(E.CLASSIC_DAMASCUS, { seed: 11 }));

// Sloppy: dirty no-flux welds, forged cold, no normalise, sharp plunge, water quench 1095-ish, no temper.
let b = E.createBillet({ construction: "pattern-welded", body: [{ materialId: "1095", weight: 1 }, { materialId: "15n20", weight: 1 }], bladeTypeId: "bowie", seed: 3, skill: 0.2 });
b = E.prepBillet(b, { cleanliness: 0.3, atmosphere: "open" });
b = E.forgeWeld(b, { tempC: 1150, seconds: 15, pressure: 0.4 });
b = E.restack(b, { pieces: 2, tempC: 1150, seconds: 15, pressure: 0.4, times: 4 });
b = E.forgeToShape(b, { forgedEdgeMm: 0.7, tempC: 1150, finishTempC: 700, heats: 5 });
b = E.roughGrind(b, { removalMm: 0.2, behindEdgeMm: 0.6, symmetry: 0.6, plungeRadiusMm: 0.3 });
b = E.austenitize(b, { tempC: 900, soakS: 600, atmosphere: "open-forge" });
b = E.quench(b, { medium: "water", agitation: 0, straightEntry: 0.6 });
b = E.finalGrind(b, { behindEdgeMm: 0.3, edgeAngle: 30, coolant: "none", aggression: 0.9 });
b = E.sharpen(b, { grit: 600, strop: false, consistency: 0.5 });
show("Sloppy 1095/15N20 bowie", b);

// Katana: clay-quenched W2
let k = E.createBillet({ construction: "mono", body: [{ materialId: "w2", weight: 1 }], bladeTypeId: "katana", seed: 5, skill: 0.85 });
k = E.prepBillet(k, { cleanliness: 0.9, atmosphere: "flux" });
k = E.forgeToShape(k, { forgedEdgeMm: 2, tempC: 1050, finishTempC: 850, heats: 12 });
k = E.normalize(k, { tempC: 870, cycles: 2, refineCycles: 3 });
k = E.roughGrind(k, { removalMm: 0.6, behindEdgeMm: 1.5, symmetry: 0.95, plungeRadiusMm: 2 });
k = E.austenitize(k, { tempC: 800, soakS: 300, atmosphere: "oven", clay: true });
k = E.quench(k, { medium: "water", agitation: 0.4, interrupted: true, straightEntry: 0.95 });
k = E.temper(k, { tempC: 200, hours: 2, cycles: 2 });
k = E.finalGrind(k, { behindEdgeMm: 0.6, edgeAngle: 36, coolant: "wet", aggression: 0.3 });
k = E.sharpen(k, { grit: 6000, strop: true, consistency: 0.9 });
show("Clay-quenched W2 katana", k);
let s = E.startSession(k, 1); for (const t of ["tatami", "bottle", "mail"]) { const r = E.runTest(s, t); console.log(`- ${r.testName}: ${r.verdict}`); }

// MagnaCut/Ti mix (impossible pairing) and copper in steel
let x = E.createBillet({ construction: "pattern-welded", body: [{ materialId: "magnacut", weight: 1 }, { materialId: "ti-6al4v", weight: 1 }, { materialId: "copper", weight: 0.5 }], bladeTypeId: "edc", seed: 9, skill: 0.6 });
x = E.prepBillet(x, { cleanliness: 0.9, atmosphere: "flux" });
x = E.forgeWeld(x, { tempC: 1250, seconds: 30, pressure: 0.8 });
x = E.forgeToShape(x, { forgedEdgeMm: 1.5, tempC: 1100, finishTempC: 950, heats: 3 });
x = E.austenitize(x, { tempC: 1080, soakS: 1200, atmosphere: "foil" });
x = E.quench(x, { medium: "plate", agitation: 0, straightEntry: 1 });
x = E.temper(x, { tempC: 200, hours: 2, cycles: 2 });
x = E.sharpen(x, { grit: 1000, strop: true, consistency: 0.8 });
show("MagnaCut + titanium + copper", x);
