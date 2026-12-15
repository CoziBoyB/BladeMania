// What a smith could physically SEE on the finished steel.
//
// Hidden defects are never named before the Test Grounds (design rule 2), but
// some of them leave real evidence on the surface: a crack that breaks the
// surface etches dark, an open weld shows as a seam along the layers, slag
// shows as specks, a grinding burn shows temper colours, burnt steel looks
// pitted, and a warp is a warp. surfaceSigns() turns those into render-only
// marks — positions, shapes and strengths, no words — so a careful player with
// the magnifier can spot trouble the way a real smith would, while the log and
// appraise() stay blind. Defects with no surface evidence (grain, temper state,
// soft spots, retained austenite, residual stress, intermetallics deep inside)
// produce no marks at all.

import type { Blade, Defect, Location } from "./forge.js";
import { heatColor } from "./patterns.js";
import { clamp, Rng } from "./util.js";

export type MarkKind = "hairline" | "seam" | "specks" | "tint" | "pits";

export interface SurfaceMark {
  /** The defect this evidence comes from (for highlighting once a test reveals it). */
  ref: string;
  kind: MarkKind;
  /** Position on the blade face: u along (0 tang → 1 tip), v across (0 spine → 1 edge). */
  u: number;
  v: number;
  /** Length as a fraction of blade length. */
  len: number;
  /** Direction in radians: 0 runs along the blade, π/2 runs spine → edge. */
  angle: number;
  /** 0..1 how plainly it shows. */
  strength: number;
  /** For "tint": the oxide colour. */
  color?: string;
}

export interface SurfaceSigns {
  /** Visible bow out of true (mm). */
  warpMm: number;
  /** 0 matched bevels … 1 badly lopsided. */
  bevelSkew: number;
  /** How far misaligned folds stepped the layers (0..1). */
  patternDrift: number;
  marks: SurfaceMark[];
}

const vOf = (loc: Location, r: Rng) =>
  loc === "edge" || loc === "core" ? r.range(0.84, 0.97) : loc === "spine" ? r.range(0.04, 0.16) : loc === "ricasso" ? r.range(0.3, 0.8) : r.range(0.3, 0.72);

/** Surface evidence for every defect that physically shows. Etching makes cracks, seams and slag far plainer. */
export function surfaceSigns(b: Blade): SurfaceSigns {
  const etched = b.finish.etchant !== "none" ? 0.45 + 0.55 * clamp(b.finish.etchDepth) : 0;
  const lenMm = Math.max(50, b.geometry.lengthMm);
  const marks: SurfaceMark[] = [];
  const seedOf = (d: Defect) => `${b.id}:${d.kind}:${d.location}:${d.posU.toFixed(4)}`;
  for (const d of b.defects) {
    if (d.location === "tang") continue;
    const r = new Rng(seedOf(d));
    const u = d.location === "ricasso" ? clamp(d.posU, 0.01, 0.06) : clamp(d.posU, 0.03, 0.97);
    switch (d.kind) {
      case "quench-crack":
      case "forging-crack":
      case "twist-tear": {
        // Cracks that break the surface: short, jagged, running in from the edge (or across the bar for a tear).
        const across = d.kind !== "twist-tear";
        marks.push({ ref: d.id, kind: "hairline", u, v: across ? clamp(vOf(d.location, r) - 0.04, 0.05, 0.96) : vOf(d.location, r),
          len: clamp((d.flawMm * (across ? 2.2 : 3)) / lenMm, 0.008, 0.2), angle: across ? Math.PI / 2 + r.range(-0.35, 0.35) : r.range(0.5, 1.1),
          strength: clamp(d.severity * (0.35 + 0.65 * etched)) });
        break;
      }
      case "cold-shut":
        marks.push({ ref: d.id, kind: "seam", u, v: vOf(d.location, r), len: clamp((d.flawMm * 6) / lenMm, 0.02, 0.25), angle: r.range(-0.08, 0.08),
          strength: clamp(d.severity * (0.25 + 0.75 * etched)) });
        break;
      case "incomplete-weld":
      case "non-bonding-material": {
        // Unwelded layers open up where the grind cuts across them: seams along the layer lines.
        const n = 1 + Math.round(3 * d.severity);
        for (let i = 0; i < n; i++) {
          marks.push({ ref: d.id, kind: "seam", u: clamp(u + r.range(-0.25, 0.25), 0.04, 0.96), v: r.pick([r.range(0.8, 0.97), r.range(0.05, 0.2), r.range(0.3, 0.7)]),
            len: r.range(0.05, 0.22) * (0.5 + d.severity), angle: r.range(-0.06, 0.06), strength: clamp(d.severity * (0.3 + 0.7 * etched)) });
        }
        break;
      }
      case "inclusions":
        marks.push({ ref: d.id, kind: "specks", u, v: vOf(d.location, r), len: clamp(0.08 + 0.25 * d.severity, 0.05, 0.4), angle: 0,
          strength: clamp(d.severity * (0.3 + 0.7 * etched)) });
        break;
      case "grinding-burn":
        // Temper colours where the edge got too hot on the belt. A light etch doesn't hide them; a deep one darkens them.
        marks.push({ ref: d.id, kind: "tint", u, v: 0.9, len: clamp(0.04 + 0.1 * d.severity, 0.03, 0.18), angle: 0,
          strength: clamp(d.severity * (1 - 0.4 * etched)), color: heatColor(260 + 120 * d.severity, false) });
        break;
      case "burnt":
        marks.push({ ref: d.id, kind: "pits", u, v: vOf(d.location, r), len: clamp(0.1 + 0.3 * d.severity, 0.05, 0.5), angle: 0, strength: clamp(0.4 + 0.6 * d.severity) });
        break;
      case "liquid-metal-embrittlement":
        marks.push({ ref: d.id, kind: "hairline", u, v: r.range(0.3, 0.8), len: 0.12, angle: r.range(0, Math.PI), strength: clamp(d.severity * (0.2 + 0.8 * etched)) });
        break;
      default:
        break; // no surface evidence
    }
  }
  return { warpMm: b.warpMm, bevelSkew: b.geometry.bevelSkew ?? 0, patternDrift: b.pattern.drift ?? 0, marks };
}

/** Where on the blade a defect sits (u along, v across) — for the inspection camera. */
export function defectSpot(b: Blade, d: Defect): { u: number; v: number } {
  const r = new Rng(`${b.id}:${d.kind}:${d.location}:${d.posU.toFixed(4)}`);
  return { u: d.location === "ricasso" ? 0.03 : d.location === "tang" ? 0 : clamp(d.posU, 0.03, 0.97), v: vOf(d.location, r) };
}
