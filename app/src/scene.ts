// The rendered stage: a physically based blade lit by a real HDR environment
// (Poly Haven "workshop"/"studio", CC0), a scanned-wood handle, and effects
// driven by engine physics (incandescent glow, quench boiling, sparks, chips,
// bends and breaks). Touch: drag to turn the blade, pinch to zoom, double-tap
// to reset the view.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as E from "../../src/engine/index.js";
import { buildBlade, MM } from "./bladeGeom.js";
import { cordMaterial, GlowMap, paintRust, propTextures, steelMaps, woodMaterial, type SteelMaps } from "./textures.js";
import workshopExr from "../assets/hdri/workshop.exr";
import studioExr from "../assets/hdri/studio.exr";
import warehouseExr from "../assets/hdri/warehouse.exr";

export type StageMood = "forge" | "lab" | "test";

interface Particle { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; kind: 0 | 1 }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export interface BladeView {
  blade: E.Blade | null;
  bladeTypeId: string;
  chips?: { u: number; depthMm: number }[];
  broken?: boolean;
  setDeg?: number;
  handleWood?: string;
}

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  composer: EffectComposer | null = null;
  bloom: UnrealBloomPass | null = null;
  root = new THREE.Group(); // whole blade assembly (blade + handle)
  bladeGroup = new THREE.Group();
  tipGroup = new THREE.Group(); // detached tip after a snap
  props = new THREE.Group();
  steelMat: THREE.MeshPhysicalMaterial;
  bevelMat: THREE.MeshPhysicalMaterial;
  glow = new GlowMap();
  maps: SteelMaps | null = null;
  envs: Record<string, THREE.Texture> = {};
  mood: StageMood = "forge";
  private anims: { t0: number; dur: number; fn: (k: number) => void; done?: () => void }[] = [];
  private particles: Particle[] = [];
  private pts: THREE.Points;
  private shakeAmt = 0;
  private basePositions: { geo: THREE.BufferGeometry; pos: Float32Array }[] = [];
  private bladeLen = 1;
  private view: BladeView | null = null;
  private clock = new THREE.Timer();
  private tank: THREE.Mesh;
  private quality = 1;
  private needsFrame = true;
  private lastInteraction = 0;
  private fitBox: THREE.Box3 | null = null;
  onFrame?: (dt: number) => void;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    this.camera.position.set(0, 0.25, 4);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.8;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 14;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.addEventListener("start", () => { this.lastInteraction = performance.now(); });
    let lastTap = 0;
    canvas.addEventListener("pointerup", () => {
      const now = performance.now();
      if (now - lastTap < 300) this.frame(true);
      lastTap = now;
    });
    this.steelMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.25, color: 0xffffff, envMapIntensity: 1.25, anisotropy: 0.55, anisotropyRotation: 0, emissive: 0xffffff, emissiveIntensity: 0 });
    this.bevelMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.1, color: 0xe9edf1, envMapIntensity: 1.25, emissive: 0xffffff, emissiveIntensity: 0 });
    this.steelMat.emissiveMap = this.glow.tex;
    this.bevelMat.emissiveMap = this.glow.tex;
    this.root.add(this.bladeGroup);
    this.scene.add(this.root, this.tipGroup, this.props);
    // Particles (sparks / steam)
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(900 * 3), 3));
    pg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(900 * 3), 3));
    this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.035, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: sparkSprite() }));
    this.pts.frustumCulled = false;
    this.scene.add(this.pts);
    // Quench tank
    this.tank = new THREE.Mesh(new RoundedBoxGeometry(3.6, 1.2, 0.9, 4, 0.06), new THREE.MeshPhysicalMaterial({ color: 0x3a2a10, roughness: 0.05, transmission: 0.55, thickness: 0.6, ior: 1.47, transparent: true, opacity: 0.9 }));
    this.tank.visible = false;
    this.scene.add(this.tank);
    // Soft key light for shape definition on top of the HDRI
    const key = new THREE.DirectionalLight(0xfff1e0, 0.8);
    key.position.set(2, 3, 2.5);
    this.scene.add(key, new THREE.AmbientLight(0x404040, 0.2));
    this.loadEnv();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.setQuality(1);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  private loadEnv() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const ld = new EXRLoader();
    const load = (name: string, url: string) => ld.load(url, (t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      this.envs[name] = pm.fromEquirectangular(t).texture;
      this.envs[name + "-bg"] = t;
      if (name === "workshop" || !this.scene.environment) this.applyMood();
      this.needsFrame = true;
    });
    load("workshop", workshopExr);
    load("studio", studioExr);
    load("warehouse", warehouseExr);
  }

  setQuality(q: number) {
    this.quality = q;
    if (q >= 1 && !this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 1.15);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.resize();
    }
    if (q < 1) { this.composer?.dispose(); this.composer = null; }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q >= 1 ? 2 : 1.25));
    this.resize();
  }

  setMood(m: StageMood) {
    this.mood = m;
    this.applyMood();
  }
  private applyMood() {
    const name = this.mood === "test" ? "warehouse" : this.mood === "lab" ? "studio" : "workshop";
    const env = this.envs[name] ?? this.envs.workshop;
    const bg = this.envs[name + "-bg"] ?? this.envs["workshop-bg"];
    if (env) this.scene.environment = env;
    if (bg) {
      this.scene.background = bg;
      this.scene.backgroundBlurriness = 0.55;
      this.scene.backgroundIntensity = this.mood === "test" ? 0.35 : this.mood === "lab" ? 0.18 : 0.4;
      this.scene.environmentIntensity = this.mood === "lab" ? 0.55 : 1;
    }
    this.needsFrame = true;
  }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloom?.setSize(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frame(false);
    this.needsFrame = true;
  }

  /** Fit the camera to the blade. */
  frame(animate: boolean) {
    // Fit the whole assembly (blade + handle) in both width and height.
    const box = this.fitBox ?? new THREE.Box3(new THREE.Vector3(-this.bladeLen / 2, -0.3, -0.05), new THREE.Vector3(this.bladeLen / 2, 0.3, 0.05));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max(0.6, ((size.x / 2) / (tan * this.camera.aspect)) * 1.1, ((size.y / 2) / tan) * 1.35) + size.z / 2;
    const target = new THREE.Vector3(c.x, c.y - size.y * 0.04, 0);
    const to = new THREE.Vector3(target.x, target.y + dist * 0.06, dist);
    if (!animate) {
      this.controls.target.copy(target);
      this.camera.position.copy(to);
      this.controls.update();
      return;
    }
    const fromP = this.camera.position.clone(), fromT = this.controls.target.clone();
    this.animate(450, (k) => {
      const e = ease(k);
      this.camera.position.lerpVectors(fromP, to, e);
      this.controls.target.lerpVectors(fromT, target, e);
    });
  }

  // -------------------------------------------------------------------------
  // Blade assembly
  // -------------------------------------------------------------------------
  setBlade(view: BladeView, refit = true) {
    this.view = view;
    const t = E.getBladeType(view.blade?.bladeTypeId ?? view.bladeTypeId);
    const g = view.blade?.geometry;
    const axe = t.cls === "axe";
    const shape = {
      type: t,
      lengthMm: axe ? t.widthMm : g?.lengthMm ?? t.lengthMm,
      widthMm: axe ? t.lengthMm : g?.widthMm ?? t.widthMm,
      spineMm: Math.min(g?.spineMm ?? t.spineMm, t.spineMm * 1.3),
      behindEdgeMm: g ? Math.min(g.behindEdgeMm, 3) : t.behindEdgeMm,
      edgeAngle: g?.edgeAngle ?? t.edgeAngle,
      grind: g?.grind ?? t.grind,
      singleBevel: g?.singleBevel ?? !!t.singleBevel,
      chips: view.chips,
    };
    for (const c of [...this.bladeGroup.children, ...this.tipGroup.children]) disposeTree(c);
    this.bladeGroup.clear();
    this.tipGroup.clear();
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.tipGroup.position.set(0, 0, 0);
    this.tipGroup.rotation.set(0, 0, 0);
    this.basePositions = [];
    const breakU = 0.55;
    const ranges: [number, number][] = view.broken ? [[0, breakU], [breakU, 1]] : [[0, 1]];
    let heel = { top: 0, bot: 0, thick: 0 };
    let double = false;
    ranges.forEach((range, i) => {
      const m = buildBlade({ ...shape, uRange: range });
      double = m.profile.double;
      if (i === 0) heel = m.heel;
      const body = new THREE.Mesh(m.body, this.steelMat);
      const bevel = new THREE.Mesh(m.bevel, this.bevelMat);
      const grp = i === 0 ? this.bladeGroup : this.tipGroup;
      grp.add(body, bevel);
      for (const geo of [m.body, m.bevel]) this.basePositions.push({ geo, pos: (geo.getAttribute("position").array as Float32Array).slice() });
    });
    // Surface from the engine
    if (view.blade) {
      this.maps = steelMaps(view.blade, double, 1024, 256, this.maps ?? undefined);
      this.steelMat.map = this.maps.map;
      this.steelMat.roughnessMap = this.maps.rough;
      this.steelMat.roughness = 1;
      this.steelMat.color.set(view.blade.finish.kurouchi ? 0x777777 : 0xffffff);
    } else {
      this.steelMat.map = null;
      this.steelMat.roughnessMap = null;
      this.steelMat.roughness = 0.3;
      this.steelMat.color.set(0xd8dde2);
    }
    this.steelMat.needsUpdate = true;
    this.bladeLen = shape.lengthMm * MM;
    // Handle & fittings
    this.addHandle(t, heel, view.handleWood ?? "walnut");
    // Centre the assembly
    const L = this.bladeLen;
    if (axe) {
      this.root.rotation.z = Math.PI / 2;
      this.root.position.set(0.1, -L / 2, 0);
      this.bladeLen = Math.max(L, t.lengthMm * MM) + 0.6;
    } else {
      this.root.position.x = -L / 2 + 0.25;
    }
    this.tipGroup.position.copy(this.root.position);
    this.tipGroup.rotation.copy(this.root.rotation);
    this.root.updateMatrixWorld(true);
    this.fitBox = new THREE.Box3().setFromObject(this.root);
    if (view.setDeg) this.bend(view.setDeg);
    if (refit) this.frame(true);
    this.needsFrame = true;
  }

  private addHandle(t: E.BladeType, heel: { top: number; bot: number; thick: number }, wood: string) {
    const h = Math.max(0.12, heel.top - heel.bot);
    const mid = (heel.top + heel.bot) / 2;
    const metal = new THREE.MeshPhysicalMaterial({ color: 0xd8c08a, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 });
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xbfc5cc, metalness: 1, roughness: 0.32 });
    const add = (m: THREE.Mesh) => { this.bladeGroup.add(m); return m; };
    const japanese = ["gyuto", "santoku", "nakiri", "deba", "yanagiba"].includes(t.id);
    const nihonto = ["katana", "wakizashi", "naginata"].includes(t.id);
    if (t.cls === "axe") {
      const haft = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 3.2, 6, 20), woodMaterial(wood, [1, 4])));
      haft.rotation.z = Math.PI / 2;
      haft.scale.set(1, 1, 0.7);
      haft.position.set(this.bladeLen / 2, 0.12, 0);
      return;
    }
    if (t.cls === "polearm") {
      const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.5, 24), woodMaterial(wood, [1, 6])));
      pole.rotation.z = Math.PI / 2;
      pole.position.set(-1.75 - 0.12, mid, 0);
      const ferrule = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.25, 24), nihonto ? metal : steel));
      ferrule.rotation.z = Math.PI / 2;
      ferrule.position.set(-0.08, mid, 0);
      return;
    }
    if (nihonto) {
      const tsuba = add(new THREE.Mesh(new THREE.CylinderGeometry(h * 1.25, h * 1.25, 0.06, 40), new THREE.MeshPhysicalMaterial({ color: 0x2b2522, metalness: 0.9, roughness: 0.45 })));
      tsuba.rotation.z = Math.PI / 2;
      tsuba.scale.set(1, 1, 0.8);
      tsuba.position.set(-0.05, mid, 0);
      const habaki = add(new THREE.Mesh(new RoundedBoxGeometry(0.28, h * 1.05, heel.thick * 2.2, 3, 0.02), metal));
      habaki.position.set(0.12, mid, 0);
      const len = t.id === "naginata" ? 0.6 : t.id === "wakizashi" ? 1.3 : 2.6;
      const tsuka = add(new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.48, len, 6, 24), cordMaterial("#151a2b", [3, 10])));
      tsuka.rotation.z = Math.PI / 2;
      tsuka.scale.set(1, 1, 0.75);
      tsuka.position.set(-0.08 - len / 2 - h * 0.48, mid + 0.02, 0);
      const kashira = add(new THREE.Mesh(new THREE.SphereGeometry(h * 0.5, 24, 12), new THREE.MeshPhysicalMaterial({ color: 0x23201c, metalness: 0.9, roughness: 0.4 })));
      kashira.scale.set(0.5, 1, 0.78);
      kashira.position.set(tsuka.position.x - len / 2 - h * 0.45, mid + 0.02, 0);
      return;
    }
    if (t.cls === "sword") {
      const gw = Math.max(h * 3.4, 1.4);
      const guard = add(new THREE.Mesh(new RoundedBoxGeometry(0.12, gw, 0.14, 3, 0.04), t.id === "jian" || t.id === "dao" ? metal : steel));
      guard.position.set(-0.06, mid, 0);
      const gripLen = t.id === "claymore" ? 3.0 : t.id === "longsword" ? 2.4 : t.id === "gladius" ? 0.95 : t.id === "rapier" ? 1.0 : 1.05;
      const grip = add(new THREE.Mesh(new THREE.CapsuleGeometry(Math.max(0.13, h * 0.32), gripLen, 6, 24), t.id === "jian" || t.id === "dao" ? cordMaterial("#3b1212", [2, 8]) : woodMaterial("ebony", [1, 3])));
      grip.rotation.z = Math.PI / 2;
      grip.position.set(-0.12 - gripLen / 2 - 0.1, mid, 0);
      const pommel = add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 16), steel));
      pommel.scale.set(0.8, 1, 0.75);
      pommel.position.set(grip.position.x - gripLen / 2 - 0.28, mid, 0);
      return;
    }
    // Knives
    const len = japanese ? Math.min(1.45, 0.55 * this.bladeLen + 0.4) : Math.min(1.3, Math.max(0.95, 0.5 * this.bladeLen + 0.45));
    const hh = Math.max(0.2, Math.min(0.3, h * 0.55));
    if (japanese) {
      const ferrule = add(new THREE.Mesh(new THREE.CylinderGeometry(hh * 0.62, hh * 0.62, 0.22, 8), woodMaterial("ebony", [1, 1])));
      ferrule.rotation.z = Math.PI / 2;
      ferrule.scale.set(1, 1, 0.75);
      ferrule.position.set(-0.11, heel.top - hh * 0.62, 0);
      const handle = add(new THREE.Mesh(new THREE.CylinderGeometry(hh * 0.6, hh * 0.66, len, 8), woodMaterial(wood === "walnut" ? "ho" : wood, [1, 2])));
      handle.rotation.z = Math.PI / 2;
      handle.scale.set(1, 1, 0.75);
      handle.position.set(-0.22 - len / 2, heel.top - hh * 0.62, 0);
      return;
    }
    const bolster = add(new THREE.Mesh(new RoundedBoxGeometry(0.14, h * 1.02, Math.max(heel.thick * 3.2, 0.12), 3, 0.03), t.cls === "kitchen" ? steel : metal));
    bolster.position.set(-0.07, mid, 0);
    const handle = add(new THREE.Mesh(new THREE.CapsuleGeometry(hh * 0.62, len, 8, 28), woodMaterial(wood, [1, 2])));
    handle.rotation.z = Math.PI / 2;
    handle.scale.set(1, 1, 0.72);
    handle.position.set(-0.14 - len / 2 - hh * 0.3, heel.top - hh * 0.75, 0);
    for (const dx of [0.28, 0.62]) {
      const pin = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, hh * 0.92, 16), metal));
      pin.rotation.x = Math.PI / 2;
      pin.position.set(handle.position.x - len / 2 + dx * len, handle.position.y, 0);
    }
  }

  /** Bend the blade flatwise by `deg` at the tip (set or a live flex). */
  bend(deg: number) {
    const th = (deg * Math.PI) / 180;
    const L = Math.max(0.1, this.bladeLen);
    for (const { geo, pos } of this.basePositions) {
      const a = geo.getAttribute("position") as THREE.BufferAttribute;
      const arr = a.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const x = pos[i], z = pos[i + 2];
        if (Math.abs(th) < 1e-4 || x <= 0) { arr[i] = x; arr[i + 2] = z; continue; }
        const R = L / th;
        const phi = (x / L) * th;
        arr[i] = (R - z) * Math.sin(phi);
        arr[i + 2] = R - (R - z) * Math.cos(phi);
      }
      a.needsUpdate = true;
      geo.computeVertexNormals();
    }
    this.needsFrame = true;
  }

  // -------------------------------------------------------------------------
  // Heat
  // -------------------------------------------------------------------------
  setHeat(spineC: number, edgeC = spineC) {
    const double = this.view?.blade ? false : false;
    const peak = this.glow.paint(spineC, edgeC, double);
    const k = peak < 2e-4 ? 0 : Math.min(3.5, Math.max(0.12, 1 + 0.75 * Math.log10(peak / 0.05)));
    this.steelMat.emissiveIntensity = k;
    this.bevelMat.emissiveIntensity = k;
    // Hot scale kills the mirror polish.
    this.steelMat.envMapIntensity = 1.25 * (1 - Math.min(0.7, k * 0.25));
    this.needsFrame = true;
  }

  showTank(medium: E.QuenchMedium | null) {
    this.tank.visible = !!medium;
    if (!medium) return;
    const water = medium === "water" || medium === "brine";
    const mat = this.tank.material as THREE.MeshPhysicalMaterial;
    mat.color.set(water ? 0x6f8fa0 : medium === "salt" ? 0x9a9a92 : medium === "plate" ? 0x9aa2aa : medium.includes("air") ? 0x000000 : 0x6a4a12);
    mat.transmission = medium === "salt" || medium === "plate" ? 0 : 0.6;
    mat.metalness = medium === "plate" ? 1 : 0;
    mat.roughness = medium === "plate" ? 0.3 : 0.05;
    this.tank.visible = !medium.includes("air");
    this.tank.scale.set(Math.max(1, this.bladeLen / 3.2), 1, 1);
    this.tank.position.set(0, -1.35, 0);
    this.needsFrame = true;
  }

  /** Move the blade vertically (0 = home, 1 = fully submerged in the tank). */
  setDunk(depth: number, tiltDeg = 0) {
    this.root.position.y = -depth * 1.35;
    this.root.rotation.z = (tiltDeg * Math.PI) / 180;
    this.needsFrame = true;
  }

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------
  sparks(n = 40, at?: THREE.Vector3, hot = 1) {
    const o = at ?? new THREE.Vector3((Math.random() - 0.5) * this.bladeLen * 0.6, -0.05, 0.05);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 3.5 * hot;
      this.particles.push({ p: o.clone(), v: new THREE.Vector3(Math.cos(a) * s, Math.abs(Math.sin(a)) * s * 0.9 + 0.5, (Math.random() - 0.5) * s), life: 0, max: 0.35 + Math.random() * 0.6, size: 1, kind: 0 });
    }
    this.trim();
  }
  steam(n: number, y = -0.75) {
    for (let i = 0; i < n; i++) {
      this.particles.push({ p: new THREE.Vector3((Math.random() - 0.5) * this.bladeLen * 0.9, y + Math.random() * 0.1, (Math.random() - 0.5) * 0.3), v: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.9, 0), life: 0, max: 0.8 + Math.random() * 1.2, size: 2, kind: 1 });
    }
    this.trim();
  }
  dust(n: number, at: THREE.Vector3, color = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.4 + Math.random() * 1.6;
      this.particles.push({ p: at.clone(), v: new THREE.Vector3(Math.cos(a) * s, Math.sin(a) * s + 0.6, (Math.random() - 0.5) * s), life: 0, max: 0.5 + Math.random() * 0.5, size: color, kind: 1 });
    }
    this.trim();
  }
  private trim() { if (this.particles.length > 880) this.particles.splice(0, this.particles.length - 880); }
  shake(amount = 0.03) { this.shakeAmt = Math.max(this.shakeAmt, amount); }

  animate(ms: number, fn: (k: number) => void, done?: () => void) {
    this.anims.push({ t0: performance.now(), dur: ms, fn, done });
    this.needsFrame = true;
  }
  wait(ms: number) { return new Promise<void>((r) => this.animate(ms, () => {}, r)); }
  run(ms: number, fn: (k: number) => void) { return new Promise<void>((r) => this.animate(ms, fn, r)); }

  // -------------------------------------------------------------------------
  // Test props & animations
  // -------------------------------------------------------------------------
  clearProps() { for (const c of this.props.children) disposeTree(c); this.props.clear(); this.needsFrame = true; }

  private propFor(test: E.TestDef): THREE.Object3D | null {
    const tx = propTextures();
    const tgt = test.targetId ?? "";
    const g = new THREE.Group();
    const wood = (tint: string, r = 0.5, h = 0.9) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), [
        new THREE.MeshPhysicalMaterial({ map: tx.woodAlbedo, normalMap: tx.woodNormal, color: new THREE.Color(tint).multiplyScalar(1.6), roughness: 0.8 }),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(tint).multiplyScalar(1.3), roughness: 0.9 }),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(tint).multiplyScalar(1.3), roughness: 0.9 }),
      ]);
      return m;
    };
    switch (tgt) {
      case "pine": case "oak": { const m = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.9, 0.9, 3, 0.03), new THREE.MeshPhysicalMaterial({ map: tx.woodAlbedo, normalMap: tx.woodNormal, color: new THREE.Color(tgt === "pine" ? "#d9b77e" : "#a77f4f").multiplyScalar(1.5), roughness: 0.75 })); g.add(m); break; }
      case "bamboo": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 32), new THREE.MeshPhysicalMaterial({ color: 0x7c9a3a, roughness: 0.35, clearcoat: 0.6 })); g.add(m); break; }
      case "manila": case "nylon": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.8, 24), new THREE.MeshPhysicalMaterial({ map: tx.cordAlbedo, normalMap: tx.cordNormal, color: tgt === "nylon" ? 0xffffff : 0xd8c08a, roughness: 0.9, sheen: 1 })); g.add(m); break; }
      case "tatami": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.8, 40), new THREE.MeshPhysicalMaterial({ map: tx.cordAlbedo, normalMap: tx.cordNormal, color: 0xe8d9a0, roughness: 0.95, sheen: 1 })); g.add(m); break; }
      case "bone": { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.8, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0xeee3cc, roughness: 0.55, clearcoat: 0.2 })); m.rotation.z = Math.PI / 2; g.add(m); break; }
      case "bottle": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.1, 40), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.02, transmission: 1, thickness: 0.4, ior: 1.33 })); g.add(m); break; }
      case "tomato": { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xc62a1a, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 })); m.scale.set(1, 0.85, 1); g.add(m); break; }
      case "paper": case "cardboard": case "catra-card": { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, tgt === "paper" ? 0.004 : 0.06), new THREE.MeshPhysicalMaterial({ color: tgt === "paper" ? 0xf4f4f0 : tgt === "cardboard" ? 0xb08a5a : 0x9aa0a6, roughness: 0.95 })); g.add(m); break; }
      case "leather": case "rawhide": case "meat": case "fish": { const m = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.12, 0.7, 3, 0.04), new THREE.MeshPhysicalMaterial({ map: tx.cordAlbedo, color: tgt === "meat" ? 0xb03a3a : tgt === "fish" ? 0xa8b4bc : 0x9a5a2a, roughness: 0.6, sheen: 0.6 })); g.add(m); break; }
      case "copper-wire": case "brass-rod": case "nail": { const m = new THREE.Mesh(new THREE.CylinderGeometry(tgt === "nail" ? 0.025 : 0.04, tgt === "nail" ? 0.025 : 0.04, 1.6, 20), new THREE.MeshPhysicalMaterial({ color: tgt === "copper-wire" ? 0xc8754a : tgt === "brass-rod" ? 0xd4b25a : 0xb0b6bc, metalness: 1, roughness: 0.25 })); m.rotation.x = Math.PI / 2; g.add(m); break; }
      case "sheet-steel": case "armor": case "chainmail": { const m = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.05, 0.9, 2, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xa9b0b6, metalness: 1, roughness: tgt === "chainmail" ? 0.6 : 0.35 })); g.add(m); break; }
      case "granite": { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), new THREE.MeshPhysicalMaterial({ color: 0x8a8580, roughness: 0.9, flatShading: true })); g.add(m); break; }
      case "hair": return null;
      default: {
        if (test.mode === "flex" || test.mode === "pry") { const m = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x4a5560, metalness: 0.9, roughness: 0.45 })); g.add(m); break; }
        if (test.mode === "spine-whack") { const m = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.12, 1.2, 2, 0.03), new THREE.MeshPhysicalMaterial({ color: 0x8d949a, metalness: 1, roughness: 0.3 })); g.add(m); break; }
        if (test.mode === "soak") { const m = new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.5, 0.9, 3, 0.05), new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, transmission: 0.9, roughness: 0.05, thickness: 0.5 })); g.add(m); break; }
        return null;
      }
    }
    void wood;
    return g;
  }

  /** Play a test report: blade action + reactions (sparks, dust, chips, rust, bend, snap). */
  async playTest(test: E.TestDef, report: E.TestReport, after: BladeView) {
    this.clearProps();
    const prop = this.propFor(test);
    const L = this.bladeLen;
    const home = this.root.position.clone();
    const homeRot = this.root.rotation.clone();
    if (prop) { this.props.add(prop); }
    const impactX = L * 0.15;
    const hits = report.events.filter((e) => ["cut", "partial", "stall", "chip", "roll", "snap", "slip"].includes(e.type)).length;
    const anyChip = report.events.some((e) => e.type === "chip");
    const snapped = report.events.some((e) => e.type === "snap");
    const metalTgt = ["copper-wire", "brass-rod", "nail", "sheet-steel", "armor", "chainmail", "granite"].includes(test.targetId ?? "");
    if (test.mode === "chop" && prop) {
      prop.position.set(impactX, -0.75, 0);
      const swings = Math.min(3, Math.max(1, hits));
      for (let s = 0; s < swings; s++) {
        await this.run(260, (k) => { const e = easeOut(k); this.root.position.set(home.x, home.y + 0.6 * e, home.z); this.root.rotation.z = homeRot.z + 0.25 * e; });
        await this.run(140, (k) => { const e = k * k; this.root.position.set(home.x, home.y + 0.6 - 0.95 * e, home.z); this.root.rotation.z = homeRot.z + 0.25 - 0.25 * e; });
        this.shake(metalTgt ? 0.05 : 0.025);
        if (metalTgt || anyChip) this.sparks(metalTgt ? 50 : 18, new THREE.Vector3(impactX, -0.35, 0.05), 1.3);
        else this.dust(26, new THREE.Vector3(impactX, -0.35, 0.05), 1);
        vibrate(metalTgt ? 35 : 18);
        await this.run(220, (k) => { const e = ease(k); this.root.position.set(home.x, home.y - 0.35 * (1 - e), home.z); });
      }
    } else if ((test.mode === "slice" || test.mode === "push" || test.mode === "shave") && (prop || test.mode === "shave")) {
      if (prop) prop.position.set(0, -0.55, 0);
      const strokes = Math.min(3, Math.max(1, Math.ceil(report.repsRun / 20)));
      for (let s = 0; s < strokes; s++) {
        await this.run(160, (k) => { this.root.position.set(home.x + 0.5 * ease(k), home.y - 0.2 * ease(k), home.z); });
        await this.run(420, (k) => { const e = ease(k); this.root.position.set(home.x + 0.5 - 1.0 * e, home.y - 0.2 - 0.12 * Math.sin(Math.PI * e), home.z); if (k > 0.3 && k < 0.7 && Math.random() < 0.3) this.dust(2, new THREE.Vector3(0, -0.45, 0.1), 1); });
        vibrate(8);
        await this.run(200, (k) => { this.root.position.set(home.x - 0.5 * (1 - ease(k)), home.y - 0.2 * (1 - ease(k)), home.z); });
      }
    } else if (test.mode === "flex" || test.mode === "pry") {
      if (prop) prop.position.set(this.root.position.x - 0.05, 0, 0);
      const peak = test.mode === "flex" ? (snapped ? 38 : 90) : snapped ? 14 : 22;
      await this.run(900, (k) => this.bend(peak * ease(k)));
      if (snapped) { this.shake(0.06); this.sparks(30, new THREE.Vector3(0, 0, 0.1), 0.8); vibrate(60); }
      else await this.run(600, (k) => this.bend(peak + ((after.setDeg ?? 0) - peak) * ease(k)));
    } else if (test.mode === "spine-whack" && prop) {
      prop.position.set(0, -0.9, 0);
      for (let s = 0; s < 3; s++) {
        await this.run(220, (k) => { this.root.rotation.x = Math.PI * easeOut(k); this.root.position.y = home.y + 0.5 * easeOut(k); });
        await this.run(120, (k) => { this.root.position.y = home.y + 0.5 - 0.85 * k * k; });
        this.shake(0.05); vibrate(40);
        this.sparks(10, new THREE.Vector3(0, -0.6, 0.1), 0.6);
        await this.run(160, () => {});
      }
      await this.run(250, (k) => { this.root.rotation.x = Math.PI * (1 - ease(k)); this.root.position.y = home.y - 0.35 * (1 - ease(k)); });
    } else if (test.mode === "soak" && prop) {
      prop.position.set(0, -0.6, 0);
      await this.run(500, (k) => { this.root.position.y = home.y - 0.55 * ease(k); });
      await this.run(700, () => {});
      await this.run(500, (k) => { this.root.position.y = home.y - 0.55 * (1 - ease(k)); });
    } else if (test.mode === "teardown") {
      this.shake(0.07); vibrate(80);
      this.sparks(80, new THREE.Vector3(0, 0, 0.1), 1.2);
    }
    this.root.position.copy(home);
    this.root.rotation.copy(homeRot);
    // Rebuild with the damage the test caused.
    const rusty = report.events.find((e) => e.type === "rust");
    this.setBlade(after, false);
    if (rusty && this.maps) paintRust(this.maps, report.events.some((e) => /orange|bloom/i.test(e.message)) ? 0.9 : 0.35, report.repsRun + 7);
    if (after.broken && (snapped || test.mode === "teardown")) {
      this.tipGroup.position.copy(this.root.position);
      await this.run(900, (k) => {
        this.tipGroup.position.y = this.root.position.y - 1.6 * k * k;
        this.tipGroup.rotation.z = this.root.rotation.z - 1.2 * k;
        this.tipGroup.position.x = this.root.position.x + 0.3 * k;
      });
      this.shake(0.03);
    }
    setTimeout(() => this.clearProps(), 600);
  }

  // -------------------------------------------------------------------------
  private tick() {
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    const now = performance.now();
    let active = this.anims.length > 0 || this.particles.length > 0 || this.shakeAmt > 0.0005;
    for (const a of [...this.anims]) {
      const k = Math.min(1, (now - a.t0) / a.dur);
      a.fn(k);
      if (k >= 1) { this.anims.splice(this.anims.indexOf(a), 1); a.done?.(); }
    }
    this.onFrame?.(dt);
    // Particles
    const P = this.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
    const C = this.pts.geometry.getAttribute("color") as THREE.BufferAttribute;
    let n = 0;
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max);
    for (const p of this.particles) {
      if (p.kind === 0) { p.v.y -= 6.5 * dt; p.v.multiplyScalar(1 - 0.6 * dt); }
      else { p.v.multiplyScalar(1 - 1.5 * dt); p.v.y += (p.size === 2 ? 0.4 : -2) * dt; }
      p.p.addScaledVector(p.v, dt);
      const f = 1 - p.life / p.max;
      P.setXYZ(n, p.p.x, p.p.y, p.p.z);
      if (p.kind === 0) C.setXYZ(n, 1.6 * f, (0.75 * f) ** 1.4, 0.25 * f ** 3);
      else if (p.size === 2) C.setXYZ(n, 0.35 * f, 0.37 * f, 0.4 * f);
      else C.setXYZ(n, 0.45 * f, 0.36 * f, 0.25 * f);
      n++;
    }
    for (let i = n; i < 900; i++) P.setXYZ(i, 0, -999, 0);
    P.needsUpdate = true; C.needsUpdate = true;
    // Shake
    if (this.shakeAmt > 0.0005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= 0.86;
    }
    // Idle turntable when nobody is touching it
    if (!active && now - this.lastInteraction > 6000 && this.mood !== "forge") {
      this.root.rotation.y = Math.sin(now / 2600) * 0.35;
      this.tipGroup.rotation.y = this.root.rotation.y;
      active = true;
    }
    const changed = this.controls.update();
    if (changed || active || this.needsFrame) {
      if (this.composer && this.quality >= 1) this.composer.render(); else this.renderer.render(this.scene, this.camera);
      this.needsFrame = false;
    }
  }
}

function sparkSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}

export function vibrate(ms: number) {
  if (localStorage.getItem("bm:haptics") === "off") return;
  try {
    const nat = (window as any).BMNative;
    if (nat?.vibrate) nat.vibrate(ms);
    else navigator.vibrate?.(ms);
  } catch { /* ignore */ }
}
