// Forge a mono-steel 4 mm hunter from each steel using the engine's own recommended
// heat treatment, then print the resulting properties next to research anchors.
import * as E from "../dist/engine/index.js";

const steels = process.argv.slice(2).length ? process.argv.slice(2) : [
  "1084", "1095", "w2", "26c3", "15n20", "5160", "52100", "80crv2", "o1", "white2", "blue2", "bluesuper",
  "aebl", "14c28n", "nitrov", "440c", "154cm", "vg10", "s30v", "s35vn", "s90v", "m390", "magnacut", "lc200n", "vanax",
  "a2", "d2", "m2", "3v", "4v", "10v", "k390", "rex121", "maxamet", "zdp189", "wootz",
];
const rows = [];
for (const id of steels) {
  const rec = E.recommendHeatTreat(id);
  let b = E.createBillet({ construction: "mono", body: [{ materialId: id, weight: 1 }], bladeTypeId: "hunter", seed: 7, skill: 1 });
  b = E.prepBillet(b, { cleanliness: 1, atmosphere: "flux" });
  b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 870, heats: 4 });
  b = E.normalize(b, { tempC: rec.normalizeC || 870, cycles: 1, refineCycles: 2 });
  b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  if (rec.austenitizeC) {
    b = E.austenitize(b, { tempC: rec.austenitizeC, soakS: rec.soakMin * 60, atmosphere: "foil" });
    b = E.quench(b, { medium: rec.quench, agitation: 0.5, straightEntry: 1 });
    if (rec.cryo) b = E.cryo(b, { tempC: -78, delayHours: 0 });
    b = E.temper(b, { tempC: rec.temperC, hours: 2, cycles: rec.temperCycles });
  }
  b = E.finalGrind(b, { behindEdgeMm: 0.4, edgeAngle: 30, coolant: "wet", aggression: 0.2 });
  b = E.sharpen(b, { grit: 1000, strop: true, consistency: 1 });
  const p = E.computeProperties(b);
  const z = E.zoneState(b, b.phases[0], "edge");
  rows.push({
    steel: id, Ta: rec.austenitizeC, q: rec.quench, T: rec.temperC, Csol: (z.sol.C ?? 0).toFixed(2),
    RA: (z.retainedAustenite * 100).toFixed(0) + "%", HRC: p.edgeHRC.toFixed(1), spine: p.spineHRC.toFixed(1),
    tough: p.edgeToughness.toFixed(1), TCC30: Math.round(p.tccMm), carb: p.carbideVol.toFixed(1), csize: p.carbideSizeUm.toFixed(1),
    corr: p.corrosion.toFixed(1), bess: Math.round(p.bess), defects: b.defects.map((d) => d.kind).join(","),
  });
}
console.table(rows);
