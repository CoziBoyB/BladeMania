// Recipes: a whole forging run as data. Idle-game smiths replay recipes on a
// timer; quality emerges from the physics plus each smith's skill and luck.

import {
  anneal, applyFinish, austenitize, createBillet, cryo, finalGrind, forgeToShape, forgeWeld, manipulatePattern,
  normalize, prepBillet, quench, restack, roughGrind, sharpen, temper, wootzCycle, type BilletSpec, type Blade,
} from "./forge.js";

export type RecipeStep =
  | { step: "prep"; args: Parameters<typeof prepBillet>[1] }
  | { step: "forge-weld"; args: Parameters<typeof forgeWeld>[1] }
  | { step: "restack"; args: Parameters<typeof restack>[1] }
  | { step: "pattern"; args: Parameters<typeof manipulatePattern>[1] }
  | { step: "wootz"; args: Parameters<typeof wootzCycle>[1] }
  | { step: "shape"; args: Parameters<typeof forgeToShape>[1] }
  | { step: "normalize"; args: Parameters<typeof normalize>[1] }
  | { step: "anneal"; args: Parameters<typeof anneal>[1] }
  | { step: "rough-grind"; args: Parameters<typeof roughGrind>[1] }
  | { step: "austenitize"; args: Parameters<typeof austenitize>[1] }
  | { step: "quench"; args: Parameters<typeof quench>[1] }
  | { step: "cryo"; args: Parameters<typeof cryo>[1] }
  | { step: "temper"; args: Parameters<typeof temper>[1] }
  | { step: "final-grind"; args: Parameters<typeof finalGrind>[1] }
  | { step: "finish"; args: Parameters<typeof applyFinish>[1] }
  | { step: "sharpen"; args: Parameters<typeof sharpen>[1] };

export interface Recipe {
  name: string;
  billet: BilletSpec;
  steps: RecipeStep[];
}

export function applyStep(b: Blade, s: RecipeStep): Blade {
  switch (s.step) {
    case "prep": return prepBillet(b, s.args);
    case "forge-weld": return forgeWeld(b, s.args);
    case "restack": return restack(b, s.args);
    case "pattern": return manipulatePattern(b, s.args);
    case "wootz": return wootzCycle(b, s.args);
    case "shape": return forgeToShape(b, s.args);
    case "normalize": return normalize(b, s.args);
    case "anneal": return anneal(b, s.args);
    case "rough-grind": return roughGrind(b, s.args);
    case "austenitize": return austenitize(b, s.args);
    case "quench": return quench(b, s.args);
    case "cryo": return cryo(b, s.args);
    case "temper": return temper(b, s.args);
    case "final-grind": return finalGrind(b, s.args);
    case "finish": return applyFinish(b, s.args);
    case "sharpen": return sharpen(b, s.args);
  }
}

/** Run a full recipe. `overrides` lets an idle smith vary seed/skill per run. */
export function runRecipe(recipe: Recipe, overrides: Partial<BilletSpec> = {}): Blade {
  let b = createBillet({ ...recipe.billet, ...overrides });
  for (const s of recipe.steps) b = applyStep(b, s);
  return b;
}

/** A textbook 1084/15N20 Damascus chef knife. */
export const CLASSIC_DAMASCUS: Recipe = {
  name: "Classic 1084/15N20 Damascus",
  billet: { construction: "pattern-welded", body: [{ materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }, { materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }, { materialId: "1084", weight: 1 }], bladeTypeId: "chefs", skill: 0.8 },
  steps: [
    { step: "prep", args: { cleanliness: 0.95, atmosphere: "flux" } },
    { step: "forge-weld", args: { tempC: 1270, seconds: 40, pressure: 0.8 } },
    { step: "restack", args: { pieces: 4, tempC: 1260, seconds: 30, pressure: 0.8, times: 3 } },
    { step: "pattern", args: { kind: "ladder", tempC: 1100, frequency: 7 } },
    { step: "shape", args: { forgedEdgeMm: 1.6, tempC: 1100, finishTempC: 870, heats: 6 } },
    { step: "normalize", args: { tempC: 870, cycles: 1, refineCycles: 2 } },
    { step: "rough-grind", args: { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 0.9, plungeRadiusMm: 3 } },
    { step: "austenitize", args: { tempC: 815, soakS: 300, atmosphere: "oven" } },
    { step: "quench", args: { medium: "fast-oil", agitation: 0.6, straightEntry: 0.95 } },
    { step: "temper", args: { tempC: 200, hours: 2, cycles: 2 } },
    { step: "final-grind", args: { behindEdgeMm: 0.3, edgeAngle: 32, coolant: "wet", aggression: 0.4 } },
    { step: "finish", args: { etchant: "ferric-chloride", etchDepth: 0.7 } },
    { step: "sharpen", args: { grit: 3000, strop: true, consistency: 0.85 } },
  ],
};
