// Blade type catalogue. Historical sword lengths/weights are cited (ARMA,
// Wikipedia: Katana); kitchen/field dimensions are tagged U in the research and
// used for balancing.

export type Grind = "flat" | "full-flat" | "hollow" | "convex" | "scandi" | "chisel" | "sabre";
export type BladeClass = "kitchen" | "field" | "fighting-knife" | "sword" | "axe" | "polearm";

export interface BladeType {
  id: string;
  name: string;
  cls: BladeClass;
  lengthMm: number;
  widthMm: number;
  spineMm: number;
  /** Typical inclusive edge angle (degrees). */
  edgeAngle: number;
  /** Typical thickness behind the edge (mm). */
  behindEdgeMm: number;
  grind: Grind;
  /** Tip speed of a committed swing (m/s) — chopping tools only. */
  swingMs: number;
  singleBevel?: boolean;
  curved?: boolean;
  notes?: string;
}

export const BLADE_TYPES: BladeType[] = [
  // Kitchen
  { id: "gyuto", name: "Gyuto", cls: "kitchen", lengthMm: 240, widthMm: 50, spineMm: 2.2, edgeAngle: 25, behindEdgeMm: 0.2, grind: "convex", swingMs: 3 },
  { id: "santoku", name: "Santoku", cls: "kitchen", lengthMm: 175, widthMm: 46, spineMm: 2.0, edgeAngle: 25, behindEdgeMm: 0.2, grind: "flat", swingMs: 3 },
  { id: "nakiri", name: "Nakiri", cls: "kitchen", lengthMm: 170, widthMm: 50, spineMm: 1.8, edgeAngle: 24, behindEdgeMm: 0.15, grind: "flat", swingMs: 3 },
  { id: "deba", name: "Deba", cls: "kitchen", lengthMm: 180, widthMm: 50, spineMm: 7, edgeAngle: 30, behindEdgeMm: 0.6, grind: "chisel", swingMs: 5, singleBevel: true },
  { id: "yanagiba", name: "Yanagiba", cls: "kitchen", lengthMm: 300, widthMm: 34, spineMm: 4, edgeAngle: 22, behindEdgeMm: 0.2, grind: "chisel", swingMs: 2, singleBevel: true },
  { id: "chefs", name: "Western Chef's Knife", cls: "kitchen", lengthMm: 210, widthMm: 48, spineMm: 2.5, edgeAngle: 40, behindEdgeMm: 0.35, grind: "flat", swingMs: 3 },
  { id: "cleaver", name: "Cleaver", cls: "kitchen", lengthMm: 200, widthMm: 90, spineMm: 6, edgeAngle: 50, behindEdgeMm: 1.2, grind: "convex", swingMs: 9 },
  // Field / utility
  { id: "edc", name: "EDC Pocket Knife", cls: "field", lengthMm: 85, widthMm: 25, spineMm: 3, edgeAngle: 34, behindEdgeMm: 0.4, grind: "full-flat", swingMs: 2 },
  { id: "hunter", name: "Drop-Point Hunter", cls: "field", lengthMm: 110, widthMm: 30, spineMm: 3.5, edgeAngle: 36, behindEdgeMm: 0.5, grind: "hollow", swingMs: 3 },
  { id: "skinner", name: "Skinner", cls: "field", lengthMm: 95, widthMm: 32, spineMm: 2.8, edgeAngle: 30, behindEdgeMm: 0.35, grind: "full-flat", swingMs: 2 },
  { id: "bushcraft", name: "Bushcraft Knife", cls: "field", lengthMm: 110, widthMm: 26, spineMm: 4, edgeAngle: 24, behindEdgeMm: 0.3, grind: "scandi", swingMs: 6 },
  { id: "machete", name: "Machete", cls: "field", lengthMm: 450, widthMm: 50, spineMm: 2.5, edgeAngle: 50, behindEdgeMm: 0.9, grind: "convex", swingMs: 20 },
  { id: "kukri", name: "Kukri", cls: "field", lengthMm: 300, widthMm: 55, spineMm: 9, edgeAngle: 45, behindEdgeMm: 1.0, grind: "convex", swingMs: 17, curved: true },
  { id: "tanto", name: "Tantō", cls: "fighting-knife", lengthMm: 250, widthMm: 28, spineMm: 6, edgeAngle: 35, behindEdgeMm: 0.6, grind: "convex", swingMs: 10 },
  { id: "bowie", name: "Bowie", cls: "fighting-knife", lengthMm: 250, widthMm: 40, spineMm: 6, edgeAngle: 38, behindEdgeMm: 0.6, grind: "sabre", swingMs: 14 },
  { id: "seax", name: "Seax", cls: "fighting-knife", lengthMm: 300, widthMm: 35, spineMm: 7, edgeAngle: 35, behindEdgeMm: 0.6, grind: "flat", swingMs: 14 },
  { id: "dagger", name: "Dagger", cls: "fighting-knife", lengthMm: 230, widthMm: 30, spineMm: 6, edgeAngle: 40, behindEdgeMm: 0.6, grind: "flat", swingMs: 8 },
  // Swords
  { id: "katana", name: "Katana", cls: "sword", lengthMm: 710, widthMm: 31, spineMm: 7, edgeAngle: 36, behindEdgeMm: 0.7, grind: "convex", swingMs: 28, curved: true, notes: "60.6+ cm blade; clay-quenched for hamon and sori." },
  { id: "wakizashi", name: "Wakizashi", cls: "sword", lengthMm: 450, widthMm: 29, spineMm: 6.5, edgeAngle: 36, behindEdgeMm: 0.7, grind: "convex", swingMs: 24, curved: true },
  { id: "gladius", name: "Gladius", cls: "sword", lengthMm: 560, widthMm: 52, spineMm: 6, edgeAngle: 44, behindEdgeMm: 0.9, grind: "flat", swingMs: 22 },
  { id: "viking", name: "Viking Sword", cls: "sword", lengthMm: 820, widthMm: 50, spineMm: 5.5, edgeAngle: 42, behindEdgeMm: 0.9, grind: "flat", swingMs: 28 },
  { id: "arming", name: "Arming Sword", cls: "sword", lengthMm: 760, widthMm: 45, spineMm: 6, edgeAngle: 42, behindEdgeMm: 0.8, grind: "flat", swingMs: 28 },
  { id: "longsword", name: "Longsword", cls: "sword", lengthMm: 1000, widthMm: 48, spineMm: 6.5, edgeAngle: 42, behindEdgeMm: 0.8, grind: "flat", swingMs: 30 },
  { id: "sabre", name: "Sabre", cls: "sword", lengthMm: 820, widthMm: 32, spineMm: 7, edgeAngle: 38, behindEdgeMm: 0.7, grind: "hollow", swingMs: 30, curved: true },
  { id: "shamshir", name: "Shamshir", cls: "sword", lengthMm: 800, widthMm: 30, spineMm: 6, edgeAngle: 36, behindEdgeMm: 0.6, grind: "flat", swingMs: 30, curved: true },
  { id: "falchion", name: "Falchion", cls: "sword", lengthMm: 750, widthMm: 60, spineMm: 6, edgeAngle: 45, behindEdgeMm: 1.0, grind: "flat", swingMs: 26 },
  { id: "rapier", name: "Rapier", cls: "sword", lengthMm: 1000, widthMm: 22, spineMm: 8, edgeAngle: 60, behindEdgeMm: 1.5, grind: "flat", swingMs: 22 },
  { id: "jian", name: "Jian", cls: "sword", lengthMm: 750, widthMm: 35, spineMm: 6, edgeAngle: 40, behindEdgeMm: 0.8, grind: "flat", swingMs: 27 },
  { id: "dao", name: "Dao", cls: "sword", lengthMm: 720, widthMm: 40, spineMm: 7, edgeAngle: 40, behindEdgeMm: 0.8, grind: "convex", swingMs: 28, curved: true },
  { id: "claymore", name: "Claymore", cls: "sword", lengthMm: 1100, widthMm: 52, spineMm: 7, edgeAngle: 44, behindEdgeMm: 1.0, grind: "flat", swingMs: 30 },
  // Axes & polearms
  // Axes: lengthMm = head length poll → bit, widthMm = length of the cutting edge (research §axes:
  // Gränsfors hatchets ~140–155 mm heads; Council Tool Dayton 178 mm / 121 mm edge; Viking bearded
  // 155–190 mm / 110–130 mm edge; tomahawk heads 0.45–0.9 kg; Dane axe (BM type M) 280 × 244 mm, 966 g).
  { id: "hatchet", name: "Hatchet", cls: "axe", lengthMm: 140, widthMm: 80, spineMm: 22, edgeAngle: 30, behindEdgeMm: 1.2, grind: "convex", swingMs: 15 },
  { id: "felling-axe", name: "Felling Axe", cls: "axe", lengthMm: 178, widthMm: 120, spineMm: 23, edgeAngle: 30, behindEdgeMm: 1.5, grind: "convex", swingMs: 20 },
  { id: "bearded-axe", name: "Bearded Axe", cls: "axe", lengthMm: 170, widthMm: 125, spineMm: 10, edgeAngle: 32, behindEdgeMm: 1.2, grind: "convex", swingMs: 22 },
  { id: "tomahawk", name: "Tomahawk", cls: "axe", lengthMm: 160, widthMm: 65, spineMm: 18, edgeAngle: 30, behindEdgeMm: 1.0, grind: "convex", swingMs: 18 },
  { id: "double-bit", name: "Double-bit Axe", cls: "axe", lengthMm: 250, widthMm: 110, spineMm: 17, edgeAngle: 28, behindEdgeMm: 1.3, grind: "convex", swingMs: 20 },
  { id: "dane-axe", name: "Dane Axe", cls: "axe", lengthMm: 200, widthMm: 240, spineMm: 6, edgeAngle: 30, behindEdgeMm: 1.0, grind: "convex", swingMs: 24 },
  { id: "spear", name: "Spear Head", cls: "polearm", lengthMm: 300, widthMm: 40, spineMm: 8, edgeAngle: 45, behindEdgeMm: 1.0, grind: "flat", swingMs: 12 },
  { id: "naginata", name: "Naginata", cls: "polearm", lengthMm: 600, widthMm: 35, spineMm: 7, edgeAngle: 38, behindEdgeMm: 0.7, grind: "convex", swingMs: 28, curved: true },
];

export const getBladeType = (id: string) => {
  const b = BLADE_TYPES.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown blade type '${id}'`);
  return b;
};

/** Effective cross-section second moment for flat bending (mm⁴), wedge approx. */
export function bendingSection(widthMm: number, spineMm: number) {
  // A blade cross-section is roughly a wedge: I ≈ w·t³/36 about the flat axis.
  const I = (widthMm * spineMm ** 3) / 36;
  const c = spineMm / 2;
  return { I, c, Z: I / c };
}

/** Volume (mm³) of the blade, using distal taper to ~45% at the tip and wedge cross-section. */
export function bladeVolumeMm3(lengthMm: number, widthMm: number, spineMm: number, axe = false) {
  if (axe) return lengthMm * widthMm * spineMm * 0.45;
  return lengthMm * widthMm * spineMm * 0.5 * 0.72;
}
