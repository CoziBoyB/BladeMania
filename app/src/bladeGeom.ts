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
  /** Visible warp (mm) — drawn exaggerated so it can be sighted like a real smith would. */
  warpMm?: number;
  /** 0 matched bevels … 1 badly lopsided (one bevel wider than the other). */
  bevelSkew?: number;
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
  // sori > 0: the tip rises toward the spine side (katana, sabre) on a one-sided arc; the chord
  // deviation (the sori smiths quote) is a quarter of the tip rise. sori < 0: the blade droops toward
  // the edge from a third of the way out (kukri).
  const bend = (u: number) => (s >= 0 ? s * W * u * u : s * W * Math.pow(cl((u - 0.25) / 0.75), 2));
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
    case "cleaver": return mk(knife(W, { tipY: 0.06, a: 0.985, b: 0.9, drop: "straight", belly: 3.5 }));
    case "deba": return mk(knife(W, { tipY: 0.25, a: 0.6, b: 0.5, belly: 1.4 }));
    case "yanagiba": return mk(knife(W, { tipY: 0.18, a: 0.82, b: 0.7, belly: 1.4 }));
    case "edc": return mk(knife(W, { tipY: 0.38, a: 0.55, b: 0.52, belly: 1.6 }));
    case "hunter": return mk(knife(W, { tipY: 0.42, a: 0.52, b: 0.42, belly: 1.6 }));
    case "skinner": return mk(knife(W, { tipY: 0.22, a: 0.62, b: 0.28, belly: 1.4 }));
    case "bushcraft": return mk(knife(W, { tipY: 0.5, a: 0.65, b: 0.62, belly: 1.6 }));
    case "machete": return mk(knife(W, { tipY: 0.35, a: 0.82, b: 0.74, belly: 1.3, widen: 0.35 }));
    case "kukri": return mk(knife(W, { tipY: 0.5, a: 0.78, b: 0.8, belly: 1.6, sori: -1.4, recurve: 0.12, widen: 0.35 }));
    case "tanto": return mk(knife(W, { tipY: 0.32, a: 0.84, b: 0.86, drop: "straight", belly: 1 }));
    case "bowie": return mk(knife(W, { tipY: 0.5, a: 0.6, b: 0.62, drop: "concave", belly: 1.8 }));
    case "seax": return mk(knife(W, { tipY: 0.92, a: 0.62, b: 0.92, brokenBack: true, belly: 1 }));
    case "falchion": return mk(knife(W, { tipY: 0.3, a: 0.78, b: 0.72, belly: 1.3, widen: 0.3, drop: "concave" }));
    case "katana": case "wakizashi": return mk(knife(W, { tipY: 0.55, a: 0.94, b: 0.93, belly: 1.3, sori: 2.3, widen: -0.25 }));
    case "naginata": return mk(knife(W, { tipY: 0.35, a: 0.8, b: 0.72, belly: 1.6, sori: 2.9, widen: 0.2 }));
    case "sabre": return mk(knife(W, { tipY: 0.45, a: 0.88, b: 0.88, belly: 1.3, sori: 5, widen: -0.2 }));
    case "shamshir": return mk(knife(W, { tipY: 0.5, a: 0.9, b: 0.86, belly: 1.3, sori: 11, widen: -0.2 }));
    case "dao": return mk(knife(W, { tipY: 0.45, a: 0.86, b: 0.8, belly: 1.4, sori: 3, widen: 0.3 }));
    case "dagger": return mk(doubleEdged(W, 0.55, 0, 0.55, 1.0), true);
    case "spear": { const leaf = (u: number) => (0.5 * W * Math.pow(1 - cl(u), 1.1) * (0.3 + 2.2 * u)) / 0.67; return mk({ top: leaf, bot: (u) => -leaf(u), bend: () => 0 }, true); }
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
type PatchFn = ((u: number, v: number) => [number, number, number]) & { vOf?: (u: number, s: number) => number };
function patch(us: number[], vs: number[], pos: PatchFn, flip: boolean) {
  const P: number[] = [], UV: number[] = [], I: number[] = [];
  // UV v is the true spine→edge coordinate (not the patch-local one), so every
  // region samples the same texture position and marks land once, where they are.
  for (const u of us) for (const v of vs) { P.push(...pos(u, v)); UV.push(u, pos.vOf ? pos.vOf(u, v) : v); }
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
  /** Point on the front face at (u along, v spine→edge), in blade-local scene units. */
  at: (u: number, v: number) => THREE.Vector3;
  /** Axe heads only: where the eye is, for the haft. */
  eye?: { x: number; y: number; ry: number; rz: number; topX: number; botX: number };
}

export function buildBlade(inp: BladeShapeInput): BladeMeshes {
  if (inp.type.cls === "axe") return buildAxe(inp);
  const W = inp.widthMm, L = inp.lengthMm;
  const prof = bladeProfile(inp.type, W);
  const S0 = Math.max(0.8, inp.spineMm);
  const S = (u: number) => S0 * (1 - 0.62 * Math.pow(u, 1.6)) + 0.15;
  const te = Math.max(0.12, inp.behindEdgeMm);
  // Bevel width (mm) from the real edge angle, exaggerated ×2.5 so it reads on screen.
  const bevelBase = Math.min(W * 0.12, 2.5 * (te / 2) / Math.tan((Math.max(8, inp.edgeAngle) * Math.PI) / 360));
  // A lopsided grind: one bevel wide, the other narrow.
  const skew = cl(inp.bevelSkew ?? 0);
  const bevelSide = (front: boolean) => Math.min(W * 0.22, bevelBase * (front ? 1 + 1.1 * skew : Math.max(0.3, 1 - 0.6 * skew)));
  // Warp: a bow in the plane plus a sideways dog-leg (×2.5 / ×4 so it can be sighted).
  const wMm = Math.max(0, inp.warpMm ?? 0);
  const warpY = (u: number) => wMm * 2.5 * u * u;
  const warpZ = (u: number) => wMm * 4 * u * u;
  const chips = inp.chips ?? [];
  const chipAt = (u: number) => chips.reduce((a, c) => a + c.depthMm * Math.exp(-((((u - c.u) * L) / Math.max(1.2, c.depthMm * 1.4)) ** 2)), 0);
  const top = (u: number) => prof.top(u) + prof.bend(u) + warpY(u);
  const bot = (u: number) => prof.bot(u) + prof.bend(u) + warpY(u) + (prof.double ? 0 : chipAt(u));
  const [u0, u1] = inp.uRange ?? [0, 1];
  const N = Math.max(60, Math.round(L / 3));
  const us = lin(0, 1, N).map((t) => 1 - (1 - t) ** 1.25).map((t) => u0 + (u1 - u0) * t);
  const single = inp.singleBevel || inp.grind === "chisel";
  const g0 = grindStart(inp.grind, prof.double);
  const fuller = (u: number, x: number) => (prof.fuller && u < 0.72 ? 0.32 * S(u) * Math.max(0, 1 - (x / 0.22) ** 2) * sm(cl((0.72 - u) / 0.1)) : 0);

  // Thickness at (u, v): v=0 spine (or upper edge), v=1 edge. bm = this side's bevel width.
  const thick = (u: number, v: number, bm: number) => {
    const w = Math.max(1e-3, top(u) - bot(u));
    const vb = Math.max(0.5, 1 - bm / w); // bevel shoulder in v
    if (prof.double) {
      const x = Math.abs(v - 0.5) * 2; // 0 centre ridge .. 1 edges
      const xb = Math.max(0.5, 1 - (2 * bm) / w);
      if (x >= xb) return te * (1 - (x - xb) / (1 - xb)) + 0.02;
      return grindThickness(inp.grind === "hollow" ? "hollow" : "flat", x / xb, S(u), te) - fuller(u, x);
    }
    if (v >= vb) return te * (1 - (v - vb) / (1 - vb)) + 0.02;
    if (v <= g0) return S(u);
    return grindThickness(inp.grind, (v - g0) / (vb - g0), S(u), te);
  };
  const vbAt = (bm: number) => (u: number) => Math.max(0.5, 1 - bm / Math.max(1e-3, top(u) - bot(u)));
  const pos = (front: boolean) => {
    const bm = bevelSide(front);
    return (u: number, v: number): [number, number, number] => {
      const y = top(u) + (bot(u) - top(u)) * v;
      const t = thick(u, v, bm);
      let z: number;
      if (single) z = front ? S(u) / 2 : S(u) / 2 - t; // chisel: one flat face
      else z = front ? t / 2 : -t / 2;
      return [u * L * MM, y * MM, (z + warpZ(u)) * MM];
    };
  };
  // v-breakpoints are per-u (bevel shoulder moves with width); use normalised sub-ranges.
  const remap = (f: (u: number, v: number) => [number, number, number], a: (u: number) => number, b: (u: number) => number) => {
    const vOf = (u: number, s: number) => a(u) + (b(u) - a(u)) * s;
    return Object.assign((u: number, s: number) => f(u, vOf(u, s)), { vOf });
  };
  const bodyParts: THREE.BufferGeometry[] = [], bevelParts: THREE.BufferGeometry[] = [];
  const S10 = lin(0, 1, 10), S6 = lin(0, 1, 6), S3 = lin(0, 1, 3);
  for (const front of [true, false]) {
    const f = pos(front);
    const flip = !front;
    const bm = bevelSide(front);
    const vb = vbAt(bm);
    if (prof.double) {
      const xb = (u: number) => Math.max(0.5, 1 - (2 * bm) / Math.max(1e-3, top(u) - bot(u)));
      const vTopB = (u: number) => 0.5 - xb(u) / 2, vBotB = (u: number) => 0.5 + xb(u) / 2;
      bodyParts.push(patch(us, S10, remap(f, vTopB, () => 0.5), flip));
      bodyParts.push(patch(us, S10, remap(f, () => 0.5, vBotB), flip));
      bevelParts.push(patch(us, S3, remap(f, () => 0, vTopB), flip));
      bevelParts.push(patch(us, S3, remap(f, vBotB, () => 1), flip));
    } else {
      if (g0 > 0.01 && !(single && !front)) bodyParts.push(patch(us, S6, remap(f, () => 0, () => g0), flip));
      if (single && !front) bodyParts.push(patch(us, S10, remap(f, () => 0, vb), flip));
      else bodyParts.push(patch(us, S10, remap(f, () => g0, vb), flip));
      bevelParts.push(patch(us, S3, remap(f, vb, () => 1), flip));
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
  const front = pos(true);
  const at = (u: number, v: number) => new THREE.Vector3(...front(cl(u), cl(v)));
  return { body, bevel, heel: { top: top(0) * MM, bot: bot(0) * MM, thick: S(0) * MM }, profile: prof, at };
}

// ---------------------------------------------------------------------------
// Axe heads. Laid out like a knife (poll up, bit down, edge running along x,
// hand to the left) so the same UVs apply: u runs along the cutting edge from
// the beard/heel (u=0, haft side) to the toe (u=1), v runs poll → bit. The haft
// goes through the eye parallel to the edge, flush with the top of the head.
// ---------------------------------------------------------------------------
/**
 * Silhouette of each axe pattern (fractions of head length D / edge length E).
 * eyeV: eye depth from the poll; h0: eye height / E; topShare: how much of the flare goes
 * toward the toe (rest is the beard); toePow/beardPow: how late each side flares (higher =
 * longer straight neck, then a sudden flare); bow: edge convexity; waist: neck narrowing
 * behind the eye; double: a second bit mirrored through the eye.
 */
interface AxeShape { eyeV: number; h0: number; topShare: number; beardPow: number; toePow: number; bow: number; waist: number; double?: boolean }
function axeShape(id: string): AxeShape {
  switch (id) {
    // Viking: thin neck, small toe, a long beard hooking back toward the hand.
    case "bearded-axe": return { eyeV: 0.26, h0: 0.36, topShare: 0.1, beardPow: 2.8, toePow: 1.4, bow: 0.04, waist: 0.22 };
    // Dayton/American felling: long, heavy, symmetric cheeks that flare gently to a wide bit.
    case "felling-axe": return { eyeV: 0.27, h0: 0.52, topShare: 0.5, beardPow: 1.35, toePow: 1.35, bow: 0.1, waist: 0.06 };
    // Tomahawk: slim neck, narrow bit flaring only at the very end, small poll.
    case "tomahawk": return { eyeV: 0.2, h0: 0.55, topShare: 0.5, beardPow: 2.6, toePow: 2.6, bow: 0.12, waist: 0.3 };
    // Double-bit: two identical bits either side of a central eye.
    case "double-bit": return { eyeV: 0.14, h0: 0.5, topShare: 0.5, beardPow: 1.4, toePow: 1.4, bow: 0.1, waist: 0.08, double: true };
    // Dane axe: thin, very wide crescent with horns both ways.
    case "dane-axe": return { eyeV: 0.2, h0: 0.18, topShare: 0.42, beardPow: 2.3, toePow: 2.1, bow: 0.2, waist: 0.25 };
    default: return { eyeV: 0.3, h0: 0.56, topShare: 0.36, beardPow: 1.6, toePow: 1.6, bow: 0.08, waist: 0.1 }; // hatchet
  }
}

/** Mirror a geometry through y = 0 (for the second bit of a double-bit axe). */
function mirrorY(g: THREE.BufferGeometry) {
  const m = g.clone();
  m.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1));
  const idx = m.getIndex();
  if (idx) { const a = idx.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } idx.needsUpdate = true; }
  return m;
}

export function buildAxe(inp: BladeShapeInput): BladeMeshes {
  const a = axeShape(inp.type.id);
  // A double-bit is built as one bit from the eye centre outward, then mirrored.
  const D = a.double ? inp.lengthMm / 2 : inp.lengthMm; // poll (or eye centre) → bit
  const E = inp.widthMm; // length of the cutting edge
  const T = Math.max(8, inp.spineMm);
  const te = Math.max(0.4, inp.behindEdgeMm);
  const halfH = (a.h0 * E) / 2;
  const F = E - 2 * halfH;
  const xc = halfH + (1 - a.topShare) * F; // eye centre along the edge direction
  const ramp = (v: number, p: number) => (v <= a.eyeV ? 0 : Math.pow((v - a.eyeV) / (1 - a.eyeV), p));
  // Neck: narrows just behind the eye before the flare.
  const neck = (v: number) => (v <= a.eyeV ? 0 : a.waist * halfH * Math.sin(Math.PI * cl((v - a.eyeV) / (0.75 * (1 - a.eyeV)))));
  const xTop = (v: number) => xc + halfH - neck(v) + a.topShare * F * ramp(v, a.toePow);
  const xBot = (v: number) => xc - halfH + neck(v) - (1 - a.topShare) * F * ramp(v, a.beardPow);
  const skew = cl(inp.bevelSkew ?? 0);
  const bevelBase = Math.min(D * 0.14, 2.5 * (te / 2) / Math.tan((Math.max(8, inp.edgeAngle) * Math.PI) / 360));
  const bevelSide = (front: boolean) => bevelBase * (front ? 1 + 1.1 * skew : Math.max(0.3, 1 - 0.6 * skew));
  const chips = inp.chips ?? [];
  const chipAt = (u: number) => chips.reduce((s, c) => s + c.depthMm * Math.exp(-((((u - c.u) * E) / Math.max(1.2, c.depthMm * 1.4)) ** 2)), 0);
  const wMm = Math.max(0, inp.warpMm ?? 0);
  const xy = (u: number, v: number): [number, number] => {
    const x = xBot(v) + (xTop(v) - xBot(v)) * u;
    // Convex bit: the middle of the edge reaches furthest.
    let y = -v * D + a.bow * D * Math.pow(v, 6) * (2 * u - 1) ** 2;
    y += chipAt(u) * sm(cl((v - 0.85) / 0.15));
    return [x, y];
  };
  const thick = (v: number, bm: number) => {
    const vb = Math.max(0.6, 1 - bm / D);
    if (v >= vb) return te * (1 - (v - vb) / (1 - vb)) + 0.03;
    if (v <= a.eyeV) return T;
    const x = (v - a.eyeV) / (vb - a.eyeV);
    const t0 = T * (1 - 0.32 * sm(cl(x / 0.18)));
    return te + (t0 - te) * (1 - x * x); // convex cheeks
  };
  const pos = (front: boolean) => {
    const bm = bevelSide(front);
    return (u: number, v: number): [number, number, number] => {
      const [x, y] = xy(u, v);
      const t = thick(v, bm);
      const z = (front ? t / 2 : -t / 2) + wMm * 3 * u * u;
      return [x * MM, y * MM, z * MM];
    };
  };
  const us = lin(0, 1, 48);
  const S12 = lin(0, 1, 24), S3 = lin(0, 1, 3), S4 = lin(0, 1, 4);
  const bodyParts: THREE.BufferGeometry[] = [], bevelParts: THREE.BufferGeometry[] = [];
  for (const front of [true, false]) {
    const f = pos(front), flip = !front;
    const vb = Math.max(0.6, 1 - bevelSide(front) / D);
    bodyParts.push(patch(us, S12, Object.assign((u: number, s: number) => f(u, s * vb), { vOf: (_u: number, s: number) => s * vb }), flip));
    bevelParts.push(patch(us, S3, Object.assign((u: number, s: number) => f(u, vb + (1 - vb) * s), { vOf: (_u: number, s: number) => vb + (1 - vb) * s }), flip));
  }
  const fF = pos(true), fB = pos(false);
  // Poll (v=0), toe side (u=1) and heel/beard side (u=0) close the solid head.
  bodyParts.push(patch(us, S4, (u, s) => { const p = fF(u, 0), q = fB(u, 0); return [p[0], p[1] + Math.sin(Math.PI * s) * T * 0.05 * MM, p[2] + (q[2] - p[2]) * s]; }, true));
  const vs = lin(0, 1, 40);
  for (const [uu, flip] of [[1, true], [0, false]] as const) {
    bodyParts.push(patch(vs, S4, (v, s) => { const p = fF(uu, v), q = fB(uu, v); return [p[0], p[1], p[2] + (q[2] - p[2]) * s]; }, flip));
  }
  // patch() wrote (v, s) into the UVs of the side strips; fine for steel noise.
  if (a.double) { for (const g of [...bodyParts]) bodyParts.push(mirrorY(g)); for (const g of [...bevelParts]) bevelParts.push(mirrorY(g)); }
  const body = mergeGeometries(bodyParts, false)!;
  const bevel = mergeGeometries(bevelParts, false)!;
  const at = (u: number, v: number) => new THREE.Vector3(...fF(cl(u), cl(v)));
  const eyeDepth = a.eyeV * D;
  if (a.double) {
    const prof2: Profile = { top: () => D, bot: () => -D, double: true, bend: () => 0, fuller: false };
    return {
      body, bevel, profile: prof2, at,
      heel: { top: D * MM, bot: -D * MM, thick: T * MM },
      eye: { x: xc * MM, y: 0, ry: eyeDepth * 0.8 * MM, rz: T * 0.36 * MM, topX: (xc + halfH) * MM, botX: (xc - halfH) * MM },
    };
  }
  const prof: Profile = { top: () => 0, bot: () => -D, double: false, bend: () => 0, fuller: false };
  return {
    body, bevel, profile: prof, at,
    heel: { top: 0, bot: -D * MM, thick: T * MM },
    eye: { x: xc * MM, y: (-eyeDepth * 0.55) * MM, ry: eyeDepth * 0.34 * MM, rz: T * 0.36 * MM, topX: (xc + halfH) * MM, botX: (xc - halfH) * MM },
  };
}
