// Material database. Every material is defined by its chemistry (wt%) plus a few
// physical constants; all blade behaviour is DERIVED from chemistry by the
// metallurgy model, so any custom alloy or any mix of materials works — there is
// no lookup table of "combinations".
//
// Compositions: nominal values from AG Russell / Knife Informer / Ichimonji charts,
// Crucible/NSM, Böhler and Alleima datasheets (see docs/RESEARCH.md). Physical
// constants for non-ferrous metals are common handbook values (game-grade).

export type Element =
  | "C" | "N" | "Mn" | "Si" | "Cr" | "Ni" | "Mo" | "V" | "W" | "Co" | "Nb" | "Cu"
  | "Ti" | "Al" | "Zn" | "Sn" | "Ag" | "Au" | "P" | "S" | "Fe" | "Zr" | "O";

export type Composition = Partial<Record<Element, number>>;

export type Family =
  | "carbon" | "low-alloy" | "japanese" | "stainless" | "austenitic-stainless" | "tool"
  | "high-speed" | "iron" | "meteorite" | "crucible" | "nickel" | "titanium"
  | "copper-alloy" | "precious" | "cobalt-alloy" | "ceramic" | "glass";

export type Base = "Fe" | "Ni" | "Ti" | "Cu" | "Ag" | "Au" | "Co" | "ceramic" | "glass";

export interface Material {
  id: string;
  name: string;
  family: Family;
  base: Base;
  comp: Composition;
  /** Powder metallurgy: fine, evenly spread carbides (tougher, sharpens finer). */
  pm?: boolean;
  /** 0 = superclean, 1 = very dirty (slag, sulfides). Drives inclusion flaws. */
  inclusions?: number;
  /** As-supplied grain size in µm. */
  grainUm?: number;
  /** Explicit physical constants (ferrous values are derived when omitted). */
  density?: number; // g/cm³
  meltC?: number; // solidus °C
  E?: number; // GPa
  cte?: number; // 1e-6 /K
  /** Vickers hardness when it cannot be quench-hardened (non-ferrous / austenitic). */
  hvFixed?: number;
  /** Slag trapped when this alloy was smelted (0 clean .. 1 filthy). HIDDEN: planted as an
   *  unrevealed defect when a billet is made from it; never shown at the bench. */
  castSlag?: number;
  /** Fracture toughness for brittle non-metals, MPa·√m. */
  kIc?: number;
  /** Base display colour (polished, un-etched). */
  color: string;
  notes?: string;
  tags?: string[];
}

const steel = (
  id: string, name: string, family: Family, comp: Composition, color = "#9aa3ab",
  extra: Partial<Material> = {},
): Material => ({ id, name, family, base: "Fe", comp, color, inclusions: 0.05, grainUm: 10, ...extra });

export const MATERIALS: Material[] = [
  // ---- Simple carbon steels -------------------------------------------------
  steel("1045", "1045", "carbon", { C: 0.45, Mn: 0.75, Si: 0.2 }),
  steel("1060", "1060", "carbon", { C: 0.6, Mn: 0.75, Si: 0.2 }),
  steel("1075", "1075", "carbon", { C: 0.78, Mn: 0.5, Si: 0.2 }),
  steel("1080", "1080", "carbon", { C: 0.8, Mn: 0.75, Si: 0.2 }),
  steel("1084", "1084", "carbon", { C: 0.84, Mn: 0.8, Si: 0.25 }, "#8f979e", { notes: "The forgiving classic. Darkest common Damascus layer." }),
  steel("1095", "1095", "carbon", { C: 0.97, Mn: 0.4, Si: 0.2 }),
  steel("w1", "W1", "carbon", { C: 1.0, Mn: 0.25, Si: 0.2 }, undefined, { notes: "Water-hardening, shallow — great hamon." }),
  steel("w2", "W2", "carbon", { C: 1.0, Mn: 0.25, Si: 0.2, V: 0.2 }, undefined, { notes: "W1 plus vanadium for fine grain; the hamon steel." }),
  steel("26c3", "26C3", "carbon", { C: 1.25, Mn: 0.3, Si: 0.2, Cr: 0.3 }),
  steel("1018", "1018 Mild Steel", "carbon", { C: 0.18, Mn: 0.75, Si: 0.2 }, "#a3a9ae", { notes: "Soft cladding for san-mai; won't harden much." }),
  // ---- Low alloy -------------------------------------------------------------
  steel("15n20", "15N20", "low-alloy", { C: 0.75, Mn: 0.4, Si: 0.25, Ni: 2.0 }, "#c9cfd4", { notes: "~2% nickel stays bright after etching — the bright Damascus layer." }),
  steel("5160", "5160", "low-alloy", { C: 0.6, Mn: 0.88, Si: 0.22, Cr: 0.8 }),
  steel("52100", "52100", "low-alloy", { C: 1.04, Mn: 0.35, Si: 0.25, Cr: 1.45 }),
  steel("80crv2", "80CrV2", "low-alloy", { C: 0.8, Mn: 0.4, Si: 0.25, Cr: 0.55, V: 0.2 }),
  steel("o1", "O1", "tool", { C: 0.92, Mn: 1.2, Si: 0.3, Cr: 0.5, W: 0.5, V: 0.1 }),
  steel("l6", "L6", "low-alloy", { C: 0.72, Mn: 0.6, Si: 0.25, Cr: 0.8, Ni: 1.6, Mo: 0.3 }, "#b9c0c6"),
  // ---- Japanese ------------------------------------------------------------------
  steel("white1", "Shirogami #1 (White #1)", "japanese", { C: 1.3, Mn: 0.25, Si: 0.15 }, undefined, { inclusions: 0.02 }),
  steel("white2", "Shirogami #2 (White #2)", "japanese", { C: 1.1, Mn: 0.25, Si: 0.15 }, undefined, { inclusions: 0.02 }),
  steel("blue1", "Aogami #1 (Blue #1)", "japanese", { C: 1.3, Mn: 0.25, Si: 0.15, Cr: 0.4, W: 1.75 }, undefined, { inclusions: 0.02 }),
  steel("blue2", "Aogami #2 (Blue #2)", "japanese", { C: 1.1, Mn: 0.25, Si: 0.15, Cr: 0.35, W: 1.25 }, undefined, { inclusions: 0.02 }),
  steel("bluesuper", "Aogami Super", "japanese", { C: 1.45, Mn: 0.25, Si: 0.15, Cr: 0.35, W: 2.25, V: 0.4, Mo: 0.4 }, undefined, { inclusions: 0.02 }),
  // ---- Stainless ------------------------------------------------------------------
  steel("410", "410 Stainless", "stainless", { C: 0.12, Cr: 12.5, Mn: 1, Si: 0.5 }, "#b5bcc2", { notes: "Low-carbon stainless cladding." }),
  steel("420hc", "420HC", "stainless", { C: 0.46, Cr: 13, Mo: 0.3, V: 0.18, Mn: 0.8 }, "#b5bcc2"),
  steel("440a", "440A", "stainless", { C: 0.7, Cr: 17, Mo: 0.75, Mn: 1 }, "#b5bcc2"),
  steel("440c", "440C", "stainless", { C: 1.07, Cr: 17, Mo: 0.75, Mn: 1 }, "#b5bcc2"),
  steel("aus8", "AUS-8", "stainless", { C: 0.73, Cr: 13.8, Mo: 0.2, V: 0.18, Ni: 0.49, Mn: 0.5 }, "#b5bcc2"),
  steel("aebl", "AEB-L", "stainless", { C: 0.67, Cr: 13, Mn: 0.6, Si: 0.4 }, "#b5bcc2", { inclusions: 0.02, grainUm: 7, notes: "Fine-carbide razor steel; very tough for a stainless." }),
  steel("14c28n", "14C28N", "stainless", { C: 0.62, Cr: 14, Mn: 0.6, Si: 0.2, N: 0.11 }, "#b5bcc2", { inclusions: 0.02, grainUm: 7 }),
  steel("nitrov", "Nitro-V", "stainless", { C: 0.68, Cr: 13, V: 0.08, N: 0.11, Mn: 0.65, Si: 0.4 }, "#b5bcc2", { inclusions: 0.02, grainUm: 7 }),
  steel("154cm", "154CM", "stainless", { C: 1.05, Cr: 14, Mo: 4, Mn: 0.55 }, "#b5bcc2"),
  steel("cpm154", "CPM-154", "stainless", { C: 1.05, Cr: 14, Mo: 4, Mn: 0.55 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("vg10", "VG-10", "stainless", { C: 1.0, Cr: 15, Mo: 1.05, V: 0.2, Co: 1.4, Mn: 0.5 }, "#b5bcc2"),
  steel("sg2", "SG2 / R2", "stainless", { C: 1.4, Cr: 15, Mo: 2.8, V: 2 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("n690", "N690", "stainless", { C: 1.07, Cr: 17.3, Mo: 1.1, V: 0.1, Co: 1.5 }, "#b5bcc2"),
  steel("lc200n", "LC200N", "stainless", { C: 0.3, Cr: 15, Mo: 1, N: 0.5, Ni: 0.5, Mn: 0.5 }, "#b5bcc2", { notes: "Nitrogen steel; almost rust-proof." }),
  steel("vanax", "Vanax", "stainless", { C: 0.36, Cr: 18.2, Mo: 1.1, V: 3.5, N: 1.55 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("xhp", "CTS-XHP", "stainless", { C: 1.6, Cr: 16, Mo: 0.8, V: 0.45, Ni: 0.35, Mn: 0.5, Si: 0.4 }, "#b5bcc2", { pm: true, inclusions: 0.01 }),
  steel("elmax", "Elmax", "stainless", { C: 1.7, Cr: 18, Mo: 1, V: 3, Mn: 0.3, Si: 0.8 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("s30v", "CPM-S30V", "stainless", { C: 1.45, Cr: 14, Mo: 2, V: 4 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("s35vn", "CPM-S35VN", "stainless", { C: 1.4, Cr: 14, Mo: 2, V: 3, Nb: 0.5 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("s45vn", "CPM-S45VN", "stainless", { C: 1.48, Cr: 16, Mo: 2, V: 3, Nb: 0.5 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("s90v", "CPM-S90V", "stainless", { C: 2.3, Cr: 14, Mo: 1, V: 9 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("s110v", "CPM-S110V", "stainless", { C: 2.8, Cr: 15.25, Mo: 2.25, V: 9, Co: 2.5, Nb: 3, Mn: 0.4 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("m390", "M390 / 20CV / 204P", "stainless", { C: 1.9, Cr: 20, Mo: 1, V: 4, W: 0.6, Mn: 0.3 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("magnacut", "CPM MagnaCut", "stainless", { C: 1.15, Cr: 10.7, Mo: 2, V: 4, Nb: 2, N: 0.2 }, "#b5bcc2", { pm: true, inclusions: 0.01, grainUm: 5, notes: "Tough, very stainless, fine vanadium/niobium carbides. Forge 1150°C, never below 950°C." }),
  steel("zdp189", "ZDP-189", "stainless", { C: 3.0, Cr: 20, Mo: 1.4, W: 0.6, Mn: 0.5 }, "#b5bcc2", { pm: true, inclusions: 0.01 }),
  steel("h1", "H1", "austenitic-stainless", { C: 0.12, Cr: 15, Ni: 7, Mo: 1, Si: 3.5, Mn: 2, N: 0.1 }, "#bfc5ca", { hvFixed: 560, notes: "Work-hardened, cannot be quench hardened. Will not rust." }),
  steel("304", "304 Stainless", "austenitic-stainless", { C: 0.05, Cr: 18.5, Ni: 9, Mn: 1.5, Si: 0.5 }, "#c4cacf", { hvFixed: 170 }),
  steel("316", "316 Stainless", "austenitic-stainless", { C: 0.05, Cr: 17, Ni: 12, Mo: 2.2, Mn: 1.5 }, "#c4cacf", { hvFixed: 170 }),
  // ---- Tool / high speed --------------------------------------------------------
  steel("a2", "A2", "tool", { C: 1.0, Cr: 5.1, Mo: 1.15, V: 0.3, Mn: 0.8, Si: 0.3 }),
  steel("d2", "D2", "tool", { C: 1.55, Cr: 12, Mo: 0.9, V: 0.9, Mn: 0.5, Si: 0.3 }, "#a9b0b6", { grainUm: 14, notes: "Semi-stainless; big ingot carbides — chippy when thin." }),
  steel("m2", "M2", "high-speed", { C: 1.0, Cr: 4.1, Mo: 5.0, V: 2.0, W: 6.4, Mn: 0.3, Si: 0.3 }),
  steel("3v", "CPM-3V", "tool", { C: 0.8, Cr: 7.5, Mo: 1.3, V: 2.75, Mn: 0.3, Si: 0.9 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("4v", "CPM-4V", "tool", { C: 1.35, Cr: 5, Mo: 2.95, V: 3.85, Mn: 0.4, Si: 0.8 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("cruwear", "CPM CruWear", "tool", { C: 1.1, Cr: 7.5, Mo: 1.6, V: 2.4, W: 1.15 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("10v", "CPM-10V", "tool", { C: 2.45, Cr: 5.25, Mo: 1.3, V: 9.75, Mn: 0.5, Si: 0.9 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("15v", "CPM-15V", "tool", { C: 3.4, Cr: 5.25, Mo: 1.3, V: 14.5, Mn: 0.5, Si: 0.9 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("m4", "CPM-M4", "high-speed", { C: 1.4, Cr: 4, Mo: 5.25, V: 4, W: 5.5, Mn: 0.3, Si: 0.55 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("k390", "K390 Microclean", "tool", { C: 2.47, Cr: 4.2, Mo: 3.8, V: 9, W: 1, Co: 2, Mn: 0.4, Si: 0.55 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("rex121", "CPM Rex 121", "high-speed", { C: 3.4, Cr: 4, Mo: 5, V: 9.5, W: 10, Co: 9 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  steel("maxamet", "Maxamet", "high-speed", { C: 2.15, Cr: 4.75, V: 6, W: 13, Co: 10, Mn: 0.3, Si: 0.25 }, undefined, { pm: true, inclusions: 0.01, grainUm: 6 }),
  // ---- Historic irons -----------------------------------------------------------------
  steel("wrought", "Wrought Iron", "iron", { C: 0.04, Si: 0.15, P: 0.12, Mn: 0.05 }, "#8a8f93", { inclusions: 0.6, grainUm: 60, notes: "Fibrous with glassy slag. Etches with a woody grain." }),
  steel("pureiron", "Pure Iron", "iron", { C: 0.01, Mn: 0.05 }, "#a4aaaf", { inclusions: 0.05, grainUm: 40 }),
  steel("wootz", "Wootz (Crucible Steel)", "crucible", { C: 1.5, Mn: 0.05, Si: 0.05, V: 0.004, P: 0.1 }, "#7f878d", { inclusions: 0.1, grainUm: 25, tags: ["wootz"], notes: "Carbide banding appears after cycling below Acm; forge it too hot and the pattern is gone." }),
  steel("gibeon", "Gibeon Meteorite", "meteorite", { Ni: 7.9, Co: 0.5, P: 0.04, S: 0.02, C: 0.02 }, "#b8bbb8", { inclusions: 0.35, grainUm: 200, notes: "Iron-nickel. Widmanstätten pattern; hot-short from sulfides — forge gently." }),
  // ---- Nickel ---------------------------------------------------------------------------
  { id: "nickel", name: "Pure Nickel (Ni 200)", family: "nickel", base: "Ni", comp: { Ni: 99.5, C: 0.05, Mn: 0.2 }, density: 8.9, meltC: 1435, E: 200, cte: 13.3, hvFixed: 110, color: "#dfe3e6", grainUm: 30, notes: "Stays mirror bright in an etch; soft — lowers a laminate's hardness." },
  // ---- Titanium -------------------------------------------------------------------------
  { id: "ti-cp", name: "CP Titanium (Grade 2)", family: "titanium", base: "Ti", comp: { Ti: 99.2, O: 0.25, Fe: 0.3 }, density: 4.51, meltC: 1665, E: 105, cte: 8.6, hvFixed: 170, color: "#a7a49e", grainUm: 30, tags: ["anodize"] },
  { id: "ti-6al4v", name: "Ti-6Al-4V (Grade 5)", family: "titanium", base: "Ti", comp: { Ti: 90, Al: 6, V: 4 }, density: 4.43, meltC: 1604, E: 114, cte: 8.6, hvFixed: 340, color: "#9d9a94", grainUm: 20, tags: ["anodize"] },
  { id: "ti-3al25v", name: "Ti-3Al-2.5V", family: "titanium", base: "Ti", comp: { Ti: 94.5, Al: 3, V: 2.5 }, density: 4.48, meltC: 1640, E: 100, cte: 9.5, hvFixed: 260, color: "#a29f99", grainUm: 25, tags: ["anodize"] },
  { id: "beta-ti", name: "Beta Titanium (Ti-15V-3Cr)", family: "titanium", base: "Ti", comp: { Ti: 76, V: 15, Cr: 3, Al: 3, Sn: 3 }, density: 4.76, meltC: 1550, E: 85, cte: 8.5, hvFixed: 400, color: "#98958f", grainUm: 25, tags: ["anodize"] },
  // ---- Copper alloys (mokume-gane) ------------------------------------------------------
  { id: "copper", name: "Copper", family: "copper-alloy", base: "Cu", comp: { Cu: 99.9 }, density: 8.96, meltC: 1083, E: 120, cte: 16.6, hvFixed: 50, color: "#c07040", grainUm: 40 },
  { id: "brass", name: "Brass (C260)", family: "copper-alloy", base: "Cu", comp: { Cu: 70, Zn: 30 }, density: 8.53, meltC: 915, E: 110, cte: 19.9, hvFixed: 120, color: "#d4b25a", grainUm: 30 },
  { id: "bronze", name: "Tin Bronze", family: "copper-alloy", base: "Cu", comp: { Cu: 88, Sn: 12 }, density: 8.8, meltC: 850, E: 105, cte: 18, hvFixed: 150, color: "#b98a4e", grainUm: 30 },
  { id: "nickelsilver", name: "Nickel Silver", family: "copper-alloy", base: "Cu", comp: { Cu: 65, Ni: 18, Zn: 17 }, density: 8.7, meltC: 1050, E: 125, cte: 16.2, hvFixed: 140, color: "#d5d4cc", grainUm: 30 },
  { id: "shakudo", name: "Shakudō", family: "copper-alloy", base: "Cu", comp: { Cu: 96, Au: 4 }, density: 9.2, meltC: 1070, E: 120, cte: 16.5, hvFixed: 60, color: "#2b2522", grainUm: 30, notes: "Patinates blue-black." },
  { id: "shibuichi", name: "Shibuichi", family: "copper-alloy", base: "Cu", comp: { Cu: 75, Ag: 25 }, density: 9.4, meltC: 779, E: 100, cte: 18, hvFixed: 70, color: "#8c8c88", grainUm: 30, notes: "Patinates silvery grey-green." },
  // ---- Precious ------------------------------------------------------------------------------
  { id: "silver", name: "Fine Silver", family: "precious", base: "Ag", comp: { Ag: 99.9 }, density: 10.49, meltC: 961, E: 83, cte: 19.6, hvFixed: 30, color: "#e8e8e8", grainUm: 40 },
  { id: "sterling", name: "Sterling Silver", family: "precious", base: "Ag", comp: { Ag: 92.5, Cu: 7.5 }, density: 10.36, meltC: 893, E: 83, cte: 19.6, hvFixed: 70, color: "#e2e2e0", grainUm: 30 },
  { id: "gold", name: "24k Gold", family: "precious", base: "Au", comp: { Au: 99.9 }, density: 19.3, meltC: 1064, E: 79, cte: 14.2, hvFixed: 25, color: "#e6b93c", grainUm: 40 },
  // ---- Cobalt / ceramics / glass --------------------------------------------------------
  { id: "stellite", name: "Stellite 6B / Talonite", family: "cobalt-alloy", base: "Co", comp: { Co: 59, Cr: 30, W: 4.5, C: 1.1, Ni: 2.5 }, density: 8.4, meltC: 1265, E: 210, cte: 14, hvFixed: 480, color: "#a8acb0", grainUm: 20, notes: "Cobalt alloy: can't be heat treated, never rusts, wears oddly well." },
  { id: "zirconia", name: "Zirconia Ceramic", family: "ceramic", base: "ceramic", comp: { Zr: 74, O: 26 }, density: 6.0, meltC: 2715, E: 200, cte: 10.5, hvFixed: 1250, kIc: 8, color: "#f1efe9", grainUm: 0.5, notes: "Cannot be forged or welded. Sharp, brittle." },
  { id: "obsidian", name: "Obsidian", family: "glass", base: "glass", comp: { O: 50, Si: 35, Al: 7 }, density: 2.4, meltC: 900, E: 70, cte: 7, hvFixed: 600, kIc: 0.8, color: "#141416", grainUm: 0, notes: "Knapped, not forged. Edge only nanometres wide — and shatters." },
];

const byId = new Map(MATERIALS.map((m) => [m.id, m]));
export function getMaterial(id: string): Material {
  const m = byId.get(id);
  if (!m) throw new Error(`Unknown material '${id}'`);
  return m;
}
/** Register a player-invented alloy. Any composition is accepted. */
export function registerMaterial(m: Material): Material {
  byId.set(m.id, m);
  const i = MATERIALS.findIndex((x) => x.id === m.id);
  if (i >= 0) MATERIALS[i] = m;
  else MATERIALS.push(m);
  return m;
}

/** Make a new alloy from any chemistry. Base metal is inferred from the largest constituent. */
export function customAlloy(id: string, name: string, comp: Composition, opts: Partial<Material> = {}): Material {
  const fe = ironBalance(comp);
  const nonFe: [Base, number][] = [
    ["Ni", comp.Ni ?? 0], ["Ti", comp.Ti ?? 0], ["Cu", comp.Cu ?? 0], ["Ag", comp.Ag ?? 0], ["Au", comp.Au ?? 0], ["Co", comp.Co ?? 0],
  ];
  nonFe.sort((a, b) => b[1] - a[1]);
  const base: Base = fe >= nonFe[0][1] ? "Fe" : nonFe[0][0];
  const m: Material = {
    id, name, base, comp,
    family: base === "Fe" ? ((comp.Cr ?? 0) >= 10.5 ? "stainless" : "low-alloy") : base === "Ni" ? "nickel" : base === "Ti" ? "titanium" : base === "Co" ? "cobalt-alloy" : base === "Cu" ? "copper-alloy" : "precious",
    color: opts.color ?? "#a0a6ab",
    inclusions: 0.05, grainUm: 10,
    ...opts,
  };
  if (base !== "Fe" && m.hvFixed === undefined) m.hvFixed = 120;
  return registerMaterial(m);
}

/** Iron = 100 − everything else (only meaningful for ferrous materials). */
export function ironBalance(comp: Composition): number {
  if (comp.Fe !== undefined) return comp.Fe;
  let s = 0;
  for (const [k, v] of Object.entries(comp)) if (k !== "Fe") s += v ?? 0;
  return Math.max(0, 100 - s);
}

export const isFerrous = (m: Material) => m.base === "Fe";
export const isMetal = (m: Material) => m.base !== "ceramic" && m.base !== "glass";

/** Density g/cm³ (derived for steels from heavy alloying). */
export function density(m: Material): number {
  if (m.density) return m.density;
  const c = m.comp;
  return 7.85 - 0.04 * (c.C ?? 0) - 0.01 * (c.Cr ?? 0) + 0.012 * (c.W ?? 0) + 0.004 * (c.Mo ?? 0) - 0.02 * (c.V ?? 0) + 0.004 * (c.Co ?? 0) - 0.03 * (c.Si ?? 0) - 0.03 * (c.N ?? 0);
}

/** Solidus (°C). Steel: Fe–C solidus with alloy depressions; carbon locked in MC carbides doesn't count. */
export function solidusC(m: Material): number {
  if (m.meltC) return m.meltC;
  const c = m.comp;
  const cLocked = Math.min(c.C ?? 0, 0.176 * (c.V ?? 0) * 0.85 + 0.129 * (c.Nb ?? 0) + 0.02 * (c.W ?? 0) + 0.03 * (c.Mo ?? 0));
  const cEff = Math.max(0, (c.C ?? 0) - cLocked);
  return 1495 - 165 * Math.min(cEff, 2.1) - 4 * (c.Si ?? 0) - 2 * (c.Mn ?? 0) - 1.5 * (c.Cr ?? 0) - 3 * (c.Ni ?? 0) - 6 * (c.W ?? 0) - 6 * (c.Mo ?? 0) - 400 * (c.P ?? 0) - 600 * (c.S ?? 0);
}

/** Grain-boundary burning starts this far below solidus. */
export const burnC = (m: Material) => solidusC(m) - 40;

export function youngsGPa(m: Material): number {
  if (m.E) return m.E;
  if (isAustenitic(m.comp)) return 193;
  return 207 + 0.4 * (m.comp.Co ?? 0) + 0.3 * (m.comp.W ?? 0);
}

/** Thermal expansion 1e-6/K. */
export function cte(m: Material): number {
  if (m.cte) return m.cte;
  if (isAustenitic(m.comp)) return 17.2;
  return Math.max(10.2, 12.2 - 0.12 * (m.comp.Cr ?? 0) - 0.3 * (m.comp.C ?? 0));
}

/** Austenitic at room temperature (304, 316, H1): Schaeffler-style nickel/chromium equivalents. */
export function isAustenitic(c: Composition): boolean {
  const niEq = (c.Ni ?? 0) + 30 * (c.C ?? 0) + 0.5 * (c.Mn ?? 0) + 25 * (c.N ?? 0);
  const crEq = (c.Cr ?? 0) + (c.Mo ?? 0) + 1.5 * (c.Si ?? 0);
  return niEq > 8 && crEq > 14 && (c.C ?? 0) < 0.25 && niEq > 0.6 * crEq - 4;
}

/** Forging window for steels and other forgeable metals (°C). */
export function forgingWindow(m: Material): { min: number; max: number; forgeable: boolean } {
  if (!isMetal(m)) return { min: NaN, max: NaN, forgeable: false };
  if (m.base === "Fe") {
    const c = m.comp;
    const min = 800 + 12 * (c.Cr ?? 0) + 6 * ((c.V ?? 0) + (c.Mo ?? 0) + (c.W ?? 0)) + 4 * (c.Co ?? 0);
    const max = Math.min(burnC(m) - 110, 1205);
    return { min: Math.round(min), max: Math.round(max), forgeable: max > min + 40 };
  }
  const melt = solidusC(m);
  switch (m.base) {
    case "Ti": return { min: 760, max: 980, forgeable: true };
    case "Ni": return { min: 870, max: 1250, forgeable: true };
    case "Co": return { min: 1100, max: 1180, forgeable: false }; // cast alloy: cracks if hammered
    default: return { min: Math.round(0.45 * melt), max: Math.round(0.85 * melt), forgeable: true }; // Cu, Ag, Au alloys
  }
}
