// Ten famous blades for the Test Grounds: five that exist, five from legend and
// out-of-copyright fiction. Each is forged through the same steps as a player's
// blade, so its strengths and flaws come from its metal, not from its fame.
// `metalNote` says what is known about the metal and what is our stand-in.
import { createBillet, prepBillet, forgeWeld, restack, forgeToShape, normalize, roughGrind, austenitize, quench, temper, finalGrind, applyFinish, sharpen, billetForgingWindow, type Blade, type Construction } from "./forge.js";
import { analyzeCombo } from "./reactions.js";
import { recommendHeatTreat } from "./properties.js";
import { getMaterial } from "./materials.js";
import type { QuenchMedium } from "./forge.js";
import type { Finish } from "./patterns.js";

export interface FamousBlade {
  id: string;
  name: string;
  origin: "history" | "legend";
  /** When and where, one line. */
  era: string;
  wielder: string;
  story: string;
  metalNote: string;
  bladeTypeId: string;
  construction: Construction;
  body: string[];
  core?: string[];
  /** Fold-weld passes for the laminated ones. */
  folds: number;
  lengthMm: number;
  widthMm: number;
  spineMm: number;
  edgeAngle: number;
  behindEdgeMm: number;
  quench?: { medium: QuenchMedium; clay: boolean; temperC: number };
  grit: number;
  finish: Finish;
  handle: string;
  hilt: string;
  hiltMetal: string;
  /** A test that suits its story. */
  trial: string;
  trialWhy: string;
}

export const FAMOUS_BLADES: FamousBlade[] = [
  { id: "goujian", name: "Sword of Goujian", origin: "history", era: "China, about 500 BC", wielder: "Goujian, King of Yue",
    story: "Pulled from a waterlogged tomb in Hubei in 1965, still sharp after about 2,400 years. The blade carries a dark diamond pattern and the king's name in bird script.",
    metalNote: "Real metal: tin bronze, with more tin at the edges than in the core. Here it's one 12% tin bronze throughout, so it cannot be quenched hard.",
    bladeTypeId: "jian", construction: "mono", body: ["bronze"], folds: 0, lengthMm: 472, widthMm: 46, spineMm: 9, edgeAngle: 40, behindEdgeMm: 0.6, grit: 3000,
    finish: { etchant: "none", etchDepth: 0 }, handle: "silk-cord", hilt: "jian", hiltMetal: "bronze", trial: "paper", trialWhy: "The story goes that its finders tried the edge on paper." },
  { id: "tut-dagger", name: "Tutankhamun's Dagger", origin: "history", era: "Egypt, about 1323 BC", wielder: "Tutankhamun",
    story: "Found on the young king's right thigh, with a gold hilt. It was made before Egypt could smelt iron, and hadn't rusted.",
    metalNote: "Real metal: meteoric iron, about 11% nickel and 0.6% cobalt, matched to known meteorites in 2016. Here it's the Gibeon meteorite, with no carbon to harden.",
    bladeTypeId: "dagger", construction: "mono", body: ["gibeon"], folds: 0, lengthMm: 210, widthMm: 33, spineMm: 5, edgeAngle: 40, behindEdgeMm: 0.6, grit: 1000,
    finish: { etchant: "none", etchDepth: 0 }, handle: "gold", hilt: "tut", hiltMetal: "gold", trial: "leather", trialWhy: "A soft iron edge has to work to get through hide." },
  { id: "ulfberht", name: "Ulfberht Sword", origin: "history", era: "Frankish Rhineland, 800–1000", wielder: "Viking warriors",
    story: "A maker's mark inlaid in iron, +VLFBERH+T, on well over a hundred swords. It was famous enough to be faked with poorer steel.",
    metalNote: "Real metal: the best ones test as clean, high-carbon steel, up to about 1.2% carbon. Whether it came from Asia as crucible steel is still argued. Here it's crucible steel.",
    bladeTypeId: "viking", construction: "wootz", body: ["wootz"], folds: 0, lengthMm: 790, widthMm: 50, spineMm: 5, edgeAngle: 40, behindEdgeMm: 0.7, quench: { medium: "canola", clay: false, temperC: 215 }, grit: 1000,
    finish: { etchant: "ferric-chloride", etchDepth: 0.35 }, handle: "leather", hilt: "viking", hiltMetal: "iron", trial: "bone", trialWhy: "Built to get past a shield and through what was behind it." },
  { id: "masamune", name: "Honjō Masamune", origin: "history", era: "Sagami, Japan, about 1300", wielder: "Honjō Shigenaga, then the Tokugawa shōguns",
    story: "The best-known work of Japan's most admired swordsmith. It was handed to a police station in 1945 and hasn't been seen since.",
    metalNote: "Real metal: folded tamahagane, a bloom steel, with a hard edge and a softer body. Here it's a 0.78% carbon steel at the edge wrapped in softer steels, clay-coated and quenched in water. Size is a typical katana.",
    bladeTypeId: "katana", construction: "san-mai", body: ["1060", "1045", "1060"], core: ["1075"], folds: 2, lengthMm: 700, widthMm: 31, spineMm: 7, edgeAngle: 34, behindEdgeMm: 0.6, quench: { medium: "water", clay: true, temperC: 180 }, grit: 8000,
    finish: { etchant: "ferric-chloride", etchDepth: 0.25 }, handle: "tsuka", hilt: "katana", hiltMetal: "iron", trial: "tatami", trialWhy: "Rolled mats are the traditional cutting test." },
  { id: "bowie-1827", name: "Jim Bowie's Knife", origin: "history", era: "Louisiana, 1827", wielder: "James Bowie",
    story: "The knife from the Sandbar Fight. His brother Rezin said he had it made as a hunting knife: a straight blade about nine and a quarter inches long.",
    metalNote: "The original is lost and its steel was never recorded. Here it's 1095, a plain carbon steel close to a good file.",
    bladeTypeId: "bowie", construction: "mono", body: ["1095"], folds: 0, lengthMm: 235, widthMm: 38, spineMm: 6, edgeAngle: 36, behindEdgeMm: 0.55, quench: { medium: "medium-oil", clay: false, temperC: 220 }, grit: 1000,
    finish: { etchant: "none", etchDepth: 0 }, handle: "walnut", hilt: "bowie", hiltMetal: "silver", trial: "rope", trialWhy: "A cut through a hanging rope is still the bowie-maker's test." },
  { id: "excalibur", name: "Excalibur", origin: "legend", era: "Arthurian romance, from the 1100s", wielder: "King Arthur",
    story: "Given by the Lady of the Lake and thrown back at the end. One old account says it cut iron as if it were wood.",
    metalNote: "Legend names no metal. We chose CPM-3V, a modern tool steel that is hard and very difficult to break.",
    bladeTypeId: "longsword", construction: "mono", body: ["3v"], folds: 0, lengthMm: 880, widthMm: 52, spineMm: 6.5, edgeAngle: 38, behindEdgeMm: 0.7, quench: { medium: "plate", clay: false, temperC: 540 }, grit: 3000,
    finish: { etchant: "none", etchDepth: 0 }, handle: "gold-wire", hilt: "cruciform", hiltMetal: "gold", trial: "nail", trialWhy: "It's said to cut iron like wood." },
  { id: "durendal", name: "Durendal", origin: "legend", era: "The Song of Roland, about 1100", wielder: "Roland",
    story: "Dying at Roncevaux, Roland tried to break the sword on a rock so it couldn't be taken. The rock split and the blade didn't.",
    metalNote: "The poem calls it only bright steel. We chose L6, a nickel tool steel known for surviving hard knocks.",
    bladeTypeId: "arming", construction: "mono", body: ["l6"], folds: 0, lengthMm: 800, widthMm: 50, spineMm: 6.5, edgeAngle: 42, behindEdgeMm: 0.9, quench: { medium: "medium-oil", clay: false, temperC: 220 }, grit: 1000,
    finish: { etchant: "none", etchDepth: 0 }, handle: "red-leather", hilt: "cruciform", hiltMetal: "gold", trial: "granite", trialWhy: "Do what Roland did. See if the poem holds up." },
  { id: "gram", name: "Gram", origin: "legend", era: "Völsunga saga, 1200s", wielder: "Sigurd the dragon-slayer",
    story: "Broken by Odin, then reforged from its pieces by Regin. Sigurd tested two failed swords on the anvil first. Gram split the anvil.",
    metalNote: "The saga gives no recipe. We chose pattern-welded 1084 and 15N20: many pieces forged into one, the way fine swords of the age were made.",
    bladeTypeId: "viking", construction: "pattern-welded", body: ["1084", "15n20", "1084", "15n20", "1084"], folds: 3, lengthMm: 840, widthMm: 54, spineMm: 6, edgeAngle: 40, behindEdgeMm: 0.8, quench: { medium: "medium-oil", clay: false, temperC: 215 }, grit: 1000,
    finish: { etchant: "ferric-chloride", etchDepth: 0.85 }, handle: "leather", hilt: "viking", hiltMetal: "bronze", trial: "sheet", trialWhy: "The saga says it split an anvil. Start with sheet steel." },
  { id: "vorpal", name: "The Vorpal Sword", origin: "legend", era: "Lewis Carroll, 1871", wielder: "The boy in “Jabberwocky”",
    story: "One, two! One, two! And through and through the vorpal blade went snicker-snack!",
    metalNote: "Nobody knows what vorpal means, so we picked the hardest steel in the game: CPM Rex 121. Wonderful edge, terrible sword.",
    bladeTypeId: "longsword", construction: "mono", body: ["rex121"], folds: 0, lengthMm: 950, widthMm: 46, spineMm: 6, edgeAngle: 30, behindEdgeMm: 0.4, quench: { medium: "salt", clay: false, temperC: 540 }, grit: 8000,
    finish: { etchant: "none", etchDepth: 0, heatColorC: 300 }, handle: "ebony", hilt: "vorpal", hiltMetal: "blackened", trial: "dummy-chop", trialWhy: "He left it dead, and with its head." },
  { id: "harker-kukri", name: "Harker's Kukri", origin: "legend", era: "Bram Stoker's Dracula, 1897", wielder: "Jonathan Harker",
    story: "The great knife Harker draws at the Count's coffin at sunset, in the last pages of the novel.",
    metalNote: "The book calls it a kukri knife and says no more. We chose 5160 spring steel, which Nepali smiths really do use, recycled from truck springs.",
    bladeTypeId: "kukri", construction: "mono", body: ["5160"], folds: 0, lengthMm: 290, widthMm: 58, spineMm: 9, edgeAngle: 42, behindEdgeMm: 0.9, quench: { medium: "medium-oil", clay: true, temperC: 230 }, grit: 400,
    finish: { etchant: "none", etchDepth: 0 }, handle: "rosewood", hilt: "kukri", hiltMetal: "brass", trial: "dummy-chop", trialWhy: "The novel tells you where it goes." },
];

export const getFamous = (id: string): FamousBlade => {
  const f = FAMOUS_BLADES.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown famous blade '${id}'`);
  return f;
};

/** Forge one of the ten, carefully but by the ordinary steps. Deterministic. Plain high-carbon
 *  steel sometimes cracks in the quench however careful the smith is; nobody writes songs about
 *  those, so this keeps the first attempt that came out whole. */
export function forgeFamous(id: string): Blade {
  const f = getFamous(id);
  let b = attempt(f, 0);
  for (let i = 1; i < 12 && b.defects.length > 0; i++) b = attempt(f, i);
  return b;
}

function attempt(f: FamousBlade, n: number): Blade {
  const combo = analyzeCombo(f.core ? [...f.body, ...f.core] : f.body);
  let b = createBillet({
    name: f.name, construction: f.construction, body: f.body.map((materialId) => ({ materialId, weight: 1 })),
    core: f.core?.map((materialId) => ({ materialId, weight: 1 })), bladeTypeId: f.bladeTypeId, seed: `famous:${f.id}:${n}`, skill: 1,
  });
  b = prepBillet(b, { cleanliness: 1, atmosphere: combo.needsInert ? "canister" : "flux" });
  if (f.body.length > 1 || f.core) {
    const tw = combo.window.max - 15;
    b = forgeWeld(b, { tempC: tw, seconds: 40, pressure: 1 });
    if (f.folds > 0) b = restack(b, { pieces: 2, times: f.folds, tempC: tw - 10, seconds: 30, pressure: 1 });
  }
  const w = billetForgingWindow(b);
  const hot = Math.min(1080, w.max - 40), last = Math.max(w.min + 20, Math.min(860, w.max - 60));
  b = forgeToShape(b, { forgedEdgeMm: 1.5, tempC: hot, finishTempC: last, heats: 5, lengthMm: f.lengthMm, widthMm: f.widthMm, spineMm: f.spineMm + 1 });
  if (f.quench) {
    const edge = getMaterial(f.core ? f.core[0] : f.body[0]);
    const rec = recommendHeatTreat(edge.id, 1.5, f.spineMm);
    b = normalize(b, { tempC: rec.normalizeC, cycles: 1, refineCycles: 3 });
    b = roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
    b = austenitize(b, { tempC: rec.austenitizeC, soakS: rec.soakMin * 60, atmosphere: "foil", clay: f.quench.clay });
    b = quench(b, { medium: f.quench.medium, agitation: 0.6, straightEntry: 1, interrupted: f.quench.medium === "water" });
    b = temper(b, { tempC: f.quench.temperC, hours: 2, cycles: 2 });
  } else {
    b = roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  }
  b = finalGrind(b, { behindEdgeMm: f.behindEdgeMm, edgeAngle: f.edgeAngle, coolant: "wet", aggression: 0.3 });
  b = applyFinish(b, f.finish);
  b = sharpen(b, { grit: f.grit, strop: true, consistency: 0.95 });
  b.geometry = { ...b.geometry, lengthMm: f.lengthMm, widthMm: f.widthMm, spineMm: f.spineMm };
  return b;
}
