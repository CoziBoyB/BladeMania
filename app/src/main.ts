// BladeMania mobile — touch UI over the engine and the rendered stage.
// Forge (step wizard + hammer and quench mini-games), Lab (combo analysis,
// crucible smelting, alloy inventor), Test Grounds, and the Combo Book.

import * as E from "../../src/engine/index.js";
import { HANDLES } from "./textures.js";
import { Stage, vibrate, type BackdropEnv, type BladeView, type LockMode } from "./scene.js";
import { LEARN, runAction, type ActCtx } from "./actions.js";
import { drawQuenchChart } from "./chart.js";
import { ICONS } from "./icons.gen.js";
import type { Zone as OldZone } from "./dummy.js";

// ---------------------------------------------------------------------------
// Tiny DOM helpers
// ---------------------------------------------------------------------------
const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : "–");
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const icon = (name: string, cls = "ic") => {
  const body = ICONS[name] ?? ICONS["anvil-impact"];
  return `<svg class="${cls}" viewBox="0 0 512 512" aria-hidden="true">${body}</svg>`;
};
const range = (lo: number, hi: number) => `${fmt(lo)}–${fmt(hi)}`;

function toast(msg: string) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout((toast as any).h);
  (toast as any).h = setTimeout(() => t.classList.remove("on"), 2200);
}

// ---------------------------------------------------------------------------
// Save game
// ---------------------------------------------------------------------------
interface BookEntry { name: string; rarity: E.Rarity; ids: string[]; best: number; forged: number; scouted: boolean }
interface Save {
  v: 1;
  forged: number;
  rep: number;
  combos: Record<string, BookEntry>;
  alloys: E.Material[];
  haptics: boolean;
  quality: number;
  smelts: number;
  display: Display;
}
interface Display { ui: "standard" | "high" | "soft"; contrast: number; bright: number; bg: BackdropEnv; blur: number; lock: LockMode }
const SAVE_KEY = "bm:save";
const save: Save = (() => {
  const blank: Save = { v: 1, forged: 0, rep: 0, combos: {}, alloys: [], haptics: true, quality: 1, smelts: 0, display: { ui: "standard", contrast: 1, bright: 1, bg: "auto", blur: 0.55, lock: "off" } };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null");
    if (s && s.v === 1) return { ...blank, ...s, display: { ...blank.display, ...(s.display ?? {}) } };
  } catch { /* fresh */ }
  return blank;
})();
for (const m of save.alloys) { try { E.registerMaterial(m); } catch { /* duplicate */ } }
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));
const skill = () => clamp(0.45 + 0.06 * Math.sqrt(save.forged) + save.rep / 20000, 0.45, 0.97);
const rankName = () => (["Apprentice", "Striker", "Journeyman", "Smith", "Master Smith", "Legend"])[Math.min(5, Math.floor(Math.sqrt(save.rep / 150)))];

function book(ids: string[], forged: boolean, score = 0) {
  const a = E.analyzeCombo(ids);
  const e = save.combos[a.key] ?? { name: a.name, rarity: a.rarity, ids: a.ids, best: 0, forged: 0, scouted: true };
  const isNew = !save.combos[a.key];
  if (forged) e.forged++;
  e.best = Math.max(e.best, score);
  save.combos[a.key] = e;
  persist();
  return { entry: e, isNew, analysis: a };
}

// ---------------------------------------------------------------------------
// Forge state & steps (field definitions mirror the engine playground)
// ---------------------------------------------------------------------------
type Field =
  | { key: string; label: string; type: "range"; min: number; max: number; step: number; unit?: string; color?: "heat" | "temper" }
  | { key: string; label: string; type: "select"; options: [string, string][] }
  | { key: string; label: string; type: "check" };
interface StepDef { id: string; title: string; icon: string; on: boolean; optional?: boolean; fields: Field[]; v: Record<string, any>; show?: () => boolean; tip?: () => string; game?: "hammer" | "quench" }

const F = {
  bladeType: "chefs",
  construction: "pattern-welded" as E.Construction,
  body: [{ materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }] as E.StackItem[],
  core: [{ materialId: "white2", weight: 1 }] as E.StackItem[],
  step: 0,
  heatLog: null as null | { peakC: number; strikeC: number }[],
  quenchByHand: false,
  blade: null as E.Blade | null,
  session: null as E.Session | null,
  wood: "walnut",
};
const cored = () => F.construction === "san-mai" || F.construction === "warikomi";
const multi = () => F.construction !== "mono" && F.construction !== "wootz";
const QUENCH_OPTS = Object.entries(E.QUENCH_MEDIA).map(([k, v]) => [k, v.name] as [string, string]);
const PATTERN_OPTS = (Object.keys(E.PATTERNS) as E.PatternKind[]).filter((k) => !["mono", "mokume", "wootz", "canister"].includes(k)).map((k) => [k, E.PATTERNS[k].name] as [string, string]);

const STEPS: StepDef[] = [
  { id: "prep", title: "Prep & flux", icon: "chemical-drop", on: true, v: { cleanliness: 0.9, atmosphere: "flux" }, fields: [
    { key: "cleanliness", label: "Surface cleanliness", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "atmosphere", label: "Protection", type: "select", options: [["open", "None"], ["flux", "Borax flux"], ["canister", "Sealed canister"], ["inert", "Inert gas"]] },
  ] },
  { id: "forge-weld", title: "Forge weld", icon: "anvil-impact", on: true, show: multi, v: { tempC: 1260, seconds: 40, pressure: 0.7 }, fields: [
    { key: "tempC", label: "Welding heat", type: "range", min: 700, max: 1450, step: 5, unit: "°C", color: "heat" },
    { key: "seconds", label: "Time at heat", type: "range", min: 5, max: 3600, step: 5, unit: "s" },
    { key: "pressure", label: "Hammer → press", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "restack", title: "Cut & restack", icon: "stack", on: true, show: multi, v: { pieces: 4, times: 3, tempC: 1250, seconds: 30, pressure: 0.7 }, fields: [
    { key: "pieces", label: "Pieces per restack", type: "range", min: 2, max: 8, step: 1 },
    { key: "times", label: "Restacks", type: "range", min: 1, max: 6, step: 1 },
    { key: "tempC", label: "Welding heat", type: "range", min: 700, max: 1450, step: 5, unit: "°C", color: "heat" },
    { key: "seconds", label: "Time at heat", type: "range", min: 5, max: 600, step: 5, unit: "s" },
    { key: "pressure", label: "Hammer → press", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "pattern", title: "Pattern", icon: "spiral-bloom", on: true, show: () => F.construction === "pattern-welded" || cored(), v: { kind: "ladder", tempC: 1150, frequency: 7, amplitude: 0.6 }, fields: [
    { key: "kind", label: "Pattern", type: "select", options: PATTERN_OPTS },
    { key: "tempC", label: "Working heat", type: "range", min: 700, max: 1350, step: 5, unit: "°C", color: "heat" },
    { key: "frequency", label: "Feature density", type: "range", min: 2, max: 16, step: 1 },
    { key: "amplitude", label: "Depth", type: "range", min: 0.1, max: 1, step: 0.05 },
  ] },
  { id: "wootz", title: "Wootz cycling", icon: "cauldron", on: true, show: () => F.construction === "wootz", v: { tempC: 880, cycles: 8 }, fields: [
    { key: "tempC", label: "Cycle heat", type: "range", min: 700, max: 1100, step: 5, unit: "°C", color: "heat" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 12, step: 1 },
  ] },
  { id: "shape", title: "Forge to shape", icon: "flat-hammer", game: "hammer", on: true, v: { tempC: 1100, finishTempC: 870, heats: 6, forgedEdgeMm: 1.5 }, fields: [
    { key: "tempC", label: "Forging heat", type: "range", min: 600, max: 1350, step: 5, unit: "°C", color: "heat" },
    { key: "finishTempC", label: "Finishing heat", type: "range", min: 600, max: 1200, step: 5, unit: "°C", color: "heat" },
    { key: "heats", label: "Heats", type: "range", min: 1, max: 20, step: 1 },
    { key: "forgedEdgeMm", label: "Edge left by forging", type: "range", min: 0.3, max: 3, step: 0.1, unit: "mm" },
  ] },
  { id: "normalize", title: "Normalise", icon: "fire-bowl", on: true, optional: true, v: { tempC: 870, cycles: 1, refineCycles: 2 }, fields: [
    { key: "tempC", label: "Normalising heat", type: "range", min: 700, max: 1100, step: 5, unit: "°C", color: "heat" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 3, step: 1 },
    { key: "refineCycles", label: "Grain-refining cycles", type: "range", min: 0, max: 4, step: 1 },
  ] },
  { id: "anneal", title: "Anneal", icon: "thermometer-cold", on: false, optional: true, v: { tempC: 760 }, fields: [{ key: "tempC", label: "Annealing heat", type: "range", min: 600, max: 900, step: 5, unit: "°C", color: "heat" }] },
  { id: "rough-grind", title: "Rough grind", icon: "stone-wheel", on: true, optional: true, v: { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 0.9, plungeRadiusMm: 3 }, fields: [
    { key: "removalMm", label: "Removed per side", type: "range", min: 0, max: 1.5, step: 0.05, unit: "mm" },
    { key: "behindEdgeMm", label: "Edge thickness before HT", type: "range", min: 0.2, max: 3, step: 0.1, unit: "mm" },
    { key: "symmetry", label: "Bevel symmetry", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "plungeRadiusMm", label: "Plunge-line radius", type: "range", min: 0, max: 5, step: 0.1, unit: "mm" },
  ] },
  { id: "austenitize", title: "Harden", icon: "flame", on: true, optional: true, v: { tempC: 815, soakMin: 5, atmosphere: "oven", clay: false }, fields: [
    { key: "tempC", label: "Hardening heat", type: "range", min: 650, max: 1250, step: 5, unit: "°C", color: "heat" },
    { key: "soakMin", label: "Soak", type: "range", min: 0, max: 60, step: 1, unit: "min" },
    { key: "atmosphere", label: "Heat source", type: "select", options: [["open-forge", "Open forge"], ["oven", "Kiln"], ["foil", "Kiln, foil-wrapped"], ["salt", "Salt pot"]] },
    { key: "clay", label: "Clay coat (hamon)", type: "check" },
  ] },
  { id: "quench", title: "Quench", icon: "water-splash", game: "quench", on: true, optional: true, v: { medium: "fast-oil", agitation: 0.5, interrupted: false, straightEntry: 0.95 }, fields: [
    { key: "medium", label: "Quenchant", type: "select", options: QUENCH_OPTS },
    { key: "agitation", label: "Agitation", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "straightEntry", label: "Straight entry", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "interrupted", label: "Interrupted quench", type: "check" },
  ] },
  { id: "cryo", title: "Cryo", icon: "snowflake-2", on: false, optional: true, v: { tempC: "-78", delayHours: 0 }, fields: [
    { key: "tempC", label: "Bath", type: "select", options: [["-78", "Dry ice −78 °C"], ["-196", "Liquid nitrogen −196 °C"]] },
    { key: "delayHours", label: "Delay after quench", type: "range", min: 0, max: 24, step: 1, unit: "h" },
  ] },
  { id: "temper", title: "Temper", icon: "thermometer-hot", on: true, optional: true, v: { tempC: 200, hours: 2, cycles: 2, straighten: false }, fields: [
    { key: "tempC", label: "Tempering heat", type: "range", min: 100, max: 650, step: 5, unit: "°C", color: "temper" },
    { key: "hours", label: "Hours per cycle", type: "range", min: 0.5, max: 4, step: 0.5, unit: "h" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 4, step: 1 },
    { key: "straighten", label: "Straighten between cycles", type: "check" },
  ] },
  { id: "handle", title: "Handle", icon: "sword-hilt", on: true, v: { material: "walnut" }, fields: [
    { key: "material", label: "Handle material", type: "select", options: Object.entries(HANDLES).map(([k, h]) => [k, h.name] as [string, string]) },
  ] },
  { id: "final-grind", title: "Final grind", icon: "stone-wheel", on: true, optional: true, v: { behindEdgeMm: 0.3, edgeAngle: 32, grind: "flat", coolant: "wet", aggression: 0.4 }, fields: [
    { key: "behindEdgeMm", label: "Thickness behind edge", type: "range", min: 0.05, max: 1.5, step: 0.05, unit: "mm" },
    { key: "edgeAngle", label: "Edge angle (inclusive)", type: "range", min: 10, max: 70, step: 1, unit: "°" },
    { key: "grind", label: "Grind", type: "select", options: [["flat", "Flat"], ["full-flat", "Full flat"], ["hollow", "Hollow"], ["convex", "Convex"], ["scandi", "Scandi"], ["chisel", "Chisel"], ["sabre", "Sabre"]] },
    { key: "coolant", label: "Cooling", type: "select", options: [["wet", "Wet belt"], ["dunk", "Dunk often"], ["none", "Dry"]] },
    { key: "aggression", label: "Belt pressure", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "finish", title: "Etch & colour", icon: "fizzing-flask", on: true, optional: true, v: { etchant: "ferric-chloride", etchDepth: 0.7, heatColorC: 0, anodizeV: 0, patina: false, kurouchi: false }, fields: [
    { key: "etchant", label: "Etchant", type: "select", options: [["none", "None (polished)"], ["ferric-chloride", "Ferric chloride"], ["coffee", "Instant coffee"], ["muriatic", "Muriatic acid"]] },
    { key: "etchDepth", label: "Etch depth", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "heatColorC", label: "Heat colour (0 = off)", type: "range", min: 0, max: 650, step: 5, unit: "°C", color: "temper" },
    { key: "anodizeV", label: "Titanium anodise (0 = off)", type: "range", min: 0, max: 120, step: 1, unit: "V" },
    { key: "patina", label: "Patina (mokume metals)", type: "check" },
    { key: "kurouchi", label: "Kurouchi (leave forge scale)", type: "check" },
  ] },
  { id: "sharpen", title: "Sharpen", icon: "files", on: true, optional: true, v: { grit: "3000", strop: true, consistency: 0.85 }, fields: [
    { key: "grit", label: "Final grit", type: "select", options: ["220", "400", "600", "1000", "3000", "6000", "8000", "12000"].map((g) => [g, g + " grit"] as [string, string]) },
    { key: "strop", label: "Strop", type: "check" },
    { key: "consistency", label: "Angle consistency", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
];
const S = (id: string) => STEPS.find((s) => s.id === id)!;
const visibleSteps = () => STEPS.filter((s) => !s.show || s.show());
const isOn = (id: string) => S(id).on && (!S(id).show || S(id).show!());

function edgeSteel() {
  const list = cored() ? F.core : F.body;
  return list.map((x) => E.getMaterial(x.materialId)).find((m) => m.base === "Fe" && !m.hvFixed) ?? E.getMaterial(list[0].materialId);
}
function allMats() {
  return [...F.body, ...(cored() ? F.core : [])].map((x) => E.getMaterial(x.materialId));
}

/** Fill recommended values from the chemistry (same rules as the playground). */
function applyRecommended(all = true) {
  const steel = edgeSteel();
  const rec = E.recommendHeatTreat(steel.id);
  const mats = allMats();
  if (mats.length > 1) {
    const a = E.analyzeCombo(mats.map((m) => m.id));
    if (a.window.max > a.window.min) {
      S("forge-weld").v.tempC = Math.round((a.window.max - 20) / 5) * 5;
      S("restack").v.tempC = Math.round((a.window.max - 30) / 5) * 5;
      S("forge-weld").v.seconds = a.method === "diffusion-bond" ? 2400 : 40;
      S("prep").v.atmosphere = a.needsInert ? "canister" : "flux";
    }
  }
  const fw = mats.map(E.forgingWindow).filter((w) => w.forgeable);
  if (fw.length) {
    const hi = Math.min(...fw.map((w) => w.max)), lo = Math.max(...fw.map((w) => w.min));
    S("shape").v.tempC = Math.round(Math.max(lo + 40, Math.min(hi - 30, 1100)) / 5) * 5;
    S("shape").v.finishTempC = Math.round(Math.max(lo + 10, Math.min(hi - 60, 870)) / 5) * 5;
    S("pattern").v.tempC = Math.round(Math.max(lo + 60, hi - 60) / 5) * 5;
  }
  if (all && rec.austenitizeC) {
    S("normalize").v.tempC = rec.normalizeC;
    Object.assign(S("austenitize").v, { tempC: rec.austenitizeC, soakMin: rec.soakMin, atmosphere: "foil" });
    S("quench").v.medium = rec.quench;
    S("cryo").on = rec.cryo;
    Object.assign(S("temper").v, { tempC: rec.temperC, cycles: rec.temperCycles, hours: 2 });
  }
  S("austenitize").tip = () => rec.austenitizeC ? `Chemistry says ${rec.austenitizeC} °C for ${rec.soakMin} min, ${E.QUENCH_MEDIA[rec.quench].name}, temper ${rec.temperC} °C ×${rec.temperCycles}${rec.cryo ? ", cryo" : ""}. ${rec.notes.join(" ")}` : rec.notes.join(" ");
  S("quench").tip = S("austenitize").tip;
  const bt = E.getBladeType(F.bladeType);
  Object.assign(S("final-grind").v, { edgeAngle: bt.edgeAngle, grind: bt.grind, behindEdgeMm: bt.behindEdgeMm });
  S("austenitize").v.clay = ["katana", "wakizashi", "naginata", "tanto"].includes(bt.id);
  S("shape").tip = () => {
    const w = fw.length ? `Forging window for this stack: ${Math.max(...fw.map((x) => x.min))}–${Math.min(...fw.map((x) => x.max))} °C.` : "Part of this stack won't forge.";
    return `${w} Tap “Hammer it yourself” to forge by hand — every heat you take is fed to the physics.`;
  };
  F.heatLog = null;
  F.quenchByHand = false;
  delete S("restack").v.folds;
}

// ---------------------------------------------------------------------------
// The pipeline
// ---------------------------------------------------------------------------
const vv = (id: string) => S(id).v;
/** Each step as an engine call on the current values (what the player did, or the numbers they set). */
const STEP_FN: Record<string, (b: E.Blade) => E.Blade> = {
  prep: (b) => E.prepBillet(b, { cleanliness: vv("prep").cleanliness, atmosphere: vv("prep").atmosphere }),
  "forge-weld": (b) => E.forgeWeld(b, { tempC: vv("forge-weld").tempC, seconds: vv("forge-weld").seconds, pressure: vv("forge-weld").pressure }),
  restack: (b) => E.restack(b, { ...vv("restack") } as any),
  pattern: (b) => E.manipulatePattern(b, { kind: vv("pattern").kind, tempC: vv("pattern").tempC, frequency: vv("pattern").frequency, amplitude: vv("pattern").amplitude }),
  wootz: (b) => E.wootzCycle(b, { tempC: vv("wootz").tempC, cycles: vv("wootz").cycles }),
  shape: (b) => E.forgeToShape(b, { tempC: vv("shape").tempC, finishTempC: vv("shape").finishTempC, heats: vv("shape").heats, forgedEdgeMm: vv("shape").forgedEdgeMm, heatLog: F.heatLog ?? undefined }),
  normalize: (b) => E.normalize(b, { tempC: vv("normalize").tempC, cycles: vv("normalize").cycles, refineCycles: vv("normalize").refineCycles }),
  anneal: (b) => E.anneal(b, { tempC: vv("anneal").tempC }),
  "rough-grind": (b) => E.roughGrind(b, { ...vv("rough-grind") } as any),
  austenitize: (b) => E.austenitize(b, { tempC: vv("austenitize").tempC, soakS: vv("austenitize").soakMin * 60, atmosphere: vv("austenitize").atmosphere, clay: vv("austenitize").clay }),
  quench: (b) => E.quench(b, { medium: vv("quench").medium, agitation: vv("quench").agitation, interrupted: vv("quench").interrupted, straightEntry: vv("quench").straightEntry }),
  cryo: (b) => E.cryo(b, { tempC: Number(vv("cryo").tempC), delayHours: vv("cryo").delayHours }),
  temper: (b) => E.temper(b, { ...vv("temper") } as any),
  "final-grind": (b) => E.finalGrind(b, { ...vv("final-grind") } as any),
  finish: (b) => E.applyFinish(b, { etchant: vv("finish").etchant, etchDepth: vv("finish").etchDepth, heatColorC: vv("finish").heatColorC || null, anodizeV: vv("finish").anodizeV || null, patina: vv("finish").patina, kurouchi: vv("finish").kurouchi }),
  sharpen: (b) => E.sharpen(b, { grit: Number(vv("sharpen").grit), strop: vv("sharpen").strop, consistency: vv("sharpen").consistency }),
};
const ORDER = Object.keys(STEP_FN);
const newBillet = () => E.createBillet({ construction: F.construction, body: F.body, core: F.core, bladeTypeId: F.bladeType, seed: `bm-${save.forged}-${F.bladeType}`, skill: skill() });

/** Quick forge: every enabled step from its numbers. */
function pipeline(): E.Blade {
  let b = newBillet();
  for (const id of ORDER) if (isOn(id)) b = STEP_FN[id](b);
  return b;
}

// ---------------------------------------------------------------------------
// Stage
// ---------------------------------------------------------------------------
const stage = new Stage($("#gl") as HTMLCanvasElement);
(window as any).bmDebug = { stage, E };
stage.onDummyGesture = (g) => {
  // Faster swipes hit harder, up to the power slider; a tap stabs at the slider's power.
  const power = g.attack === "stab" ? T.power : Math.max(0.2, Math.min(1, T.power * (0.45 + g.speed / 2.2)));
  void strikeUI(g.attack, g.zone, power, g.point);
};
stage.setQuality(save.quality);
const LOCK_NAME: Record<LockMode, string> = { off: "drag · pinch · double-tap", zoom: "zoom locked", all: "view locked" };
function applyDisplay() {
  const d = save.display;
  document.documentElement.dataset.contrast = d.ui;
  stage.setPicture(d.contrast, d.bright);
  stage.setBackdrop({ env: d.bg, blur: d.blur, bright: d.bright });
  stage.setLock(d.lock);
  const h = $(".hint"); if (h) h.textContent = LOCK_NAME[d.lock];
  const lb = $("#lockBtn");
  if (lb) { lb.innerHTML = icon(d.lock === "off" ? "padlock-open" : "padlock"); lb.classList.toggle("on", d.lock !== "off"); lb.setAttribute("aria-label", d.lock === "off" ? "Lock zoom" : d.lock === "zoom" ? "Lock zoom and turning" : "Unlock view"); }
}
if (!save.haptics) localStorage.setItem("bm:haptics", "off");
const buzz = (ms: number) => { if (save.haptics) vibrate(ms); };

function chipView(s: E.Session | null): BladeView["chips"] {
  if (!s) return [];
  const r = new E.Rng(s.blade.id + ":chips");
  return s.chips.map((c) => ({ u: r.range(0.12, 0.88), depthMm: 0.3 + 2.5 * c }));
}
function currentView(): BladeView {
  const s = F.session;
  return { blade: F.blade, bladeTypeId: F.bladeType, chips: chipView(s), broken: !!s?.destroyed, setDeg: s?.setDeg ?? 0, handleWood: F.wood };
}
/** While the blade is still being forged it is bare steel with its tang (an axe is only its head);
 * the handle goes on at the Handle step, after heat treatment, like a real shop. */
function forgeView(b: E.Blade | null): BladeView {
  const bare = !F.blade && !(G.on && (G.handled || G.seq[G.i] === "handle"));
  return { blade: b, bladeTypeId: F.bladeType, handleWood: F.wood, bare };
}
let previewTimer = 0;
function preview() {
  clearTimeout(previewTimer);
  previewTimer = window.setTimeout(() => {
    if (F.blade || G.on) return;
    try {
      const b = E.textbookBlade([...new Set(F.body.map((x) => x.materialId))], F.construction, F.bladeType, cored() ? F.core.map((x) => x.materialId) : undefined);
      stage.setBlade(forgeView(b));
    } catch {
      stage.setBlade(forgeView(null));
    }
  }, 120);
}

// ---------------------------------------------------------------------------
// Bottom sheets (pickers)
// ---------------------------------------------------------------------------
function sheet(title: string, html: string, onOpen?: (root: HTMLElement, close: () => void) => void) {
  const host = $("#sheet");
  host.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div><h2>${esc(title)}</h2><div class="sheet-body">${html}</div></div>`;
  host.classList.add("on");
  const close = () => { host.classList.remove("on"); setTimeout(() => { if (!host.classList.contains("on")) host.innerHTML = ""; }, 260); };
  $(".scrim", host).addEventListener("click", close);
  // Swipe down to dismiss
  const sh = $(".sheet", host);
  let y0 = -1;
  $(".grab", host).addEventListener("pointerdown", (e) => { y0 = e.clientY; (e.target as HTMLElement).setPointerCapture(e.pointerId); });
  $(".grab", host).addEventListener("pointermove", (e) => { if (y0 >= 0) sh.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  $(".grab", host).addEventListener("pointerup", (e) => { if (e.clientY - y0 > 80) close(); sh.style.transform = ""; y0 = -1; });
  onOpen?.(sh, close);
  return close;
}

/** The main groups of blade materials, the way knife makers sort them. */
const GROUPS_M: { k: string; name: string; blurb: string; fams: string[] }[] = [
  { k: "carbon", name: "Carbon steels", blurb: "Simple iron + carbon. Easy to forge and harden, takes a keen edge, rusts if neglected.", fams: ["carbon"] },
  { k: "low-alloy", name: "Low-alloy steels", blurb: "Carbon steel with a little Cr, Ni, V or Si: tougher, good for big choppers and springs.", fams: ["low-alloy"] },
  { k: "japanese", name: "Japanese steels", blurb: "Very pure Hitachi white and blue paper steels: razor sharp, traditional kitchen and sword steels.", fams: ["japanese"] },
  { k: "stainless", name: "Stainless steels", blurb: "12%+ chromium: shrug off rust. From fine-edged AEB-L to wear-resistant powder steels.", fams: ["stainless", "austenitic-stainless"] },
  { k: "tool", name: "Tool steels", blurb: "Made to cut other metal: high wear resistance, some very tough (3V), some chippy (D2).", fams: ["tool"] },
  { k: "high-speed", name: "High-speed & powder steels", blurb: "Extreme edge holding and hardness (up to ~69 HRC). Hard to forge and grind; brittle if pushed.", fams: ["high-speed"] },
  { k: "historic", name: "Historic & meteoric iron", blurb: "Wrought iron, wootz crucible steel and meteorite iron: character and pattern more than performance.", fams: ["iron", "crucible", "meteorite"] },
  { k: "nonferrous", name: "Non-ferrous metals", blurb: "Nickel, titanium, copper alloys, silver and gold: bright layers, mokume and fittings. Most can't hold an edge.", fams: ["nickel", "titanium", "copper-alloy", "precious", "cobalt-alloy"] },
  { k: "other", name: "Ceramic & glass", blurb: "Not metals: very hard, very brittle. Curiosities.", fams: ["ceramic", "glass"] },
  { k: "smelted", name: "Your smelted alloys", blurb: "Made in the Crucible.", fams: [] },
];
const FAMILIES: [string, string][] = [["all", "All"], ...GROUPS_M.map((g) => [g.k, g.name.replace(/ steels?| & meteoric| metals| & powder/g, "")] as [string, string])];
const famOf = (m: E.Material) => (m.tags?.includes("smelted") ? "smelted" : GROUPS_M.find((g) => g.fams.includes(m.family))?.k ?? "other");
/** Melting (solidus) temperature from the engine's own model, so it matches what the forge does. */
const meltOf = (m: E.Material) => Math.round(E.solidusC(m) / 5) * 5;
function compLine(m: E.Material) {
  const c = E.fullComposition(m);
  return Object.entries(c).filter(([, v]) => (v ?? 0) >= 0.05).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).slice(0, 6).map(([k, v]) => `${k} ${fmt(v!, v! >= 10 ? 0 : v! >= 1 ? 1 : 2)}`).join(" · ");
}
function pickMaterial(title: string, filter?: (m: E.Material) => boolean): Promise<string | null> {
  return new Promise((resolve) => {
    let fam = "all", q = "";
    let done = false;
    const close = sheet(title, `<input class="search" type="search" placeholder="Search ${E.MATERIALS.length} materials…" aria-label="Search materials">
      <div class="chips scroll">${FAMILIES.map(([k, n]) => `<button class="chip${k === "all" ? " on" : ""}" data-fam="${k}">${n}</button>`).join("")}</div>
      <div class="mlist"></div>`, (root, closeFn) => {
      const list = $(".mlist", root);
      const draw = () => {
        const items = E.MATERIALS.filter((m) => (!filter || filter(m)) && (fam === "all" || famOf(m) === fam) && (!q || (m.name + " " + m.id + " " + m.family).toLowerCase().includes(q)));
        const row = (m: E.Material) => `<button class="mrow" data-id="${esc(m.id)}"><span class="sw" style="background:${esc(m.color)}"></span><span class="mt"><b>${esc(m.name)}</b><small>${esc(compLine(m))}</small></span><span class="melt" title="Melts at about ${meltOf(m)} °C"><b>${meltOf(m)}</b><small>°C melt</small></span></button>`;
        list.innerHTML = GROUPS_M.map((g) => {
          const its = items.filter((m) => famOf(m) === g.k);
          return its.length ? `<h4 class="mgrp">${esc(g.name)} <small>${its.length}</small></h4><p class="mblurb">${esc(g.blurb)}</p>${its.map(row).join("")}` : "";
        }).join("") || `<p class="muted">Nothing matches.</p>`;
      };
      draw();
      $(".search", root).addEventListener("input", (e) => { q = (e.target as HTMLInputElement).value.toLowerCase(); draw(); });
      root.addEventListener("click", (e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("[data-fam],[data-id]");
        if (!t) return;
        if (t.dataset.fam) { fam = t.dataset.fam; $$(".chip", root).forEach((c) => c.classList.toggle("on", c === t)); draw(); return; }
        done = true; buzz(8); resolve(t.dataset.id!); closeFn();
      });
    });
    const obs = new MutationObserver(() => { if (!$("#sheet").classList.contains("on")) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe($("#sheet"), { attributes: true });
    void close;
  });
}

const CLS_ICON: Record<string, string> = { kitchen: "meat-cleaver", field: "bowie-knife", "fighting-knife": "plain-dagger", sword: "broadsword", axe: "battle-axe", polearm: "barbed-spear" };
const CLS_NAME: Record<string, string> = { kitchen: "Kitchen", field: "Field & utility", "fighting-knife": "Fighting knives", sword: "Swords", axe: "Axes", polearm: "Polearms" };
function pickBladeType(): Promise<string | null> {
  return new Promise((resolve) => {
    let done = false;
    const groups = Object.keys(CLS_NAME);
    sheet("Blade", groups.map((g) => {
      const list = E.BLADE_TYPES.filter((b) => b.cls === g);
      if (!list.length) return "";
      return `<h3 class="grp">${icon(CLS_ICON[g])} ${esc(CLS_NAME[g])}</h3><div class="grid3">${list.map((b) => `<button class="tile${b.id === F.bladeType ? " on" : ""}" data-id="${b.id}"><b>${esc(b.name)}</b><small>${b.lengthMm} mm · ${b.edgeAngle}°</small></button>`).join("")}</div>`;
    }).join(""), (root, close) => {
      root.addEventListener("click", (e) => {
        const t = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
        if (!t) return;
        done = true; buzz(8); resolve(t.dataset.id!); close();
      });
    });
    const obs = new MutationObserver(() => { if (!$("#sheet").classList.contains("on")) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe($("#sheet"), { attributes: true });
  });
}

// ---------------------------------------------------------------------------
// Forge tab
// ---------------------------------------------------------------------------
const CONSTRUCTIONS: [E.Construction, string][] = [["mono", "Mono"], ["pattern-welded", "Damascus"], ["san-mai", "San-mai"], ["warikomi", "Warikomi"], ["canister", "Canister"], ["mokume", "Mokume"], ["wootz", "Wootz"]];

function stackHtml(list: E.StackItem[], which: "body" | "core", max: number) {
  return `<div class="slots">${list.map((it, i) => {
    const m = E.getMaterial(it.materialId);
    return `<div class="slot"><button class="slot-m" data-act="pick" data-l="${which}" data-i="${i}"><span class="sw" style="background:${esc(m.color)}"></span><b>${esc(m.name)}</b></button>
      <div class="slot-w"><button data-act="w-" data-l="${which}" data-i="${i}" aria-label="Thinner">−</button><span>${fmt(it.weight, 1)}</span><button data-act="w+" data-l="${which}" data-i="${i}" aria-label="Thicker">+</button>
      ${list.length > 1 ? `<button data-act="rm" data-l="${which}" data-i="${i}" aria-label="Remove">✕</button>` : ""}</div></div>`;
  }).join("")}${list.length < max ? `<button class="slot add" data-act="add" data-l="${which}">+ Add layer</button>` : ""}</div>`;
}

// Guided forging: one step at a time on a real work piece.
const G = { on: false, handled: false, blade: null as E.Blade | null, seq: [] as string[], i: 0, log: [] as { id: string; summary: string; skipped?: boolean }[] };

/** The bench appraisal as a newbie-friendly card. appraise() is blind to hidden flaws by design. */
function statsCard(b: E.Blade | null, title: string, sub: string, prog?: number) {
  let a: E.Appraisal | null = null;
  try { a = b ? E.appraise(b) : null; } catch { a = null; }
  const combo = E.analyzeCombo(allMats().map((m) => m.id));
  const name = combo.ids.length > 1 ? combo.name : E.getMaterial(combo.ids[0]).name;
  const stat = (label: string, hint: string, v: string, unit: string) => `<div><small>${label}</small><b>${v}</b><i>${unit} · ${hint}</i></div>`;
  return `<section class="card statcard${combo.ids.length > 1 ? ` r-${combo.rarity}` : ""}">
    <div class="row between"><div><small class="muted">${esc(title)}</small><h3>${esc(name)}</h3></div>${combo.ids.length > 1 ? `<span class="rar">${combo.rarity}</span>` : ""}</div>
    ${prog !== undefined ? `<div class="bar prog"><i style="width:${(prog * 100).toFixed(0)}%"></i></div>` : ""}
    <p class="muted small">${esc(sub)}</p>
    ${a ? `<div class="stats">
      ${stat("Hardness", "holds an edge", range(...a.edgeHRC), "HRC")}
      ${stat("Toughness", "resists chipping", range(...a.toughness), "ft-lb")}
      ${stat("Edge life", "cutting before dull", range(...a.edgeRetention), "mm")}
      ${stat("Rust resistance", "out of 10", `${fmt(a.corrosion[0], 1)}–${fmt(a.corrosion[1], 1)}`, "/10")}
    </div>` : ""}
  </section>`;
}

function targetLine(id: string): string {
  const bt = E.getBladeType(F.bladeType);
  const mats = allMats();
  const fw = mats.map(E.forgingWindow).filter((w) => w.forgeable);
  const lo = fw.length ? Math.max(...fw.map((w) => w.min)) : 850, hi = fw.length ? Math.min(...fw.map((w) => w.max)) : 1150;
  const combo = mats.length > 1 ? E.analyzeCombo(mats.map((m) => m.id)) : null;
  const weld = combo && combo.window.max > combo.window.min ? `${Math.round(combo.window.min)}–${Math.round(combo.window.max)} °C` : "";
  const rec = E.recommendHeatTreat(edgeSteel().id);
  switch (id) {
    case "prep": return `Scrub it bright (90%+) and weld under ${S("prep").v.atmosphere === "canister" ? "a sealed can" : "borax flux"}.`;
    case "forge-weld": case "restack": return weld ? `Welding heat ${weld}.` : `Weld near the top of the forging range (${hi} °C).`;
    case "pattern": return `Work it between ${Math.max(lo + 60, hi - 200)} and ${hi - 20} °C.`;
    case "shape": return `Strike between ${lo} and ${hi} °C. Below that the steel cracks; above it, it burns.`;
    case "normalize": return rec.normalizeC ? `${rec.normalizeC} °C, then 1–2 cooler refining cycles.` : "This stack doesn't need it.";
    case "anneal": return "Usually skipped. Only needed if the steel is too hard to grind.";
    case "austenitize": case "quench": case "temper": case "cryo": return S("austenitize").tip?.() ?? "";
    case "rough-grind": return "Even bevels on both sides, edge about 1 mm thick.";
    case "final-grind": return `${bt.behindEdgeMm} mm behind the edge, ${bt.edgeAngle}° inclusive, and keep it under 200 °C.`;
    case "finish": return "Etch to 50–80% to show the layers. Polish only if it's mono steel.";
    case "sharpen": return `${Math.round(bt.edgeAngle / 2)}° a side, coarse to fine, then strop.`;
    case "wootz": return "8 or so cycles just below the carbide line.";
  }
  return "";
}

/** Starter guides: a proven steel + blade for a job, explained in plain words. */
const GUIDES: { id: string; name: string; icon: string; blurb: string; bladeType: string; cons: E.Construction; body: string[]; core?: string[] }[] = [
  { id: "chop", name: "Perfect for chopping", icon: "wood-axe", blurb: "5160 spring steel: tough enough to take hard hits on wood without chipping. Felling axe.", bladeType: "felling-axe", cons: "mono", body: ["5160"] },
  { id: "sharp", name: "Fast & sharp", icon: "kitchen-knives", blurb: "AEB-L: fine-grained stainless that takes a scary edge and doesn't rust. Thin gyuto for slicing.", bladeType: "gyuto", cons: "mono", body: ["aebl"] },
  { id: "fight", name: "Great for fighting", icon: "broadsword", blurb: "80CrV2: tough low-alloy steel that flexes instead of snapping. Arming sword.", bladeType: "arming", cons: "mono", body: ["80crv2"] },
  { id: "samurai", name: "Samurai classic", icon: "katana", blurb: "1075 with clay on the spine: hard edge, soft back and a hamon line. Katana.", bladeType: "katana", cons: "mono", body: ["1075"] },
  { id: "bush", name: "Survival & bushcraft", icon: "camping-tent", blurb: "1095: simple, very hard carbon steel that sparks a ferro rod. Easy to sharpen in the field.", bladeType: "bushcraft", cons: "mono", body: ["1095"] },
  { id: "rust", name: "Never rusts", icon: "water-drop", blurb: "LC200N: nitrogen stainless used for diving knives. Tough and close to rust-proof.", bladeType: "hunter", cons: "mono", body: ["lc200n"] },
  { id: "edge", name: "Holds an edge forever", icon: "diamond-hard", blurb: "Rex 121: ~69 HRC, the longest-lasting edge. Brittle, so keep it small and don't pry.", bladeType: "edc", cons: "mono", body: ["rex121"] },
  { id: "show", name: "Show-piece Damascus", icon: "spiral-bloom", blurb: "1084 + 15N20 pattern-welded: bright and dark layers after the etch. Bowie.", bladeType: "bowie", cons: "pattern-welded", body: ["1084", "15n20"] },
  { id: "chef", name: "Chef's san-mai", icon: "meat-cleaver", blurb: "Blue #2 core clad in soft stainless: a razor core that's easy to look after.", bladeType: "gyuto", cons: "san-mai", body: ["410"], core: ["blue2"] },
];
function applyGuide(id: string) {
  const g = GUIDES.find((x) => x.id === id);
  if (!g) return;
  const ok = (m: string) => E.MATERIALS.some((x) => x.id === m);
  F.bladeType = g.bladeType; F.construction = g.cons;
  F.body = g.body.filter(ok).map((materialId) => ({ materialId, weight: 1 }));
  if (g.core) F.core = g.core.filter(ok).map((materialId) => ({ materialId, weight: 1 }));
  resetBlade(); applyRecommended(); F.step = 0; renderForge(); preview(); buzz(10);
  toast(g.name);
}

function renderForge() {
  const bt = E.getBladeType(F.bladeType);
  const maxLayers = F.construction === "mono" || F.construction === "wootz" ? 1 : 6;
  const combo = E.analyzeCombo(allMats().map((m) => m.id));
  const billet = `<section class="card billet">
    <div class="row between"><button class="pill big" data-act="btype">${icon(CLS_ICON[bt.cls])}<span><small>Blade</small><b>${esc(bt.name)}</b></span></button>
    <button class="pill" data-act="dice" aria-label="Random combo">${icon("rolling-dices")}</button></div>
    <div class="chips scroll">${CONSTRUCTIONS.map(([k, n]) => `<button class="chip${k === F.construction ? " on" : ""}" data-act="cons" data-k="${k}">${n}</button>`).join("")}</div>
    <h4>${cored() ? "Cladding" : maxLayers === 1 ? "Steel" : "Layer stack"}</h4>
    ${stackHtml(F.body, "body", maxLayers)}
    ${cored() ? `<h4>Core</h4>${stackHtml(F.core, "core", 3)}` : ""}
    ${combo.ids.length > 1 ? `<div class="combo-mini r-${combo.rarity}"><span class="rar">${combo.rarity}</span> <b>${esc(combo.name)}</b> <small>${esc(combo.traits.slice(0, 2).join(" · "))}</small></div>` : ""}
  </section>`;
  // Finished blade: results on top.
  if (F.blade) {
    $("#p-forge").innerHTML = `<section id="result"></section>${billet}`;
    renderResult();
    return;
  }
  // Setting up the billet.
  if (!G.on) {
    let tb: E.Blade | null = null;
    try { tb = E.textbookBlade([...new Set(F.body.map((x) => x.materialId))], F.construction, F.bladeType, cored() ? F.core.map((x) => x.materialId) : undefined); } catch { tb = null; }
    const n = visibleSteps().length;
    const guideCard = `<section class="card guides"><h3>${icon("open-book")} Not sure? Start from a guide</h3>
      <div class="gscroll">${GUIDES.map((g) => `<button class="gtile" data-act="guide" data-k="${g.id}">${icon(g.icon)}<b>${esc(g.name)}</b><small>${esc(g.blurb)}</small></button>`).join("")}</div></section>`;
    $("#p-forge").innerHTML = `${statsCard(tb, "If every step goes right", "These are the numbers this combo can reach. Your hands decide how close you get.")}
      ${guideCard}
      ${billet}
      <button class="btn hot wide big" data-act="start">${icon("anvil-impact")} Start forging <small>${n} steps</small></button>
      <p class="muted small center">You'll do every step by hand, one at a time. Mistakes don't show in the numbers: they hide in the steel until the Test Grounds. Some leave marks you can spot if you look closely.</p>
      <button class="btn ghost wide" data-act="quick">${icon("sparkles")} Quick forge (auto, textbook settings)</button>`;
    return;
  }
  // A guided step.
  const vs = G.seq.map(S);
  const st = vs[G.i];
  const learn = LEARN[st.id];
  const recOff = !st.on;
  $("#p-forge").innerHTML = `${statsCard(G.blade, "Your blade so far", `Step ${G.i + 1} of ${vs.length}: ${st.title}`, G.i / vs.length)}
  <div class="rail scroll" role="list">${vs.map((s, i) => `<button class="stepchip${i === G.i ? " on" : ""}${i < G.i ? (G.log[i]?.skipped ? " skip" : " done") : i > G.i ? " lock" : ""}" data-act="peek" data-i="${i}">${icon(i < G.i && !G.log[i]?.skipped ? "check-mark" : s.icon)}<span>${esc(s.title)}</span></button>`).join("")}</div>
  ${st.id === "handle" ? handleCard(G.i + 1, vs.length) : `<section class="card stepcard" id="stepcard">
    <div class="row between"><h3>${icon(st.icon)} ${esc(st.title)}</h3><small class="muted">${G.i + 1}/${vs.length}</small></div>
    ${learn ? `<p class="learn"><b>${esc(learn.what)}</b> ${esc(learn.why)}</p>` : ""}
    ${targetLine(st.id) ? `<p class="tip">${icon("target-arrows")} <span><b>Target:</b> ${esc(targetLine(st.id))}</span></p>` : ""}
    ${recOff ? `<p class="tip skiptip">${icon("info")} <span>Usually skipped for this steel.</span></p>` : ""}
    ${st.game === "quench" ? `<canvas id="qchart" class="qchart" height="180"></canvas>` : ""}
    <div class="row stepbtns">
      <button class="btn ${recOff ? "" : "hot"} grow" data-act="do">${icon(st.icon)} ${recOff ? "Do it anyway" : "Do it by hand"}</button>
      ${st.optional ? `<button class="btn ${recOff ? "hot" : "ghost"}" data-act="skip">Skip</button>` : ""}
    </div>
    <details class="adv"><summary>Advanced: set the numbers instead</summary>
      <div class="fields">${st.fields.map((f) => fieldHtml(st, f)).join("")}</div>
      <button class="btn wide" data-act="apply">Apply these numbers</button>
    </details>
  </section>`}
  ${G.log.length ? `<section class="card"><h4>What you did</h4><ol class="log">${G.log.map((l) => `<li>${l.skipped ? `<span class="muted">${esc(S(l.id).title)} skipped</span>` : esc(l.summary)}</li>`).join("")}</ol></section>` : ""}
  <button class="btn ghost wide" data-act="restart">Scrap it & start a new billet</button>`;
  if (st.game === "quench") drawQuenchPreview();
}

function actCtx(id: string): ActCtx {
  const mats = allMats();
  const fw = mats.map(E.forgingWindow).filter((w) => w.forgeable);
  const combo = mats.length > 1 ? E.analyzeCombo(mats.map((m) => m.id)) : null;
  return {
    stage, buzz, icon, blade: G.blade!, v: S(id).v, mats, edgeSteel: edgeSteel(), bladeType: E.getBladeType(F.bladeType),
    rec: E.recommendHeatTreat(edgeSteel().id),
    weld: combo && combo.window.max > combo.window.min ? { min: combo.window.min, max: combo.window.max } : null,
    forge: { lo: fw.length ? Math.max(...fw.map((w) => w.min)) : 850, hi: fw.length ? Math.min(...fw.map((w) => w.max)) : 1150 },
  };
}

/** The Handle step: pick a material, see it on the blade, then fit it. Cosmetic: no engine change. */
function handleCard(n: number, of: number) {
  const cur = S("handle").v.material;
  const groups: [string, string][] = [["wood", "Woods"], ["synthetic", "Synthetics"], ["wrap", "Wraps"]];
  return `<section class="card stepcard" id="stepcard">
    <div class="row between"><h3>${icon("sword-hilt")} Fit the handle</h3><small class="muted">${n}/${of}</small></div>
    <p class="learn"><b>The steel is hardened, so now it gets a handle.</b> Smiths fit the handle after heat treatment so the heat can't scorch the wood or loosen the glue. Tap a material to try it on.</p>
    ${groups.map(([k, name]) => `<h4>${name}</h4><div class="htiles">${Object.entries(HANDLES).filter(([, h]) => h.kind === k).map(([id, h]) => `<button class="htile${id === cur ? " on" : ""}" data-act="hsel" data-k="${id}"><i style="background:${h.tint}"></i><b>${esc(h.name)}</b><small>${esc(h.blurb)}</small></button>`).join("")}</div>`).join("")}
    <button class="btn hot wide" data-act="do">${icon("sword-hilt")} Fit ${esc(HANDLES[cur]?.name ?? "handle")}</button>
  </section>`;
}

function startGuided() {
  applyRecommended();
  G.on = true; G.handled = false; G.seq = visibleSteps().map((s) => s.id); G.i = 0; G.log = []; S("handle").v.material = F.wood;
  G.blade = newBillet();
  stage.setBlade(forgeView(G.blade), true);
  stage.setHeat(20, 20);
  renderForge();
  $("#panel").scrollTo({ top: 0 });
}

async function doStep() {
  const id = G.seq[G.i];
  let summary: string | null = null;
  if (id === "handle") summary = `Fitted a ${HANDLES[S("handle").v.material]?.name ?? "wood"} handle.`;
  else if (id === "shape") summary = await hammerGame();
  else if (id === "quench") summary = await quenchGame();
  else { const r = await runAction(id, actCtx(id)); summary = r?.summary ?? null; }
  if (!summary) { renderForge(); return; }
  advance(summary);
}

function advance(summary: string, skipped = false) {
  const id = G.seq[G.i];
  if (id === "handle") { F.wood = S("handle").v.material; G.handled = true; skipped = false; }
  else if (!skipped) {
    try { G.blade = STEP_FN[id](G.blade!); } catch (err) { toast("The forge choked: " + (err as Error).message); return; }
  }
  G.log.push({ id, summary, skipped });
  G.i++;
  buzz(skipped ? 6 : 20);
  stage.setBlade(forgeView(G.blade), false);
  if (!skipped) toast(summary);
  if (G.i >= G.seq.length) { const b = G.blade!; G.on = false; commitBlade(b); return; }
  renderForge();
  $("#panel").scrollTo({ top: 0, behavior: "smooth" });
}

function numbersSummary(id: string) {
  const st = S(id);
  return `${st.title} set by numbers: ` + st.fields.map((f) => `${f.label.toLowerCase()} ${f.type === "check" ? (st.v[f.key] ? "yes" : "no") : f.type === "select" ? (f.options.find((o) => o[0] === String(st.v[f.key]))?.[1] ?? st.v[f.key]) : fmt(st.v[f.key], f.step < 1 ? 1 : 0) + (f.unit ? " " + f.unit : "")}`).join(", ") + ".";
}

function fieldHtml(st: StepDef, f: Field) {
  const val = st.v[f.key];
  const id = `f-${st.id}-${f.key}`;
  if (f.type === "range") {
    const pct = ((val - f.min) / (f.max - f.min)) * 100;
    const sw = f.color === "heat" ? E.incandescence(val).hex : f.color === "temper" ? E.heatColor(val, false) : "";
    return `<div class="field"><label for="${id}">${esc(f.label)}</label><output>${sw ? `<i class="dot" style="background:${sw}"></i>` : ""}${fmt(val, f.step < 1 ? (f.step < 0.1 ? 2 : 1) : 0)}${f.unit ? " " + f.unit : ""}</output>
      <input id="${id}" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${val}" data-s="${st.id}" data-k="${f.key}" style="--p:${pct}%${sw ? `;--thumb:${sw}` : ""}">${f.color === "heat" ? `<small class="muted hn">${esc(E.heatName(val))}</small>` : ""}</div>`;
  }
  if (f.type === "select") {
    return `<div class="field"><label>${esc(f.label)}</label><div class="seg scroll">${f.options.map(([k, n]) => `<button class="chip${String(val) === k ? " on" : ""}" data-s="${st.id}" data-k="${f.key}" data-v="${esc(k)}">${esc(n)}</button>`).join("")}</div></div>`;
  }
  return `<div class="field row between"><label for="${id}">${esc(f.label)}</label><label class="switch"><input id="${id}" type="checkbox" data-s="${st.id}" data-k="${f.key}" ${val ? "checked" : ""}><span></span></label></div>`;
}

function updateRangeLabel(inp: HTMLInputElement) {
  const st = S(inp.dataset.s!);
  const f = st.fields.find((x) => x.key === inp.dataset.k)! as Extract<Field, { type: "range" }>;
  const val = Number(inp.value);
  st.v[f.key] = val;
  const pct = ((val - f.min) / (f.max - f.min)) * 100;
  inp.style.setProperty("--p", pct + "%");
  const sw = f.color === "heat" ? E.incandescence(val).hex : f.color === "temper" ? E.heatColor(val, false) : "";
  if (sw) inp.style.setProperty("--thumb", sw);
  const out = inp.parentElement!.querySelector("output")!;
  out.innerHTML = `${sw ? `<i class="dot" style="background:${sw}"></i>` : ""}${fmt(val, f.step < 1 ? (f.step < 0.1 ? 2 : 1) : 0)}${f.unit ? " " + f.unit : ""}`;
  const hn = inp.parentElement!.querySelector(".hn");
  if (hn) hn.textContent = E.heatName(val);
  if (f.color === "heat" && !F.blade) stage.setHeat(val, val);
  if (st.id === "quench" || st.id === "austenitize") drawQuenchPreview();
}

function quenchInputs() {
  const bt = E.getBladeType(F.bladeType);
  const steel = edgeSteel();
  const T = S("austenitize").v.tempC as number;
  const sol = E.solutionState(steel.comp, T, steel.pm);
  const ms = E.msTemp(sol.sol);
  const nose = E.noseTimeS(E.idealDiameterInch(sol.sol, steel.grainUm ?? 10));
  const edgeMm = isOn("rough-grind") ? S("rough-grind").v.behindEdgeMm : S("shape").v.forgedEdgeMm;
  return { medium: S("quench").v.medium as E.QuenchMedium, agitation: S("quench").v.agitation as number, edgeMm, spineMm: bt.spineMm + 0.5, startC: T, ms, nose };
}
let lastCurve: E.QuenchCurve | null = null;
function drawQuenchPreview(progress?: number) {
  const cv = document.getElementById("qchart") as HTMLCanvasElement | null;
  if (!cv) return;
  const q = quenchInputs();
  lastCurve = E.quenchCurve({ ...q, seconds: 40 });
  drawQuenchChart(cv, lastCurve, { msC: q.ms, noseS: q.nose, progress });
  if (!cv.dataset.wired) {
    cv.dataset.wired = "1";
    const scrub = (e: PointerEvent) => { if (lastCurve) drawQuenchChart(cv, lastCurve, { msC: q.ms, noseS: q.nose }, e.offsetX); };
    cv.addEventListener("pointermove", scrub);
    cv.addEventListener("pointerdown", scrub);
    cv.addEventListener("pointerleave", () => lastCurve && drawQuenchChart(cv, lastCurve, { msC: q.ms, noseS: q.nose }));
  }
}

// Forge tab events
function wireForge() {
  const root = $("#p-forge");
  root.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.type === "range" && t.dataset.s) updateRangeLabel(t);
  });
  root.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.type === "checkbox" && t.dataset.s) { S(t.dataset.s).v[t.dataset.k!] = t.checked; buzz(6); }
    if (t.type === "range") buzz(4);
  });
  root.addEventListener("click", async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act],[data-v]");
    if (!t) return;
    if (t.dataset.v !== undefined && t.dataset.s) {
      const st = S(t.dataset.s);
      st.v[t.dataset.k!] = t.dataset.v;
      $$(`[data-s="${t.dataset.s}"][data-k="${t.dataset.k}"]`, root).forEach((c) => c.classList.toggle("on", c === t));
      if (st.id === "quench") { drawQuenchPreview(); F.quenchByHand = false; }
      buzz(6);
      return;
    }
    const act = t.dataset.act!;
    const list = t.dataset.l === "core" ? F.core : F.body;
    const i = Number(t.dataset.i);
    switch (act) {
      case "btype": { const id = await pickBladeType(); if (id) { F.bladeType = id; resetBlade(); applyRecommended(false); renderForge(); preview(); } break; }
      case "guide": applyGuide(t.dataset.k!); break;
      case "cons": F.construction = t.dataset.k as E.Construction; if (!multi()) F.body = F.body.slice(0, 1); resetBlade(); applyRecommended(); F.step = 0; renderForge(); preview(); break;
      case "pick": { const id = await pickMaterial(t.dataset.l === "core" ? "Core steel" : "Layer material"); if (id) { list[i].materialId = id; resetBlade(); applyRecommended(); renderForge(); preview(); } break; }
      case "add": { const id = await pickMaterial("Add a layer"); if (id) { list.push({ materialId: id, weight: 1 }); resetBlade(); applyRecommended(); renderForge(); preview(); } break; }
      case "rm": list.splice(i, 1); resetBlade(); applyRecommended(); renderForge(); preview(); break;
      case "w-": case "w+": list[i].weight = clamp(Math.round((list[i].weight + (act === "w+" ? 0.5 : -0.5)) * 10) / 10, 0.5, 10); renderForge(); break;
      case "dice": randomCombo(); break;
      case "start": startGuided(); break;
      case "do": await doStep(); break;
      case "hsel": S("handle").v.material = t.dataset.k!; F.wood = t.dataset.k!; stage.setBlade(forgeView(G.blade), false); renderForge(); buzz(8); break;
      case "skip": advance(`${S(G.seq[G.i]).title} skipped.`, true); break;
      case "apply": if (G.seq[G.i] === "shape") F.heatLog = null; advance(numbersSummary(G.seq[G.i])); break;
      case "peek": if (i < G.i && G.log[i]) toast(G.log[i].skipped ? `${S(G.log[i].id).title}: skipped` : G.log[i].summary); break;
      case "restart": if (confirm("Scrap this billet and start again?")) { G.on = false; G.blade = null; resetBlade(); renderForge(); preview(); } break;
      case "quick": applyRecommended(); renderForge(); await doForge(); break;
      case "test": switchTab("test"); break;
      case "inspect": switchTab("test"); openInspect(); break;
      case "again": G.on = false; resetBlade(); renderForge(); preview(); $("#panel").scrollTo({ top: 0, behavior: "smooth" }); break;
    }
  });
}

function resetBlade() {
  F.blade = null; F.session = null;
  G.on = false; G.blade = null;
  stage.setHeat(20, 20);
  stage.showTank(null);
  renderTest();
}

function randomCombo() {
  const pool = E.MATERIALS.filter((m) => m.base === "Fe" || Math.random() < 0.35);
  const n = multi() ? 2 + Math.floor(Math.random() * 2) : 1;
  const ids = new Set<string>();
  while (ids.size < n) ids.add(pool[Math.floor(Math.random() * pool.length)].id);
  F.body = [...ids].map((id) => ({ materialId: id, weight: 1 }));
  resetBlade(); applyRecommended(); renderForge(); preview(); buzz(15);
  const a = E.analyzeCombo([...ids]);
  toast(`${a.name} — ${a.rarity}`);
}

async function doForge() {
  const btns = $$("[data-act=forge],[data-act=quick]");
  btns.forEach((b) => ((b as HTMLButtonElement).disabled = true));
  let b: E.Blade;
  try { b = pipeline(); } catch (err) { toast("The forge choked: " + (err as Error).message); btns.forEach((x) => ((x as HTMLButtonElement).disabled = false)); return; }
  // A short, physics-driven forging montage.
  F.blade = null;
  const shapeT = S("shape").v.tempC as number;
  stage.setBlade({ blade: b, bladeTypeId: F.bladeType, handleWood: F.wood }, true);
  stage.setMood("forge");
  await stage.run(500, (k) => stage.setHeat(20 + (shapeT - 20) * k, 20 + (shapeT - 20) * k));
  for (let i = 0; i < 4; i++) { stage.sparks(26, undefined, 1); stage.shake(0.02); buzz(12); await stage.wait(140); }
  if (isOn("austenitize") && isOn("quench")) {
    const aT = S("austenitize").v.tempC as number;
    const med = S("quench").v.medium as E.QuenchMedium;
    const q = quenchInputs();
    const curve = E.quenchCurve({ ...q, seconds: 30, samples: 60 });
    await stage.run(350, (k) => stage.setHeat(shapeT + (aT - shapeT) * k, shapeT + (aT - shapeT) * k));
    stage.showTank(med);
    await stage.run(380, (k) => stage.setDunk(k));
    await stage.run(900, (k) => {
      const i = Math.min(curve.t.length - 1, Math.floor(k * (curve.t.length - 1)));
      stage.setHeat(curve.spine[i], curve.edge[i]);
      const stg = curve.stage[i];
      if (!med.includes("air")) stage.steam(stg === "boiling" ? 6 : stg === "vapour" ? 2 : 0, -0.5);
    });
    await stage.run(380, (k) => stage.setDunk(1 - k));
    stage.showTank(null);
  }
  stage.setHeat(20, 20);
  commitBlade(b);
}

/** The blade is finished: it goes on the bench and into the Test Grounds. */
function commitBlade(b: E.Blade) {
  F.blade = b;
  F.session = E.startSession(b, b.id + ":tg");
  T.feed = []; T.why = ""; T.strike = null; T.strikes = 0; stage.resetDummy();
  save.forged++;
  const ids = allMats().map((m) => m.id);
  const r = book(ids, true);
  stage.setBlade(currentView(), false);
  buzz(30);
  renderForge();
  renderTest();
  renderBook();
  if (r.isNew) toast(`New combo in the book: ${r.entry.name}`);
  $("#panel").scrollTo({ top: 0, behavior: "smooth" });
}

function renderResult() {
  const b = F.blade!;
  const a = E.appraise(b);
  const combo = E.analyzeCombo(allMats().map((m) => m.id));
  $("#result").innerHTML = `<section class="card result">
    <h3>${icon("sword-smithing")} Finished — on the bench</h3>
    <div class="stats">
      <div><small>Edge hardness</small><b>${range(...a.edgeHRC)}</b><i>HRC</i></div>
      <div><small>Toughness</small><b>${range(...a.toughness)}</b><i>ft-lb</i></div>
      <div><small>Edge retention</small><b>${range(...a.edgeRetention)}</b><i>mm card</i></div>
      <div><small>Corrosion</small><b>${fmt(a.corrosion[0], 1)}–${fmt(a.corrosion[1], 1)}</b><i>/ 10</i></div>
      <div><small>Mass</small><b>${a.massG}</b><i>g</i></div>
      <div><small>Layers</small><b>${E.totalLayers(b)}</b><i>${esc(combo.ids.length > 1 ? combo.name : E.getMaterial(combo.ids[0]).name)}</i></div>
    </div>
    ${a.notes.length ? `<p class="muted small">${esc(a.notes.join(" "))}</p>` : ""}
    <details><summary>Forge log (${b.log.length})</summary><ol class="log">${b.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ol></details>
    <p class="muted small">The bench can't see inside the steel. Hidden flaws only show up in the Test Grounds. Some leave marks on the surface, though: turn the blade and zoom in to look for seams, hairlines, specks, burn colours, a warp or lopsided bevels.</p>
    <div class="row"><button class="btn hot" data-act="test">${icon("crossed-swords")} Test Grounds</button><button class="btn" data-act="inspect">${icon("magnifying-glass")} Inspect</button><button class="btn ghost" data-act="again">New billet</button></div>
  </section>`;
}

// ---------------------------------------------------------------------------
// Mini-game: hammer (hold to heat in the fire, tap to strike as it cools)
// ---------------------------------------------------------------------------
const GAME_SPEED = 3; // seconds of bar time per real second

function overlay(html: string) {
  const o = $("#overlay");
  o.innerHTML = html;
  o.classList.add("on");
  document.body.classList.add("gaming");
  return () => { o.classList.remove("on"); o.innerHTML = ""; document.body.classList.remove("gaming"); };
}

function hammerGame(): Promise<string | null> {
  return new Promise((resolve) => {
    const mats = allMats();
    const fw = mats.map(E.forgingWindow).filter((w) => w.forgeable);
    const lo = fw.length ? Math.max(...fw.map((w) => w.min)) : 850;
    const hi = fw.length ? Math.min(...fw.map((w) => w.max)) : 1150;
    const bt = E.getBladeType(F.bladeType);
    const thick = bt.spineMm * 1.6 + 1.5;
    const tMin = 400, tMax = 1450;
    const px = (T: number) => (((T - tMin) / (tMax - tMin)) * 100).toFixed(1) + "%";
    const close = overlay(`<div class="game hammer">
      <div class="g-top"><div class="g-temp"><b id="gT">20</b><span>°C</span><small id="gN">cold</small></div>
        <div class="g-prog"><small>Shaped</small><div class="bar"><i id="gP"></i></div><small id="gH">heat 0</small></div>
        <button class="g-x" data-g="done" aria-label="Finish">Done</button></div>
      <div class="thermo"><div class="band" style="left:${px(lo)};width:calc(${px(hi)} - ${px(lo)})"></div><i id="gM"></i><span style="left:${px(lo)}">${lo}</span><span style="left:${px(hi)}">${hi}</span></div>
      <p class="g-hint" id="gHint">Hold <b>HEAT</b> to put the bar in the fire. Pull it out and <b>STRIKE</b> while it glows.</p>
      <div class="g-pads"><button class="pad heat" id="padHeat">${icon("flamer", "ic big")}<span>HEAT</span><small>hold</small></button>
        <button class="pad strike" id="padStrike">${icon("flat-hammer", "ic big")}<span>STRIKE</span><small>tap</small></button></div>
    </div>`);
    stage.setMood("forge");
    stage.showTank(null);
    let T = 20, progress = 0, heating = false, running = true;
    const log: { peakC: number; strikeC: number }[] = [];
    let cur: { peakC: number; strikeC: number } | null = null;
    let last = performance.now();
    const ui = () => {
      $("#gT").textContent = fmt(T);
      $("#gN").textContent = E.heatName(T);
      $("#gT").style.color = T > 500 ? E.incandescence(T).hex : "";
      ($("#gM") as HTMLElement).style.left = px(clamp(T, tMin, tMax));
      ($("#gP") as HTMLElement).style.width = (progress * 100).toFixed(1) + "%";
      $("#gH").textContent = `heat ${log.length + (cur ? 1 : 0)}`;
    };
    const loop = () => {
      if (!running) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000) * GAME_SPEED;
      last = now;
      T = heating ? E.heatInForge(T, thick, dt, 1320) : E.coolInAir(T, thick, dt);
      if (heating && cur) cur.peakC = Math.max(cur.peakC, T);
      stage.setHeat(T, Math.max(20, T - (heating ? 15 : 40)));
      if (heating && Math.random() < 0.3) stage.sparks(1, undefined, 0.3);
      ui();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const heatPad = $("#padHeat"), strikePad = $("#padStrike");
    const startHeat = (e: Event) => {
      e.preventDefault();
      heating = true; heatPad.classList.add("on");
      // Back in the fire: the previous heat (if struck) is finished.
      if (cur && cur.strikeC < 9999) { log.push(cur); cur = null; }
      if (!cur) cur = { peakC: T, strikeC: 9999 };
      buzz(10);
    };
    const stopHeat = () => { heating = false; heatPad.classList.remove("on"); };
    heatPad.addEventListener("pointerdown", startHeat);
    heatPad.addEventListener("pointerup", stopHeat);
    heatPad.addEventListener("pointerleave", stopHeat);
    heatPad.addEventListener("pointercancel", stopHeat);
    strikePad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (heating) return;
      if (!cur) cur = { peakC: T, strikeC: 9999 };
      cur.strikeC = Math.min(cur.strikeC, T);
      // Hot steel moves; cold steel rings and barely moves.
      const plastic = clamp((T - 600) / (hi - 600)) ** 1.3;
      progress = clamp(progress + 0.006 + 0.034 * plastic);
      const hot = clamp((T - 700) / 600);
      stage.sparks(Math.round(6 + 40 * hot), undefined, 0.6 + hot);
      stage.shake(0.01 + 0.03 * (1 - plastic));
      // Each blow costs heat: the bar touches a cold anvil face.
      T = Math.max(20, T - 4);
      buzz(T < lo ? 35 : 14);
      strikePad.classList.remove("hit"); void strikePad.offsetWidth; strikePad.classList.add("hit");
      if (T < lo - 50) $("#gHint").innerHTML = `The bar is <b>${esc(E.heatName(T))}</b>. It rings under the hammer.`;
      else if (T > hi) $("#gHint").innerHTML = `<b>${esc(E.heatName(T))}</b> — the steel moves like butter.`;
      else $("#gHint").innerHTML = `Good colour. Keep striking.`;
      if (progress >= 1) finish();
    });
    const finish = () => {
      if (!running) return;
      running = false;
      if (cur && cur.strikeC < 9999) log.push(cur);
      close();
      let summary: string | null = null;
      if (log.length) {
        F.heatLog = log.map((h) => ({ peakC: Math.round(h.peakC), strikeC: Math.round(h.strikeC) }));
        Object.assign(S("shape").v, { heats: log.length, tempC: Math.round(log.reduce((a, h) => a + h.strikeC, 0) / log.length / 5) * 5, finishTempC: Math.round(log[log.length - 1].strikeC / 5) * 5 });
        const cold = F.heatLog.filter((h) => h.strikeC < lo).length;
        summary = `Hammered to shape in ${log.length} heat${log.length > 1 ? "s" : ""}${progress < 1 ? ` (stopped at ${Math.round(progress * 100)}%)` : ""}${cold ? `, ${cold} struck below ${lo} °C` : ""}.`;
      }
      stage.setHeat(20, 20);
      resolve(summary);
    };
    $("[data-g=done]").addEventListener("click", finish);
  });
}

// ---------------------------------------------------------------------------
// Mini-game: quench (drag the blade down into the tank; wiggle to agitate)
// ---------------------------------------------------------------------------
function quenchGame(): Promise<string | null> {
  return new Promise((resolve) => {
    const q = quenchInputs();
    const med = q.medium;
    const close = overlay(`<div class="game quench">
      <div class="g-top"><div class="g-temp"><b id="qT">${fmt(q.startC)}</b><span>°C edge</span><small id="qS">${esc(E.QUENCH_MEDIA[med].name)}</small></div>
      <div class="g-temp sm"><b id="qT2">${fmt(q.startC)}</b><span>°C spine</span><small id="qStage">in the kiln</small></div>
      <button class="g-x" data-g="cancel">Cancel</button></div>
      <canvas id="qlive" class="qchart" height="150"></canvas>
      <div class="dunkpad" id="dunk"><div class="tank-line"></div><div class="handle" id="dh">${icon("katana", "ic big")}</div><p>Drag the blade <b>straight down</b> into the ${esc(E.QUENCH_MEDIA[med].name.toLowerCase())}. Swirl side to side to agitate. Lift out to stop.</p></div>
    </div>`);
    stage.setMood("forge");
    stage.showTank(med);
    stage.setHeat(q.startC, q.startC);
    const pad = $("#dunk"), handle = $("#dh");
    const cv = $("#qlive") as HTMLCanvasElement;
    let depth = 0, x0 = 0, y0 = 0, dragging = false, tilt = 0, tiltSum = 0, tiltN = 0, wiggle = 0, lastX = 0, lastVx = 0;
    let t = 0, started = false, running = true, interrupted = false;
    let curve = E.quenchCurve({ ...q, seconds: 40 });
    let last = performance.now();
    const step = () => {
      if (!running) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (started && depth > 0.75) t += dt * 4; // 4× quench clock
      const i = Math.min(curve.t.length - 1, curve.t.findIndex((x) => x >= t) < 0 ? curve.t.length - 1 : curve.t.findIndex((x) => x >= t));
      const eC = started ? curve.edge[i] : q.startC, sC = started ? curve.spine[i] : q.startC;
      stage.setHeat(sC, eC);
      $("#qT").textContent = fmt(eC);
      $("#qT2").textContent = fmt(sC);
      $("#qT").style.color = eC > 500 ? E.incandescence(eC).hex : "";
      const stg = started ? curve.stage[i] : null;
      $("#qStage").textContent = !started ? "hot, waiting" : stg === "vapour" ? "vapour blanket" : stg === "boiling" ? "nucleate boiling" : "convection";
      if (started && depth > 0.5 && !med.includes("air")) {
        stage.steam(stg === "boiling" ? 5 : stg === "vapour" ? 2 : Math.random() < 0.2 ? 1 : 0, -0.55);
        if (stg === "boiling" && Math.random() < 0.3) buzz(5);
      }
      drawQuenchChart(cv, curve, { msC: q.ms, noseS: q.nose, progress: started ? t : 0 });
      if (started && (t >= 39 || sC < Math.max(60, curve.bathC + 15))) return finish();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    const H = () => pad.clientHeight - 60;
    pad.addEventListener("pointerdown", (e) => { dragging = true; pad.setPointerCapture(e.pointerId); x0 = e.clientX; y0 = e.clientY - depth * H(); lastX = e.clientX; });
    pad.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const d = clamp((e.clientY - y0) / H());
      const dx = e.clientX - x0;
      tilt = clamp(dx / 4, -30, 30);
      if (d > depth && depth < 0.75) { tiltSum += Math.abs(tilt); tiltN++; }
      const vx = e.clientX - lastX;
      if (depth > 0.75 && Math.sign(vx) !== Math.sign(lastVx) && Math.abs(vx) > 2) wiggle += 1;
      lastVx = vx; lastX = e.clientX;
      if (started && d < 0.45 && depth >= 0.45 && t > 0.8) interrupted = true;
      depth = d;
      if (depth > 0.75 && !started) {
        started = true;
        buzz(40);
        stage.shake(0.03);
        stage.steam(med.includes("air") ? 0 : 40, -0.5);
      }
      handle.style.transform = `translate(${dx * 0.6}px, ${depth * H()}px) rotate(${90 + tilt}deg)`;
      stage.setDunk(depth, tilt);
      if (started && depth > 0.75) {
        // Agitation is measured from the swirl rate; re-solve the cooling curve when it changes a lot.
        const ag = clamp(0.15 + wiggle / Math.max(2, t * 1.2) * 0.35);
        if (Math.abs(ag - (curve as any).ag) > 0.08 || (curve as any).ag === undefined) {
          const c = E.quenchCurve({ ...q, agitation: ag, seconds: 40 }) as any;
          c.ag = ag;
          curve = c;
        }
      }
      if (started && interrupted && depth < 0.2) finish();
    });
    pad.addEventListener("pointerup", () => { dragging = false; });
    const finish = () => {
      if (!running) return;
      running = false;
      close();
      stage.setDunk(0, 0);
      stage.showTank(null);
      stage.setHeat(20, 20);
      let summary: string | null = null;
      if (started) {
        const straight = tiltN ? clamp(1 - tiltSum / tiltN / 35) : 0.95;
        const ag = (curve as any).ag ?? 0.2;
        Object.assign(S("quench").v, { agitation: Math.round(ag * 20) / 20, straightEntry: Math.round(straight * 20) / 20, interrupted });
        F.quenchByHand = true;
        summary = `Quenched in ${E.QUENCH_MEDIA[med].name.toLowerCase()}: entry ${Math.round(straight * 100)}% straight, agitation ${Math.round(ag * 100)}%${interrupted ? ", pulled early" : ""}.`;
      }
      resolve(summary);
    };
    $("[data-g=cancel]").addEventListener("click", () => { started = false; finish(); });
  });
}

// ---------------------------------------------------------------------------
// Lab tab: combo analysis, crucible, alloy inventor
// ---------------------------------------------------------------------------
const L = {
  mode: "combo" as "combo" | "crucible" | "inventor",
  ids: ["1095", "15n20"],
  cons: "pattern-welded" as E.Construction,
  charge: [{ materialId: "pureiron", kg: 1.0 }, { materialId: "1095", kg: 0.6 }] as E.ChargeItem[],
  melt: { tempC: 1560, minutes: 30, crucible: "graphite" as E.CrucibleKind, cover: "glass-flux" as E.MeltCover, charcoalKg: 0.02, deoxidizer: "silicon" as E.Deoxidizer, name: "" },
  smelted: null as E.SmeltResult | null,
  inv: { C: 1.0, Cr: 1.5, Mo: 0.2, V: 0.2, W: 0, Ni: 0, Mn: 0.4, Si: 0.3, Co: 0, Cu: 0 } as Record<string, number>,
};
if (!E.MATERIALS.some((m) => m.id === "pureiron")) L.charge[0].materialId = E.MATERIALS.find((m) => m.family === "iron")?.id ?? "1084";

const RARITY_ORDER: E.Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

function renderLab() {
  const tabs = `<div class="seg big">${(["combo", "crucible", "inventor"] as const).map((m) => `<button class="chip${L.mode === m ? " on" : ""}" data-lm="${m}">${icon(m === "combo" ? "crossed-swords" : m === "crucible" ? "melting-metal" : "test-tubes")} ${m === "combo" ? "Combos" : m === "crucible" ? "Crucible" : "Inventor"}</button>`).join("")}</div>`;
  let body = "";
  if (L.mode === "combo") body = comboHtml();
  if (L.mode === "crucible") body = crucibleHtml();
  if (L.mode === "inventor") body = inventorHtml();
  $("#p-lab").innerHTML = tabs + body;
}

function comboHtml() {
  const a = E.analyzeCombo(L.ids);
  let ap: E.Appraisal | null = null;
  try { ap = E.predictCombo(L.ids, L.cons, F.bladeType); } catch { ap = null; }
  const known = Object.keys(save.combos).length;
  const w = a.window.max > a.window.min ? `${fmt(a.window.min)}–${fmt(a.window.max)} °C` : "none";
  const meter = (label: string, x: number, warn = false) => `<div class="meter${warn ? " warn" : ""}"><small>${esc(label)}</small><div class="bar"><i style="width:${(clamp(x) * 100).toFixed(0)}%"></i></div><b>${Math.round(clamp(x) * 100)}</b></div>`;
  return `<section class="card">
    <div class="row between"><h3>${icon("crossed-swords")} Combo Lab</h3><button class="pill" data-l="dice">${icon("rolling-dices")} Roll</button></div>
    <p class="muted small">Any ${E.MATERIALS.length} materials, up to 4 per stack: <b>${E.comboSpace(E.MATERIALS.length, 4).toLocaleString()}</b> combos. You've logged ${known}.</p>
    <div class="slots">${L.ids.map((id, i) => { const m = E.getMaterial(id); return `<div class="slot"><button class="slot-m" data-l="pick" data-i="${i}"><span class="sw" style="background:${esc(m.color)}"></span><b>${esc(m.name)}</b></button>${L.ids.length > 1 ? `<div class="slot-w"><button data-l="rm" data-i="${i}" aria-label="Remove">✕</button></div>` : ""}</div>`; }).join("")}
    ${L.ids.length < 4 ? `<button class="slot add" data-l="add">+ Add</button>` : ""}</div>
    <div class="chips scroll">${CONSTRUCTIONS.map(([k, n]) => `<button class="chip${k === L.cons ? " on" : ""}" data-l="cons" data-k="${k}">${n}</button>`).join("")}</div>
  </section>
  <section class="card combo r-${a.rarity}">
    <div class="row between"><div><span class="rar">${a.rarity}</span><h2 class="cname">${esc(a.name)}</h2></div><div class="score"><b>${a.score}</b><small>score</small></div></div>
    <div class="traits">${a.traits.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
    <div class="kv">
      <div><small>Join</small><b>${esc(a.method.replace(/-/g, " "))}</b></div>
      <div><small>Weld window</small><b>${w}</b></div>
      <div><small>Atmosphere</small><b>${a.needsInert ? "inert / canister" : "flux is fine"}</b></div>
      <div><small>Carbon after soak</small><b>${a.carbonSpread > 0.05 ? `${fmt(a.carbonSpread, 2)}% → ${fmt(a.equalisedC, 2)}%` : "even"}</b></div>
      <div><small>Interface stress</small><b>${fmt(a.thermalStressMPa)} MPa</b></div>
      <div><small>Liquid phase</small><b>${a.liquidPhaseC ? `${fmt(a.liquidPhaseC)} °C` : "none"}</b></div>
    </div>
    ${meter("Etch contrast", a.etchContrast)}
    ${meter("Intermetallic risk", a.intermetallic, a.intermetallic > 0.4)}
    ${meter("Delamination risk", a.delaminationRisk, a.delaminationRisk > 0.4)}
    ${meter("Difficulty", a.difficulty, a.difficulty > 0.7)}
    ${ap ? `<h4>Textbook blade (${esc(E.getBladeType(F.bladeType).name)})</h4><div class="stats sm">
      <div><small>HRC</small><b>${range(...ap.edgeHRC)}</b></div><div><small>Toughness</small><b>${range(...ap.toughness)}</b></div>
      <div><small>Edge ret.</small><b>${range(...ap.edgeRetention)}</b></div><div><small>Corrosion</small><b>${fmt(ap.corrosion[0], 1)}–${fmt(ap.corrosion[1], 1)}</b></div></div>
      <p class="muted small">A textbook forging of this stack. Your own forging will differ.</p>` : `<p class="muted small">This stack won't make a blade on its own.</p>`}
    <div class="row"><button class="btn hot" data-l="forgeit">${icon("anvil-impact")} Forge this combo</button><button class="btn ghost" data-l="log">${icon("open-book")} Log it</button></div>
    <details><summary>Every interface (${a.pairs.length})</summary>${a.pairs.map((p) => `<div class="pair"><b>${esc(E.getMaterial(p.a).name)} × ${esc(E.getMaterial(p.b).name)}</b><small>${esc(p.join.method.replace(/-/g, " "))} · ${p.join.window.max > p.join.window.min ? `${fmt(p.join.window.min)}–${fmt(p.join.window.max)} °C` : "no window"}${p.join.warnings.length ? " · " + esc(p.join.warnings.join(" ")) : ""}</small></div>`).join("")}</details>
  </section>`;
}

function chargeComp() {
  const tot = L.charge.reduce((a, c) => a + c.kg, 0) + (L.melt.charcoalKg ?? 0);
  return tot;
}
function crucibleHtml() {
  const T = L.melt.tempC;
  const glow = E.incandescence(T).hex;
  const r = L.smelted;
  const segs = <K extends keyof typeof L.melt>(key: K, opts: [string, string][]) => `<div class="seg scroll">${opts.map(([k, n]) => `<button class="chip${String(L.melt[key]) === k ? " on" : ""}" data-m="${String(key)}" data-v="${k}">${n}</button>`).join("")}</div>`;
  return `<section class="card">
    <h3>${icon("melting-metal")} Crucible</h3>
    <p class="muted small">Melt anything together. The chemistry decides what comes out: carbon burns, zinc boils off, manganese and silicon slag out before iron, and charcoal carburises the melt.</p>
    <h4>Charge <small class="muted">${fmt(chargeComp(), 2)} kg</small></h4>
    ${L.charge.map((c, i) => { const m = E.getMaterial(c.materialId); return `<div class="charge"><button class="slot-m" data-c="pick" data-i="${i}"><span class="sw" style="background:${esc(m.color)}"></span><b>${esc(m.name)}</b></button>
      <input type="range" min="0.05" max="3" step="0.05" value="${c.kg}" data-c="kg" data-i="${i}" style="--p:${((c.kg - 0.05) / 2.95) * 100}%"><output>${fmt(c.kg, 2)} kg</output>${L.charge.length > 1 ? `<button class="x" data-c="rm" data-i="${i}" aria-label="Remove">✕</button>` : ""}</div>`; }).join("")}
    ${L.charge.length < 6 ? `<button class="slot add" data-c="add">+ Add to charge</button>` : ""}
    <div class="field"><label>Furnace</label><output><i class="dot" style="background:${glow}"></i><span id="mT">${fmt(T)} °C</span></output>
      <input type="range" min="900" max="1800" step="10" value="${T}" data-mr="tempC" style="--p:${((T - 900) / 900) * 100}%;--thumb:${glow}"><small class="muted hn">${esc(E.heatName(T))}</small></div>
    <div class="field"><label>Time molten</label><output id="mM">${L.melt.minutes} min</output><input type="range" min="5" max="180" step="5" value="${L.melt.minutes}" data-mr="minutes" style="--p:${((L.melt.minutes - 5) / 175) * 100}%"></div>
    <div class="field"><label>Charcoal</label><output id="mC">${fmt(L.melt.charcoalKg, 2)} kg</output><input type="range" min="0" max="0.3" step="0.01" value="${L.melt.charcoalKg}" data-mr="charcoalKg" style="--p:${(L.melt.charcoalKg / 0.3) * 100}%"></div>
    <div class="field"><label>Crucible</label>${segs("crucible", [["clay", "Clay"], ["graphite", "Graphite"]])}</div>
    <div class="field"><label>Cover</label>${segs("cover", [["open", "Open air"], ["glass-flux", "Glass flux"], ["argon", "Argon"], ["vacuum", "Vacuum"]])}</div>
    <div class="field"><label>Deoxidiser</label>${segs("deoxidizer", [["none", "None"], ["silicon", "Ferro-silicon"], ["aluminium", "Aluminium"]])}</div>
    <div class="field"><label for="mName">Name the ingot</label><input id="mName" class="search" maxlength="32" placeholder="(optional)" value="${esc(L.melt.name)}"></div>
    <button class="btn hot wide" data-c="fire">${icon("fire")} Fire the crucible</button>
  </section>
  ${r ? `<section class="card ingot">
    <h3>${icon("crystal-cluster")} ${r.material ? esc(r.material.name) : "No ingot"}</h3>
    <div class="kv"><div><small>State</small><b>${r.state}</b></div><div><small>Solidus → liquidus</small><b>${fmt(r.solidusC)}–${fmt(r.liquidusC)} °C</b></div>
    <div><small>Ingot</small><b>${fmt(r.yieldKg, 2)} kg</b></div><div><small>Skimmed</small><b>${fmt(r.skimmedKg * 1000)} g slag</b></div></div>
    <h4>Spark-test assay</h4>
    <table class="assay"><tr><th>El.</th><th>Charge</th><th>Ingot</th><th>Δ</th></tr>${Object.keys({ ...r.chargeComp, ...r.assay }).filter((k) => !(k === "Fe" && (r.assay as any).Fe === undefined)).filter((k) => ((r.assay as any)[k] ?? 0) >= 0.01 || ((r.chargeComp as any)[k] ?? 0) >= 0.01).map((k) => { const s = (r.shifts as any)[k] ?? 0; return `<tr><td>${k}</td><td>${fmt((r.chargeComp as any)[k] ?? 0, 2)}</td><td>${fmt((r.assay as any)[k] ?? 0, 2)}</td><td class="${s < -0.005 ? "dn" : s > 0.005 ? "up" : ""}">${s > 0 ? "+" : ""}${fmt(s, 2)}</td></tr>`; }).join("")}</table>
    <details><summary>Melt log</summary><ol class="log">${r.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ol></details>
    ${r.material ? `<div class="row"><button class="btn hot" data-c="use">${icon("anvil-impact")} Forge with it</button><button class="btn ghost" data-c="combo">${icon("crossed-swords")} Add to combo</button></div>` : ""}
  </section>` : ""}`;
}

const INV_EL: [string, number][] = [["C", 2.5], ["Cr", 25], ["Mo", 6], ["V", 10], ["W", 12], ["Ni", 20], ["Mn", 3], ["Si", 2], ["Co", 12], ["Cu", 4]];
function inventorHtml() {
  const comp = Object.fromEntries(Object.entries(L.inv).filter(([, v]) => v > 0)) as E.Composition;
  const id = "inv-preview";
  const m = E.customAlloy(id, "Your alloy", comp, { color: "#b8bec4" });
  const rec = E.recommendHeatTreat(m.id);
  let ap: E.Appraisal | null = null;
  try { ap = E.predictCombo([m.id], "mono", F.bladeType); } catch { ap = null; }
  const at = E.MATERIALS.findIndex((x) => x.id === id);
  if (at >= 0) E.MATERIALS.splice(at, 1); // preview only — not a real alloy until registered
  return `<section class="card">
    <h3>${icon("test-tubes")} Alloy inventor</h3>
    <p class="muted small">Dial in a chemistry. Everything — hardenability, carbides, corrosion, how it welds — comes from the numbers.</p>
    ${INV_EL.map(([el, max]) => `<div class="field"><label>${el}</label><output>${fmt(L.inv[el], 2)} %</output><input type="range" min="0" max="${max}" step="${max > 5 ? 0.1 : 0.05}" value="${L.inv[el]}" data-inv="${el}" style="--p:${(L.inv[el] / max) * 100}%"></div>`).join("")}
  </section>
  <section class="card"><h3>Predicted</h3>
    ${ap ? `<div class="stats sm"><div><small>HRC</small><b>${range(...ap.edgeHRC)}</b></div><div><small>Toughness</small><b>${range(...ap.toughness)}</b></div><div><small>Edge ret.</small><b>${range(...ap.edgeRetention)}</b></div><div><small>Corrosion</small><b>${fmt(ap.corrosion[0], 1)}–${fmt(ap.corrosion[1], 1)}</b></div></div>` : ""}
    <p class="small">${rec.austenitizeC ? `Harden at <b>${rec.austenitizeC} °C</b>, ${rec.soakMin} min, ${esc(E.QUENCH_MEDIA[rec.quench].name)}; temper ${rec.temperC} °C ×${rec.temperCycles}${rec.cryo ? ", cryo" : ""}.` : ""} ${esc(rec.notes.join(" "))}</p>
    <div class="field"><label for="invName">Name</label><input id="invName" class="search" maxlength="32" placeholder="My super steel"></div>
    <button class="btn hot wide" data-inv-save="1">${icon("anvil-impact")} Register & forge</button>
  </section>`;
}

function wireLab() {
  const root = $("#p-lab");
  root.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.c === "kg") { L.charge[Number(t.dataset.i)].kg = Number(t.value); t.style.setProperty("--p", ((Number(t.value) - 0.05) / 2.95) * 100 + "%"); t.nextElementSibling!.textContent = fmt(Number(t.value), 2) + " kg"; }
    if (t.dataset.mr) {
      const k = t.dataset.mr as "tempC" | "minutes" | "charcoalKg";
      (L.melt as any)[k] = Number(t.value);
      const min = Number(t.min), max = Number(t.max);
      t.style.setProperty("--p", ((Number(t.value) - min) / (max - min)) * 100 + "%");
      if (k === "tempC") { const g = E.incandescence(L.melt.tempC).hex; t.style.setProperty("--thumb", g); $("#mT").textContent = `${L.melt.tempC} °C`; ($("#mT").previousElementSibling as HTMLElement).style.background = g; t.parentElement!.querySelector(".hn")!.textContent = E.heatName(L.melt.tempC); stage.setHeat(L.melt.tempC, L.melt.tempC); }
      if (k === "minutes") $("#mM").textContent = `${L.melt.minutes} min`;
      if (k === "charcoalKg") $("#mC").textContent = `${fmt(L.melt.charcoalKg, 2)} kg`;
    }
    if (t.id === "mName") L.melt.name = t.value;
    if (t.dataset.inv) { L.inv[t.dataset.inv] = Number(t.value); clearTimeout((wireLab as any).h); (wireLab as any).h = setTimeout(() => { const y = $("#panel").scrollTop; renderLab(); $("#panel").scrollTop = y; }, 160); t.style.setProperty("--p", (Number(t.value) / Number(t.max)) * 100 + "%"); t.parentElement!.querySelector("output")!.textContent = fmt(Number(t.value), 2) + " %"; }
  });
  root.addEventListener("click", async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-lm],[data-l],[data-c],[data-m],[data-inv-save]");
    if (!t) return;
    const keepY = () => { const y = $("#panel").scrollTop; renderLab(); $("#panel").scrollTop = y; };
    if (t.dataset.lm) { L.mode = t.dataset.lm as any; renderLab(); buzz(6); return; }
    if (t.dataset.m) { (L.melt as any)[t.dataset.m] = t.dataset.v; keepY(); buzz(6); return; }
    if (t.dataset.invSave) {
      const name = ($("#invName") as HTMLInputElement).value.trim() || `Custom ${save.alloys.length + 1}`;
      const comp = Object.fromEntries(Object.entries(L.inv).filter(([, v]) => v > 0)) as E.Composition;
      const m = E.customAlloy(`inv-${Date.now().toString(36)}`, name, comp, { color: "#b8bec4", tags: ["smelted"], notes: "Invented in the Lab." });
      save.alloys.push(m); persist();
      F.construction = "mono"; F.body = [{ materialId: m.id, weight: 1 }]; resetBlade(); applyRecommended(); F.step = 0; renderForge(); preview(); switchTab("forge");
      toast(`${name} registered`);
      return;
    }
    const i = Number(t.dataset.i);
    switch (t.dataset.l) {
      case "dice": {
        const n = 2 + Math.floor(Math.random() * 3);
        const s = new Set<string>();
        while (s.size < n) s.add(E.MATERIALS[Math.floor(Math.random() * E.MATERIALS.length)].id);
        L.ids = [...s];
        if (L.ids.some((id) => E.getMaterial(id).base !== "Fe") && L.cons !== "mokume") L.cons = L.ids.every((id) => E.getMaterial(id).base !== "Fe") ? "mokume" : "pattern-welded";
        renderLab(); buzz(15);
        const a = E.analyzeCombo(L.ids);
        if (a.rarity === "legendary" || a.rarity === "epic") { buzz(60); toast(`${a.rarity.toUpperCase()}! ${a.name}`); }
        return;
      }
      case "pick": { const id = await pickMaterial("Swap material"); if (id) { L.ids[i] = id; L.ids = [...new Set(L.ids)]; keepY(); } return; }
      case "add": { const id = await pickMaterial("Add to stack"); if (id && !L.ids.includes(id)) { L.ids.push(id); keepY(); } return; }
      case "rm": L.ids.splice(i, 1); keepY(); return;
      case "cons": L.cons = t.dataset.k as E.Construction; keepY(); return;
      case "log": { const r = book(L.ids, false); toast(r.isNew ? `Logged: ${r.entry.name}` : "Already in your book"); renderBook(); keepY(); return; }
      case "forgeit": {
        F.construction = L.cons;
        F.body = L.ids.map((id) => ({ materialId: id, weight: 1 }));
        if (cored()) { F.core = [F.body[0]]; F.body = F.body.slice(1).length ? F.body.slice(1) : [{ materialId: "410", weight: 1 }]; }
        if (!multi()) F.body = F.body.slice(0, 1);
        resetBlade(); applyRecommended(); F.step = 0; renderForge(); preview(); switchTab("forge");
        return;
      }
    }
    switch (t.dataset.c) {
      case "pick": { const id = await pickMaterial("Charge material"); if (id) { L.charge[i].materialId = id; keepY(); } return; }
      case "add": { const id = await pickMaterial("Add to the charge"); if (id) { L.charge.push({ materialId: id, kg: 0.5 }); keepY(); } return; }
      case "rm": L.charge.splice(i, 1); keepY(); return;
      case "fire": await fireCrucible(); return;
      case "use": if (L.smelted?.material) { F.construction = "mono"; F.body = [{ materialId: L.smelted.material.id, weight: 1 }]; resetBlade(); applyRecommended(); F.step = 0; renderForge(); preview(); switchTab("forge"); } return;
      case "combo": if (L.smelted?.material) { L.ids = [...new Set([L.smelted.material.id, ...L.ids])].slice(0, 4); L.mode = "combo"; renderLab(); } return;
    }
  });
}

async function fireCrucible() {
  const T = L.melt.tempC;
  stage.setMood("forge");
  await stage.run(900, (k) => { const x = 20 + (T - 20) * easeIn(k); stage.setHeat(x, x); if (Math.random() < 0.4) stage.sparks(2, undefined, 0.4); });
  let r: E.SmeltResult;
  try {
    r = E.smelt(L.charge, { ...L.melt, name: L.melt.name || undefined, seed: `melt-${save.smelts}`, skill: skill() });
  } catch (err) { toast("The melt failed: " + (err as Error).message); return; }
  save.smelts++;
  L.smelted = r;
  if (r.material) { save.alloys.push(r.material); stage.sparks(60, undefined, 1.2); buzz(50); }
  else buzz(20);
  persist();
  await stage.run(900, (k) => { const x = T - (T - 20) * k; stage.setHeat(x, x); });
  const y = $("#panel").scrollTop; renderLab(); $("#panel").scrollTop = y;
  $(".ingot")?.scrollIntoView({ behavior: "smooth", block: "start" });
  renderBook();
}
const easeIn = (t: number) => t * t;

// ---------------------------------------------------------------------------
// Test Grounds
// ---------------------------------------------------------------------------
const TEST_ICON: Record<string, string> = {
  shave: "feather", paper: "paper", tomato: "tomato", catra: "cardboard-box", cardboard: "cardboard-box", rope: "rope-coil", nylon: "rope-coil",
  leather: "leather-boot", rawhide: "leather-vest", butcher: "meat-cleaver", fish: "fishbone", bone: "broken-bone", pine: "log", oak: "wood-pile",
  bamboo: "bamboo", tatami: "half-log", bottle: "water-bottle", copper: "metal-bar", brass: "metal-bar", nail: "nails", sheet: "metal-plate",
  mail: "chain-mail", armor: "chest-armor", granite: "rock", spine: "anvil-impact", pry: "crowbar", flex: "thrust-bend", soak: "water-drop", teardown: "magnifying-glass",
};
const GROUPS: [string, string[]][] = [
  ["Sharpness", ["shave", "paper", "tomato", "catra"]],
  ["Slicing", ["cardboard", "nylon", "leather", "rawhide", "butcher", "fish"]],
  ["Chopping", ["rope", "bone", "pine", "oak", "bamboo", "tatami", "bottle"]],
  ["Metal & abuse", ["copper", "brass", "nail", "sheet", "mail", "armor", "granite", "spine", "pry", "flex"]],
  ["Lab", ["soak", "teardown"]],
];
const T = { busy: false, feed: [] as string[], why: "" as string, loupe: 50, cat: "Sharpness", zone: "neck" as OldZone, power: 0.8, strike: null as E.DummyStrike | null, strikes: 0 };

/** Plain names and how-to-avoid notes for each kind of flaw (shown only once a test reveals it). */
const FLAW: Partial<Record<E.DefectKind, { name: string; fix: string }>> = {
  "incomplete-weld": { name: "Weld didn't take", fix: "Weld hotter (inside the white band), cleaner faces, more blows while it's in the band." },
  inclusions: { name: "Slag inclusions", fix: "Scrub the billet bright and use flux or a sealed can." },
  "cold-shut": { name: "Cold shut (folded-in seam)", fix: "Fold square so no lip overhangs, and weld each fold at welding heat." },
  "forging-crack": { name: "Forging crack", fix: "Stop striking when the colour drops below the forging band and reheat." },
  burnt: { name: "Burnt steel", fix: "Don't leave it in the fire past the top of the band." },
  "coarse-grain": { name: "Coarse grain", fix: "Normalise with 1–2 refining cycles; don't overheat when hardening." },
  decarb: { name: "Decarburised skin", fix: "Use foil or a salt pot in the kiln, or grind the skin off after." },
  "quench-crack": { name: "Quench crack", fix: "Use the recommended quenchant, enter straight, and grind even bevels first." },
  warp: { name: "Warp", fix: "Even bevels, a straight vertical entry, and straighten between tempers." },
  "soft-spot": { name: "Soft spot", fix: "Agitate in the quenchant so the vapour jacket can't insulate one patch." },
  "incomplete-hardening": { name: "Didn't fully harden", fix: "Hold the hardening band for the full soak and use a faster quenchant." },
  "not-hardened": { name: "Never hardened", fix: "Do the Harden and Quench steps." },
  untempered: { name: "Untempered (glass-brittle)", fix: "Always temper right after the quench — twice." },
  "under-tempered": { name: "Under-tempered", fix: "Temper hotter, inside the band the coach shows." },
  "over-tempered": { name: "Over-tempered (soft)", fix: "Temper cooler: the band, not above it." },
  "temper-embrittlement": { name: "Temper embrittlement", fix: "Avoid tempering at ~230–370 °C." },
  "retained-austenite": { name: "Retained austenite", fix: "Temper twice, or add a cryo step for high-alloy steels." },
  "grinding-burn": { name: "Grinding burn", fix: "Dunk before the edge shows colour, lighter passes." },
  "stress-riser": { name: "Stress riser", fix: "Round the plunge line and keep grind lines smooth." },
  intermetallic: { name: "Brittle intermetallic layer", fix: "Some metals form brittle compounds where they meet. Shorter, cooler welds." },
  "liquid-metal-embrittlement": { name: "Liquid-metal embrittlement", fix: "Keep low-melting metals out of a stack that is worked hot." },
  "twist-tear": { name: "Twist tear", fix: "Twist only at near-welding heat; reheat often." },
  "cladding-at-edge": { name: "Cladding at the edge", fix: "Keep the core centred and grind to the core." },
  "residual-stress": { name: "Residual stress", fix: "Normalise after forging and temper fully." },
  "non-bonding-material": { name: "Layers that can't bond", fix: "These metals don't weld to each other. Change the stack." },
  "pattern-lost": { name: "Pattern lost", fix: "Too much heat diffuses the layers. Fewer, cooler heats." },
  "over-austenitized": { name: "Overheated when hardening", fix: "Hold the kiln inside the hardening band." },
};
const flawName = (k: E.DefectKind) => FLAW[k]?.name ?? k.replace(/-/g, " ");
const WHERE: Record<string, string> = { edge: "at the edge", spine: "along the spine", body: "in the body", tang: "in the tang", ricasso: "at the ricasso", core: "in the core" };
const flawColor = (d: E.Defect) => (d.severity > 0.6 ? "#ff4a3c" : d.severity > 0.3 ? "#ff9a3d" : "#ffd27a");

function showFlaws(s: E.Session, list: E.Defect[], focus?: E.Defect) {
  stage.showMarkers(list.filter((d) => d.location !== "tang").map((d) => ({ ...E.defectSpot(s.blade, d), color: flawColor(d) })));
  if (focus) { const p = E.defectSpot(s.blade, focus); stage.focusOn(p.u, p.v, 0.9); }
}

/** Why a test went badly: what happened, and the flaws it exposed, each with a "show me". */
function whyHtml(test: E.TestDef, r: E.TestReport, s: E.Session) {
  const has = (t: string) => r.events.filter((e) => e.type === t).length;
  const happened: string[] = [];
  if (has("snap")) happened.push("The blade snapped.");
  if (has("crack")) happened.push("A crack opened in the steel.");
  if (has("delaminate")) happened.push("The layers split apart.");
  if (has("chip")) happened.push(`The edge chipped ${has("chip")}×. The apex was too hard, too thin or flawed for the impact.`);
  if (has("roll")) happened.push(`The edge rolled ${has("roll")}×. The steel at the apex was too soft to stand up.`);
  if (has("set")) happened.push("It took a permanent bend. The spine yielded.");
  if (has("stall") || has("partial")) happened.push(`${has("stall") + has("partial")} cut${has("stall") + has("partial") > 1 ? "s" : ""} didn't go through. The edge was too dull or too thick behind the edge for ${test.name.toLowerCase()}.`);
  if (has("wander")) happened.push("The cut wandered: uneven bevels steer the blade off line.");
  if (has("rust")) happened.push("Rust bloomed on the steel.");
  if (r.bessAfter > 450 && r.bessAfter > r.bessBefore * 1.5) happened.push(`The edge dulled fast (BESS ${fmt(r.bessBefore)} → ${fmt(r.bessAfter)}).`);
  const flaws = r.revealed;
  return `<section class="card why">
    <h3>${icon("magnifying-glass")} Why it ${r.destroyed ? "broke" : "failed"}</h3>
    <p>${esc(r.verdict)}</p>
    ${happened.length ? `<ul class="happened">${happened.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
    ${flaws.length ? `<h4>The flaws behind it</h4>${flaws.map((d) => `<div class="flaw sev${d.severity > 0.6 ? 3 : d.severity > 0.3 ? 2 : 1}"><div class="row between"><b>${esc(flawName(d.kind))}</b><button class="btn sm" data-show="${esc(d.id)}">${icon("eye-target")} Show me</button></div>
      <small>${esc(WHERE[d.location] ?? "")}${d.location !== "tang" && d.location !== "ricasso" ? `, ${Math.round(d.posU * 100)}% toward the tip` : ""} · from ${esc(d.stage)} · ${Math.round(d.severity * 100)}% severe</small>
      <p>${esc(d.description)}</p>${FLAW[d.kind] ? `<p class="fix">${icon("info")} <span><b>Next time:</b> ${esc(FLAW[d.kind]!.fix)}</span></p>` : ""}</div>`).join("")}`
      : `<p class="muted small">No hidden flaw showed itself here. This is down to the blade's design and heat treatment versus this test, not a defect. Check the hardness and toughness on the bench card, or try a test that suits the blade.</p>`}
  </section>`;
}

function openInspect() {
  const s = F.session;
  if (s) showFlaws(s, E.revealedDefects(s));
}

function renderTest() {
  const s = F.session;
  const p = $("#p-test");
  if (!s) {
    p.innerHTML = `<section class="card empty">${icon("crossed-swords", "ic huge")}<h3>No blade on the bench</h3><p class="muted">Forge one first. Every hidden flaw — bad welds, burnt grain, quench cracks, slag — waits here to be found.</p><button class="btn hot" data-t="forge">${icon("anvil-impact")} To the forge</button></section>`;
    return;
  }
  const bess = E.currentBess(s);
  const bessPct = clamp(1 - (bess - 50) / 1500);
  const status = s.destroyed ? "Broken" : s.delaminated ? "Delaminated" : s.cracked ? "Cracked" : "Intact";
  const rev = E.revealedDefects(s);
  const abs = E.ABS_JOURNEYMAN.map((id) => s.history.find((h) => h.testId === id)).filter(Boolean) as E.TestReport[];
  p.innerHTML = `<section class="card tstat">
    <div class="gauge"><small>Sharpness (BESS)</small><div class="bar"><i style="width:${(bessPct * 100).toFixed(0)}%"></i></div><b>${fmt(bess)}</b></div>
    <div class="kv four"><div><small>Status</small><b class="${s.destroyed ? "bad" : ""}">${status}</b></div><div><small>Chips</small><b>${s.chips.length}</b></div><div><small>Set</small><b>${fmt(s.setDeg)}°</b></div><div><small>Flaws found</small><b>${rev.length}</b></div></div>
    <div class="row"><button class="btn ghost" data-t="hone" ${s.destroyed ? "disabled" : ""}>${icon("files")} Resharpen</button><span class="muted small">ABS journeyman: ${abs.length}/5 tried</span></div>
    ${s.destroyed ? `<p class="tip">This blade is broken, so it can't take more tests. Inspect the pieces below, then forge a new one.</p><button class="btn hot wide" data-t="forge">${icon("anvil-impact")} Forge a new blade</button>` : ""}
  </section>
  ${testPicker(s)}
  <div id="tslot">${T.cat === "Gel dummy" ? dummyHtml(s) + T.why : `${T.feed.length ? `<section class="card latest">${T.feed[0]}</section>` : ""}${T.why}`}</div>
  <section class="card inspect" id="inspect"><h3>${icon("magnifying-glass")} Inspect the blade</h3>
    <p class="muted small">Slide the loupe along the steel. Some mistakes leave marks you can see: dark seams, hairline cracks, slag specks, burn colours, pitting, a warp or lopsided bevels. Flaws the tests have found are ringed.</p>
    <div class="field"><label for="loupe">Loupe: tang → tip</label><input id="loupe" type="range" min="0" max="100" step="1" value="${T.loupe}" style="--p:${T.loupe}%"></div>
    <div class="row"><button class="btn" data-t="whole">${icon("expand")} Whole blade</button><button class="btn" data-t="rings">${icon("eye-target")} Ring found flaws (${rev.length})</button></div>
  </section>
  ${rev.length ? `<section class="card"><h3>${icon("magnifying-glass")} Everything the tests found</h3>${rev.map((d) => `<div class="flaw sev${d.severity > 0.6 ? 3 : d.severity > 0.3 ? 2 : 1}"><div class="row between"><b>${esc(flawName(d.kind))}</b><button class="btn sm" data-show="${esc(d.id)}">${icon("eye-target")} Show</button></div><small>${esc(WHERE[d.location] ?? "")} · from ${esc(d.stage)} · ${Math.round(d.severity * 100)}%</small><p>${esc(d.description)}</p></div>`).join("")}</section>` : ""}
  <section class="card"><h3>Results</h3><div id="feed">${T.feed.join("") || `<p class="muted small">Pick a test. Drag the stage to watch from any angle.</p>`}</div></section>`;
}

const ZONE_NAMES: [OldZone, string][] = [["head", "Head"], ["neck", "Neck"], ["chest", "Chest"], ["belly", "Belly"]];
const ATTACKS: [E.DummyAttack, string, string, string][] = [["slash", "Slash", "sword-slice", "swipe across"], ["chop", "Chop", "axe-swing", "swipe down"], ["stab", "Stab", "plain-dagger", "tap"]];

/** The gel dummy panel: pick a target and a strike (or swipe the dummy), see how deep it went. */
function dummyHtml(s: E.Session) {
  const st = T.strike;
  const pct = (x: number) => Math.round(x * 100);
  const result = st ? `<div class="dres">
      <div class="row between"><b>${icon(ATTACKS.find((a) => a[0] === st.attack)![2])} ${esc(ATTACKS.find((a) => a[0] === st.attack)![1])} to the ${esc(st.zone)}</b><span class="sc ${st.lethality >= 60 ? "bad" : ""}">${st.lethality}%</span></div>
      <div class="bar leth"><i style="width:${st.lethality}%"></i></div>
      <p>${esc(st.report.verdict)}</p>
      <div class="kv four"><div><small>Depth</small><b>${fmt(st.depthMm)} mm</b></div><div><small>Energy</small><b>${fmt(st.energyJ)} J</b></div><div><small>Bone</small><b>${st.boneThrough ? "through" : st.boneHit ? "hit" : "—"}</b></div><div><small>Pockets</small><b>${st.pockets.length}</b></div></div>
      <div class="layers">${st.path.map((l) => `<div class="lay ${l.target}"><span>${esc(l.name)}</span><div class="bar"><i style="width:${pct(l.cut)}%"></i></div><small>${fmt(l.mm * l.cut)}/${fmt(l.mm)} mm</small></div>`).join("")}</div>
      ${st.pockets.length ? `<p class="reveal">${icon("drop")} Opened: ${st.pockets.map((p) => esc(p.name)).join(", ")}</p>` : `<p class="muted small">No blood pockets reached.</p>`}
      ${st.report.events.filter((e) => !["cut", "info", "clean"].includes(e.type)).slice(0, 3).map((e) => `<p class="ev ev-${e.type}">${esc(e.message)}</p>`).join("")}
    </div>` : `<p class="muted small">Swipe across the dummy to slash, swipe down to chop, tap to stab. Faster swipes hit harder. Or use the buttons.</p>`;
  return `<section class="card dummy">
    <div class="chips dz">${ZONE_NAMES.map(([z, n]) => `<button class="chip${T.zone === z ? " on" : ""}" data-dz="${z}">${n}</button>`).join("")}</div>
    <div class="field"><label for="dpow">Power</label><output>${Math.round(T.power * 100)}%</output><input id="dpow" type="range" min="0.2" max="1" step="0.05" value="${T.power}" style="--p:${((T.power - 0.2) / 0.8) * 100}%"></div>
    <div class="row datk">${ATTACKS.map(([a, n, ic, how]) => `<button class="btn ${a === "chop" ? "hot" : ""} grow" data-da="${a}" ${T.busy || s.destroyed ? "disabled" : ""}>${icon(ic)} ${n}<small>${how}</small></button>`).join("")}</div>
    ${result}
    <div class="row"><button class="btn ghost" data-da="reset">${icon("cycle")} Fresh dummy</button><span class="muted small">${T.strikes} strike${T.strikes === 1 ? "" : "s"} on this one</span></div>
  </section>`;
}

async function strikeUI(attack: E.DummyAttack, zone: OldZone, power: number, at?: ReturnType<Stage["dummyAim"]>) {
  const s = F.session;
  if (!s || T.busy || s.destroyed) return;
  T.busy = true;
  T.zone = zone;
  const st = E.strikeDummy(s, attack, zone, power);
  T.strike = st; T.strikes++;
  buzz(12);
  const aim = at ?? stage.dummyAim(zone);
  try { await stage.playDummy(st, aim); } catch (err) { console.error(err); }
  if (st.report.revealed.length || st.report.destroyed) { stage.setBlade(currentView(), false); }
  if (st.report.revealed.length) T.why = whyHtml(E.getTest(`dummy-${attack}`), st.report, s);
  T.busy = false;
  save.rep += st.lethality / 40;
  persist();
  renderTest();
  $("#tslot")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/** One compact card: a row of category chips and only that category's tests, so picking a test
 * never pushes the result off screen. The latest result lands right under it. */
function testPicker(s: E.Session) {
  const cats = [...GROUPS.map(([g]) => g), "Gel dummy"];
  const ids = GROUPS.find(([g]) => g === T.cat)?.[1] ?? [];
  const tile = (id: string) => {
    const t = E.getTest(id);
    const done = s.history.filter((h) => h.testId === id);
    const best = done.length ? Math.max(...done.map((d) => d.score)) : -1;
    return `<button class="ttile${best >= 0 ? (best >= 70 ? " pass" : " fail") : ""}" data-test="${id}" ${T.busy || s.destroyed ? "disabled" : ""}>${icon(TEST_ICON[id] ?? "crossed-swords")}<b>${esc(t.name)}</b>${best >= 0 ? `<i>${best}</i>` : ""}</button>`;
  };
  return `<section class="card tpick" id="tpick">
    <div class="chips scroll tcats">${cats.map((c) => `<button class="chip${c === T.cat ? " on" : ""}" data-tcat="${esc(c)}">${c === "Gel dummy" ? icon("skull-crack") + " " : ""}${esc(c)}</button>`).join("")}</div>
    ${T.cat === "Gel dummy" ? `<p class="muted small">A ballistic-gel head and torso with a synthetic skull, ribs and blood pockets. Swipe across it to slash, swipe down to chop, tap to stab.</p>` : `<div class="tgrid">${ids.map(tile).join("")}</div>`}
  </section>`;
}

async function runTestUI(id: string) {
  const s = F.session;
  if (!s || T.busy) return;
  T.busy = true;
  $$(".ttile").forEach((b) => ((b as HTMLButtonElement).disabled = true));
  const test = E.getTest(id);
  const report = E.runTest(s, id);
  const after = currentView();
  stage.setMood("test");
  // Scroll stage into view on small screens.
  buzz(10);
  try { await stage.playTest(test, report, after); } catch (err) { console.error(err); }
  const counts: Record<string, number> = {};
  for (const ev of report.events) counts[ev.type] = (counts[ev.type] ?? 0) + 1;
  const notable = report.events.filter((e) => !["cut", "info", "clean", "flex-ok", "shave"].includes(e.type)).slice(0, 4);
  const good = report.score >= 70;
  T.feed.unshift(`<div class="rep ${good ? "pass" : "fail"}"><div class="row between"><b>${icon(TEST_ICON[id] ?? "crossed-swords")} ${esc(test.name)}</b><span class="sc">${report.score}</span></div>
    <p>${esc(report.verdict)}</p><small class="muted">${report.repsRun} reps · BESS ${fmt(report.bessBefore)} → ${fmt(report.bessAfter)} · ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ")}</small>
    ${notable.map((e) => `<p class="ev ev-${e.type}">${esc(e.message)}</p>`).join("")}
    ${report.revealed.length ? `<p class="reveal">${icon("magnifying-glass")} Revealed: ${report.revealed.map((d) => esc(d.kind.replace(/-/g, " "))).join(", ")}</p>` : ""}</div>`);
  if (T.feed.length > 30) T.feed.length = 30;
  // A bad result gets a full explanation, with the flaws ringed on the blade.
  const failed = report.destroyed || report.score < 70 || report.revealed.length > 0;
  T.why = failed ? whyHtml(test, report, s) : "";
  if (report.destroyed) buzz(120); else if (report.revealed.length) buzz(60); else if (good) buzz(20);
  // Reputation & combo book
  save.rep += Math.max(0, report.score - 40) / 4;
  const ids = [...new Set(s.blade.sections.flatMap((x) => x.items.map((i) => i.materialId)))];
  book(ids, false, report.score);
  persist();
  T.busy = false;
  renderTest();
  renderBook();
  $("#tslot")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  // Let the cut play out (halves falling, the snap) before flying to the flaw.
  if (report.revealed.length) setTimeout(() => { if (tab === "test") showFlaws(s, report.revealed, report.revealed[0]); }, 1400);
}

function wireTest() {
  $("#p-test").addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === "dpow") { T.power = Number(t.value); t.style.setProperty("--p", ((T.power - 0.2) / 0.8) * 100 + "%"); t.parentElement!.querySelector("output")!.textContent = Math.round(T.power * 100) + "%"; return; }
    if (t.id !== "loupe") return;
    T.loupe = Number(t.value);
    t.style.setProperty("--p", T.loupe + "%");
    clearTimeout((wireTest as any).h);
    (wireTest as any).h = setTimeout(() => stage.focusOn(T.loupe / 100, 0.55, 0.8), 40);
  });
  $("#p-test").addEventListener("click", async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-test],[data-t],[data-show],[data-tcat],[data-dz],[data-da]");
    if (!t) return;
    if (t.dataset.show && F.session) {
      const s = F.session;
      const d = s.blade.defects.find((x) => x.id === t.dataset.show);
      if (d) { showFlaws(s, E.revealedDefects(s), d); buzz(8); }
      return;
    }
    if (t.dataset.tcat) {
      T.cat = t.dataset.tcat; T.why = "";
      if (T.cat === "Gel dummy") stage.enterDummy(); else if (stage.dummyOn) { stage.exitDummy(); stage.setBlade(currentView(), true); stage.frame(true); }
      renderTest(); buzz(6); return;
    }
    if (t.dataset.dz) { T.zone = t.dataset.dz as OldZone; renderTest(); buzz(6); return; }
    if (t.dataset.da === "reset") { stage.resetDummy(); T.strike = null; T.strikes = 0; renderTest(); return; }
    if (t.dataset.da) { if (!stage.dummyOn) stage.enterDummy(); await strikeUI(t.dataset.da as E.DummyAttack, T.zone, T.power); return; }
    if (t.dataset.t === "whole") { stage.clearMarkers(); stage.frame(true); return; }
    if (t.dataset.t === "rings" && F.session) { showFlaws(F.session, E.revealedDefects(F.session)); stage.frame(true); return; }
    if (t.dataset.test) { await runTestUI(t.dataset.test); return; }
    if (t.dataset.t === "forge") switchTab("forge");
    if (t.dataset.t === "hone" && F.session) { E.resharpen(F.session); stage.setBlade(currentView(), false); buzz(12); toast("Fresh edge"); renderTest(); }
  });
}

// ---------------------------------------------------------------------------
// Book tab: combo book, codex, settings, credits
// ---------------------------------------------------------------------------
const B = { q: "", view: "combos" as "combos" | "codex" | "settings" };
const rangeSet = (key: string, label: string, min: number, max: number, step: number, val: number) =>
  `<div class="field"><label for="set-${key}">${label}</label><output>${Math.round(val * 100)}%</output><input id="set-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-disp="${key}" style="--p:${((val - min) / (max - min)) * 100}%"></div>`;
function renderBook() {
  const entries = Object.entries(save.combos).sort((a, b) => RARITY_ORDER.indexOf(b[1].rarity) - RARITY_ORDER.indexOf(a[1].rarity) || b[1].best - a[1].best);
  const space = E.comboSpace(E.MATERIALS.length, 4);
  const byR = RARITY_ORDER.map((r) => entries.filter(([, e]) => e.rarity === r).length);
  const head = `<section class="card me"><div class="row between"><div><small class="muted">Rank</small><h2>${rankName()}</h2></div><div class="score"><b>${Math.round(save.rep)}</b><small>reputation</small></div></div>
    <div class="kv four"><div><small>Forged</small><b>${save.forged}</b></div><div><small>Combos</small><b>${entries.length}</b></div><div><small>Alloys</small><b>${save.alloys.length}</b></div><div><small>Skill</small><b>${Math.round(skill() * 100)}</b></div></div></section>
    <div class="seg big">${(["combos", "codex", "settings"] as const).map((v) => `<button class="chip${B.view === v ? " on" : ""}" data-bv="${v}">${v === "combos" ? "Combo Book" : v === "codex" ? "Codex" : "Settings"}</button>`).join("")}</div>`;
  let body = "";
  if (B.view === "combos") {
    body = `<section class="card"><p class="small">${entries.length.toLocaleString()} of ${space.toLocaleString()} combos found (${(entries.length / space * 100).toPrecision(2)}%).</p>
      <div class="rbar">${RARITY_ORDER.map((r, i) => `<span class="r-${r}"><b>${byR[i]}</b>${r}</span>`).join("")}</div></section>
      ${entries.length ? entries.map(([k, e]) => `<button class="bookrow r-${e.rarity}" data-bk="${esc(k)}"><span class="rar">${e.rarity}</span><b>${esc(e.name)}</b><small>${e.ids.map((id) => esc(E.MATERIALS.find((m) => m.id === id)?.name ?? id)).join(" + ")}</small><i>${e.forged ? `${e.forged}× forged` : "scouted"}${e.best ? ` · best ${e.best}` : ""}</i></button>`).join("") : `<p class="muted card">Nothing yet. Forge a stack, or roll the dice in the Lab.</p>`}`;
  } else if (B.view === "codex") {
    const list = E.MATERIALS.filter((m) => !B.q || (m.name + m.id + m.family).toLowerCase().includes(B.q));
    body = `<input class="search" type="search" placeholder="Search the codex" value="${esc(B.q)}" id="codexQ">
      ${list.map((m) => `<div class="mrow static"><span class="sw" style="background:${esc(m.color)}"></span><span class="mt"><b>${esc(m.name)}</b><small>${esc(compLine(m))}</small>${m.notes ? `<small class="muted">${esc(m.notes)}</small>` : ""}</span><span class="fam">${esc(famOf(m))}</span></div>`).join("")}`;
  } else {
    body = `<section class="card settings">
      <div class="field row between"><label>Haptics</label><label class="switch"><input type="checkbox" data-set="haptics" ${save.haptics ? "checked" : ""}><span></span></label></div>
      <div class="field"><label>Graphics</label><div class="seg">${[[1, "High (bloom)"], [0, "Battery saver"]].map(([q, n]) => `<button class="chip${save.quality === q ? " on" : ""}" data-set="quality" data-v="${q}">${n}</button>`).join("")}</div></div>
      <div class="field"><label>Default handle (quick forge)</label><div class="seg scroll">${Object.entries(HANDLES).map(([w, h]) => `<button class="chip${F.wood === w ? " on" : ""}" data-set="wood" data-v="${w}">${esc(h.name)}</button>`).join("")}</div></div>
      <button class="btn danger" data-set="reset">Reset progress</button>
    </section>
    <section class="card settings"><h3>${icon("sun")} Display</h3>
      <div class="field"><label>Interface contrast</label><div class="seg">${([["standard", "Standard"], ["high", "High"], ["soft", "Soft"]] as const).map(([k, n]) => `<button class="chip${save.display.ui === k ? " on" : ""}" data-set="ui" data-v="${k}">${n}</button>`).join("")}</div></div>
      ${rangeSet("contrast", "3D contrast", 0.7, 1.5, 0.05, save.display.contrast)}
      ${rangeSet("bright", "3D brightness", 0.5, 1.6, 0.05, save.display.bright)}
      <div class="field"><label>Background</label><div class="seg scroll">${([["auto", "Auto"], ["workshop", "Workshop"], ["studio", "Studio"], ["warehouse", "Warehouse"], ["dark", "Plain dark"], ["light", "Plain light"]] as const).map(([k, n]) => `<button class="chip${save.display.bg === k ? " on" : ""}" data-set="bg" data-v="${k}">${n}</button>`).join("")}</div></div>
      ${rangeSet("blur", "Background blur", 0, 1, 0.05, save.display.blur)}
      <div class="field"><label>Camera lock</label><div class="seg">${([["off", "Free"], ["zoom", "Lock zoom"], ["all", "Lock zoom & turn"]] as const).map(([k, n]) => `<button class="chip${save.display.lock === k ? " on" : ""}" data-set="lock" data-v="${k}">${n}</button>`).join("")}</div><small class="muted">Also on the padlock button on the 3D view.</small></div>
    </section>
    <section class="card credits"><h3>Credits & licences</h3>
      <p><b>Physics</b> — BladeMania engine.</p>
      <p><b>Lighting</b> — HDRIs from Poly Haven (CC0), via pmndrs/assets on GitHub.</p>
      <p><b>Handle wood & cord</b> — scanned PBR textures from KhronosGroup/glTF-Sample-Assets: ChairDamaskPurplegold (© Wayfair, CC BY 4.0) and SheenWoodLeatherSofa (CC BY 4.0 / CC0).</p>
      <p><b>Gel dummy skull</b> — "Scattering Skull" by Vladimir Petkovic (CC0), from KhronosGroup/glTF-Sample-Assets, decimated to 11k triangles with glTF-Transform and meshoptimizer.</p>
      <p><b>Icons</b> — game-icons.net (CC BY 3.0) by Lorc, Delapouite, Skoll, sbed, Carl Olsen, Willdabeast, Faithtoken, Cathelineau and contributors, via iconify/icon-sets.</p>
      <p><b>Type</b> — Barlow by Jeremy Tribby (SIL Open Font License), via google/fonts.</p>
      <p><b>Renderer</b> — three.js (MIT).</p>
    </section>`;
  }
  $("#p-book").innerHTML = head + body;
}
function wireBook() {
  const root = $("#p-book");
  root.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.disp) {
      const k = t.dataset.disp as "contrast" | "bright" | "blur";
      save.display[k] = Number(t.value);
      t.style.setProperty("--p", ((Number(t.value) - Number(t.min)) / (Number(t.max) - Number(t.min))) * 100 + "%");
      t.parentElement!.querySelector("output")!.textContent = Math.round(Number(t.value) * 100) + "%";
      applyDisplay(); persist(); return;
    }
    if (t.id === "codexQ") { B.q = t.value.toLowerCase(); clearTimeout((wireBook as any).h); (wireBook as any).h = setTimeout(() => { renderBook(); const i = $("#codexQ") as HTMLInputElement; i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); }
  });
  root.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.set === "haptics") { save.haptics = t.checked; localStorage.setItem("bm:haptics", t.checked ? "on" : "off"); persist(); buzz(20); }
  });
  root.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-bv],[data-set],[data-bk]");
    if (!t) return;
    if (t.dataset.bv) { B.view = t.dataset.bv as any; renderBook(); return; }
    if (t.dataset.bk) { const en = save.combos[t.dataset.bk]; if (en) { L.ids = en.ids.filter((id) => E.MATERIALS.some((m) => m.id === id)); L.mode = "combo"; renderLab(); switchTab("lab"); } return; }
    switch (t.dataset.set) {
      case "quality": save.quality = Number(t.dataset.v); stage.setQuality(save.quality); persist(); renderBook(); break;
      case "wood": F.wood = t.dataset.v!; stage.setBlade(F.blade ? currentView() : forgeView(null), false); if (!F.blade) preview(); renderBook(); break;
      case "ui": save.display.ui = t.dataset.v as Display["ui"]; applyDisplay(); persist(); renderBook(); break;
      case "bg": save.display.bg = t.dataset.v as BackdropEnv; applyDisplay(); persist(); renderBook(); break;
      case "lock": save.display.lock = t.dataset.v as LockMode; applyDisplay(); persist(); renderBook(); break;
      case "reset": if (confirm("Reset all progress, combos and alloys?")) { localStorage.removeItem(SAVE_KEY); location.reload(); } break;
    }
  });
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
type Tab = "forge" | "lab" | "test" | "book";
let tab: Tab = "forge";
function switchTab(t: Tab) {
  tab = t;
  $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $$(".page").forEach((p) => (p.hidden = p.id !== "p-" + t));
  if (stage.dummyOn && t !== "test") { stage.exitDummy(); stage.setBlade(currentView(), true); }
  if (t === "test" && T.cat === "Gel dummy" && F.session) stage.enterDummy();
  stage.setMood(t === "test" ? "test" : t === "lab" ? "lab" : "forge");
  if (!stage.dummyOn) stage.clearProps();
  if (t !== "test") stage.clearMarkers();
  if (t === "test") renderTest();
  if (t === "book") renderBook();
  if (t === "lab") renderLab();
  $("#panel").scrollTop = 0;
  buzz(6);
}

function boot() {
  $(".tabs").innerHTML = ([["forge", "anvil-impact", "Forge"], ["lab", "fizzing-flask", "Lab"], ["test", "crossed-swords", "Test"], ["book", "open-book", "Book"]] as const)
    .map(([k, ic, n]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${icon(ic)}<span>${n}</span></button>`).join("");
  $(".tabs").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
    if (b) switchTab(b.dataset.tab as Tab);
  });
  // Android back button (via the WebView shell) closes sheets / steps back.
  (window as any).bmBack = () => {
    if ($("#sheet").classList.contains("on")) { ($(".scrim") as HTMLElement).click(); return true; }
    if ($("#overlay").classList.contains("on")) { ($("[data-g]") as HTMLElement)?.click(); return true; }
    if (tab !== "forge") { switchTab("forge"); return true; }
    return false;
  };
  const lb = document.createElement("button");
  lb.id = "lockBtn";
  $("#stageWrap").appendChild(lb);
  lb.addEventListener("click", () => {
    const order: LockMode[] = ["off", "zoom", "all"];
    save.display.lock = order[(order.indexOf(save.display.lock) + 1) % 3];
    applyDisplay(); persist(); buzz(10);
    toast(save.display.lock === "off" ? "View unlocked" : save.display.lock === "zoom" ? "Zoom locked" : "Zoom and turning locked");
    if (tab === "book") renderBook();
  });
  applyDisplay();
  wireForge(); wireLab(); wireTest(); wireBook();
  applyRecommended();
  renderForge(); renderLab(); renderTest(); renderBook();
  $$(".page").forEach((p) => (p.hidden = p.id !== "p-forge"));
  preview();
  $("#boot")?.remove();
}
boot();
