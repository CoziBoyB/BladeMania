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

export interface SteelMaps { map: THREE.CanvasTexture; rough: THREE.CanvasTexture }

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
  const map = new THREE.CanvasTexture(c1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const rough = new THREE.CanvasTexture(c2);
  rough.anisotropy = 8;
  return { map, rough };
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
