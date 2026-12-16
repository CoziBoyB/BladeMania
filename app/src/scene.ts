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
import { Dummy, ZONE_AIM, type Zone } from "./dummy.js";
import { cordMaterial, GlowMap, HANDLES, handleMaterial, paintRust, paintSigns, propTextures, steelMaps, woodMaterial, type SteelMaps } from "./textures.js";
import workshopExr from "../assets/hdri/workshop.exr";
import studioExr from "../assets/hdri/studio.exr";
import warehouseExr from "../assets/hdri/warehouse.exr";

export type StageMood = "forge" | "lab" | "test";

interface Particle { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; kind: 0 | 1 }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export type LockMode = "off" | "zoom" | "all";
export type BackdropEnv = "auto" | "workshop" | "studio" | "warehouse" | "dark" | "light";
export interface Backdrop { env: BackdropEnv; blur: number; bright: number }
export interface MarkerSpot { u: number; v: number; color?: string }

export interface BladeView {
  blade: E.Blade | null;
  bladeTypeId: string;
  chips?: { u: number; depthMm: number }[];
  broken?: boolean;
  setDeg?: number;
  handleWood?: string;
  /** Forging view: bare blade with its tang (axes: head only) — the handle goes on after heat treatment. */
  bare?: boolean;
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
  /** The player has zoomed, panned or turned the view: leave it where they put it. */
  private userView = false;
  private fitBox: THREE.Box3 | null = null;
  private at: ((u: number, v: number) => THREE.Vector3) | null = null;
  /** World point on the edge where tests strike (at rest). */
  strike = new THREE.Vector3();
  lockMode: LockMode = "off";
  backdrop: Backdrop = { env: "auto", blur: 0.55, bright: 1 };
  private markerGroup = new THREE.Group();
  private markers: THREE.Sprite[] = [];
  private lastTypeId = "";
  signs: E.SurfaceSigns | null = null;
  onFrame?: (dt: number) => void;
  // Gel dummy mode
  private dummy: Dummy | null = null;
  dummyOn = false;
  private wield = new THREE.Group();
  /** Called when the player swipes or taps the dummy: swipe across = slash, swipe down = chop, tap = stab. */
  onDummyGesture?: (g: { attack: E.DummyAttack; zone: Zone; speed: number; point: THREE.Vector3 }) => void;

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
    // Gallery-style viewing: pinch zooms toward the point between your fingers,
    // two fingers drag the view around, and it stays exactly where you leave it.
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    this.controls.rotateSpeed = 0.8;
    this.controls.zoomSpeed = 1.1;
    this.controls.panSpeed = 1;
    this.controls.minDistance = 0.12;
    this.controls.maxDistance = 40;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    // Only an actual drag/pinch counts as "the player moved the view" (a tap fires start/end too).
    let dragging = false;
    this.controls.addEventListener("start", () => { this.lastInteraction = performance.now(); dragging = true; });
    this.controls.addEventListener("end", () => { dragging = false; });
    this.controls.addEventListener("change", () => { if (dragging) this.userView = true; this.keepInView(); });
    // Double-tap: zoom in on the spot you tapped; double-tap again to see the whole thing.
    let lastTap = 0, lastXY = [0, 0], downXY = [0, 0];
    let downT = 0, pointers = 0, multi = false;
    canvas.addEventListener("pointerdown", (e) => { downXY = [e.clientX, e.clientY]; downT = performance.now(); pointers++; if (pointers > 1) multi = true; });
    canvas.addEventListener("pointercancel", () => { pointers = Math.max(0, pointers - 1); if (!pointers) multi = false; });
    canvas.addEventListener("pointerup", (e) => {
      pointers = Math.max(0, pointers - 1);
      if (this.dummyOn) {
        const wasMulti = multi; if (!pointers) multi = false;
        if (wasMulti) return; // two fingers: that was a pinch/pan of the view
        const dx = e.clientX - downXY[0], dy = e.clientY - downXY[1], dist = Math.hypot(dx, dy);
        const dt = Math.max(16, performance.now() - downT);
        const attack: E.DummyAttack = dist < 14 ? "stab" : dy > Math.abs(dx) * 0.8 ? "chop" : "slash";
        // Aim: where you tapped; for a swipe, the middle of the stroke.
        const ax = dist < 14 ? e.clientX : (e.clientX + downXY[0]) / 2, ay = dist < 14 ? e.clientY : (e.clientY + downXY[1]) / 2;
        const hit = this.dummyPick(ax, ay) ?? (attack !== "stab" ? this.dummyPick(e.clientX, e.clientY) : null);
        if (hit) this.onDummyGesture?.({ attack, zone: hit.zone, speed: dist / dt, point: hit.point });
        return;
      }
      if (Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 12) { lastTap = 0; return; }
      const now = performance.now();
      if (now - lastTap < 320 && Math.hypot(e.clientX - lastXY[0], e.clientY - lastXY[1]) < 40 && this.lockMode === "off") {
        if (this.userView) this.frame(true); else this.zoomAt(e.clientX, e.clientY, 2.6);
        lastTap = 0; return;
      }
      lastTap = now; lastXY = [e.clientX, e.clientY];
    });
    this.steelMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.25, color: 0xffffff, envMapIntensity: 1.25, anisotropy: 0.55, anisotropyRotation: 0, emissive: 0xffffff, emissiveIntensity: 0 });
    this.bevelMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.1, color: 0xe9edf1, envMapIntensity: 1.25, emissive: 0xffffff, emissiveIntensity: 0 });
    this.steelMat.emissiveMap = this.glow.tex;
    this.bevelMat.emissiveMap = this.glow.tex;
    this.root.add(this.bladeGroup, this.markerGroup);
    this.renderer.localClippingEnabled = true;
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
    if (env) this.scene.environment = env;
    this.scene.environmentIntensity = this.mood === "lab" ? 0.55 : 1;
    const b = this.backdrop;
    if (b.env === "dark" || b.env === "light") {
      const c = new THREE.Color(b.env === "dark" ? 0x15110e : 0xd8d3cb);
      this.scene.background = c.multiplyScalar(Math.max(0.2, b.bright));
    } else {
      const bgName = b.env === "auto" ? name : b.env;
      const bg = this.envs[bgName + "-bg"] ?? this.envs["workshop-bg"];
      if (bg) {
        this.scene.background = bg;
        this.scene.backgroundBlurriness = b.blur;
        const base = bgName === "warehouse" ? 0.35 : bgName === "studio" ? 0.18 : 0.4;
        this.scene.backgroundIntensity = base * b.bright;
      }
    }
    this.needsFrame = true;
  }

  /** Background for every screen: auto (follows the tab) / a fixed HDRI / plain dark or light, plus blur and brightness. */
  setBackdrop(b: Partial<Backdrop>) {
    Object.assign(this.backdrop, b);
    this.applyMood();
  }

  /** Picture settings for the 3D view: contrast and brightness (1 = neutral). */
  setPicture(contrast: number, brightness: number) {
    this.renderer.toneMappingExposure = 1.05 * brightness;
    this.canvas.style.filter = Math.abs(contrast - 1) > 0.01 ? `contrast(${contrast})` : "";
    this.needsFrame = true;
  }

  /** Lock the camera: "zoom" keeps the zoom level, "all" also stops turning. */
  setLock(mode: LockMode) {
    this.lockMode = mode;
    this.controls.enableZoom = mode === "off";
    this.controls.enablePan = mode === "off";
    this.controls.enableRotate = mode !== "all";
    this.lastInteraction = performance.now();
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

  /** Zoom toward a screen point (double-tap), like a photo viewer. */
  zoomAt(clientX: number, clientY: number, factor: number) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObject(this.root, true)[0];
    const p = hit ? hit.point : ray.ray.at(this.camera.position.distanceTo(this.controls.target), new THREE.Vector3());
    const fromP = this.camera.position.clone(), fromT = this.controls.target.clone();
    const dir = fromP.clone().sub(fromT);
    const toT = p.clone(), toP = p.clone().add(dir.multiplyScalar(1 / factor));
    this.userView = true;
    this.lastInteraction = performance.now();
    this.animate(380, (k) => { const e = ease(k); this.camera.position.lerpVectors(fromP, toP, e); this.controls.target.lerpVectors(fromT, toT, e); });
  }

  /** Don't let a pan lose the blade: keep the orbit point near the assembly. */
  private keepInView() {
    if (!this.fitBox) return;
    const b = this.fitBox.clone().expandByScalar(0.25);
    const t = this.controls.target, c = t.clone().clamp(b.min, b.max);
    if (!c.equals(t)) { const d = c.clone().sub(t); t.add(d); this.camera.position.add(d); }
  }

  /** Fit the camera to the blade. */
  frame(animate: boolean) {
    this.userView = false;
    // Fit the whole assembly (blade + handle) in both width and height.
    const box = this.fitBox ?? new THREE.Box3(new THREE.Vector3(-this.bladeLen / 2, -0.3, -0.05), new THREE.Vector3(this.bladeLen / 2, 0.3, 0.05));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max(0.6, ((size.x / 2) / (tan * this.camera.aspect)) * 1.1, ((size.y / 2) / tan) * 1.35) + size.z / 2;
    const target = new THREE.Vector3(c.x, c.y - size.y * 0.04, 0);
    // The test grounds are seen at an angle so cuts (in the blade's plane) read in depth.
    const az = this.mood === "test" ? 0.5 : 0;
    const to = new THREE.Vector3(target.x + dist * Math.sin(az), target.y + dist * (az ? 0.16 : 0.06), dist * Math.cos(az));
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
      lengthMm: g?.lengthMm ?? t.lengthMm,
      widthMm: g?.widthMm ?? t.widthMm,
      spineMm: Math.min(g?.spineMm ?? t.spineMm, t.spineMm * 1.3),
      behindEdgeMm: g ? Math.min(g.behindEdgeMm, 3) : t.behindEdgeMm,
      edgeAngle: g?.edgeAngle ?? t.edgeAngle,
      grind: g?.grind ?? t.grind,
      singleBevel: g?.singleBevel ?? !!t.singleBevel,
      chips: view.chips,
      warpMm: view.blade?.warpMm ?? 0,
      bevelSkew: view.blade?.geometry.bevelSkew ?? 0,
    };
    this.clearMarkers();
    for (const c of [...this.bladeGroup.children, ...this.tipGroup.children]) disposeTree(c);
    this.bladeGroup.clear();
    this.tipGroup.clear();
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.tipGroup.position.set(0, 0, 0);
    this.tipGroup.rotation.set(0, 0, 0);
    this.basePositions = [];
    // Before it's forged to shape the work piece is still a bar (a billet).
    if (view.blade && !view.blade.completed.has("shape")) { this.setBillet(view.blade, refit); return; }
    const ground = !view.blade || ["rough-grind", "final-grind", "sharpen"].some((k) => view.blade!.completed.has(k));
    this.bevelMat.roughness = ground ? 0.1 : 0.5;
    this.bevelMat.envMapIntensity = ground ? 1.25 : 0.55;
    const breakU = 0.55;
    const ranges: [number, number][] = view.broken && !axe ? [[0, breakU], [breakU, 1]] : [[0, 1]];
    let heel = { top: 0, bot: 0, thick: 0 };
    let double = false;
    let eye: { x: number; y: number; ry: number; rz: number; topX: number; botX: number } | undefined;
    ranges.forEach((range, i) => {
      const m = buildBlade({ ...shape, uRange: range });
      double = m.profile.double;
      if (i === 0) { heel = m.heel; eye = m.eye; if (!view.broken) this.at = m.at; }
      if (view.broken && i === 0) this.at = buildBlade({ ...shape }).at;
      const body = new THREE.Mesh(m.body, this.steelMat);
      const bevel = new THREE.Mesh(m.bevel, this.bevelMat);
      const grp = i === 0 ? this.bladeGroup : this.tipGroup;
      grp.add(body, bevel);
      for (const geo of [m.body, m.bevel]) this.basePositions.push({ geo, pos: (geo.getAttribute("position").array as Float32Array).slice() });
    });
    // Surface from the engine
    if (view.blade) {
      this.maps = steelMaps(view.blade, double, this.quality >= 1 ? 2048 : 1024, this.quality >= 1 ? 512 : 256, this.maps ?? undefined);
      this.steelMat.map = this.maps.map;
      this.steelMat.roughnessMap = this.maps.rough;
      this.steelMat.roughness = 1;
      this.steelMat.color.set(view.blade.finish.kurouchi ? 0x777777 : 0xffffff);
      // Physical evidence of how it was made (cracks, seams, slag, burn colours, pitting).
      this.signs = E.surfaceSigns(view.blade);
      paintSigns(this.maps, this.signs, axe ? shape.widthMm : shape.lengthMm, axe ? shape.lengthMm : shape.widthMm, double, view.blade.id);
      this.bevelMat.map = this.maps.edge ?? null;
      this.bevelMat.needsUpdate = true;
    } else {
      this.signs = null;
      this.bevelMat.map = null;
      this.bevelMat.needsUpdate = true;
      this.steelMat.map = null;
      this.steelMat.roughnessMap = null;
      this.steelMat.roughness = 0.3;
      this.steelMat.color.set(0xd8dde2);
    }
    this.steelMat.needsUpdate = true;
    this.bladeLen = (axe ? shape.widthMm : shape.lengthMm) * MM;
    // Handle & fittings
    if (view.bare) this.addTang(t, heel); else this.addHandle(t, heel, view.handleWood ?? "walnut", eye);
    // Centre the assembly
    const L = this.bladeLen;
    if (axe) {
      this.root.updateMatrixWorld(true);
      const c = new THREE.Box3().setFromObject(this.bladeGroup).getCenter(new THREE.Vector3());
      this.root.position.set(-c.x, -c.y, 0);
    } else {
      this.root.position.x = -L / 2 + 0.25;
    }
    this.tipGroup.position.copy(this.root.position);
    this.tipGroup.rotation.copy(this.root.rotation);
    this.root.updateMatrixWorld(true);
    this.fitBox = new THREE.Box3().setFromObject(this.root);
    this.strike.copy(this.at ? this.at(axe ? 0.5 : 0.55, 1) : new THREE.Vector3(L * 0.55, -0.3, 0)).setZ(0);
    this.root.localToWorld(this.strike);
    if (view.setDeg) this.bend(view.setDeg);
    // A new blade type, or the handle going on, changes the assembly's size: always refit then.
    const key = t.id + (view.bare ? ":bare" : "");
    const typeChanged = key !== this.lastTypeId;
    this.lastTypeId = key;
    if (typeChanged || (refit && this.lockMode === "off" && !this.userView)) this.frame(true);
    this.needsFrame = true;
  }

  private setBillet(b: E.Blade, refit: boolean) {
    const axe = !!b.bladeTypeId && E.getBladeType(b.bladeTypeId).cls === "axe";
    const Lmm = axe ? 140 : 200, Wmm = 40, Tmm = b.construction === "mono" || b.construction === "wootz" ? 10 : 18;
    this.maps = steelMaps(b, false, 1024, 256, this.maps ?? undefined);
    this.steelMat.map = this.maps.map;
    this.steelMat.roughnessMap = this.maps.rough;
    this.steelMat.roughness = 1;
    this.steelMat.color.set(0x8a8580); // forge scale
    this.steelMat.needsUpdate = true;
    this.signs = E.surfaceSigns(b);
    paintSigns(this.maps, this.signs, Lmm, Wmm, false, b.id);
    const geo = new RoundedBoxGeometry(Lmm * MM, Wmm * MM, Tmm * MM, 3, 0.012);
    const bar = new THREE.Mesh(geo, this.steelMat);
    bar.position.set((Lmm * MM) / 2, (-Wmm * MM) / 2, 0);
    this.bladeGroup.add(bar);
    this.basePositions = [];
    this.bladeLen = Lmm * MM;
    this.at = (u, v) => new THREE.Vector3(u * Lmm * MM, -v * Wmm * MM, (Tmm * MM) / 2);
    this.root.position.set((-Lmm * MM) / 2, (Wmm * MM) / 2, 0);
    this.root.updateMatrixWorld(true);
    this.fitBox = new THREE.Box3().setFromObject(this.root);
    // Frame a billet a little looser so it reads as a bar on the anvil, not a close-up.
    this.fitBox.expandByVector(new THREE.Vector3(0.6, 0.35, 0));
    this.strike.copy(this.surfacePoint(0.5, 1)).setZ(0);
    const typeChanged = b.bladeTypeId + ":bar" !== this.lastTypeId;
    this.lastTypeId = b.bladeTypeId + ":bar";
    if (refit && (typeChanged || (this.lockMode === "off" && !this.userView))) this.frame(true);
    this.needsFrame = true;
  }

  // -------------------------------------------------------------------------
  // Inspection: pulsing markers on the steel, and a close-up camera
  // -------------------------------------------------------------------------
  /** Blade-local → world point on the front face. */
  surfacePoint(u: number, v: number) {
    const p = this.at ? this.at(u, v) : new THREE.Vector3(u * this.bladeLen, -0.15, 0);
    return this.root.localToWorld(p);
  }
  clearMarkers() {
    for (const m of this.markers) (m.material as THREE.SpriteMaterial).dispose();
    this.markerGroup.clear();
    this.markers = [];
    this.needsFrame = true;
  }
  showMarkers(spots: MarkerSpot[]) {
    this.clearMarkers();
    if (!this.at) return;
    for (const sp of spots) {
      const mat = new THREE.SpriteMaterial({ map: ringSprite(), color: new THREE.Color(sp.color ?? "#ff5a3c"), depthTest: false, transparent: true });
      const s = new THREE.Sprite(mat);
      s.renderOrder = 20;
      s.position.copy(this.at(sp.u, sp.v)).add(new THREE.Vector3(0, 0, 0.02));
      s.scale.setScalar(0.08);
      this.markerGroup.add(s);
      this.markers.push(s);
    }
    this.needsFrame = true;
  }
  /** Fly the camera to a spot on the blade face (u along, v spine→edge). */
  focusOn(u: number, v: number, dist = 0.75) {
    const p = this.surfacePoint(u, v);
    const fromP = this.camera.position.clone(), fromT = this.controls.target.clone();
    const to = p.clone().add(new THREE.Vector3(0, dist * 0.08, dist));
    this.lastInteraction = performance.now();
    this.animate(500, (k) => {
      const e = ease(k);
      this.camera.position.lerpVectors(fromP, to, e);
      this.controls.target.lerpVectors(fromT, p, e);
    });
  }

  /** The bare tang a smith works with before the handle is fitted. Axes are just the head. */
  private addTang(t: E.BladeType, heel: { top: number; bot: number; thick: number }) {
    if (t.cls === "axe") return;
    const h = Math.max(0.12, heel.top - heel.bot);
    const mid = (heel.top + heel.bot) / 2;
    const nihonto = ["katana", "wakizashi", "naginata"].includes(t.id);
    const len = t.cls === "polearm" ? (nihonto ? 2.4 : 0.9) : t.cls === "sword" ? (nihonto ? 2.3 : 1.8) : 0.95;
    const w0 = h * (nihonto ? 0.82 : 0.6), w1 = w0 * (nihonto ? 0.55 : 0.72);
    const shape = new THREE.Shape();
    shape.moveTo(0.02, -w0 / 2); shape.lineTo(-len, -w1 / 2); shape.quadraticCurveTo(-len - w1 * 0.4, 0, -len, w1 / 2); shape.lineTo(0.02, w0 / 2); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: heel.thick * 0.9, bevelEnabled: true, bevelThickness: heel.thick * 0.05, bevelSize: 0.004, bevelSegments: 1 });
    geo.translate(0, 0, -heel.thick * 0.45);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x4d4f52, metalness: 0.85, roughness: 0.62 });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = mid;
    this.bladeGroup.add(m);
    // Peg hole (mekugi-ana) or pin holes so it reads as a tang, not a stub
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const holes = t.cls === "sword" && !nihonto ? 0 : nihonto ? 1 : 2;
    for (let i = 0; i < holes; i++) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(w1 * 0.13, w1 * 0.13, heel.thick * 1.05, 16), holeMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(-len * (holes === 1 ? 0.35 : 0.3 + 0.4 * i), mid, 0);
      this.bladeGroup.add(hole);
    }
  }

  private addHandle(t: E.BladeType, heel: { top: number; bot: number; thick: number }, wood: string, eye?: { x: number; y: number; ry: number; rz: number; topX: number; botX: number }) {
    const h = Math.max(0.12, heel.top - heel.bot);
    const mid = (heel.top + heel.bot) / 2;
    const metal = new THREE.MeshPhysicalMaterial({ color: 0xd8c08a, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 });
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xbfc5cc, metalness: 1, roughness: 0.32 });
    const add = (m: THREE.Mesh) => { this.bladeGroup.add(m); return m; };
    const japanese = ["gyuto", "santoku", "nakiri", "deba", "yanagiba"].includes(t.id);
    const nihonto = ["katana", "wakizashi", "naginata"].includes(t.id);
    if (t.cls === "axe" && eye) {
      // The haft runs through the eye, parallel to the cutting edge, end grain flush with the top of
      // the head, with a slim waist and a swelled knob at the hand end.
      // Haft lengths: hatchet ~350 mm, tomahawk ~480, Viking bearded ~700, felling 31" (~790), double-bit ~810, Dane axe ~1.4 m.
      const Lh = ({ hatchet: 3.5, tomahawk: 4.8, "bearded-axe": 7.0, "felling-axe": 7.9, "double-bit": 8.1, "dane-axe": 14 } as Record<string, number>)[t.id] ?? 4.5;
      const prof: [number, number][] = [[0, 0], [1, 0], [1, 0.08], [0.98, 0.16], [0.86, 0.42], [0.84, 0.62], [0.9, 0.84], [1.05, 0.93], [1.2, 0.965], [1.12, 0.988], [0.7, 0.998], [0, 1]];
      const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y * Lh)), 36);
      const haft = add(new THREE.Mesh(geo, handleMaterial(wood === "walnut" ? "hickory" : wood, [1, 5])));
      haft.rotation.z = Math.PI / 2; // lathe +y → scene −x (toward the hand)
      haft.scale.set(eye.ry, 1, eye.rz);
      haft.position.set(eye.topX + 0.004, eye.y, 0);
      // Steel wedge across the end grain
      const wedge = add(new THREE.Mesh(new THREE.BoxGeometry(0.008, eye.ry * 1.7, eye.rz * 0.25), new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.4 })));
      wedge.position.set(eye.topX + 0.006, eye.y, 0);
      return;
    }
    if (t.cls === "polearm") {
      const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.5, 24), handleMaterial(wood, [1, 6])));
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
      const tsuka = add(new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.48, len, 6, 24), (HANDLES[wood]?.kind === "wood" ? cordMaterial("#151a2b", [3, 10]) : handleMaterial(wood, [2, 4]))));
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
      const grip = add(new THREE.Mesh(new THREE.CapsuleGeometry(Math.max(0.13, h * 0.32), gripLen, 6, 24), wood !== "walnut" ? handleMaterial(wood, [1, 3]) : t.id === "jian" || t.id === "dao" ? cordMaterial("#3b1212", [2, 8]) : woodMaterial("ebony", [1, 3])));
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
      const handle = add(new THREE.Mesh(new THREE.CylinderGeometry(hh * 0.6, hh * 0.66, len, 8), handleMaterial(wood === "walnut" ? "ho" : wood, [1, 2])));
      handle.rotation.z = Math.PI / 2;
      handle.scale.set(1, 1, 0.75);
      handle.position.set(-0.22 - len / 2, heel.top - hh * 0.62, 0);
      return;
    }
    const bolster = add(new THREE.Mesh(new RoundedBoxGeometry(0.14, h * 1.02, Math.max(heel.thick * 3.2, 0.12), 3, 0.03), t.cls === "kitchen" ? steel : metal));
    bolster.position.set(-0.07, mid, 0);
    const handle = add(new THREE.Mesh(new THREE.CapsuleGeometry(hh * 0.62, len, 8, 28), handleMaterial(wood, [1, 2])));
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
  // -------------------------------------------------------------------------
  // Gel dummy
  // -------------------------------------------------------------------------
  enterDummy() {
    if (!this.dummy) this.dummy = new Dummy();
    if (this.dummyOn) return;
    this.dummyOn = true;
    this.clearProps();
    this.clearMarkers();
    this.scene.add(this.dummy.group);
    this.scene.remove(this.root);
    this.root.rotation.y = 0; this.tipGroup.rotation.y = 0;
    this.wield.add(this.root);
    this.scene.add(this.wield);
    this.pose("rest", ZONE_AIM.chest.clone().setZ(0.9), 0);
    this.controls.enableRotate = false;
    this.fitBox = new THREE.Box3(new THREE.Vector3(-2.0, -3.1, -1.0), new THREE.Vector3(2.6, 4.4, 1.0));
    this.frame(true);
  }
  exitDummy() {
    if (!this.dummyOn || !this.dummy) return;
    this.dummyOn = false;
    this.scene.remove(this.dummy.group);
    this.wield.remove(this.root);
    this.scene.remove(this.wield);
    this.wield.position.set(0, 0, 0);
    this.wield.quaternion.identity();
    this.scene.add(this.root);
    this.controls.enableRotate = this.lockMode !== "all";
    this.needsFrame = true;
  }
  resetDummy() { this.dummy?.reset(); this.needsFrame = true; }

  /** Zone and point (dummy-local) under a screen point, or null for a miss. */
  dummyPick(clientX: number, clientY: number): { zone: Zone; point: THREE.Vector3 } | null {
    if (!this.dummy) return null;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObjects(this.dummy.hitMeshes, false)[0];
    if (!hit) return null;
    const local = this.dummy.group.worldToLocal(hit.point.clone());
    return { zone: this.dummy.zoneAt(hit.object, local), point: local };
  }
  /** Front-surface aim point for a zone (when struck from the buttons). */
  dummyAim(zone: Zone) { return this.dummy ? this.dummy.frontAt(ZONE_AIM[zone].x, ZONE_AIM[zone].y) : ZONE_AIM[zone].clone(); }

  /** Root-local reference points: on the edge where it bites, and the point. */
  private wieldRefs() {
    const t = E.getBladeType(this.view?.blade?.bladeTypeId ?? this.view?.bladeTypeId ?? "chefs");
    const axe = t.cls === "axe";
    this.root.updateMatrix();
    const edge = (this.at ? this.at(axe ? 0.5 : 0.62, 1) : new THREE.Vector3(this.bladeLen * 0.6, -0.3, 0)).setZ(0).applyMatrix4(this.root.matrix);
    const tip = (this.at ? this.at(0.995, 0.5) : new THREE.Vector3(this.bladeLen, 0, 0)).setZ(0).applyMatrix4(this.root.matrix);
    return { edge, tip };
  }
  private poseQ(kind: "rest" | E.DummyAttack, k = 1) {
    const q = new THREE.Quaternion();
    if (kind === "stab") return q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    if (kind === "chop") return q.setFromEuler(new THREE.Euler(0.35 + (Math.PI / 2 - 0.35) * k, 0, 0));
    if (kind === "slash") return q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.25 * (1 - k)));
    return q.setFromEuler(new THREE.Euler(Math.PI / 2, -0.5, 0));
  }
  /** Put the wield so that its reference point (edge or tip) sits at `at` (dummy-local = world). */
  private pose(kind: "rest" | E.DummyAttack, at: THREE.Vector3, k = 1) {
    const { edge, tip } = this.wieldRefs();
    const ref = kind === "stab" ? tip : edge;
    const q = this.poseQ(kind, k);
    this.wield.quaternion.copy(q);
    this.wield.position.copy(at).sub(ref.clone().applyQuaternion(q));
    if (kind === "rest") {
      // Wait beside the dummy, clear of it, whatever the blade's length.
      this.wield.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.root);
      this.wield.position.x += 1.9 - box.min.x;
      this.wield.position.y += Math.min(0, 4.2 - box.max.y);
    }
    this.needsFrame = true;
  }

  /** Animate a strike on the dummy and leave the wound, burst pockets and bleeding. */
  async playDummy(st: E.DummyStrike, at: THREE.Vector3) {
    const d = this.dummy;
    if (!d) return;
    const depth = st.depthMm * MM;
    const p = at.clone();
    const into = new THREE.Vector3(0, 0, -1);
    if (st.attack === "stab") {
      const from = p.clone().add(new THREE.Vector3(0, 0, 2.6));
      await this.run(260, (k) => this.pose("stab", from.clone().lerp(p, easeOut(k) * 0.6)));
      const enter = p.clone().addScaledVector(into, depth);
      this.shake(0.012 + Math.min(0.04, st.energyJ / 2500));
      vibrate(st.boneHit ? 40 : 18);
      await this.run(220, (k) => this.pose("stab", from.clone().lerp(p, 0.6).lerp(enter, easeOut(k))));
      d.addWound(p, into, new THREE.Vector3(1, 0, 0), 0.06 + 0.4 * MM * 40, depth, st.pockets.length > 0);
    } else if (st.attack === "chop") {
      const from = p.clone().add(new THREE.Vector3(0.4, 2.4, 1.8));
      await this.run(380, (k) => { const e = k * k; this.pose("chop", from.clone().lerp(p, e), e); });
      this.shake(0.02 + Math.min(0.06, st.energyJ / 1500));
      vibrate(st.boneHit ? 50 : 25);
      if (st.boneHit) this.dust(14, p.clone(), 1);
      const enter = p.clone().addScaledVector(into, depth);
      await this.run(140, (k) => this.pose("chop", p.clone().lerp(enter, easeOut(k)), 1));
      d.addWound(p, into, new THREE.Vector3(1, 0, 0), Math.min(2.2, this.bladeLen * 0.35), depth, st.pockets.length > 0);
    } else {
      const from = p.clone().add(new THREE.Vector3(2.4, 0.15, 0.7));
      const mid = p.clone().add(new THREE.Vector3(0.7, 0, 0));
      await this.run(220, (k) => this.pose("slash", from.clone().lerp(mid, k), k));
      vibrate(st.boneHit ? 40 : 15);
      const end = p.clone().add(new THREE.Vector3(-0.8, -0.05, -depth));
      await this.run(280, (k) => this.pose("slash", mid.clone().lerp(end, easeOut(k)), 1));
      d.addWound(p.clone().add(new THREE.Vector3(-0.05, 0, 0)), into, new THREE.Vector3(1, 0, 0), 1.5, depth, st.pockets.length > 0);
      if (st.boneHit) this.sparks(6, p.clone(), 0.5);
    }
    // Pockets: each burst one swells, then sags as it drains.
    const burst = st.pockets.map((pk) => d.pockets.get(pk.id)).filter(Boolean) as { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; base: THREE.Vector3 }[];
    const bleed = burst.length ? d.addBleed(p.clone(), Math.min(1, st.lethality / 100 + 0.2)) : null;
    if (burst.length) { this.blood(10 + burst.length * 14, p.clone(), into.clone().negate()); vibrate(30); }
    this.animate(1400, (k) => {
      for (const b of burst) {
        const s = k < 0.2 ? 1 + 1.6 * k : 1.32 - 0.75 * Math.min(1, (k - 0.2) / 0.8);
        b.mesh.scale.copy(b.base).multiplyScalar(s);
        b.mat.emissiveIntensity = 0.08 + 0.9 * (1 - k);
      }
      if (bleed) bleed.scale.y = Math.max(0.01, easeOut(k));
    });
    await this.wait(900);
    // Pull the blade back out and return to the ready pose.
    const out0 = this.wield.position.clone(), q0 = this.wield.quaternion.clone();
    this.pose("rest", ZONE_AIM.chest.clone().setZ(0.9));
    const out1 = this.wield.position.clone(), q1 = this.wield.quaternion.clone();
    await this.run(420, (k) => { const e = ease(k); this.wield.position.lerpVectors(out0, out1, e); this.wield.quaternion.slerpQuaternions(q0, q1, e); });
  }

  /** Blood droplets thrown from a burst pocket (dark red, normal blending, fall and fade). */
  private blood(n: number, at: THREE.Vector3, out: THREE.Vector3) {
    const geo = new THREE.SphereGeometry(0.035, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0x8a0710, transparent: true });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    const vel: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) vel.push(out.clone().multiplyScalar(1 + Math.random() * 2.5).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 1.8, (Math.random() - 0.5) * 1.2)));
    this.props.add(mesh);
    const m4 = new THREE.Matrix4(), pos = new THREE.Vector3();
    this.animate(1300, (k) => {
      const t = k * 1.3;
      for (let i = 0; i < n; i++) {
        pos.copy(at).addScaledVector(vel[i], t);
        pos.y -= 4.9 * t * t;
        m4.makeScale(1, 1.4, 1).setPosition(pos);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mat.opacity = 1 - k * k;
    }, () => { this.props.remove(mesh); geo.dispose(); mat.dispose(); });
  }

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
      case "bamboo": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 32), new THREE.MeshPhysicalMaterial({ color: 0x7c9a3a, roughness: 0.35, clearcoat: 0.6 })); m.rotation.x = Math.PI / 2; g.add(m); break; }
      case "manila": case "nylon": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.6, 24), new THREE.MeshPhysicalMaterial({ map: tx.cordAlbedo, normalMap: tx.cordNormal, color: tgt === "nylon" ? 0xffffff : 0xd8c08a, roughness: 0.9, sheen: 1 })); m.rotation.x = Math.PI / 2; g.add(m); break; }
      case "tatami": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 40), new THREE.MeshPhysicalMaterial({ map: tx.cordAlbedo, normalMap: tx.cordNormal, color: 0xe8d9a0, roughness: 0.95, sheen: 1 })); m.rotation.x = Math.PI / 2; g.add(m); break; }
      case "bone": { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.8, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0xeee3cc, roughness: 0.55, clearcoat: 0.2 })); m.rotation.x = Math.PI / 2; g.add(m); break; }
      case "bottle": { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.1, 40), new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.02, transmission: 1, thickness: 0.4, ior: 1.33 })); g.add(m); break; }
      case "tomato": { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xc62a1a, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 })); m.scale.set(1, 0.85, 1); g.add(m); break; }
      case "paper": case "cardboard": case "catra-card": { const m = new THREE.Mesh(new THREE.BoxGeometry(tgt === "paper" ? 0.006 : 0.06, 0.9, 1.4), new THREE.MeshPhysicalMaterial({ color: tgt === "paper" ? 0xf4f4f0 : tgt === "cardboard" ? 0xb08a5a : 0x9aa0a6, roughness: 0.95 })); g.add(m); break; }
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
    const hits = report.events.filter((e) => ["cut", "partial", "stall", "chip", "roll", "snap", "slip"].includes(e.type)).length;
    const anyChip = report.events.some((e) => e.type === "chip");
    const snapped = report.events.some((e) => e.type === "snap");
    const metalTgt = ["copper-wire", "brass-rod", "nail", "sheet-steel", "armor", "chainmail", "granite"].includes(test.targetId ?? "");
    const through = report.cutsThrough > 0;
    const partial = report.events.some((e) => e.type === "partial");
    const cutting = (test.mode === "chop" || test.mode === "slice" || test.mode === "push") && prop;
    if (cutting && prop) {
      // Sit the target on a bench just under the edge, centred on the strike point.
      const st = this.strike.clone();
      const pb = new THREE.Box3().setFromObject(prop);
      const ph = pb.max.y - pb.min.y;
      prop.position.set(st.x, st.y - 0.03 - pb.max.y, 0);
      const benchTop = st.y - 0.03 - ph;
      const bench = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.14, 1.4, 3, 0.03), new THREE.MeshPhysicalMaterial({ map: propTextures().woodAlbedo, color: new THREE.Color("#6b4a2c").multiplyScalar(1.4), roughness: 0.85 }));
      bench.position.set(st.x, benchTop - 0.07, 0);
      this.props.add(bench);
      const capHex = propCapColor(test.targetId ?? "");
      const contactFx = () => {
        this.shake(metalTgt ? 0.05 : 0.025);
        if (metalTgt || anyChip) this.sparks(metalTgt ? 50 : 18, new THREE.Vector3(st.x, st.y, 0.05), 1.3);
        else this.dust(22, new THREE.Vector3(st.x, st.y - 0.05, 0.05), 1);
        vibrate(metalTgt ? 35 : 18);
      };
      const strokes = test.mode === "chop" ? Math.min(3, Math.max(1, hits)) : Math.min(3, Math.max(1, Math.ceil(report.repsRun / 20)));
      for (let s = 0; s < strokes; s++) {
        const last = s === strokes - 1;
        const sweep = test.mode === "chop" ? 0 : 0.55; // draw cuts travel along the edge
        // Wind-up
        await this.run(test.mode === "chop" ? 260 : 200, (k) => { const e = easeOut(k); this.root.position.set(home.x + sweep * e, home.y + 0.55 * e, home.z); this.root.rotation.z = homeRot.z + (test.mode === "chop" ? 0.22 * e : 0); });
        // Down to the target surface
        await this.run(test.mode === "chop" ? 110 : 160, (k) => { const e = k * k; this.root.position.set(home.x + sweep * (1 - 0.3 * e), home.y + 0.55 - 0.55 * e, home.z); this.root.rotation.z = homeRot.z + (test.mode === "chop" ? 0.22 * (1 - e) : 0); });
        contactFx();
        if (last && through) {
          // Clean through: the blade passes all the way and the target falls apart in two.
          void this.splitProp(prop, capHex);
          await this.run(test.mode === "chop" ? 170 : 300, (k) => { const e = easeOut(k); this.root.position.set(home.x + sweep * (0.7 - 1.4 * e), home.y - (ph + 0.02) * e, home.z); });
          this.dust(14, new THREE.Vector3(st.x, benchTop, 0.1), 1);
          vibrate(12);
          await this.run(160, () => {});
        } else if (partial || (last && !through && !metalTgt)) {
          // Bites in and stops: stuck for a moment, then wrenched free.
          const bite = Math.max(0.05, ph * (partial ? 0.45 : 0.15));
          await this.run(160, (k) => { const e = easeOut(k); this.root.position.set(home.x + sweep * (0.7 - 0.4 * e), home.y - bite * e, home.z); });
          this.shake(0.02);
          await this.run(200, (k) => { this.root.rotation.z = homeRot.z + 0.04 * Math.sin(k * Math.PI * 4); });
          await this.run(220, (k) => { const e = ease(k); this.root.position.y = home.y - bite + (bite + 0.3) * e; prop.position.y += k < 0.5 ? 0.002 : -0.002; });
        } else {
          // Glances / stalls on the surface.
          await this.run(180, (k) => { this.root.position.y = home.y + 0.18 * Math.sin(Math.PI * k); });
        }
        await this.run(220, (k) => { const e = ease(k); this.root.position.lerp(home, e); this.root.rotation.z = homeRot.z; });
      }
    } else if (test.mode === "shave" || ((test.mode === "slice" || test.mode === "push") && !prop)) {
      const strokes = Math.min(3, Math.max(1, Math.ceil(report.repsRun / 20)));
      for (let s = 0; s < strokes; s++) {
        await this.run(160, (k) => { this.root.position.set(home.x + 0.5 * ease(k), home.y - 0.2 * ease(k), home.z); });
        await this.run(420, (k) => { const e = ease(k); this.root.position.set(home.x + 0.5 - 1.0 * e, home.y - 0.2 - 0.12 * Math.sin(Math.PI * e), home.z); });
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
    setTimeout(() => this.clearProps(), through ? 1600 : 700);
  }

  /** Sever a prop along the blade's plane (z = 0): two clipped halves with solid cut faces fall apart. */
  private async splitProp(prop: THREE.Object3D, capHex: number) {
    prop.updateMatrixWorld(true);
    const halves: { g: THREE.Group; local: THREE.Plane; world: THREE.Plane; dir: number }[] = [];
    for (const dir of [1, -1]) {
      const g = new THREE.Group();
      g.position.copy(prop.position);
      const c = prop.clone(true);
      c.position.set(0, 0, 0);
      g.add(c);
      const local = new THREE.Plane(new THREE.Vector3(0, 0, dir), 0);
      const world = local.clone();
      c.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const conv = (mat: THREE.Material) => {
          const k = mat.clone() as THREE.MeshPhysicalMaterial;
          k.clippingPlanes = [world];
          k.side = THREE.DoubleSide;
          const cap = new THREE.Color(capHex);
          k.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(${cap.r.toFixed(3)}, ${cap.g.toFixed(3)}, ${cap.b.toFixed(3)});`);
          };
          k.customProgramCacheKey = () => "cap" + capHex;
          return k;
        };
        m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
      });
      this.props.add(g);
      halves.push({ g, local, world, dir });
    }
    this.props.remove(prop);
    const y0 = prop.position.y;
    const upd = () => { for (const h of halves) { h.g.updateMatrixWorld(true); h.world.copy(h.local).applyMatrix4(h.g.matrixWorld); } };
    upd();
    await this.run(900, (k) => {
      for (const h of halves) {
        h.g.position.z = h.dir * (0.05 + 0.35 * easeOut(k));
        h.g.position.y = y0 - 0.25 * k * k;
        h.g.rotation.x = h.dir * 0.9 * easeOut(k);
      }
      upd();
    });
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
    if (this.markers.length) {
      const k = 1 + 0.22 * Math.sin(now / 170);
      for (const m of this.markers) m.scale.setScalar(0.08 * k);
      active = true;
    }
    // Idle turntable when nobody is touching it
    if (!active && this.lockMode === "off" && !this.userView && !this.markers.length && !this.dummyOn && now - this.lastInteraction > 6000 && this.mood !== "forge") {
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

/** Colour of the freshly cut face of a target. */
function propCapColor(t: string): number {
  switch (t) {
    case "pine": return 0xf0d9a8;
    case "oak": return 0xd8b07a;
    case "bamboo": return 0xe8e0b0;
    case "manila": case "tatami": return 0xe9dcae;
    case "nylon": return 0xf2f2f2;
    case "bone": return 0xf5ead2;
    case "tomato": return 0xe8503a;
    case "meat": return 0xc0404a;
    case "fish": return 0xf0c8c0;
    case "copper-wire": return 0xf0a070;
    case "brass-rod": return 0xf0d070;
    case "bottle": return 0xd0e8ff;
    default: return 0xd8d0c4;
  }
}

let ringTex: THREE.Texture | null = null;
function ringSprite() {
  if (ringTex) return ringTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 30, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.55, "rgba(255,255,255,0.15)");
  g.addColorStop(0.75, "rgba(255,255,255,1)");
  g.addColorStop(0.85, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = "white";
  x.beginPath(); x.arc(64, 64, 5, 0, Math.PI * 2); x.fill();
  ringTex = new THREE.CanvasTexture(c);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  return ringTex;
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
