// Textures. The steel surface is computed by the ENGINE (pattern geometry from
// patternCoord, layer tones from layerColor after etch / heat colour / anodise),
// then rendered under real HDR lighting. Wood and cord come from open-licensed
// scanned PBR textures (Khronos glTF Sample Assets, CC BY 4.0).

import * as THREE from "three";
import * as E from "../../src/engine/index.js";
import woodAlbedo from "../assets/tex/chair_wood_albedo.jpg";
import woodNormal from "../assets/tex/chair_wood_normal.jpg";
import woodRough from "../assets/tex/chair_wood_roughness0.jpg";
import cordAlbedo from "../assets/tex/Brown_BaseColor.webp";
import cordNormal from "../assets/tex/Brown_Normal.webp";

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
function tex(url: string, srgb: boolean, repeat: [number, number] = [1, 1]) {
  const key = url.slice(0, 64) + url.length + srgb + repeat;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return t;
}

export const WOODS: Record<string, { name: string; tint: string; rough: number }> = {
  walnut: { name: "Walnut", tint: "#7a5233", rough: 0.55 },
  oak: { name: "Oak", tint: "#b8925f", rough: 0.6 },
  ebony: { name: "Ebony", tint: "#2a211c", rough: 0.35 },
  rosewood: { name: "Rosewood", tint: "#6e2e22", rough: 0.45 },
  ho: { name: "Magnolia (hō)", tint: "#a8a17a", rough: 0.6 },
  maple: { name: "Curly maple", tint: "#d9b77e", rough: 0.5 },
};

export function woodMaterial(kind: keyof typeof WOODS | string, repeat: [number, number] = [1, 2]) {
  const w = WOODS[kind] ?? WOODS.walnut;
  return new THREE.MeshPhysicalMaterial({
    map: tex(woodAlbedo, true, repeat), normalMap: tex(woodNormal, false, repeat), roughnessMap: tex(woodRough, false, repeat),
    color: new THREE.Color(w.tint).multiplyScalar(1.6), roughness: w.rough + 0.3, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
}

/** Handle scales/wraps the player can fit after heat treatment: woods plus common synthetics and wraps. */
export const HANDLES: Record<string, { name: string; tint: string; kind: "wood" | "synthetic" | "wrap"; blurb: string }> = {
  walnut: { name: "Walnut", tint: "#7a5233", kind: "wood", blurb: "Classic, warm, stable" },
  oak: { name: "Oak", tint: "#b8925f", kind: "wood", blurb: "Tough, cheap, grippy" },
  ebony: { name: "Ebony", tint: "#2a211c", kind: "wood", blurb: "Dense, glossy, heavy" },
  rosewood: { name: "Rosewood", tint: "#6e2e22", kind: "wood", blurb: "Oily, water-resistant" },
  ho: { name: "Magnolia (hō)", tint: "#a8a17a", kind: "wood", blurb: "Light, Japanese style" },
  maple: { name: "Curly maple", tint: "#d9b77e", kind: "wood", blurb: "Shimmering figure" },
  hickory: { name: "Hickory", tint: "#c49a63", kind: "wood", blurb: "Shock-proof: axe hafts" },
  micarta: { name: "Canvas Micarta", tint: "#6b6447", kind: "synthetic", blurb: "Grippy when wet, near indestructible" },
  g10: { name: "G10", tint: "#1e2621", kind: "synthetic", blurb: "Fibreglass: light, rot-proof" },
  cord: { name: "Paracord wrap", tint: "#1c2233", kind: "wrap", blurb: "Cheap, grippy, field-replaceable" },
  leather: { name: "Stacked leather", tint: "#5a3a22", kind: "wrap", blurb: "Traditional, warm in hand" },
};

export function handleMaterial(id: string, repeat: [number, number] = [1, 2]) {
  const h = HANDLES[id] ?? HANDLES.walnut;
  if (h.kind === "wood") return WOODS[id] ? woodMaterial(id, repeat) : woodWith(h.tint, 0.5, repeat);
  if (h.kind === "wrap") return cordMaterial(h.tint, [repeat[0] * 2, repeat[1] * 3]);
  const m = new THREE.MeshPhysicalMaterial({
    map: tex(woodAlbedo, true, [repeat[0] * 3, repeat[1] * 0.6]), normalMap: tex(cordNormal, false, [repeat[0] * 4, repeat[1] * 4]),
    color: new THREE.Color(h.tint).multiplyScalar(1.5), roughness: 0.8, metalness: 0, normalScale: new THREE.Vector2(0.25, 0.25),
  });
  return m;
}

function woodWith(tint: string, rough: number, repeat: [number, number]) {
  return new THREE.MeshPhysicalMaterial({
    map: tex(woodAlbedo, true, repeat), normalMap: tex(woodNormal, false, repeat), roughnessMap: tex(woodRough, false, repeat),
    color: new THREE.Color(tint).multiplyScalar(1.6), roughness: rough + 0.3, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4,
  });
}

export function cordMaterial(tint = "#1c2233", repeat: [number, number] = [2, 6]) {
  return new THREE.MeshPhysicalMaterial({
    map: tex(cordAlbedo, true, repeat), normalMap: tex(cordNormal, false, repeat), color: new THREE.Color(tint).multiplyScalar(2.2),
    roughness: 0.85, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(tint).multiplyScalar(2.5),
  });
}

export function propTextures() {
  return { woodAlbedo: tex(woodAlbedo, true, [1, 1]), woodNormal: tex(woodNormal, false, [1, 1]), cordAlbedo: tex(cordAlbedo, true, [2, 2]), cordNormal: tex(cordNormal, false, [2, 2]) };
}

// ---------------------------------------------------------------------------
// Steel surface from the engine
// ---------------------------------------------------------------------------
const rgbOf = (hx: string) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));

export interface SteelMaps { map: THREE.CanvasTexture; rough: THREE.CanvasTexture; edge?: THREE.CanvasTexture }

/** Paint the blade's etched pattern (colour + roughness) from engine physics. */
export function steelMaps(b: E.Blade, double: boolean, W = 1024, H = 256, prev?: SteelMaps): SteelMaps {
  const c1 = (prev?.map.image as HTMLCanvasElement) ?? document.createElement("canvas");
  const c2 = (prev?.rough.image as HTMLCanvasElement) ?? document.createElement("canvas");
  c1.width = c2.width = W; c1.height = c2.height = H;
  const x1 = c1.getContext("2d")!, x2 = c2.getContext("2d")!;
  const img = x1.createImageData(W, H), rim = x2.createImageData(W, H);
  const d = img.data, rd = rim.data;
  const body = b.sections.find((s) => s.role === "body")!;
  const core = b.sections.find((s) => s.role === "core");
  const seq = body.items.map((i) => i.materialId);
  const layersVis = Math.max(1, Math.min(E.totalLayers(b), b.pattern.kind === "mono" ? 1 : 48));
  const colors = new Map<string, number[]>();
  const tone = new Map<string, number>();
  const col = (id: string) => {
    let c = colors.get(id);
    if (!c) { c = rgbOf(E.layerColor(id, b.finish)); colors.set(id, c); }
    return c;
  };
  const toneOf = (id: string) => {
    let t = tone.get(id);
    if (t === undefined) { const m = E.getMaterial(id); t = m.base === "Fe" ? E.etchTone(m) : 0.8; tone.set(id, t); }
    return t;
  };
  const etched = b.finish.etchant !== "none" ? b.finish.etchDepth : 0;
  const clay = b.ht.clay && b.ht.quench;
  const wootzOk = b.construction === "wootz" && b.wootzCycles >= 4;
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const ev = double ? Math.abs(v - 0.5) * 2 : v; // distance toward the edge
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      let id: string;
      const coreZone = core && (b.construction === "warikomi" ? ev > 0.55 + 0.03 * Math.sin(u * 30) : ev > 0.62 + 0.04 * Math.sin(u * 22));
      if (coreZone && core) id = core.items[0].materialId;
      else if (b.pattern.kind === "mono" || seq.length === 1) id = seq[0];
      else {
        const s = E.patternCoord(b.pattern, u, double ? ev : v);
        id = seq[((Math.floor(s * layersVis) % seq.length) + seq.length) % seq.length];
      }
      let [r, g, bl] = col(id);
      let rough = 0.16 + etched * (1 - toneOf(id)) * 0.45;
      if (wootzOk) {
        const s = E.patternCoord({ kind: "wootz", seed: b.pattern.seed }, u, v);
        const k = Math.sin(s * 40) > 0.2 ? 1.22 : 0.82;
        r *= k; g *= k; bl *= k;
        rough += k > 1 ? -0.04 : 0.08;
      }
      if (clay) {
        const line = 0.62 + 0.07 * Math.sin(u * 45) + 0.03 * Math.sin(u * 131) + 0.015 * Math.sin(u * 377);
        if (ev > line) { r = r * 0.72 + 72; g = g * 0.72 + 73; bl = bl * 0.72 + 75; rough -= 0.05; }
        else if (ev > line - 0.035) { const n = 0.5 + 0.5 * Math.sin(u * 900 + v * 300); r = r * 0.55 + 110 * (0.8 + 0.2 * n); g = g * 0.55 + 112; bl = bl * 0.55 + 116; }
      }
      const o = (y * W + x) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = 255;
      const rv = Math.max(0.05, Math.min(1, rough)) * 255;
      rd[o] = rv; rd[o + 1] = rv; rd[o + 2] = rv; rd[o + 3] = 255;
    }
  }
  x1.putImageData(img, 0, 0);
  x2.putImageData(rim, 0, 0);
  if (prev) { prev.map.needsUpdate = true; prev.rough.needsUpdate = true; return prev; }
  // Canvas row 0 is the spine (v = 0), matching the mesh UVs, so no vertical flip.
  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.flipY = false;
  const rough = new THREE.CanvasTexture(c2);
  rough.anisotropy = 8;
  rough.flipY = false;
  return { map, rough };
}

/**
 * Paint what a smith could physically see on the steel (from E.surfaceSigns):
 * surface cracks, open weld seams, slag specks, grinding-burn temper colours
 * and burnt pitting. Drawn into the colour + roughness maps and into a
 * separate edge map for the honed bevel. No words, no hints: just the marks.
 */
export function paintSigns(maps: SteelMaps, signs: E.SurfaceSigns, lengthMm: number, widthMm: number, double: boolean, seed: string) {
  const cMap = maps.map.image as HTMLCanvasElement;
  const W = cMap.width, H = cMap.height;
  if (!maps.edge) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    maps.edge = new THREE.CanvasTexture(c);
    maps.edge.colorSpace = THREE.SRGBColorSpace;
    maps.edge.anisotropy = 8;
    maps.edge.flipY = false;
  }
  const cEdge = maps.edge.image as HTMLCanvasElement;
  cEdge.width = W; cEdge.height = H;
  const xe = cEdge.getContext("2d")!;
  xe.fillStyle = "#ffffff";
  xe.fillRect(0, 0, W, H);
  const xm = cMap.getContext("2d")!, xr = (maps.rough.image as HTMLCanvasElement).getContext("2d")!;
  // px per mm along each axis
  const pu = W / Math.max(20, lengthMm), pv = H / Math.max(5, widthMm);
  const r = new E.Rng(seed + ":signs");
  const vy = (v: number) => v * (H - 1);
  const kpx = W / 1024; // line widths were tuned on a 1024-px-wide map
  for (const m of signs.marks) {
    const a = 0.25 + 0.75 * m.strength;
    const x0 = m.u * (W - 1), y0 = vy(m.v);
    const lenMm = m.len * lengthMm;
    const dx = Math.cos(m.angle) * pu, dy = Math.sin(m.angle) * pv;
    const line = (ctxs: [CanvasRenderingContext2D, string][], pts: [number, number][], w: number) => {
      for (const [x, col] of ctxs) {
        x.save();
        x.strokeStyle = col; x.lineWidth = w * kpx; x.lineJoin = "round"; x.lineCap = "round";
        x.beginPath();
        pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
        x.stroke();
        x.restore();
      }
    };
    switch (m.kind) {
      case "hairline": {
        // Jagged crack, branching once.
        const n = Math.max(4, Math.round(lenMm * 1.5));
        const pts: [number, number][] = [];
        let px = x0, py = y0;
        for (let i = 0; i <= n; i++) {
          pts.push([px, py]);
          const s = lenMm / n;
          const j = r.range(-0.6, 0.6);
          px += (dx * Math.cos(j) - dy * Math.sin(j) * (pu / pv)) * s;
          py += (dy * Math.cos(j) + dx * Math.sin(j) * (pv / pu)) * s;
        }
        const dark = `rgba(18,14,12,${a})`;
        line([[xm, dark], [xe, dark]], pts, 1.6);
        line([[xr, `rgba(245,245,245,${a})`]], pts, 3);
        const k = Math.floor(n * r.range(0.3, 0.6));
        const br: [number, number][] = [pts[k]];
        let bx = pts[k][0], by = pts[k][1];
        for (let i = 0; i < n / 3; i++) { bx += r.range(-1.5, 1.5) * pu + dx * 0.4; by += r.range(-1.5, 1.5) * pv * 0.5 + dy * 0.4; br.push([bx, by]); }
        line([[xm, `rgba(18,14,12,${a * 0.7})`], [xe, `rgba(18,14,12,${a * 0.7})`]], br, 1);
        break;
      }
      case "seam": {
        // An open weld line along the layers: dark, wavy, broken in places.
        const n = Math.max(6, Math.round(lenMm));
        let pts: [number, number][] = [];
        const segs: [number, number][][] = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n - 0.5;
          const px = x0 + dx * lenMm * t, py = y0 + dy * lenMm * t + Math.sin(i * 0.9 + x0) * 1.2;
          if (r.chance(0.12) && pts.length > 1) { segs.push(pts); pts = []; }
          pts.push([px, py]);
        }
        segs.push(pts);
        for (const sgm of segs) {
          line([[xm, `rgba(30,26,24,${a})`], [xe, `rgba(30,26,24,${a})`]], sgm, 1.8);
          line([[xm, `rgba(255,255,255,${a * 0.25})`]], sgm.map(([px, py]) => [px, py + 1.6] as [number, number]), 0.8);
          line([[xr, `rgba(235,235,235,${a})`]], sgm, 3.5);
        }
        break;
      }
      case "specks": {
        const n = Math.round(10 + 140 * m.strength * m.len);
        const rx = (lenMm * pu) / 2, ry = Math.min(H * 0.35, rx * 0.4);
        for (let i = 0; i < n; i++) {
          const t = r.next() * Math.PI * 2, q = Math.sqrt(r.next());
          const px = x0 + Math.cos(t) * rx * q, py = Math.min(H - 2, Math.max(1, y0 + Math.sin(t) * ry * q));
          const sz = r.range(0.6, 1.8) * (0.6 + m.strength) * kpx;
          for (const x of [xm, xe]) { x.fillStyle = `rgba(22,20,18,${a * r.range(0.5, 1)})`; x.fillRect(px, py, sz * (r.chance(0.3) ? 3 : 1), sz); }
          xr.fillStyle = `rgba(240,240,240,${a})`; xr.fillRect(px - 0.5, py - 0.5, sz + 1, sz + 1);
        }
        break;
      }
      case "tint": {
        // Straw → bronze → purple → blue rings where the belt overheated the edge.
        const rx = (lenMm * pu) / 2, ry = H * 0.16;
        const ring = ["#d9b36a", "#b4793a", "#7b3f6e", m.color ?? "#3d5aa8"];
        for (const x of [xm, xe]) {
          x.save();
          x.globalAlpha = Math.min(0.85, a);
          ring.forEach((c, i) => {
            const f = 1 - i / ring.length;
            x.fillStyle = c;
            x.beginPath();
            x.ellipse(x0, H - 1, rx * f, ry * f * 1.6 + 4, 0, Math.PI, 2 * Math.PI);
            x.fill();
          });
          x.restore();
        }
        break;
      }
      case "pits": {
        const n = Math.round(30 + 220 * m.strength * m.len);
        const rx = (lenMm * pu) / 2, ry = H * 0.22;
        for (let i = 0; i < n; i++) {
          const px = x0 + r.range(-1, 1) * rx, py = Math.min(H - 2, Math.max(1, y0 + r.range(-1, 1) * ry));
          const sz = r.range(1, 3.2) * kpx;
          for (const x of [xm, xe]) {
            x.fillStyle = `rgba(${60 + r.next() * 40},${36 + r.next() * 20},22,${a * 0.5})`;
            x.beginPath(); x.arc(px, py, sz * 1.6, 0, Math.PI * 2); x.fill();
            x.fillStyle = `rgba(16,12,10,${a})`;
            x.beginPath(); x.arc(px, py, sz * 0.7, 0, Math.PI * 2); x.fill();
          }
          xr.fillStyle = `rgba(250,250,250,${a})`; xr.beginPath(); xr.arc(px, py, sz * 1.6, 0, Math.PI * 2); xr.fill();
        }
        break;
      }
    }
  }
  maps.map.needsUpdate = true;
  maps.rough.needsUpdate = true;
  maps.edge.needsUpdate = true;
}

/** Rust bloom overlay after a salt soak (only shown when the test produced rust). */
export function paintRust(maps: SteelMaps, amount: number, seed: number) {
  const c = maps.map.image as HTMLCanvasElement;
  const x = c.getContext("2d")!;
  const r = new E.Rng(seed);
  const n = Math.round(40 + 600 * amount);
  for (let i = 0; i < n; i++) {
    const px = r.next() * c.width, py = (0.4 + 0.6 * r.next()) * c.height, s = 2 + r.next() * 10 * amount;
    const g = x.createRadialGradient(px, py, 0, px, py, s);
    g.addColorStop(0, `rgba(${150 + r.next() * 40},${60 + r.next() * 30},20,${0.5 + 0.4 * amount})`);
    g.addColorStop(1, "rgba(120,50,20,0)");
    x.fillStyle = g;
    x.fillRect(px - s, py - s, 2 * s, 2 * s);
  }
  maps.map.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Heat glow: per-texel incandescence from the edge/spine temperatures
// ---------------------------------------------------------------------------
export class GlowMap {
  canvas = document.createElement("canvas");
  tex: THREE.CanvasTexture;
  constructor() {
    this.canvas.width = 64; this.canvas.height = 32;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
  }
  /** Returns the peak luminance so the caller can scale emissive intensity. */
  paint(spineC: number, edgeC: number, double: boolean, hotSpot = 0.5): number {
    const x = this.canvas.getContext("2d")!;
    const W = this.canvas.width, H = this.canvas.height;
    const img = x.createImageData(W, H);
    let peak = 0;
    const lumRef = E.incandescence(Math.max(spineC, edgeC)).luminance || 1;
    for (let j = 0; j < H; j++) {
      const v = j / (H - 1);
      const ev = double ? Math.abs(v - 0.5) * 2 : v;
      const T = spineC + (edgeC - spineC) * Math.pow(ev, 1.6);
      const g = E.incandescence(T);
      peak = Math.max(peak, g.luminance);
      for (let i = 0; i < W; i++) {
        const u = i / (W - 1);
        const tipCool = 1 - 0.15 * Math.abs(u - hotSpot);
        const k = Math.min(1, Math.pow(g.luminance / lumRef, 0.45) * tipCool);
        const o = (j * W + i) * 4;
        img.data[o] = 255 * Math.pow(g.rgb[0] * k, 1 / 2.2);
        img.data[o + 1] = 255 * Math.pow(g.rgb[1] * k, 1 / 2.2);
        img.data[o + 2] = 255 * Math.pow(g.rgb[2] * k, 1 / 2.2);
        img.data[o + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    this.tex.needsUpdate = true;
    return peak;
  }
}
