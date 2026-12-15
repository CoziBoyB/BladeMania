// Hands-on action screens: one per forging step. Each screen is a small,
// physical task (scrub the billet, fold it, hold the kiln in the band, grind
// to the line, hone at an angle). What the player physically did is written
// into the step's values, and the engine step is then applied to the work
// piece by the caller. Screens show the TARGET (the band to aim for) and what
// the player did, never the hidden outcome.

import * as E from "../../src/engine/index.js";
import type { Stage } from "./scene.js";

export interface ActCtx {
  stage: Stage;
  buzz: (ms: number) => void;
  icon: (name: string, cls?: string) => string;
  blade: E.Blade;
  /** This step's values (mutated with what the player did). */
  v: Record<string, any>;
  mats: E.Material[];
  edgeSteel: E.Material;
  bladeType: E.BladeType;
  rec: E.HTRecipe;
  /** Welding window of the stack (null for mono). */
  weld: { min: number; max: number } | null;
  /** Forging window shared by every material in the stack. */
  forge: { lo: number; hi: number };
}
/** What the player did, in words (actions only). null = cancelled. */
export type ActResult = { summary: string } | null;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : "–");
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const GAME_SPEED = 3;
/** Billet work (welding, folding, patterning): a ~10 mm bar heats fast in a welding fire, cools at the normal rate. */
const BILLET_MM = 10, HEAT_SPEED = 10;
const CYCLE_HEAT = 6, CYCLE_COOL = 12;

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------
interface Shell { root: HTMLElement; q: <T extends HTMLElement = HTMLElement>(s: string) => T; close: () => void; done: Promise<void>; finish: () => void; cancelled: () => boolean }

function shell(p: { cls?: string; title: string; unit?: string; coach: string; work: string; pads?: string; doneLabel?: string }): Shell {
  const o = document.getElementById("overlay")!;
  o.innerHTML = `<div class="game act ${p.cls ?? ""}">
    <div class="g-top"><div class="g-temp"><b id="aT">20</b><span id="aU">${p.unit ?? "°C"}</span><small id="aN"></small></div>
      <div class="g-prog"><small>${esc(p.title)}</small><div class="bar"><i id="aP"></i></div><small id="aS"></small></div>
      <button class="g-x" data-g="cancel">Cancel</button></div>
    <div id="aThermo"></div>
    <div class="a-body">
      <p class="coach" id="aCoach">${p.coach}</p>
      ${p.work}
      ${p.pads ?? ""}
      <button class="btn hot wide a-done" data-a="done" disabled>${p.doneLabel ?? "Done"}</button>
    </div></div>`;
  o.classList.add("on");
  document.body.classList.add("gaming");
  let cancelled = false, resolveDone: () => void = () => {};
  const done = new Promise<void>((r) => (resolveDone = r));
  const close = () => { o.classList.remove("on"); o.innerHTML = ""; document.body.classList.remove("gaming"); };
  const finish = () => { resolveDone(); };
  o.querySelector("[data-g=cancel]")!.addEventListener("click", () => { cancelled = true; resolveDone(); });
  o.querySelector("[data-a=done]")!.addEventListener("click", () => resolveDone());
  const q = <T extends HTMLElement = HTMLElement>(s: string) => o.querySelector(s) as T;
  return { root: o, q, close, done, finish, cancelled: () => cancelled };
}

interface Band { lo: number; hi: number; label?: string; color?: string }
function thermo(sh: Shell, tMin: number, tMax: number, bands: Band[]) {
  const px = (T: number) => (((clamp(T, tMin, tMax) - tMin) / (tMax - tMin)) * 100).toFixed(1) + "%";
  sh.q("#aThermo").innerHTML = `<div class="thermo${tMax < 700 ? " cool" : ""}">${bands.map((b) => `<div class="band" style="left:${px(b.lo)};width:calc(${px(b.hi)} - ${px(b.lo)});${b.color ? `border-color:${b.color};box-shadow:0 0 10px ${b.color}` : ""}"></div><span style="left:${px((b.lo + b.hi) / 2)}">${b.label ? esc(b.label) + " " : ""}${Math.round(b.lo)}–${Math.round(b.hi)}</span>`).join("")}<i id="aTM"></i></div>`;
  return (T: number) => {
    const m = sh.q("#aTM");
    if (m) m.style.left = px(T);
    sh.q("#aT").textContent = fmt(T);
    sh.q("#aT").style.color = T > 520 ? E.incandescence(T).hex : "";
    sh.q("#aN").textContent = E.heatName(T);
  };
}

function hold(el: HTMLElement, on: () => void, off: () => void) {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); el.classList.add("on"); on(); });
  const stop = () => { if (el.classList.contains("on")) { el.classList.remove("on"); off(); } };
  el.addEventListener("pointerup", stop);
  el.addEventListener("pointercancel", stop);
  el.addEventListener("lostpointercapture", stop);
}
function tap(el: HTMLElement, fn: () => void) {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); fn(); });
}
function loop(fn: (dt: number) => boolean | void) {
  let last = performance.now(), on = true;
  const f = () => {
    if (!on) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (fn(dt) === false) { on = false; return; }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  return () => { on = false; };
}
function fitCanvas(cv: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(10, cv.clientWidth * dpr);
  cv.height = Math.max(10, cv.clientHeight * dpr);
  const x = cv.getContext("2d")!;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { x, w: cv.clientWidth, h: cv.clientHeight };
}
const progress = (sh: Shell, k: number, s?: string) => { sh.q("#aP").style.width = (clamp(k) * 100).toFixed(1) + "%"; if (s !== undefined) sh.q("#aS").textContent = s; };
const coach = (sh: Shell, html: string) => { sh.q("#aCoach").innerHTML = html; };
const enableDone = (sh: Shell, on = true) => { (sh.q("[data-a=done]") as HTMLButtonElement).disabled = !on; };
const thickOf = (c: ActCtx) => c.bladeType.spineMm * 1.6 + 1.5;
const heatPads = (c: ActCtx, right: string) => `<div class="g-pads a-pads"><button class="pad heat" id="padHeat">${c.icon("flamer", "ic big")}<span>HEAT</span><small>hold</small></button>${right}</div>`;
const strikePad = (c: ActCtx, label = "STRIKE", sub = "tap") => `<button class="pad strike" id="padStrike">${c.icon("flat-hammer", "ic big")}<span>${label}</span><small>${sub}</small></button>`;
/** Layer colours of the billet for drawings. */
const layerCols = (c: ActCtx) => {
  const body = c.blade.sections.find((s) => s.role === "body")!;
  return body.items.map((i) => E.getMaterial(i.materialId).color);
};

// ---------------------------------------------------------------------------
// Prep: scrub the scale off with a wire brush, then choose protection
// ---------------------------------------------------------------------------
async function actPrep(c: ActCtx): Promise<ActResult> {
  const sh = shell({ title: "Prep & flux", unit: "% clean", coach: `<b>Scrub every face bright.</b> Rub the billet with your finger like a wire brush. Scale and grease left on the faces won't weld.`,
    work: `<canvas class="a-canvas" id="aCv"></canvas><div class="seg a-seg" id="aProt">${[["open", "No protection"], ["flux", "Borax flux"], ["canister", "Sealed can"], ["inert", "Inert gas"]].map(([k, n]) => `<button class="chip" data-p="${k}">${n}</button>`).join("")}</div>` });
  const cv = sh.q<HTMLCanvasElement>("#aCv");
  const { x, w, h } = fitCanvas(cv);
  const G = 24, cellsX = Math.round(w / G), cellsY = Math.round(h / G);
  const grime = new Float32Array(cellsX * cellsY).map((_, i) => 0.6 + 0.4 * Math.abs(Math.sin(i * 12.9898) * 0.9));
  const cols = layerCols(c);
  let prot = "";
  const coverage = () => 1 - grime.reduce((a, g) => a + g, 0) / grime.length / 0.8;
  const draw = () => {
    x.clearRect(0, 0, w, h);
    const bh = h * 0.7, y0 = (h - bh) / 2;
    cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(10, y0 + (i * bh) / cols.length, w - 20, bh / cols.length); });
    for (let j = 0; j < cellsY; j++) for (let i = 0; i < cellsX; i++) {
      const g = grime[j * cellsX + i];
      if (g <= 0.02) continue;
      x.fillStyle = `rgba(${40 + 30 * g},${28 + 10 * g},${20},${Math.min(0.92, g)})`;
      x.fillRect(i * G, j * G, G + 1, G + 1);
    }
    const k = clamp(coverage());
    progress(sh, k, `${Math.round(k * 100)}% bright`);
    sh.q("#aT").textContent = fmt(k * 100);
    sh.q("#aN").textContent = k > 0.9 ? "bright" : k > 0.6 ? "patchy" : "scaled";
  };
  draw();
  const scrub = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    for (let j = 0; j < cellsY; j++) for (let i = 0; i < cellsX; i++) {
      const d = Math.hypot((i + 0.5) * G - px, (j + 0.5) * G - py);
      if (d < 34) grime[j * cellsX + i] = Math.max(0, grime[j * cellsX + i] - 0.16 * (1 - d / 34));
    }
    if (Math.random() < 0.3) c.buzz(3);
    draw();
  };
  let down = false;
  cv.addEventListener("pointerdown", (e) => { down = true; cv.setPointerCapture(e.pointerId); scrub(e); });
  cv.addEventListener("pointermove", (e) => { if (down) scrub(e); });
  cv.addEventListener("pointerup", () => (down = false));
  const recP = c.weld ? (c.v.atmosphere as string) : "open";
  sh.q("#aProt").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-p]");
    if (!b) return;
    prot = b.dataset.p!;
    sh.root.querySelectorAll("[data-p]").forEach((n) => n.classList.toggle("on", n === b));
    c.buzz(8);
    enableDone(sh);
  });
  sh.root.querySelector(`[data-p="${recP}"]`)?.classList.add("rec");
  await sh.done;
  sh.close();
  if (sh.cancelled()) return null;
  c.v.cleanliness = Math.round(clamp(coverage()) * 100) / 100;
  c.v.atmosphere = prot || recP;
  const names: Record<string, string> = { open: "no protection", flux: "borax flux", canister: "a sealed can", inert: "inert gas" };
  return { summary: `Scrubbed ${Math.round(c.v.cleanliness * 100)}% bright, welded under ${names[c.v.atmosphere]}.` };
}

// ---------------------------------------------------------------------------
// Forge weld: bring the stack to welding heat, then set the weld with blows
// ---------------------------------------------------------------------------
async function actWeld(c: ActCtx): Promise<ActResult> {
  const win = c.weld ?? { min: c.forge.hi - 120, max: c.forge.hi };
  const lo = win.min, hi = win.max;
  const sh = shell({ title: "Forge weld", coach: `<b>Welding heat: ${Math.round(lo)}–${Math.round(hi)} °C.</b> Hold HEAT until the marker sits in the white band, then STRIKE to set the weld. Blows outside the band don't stick.`,
    work: "", pads: heatPads(c, strikePad(c, "SET", "tap in the band")) });
  const setT = thermo(sh, 400, 1450, [{ lo, hi, label: "weld" }]);
  const thick = BILLET_MM;
  let T = 20, heating = false, set = 0, strikes = 0, good = 0, sumT = 0, atHeatS = 0;
  hold(sh.q("#padHeat"), () => (heating = true), () => (heating = false));
  tap(sh.q("#padStrike"), () => {
    if (heating) return;
    strikes++; sumT += T;
    const inBand = T >= lo && T <= hi + 30;
    if (inBand) { good++; set = clamp(set + 0.12); c.stage.sparks(24, undefined, 1); c.buzz(14); }
    else { set = clamp(set + 0.02); c.stage.sparks(4, undefined, 0.4); c.buzz(30); }
    c.stage.shake(0.015);
    T = Math.max(20, T - 6);
    coach(sh, inBand ? `Good heat — the faces are fusing. <b>${Math.round(set * 100)}%</b> set.` : T < lo ? `Too cold: <b>${esc(E.heatName(T))}</b>. Back in the fire.` : `Too hot — the edges are throwing sparks. Let it drop into the band.`);
    progress(sh, set, `${strikes} blows`);
    if (set >= 1) enableDone(sh);
  });
  const stop = loop((dt) => {
    const g = dt * GAME_SPEED;
    T = heating ? E.heatInForge(T, thick, dt * HEAT_SPEED, 1400) : E.coolInAir(T, thick, g);
    if (T >= lo) atHeatS += g;
    c.stage.setHeat(T, T);
    setT(T);
    if (heating && Math.random() < 0.3) c.stage.sparks(1, undefined, 0.3);
  });
  if (strikes === 0) progress(sh, 0, "heat it up");
  await sh.done;
  stop(); sh.close(); c.stage.setHeat(20, 20);
  if (sh.cancelled() || strikes === 0) return null;
  c.v.tempC = Math.round(sumT / strikes / 5) * 5;
  c.v.seconds = Math.max(5, Math.round(atHeatS));
  c.v.pressure = Math.round(clamp(0.35 + 0.65 * (good / Math.max(1, strikes)) * Math.min(1, strikes / 8)) * 20) / 20;
  return { summary: `Set the weld with ${strikes} blows (${good} in the welding band), averaging ${c.v.tempC} °C.` };
}

// ---------------------------------------------------------------------------
// Fold: draw the billet out, cut it, fold it over by hand, weld it — per fold
// ---------------------------------------------------------------------------
async function actFold(c: ActCtx): Promise<ActResult> {
  const win = c.weld ?? { min: c.forge.hi - 120, max: c.forge.hi };
  const lo = win.min, hi = win.max;
  const L0 = E.totalLayers(c.blade);
  let want = Math.max(1, Math.min(8, Number(c.v.times) || 3));
  const sh = shell({ title: "Fold the billet", coach: "", work: `<div class="a-row"><button class="btn" data-n="-">−</button><div class="a-big"><b id="aFolds">${want}</b><small>folds → <span id="aLay">${L0 * 2 ** want}</span> layers</small></div><button class="btn" data-n="+">+</button></div><canvas class="a-canvas tall" id="aCv"></canvas>`,
    pads: heatPads(c, strikePad(c, "WELD", "tap at heat")), doneLabel: "Start folding" });
  const setT = thermo(sh, 400, 1450, [{ lo, hi, label: "weld" }]);
  const cv = sh.q<HTMLCanvasElement>("#aCv");
  const { x, w, h } = fitCanvas(cv);
  const cols = layerCols(c);
  const thick = BILLET_MM;
  // Fold state
  type Phase = "count" | "draw" | "cut" | "fold" | "weld";
  let phase: Phase = "count", fold = 0, T = 1250, heating = false, lenK = 1, cutX = 0.5, dragX = 0, dragY = 0, dragging = false, weldHits = 0, weldT = 0, landedPx = 0;
  const folds: E.FoldAction[] = [];
  let layers = L0;
  const pads = sh.q(".a-pads");
  const setPhase = (p: Phase) => {
    phase = p;
    pads.style.visibility = p === "weld" ? "visible" : "hidden";
    const n = `Fold ${fold + 1} of ${want}: `;
    if (p === "draw") coach(sh, `${n}<b>Draw it out.</b> Drag the billet's end to the right until it reaches the line (twice as long).`);
    if (p === "cut") coach(sh, `${n}<b>Cut it in half.</b> Tap where to cut — the dashed line is the middle. An off-centre cut leaves a short half.`);
    if (p === "fold") coach(sh, `${n}<b>Fold it over.</b> Drag the right half up and drop it squarely on the left half. Edges should line up.`);
    if (p === "weld") coach(sh, `${n}<b>Weld the fold.</b> HEAT to ${Math.round(lo)}–${Math.round(hi)} °C, then tap WELD 3 times while it's in the band.`);
    progress(sh, (fold + ["draw", "cut", "fold", "weld"].indexOf(p) / 4) / want, `${layers} layers`);
  };
  const stripes = (bx: number, by: number, bw: number, bh: number, n: number, skew = 0) => {
    const k = Math.min(n, 64);
    for (let i = 0; i < k; i++) {
      x.fillStyle = cols[i % cols.length];
      x.fillRect(bx + skew * (i / k), by + (i * bh) / k, bw, bh / k + 0.6);
    }
    x.strokeStyle = "#0008"; x.strokeRect(bx, by, bw, bh);
  };
  const draw = () => {
    x.clearRect(0, 0, w, h);
    const glow = E.incandescence(T);
    x.fillStyle = "#14100d"; x.fillRect(0, 0, w, h);
    const left = 16, full = w - 32, base = full / 2, bh = 28, y0 = h * 0.62;
    x.save();
    x.shadowColor = glow.hex; x.shadowBlur = T > 600 ? 16 : 0;
    if (phase === "count" || phase === "draw") {
      const bw = base * lenK;
      stripes(left, y0, bw, bh, layers);
      if (phase === "draw") { x.setLineDash([6, 6]); x.strokeStyle = "#fff8"; x.beginPath(); x.moveTo(left + full, y0 - 20); x.lineTo(left + full, y0 + bh + 20); x.stroke(); }
      x.fillStyle = "#fff"; x.beginPath(); x.arc(left + bw, y0 + bh / 2, 9, 0, Math.PI * 2); x.fill();
    } else if (phase === "cut") {
      stripes(left, y0, full, bh, layers);
      x.setLineDash([5, 5]); x.strokeStyle = "#7fd17f"; x.beginPath(); x.moveTo(left + full / 2, y0 - 18); x.lineTo(left + full / 2, y0 + bh + 18); x.stroke();
    } else {
      const lw = full * cutX, rw = full * (1 - cutX);
      stripes(left, y0, lw, bh, layers);
      if (phase === "fold") {
        // Ghost showing where a square fold lands.
        x.setLineDash([4, 4]); x.strokeStyle = "#7fd17f"; x.strokeRect(left, y0 - bh, rw, bh); x.setLineDash([]);
        stripes(left + lw + 10 + dragX, Math.min(y0 - bh, y0 - bh - 30 + dragY), rw, bh, layers);
      } else stripes(left + landedPx, y0 - bh, rw, bh, layers);
    }
    x.restore();
  };
  // Count picker
  sh.root.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => {
    if (phase !== "count") return;
    want = clamp(want + ((b as HTMLElement).dataset.n === "+" ? 1 : -1), 1, 8);
    sh.q("#aFolds").textContent = String(want);
    sh.q("#aLay").textContent = String(L0 * 2 ** want);
    c.buzz(6);
  }));
  coach(sh, `<b>How many folds?</b> Each fold doubles the layers. 3–5 folds (${L0 * 8}–${L0 * 32} layers) gives a bold pattern; more makes it finer.`);
  enableDone(sh);
  pads.style.visibility = "hidden";
  draw();
  // Gestures on the canvas
  let sx = 0, sy = 0;
  cv.addEventListener("pointerdown", (e) => {
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left;
    cv.setPointerCapture(e.pointerId);
    dragging = true; sx = e.clientX; sy = e.clientY;
    if (phase === "cut") {
      cutX = clamp((px - 16) / (w - 32), 0.2, 0.8);
      c.stage.sparks(18, undefined, 0.6); c.buzz(25);
      setPhase("fold"); dragX = 0; dragY = 0; draw();
      dragging = false;
    }
  });
  cv.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    if (phase === "draw") { lenK = clamp(1 + (e.clientX - sx) / ((w - 32) / 2), 1, 2.1); if (Math.random() < 0.15) c.stage.sparks(3, undefined, 0.5); draw(); }
    if (phase === "fold") {
      // The cut half follows the finger; drop it on the left half.
      dragX = e.clientX - sx;
      dragY = e.clientY - sy;
      draw();
    }
  });
  cv.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    if (phase === "draw" && lenK >= 1.9) { setPhase("cut"); c.buzz(10); draw(); }
    else if (phase === "draw") { coach(sh, `Not long enough yet — drag it all the way to the line.`); }
    if (phase === "fold") {
      const full = w - 32;
      const lw = full * cutX;
      if (Math.abs(dragX) < 12 && Math.abs(dragY) < 12) return; // a tap, not a drag
      // Where the folded half landed relative to the left half (0 px = flush).
      landedPx = lw + 10 + dragX;
      const alignment = clamp(1 - (Math.abs(landedPx) / Math.max(40, lw)) * 2.5);
      folds.push({ alignment: Math.round(alignment * 100) / 100, tempC: 0, cutOffset: Math.round((cutX - 0.5) * 100) / 100 });
      c.buzz(alignment > 0.85 ? 15 : 40);
      c.stage.shake(0.02);
      coach(sh, alignment > 0.85 ? `Square fold.` : alignment > 0.6 ? `A bit off — the edges overhang.` : `Way off square — a big lip hangs over.`);
      setTimeout(() => { setPhase("weld"); weldHits = 0; weldT = 0; draw(); }, 600);
    }
  });
  hold(sh.q("#padHeat"), () => (heating = true), () => (heating = false));
  tap(sh.q("#padStrike"), () => {
    if (phase !== "weld" || heating) return;
    weldHits++; weldT += T;
    c.stage.sparks(T >= lo ? 26 : 6, undefined, T >= lo ? 1 : 0.4); c.stage.shake(0.015); c.buzz(T >= lo ? 14 : 30);
    T = Math.max(20, T - 8);
    if (weldHits >= 3) {
      folds[folds.length - 1].tempC = Math.round(weldT / weldHits);
      layers *= 2; fold++;
      if (fold >= want) { phase = "count"; progress(sh, 1, `${layers} layers`); coach(sh, `<b>${want} folds done — ${layers} layers.</b> Tap Done.`); enableDone(sh); pads.style.visibility = "hidden"; lenK = 1; draw(); return; }
      lenK = 1; setPhase("draw"); draw();
    }
  });
  const stop = loop((dt) => {
    const g = dt * GAME_SPEED;
    T = heating ? E.heatInForge(T, thick, dt * HEAT_SPEED, 1400) : E.coolInAir(T, thick, g * 0.35);
    c.stage.setHeat(T, T);
    setT(T);
    if (phase === "weld") draw();
  });
  // First Done press = start folding; the last Done press = finished.
  await new Promise<void>((res) => {
    const btn = sh.q<HTMLButtonElement>("[data-a=done]");
    const onClick = () => {
      if (phase === "count" && fold === 0 && folds.length === 0) { btn.textContent = "Done"; enableDone(sh, false); setPhase("draw"); draw(); return; }
      btn.removeEventListener("click", onClick); res();
    };
    btn.addEventListener("click", onClick);
    sh.done.then(() => { if (sh.cancelled()) res(); });
  });
  stop(); sh.close(); c.stage.setHeat(20, 20);
  const doneFolds = folds.filter((f) => f.tempC > 0);
  if (sh.cancelled() || !doneFolds.length) return null;
  c.v.folds = doneFolds;
  c.v.times = doneFolds.length;
  c.v.pieces = 2;
  c.v.tempC = Math.round(doneFolds.reduce((a, f) => a + f.tempC, 0) / doneFolds.length / 5) * 5;
  const off = doneFolds.filter((f) => f.alignment < 0.85).length;
  return { summary: `Folded by hand ${doneFolds.length} times → ${layers} layers${off ? ` (${off} fold${off > 1 ? "s" : ""} landed off square)` : ", every fold square"}.` };
}

// ---------------------------------------------------------------------------
// Pattern: work the pattern into the hot bar (press marks or twist)
// ---------------------------------------------------------------------------
const TWISTS = ["twist", "turkish", "chevron"];
async function actPattern(c: ActCtx): Promise<ActResult> {
  const kinds = (Object.keys(E.PATTERNS) as E.PatternKind[]).filter((k) => !["mono", "mokume", "wootz", "canister"].includes(k));
  let kind = (c.v.kind as E.PatternKind) ?? "ladder";
  const lo = Math.max(c.forge.lo + 60, c.forge.hi - 200), hi = c.forge.hi - 20;
  const sh = shell({ title: "Pattern", coach: "", work: `<div class="seg scroll a-seg" id="aKinds">${kinds.map((k) => `<button class="chip${k === kind ? " on" : ""}" data-k="${k}">${esc(E.PATTERNS[k].name)}</button>`).join("")}</div><canvas class="a-canvas" id="aCv"></canvas>`,
    pads: heatPads(c, `<div class="pad ghost" id="aWorkHint"><span>WORK</span><small>on the bar above</small></div>`) });
  const setT = thermo(sh, 400, 1450, [{ lo, hi, label: "work" }]);
  const cv = sh.q<HTMLCanvasElement>("#aCv");
  const { x, w, h } = fitCanvas(cv);
  const cols = layerCols(c);
  const thick = BILLET_MM;
  let T = hi, heating = false, marks: { x: number; done: number }[] = [], turns = 0, angle = 0, workT = 0, workN = 0, pressMs: number[] = [];
  const target = () => (TWISTS.includes(kind) ? 6 : Math.round(clamp(Number(c.v.frequency) || 7, 3, 12)));
  const reset = () => {
    marks = Array.from({ length: TWISTS.includes(kind) ? 0 : target() }, (_, i) => ({ x: 0.08 + (0.84 * (i + 0.5)) / target(), done: 0 }));
    turns = 0; pressMs = [];
    coach(sh, TWISTS.includes(kind) ? `<b>${esc(E.PATTERNS[kind].name)}:</b> keep the bar at ${Math.round(lo)}–${Math.round(hi)} °C and draw circles on it to twist. ~${target()} turns.` : `<b>${esc(E.PATTERNS[kind].name)}:</b> keep it hot (${Math.round(lo)}–${Math.round(hi)} °C) and press each mark. Hold longer to press deeper.`);
  };
  const draw = () => {
    x.clearRect(0, 0, w, h);
    const by = h * 0.35, bh = h * 0.3;
    x.save();
    if (TWISTS.includes(kind)) {
      for (let i = 0; i < 60; i++) { x.fillStyle = cols[(i + Math.floor(angle * 3)) % cols.length]; x.save(); x.translate(10 + ((w - 20) * i) / 60, by); x.transform(1, 0, Math.sin(angle + i * 0.2) * 0.6, 1, 0, 0); x.fillRect(0, 0, (w - 20) / 60 + 1, bh); x.restore(); }
    } else {
      cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(10, by + (i * bh) / cols.length, w - 20, bh / cols.length + 0.5); });
      for (const m of marks) {
        x.beginPath(); x.arc(10 + m.x * (w - 20), by + bh / 2, 13, 0, Math.PI * 2);
        x.strokeStyle = m.done ? "#7fd17f" : "#fff"; x.lineWidth = 3; x.stroke();
        if (m.done) { x.fillStyle = `rgba(20,16,14,${0.3 + 0.5 * m.done})`; x.fill(); }
      }
    }
    x.restore();
    const k = TWISTS.includes(kind) ? turns / target() : marks.filter((m) => m.done).length / Math.max(1, marks.length);
    progress(sh, k, TWISTS.includes(kind) ? `${turns.toFixed(1)} turns` : `${marks.filter((m) => m.done).length}/${marks.length} marks`);
    if (k >= 1) enableDone(sh);
  };
  reset(); draw();
  sh.q("#aKinds").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-k]");
    if (!b) return;
    kind = b.dataset.k as E.PatternKind;
    sh.root.querySelectorAll("[data-k]").forEach((n) => n.classList.toggle("on", n === b));
    enableDone(sh, false); reset(); draw(); c.buzz(6);
  });
  let downAt = 0, lastA: number | null = null, active: { x: number; done: number } | null = null;
  const work = () => { workT += T; workN++; };
  cv.addEventListener("pointerdown", (e) => {
    cv.setPointerCapture(e.pointerId);
    const r = cv.getBoundingClientRect();
    const px = (e.clientX - r.left - 10) / (w - 20);
    downAt = performance.now();
    if (!TWISTS.includes(kind)) {
      active = marks.find((m) => !m.done && Math.abs(m.x - px) < 0.06) ?? null;
      if (active) { work(); c.stage.sparks(T > lo ? 12 : 3, undefined, 0.6); c.buzz(T > lo ? 12 : 30); }
    } else lastA = Math.atan2(e.clientY - r.top - h / 2, e.clientX - r.left - w / 2);
  });
  cv.addEventListener("pointermove", (e) => {
    if (!TWISTS.includes(kind) || lastA === null) return;
    const r = cv.getBoundingClientRect();
    const a = Math.atan2(e.clientY - r.top - h / 2, e.clientX - r.left - w / 2);
    let d = a - lastA;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    lastA = a;
    if (Math.abs(d) > 0.5) return;
    turns += Math.abs(d) / (2 * Math.PI);
    angle += d;
    if (Math.random() < 0.2) { work(); c.buzz(T > lo ? 5 : 20); }
    T = Math.max(20, T - Math.abs(d) * 6);
    draw();
  });
  cv.addEventListener("pointerup", () => {
    if (active) { const ms = performance.now() - downAt; pressMs.push(ms); active.done = clamp(ms / 700, 0.15, 1); T = Math.max(20, T - 10); active = null; draw(); }
    lastA = null;
  });
  hold(sh.q("#padHeat"), () => (heating = true), () => (heating = false));
  const stop = loop((dt) => {
    const g = dt * GAME_SPEED;
    T = heating ? E.heatInForge(T, thick, dt * HEAT_SPEED, 1400) : E.coolInAir(T, thick, g * 0.4);
    c.stage.setHeat(T, T); setT(T);
  });
  await sh.done;
  stop(); sh.close(); c.stage.setHeat(20, 20);
  if (sh.cancelled() || !workN) return null;
  c.v.kind = kind;
  c.v.tempC = Math.round(workT / workN / 5) * 5;
  if (TWISTS.includes(kind)) { c.v.frequency = Math.round(clamp(turns * 1.6, 2, 16)); c.v.amplitude = 0.7; }
  else { c.v.frequency = Math.round(clamp(marks.filter((m) => m.done).length, 2, 16)); c.v.amplitude = Math.round(clamp(pressMs.reduce((a, m) => a + m, 0) / Math.max(1, pressMs.length) / 700, 0.1, 1) * 20) / 20; }
  return { summary: `${E.PATTERNS[kind].name} worked in at about ${c.v.tempC} °C${TWISTS.includes(kind) ? ` (${turns.toFixed(1)} turns)` : ` (${c.v.frequency} marks)`}.` };
}

// ---------------------------------------------------------------------------
// Heat cycles in the fire: normalise, wootz cycling, anneal
// ---------------------------------------------------------------------------
async function actCycles(c: ActCtx, kind: "normalize" | "wootz" | "anneal"): Promise<ActResult> {
  const steel = c.edgeSteel;
  const normC = c.rec.normalizeC || 870;
  const main: Band = kind === "wootz" ? { lo: (c.v.tempC ?? 880) - 30, hi: (c.v.tempC ?? 880) + 30, label: "cycle" } : kind === "anneal" ? { lo: 730, hi: 790, label: "anneal" } : { lo: normC - 20, hi: normC + 40, label: "normalise" };
  const refine: Band | null = kind === "normalize" ? { lo: Math.max(700, normC - 130), hi: normC - 50, label: "refine", color: "#7fd17f" } : null;
  const coolTo = kind === "anneal" ? 0 : 560;
  const want = kind === "wootz" ? 8 : kind === "normalize" ? 3 : 1;
  const words: Record<string, string> = {
    normalize: `<b>Normalise:</b> heat into the white band, let it cool to black (below ${coolTo} °C), then do 1–2 cooler <b>refine</b> cycles in the green band. This evens out the grain after forging.`,
    wootz: `<b>Wootz cycling:</b> heat into the band and let it cool to black, ${want}× or so. Each cycle grows the carbide bands that make the pattern.`,
    anneal: `<b>Anneal:</b> heat into the band, then bury it in vermiculite to cool slowly. Soft steel is easier to grind and drill.`,
  };
  const sh = shell({ title: kind === "wootz" ? "Wootz cycling" : kind === "anneal" ? "Anneal" : "Normalise", coach: words[kind] + ` <small class="muted">${esc(steel.name)}</small>`, work: `<div class="a-cycles" id="aCyc"></div>`,
    pads: heatPads(c, kind === "anneal" ? `<button class="pad cold" id="padBury">${c.icon("snowflake-2", "ic big")}<span>BURY</span><small>slow cool</small></button>` : `<div class="pad ghost"><span>AIR COOL</span><small>let go of heat</small></div>`) });
  const setT = thermo(sh, 300, 1250, refine ? [main, refine] : [main]);
  const thick = thickOf(c);
  let T = 20, heating = false, peak = 0, armed = false;
  const cycles: number[] = [];
  const list = () => { sh.q("#aCyc").innerHTML = cycles.map((p, i) => `<span class="${p >= main.lo ? "hi" : "lo"}">${i + 1}: ${p} °C</span>`).join("") || `<span class="muted">No cycles yet</span>`; };
  list();
  hold(sh.q("#padHeat"), () => (heating = true), () => (heating = false));
  if (kind === "anneal") tap(sh.q("#padBury"), () => { if (peak > 600) { cycles.push(Math.round(peak)); list(); enableDone(sh); coach(sh, `Buried at ${Math.round(peak)} °C. It will cool overnight.`); c.buzz(20); T = 300; } });
  const stop = loop((dt) => {
    // Cycling is about peak temperatures, not minutes: run the clock faster so a
    // cycle takes seconds (heat ~6×, air cool ~12× real time) instead of half a minute.
    T = heating ? E.heatInForge(T, thick, dt * CYCLE_HEAT, 1300) : E.coolInAir(T, thick, dt * CYCLE_COOL);
    if (heating) { peak = Math.max(peak, T); armed = true; }
    if (kind !== "anneal" && armed && !heating && T < coolTo && peak > 650) {
      cycles.push(Math.round(peak)); peak = 0; armed = false; list(); c.buzz(15);
      if (cycles.length >= 1) enableDone(sh);
    }
    c.stage.setHeat(T, T); setT(T);
    progress(sh, cycles.length / want, `${cycles.length} cycle${cycles.length === 1 ? "" : "s"}`);
  });
  await sh.done;
  stop(); sh.close(); c.stage.setHeat(20, 20);
  if (sh.cancelled() || !cycles.length) return null;
  if (kind === "anneal") { c.v.tempC = cycles[0]; return { summary: `Annealed from ${cycles[0]} °C in vermiculite.` }; }
  if (kind === "wootz") { c.v.tempC = Math.round(cycles.reduce((a, p) => a + p, 0) / cycles.length / 5) * 5; c.v.cycles = cycles.length; return { summary: `Cycled ${cycles.length}× averaging ${c.v.tempC} °C.` }; }
  const hiC = cycles.filter((p) => p >= main.lo - 30);
  const loC = cycles.filter((p) => p < main.lo - 30);
  c.v.tempC = Math.round((hiC.length ? hiC : cycles).reduce((a, p) => a + p, 0) / (hiC.length || cycles.length) / 5) * 5;
  c.v.cycles = Math.max(1, Math.min(3, hiC.length || 1));
  c.v.refineCycles = Math.min(4, loC.length);
  return { summary: `Normalised ${c.v.cycles}× at ~${c.v.tempC} °C, ${c.v.refineCycles} refining cycle${c.v.refineCycles === 1 ? "" : "s"}.` };
}

// ---------------------------------------------------------------------------
// Kiln: harden (austenitise) or temper. Set the dial; the blade lags behind;
// soak counts while the blade is in the band.
// ---------------------------------------------------------------------------
async function actKiln(c: ActCtx, kind: "austenitize" | "temper"): Promise<ActResult> {
  const hard = kind === "austenitize";
  const target = hard ? (c.rec.austenitizeC || c.v.tempC || 815) : (c.rec.temperC || c.v.tempC || 200);
  const band: Band = hard ? { lo: target - 10, hi: target + 15, label: "harden" } : { lo: target - 12, hi: target + 12, label: "temper", color: E.heatColor(target, false) };
  const soakGoal = hard ? Math.max(1, c.rec.soakMin || 5) : 2; // min (harden) or h (temper)
  const clock = hard ? 60 : 1800; // game seconds per real second
  const tMin = hard ? 20 : 20, tMax = hard ? 1250 : 650;
  let atmo = (c.v.atmosphere as string) ?? "foil";
  const sh = shell({ title: hard ? "Harden" : "Temper", coach: hard
      ? `<b>Kiln to ${band.lo}–${band.hi} °C</b>, then soak <b>${soakGoal} min</b> in the band. Turn the dial; the blade takes a while to catch up. Too hot grows the grain.`
      : `<b>Temper at ${band.lo}–${band.hi} °C</b> for ~${soakGoal} h, then cool and do it again (2 cycles). Higher = tougher but softer.`,
    work: `${hard ? `<div class="seg a-seg" id="aAtmo">${[["oven", "Kiln"], ["foil", "Kiln + foil"], ["salt", "Salt pot"], ["open-forge", "Open forge"]].map(([k, n]) => `<button class="chip${k === atmo ? " on" : ""}" data-at="${k}">${n}</button>`).join("")}</div>
      <label class="a-check"><input type="checkbox" id="aClay" ${c.v.clay ? "checked" : ""}> Clay-coat the spine (hamon)</label>` : ""}
      <div class="a-dial"><small>Kiln dial</small><input type="range" id="aDial" min="${tMin}" max="${tMax}" step="5" value="${hard ? 20 : 20}"><b id="aDialV">off</b></div>
      <div class="a-row"><div class="a-big"><b id="aSoak">0</b><small>${hard ? "min" : "h"} in the band</small></div>${hard ? "" : `<div class="a-big"><b id="aCyc">0</b><small>cycles</small></div><button class="btn" id="aAgain">Cool &amp; again</button>`}</div>`,
    doneLabel: hard ? "Pull it out" : "Done" });
  const setT = thermo(sh, tMin, tMax, [band]);
  const thick = thickOf(c);
  let T = 20, dial = 20, soak = 0, sumT = 0, nT = 0;
  const cyclesH: number[] = [];
  const dialEl = sh.q<HTMLInputElement>("#aDial");
  dialEl.addEventListener("input", () => { dial = Number(dialEl.value); sh.q("#aDialV").textContent = dial > 25 ? `${dial} °C` : "off"; dialEl.style.setProperty("--p", ((dial - tMin) / (tMax - tMin)) * 100 + "%"); });
  sh.q("#aAtmo")?.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-at]"); if (!b) return; atmo = b.dataset.at!; sh.root.querySelectorAll("[data-at]").forEach((n) => n.classList.toggle("on", n === b)); c.buzz(6); });
  sh.q("#aAgain")?.addEventListener("click", () => { if (soak > 0.25) { cyclesH.push(soak); soak = 0; T = 40; c.buzz(12); sh.q("#aCyc").textContent = String(cyclesH.length); } });
  const stop = loop((dt) => {
    const g = dt * clock;
    // The blade approaches the kiln temperature (lag scales with thickness); open forge is hotter and uneven.
    const tau = (hard ? 90 : 300) * (thick / 6);
    const kilnT = atmo === "open-forge" ? dial + 40 * Math.sin(performance.now() / 700) : dial;
    T = kilnT + (T - kilnT) * Math.exp(-g / tau);
    if (T >= band.lo && T <= band.hi + 10) { soak += g / (hard ? 60 : 3600); }
    if (T > band.lo - 40) { sumT += T; nT++; }
    c.stage.setHeat(hard ? T : 20, hard ? T : 20);
    setT(T);
    sh.q("#aSoak").textContent = fmt(soak, hard ? 1 : 1);
    const k = hard ? soak / soakGoal : (cyclesH.length + Math.min(1, soak / soakGoal)) / 2;
    progress(sh, k, T < band.lo - 5 ? "heating" : T > band.hi + 10 ? "too hot!" : "soaking");
    if (hard ? soak >= 0.5 : soak >= 0.25 || cyclesH.length) enableDone(sh);
    if (T > band.hi + 25 && Math.random() < 0.02) coach(sh, `<b>Over temperature</b> — turn the dial down.`);
  });
  await sh.done;
  stop(); sh.close();
  if (sh.cancelled() || !nT) { c.stage.setHeat(20, 20); return null; }
  const avg = Math.round(sumT / nT / 5) * 5;
  if (hard) {
    c.v.tempC = avg; c.v.soakMin = Math.max(0, Math.round(soak)); c.v.atmosphere = atmo;
    c.v.clay = (sh.root.querySelector("#aClay") as HTMLInputElement | null)?.checked ?? c.v.clay;
    c.stage.setHeat(avg, avg);
    return { summary: `Held ${soak.toFixed(1)} min around ${avg} °C (${atmo.replace("-", " ")}).` };
  }
  if (soak > 0.25) cyclesH.push(soak);
  c.v.tempC = avg; c.v.cycles = Math.max(1, Math.min(4, cyclesH.length)); c.v.hours = Math.round((cyclesH.reduce((a, h) => a + h, 0) / cyclesH.length) * 2) / 2 || 0.5;
  c.stage.setHeat(20, 20);
  return { summary: `Tempered ${c.v.cycles}× at ~${avg} °C, ${c.v.hours} h each.` };
}

// ---------------------------------------------------------------------------
// Stroke pad: drag along the pad holding the finger in the angle band
// ---------------------------------------------------------------------------
interface Stroke { quality: number; err: number; speed: number }
function strokePad(cv: HTMLCanvasElement, opts: { band: number; onStroke: (s: Stroke) => void; label: string; drawBg?: (x: CanvasRenderingContext2D, w: number, h: number) => void }) {
  const { x, w, h } = fitCanvas(cv);
  const yc = h * 0.5, half = (h * opts.band) / 2;
  let pts: { x: number; y: number; t: number }[] = [];
  const draw = (cur?: { x: number; y: number }) => {
    x.clearRect(0, 0, w, h);
    opts.drawBg?.(x, w, h);
    x.fillStyle = "#5fb36a33"; x.fillRect(0, yc - half, w, half * 2);
    x.strokeStyle = "#5fb36a"; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(0, yc - half); x.lineTo(w, yc - half); x.moveTo(0, yc + half); x.lineTo(w, yc + half); x.stroke(); x.setLineDash([]);
    x.fillStyle = "#cfe9d2"; x.font = "12px Barlow, sans-serif"; x.fillText(opts.label, 8, yc - half - 6);
    if (pts.length > 1) {
      x.lineWidth = 4; x.lineCap = "round";
      for (let i = 1; i < pts.length; i++) { const ok = Math.abs(pts[i].y - yc) <= half; x.strokeStyle = ok ? "#9fe39f" : "#ff7a5a"; x.beginPath(); x.moveTo(pts[i - 1].x, pts[i - 1].y); x.lineTo(pts[i].x, pts[i].y); x.stroke(); }
    }
    if (cur) { x.fillStyle = "#fff"; x.beginPath(); x.arc(cur.x, cur.y, 10, 0, Math.PI * 2); x.fill(); }
  };
  draw();
  const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pts = [pos(e)]; draw(pts[0]); });
  cv.addEventListener("pointermove", (e) => { if (!pts.length) return; pts.push(pos(e)); draw(pts[pts.length - 1]); });
  cv.addEventListener("pointerup", () => {
    if (pts.length < 3) { pts = []; draw(); return; }
    const span = Math.abs(pts[pts.length - 1].x - pts[0].x);
    if (span > w * 0.55) {
      const inside = pts.filter((p) => Math.abs(p.y - yc) <= half).length / pts.length;
      const err = pts.reduce((a, p) => a + (p.y - yc), 0) / pts.length / (h / 2); // −1 (steeper) … +1 (flatter)
      const dur = (pts[pts.length - 1].t - pts[0].t) / 1000;
      opts.onStroke({ quality: inside, err, speed: clamp(span / w / Math.max(0.08, dur) / 3) });
    }
    setTimeout(() => { pts = []; draw(); }, 140);
  });
  return { redraw: () => draw() };
}

// ---------------------------------------------------------------------------
// Grinding: rough (before heat treat) and final (after). Grind both sides
// evenly at the angle; on the final grind, don't let the edge overheat.
// ---------------------------------------------------------------------------
async function actGrind(c: ActCtx, final: boolean): Promise<ActResult> {
  const bt = c.bladeType;
  const startEdge = final ? (c.blade.geometry.behindEdgeMm ?? 1.2) : (c.blade.geometry.behindEdgeMm ?? 2);
  const targetEdge = final ? (c.v.behindEdgeMm ?? bt.behindEdgeMm) : (c.v.behindEdgeMm ?? 1.2);
  const need = 6; // good passes per side
  let grind = (c.v.grind as string) ?? bt.grind;
  const sh = shell({ title: final ? "Final grind" : "Rough grind", unit: final ? "°C edge" : "passes", coach: final
      ? `<b>Grind to the line, both sides.</b> Swipe across the belt keeping your finger in the green band (${Math.round(c.v.edgeAngle ?? bt.edgeAngle)}° edge). Flip often. <b>Dunk</b> before the edge colours — hardened steel burns above ~200 °C.`
      : `<b>Grind the bevels in.</b> Swipe across the belt inside the green band, ${need} passes a side. Flip to keep the bevels even.`,
    work: `${final ? `<div class="seg scroll a-seg" id="aGrind">${[["flat", "Flat"], ["full-flat", "Full flat"], ["hollow", "Hollow"], ["convex", "Convex"], ["scandi", "Scandi"], ["chisel", "Chisel"], ["sabre", "Sabre"]].map(([k, n]) => `<button class="chip${k === grind ? " on" : ""}" data-gr="${k}">${n}</button>`).join("")}</div>` : ""}
      <div class="a-sides"><div id="aL"><small>Side A</small><div class="bar"><i></i></div></div><button class="btn" id="aFlip">${c.icon("cycle")} Flip</button><div id="aR"><small>Side B</small><div class="bar"><i></i></div></div></div>
      <canvas class="a-canvas" id="aCv"></canvas>
      ${final ? `<button class="btn cold wide" id="aDunk">${c.icon("water-splash")} Dunk in water</button>` : ""}` });
  let side = 0, edgeT = 25, maxT = 25, dunks = 0;
  const passes = [0, 0], quals: number[] = [], errs: number[] = [], speeds: number[] = [];
  const upd = () => {
    (sh.q("#aL .bar i") as HTMLElement).style.width = (clamp(passes[0] / need) * 100) + "%";
    (sh.q("#aR .bar i") as HTMLElement).style.width = (clamp(passes[1] / need) * 100) + "%";
    sh.q("#aL").classList.toggle("on", side === 0); sh.q("#aR").classList.toggle("on", side === 1);
    progress(sh, (Math.min(need, passes[0]) + Math.min(need, passes[1])) / (2 * need), `A ${passes[0]} · B ${passes[1]}`);
    if (!final) { sh.q("#aT").textContent = String(passes[0] + passes[1]); sh.q("#aN").textContent = `side ${side ? "B" : "A"}`; }
    if (passes[0] + passes[1] >= 2) enableDone(sh);
  };
  const pad = strokePad(sh.q<HTMLCanvasElement>("#aCv"), { band: 0.3, label: `${Math.round((c.v.edgeAngle ?? bt.edgeAngle) / 2)}° a side`, onStroke: (s) => {
    passes[side]++; quals.push(s.quality); errs.push(s.err); speeds.push(s.speed);
    c.stage.sparks(Math.round(10 + 30 * s.speed), undefined, 0.8); c.buzz(s.quality > 0.7 ? 8 : 25);
    if (final) { edgeT += 35 + 120 * s.speed * (0.6 + 0.4 * (1 - s.quality)); maxT = Math.max(maxT, edgeT); }
    if (s.quality < 0.6) coach(sh, `That pass wandered off the angle — keep inside the green band.`);
    upd();
  } });
  sh.q("#aFlip").addEventListener("click", () => { side = 1 - side; c.buzz(8); upd(); });
  sh.q("#aDunk")?.addEventListener("click", () => { edgeT = 25; dunks++; c.stage.steam(18, -0.3); c.buzz(15); });
  sh.q("#aGrind")?.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-gr]"); if (!b) return; grind = b.dataset.gr!; sh.root.querySelectorAll("[data-gr]").forEach((n) => n.classList.toggle("on", n === b)); c.buzz(6); });
  void pad;
  const stop = loop((dt) => {
    if (!final) return;
    edgeT = 25 + (edgeT - 25) * Math.exp(-dt / 6);
    sh.q("#aT").textContent = fmt(edgeT);
    sh.q("#aT").style.color = edgeT > 200 ? E.heatColor(edgeT, false) : "";
    sh.q("#aN").textContent = edgeT > 300 ? "blue — burnt!" : edgeT > 200 ? "straw — dunk!" : "cool";
    c.stage.setHeat(25, Math.max(25, edgeT));
  });
  upd();
  await sh.done;
  stop(); sh.close(); c.stage.setHeat(20, 20);
  const total = passes[0] + passes[1];
  if (sh.cancelled() || !total) return null;
  const q = quals.reduce((a, x) => a + x, 0) / quals.length;
  const balance = 1 - Math.abs(passes[0] - passes[1]) / Math.max(1, Math.max(passes[0], passes[1]));
  const done = Math.min(passes[0], passes[1]) / need;
  const edge = Math.max(final ? 0.05 : 0.2, startEdge - (startEdge - targetEdge) * Math.min(1.3, done));
  const meanErr = errs.reduce((a, x) => a + x, 0) / errs.length;
  if (!final) {
    c.v.removalMm = Math.round(clamp(total * 0.06, 0, 1.5) * 20) / 20;
    c.v.behindEdgeMm = Math.round(edge * 10) / 10;
    c.v.symmetry = Math.round(clamp(0.55 * balance + 0.45 * q) * 20) / 20;
    c.v.plungeRadiusMm = Math.round((1 + 3 * q) * 10) / 10;
    return { summary: `Rough ground ${passes[0]} + ${passes[1]} passes, ${Math.round(q * 100)}% on angle.` };
  }
  c.v.behindEdgeMm = Math.round(edge * 100) / 100;
  c.v.edgeAngle = Math.round((c.v.edgeAngle ?? bt.edgeAngle) * (1 - 0.25 * meanErr));
  c.v.grind = grind;
  c.v.coolant = maxT > 260 ? "none" : dunks ? "dunk" : "wet";
  c.v.aggression = Math.round(clamp(speeds.reduce((a, x) => a + x, 0) / speeds.length) * 20) / 20;
  return { summary: `Final ground ${passes[0]} + ${passes[1]} passes (${grind}), dunked ${dunks}×, hottest edge ~${Math.round(maxT)} °C.` };
}

// ---------------------------------------------------------------------------
// Cryo: lower it into the bath
// ---------------------------------------------------------------------------
async function actCryo(c: ActCtx): Promise<ActResult> {
  let bath = String(c.v.tempC ?? "-78");
  const sh = shell({ title: "Cryo", coach: `<b>Deep cold turns leftover austenite to martensite.</b> Do it soon after the quench. Pick a bath, then hold LOWER until it's fully under.`,
    work: `<div class="seg a-seg" id="aBath">${[["-78", "Dry ice −78 °C"], ["-196", "Liquid nitrogen −196 °C"]].map(([k, n]) => `<button class="chip${k === bath ? " on" : ""}" data-b="${k}">${n}</button>`).join("")}</div>`,
    pads: `<div class="g-pads a-pads one"><button class="pad cold" id="aLower">${c.icon("snowflake-2", "ic big")}<span>LOWER</span><small>hold</small></button></div>` });
  sh.q("#aBath").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-b]"); if (!b) return; bath = b.dataset.b!; sh.root.querySelectorAll("[data-b]").forEach((n) => n.classList.toggle("on", n === b)); });
  let k = 0, down = false;
  hold(sh.q("#aLower"), () => (down = true), () => (down = false));
  const stop = loop((dt) => {
    if (k < 1) k = clamp(k + (down ? dt / 1.5 : -dt / 3)); // once fully under it stays under
    c.stage.setDunk(k * 0.8);
    if (down && Math.random() < 0.4) c.stage.steam(2, -0.6);
    const T = 20 + (Number(bath) - 20) * k;
    sh.q("#aT").textContent = fmt(T);
    progress(sh, k, k >= 1 ? "under" : "lowering");
    if (k >= 1) enableDone(sh);
  });
  await sh.done;
  stop(); sh.close(); c.stage.setDunk(0);
  if (sh.cancelled() || k < 1) return null;
  c.v.tempC = bath; c.v.delayHours = 0;
  return { summary: `Into ${bath === "-196" ? "liquid nitrogen" : "dry ice"} straight after the quench.` };
}

// ---------------------------------------------------------------------------
// Etch & colour: dip and watch the pattern come up, then rinse
// ---------------------------------------------------------------------------
async function actFinish(c: ActCtx): Promise<ActResult> {
  let etchant = (c.v.etchant as string) === "none" ? "ferric-chloride" : (c.v.etchant as string) ?? "ferric-chloride";
  const rate: Record<string, number> = { "ferric-chloride": 0.09, coffee: 0.03, muriatic: 0.15 };
  const sh = shell({ title: "Etch & colour", unit: "% etched", coach: `<b>Dip to bring the pattern up.</b> Hold DIP; pull out when the contrast sits in the green zone. Too long pits the surface and dulls the edge.`,
    work: `<div class="seg a-seg" id="aEt">${[["ferric-chloride", "Ferric chloride"], ["coffee", "Coffee"], ["muriatic", "Muriatic"], ["none", "Polish only"]].map(([k, n]) => `<button class="chip${k === etchant ? " on" : ""}" data-e="${k}">${n}</button>`).join("")}</div>
      <canvas class="a-canvas short" id="aCv"></canvas>
      <div class="seg a-seg" id="aCol"><small class="muted">Heat colour:</small>${[[0, "None"], [230, "Straw"], [270, "Bronze"], [300, "Blue"]].map(([t, n]) => `<button class="chip${t === 0 ? " on" : ""}" data-hc="${t}">${n}</button>`).join("")}${c.blade.construction === "mokume" ? `<button class="chip" data-pt="1">Patina</button>` : ""}</div>`,
    pads: `<div class="g-pads a-pads one"><button class="pad cold" id="aDip">${c.icon("fizzing-flask", "ic big")}<span>DIP</span><small>hold</small></button></div>` });
  const cv = sh.q<HTMLCanvasElement>("#aCv");
  const { x, w, h } = fitCanvas(cv);
  const cols = layerCols(c);
  let depth = 0, dipping = false, hc = 0, patina = false;
  const draw = () => {
    x.clearRect(0, 0, w, h);
    const n = Math.min(40, E.totalLayers(c.blade));
    for (let i = 0; i < 120; i++) {
      const id = Math.floor((i / 120) * n + Math.sin(i * 0.3) * 2);
      const col = cols[((id % cols.length) + cols.length) % cols.length];
      x.fillStyle = "#c9ccd0"; x.fillRect((w * i) / 120, 0, w / 120 + 1, h);
      x.globalAlpha = clamp(depth * 1.2); x.fillStyle = col; x.fillRect((w * i) / 120, 0, w / 120 + 1, h); x.globalAlpha = 1;
    }
    // target zone marker
    x.fillStyle = "#000a"; x.fillRect(0, h - 14, w, 14);
    x.fillStyle = "#5fb36a"; x.fillRect(w * 0.5, h - 12, w * 0.3, 10);
    x.fillStyle = "#fff"; x.fillRect(w * clamp(depth) - 2, h - 16, 4, 16);
  };
  draw();
  sh.q("#aEt").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-e]"); if (!b) return; etchant = b.dataset.e!; sh.root.querySelectorAll("[data-e]").forEach((n) => n.classList.toggle("on", n === b)); if (etchant === "none") enableDone(sh); });
  sh.q("#aCol").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-hc],[data-pt]");
    if (!b) return;
    if (b.dataset.pt) { patina = !patina; b.classList.toggle("on", patina); return; }
    hc = Number(b.dataset.hc); sh.root.querySelectorAll("[data-hc]").forEach((n) => n.classList.toggle("on", n === b));
  });
  hold(sh.q("#aDip"), () => (dipping = true), () => (dipping = false));
  const stop = loop((dt) => {
    if (dipping && etchant !== "none") { depth = clamp(depth + dt * (rate[etchant] ?? 0.08)); c.stage.setDunk(0.35); if (Math.random() < 0.2) c.stage.steam(1, -0.6); }
    else c.stage.setDunk(0);
    sh.q("#aT").textContent = fmt(depth * 100);
    sh.q("#aN").textContent = depth > 0.85 ? "over-etched" : depth >= 0.5 ? "good contrast" : depth > 0.15 ? "coming up" : "bright";
    progress(sh, depth / 0.65);
    if (depth > 0.1) enableDone(sh);
    draw();
  });
  await sh.done;
  stop(); sh.close(); c.stage.setDunk(0);
  if (sh.cancelled()) return null;
  Object.assign(c.v, { etchant: depth > 0.02 ? etchant : "none", etchDepth: Math.round(depth * 100) / 100, heatColorC: hc, anodizeV: 0, patina, kurouchi: false });
  return { summary: depth > 0.02 ? `Etched in ${etchant.replace("-", " ")} to ${Math.round(depth * 100)}%${hc ? `, heat-coloured at ${hc} °C` : ""}.` : `Polished${hc ? `, heat-coloured at ${hc} °C` : ""}.` };
}

// ---------------------------------------------------------------------------
// Sharpen: work up the stones at a steady angle, then strop
// ---------------------------------------------------------------------------
async function actSharpen(c: ActCtx): Promise<ActResult> {
  const stones = [400, 1000, 3000, 6000];
  const per = 8;
  let si = 0, strokes = 0, strop = 0;
  const quals: number[] = [];
  const done: number[] = [];
  const half = Math.round((c.blade.geometry.edgeAngle ?? c.bladeType.edgeAngle) / 2);
  const sh = shell({ title: "Sharpen", unit: "grit", coach: `<b>Hold ${half}° a side.</b> Swipe across the stone inside the green band. ${per} strokes on each stone, coarse to fine, then strop.`,
    work: `<div class="seg a-seg" id="aSt">${stones.map((g, i) => `<button class="chip${i === 0 ? " on" : ""}" data-st="${i}">${g}</button>`).join("")}<button class="chip" data-st="strop">Strop</button></div><canvas class="a-canvas" id="aCv"></canvas>` });
  const upd = () => {
    sh.q("#aT").textContent = si < stones.length ? String(stones[si]) : "strop";
    sh.q("#aN").textContent = `${strokes}/${per} strokes`;
    progress(sh, (done.length + strokes / per) / (stones.length + 1), `${Math.round((quals.reduce((a, q) => a + q, 0) / Math.max(1, quals.length)) * 100)}% on angle`);
    sh.root.querySelectorAll("[data-st]").forEach((n) => { const k = (n as HTMLElement).dataset.st!; n.classList.toggle("on", k === String(si) || (k === "strop" && si >= stones.length)); n.classList.toggle("ok", done.includes(Number(k)) || (k === "strop" && strop >= 4)); });
    if (done.length) enableDone(sh);
  };
  strokePad(sh.q<HTMLCanvasElement>("#aCv"), { band: 0.26, label: `${half}°`, drawBg: (x, w, h) => { x.fillStyle = si >= stones.length ? "#5a3a22" : ["#6b6f73", "#8a8f94", "#b9bdc1", "#d9dcdf"][si]; x.fillRect(0, h * 0.1, w, h * 0.8); }, onStroke: (s) => {
    c.buzz(s.quality > 0.7 ? 6 : 20);
    if (si >= stones.length) { strop++; upd(); return; }
    quals.push(s.quality); strokes++;
    if (strokes >= per) { done.push(si); strokes = 0; si++; c.buzz(20); }
    upd();
  } });
  sh.q("#aSt").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-st]"); if (!b) return; const k = b.dataset.st!; si = k === "strop" ? stones.length : Number(k); strokes = 0; upd(); });
  upd();
  await sh.done;
  sh.close();
  if (sh.cancelled() || !done.length) return null;
  const q = quals.reduce((a, x) => a + x, 0) / quals.length;
  const grit = stones[Math.max(...done)];
  Object.assign(c.v, { grit: String(grit), strop: strop >= 4, consistency: Math.round(clamp(0.3 + 0.7 * q) * 20) / 20 });
  return { summary: `Honed to ${grit} grit, ${Math.round(q * 100)}% of strokes on angle${strop >= 4 ? ", stropped" : ""}.` };
}

/** Run the hands-on action for a step. Steps handled elsewhere (shape, quench) return undefined. */
export function runAction(id: string, c: ActCtx): Promise<ActResult> | undefined {
  switch (id) {
    case "prep": return actPrep(c);
    case "forge-weld": return actWeld(c);
    case "restack": return actFold(c);
    case "pattern": return actPattern(c);
    case "wootz": return actCycles(c, "wootz");
    case "normalize": return actCycles(c, "normalize");
    case "anneal": return actCycles(c, "anneal");
    case "rough-grind": return actGrind(c, false);
    case "austenitize": return actKiln(c, "austenitize");
    case "temper": return actKiln(c, "temper");
    case "cryo": return actCryo(c);
    case "final-grind": return actGrind(c, true);
    case "finish": return actFinish(c);
    case "sharpen": return actSharpen(c);
    default: return undefined;
  }
}

/** Plain-language coaching for each step (newbie friendly). */
export const LEARN: Record<string, { what: string; why: string }> = {
  prep: { what: "Clean the layers and protect them from air.", why: "Oxide on the faces stops them welding into one piece." },
  "forge-weld": { what: "Heat the stack to welding heat and hammer it solid.", why: "The layers fuse only in a narrow, very hot window." },
  restack: { what: "Draw the billet out, cut it, fold it over and weld it again.", why: "Each fold doubles the layers. Sloppy folds trap scale and step the pattern." },
  pattern: { what: "Press, twist or cut the bar to shape the pattern.", why: "The layers you've built only show a pattern once they're disturbed." },
  wootz: { what: "Cycle the crucible steel hot and cold.", why: "Cycling grows the carbide bands that make the wootz pattern." },
  shape: { what: "Hammer the bar into a blade, heat after heat.", why: "Steel moves when it glows. Hammering it too cold cracks it." },
  normalize: { what: "Heat it and let it cool in air, a few times.", why: "Forging leaves stress and coarse grain. Normalising resets both." },
  anneal: { what: "Heat it, then cool it very slowly.", why: "Fully soft steel is easier to grind, file and drill." },
  "rough-grind": { what: "Grind the bevels in before hardening.", why: "Even bevels now mean even hardening and less warping." },
  austenitize: { what: "Heat to hardening temperature and hold.", why: "The steel's structure has to change before the quench can harden it." },
  quench: { what: "Plunge it into the quenchant.", why: "Fast cooling locks in hardness. Too fast cracks it, too slow leaves it soft." },
  cryo: { what: "Chill it deep below freezing.", why: "This finishes the hardening in high-alloy steels." },
  temper: { what: "Bake it gently, twice.", why: "Fresh-quenched steel is glass-hard and brittle. Tempering trades a little hardness for toughness." },
  "final-grind": { what: "Grind to final thickness behind the edge.", why: "A thinner edge cuts better. Overheating it now softens the steel." },
  finish: { what: "Etch to bring up the pattern, or polish.", why: "Acid darkens each steel differently, so the layers show." },
  sharpen: { what: "Hone the edge on stones, coarse to fine.", why: "A steady angle makes a crisp edge. Rocking rounds it over." },
};
