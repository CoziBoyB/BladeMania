// Builds a smooth, physically proportioned 3D blade mesh from the engine's blade
// type and the blade's real geometry (length, width, spine thickness, distal taper,
// grind, thickness behind the edge, edge angle). Regions (flats, primary grind,
// edge bevel, spine) are separate surfaces so shoulder lines stay crisp under
// HDR reflections. UV = (u along the blade, v spine→edge) so the Damascus pattern
// computed by the engine maps 1:1 onto the steel.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BladeType } from "../../src/engine/blades.js";

export const MM = 0.01; // scene units per millimetre

export interface BladeShapeInput {
  type: BladeType;
  lengthMm: number;
  widthMm: number;
  spineMm: number;
  behindEdgeMm: number;
  edgeAngle: number;
  grind: string;
  singleBevel: boolean;
  /** Chips along the edge: u position and depth in mm. */
  chips?: { u: number; depthMm: number }[];
  /** Keep only this u-range (broken blades). */
  uRange?: [number, number];
}

export interface Profile {
  top: (u: number) => number; // mm, spine side (or upper edge)
  bot: (u: number) => number; // mm, edge side
  double: boolean;
  /** Sori / curvature offset added to both lines. */
  bend: (u: number) => number;
  fuller: boolean;
}

const sm = (t: number) => t * t * (3 - 2 * t);
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

interface KnifeParams { tipY: number; a: number; b: number; drop?: "convex" | "concave" | "straight"; belly?: number; widen?: number; sori?: number; recurve?: number; brokenBack?: boolean }

function knife(W: number, p: KnifeParams): Pick<Profile, "top" | "bot" | "bend"> {
  const tipY = p.tipY * W;
  const shape = (t: number) => (p.drop === "concave" ? t * t : p.drop === "straight" ? t : 1 - (1 - t) ** 2);
  const width = (u: number) => W * (1 + (p.widen ?? 0) * (u - 0.3));
  const top = (u: number) => {
    if (p.brokenBack) return u < 0.62 ? 0.12 * W * (u / 0.62) : 0.12 * W - (0.12 * W + tipY) * ((u - 0.62) / 0.38);
    return u < p.a ? 0 : -tipY * shape((u - p.a) / (1 - p.a));
  };
  const bot = (u: number) => {
    const full = -width(u) - (p.recurve ? p.recurve * W * Math.sin(Math.PI * cl(u / 0.85)) : 0);
    if (u < p.b) return full;
    const t = (u - p.b) / (1 - p.b);
    return full + (full * -1 - tipY) * Math.pow(t, p.belly ?? 1.7);
  };
  const s = p.sori ?? 0;
  const bend = (u: number) => -s * W * 4 * u * (1 - u) + (s < 0 ? s * W * u * u * 2.2 : s * W * 0.9 * u * u);
  return { top, bot, bend };
}

function doubleEdged(W: number, point: number, leaf = 0, taperTo = 0.7, sharpness = 1.1): Pick<Profile, "top" | "bot" | "bend"> {
  const half = (u: number) => {
    let w = 0.5 * W * (1 - (1 - taperTo) * u + leaf * Math.sin(Math.PI * cl(u / point)));
    if (u > point) w *= 1 - Math.pow((u - point) / (1 - point), sharpness);
    return Math.max(0, w);
  };
  return { top: (u) => half(u), bot: (u) => -half(u), bend: () => 0 };
}

export function bladeProfile(t: BladeType, W: number): Profile {
  const mk = (x: Pick<Profile, "top" | "bot" | "bend">, double = false, fuller = false): Profile => ({ ...x, double, fuller });
  switch (t.id) {
    case "gyuto": return mk(knife(W, { tipY: 0.22, a: 0.72, b: 0.42, belly: 1.6 }));
    case "chefs": return mk(knife(W, { tipY: 0.28, a: 0.66, b: 0.38, belly: 1.5 }));
    case "santoku": return mk(knife(W, { tipY: 0.96, a: 0.6, b: 0.86, belly: 1.4 }));
    case "nakiri": return mk(knife(W, { tipY: 0.45, a: 0.95, b: 0.95, drop: "convex", belly: 1 }));
    case "cleaver": return mk(knife(W, { tipY: 0.5, a: 0.97, b: 0.97, drop: "straight", belly: 1 }));
    case "deba": return mk(knife(W, { tipY: 0.25, a: 0.6, b: 0.5, belly: 1.4 }));
    case "yanagiba": return mk(knife(W, { tipY: 0.18, a: 0.82, b: 0.7, belly: 1.4 }));
    case "edc": return mk(knife(W, { tipY: 0.38, a: 0.55, b: 0.52, belly: 1.6 }));
    case "hunter": return mk(knife(W, { tipY: 0.42, a: 0.52, b: 0.42, belly: 1.6 }));
    case "skinner": return mk(knife(W, { tipY: 0.22, a: 0.62, b: 0.28, belly: 1.4 }));
    case "bushcraft": return mk(knife(W, { tipY: 0.5, a: 0.65, b: 0.62, belly: 1.6 }));
    case "machete": return mk(knife(W, { tipY: 0.35, a: 0.82, b: 0.74, belly: 1.3, widen: 0.35 }));
    case "kukri": return mk(knife(W, { tipY: 0.55, a: 0.8, b: 0.78, belly: 1.5, sori: -0.9, recurve: 0.25 }));
    case "tanto": return mk(knife(W, { tipY: 0.32, a: 0.84, b: 0.86, drop: "straight", belly: 1 }));
    case "bowie": return mk(knife(W, { tipY: 0.38, a: 0.62, b: 0.55, drop: "concave", belly: 1.6 }));
    case "seax": return mk(knife(W, { tipY: 0.92, a: 0.62, b: 0.92, brokenBack: true, belly: 1 }));
    case "falchion": return mk(knife(W, { tipY: 0.3, a: 0.78, b: 0.72, belly: 1.3, widen: 0.3, drop: "concave" }));
    case "katana": case "wakizashi": return mk(knife(W, { tipY: 0.55, a: 0.94, b: 0.93, belly: 1.3, sori: 0.85, widen: -0.25 }));
    case "naginata": return mk(knife(W, { tipY: 0.35, a: 0.8, b: 0.72, belly: 1.6, sori: 1.2, widen: 0.2 }));
    case "sabre": return mk(knife(W, { tipY: 0.45, a: 0.88, b: 0.88, belly: 1.3, sori: 1.4, widen: -0.2 }));
    case "shamshir": return mk(knife(W, { tipY: 0.5, a: 0.9, b: 0.86, belly: 1.3, sori: 3.2, widen: -0.2 }));
    case "dao": return mk(knife(W, { tipY: 0.45, a: 0.86, b: 0.8, belly: 1.4, sori: 0.9, widen: 0.3 }));
    case "dagger": return mk(doubleEdged(W, 0.55, 0, 0.55, 1.0), true);
    case "spear": return mk(doubleEdged(W, 0.4, 0.4, 0.4, 1.2), true);
    case "gladius": return mk(doubleEdged(W, 0.86, 0.06, 0.9, 1.0), true, false);
    case "rapier": return mk(doubleEdged(W, 0.95, 0, 0.6, 1.0), true);
    case "jian": return mk(doubleEdged(W, 0.94, 0, 0.75, 1.4), true);
    case "viking": return mk(doubleEdged(W, 0.94, 0, 0.82, 1.6), true, true);
    case "arming": case "longsword": case "claymore": return mk(doubleEdged(W, 0.9, 0, 0.62, 1.2), true, true);
    default: return mk(knife(W, { tipY: 0.4, a: 0.6, b: 0.5 }));
  }
}

/** Cross-section thickness at x ∈ [0,1] from the thickest line (0) to the bevel shoulder (1). */
function grindThickness(grind: string, x: number, S: number, te: number) {
  x = cl(x);
  switch (grind) {
    case "hollow": return te + (S - te) * (1 - x) ** 2.2;
    case "convex": return te + (S - te) * (1 - x * x);
    default: return te + (S - te) * (1 - x);
  }
}
const grindStart = (grind: string, double: boolean) => {
  if (double) return 0;
  switch (grind) {
    case "full-flat": return 0.03;
    case "hollow": return 0.38;
    case "scandi": return 0.74;
    case "sabre": return 0.5;
    case "chisel": return 0.35;
    case "convex": return 0.12;
    default: return 0.35; // flat
  }
};

/** A grid patch over u-range × v-range. pos(u, v, side) → [x, y, z]. */
function patch(us: number[], vs: number[], pos: (u: number, v: number) => [number, number, number], flip: boolean) {
  const P: number[] = [], UV: number[] = [], I: number[] = [];
  for (const u of us) for (const v of vs) { P.push(...pos(u, v)); UV.push(u, v); }
  const nv = vs.length;
  for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < nv; j++) {
    const a = i * nv + j, b = (i + 1) * nv + j, c = (i + 1) * nv + j + 1, d = i * nv + j + 1;
    if (flip) I.push(a, d, b, b, d, c); else I.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

const lin = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

export interface BladeMeshes {
  /** Flats + primary grind (patterned steel). */
  body: THREE.BufferGeometry;
  /** Freshly honed edge bevel (bright polish). */
  bevel: THREE.BufferGeometry;
  /** Length in scene units and the y of the spine/edge at the heel (for fitting handles). */
  heel: { top: number; bot: number; thick: number };
  profile: Profile;
}

export function buildBlade(inp: BladeShapeInput): BladeMeshes {
  const W = inp.widthMm, L = inp.lengthMm;
  const prof = bladeProfile(inp.type, W);
  const S0 = Math.max(0.8, inp.spineMm);
  const S = (u: number) => S0 * (1 - 0.62 * Math.pow(u, 1.6)) + 0.15;
  const te = Math.max(0.12, inp.behindEdgeMm);
  // Bevel width (mm) from the real edge angle, exaggerated ×2.5 so it reads on screen.
  const bevelMm = Math.min(W * 0.12, 2.5 * (te / 2) / Math.tan((Math.max(8, inp.edgeAngle) * Math.PI) / 360));
  const chips = inp.chips ?? [];
  const chipAt = (u: number) => chips.reduce((a, c) => a + c.depthMm * Math.exp(-((((u - c.u) * L) / Math.max(1.2, c.depthMm * 1.4)) ** 2)), 0);
  const top = (u: number) => prof.top(u) + prof.bend(u);
  const bot = (u: number) => prof.bot(u) + prof.bend(u) + (prof.double ? 0 : chipAt(u));
  const [u0, u1] = inp.uRange ?? [0, 1];
  const N = Math.max(60, Math.round(L / 3));
  const us = lin(0, 1, N).map((t) => 1 - (1 - t) ** 1.25).map((t) => u0 + (u1 - u0) * t);
  const single = inp.singleBevel || inp.grind === "chisel";
  const g0 = grindStart(inp.grind, prof.double);
  const fuller = (u: number, x: number) => (prof.fuller && u < 0.72 ? 0.32 * S(u) * Math.max(0, 1 - (x / 0.22) ** 2) * sm(cl((0.72 - u) / 0.1)) : 0);

  // Thickness at (u, v): v=0 spine (or upper edge), v=1 edge.
  const thick = (u: number, v: number) => {
    const w = Math.max(1e-3, top(u) - bot(u));
    const vb = Math.max(0.5, 1 - bevelMm / w); // bevel shoulder in v
    if (prof.double) {
      const x = Math.abs(v - 0.5) * 2; // 0 centre ridge .. 1 edges
      const xb = Math.max(0.5, 1 - (2 * bevelMm) / w);
      if (x >= xb) return te * (1 - (x - xb) / (1 - xb)) + 0.02;
      return grindThickness(inp.grind === "hollow" ? "hollow" : "flat", x / xb, S(u), te) - fuller(u, x);
    }
    if (v >= vb) return te * (1 - (v - vb) / (1 - vb)) + 0.02;
    if (v <= g0) return S(u);
    return grindThickness(inp.grind, (v - g0) / (vb - g0), S(u), te);
  };
  const vbAt = (u: number) => Math.max(0.5, 1 - bevelMm / Math.max(1e-3, top(u) - bot(u)));
  const pos = (front: boolean) => (u: number, v: number): [number, number, number] => {
    const y = top(u) + (bot(u) - top(u)) * v;
    const t = thick(u, v);
    let z: number;
    if (single) z = front ? S(u) / 2 : S(u) / 2 - t; // chisel: one flat face
    else z = front ? t / 2 : -t / 2;
    return [u * L * MM, y * MM, z * MM];
  };
  // v-breakpoints are per-u (bevel shoulder moves with width); use normalised sub-ranges.
  const remap = (f: (u: number, v: number) => [number, number, number], a: (u: number) => number, b: (u: number) => number) =>
    (u: number, s: number) => f(u, a(u) + (b(u) - a(u)) * s);
  const bodyParts: THREE.BufferGeometry[] = [], bevelParts: THREE.BufferGeometry[] = [];
  const S10 = lin(0, 1, 10), S6 = lin(0, 1, 6), S3 = lin(0, 1, 3);
  for (const front of [true, false]) {
    const f = pos(front);
    const flip = !front;
    if (prof.double) {
      const xb = (u: number) => Math.max(0.5, 1 - (2 * bevelMm) / Math.max(1e-3, top(u) - bot(u)));
      const vTopB = (u: number) => 0.5 - xb(u) / 2, vBotB = (u: number) => 0.5 + xb(u) / 2;
      bodyParts.push(patch(us, S10, remap(f, vTopB, () => 0.5), flip));
      bodyParts.push(patch(us, S10, remap(f, () => 0.5, vBotB), flip));
      bevelParts.push(patch(us, S3, remap(f, () => 0, vTopB), flip));
      bevelParts.push(patch(us, S3, remap(f, vBotB, () => 1), flip));
    } else {
      if (g0 > 0.01 && !(single && !front)) bodyParts.push(patch(us, S6, remap(f, () => 0, () => g0), flip));
      if (single && !front) bodyParts.push(patch(us, S10, remap(f, () => 0, vbAt), flip));
      else bodyParts.push(patch(us, S10, remap(f, () => g0, vbAt), flip));
      bevelParts.push(patch(us, S3, remap(f, vbAt, () => 1), flip));
    }
  }
  if (!prof.double) {
    // Spine: a rounded strip joining the two faces at v = 0.
    const fF = pos(true), fB = pos(false);
    bodyParts.push(patch(us, S6, (u, s) => {
      const a = fF(u, 0), b = fB(u, 0);
      const bulge = Math.sin(Math.PI * s) * S(u) * 0.12 * MM;
      return [a[0], a[1] + bulge, a[2] + (b[2] - a[2]) * s];
    }, false));
  }
  // Heel cap (hidden by the guard but closes the shell).
  const uh = us[0];
  bodyParts.push(patch([uh, uh + 1e-4], S6, (u, s) => {
    const fF = pos(true), fB = pos(false);
    const v = s;
    return u === uh ? fF(uh, v) : fB(uh, v);
  }, true));
  const body = mergeGeometries(bodyParts, false)!;
  const bevel = mergeGeometries(bevelParts, false)!;
  return { body, bevel, heel: { top: top(0) * MM, bot: bot(0) * MM, thick: S(0) * MM }, profile: prof };
}
