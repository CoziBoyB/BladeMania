// Test-ground targets and test presets. Fracture energies (Gc) are tagged U
// in the research (balancing values within published orders of magnitude);
// wood hardness follows the cited Janka table; abrasiveness is relative to
// the CATRA test card (5 % silica) = 1.0 per mm of cut.

export interface Target {
  id: string;
  name: string;
  /** Fracture/cutting energy kJ/m². */
  gc: number;
  /** Thickness to cut through (mm). */
  thicknessMm: number;
  /** Edge length engaged per cut (mm). */
  engagedMm: number;
  /** Abrasiveness per mm cut, relative to the CATRA silica card = 1. */
  abrasive: number;
  /** Contact hardness (HV) the edge presses against. */
  hv: number;
  /** Chance per cut of hitting something hard (bone fleck, knot, grit). */
  hardHitChance: number;
  hardHitHv: number;
  /** Extra resistance from wedging/friction on thick stock (per mm behind edge). */
  wedge: number;
  /** Needs a fine apex to bite at all (tomato skin, hair). */
  needsBiteUm?: number;
}

export const TARGETS: Target[] = [
  { id: "hair", name: "Arm hair", gc: 0.05, thicknessMm: 0.08, engagedMm: 20, abrasive: 0.01, hv: 15, hardHitChance: 0, hardHitHv: 0, wedge: 0, needsBiteUm: 0.45 },
  { id: "paper", name: "Printer paper", gc: 0.4, thicknessMm: 0.1, engagedMm: 60, abrasive: 0.12, hv: 15, hardHitChance: 0, hardHitHv: 0, wedge: 0, needsBiteUm: 2.0 },
  { id: "tomato", name: "Tomato", gc: 0.3, thicknessMm: 60, engagedMm: 40, abrasive: 0.02, hv: 2, hardHitChance: 0, hardHitHv: 0, wedge: 0.1, needsBiteUm: 1.6 },
  { id: "catra-card", name: "CATRA silica card", gc: 1.0, thicknessMm: 10, engagedMm: 40, abrasive: 1.0, hv: 40, hardHitChance: 0.02, hardHitHv: 1100, wedge: 0.2 },
  { id: "cardboard", name: "Corrugated cardboard", gc: 1.5, thicknessMm: 4, engagedMm: 80, abrasive: 0.12, hv: 30, hardHitChance: 0.03, hardHitHv: 1100, wedge: 0.1 },
  { id: "manila", name: "1\" manila rope", gc: 3.5, thicknessMm: 25, engagedMm: 30, abrasive: 0.05, hv: 30, hardHitChance: 0.05, hardHitHv: 1100, wedge: 0.4 },
  { id: "nylon", name: "Nylon rope", gc: 14, thicknessMm: 20, engagedMm: 25, abrasive: 0.05, hv: 12, hardHitChance: 0, hardHitHv: 0, wedge: 0.6 },
  { id: "leather", name: "Veg-tan leather 4 mm", gc: 15, thicknessMm: 4, engagedMm: 60, abrasive: 0.1, hv: 20, hardHitChance: 0, hardHitHv: 0, wedge: 0.3 },
  { id: "rawhide", name: "Rawhide", gc: 25, thicknessMm: 5, engagedMm: 50, abrasive: 0.1, hv: 25, hardHitChance: 0, hardHitHv: 0, wedge: 0.5 },
  { id: "meat", name: "Raw beef", gc: 1.2, thicknessMm: 40, engagedMm: 100, abrasive: 0.02, hv: 3, hardHitChance: 0.02, hardHitHv: 60, wedge: 0.2 },
  { id: "fish", name: "Whole fish", gc: 1.2, thicknessMm: 40, engagedMm: 80, abrasive: 0.03, hv: 3, hardHitChance: 0.1, hardHitHv: 45, wedge: 0.15 },
  { id: "bone", name: "Beef bone", gc: 2.5, thicknessMm: 30, engagedMm: 40, abrasive: 0.15, hv: 50, hardHitChance: 0.4, hardHitHv: 65, wedge: 1.2 },
  { id: "pine", name: "Pine 2×4 (cross-grain)", gc: 12, thicknessMm: 89, engagedMm: 38, abrasive: 0.03, hv: 4, hardHitChance: 0.12, hardHitHv: 25, wedge: 1.0 },
  { id: "oak", name: "White oak (cross-grain)", gc: 20, thicknessMm: 89, engagedMm: 38, abrasive: 0.05, hv: 9, hardHitChance: 0.1, hardHitHv: 30, wedge: 1.2 },
  { id: "bamboo", name: "Green bamboo", gc: 15, thicknessMm: 40, engagedMm: 40, abrasive: 0.2, hv: 9, hardHitChance: 0.15, hardHitHv: 1100, wedge: 0.8 },
  // Ballistic-gel dummy (see testgrounds.strikeDummy). Gel/skin Gc are effective values that include
  // face friction (G); bone follows the beef-bone target, as a stand-in for a Synbone-style skull plate.
  { id: "gel", name: "Ballistic gel (10%)", gc: 2, thicknessMm: 60, engagedMm: 100, abrasive: 0.01, hv: 1, hardHitChance: 0, hardHitHv: 0, wedge: 0.3 },
  { id: "skin-sim", name: "Skin simulant", gc: 5, thicknessMm: 2, engagedMm: 100, abrasive: 0.02, hv: 2, hardHitChance: 0, hardHitHv: 0, wedge: 0.1 },
  { id: "synbone", name: "Synthetic bone", gc: 12, thicknessMm: 6, engagedMm: 40, abrasive: 0.15, hv: 50, hardHitChance: 0.3, hardHitHv: 65, wedge: 1.2 },
  { id: "linen", name: "Quilted linen", gc: 9, thicknessMm: 12, engagedMm: 80, abrasive: 0.06, hv: 6, hardHitChance: 0, hardHitHv: 0, wedge: 0.4 },
  { id: "tatami", name: "Soaked tatami mat", gc: 4, thicknessMm: 100, engagedMm: 110, abrasive: 0.02, hv: 3, hardHitChance: 0.02, hardHitHv: 30, wedge: 0.5 },
  { id: "bottle", name: "Water bottle", gc: 3, thicknessMm: 65, engagedMm: 70, abrasive: 0.02, hv: 8, hardHitChance: 0, hardHitHv: 0, wedge: 0.2 },
  { id: "copper-wire", name: "4 mm copper wire", gc: 60, thicknessMm: 4, engagedMm: 4, abrasive: 0.05, hv: 50, hardHitChance: 0, hardHitHv: 0, wedge: 0.4 },
  { id: "brass-rod", name: "Brass rod (ABS edge test)", gc: 400, thicknessMm: 6, engagedMm: 6, abrasive: 0.05, hv: 120, hardHitChance: 0, hardHitHv: 0, wedge: 2 },
  { id: "nail", name: "Steel nail", gc: 150, thicknessMm: 3.5, engagedMm: 3.5, abrasive: 0.1, hv: 170, hardHitChance: 0, hardHitHv: 0, wedge: 1.5 },
  { id: "sheet-steel", name: "1 mm sheet steel", gc: 120, thicknessMm: 1, engagedMm: 40, abrasive: 0.1, hv: 150, hardHitChance: 0, hardHitHv: 0, wedge: 1.0 },
  { id: "chainmail", name: "Riveted chain mail", gc: 200, thicknessMm: 3, engagedMm: 30, abrasive: 0.1, hv: 200, hardHitChance: 0.5, hardHitHv: 220, wedge: 1.5 },
  { id: "armor", name: "2 mm armour plate", gc: 400, thicknessMm: 2, engagedMm: 40, abrasive: 0.1, hv: 350, hardHitChance: 0, hardHitHv: 0, wedge: 2.0 },
  { id: "granite", name: "Granite rock", gc: 2000, thicknessMm: 50, engagedMm: 20, abrasive: 6, hv: 900, hardHitChance: 1, hardHitHv: 1100, wedge: 3 },
];

export type TestMode = "slice" | "push" | "chop" | "shave" | "flex" | "pry" | "spine-whack" | "soak" | "teardown";

export interface TestDef {
  id: string;
  name: string;
  mode: TestMode;
  targetId?: string;
  reps: number;
  description: string;
}

export const TESTS: TestDef[] = [
  { id: "shave", name: "Shave arm hair", mode: "shave", targetId: "hair", reps: 3, description: "Does it shave? A razor apex test." },
  { id: "paper", name: "Paper slice", mode: "slice", targetId: "paper", reps: 10, description: "Clean, silent slices mean a crisp apex." },
  { id: "tomato", name: "Tomato skin", mode: "push", targetId: "tomato", reps: 5, description: "Bite without sawing." },
  { id: "catra", name: "CATRA card test", mode: "slice", targetId: "catra-card", reps: 60, description: "60 strokes through silica card — the lab edge-retention test." },
  { id: "cardboard", name: "Cardboard breakdown", mode: "slice", targetId: "cardboard", reps: 150, description: "Abrasive, everyday wear." },
  { id: "rope", name: "1\" manila rope cuts", mode: "chop", targetId: "manila", reps: 20, description: "BladeSports-style rope: sharpness and abrasion." },
  { id: "nylon", name: "Nylon rope", mode: "slice", targetId: "nylon", reps: 20, description: "Tough, slippery fibres." },
  { id: "leather", name: "Leather strips", mode: "slice", targetId: "leather", reps: 30, description: "Slicing heavy leather." },
  { id: "rawhide", name: "Rawhide", mode: "slice", targetId: "rawhide", reps: 15, description: "Very tough, fibrous." },
  { id: "butcher", name: "Butchery (meat)", mode: "slice", targetId: "meat", reps: 80, description: "Long slicing session." },
  { id: "fish", name: "Fish filleting", mode: "slice", targetId: "fish", reps: 30, description: "Thin bones nick fine edges." },
  { id: "bone", name: "Bone split", mode: "chop", targetId: "bone", reps: 10, description: "Impact into hard, abrasive bone." },
  { id: "pine", name: "Pine 2×4 chop", mode: "chop", targetId: "pine", reps: 20, description: "Chop through a 2×4 (ABS test chops it twice)." },
  { id: "oak", name: "Oak chop", mode: "chop", targetId: "oak", reps: 20, description: "Dense hardwood." },
  { id: "bamboo", name: "Bamboo", mode: "chop", targetId: "bamboo", reps: 20, description: "Silica-laden and springy." },
  { id: "tatami", name: "Tameshigiri (tatami)", mode: "chop", targetId: "tatami", reps: 10, description: "Clean cuts through rolled mats — swords." },
  { id: "dummy-slash", name: "Gel dummy: slash", mode: "slice", targetId: "gel", reps: 1, description: "Slash the ballistic-gel dummy." },
  { id: "dummy-chop", name: "Gel dummy: chop", mode: "chop", targetId: "gel", reps: 1, description: "Chop into the ballistic-gel dummy." },
  { id: "dummy-stab", name: "Gel dummy: stab", mode: "push", targetId: "gel", reps: 1, description: "Stab the ballistic-gel dummy." },
  { id: "dummy-draw", name: "Gel dummy: draw cut", mode: "slice", targetId: "gel", reps: 1, description: "Press and pull through the gel." },
  { id: "dummy-lunge", name: "Gel dummy: lunge", mode: "push", targetId: "gel", reps: 1, description: "Two-handed thrust with body weight." },
  { id: "dummy-twist", name: "Gel dummy: stab and twist", mode: "push", targetId: "gel", reps: 1, description: "Stab, then wrench the blade." },
  { id: "bottle", name: "Water bottle", mode: "chop", targetId: "bottle", reps: 10, description: "Free-hanging bottle cut." },
  { id: "copper", name: "Copper wire", mode: "chop", targetId: "copper-wire", reps: 5, description: "Soft metal — edge deformation." },
  { id: "brass", name: "Brass rod edge flex (ABS)", mode: "push", targetId: "brass-rod", reps: 3, description: "Edge should flex and return — not chip, not stay bent." },
  { id: "nail", name: "Nail chop", mode: "chop", targetId: "nail", reps: 3, description: "Abuse test." },
  { id: "sheet", name: "Sheet steel chop", mode: "chop", targetId: "sheet-steel", reps: 5, description: "Abuse test." },
  { id: "mail", name: "Chain mail", mode: "chop", targetId: "chainmail", reps: 5, description: "Armour — test for swords and axes." },
  { id: "armor", name: "Armour plate", mode: "chop", targetId: "armor", reps: 3, description: "Hardened plate." },
  { id: "granite", name: "Granite", mode: "chop", targetId: "granite", reps: 1, description: "Why would you do that." },
  { id: "spine", name: "Spine whack", mode: "spine-whack", reps: 3, description: "Slap the spine on a steel table — impact toughness." },
  { id: "pry", name: "Pry test", mode: "pry", reps: 3, description: "Lever the tip sideways out of wood." },
  { id: "flex", name: "90° flex in a vise (ABS)", mode: "flex", reps: 1, description: "Bend to 90°: must not break. Needs a soft spine." },
  { id: "soak", name: "Salt water, 48 h", mode: "soak", reps: 1, description: "Corrosion: rust, pitting, and anything hiding in the welds." },
  { id: "teardown", name: "Destructive teardown", mode: "teardown", reps: 1, description: "Break the blade, etch the cross-section — reveals everything. Destroys the blade." },
];

export const ABS_JOURNEYMAN = ["rope", "pine", "shave", "brass", "flex"];

export const getTarget = (id: string) => {
  const t = TARGETS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown target '${id}'`);
  return t;
};
export const getTest = (id: string) => {
  const t = TESTS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown test '${id}'`);
  return t;
};
