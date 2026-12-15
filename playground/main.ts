// BladeMania playground UI — drives the physics engine in the browser.
import * as E from "../src/engine/index.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : "–");

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
type Field =
  | { key: string; label: string; type: "range"; min: number; max: number; step: number; unit?: string }
  | { key: string; label: string; type: "select"; options: [string, string][] }
  | { key: string; label: string; type: "check" };
interface StepDef { id: string; title: string; on: boolean; fields: Field[]; v: Record<string, any>; show?: () => boolean; tip?: () => string }

const state = {
  bladeType: "chefs",
  construction: "pattern-welded" as E.Construction,
  body: [{ materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }] as E.StackItem[],
  core: [{ materialId: "white2", weight: 1 }] as E.StackItem[],
  skill: 0.6,
  seed: "anvil-1",
  blade: null as E.Blade | null,
  session: null as E.Session | null,
};

const matOptions = () => E.MATERIALS.map((m) => [m.id, m.name] as [string, string]);
const opt = (o: [string, string][], sel: string) => o.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(t)}</option>`).join("");

const QUENCH_OPTS = Object.entries(E.QUENCH_MEDIA).map(([k, v]) => [k, v.name] as [string, string]);
const PATTERN_OPTS = (Object.keys(E.PATTERNS) as E.PatternKind[]).filter((k) => !["mono", "mokume", "wootz", "canister"].includes(k)).map((k) => [k, E.PATTERNS[k].name] as [string, string]);
const multi = () => state.construction !== "mono" && state.construction !== "wootz";

const STEPS: StepDef[] = [
  { id: "prep", title: "Prep & flux", on: true, v: { cleanliness: 0.9, atmosphere: "flux" }, fields: [
    { key: "cleanliness", label: "Surface cleanliness", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "atmosphere", label: "Protection", type: "select", options: [["open", "None"], ["flux", "Borax flux"], ["canister", "Sealed canister"], ["inert", "Inert gas"]] },
  ] },
  { id: "forge-weld", title: "Forge weld", on: true, show: multi, v: { tempC: 1260, seconds: 40, pressure: 0.7 }, fields: [
    { key: "tempC", label: "Welding heat", type: "range", min: 700, max: 1450, step: 5, unit: "°C" },
    { key: "seconds", label: "Time at heat", type: "range", min: 5, max: 3600, step: 5, unit: "s" },
    { key: "pressure", label: "Hammer → press", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "restack", title: "Cut & restack", on: true, show: multi, v: { pieces: 4, times: 3, tempC: 1250, seconds: 30, pressure: 0.7 }, fields: [
    { key: "pieces", label: "Pieces per restack", type: "range", min: 2, max: 8, step: 1 },
    { key: "times", label: "Restacks", type: "range", min: 1, max: 6, step: 1 },
    { key: "tempC", label: "Welding heat", type: "range", min: 700, max: 1450, step: 5, unit: "°C" },
    { key: "seconds", label: "Time at heat", type: "range", min: 5, max: 600, step: 5, unit: "s" },
    { key: "pressure", label: "Hammer → press", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "pattern", title: "Pattern work", on: true, show: () => state.construction === "pattern-welded" || state.construction === "san-mai" || state.construction === "warikomi", v: { kind: "ladder", tempC: 1150, frequency: 7, amplitude: 0.6 }, fields: [
    { key: "kind", label: "Pattern", type: "select", options: PATTERN_OPTS },
    { key: "tempC", label: "Working heat", type: "range", min: 700, max: 1350, step: 5, unit: "°C" },
    { key: "frequency", label: "Feature density", type: "range", min: 2, max: 16, step: 1 },
    { key: "amplitude", label: "Depth", type: "range", min: 0.1, max: 1, step: 0.05 },
  ] },
  { id: "wootz", title: "Wootz cycling", on: true, show: () => state.construction === "wootz", v: { tempC: 880, cycles: 8 }, fields: [
    { key: "tempC", label: "Cycle heat", type: "range", min: 700, max: 1100, step: 5, unit: "°C" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 12, step: 1 },
  ] },
  { id: "shape", title: "Forge to shape", on: true, v: { tempC: 1100, finishTempC: 870, heats: 6, forgedEdgeMm: 1.5 }, fields: [
    { key: "tempC", label: "Forging heat", type: "range", min: 600, max: 1350, step: 5, unit: "°C" },
    { key: "finishTempC", label: "Finishing heat", type: "range", min: 600, max: 1200, step: 5, unit: "°C" },
    { key: "heats", label: "Heats", type: "range", min: 1, max: 20, step: 1 },
    { key: "forgedEdgeMm", label: "Edge left by forging", type: "range", min: 0.3, max: 3, step: 0.1, unit: "mm" },
  ] },
  { id: "normalize", title: "Normalise", on: true, v: { tempC: 870, cycles: 1, refineCycles: 2 }, fields: [
    { key: "tempC", label: "Normalising heat", type: "range", min: 700, max: 1100, step: 5, unit: "°C" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 3, step: 1 },
    { key: "refineCycles", label: "Grain-refining cycles", type: "range", min: 0, max: 4, step: 1 },
  ] },
  { id: "anneal", title: "Anneal", on: false, v: { tempC: 760 }, fields: [{ key: "tempC", label: "Annealing heat", type: "range", min: 600, max: 900, step: 5, unit: "°C" }] },
  { id: "rough-grind", title: "Rough grind", on: true, v: { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 0.9, plungeRadiusMm: 3 }, fields: [
    { key: "removalMm", label: "Removed per side", type: "range", min: 0, max: 1.5, step: 0.05, unit: "mm" },
    { key: "behindEdgeMm", label: "Edge thickness before HT", type: "range", min: 0.2, max: 3, step: 0.1, unit: "mm" },
    { key: "symmetry", label: "Bevel symmetry", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "plungeRadiusMm", label: "Plunge-line radius", type: "range", min: 0, max: 5, step: 0.1, unit: "mm" },
  ] },
  { id: "austenitize", title: "Harden: austenitise", on: true, v: { tempC: 815, soakMin: 5, atmosphere: "oven", clay: false }, fields: [
    { key: "tempC", label: "Hardening heat", type: "range", min: 650, max: 1250, step: 5, unit: "°C" },
    { key: "soakMin", label: "Soak", type: "range", min: 0, max: 60, step: 1, unit: "min" },
    { key: "atmosphere", label: "Heat source", type: "select", options: [["open-forge", "Open forge"], ["oven", "Kiln"], ["foil", "Kiln, foil-wrapped"], ["salt", "Salt pot"]] },
    { key: "clay", label: "Clay coat (hamon)", type: "check" },
  ] },
  { id: "quench", title: "Quench", on: true, v: { medium: "fast-oil", agitation: 0.5, interrupted: false, straightEntry: 0.95 }, fields: [
    { key: "medium", label: "Quenchant", type: "select", options: QUENCH_OPTS },
    { key: "agitation", label: "Agitation", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "straightEntry", label: "Straight entry", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "interrupted", label: "Interrupted quench", type: "check" },
  ] },
  { id: "cryo", title: "Cryo", on: false, v: { tempC: "-78", delayHours: 0 }, fields: [
    { key: "tempC", label: "Bath", type: "select", options: [["-78", "Dry ice −78 °C"], ["-196", "Liquid nitrogen −196 °C"]] },
    { key: "delayHours", label: "Delay after quench", type: "range", min: 0, max: 24, step: 1, unit: "h" },
  ] },
  { id: "temper", title: "Temper", on: true, v: { tempC: 200, hours: 2, cycles: 2, straighten: false }, fields: [
    { key: "tempC", label: "Tempering heat", type: "range", min: 100, max: 650, step: 5, unit: "°C" },
    { key: "hours", label: "Hours per cycle", type: "range", min: 0.5, max: 4, step: 0.5, unit: "h" },
    { key: "cycles", label: "Cycles", type: "range", min: 1, max: 4, step: 1 },
    { key: "straighten", label: "Straighten between cycles", type: "check" },
  ] },
  { id: "final-grind", title: "Final grind", on: true, v: { behindEdgeMm: 0.3, edgeAngle: 32, grind: "flat", coolant: "wet", aggression: 0.4 }, fields: [
    { key: "behindEdgeMm", label: "Thickness behind edge", type: "range", min: 0.05, max: 1.5, step: 0.05, unit: "mm" },
    { key: "edgeAngle", label: "Edge angle (inclusive)", type: "range", min: 10, max: 70, step: 1, unit: "°" },
    { key: "grind", label: "Grind", type: "select", options: [["flat", "Flat"], ["full-flat", "Full flat"], ["hollow", "Hollow"], ["convex", "Convex"], ["scandi", "Scandi"], ["chisel", "Chisel"], ["sabre", "Sabre"]] },
    { key: "coolant", label: "Cooling", type: "select", options: [["wet", "Wet belt"], ["dunk", "Dunk often"], ["none", "Dry"]] },
    { key: "aggression", label: "Belt pressure", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "finish", title: "Etch & colour", on: true, v: { etchant: "ferric-chloride", etchDepth: 0.7, heatColorC: 0, anodizeV: 0, patina: false, kurouchi: false }, fields: [
    { key: "etchant", label: "Etchant", type: "select", options: [["none", "None (polished)"], ["ferric-chloride", "Ferric chloride"], ["coffee", "Instant coffee"], ["muriatic", "Muriatic acid"]] },
    { key: "etchDepth", label: "Etch depth", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "heatColorC", label: "Heat colour (0 = off)", type: "range", min: 0, max: 650, step: 5, unit: "°C" },
    { key: "anodizeV", label: "Titanium anodise (0 = off)", type: "range", min: 0, max: 120, step: 1, unit: "V" },
    { key: "patina", label: "Patina (mokume metals)", type: "check" },
    { key: "kurouchi", label: "Kurouchi (leave forge scale)", type: "check" },
  ] },
  { id: "sharpen", title: "Sharpen", on: true, v: { grit: "3000", strop: true, consistency: 0.85 }, fields: [
    { key: "grit", label: "Final grit", type: "select", options: ["220", "400", "600", "1000", "3000", "6000", "8000", "12000"].map((g) => [g, g + " grit"] as [string, string]) },
    { key: "strop", label: "Strop", type: "check" },
    { key: "consistency", label: "Angle consistency", type: "range", min: 0, max: 1, step: 0.05 },
  ] },
];
const S = (id: string) => STEPS.find((s) => s.id === id)!;

// ---------------------------------------------------------------------------
// Billet editor
// ---------------------------------------------------------------------------
function matRows(list: E.StackItem[], host: string) {
  $(host).innerHTML = list.map((it, i) => `<div class="mat">
    <select data-l="${host}" data-i="${i}" data-k="m" aria-label="Material ${i + 1}">${opt(matOptions(), it.materialId)}</select>
    <input type="number" min="0.1" max="10" step="0.1" value="${it.weight}" data-l="${host}" data-i="${i}" data-k="w" aria-label="Thickness share">
    <button class="btn small" data-l="${host}" data-i="${i}" data-k="x" aria-label="Remove"${list.length < 2 ? " disabled" : ""}>✕</button></div>`).join("");
}
function renderBillet() {
  $("bladeType").innerHTML = opt(E.BLADE_TYPES.map((b) => [b.id, b.name] as [string, string]), state.bladeType);
  $("construction").innerHTML = opt([["mono", "Mono-steel (honyaki)"], ["pattern-welded", "Pattern-welded Damascus"], ["san-mai", "San-mai (core + cladding)"], ["warikomi", "Warikomi (wrapped core)"], ["canister", "Canister / powder"], ["mokume", "Mokume-gane"], ["wootz", "Wootz crucible"]], state.construction);
  matRows(state.body, "bodyMats");
  matRows(state.core, "coreMats");
  $("coreBox").hidden = !(state.construction === "san-mai" || state.construction === "warikomi");
  $("bodyHead").textContent = state.construction === "san-mai" || state.construction === "warikomi" ? "Cladding stack" : state.construction === "mono" || state.construction === "wootz" ? "Steel" : "Layer stack (repeats as you restack)";
  $("addBody").hidden = state.construction === "mono" || state.construction === "wootz";
  $("skillV").textContent = fmt(state.skill * 100) + "%";
}
function onMatEvent(e: Event) {
  const t = e.target as HTMLInputElement;
  const l = t.dataset.l, i = Number(t.dataset.i), k = t.dataset.k;
  if (!l) return;
  const list = l === "bodyMats" ? state.body : state.core;
  if (k === "m") list[i].materialId = t.value;
  if (k === "w") list[i].weight = Math.max(0.1, Number(t.value) || 1);
  if (k === "x" && e.type === "click") list.splice(i, 1);
  if (k === "x" || k === "m") { renderBillet(); applyRecommended(false); renderSteps(); }
}

// ---------------------------------------------------------------------------
// Steps UI
// ---------------------------------------------------------------------------
function fieldHtml(s: StepDef, f: Field) {
  const id = `f-${s.id}-${f.key}`;
  const v = s.v[f.key];
  if (f.type === "range") return `<label for="${id}">${esc(f.label)} <span class="val" id="${id}-v">${fmt(v, f.step < 1 ? (f.step < 0.1 ? 2 : 1) : 0)}${f.unit ? " " + f.unit : ""}</span></label><input type="range" id="${id}" data-s="${s.id}" data-k="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}">`;
  if (f.type === "select") return `<label for="${id}">${esc(f.label)}</label><select id="${id}" data-s="${s.id}" data-k="${f.key}">${opt(f.options, String(v))}</select>`;
  return `<label class="row" style="gap:8px;color:var(--ink)"><input type="checkbox" class="chk" id="${id}" data-s="${s.id}" data-k="${f.key}"${v ? " checked" : ""}> ${esc(f.label)}</label>`;
}
function renderSteps() {
  const open = new Set([...document.querySelectorAll<HTMLDetailsElement>(".step[open]")].map((d) => d.dataset.id));
  $("steps").innerHTML = STEPS.filter((s) => !s.show || s.show()).map((s) => `<details class="step${s.on ? "" : " off"}" data-id="${s.id}"${open.has(s.id) ? " open" : ""}>
    <summary><input type="checkbox" class="chk" data-on="${s.id}"${s.on ? " checked" : ""} aria-label="Do this step"><h3>${esc(s.title)}</h3><span class="muted">${esc(stepSummary(s))}</span></summary>
    <div class="body">${s.fields.map((f) => fieldHtml(s, f)).join("")}${s.tip ? `<div class="tip">${esc(s.tip())}</div>` : ""}</div></details>`).join("");
}
function stepSummary(s: StepDef) {
  const v = s.v;
  switch (s.id) {
    case "forge-weld": case "shape": case "normalize": case "austenitize": case "temper": return `${v.tempC} °C`;
    case "restack": return `×${v.pieces} ${v.times}×`;
    case "quench": return E.QUENCH_MEDIA[v.medium as E.QuenchMedium].name;
    case "pattern": return E.PATTERNS[v.kind as E.PatternKind].name;
    case "final-grind": return `${v.edgeAngle}°`;
    case "sharpen": return `${v.grit} grit`;
    default: return "";
  }
}
function onStepEvent(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t.dataset.on) {
    const s = S(t.dataset.on);
    s.on = t.checked;
    t.closest(".step")!.classList.toggle("off", !s.on);
    return;
  }
  const s = t.dataset.s ? S(t.dataset.s) : null;
  if (!s) return;
  const f = s.fields.find((x) => x.key === t.dataset.k)!;
  s.v[f.key] = f.type === "check" ? t.checked : f.type === "range" ? Number(t.value) : t.value;
  if (f.type === "range") {
    const out = document.getElementById(`${t.id}-v`);
    if (out) out.textContent = fmt(s.v[f.key], f.step < 1 ? (f.step < 0.1 ? 2 : 1) : 0) + (f.unit ? " " + f.unit : "");
  }
  const sum = t.closest(".step")?.querySelector("summary .muted");
  if (sum) sum.textContent = stepSummary(s);
}

/** Fill in recommended values from the chemistry. */
function applyRecommended(all = true) {
  const edgeList = state.construction === "san-mai" || state.construction === "warikomi" ? state.core : state.body;
  const steel = edgeList.map((x) => E.getMaterial(x.materialId)).find((m) => m.base === "Fe" && !m.hvFixed) ?? E.getMaterial(edgeList[0].materialId);
  const rec = E.recommendHeatTreat(steel.id);
  const mats = [...state.body, ...(S("austenitize") && (state.construction === "san-mai" || state.construction === "warikomi") ? state.core : [])].map((x) => E.getMaterial(x.materialId));
  // Weld window from the first pair; forging window across all.
  if (mats.length > 1) {
    const j = E.analyzeJoin(mats[0], mats[1]);
    if (j.window.max > j.window.min) {
      S("forge-weld").v.tempC = Math.round((j.window.max - 20) / 5) * 5;
      S("restack").v.tempC = Math.round((j.window.max - 30) / 5) * 5;
      S("forge-weld").v.seconds = j.method === "diffusion-bond" ? 2400 : 40;
      if (j.needsInert) S("prep").v.atmosphere = "canister";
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
  S("austenitize").tip = () => rec.austenitizeC ? `Chemistry says: ${rec.austenitizeC} °C, ${rec.soakMin} min, ${E.QUENCH_MEDIA[rec.quench].name}, temper ${rec.temperC} °C ×${rec.temperCycles}${rec.cryo ? ", cryo" : ""}. ${rec.notes.join(" ")}` : rec.notes.join(" ");
  const bt = E.getBladeType(state.bladeType);
  S("final-grind").v.edgeAngle = bt.edgeAngle;
  S("final-grind").v.grind = bt.grind;
  S("final-grind").v.behindEdgeMm = bt.behindEdgeMm;
  S("austenitize").v.clay = bt.id === "katana" || bt.id === "wakizashi" || bt.id === "naginata";
}

// ---------------------------------------------------------------------------
// Forge
// ---------------------------------------------------------------------------
function forge() {
  const v = (id: string) => S(id).v;
  const on = (id: string) => S(id).on && (!S(id).show || S(id).show!());
  let b = E.createBillet({ construction: state.construction, body: state.body, core: state.core, bladeTypeId: state.bladeType, seed: state.seed, skill: state.skill });
  if (on("prep")) b = E.prepBillet(b, { cleanliness: v("prep").cleanliness, atmosphere: v("prep").atmosphere });
  if (on("forge-weld")) b = E.forgeWeld(b, { tempC: v("forge-weld").tempC, seconds: v("forge-weld").seconds, pressure: v("forge-weld").pressure });
  if (on("restack")) b = E.restack(b, { pieces: v("restack").pieces, times: v("restack").times, tempC: v("restack").tempC, seconds: v("restack").seconds, pressure: v("restack").pressure });
  if (on("pattern")) b = E.manipulatePattern(b, { kind: v("pattern").kind, tempC: v("pattern").tempC, frequency: v("pattern").frequency, amplitude: v("pattern").amplitude });
  if (on("wootz")) b = E.wootzCycle(b, { tempC: v("wootz").tempC, cycles: v("wootz").cycles });
  if (on("shape")) b = E.forgeToShape(b, { tempC: v("shape").tempC, finishTempC: v("shape").finishTempC, heats: v("shape").heats, forgedEdgeMm: v("shape").forgedEdgeMm });
  if (on("normalize")) b = E.normalize(b, { tempC: v("normalize").tempC, cycles: v("normalize").cycles, refineCycles: v("normalize").refineCycles });
  if (on("anneal")) b = E.anneal(b, { tempC: v("anneal").tempC });
  if (on("rough-grind")) b = E.roughGrind(b, { removalMm: v("rough-grind").removalMm, behindEdgeMm: v("rough-grind").behindEdgeMm, symmetry: v("rough-grind").symmetry, plungeRadiusMm: v("rough-grind").plungeRadiusMm });
  if (on("austenitize")) b = E.austenitize(b, { tempC: v("austenitize").tempC, soakS: v("austenitize").soakMin * 60, atmosphere: v("austenitize").atmosphere, clay: v("austenitize").clay });
  if (on("quench")) b = E.quench(b, { medium: v("quench").medium, agitation: v("quench").agitation, interrupted: v("quench").interrupted, straightEntry: v("quench").straightEntry });
  if (on("cryo")) b = E.cryo(b, { tempC: Number(v("cryo").tempC), delayHours: v("cryo").delayHours });
  if (on("temper")) b = E.temper(b, { tempC: v("temper").tempC, hours: v("temper").hours, cycles: v("temper").cycles, straighten: v("temper").straighten });
  if (on("final-grind")) b = E.finalGrind(b, { behindEdgeMm: v("final-grind").behindEdgeMm, edgeAngle: v("final-grind").edgeAngle, grind: v("final-grind").grind, coolant: v("final-grind").coolant, aggression: v("final-grind").aggression });
  if (on("finish")) b = E.applyFinish(b, { etchant: v("finish").etchant, etchDepth: v("finish").etchDepth, heatColorC: v("finish").heatColorC || null, anodizeV: v("finish").anodizeV || null, patina: v("finish").patina, kurouchi: v("finish").kurouchi });
  if (on("sharpen")) b = E.sharpen(b, { grit: Number(v("sharpen").grit), strop: v("sharpen").strop, consistency: v("sharpen").consistency });
  state.blade = b;
  state.session = E.startSession(b, state.seed + ":tg");
  renderForgeResult();
  renderTG();
  $("feed").innerHTML = `<p class="muted">Fresh blade on the bench. Pick a test.</p>`;
}

function renderForgeResult() {
  const b = state.blade!;
  $("log").innerHTML = b.log.map((l) => `<li>${esc(l)}</li>`).join("");
  const a = E.appraise(b);
  const r = (x: [number, number], d = 0) => `${fmt(x[0], d)}–${fmt(x[1], d)}`;
  $("appraisal").innerHTML = [
    ["Edge hardness", r(a.edgeHRC) + " HRC"], ["Toughness", r(a.toughness) + " ft-lb"], ["Edge retention", r(a.edgeRetention) + " mm card"],
    ["Corrosion resistance", r(a.corrosion, 1) + " / 10"], ["Blade mass", a.massG + " g"], ["Layers", String(E.totalLayers(b))],
  ].map(([k, v]) => `<div class="est"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("") + (a.notes.length ? `<p class="muted" style="grid-column:1/-1;margin:0">${esc(a.notes.join(" "))}</p>` : "");
  drawBlade();
}

// ---------------------------------------------------------------------------
// Blade rendering
// ---------------------------------------------------------------------------
function drawBlade() {
  const cv = $("blade") as HTMLCanvasElement;
  const ctx = cv.getContext("2d")!;
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const b = state.blade;
  const bt = E.getBladeType(b?.bladeTypeId ?? state.bladeType);
  const destroyed = !!state.session?.destroyed;
  const x0 = 120, x1 = 960;
  const len = x1 - x0;
  const ratio = bt.widthMm / bt.lengthMm;
  const h = Math.max(26, Math.min(150, ratio * len * (bt.cls === "sword" ? 2.6 : 1.4)));
  const top = (H - h) / 2 - (bt.curved ? 12 : 0);
  const sori = bt.curved ? 26 : 0;
  const spineY = (u: number) => top + sori * (1 - (2 * u - 1) ** 2) * -1 + sori;
  const profile = (u: number) => {
    if (bt.cls === "axe") return 0.55 + 0.45 * Math.sin(Math.min(1, u * 1.3) * Math.PI / 2);
    const tipStart = bt.cls === "sword" ? 0.88 : bt.id === "nakiri" || bt.id === "cleaver" ? 0.98 : 0.62;
    if (u < tipStart) return 1;
    const t = (u - tipStart) / (1 - tipStart);
    return Math.max(0.04, Math.cos(t * Math.PI / 2));
  };
  const edgeY = (u: number) => spineY(u) + h * profile(u);
  // Tang / handle
  ctx.fillStyle = "#3b2a1e";
  ctx.beginPath();
  ctx.roundRect(20, spineY(0) + h * 0.15, x0 - 14, h * 0.62, 10);
  ctx.fill();
  ctx.fillStyle = "#6b5a49";
  ctx.fillRect(x0 - 12, spineY(0) - 4, 10, h + 8);
  if (!b) return;
  // Layer sequence
  const body = b.sections.find((s) => s.role === "body")!;
  const core = b.sections.find((s) => s.role === "core");
  const seqBody = body.items.map((i) => i.materialId);
  const layersVis = Math.max(1, Math.min(E.totalLayers(b), b.pattern.kind === "mono" ? 1 : 34));
  const colors = new Map<string, number[]>();
  const rgb = (id: string) => {
    let c = colors.get(id);
    if (!c) {
      const hx = E.layerColor(id, b.finish);
      c = [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));
      colors.set(id, c);
    }
    return c;
  };
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const clay = b.ht.clay && b.ht.quench;
  const wootzOk = b.construction === "wootz" && b.wootzCycles >= 4;
  const breakU = 0.55;
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / len;
    const ys = spineY(u), ye = edgeY(u);
    for (let y = Math.max(0, Math.floor(ys)); y < Math.min(H, Math.ceil(ye)); y++) {
      const v = (y - ys) / Math.max(1, ye - ys);
      let id: string;
      const coreZone = core && (b.construction === "warikomi" ? v > 0.55 + 0.03 * Math.sin(u * 30) : v > 0.62 + 0.04 * Math.sin(u * 22));
      if (coreZone && core) id = core.items[0].materialId;
      else if (b.pattern.kind === "mono" || seqBody.length === 1) id = seqBody[0];
      else {
        const s = E.patternCoord(b.pattern, u, v);
        const li = ((Math.floor(s * layersVis) % seqBody.length) + seqBody.length) % seqBody.length;
        id = seqBody[li];
      }
      let [r, g, bl] = rgb(id);
      if (wootzOk) {
        const s = E.patternCoord({ kind: "wootz", seed: b.pattern.seed }, u, v);
        const k = Math.sin(s * 40) > 0.2 ? 1.25 : 0.8;
        r *= k; g *= k; bl *= k;
      }
      if (clay) {
        const line = 0.62 + 0.07 * Math.sin(u * 45) + 0.03 * Math.sin(u * 131);
        if (v > line) { r = r * 0.7 + 255 * 0.3; g = g * 0.7 + 255 * 0.3; bl = bl * 0.7 + 255 * 0.3; }
        else if (v > line - 0.03) { r = r * 0.5 + 240 * 0.5; g = g * 0.5 + 245 * 0.5; bl = bl * 0.5 + 250 * 0.5; }
      }
      // Bevel shading + highlight
      const bevel = v > 0.55 ? 1.12 : 0.94;
      const shine = 1 + 0.18 * Math.exp(-(((v - 0.35) / 0.12) ** 2));
      const k = bevel * shine;
      const o = (y * W + (destroyed && u > breakU ? Math.min(W - 1, x + 14) : x)) * 4;
      d[o] = Math.min(255, r * k); d[o + 1] = Math.min(255, g * k); d[o + 2] = Math.min(255, bl * k); d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Edge line & chips
  ctx.strokeStyle = "rgba(255,255,255,.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x < x1; x++) { const u = (x - x0) / len; ctx.lineTo(x, edgeY(u) - 0.5); }
  ctx.stroke();
  const ses = state.session;
  if (ses) {
    const rr = new E.Rng(b.id);
    ctx.fillStyle = "#14100d";
    for (const c of ses.chips) {
      const u = rr.range(0.1, 0.9);
      const x = x0 + u * len, y = edgeY(u);
      const s = 3 + c * 10;
      ctx.beginPath(); ctx.moveTo(x - s, y + 1); ctx.lineTo(x, y - s * 0.8); ctx.lineTo(x + s * 0.6, y + 1); ctx.fill();
    }
    if (destroyed) {
      ctx.strokeStyle = "#ff5a4f"; ctx.lineWidth = 2;
      const xb = x0 + breakU * len;
      ctx.beginPath();
      for (let y = spineY(breakU) - 4, i = 0; y < edgeY(breakU) + 4; y += 6, i++) ctx.lineTo(xb + (i % 2 ? 6 : -2), y);
      ctx.stroke();
    }
  }
  const mats = [...new Set(b.phases.map((p) => E.getMaterial(p.materialId).name))];
  $("stageInfo").innerHTML = [
    ["Blade", bt.name], ["Steel", mats.join(" + ")], ["Build", b.construction], ["Pattern", E.PATTERNS[b.pattern.kind].name], ["Layers", String(E.totalLayers(b))],
  ].map(([k, v]) => `<span>${esc(k)} <b>${esc(v)}</b></span>`).join("");
}

// ---------------------------------------------------------------------------
// Test grounds
// ---------------------------------------------------------------------------
const GROUPS: [string, string[]][] = [
  ["Sharpness", ["shave", "paper", "tomato", "catra"]],
  ["Slicing", ["cardboard", "nylon", "leather", "rawhide", "butcher", "fish"]],
  ["Chopping", ["rope", "bone", "pine", "oak", "bamboo", "tatami", "bottle"]],
  ["Metal & abuse", ["copper", "brass", "nail", "sheet", "mail", "armor", "granite", "spine", "pry", "flex"]],
  ["Lab", ["soak", "teardown"]],
];
function renderTests() {
  $("testGroups").innerHTML = GROUPS.map(([g, ids]) => `<h3 style="margin:10px 0 6px">${esc(g)}</h3><div class="tests">${ids.map((id) => {
    const t = E.getTest(id);
    return `<button class="btn" data-test="${id}" title="${esc(t.description)}">${esc(t.name)}</button>`;
  }).join("")}</div>`).join("");
}
function renderTG() {
  const s = state.session;
  if (!s) return;
  const bess = E.currentBess(s);
  ($("bessMark") as HTMLElement).style.left = `${Math.min(100, (Math.log10(Math.max(30, bess)) - Math.log10(30)) / (Math.log10(3000) - Math.log10(30)) * 100)}%`;
  $("tgStatus").innerHTML = `<div class="stat">${[
    ["BESS", fmt(bess)], ["Chips", String(s.chips.length)], ["Bent", fmt(s.setDeg, 1) + "°"], ["Status", s.destroyed ? "Broken" : s.delaminated ? "Delaminated" : "Intact"],
  ].map(([k, v]) => `<div class="est"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`;
  const found = E.revealedDefects(s);
  $("flaws").innerHTML = found.length ? found.map((d) => `<div class="flaw"><b>${esc(d.kind.replace(/-/g, " "))}</b> · ${esc(d.stage)}<br>${esc(d.description)}</div>`).join("") : "None yet.";
  drawBlade();
}
function runTest(id: string) {
  if (!state.session) forge();
  const r = E.runTest(state.session!, id);
  const evs = r.events.slice(0, 10).map((e) => `<div class="ev ${e.type}">${e.rep ? `#${e.rep} ` : ""}${esc(e.message)}${e.revealed.length ? `<div class="flaw"><b>Revealed</b> ${e.revealed.map(esc).join("<br>")}</div>` : ""}</div>`).join("");
  const more = r.events.length > 10 ? `<div class="ev">…${r.events.length - 10} more events</div>` : "";
  $("feed").insertAdjacentHTML("afterbegin", `<div class="rep"><h3>${esc(r.testName)} <span class="muted">score ${r.score}</span></h3><div class="v">${esc(r.verdict)}</div>${evs}${more}</div>`);
  renderTG();
}

// ---------------------------------------------------------------------------
// Codex
// ---------------------------------------------------------------------------
const ELEMS = ["C", "Mn", "Si", "Cr", "Ni", "Mo", "V", "W", "Co", "Nb", "N", "Cu"] as const;
const textbook = new Map<string, E.BladeProperties>();
function textbookProps(id: string) {
  let p = textbook.get(id);
  if (p) return p;
  const rec = E.recommendHeatTreat(id);
  let b = E.createBillet({ construction: "mono", body: [{ materialId: id, weight: 1 }], bladeTypeId: "hunter", seed: 1, skill: 1 });
  b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1050, finishTempC: 870, heats: 4 });
  b = E.normalize(b, { tempC: rec.normalizeC || 870, cycles: 1, refineCycles: 2 });
  b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 1, plungeRadiusMm: 3 });
  if (rec.austenitizeC) {
    b = E.austenitize(b, { tempC: rec.austenitizeC, soakS: rec.soakMin * 60, atmosphere: "foil" });
    b = E.quench(b, { medium: rec.quench, agitation: 0.5, straightEntry: 1 });
    if (rec.cryo) b = E.cryo(b, { tempC: -78, delayHours: 0 });
    b = E.temper(b, { tempC: rec.temperC, hours: 2, cycles: rec.temperCycles });
  }
  b = E.finalGrind(b, { behindEdgeMm: 0.4, edgeAngle: 30, coolant: "wet", aggression: 0.2 });
  p = E.computeProperties(b);
  textbook.set(id, p);
  return p;
}
function renderCodex() {
  const id = ($("cxMat") as HTMLSelectElement).value;
  const m = E.getMaterial(id);
  const comp = Object.entries(m.comp).filter(([, v]) => v).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${fmt(v as number, (v as number) < 0.1 ? 3 : 2)}%</td></tr>`).join("");
  const fw = E.forgingWindow(m);
  const rec = E.recommendHeatTreat(id);
  const p = textbookProps(id);
  const rows: [string, string][] = [
    ["Family", m.family + (m.pm ? " (powder metallurgy)" : "")],
    ["Forging window", fw.forgeable ? `${fw.min}–${fw.max} °C` : "Not forgeable"],
    ["Melts / burns", m.base === "Fe" ? `${fmt(E.solidusC(m))} / ${fmt(E.burnC(m))} °C` : `${fmt(E.solidusC(m))} °C`],
    ["Heat treat", rec.austenitizeC ? `${rec.austenitizeC} °C → ${E.QUENCH_MEDIA[rec.quench].name}${rec.cryo ? " → cryo" : ""} → ${rec.temperC} °C ×${rec.temperCycles}` : "Not hardenable"],
    ["Textbook edge", `${fmt(p.edgeHRC, 1)} HRC`],
    ["Toughness", `${fmt(p.edgeToughness, 1)} ft-lb`],
    ["Edge retention @30°", `${fmt(p.tccMm)} mm card`],
    ["Corrosion", `${fmt(p.corrosion, 1)} / 10`],
  ];
  $("cxInfo").innerHTML = `${m.notes ? `<p class="muted">${esc(m.notes)}</p>` : ""}<table><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</tbody></table><h3 style="margin-top:10px">Chemistry</h3><table><tbody>${comp}</tbody></table>`;
}
function renderJoin() {
  const a = E.getMaterial(($("jA") as HTMLSelectElement).value), b = E.getMaterial(($("jB") as HTMLSelectElement).value);
  const j = E.analyzeJoin(a, b);
  const rows: [string, string][] = [
    ["Method", j.method === "impossible" ? "Won't bond" : j.method === "forge-weld" ? "Forge weld" : "Diffusion bond"],
    ["Window", j.window.max > j.window.min ? `${Math.round(j.window.min)}–${Math.round(j.window.max)} °C` : "None"],
    ["Atmosphere", j.needsInert ? "Sealed can / inert gas" : "Flux is enough"],
    ["Expansion mismatch", `${fmt(j.cteMismatch, 1)} ×10⁻⁶/K`],
  ];
  $("jOut").innerHTML = `<table><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</tbody></table>${j.warnings.length ? `<ul class="warnl">${j.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : `<p class="muted">A friendly pair.</p>`}`;
}
function refreshMatSelects() {
  for (const id of ["cxMat", "jA", "jB"]) {
    const el = $(id) as HTMLSelectElement;
    const cur = el.value || (id === "jA" ? "1084" : id === "jB" ? "15n20" : "magnacut");
    el.innerHTML = opt(matOptions(), cur);
  }
  renderBillet();
}

// ---------------------------------------------------------------------------
// Routing & wiring
// ---------------------------------------------------------------------------
function route() {
  const v = (location.hash.slice(1) || "forge");
  const view = ["forge", "test-grounds", "codex"].includes(v) ? v : "forge";
  document.querySelectorAll("section.view").forEach((s) => s.classList.toggle("on", s.id === "v-" + view));
  document.querySelectorAll("nav a").forEach((a) => a.toggleAttribute("aria-current", (a as HTMLElement).dataset.v === view));
  document.querySelectorAll("nav a").forEach((a) => { if ((a as HTMLElement).dataset.v === view) a.setAttribute("aria-current", "page"); });
  if (view === "codex") { renderCodex(); renderJoin(); }
}

function init() {
  renderBillet();
  applyRecommended();
  renderSteps();
  renderTests();
  $("caElems").innerHTML = ELEMS.map((e) => `<div><label for="ca-${e}">${e}</label><input type="number" id="ca-${e}" min="0" max="40" step="0.01" value="${({ C: 1.0, Cr: 4, V: 2, Mn: 0.4 } as Record<string, number>)[e] ?? 0}"></div>`).join("");
  refreshMatSelects();

  $("bodyMats").addEventListener("change", onMatEvent);
  $("coreMats").addEventListener("change", onMatEvent);
  $("bodyMats").addEventListener("click", onMatEvent);
  $("coreMats").addEventListener("click", onMatEvent);
  $("addBody").addEventListener("click", () => { state.body.push({ materialId: state.body[state.body.length % 2]?.materialId ?? "1084", weight: 1 }); renderBillet(); });
  $("addCore").addEventListener("click", () => { state.core.push({ materialId: "white2", weight: 1 }); renderBillet(); });
  $("bladeType").addEventListener("change", (e) => { state.bladeType = (e.target as HTMLSelectElement).value; applyRecommended(false); renderSteps(); drawBlade(); });
  $("construction").addEventListener("change", (e) => {
    state.construction = (e.target as HTMLSelectElement).value as E.Construction;
    if (state.construction === "mokume") state.body = [{ materialId: "copper", weight: 1 }, { materialId: "nickelsilver", weight: 1 }, { materialId: "shakudo", weight: 1 }];
    if (state.construction === "wootz") state.body = [{ materialId: "wootz", weight: 1 }];
    if (state.construction === "mono") state.body = [state.body[0]];
    if (state.construction === "san-mai" && state.body.length < 1) state.body = [{ materialId: "410", weight: 1 }];
    renderBillet(); applyRecommended(); renderSteps();
  });
  $("skill").addEventListener("input", (e) => { state.skill = Number((e.target as HTMLInputElement).value); $("skillV").textContent = fmt(state.skill * 100) + "%"; });
  $("seed").addEventListener("change", (e) => { state.seed = (e.target as HTMLInputElement).value || "anvil"; });
  $("steps").addEventListener("input", onStepEvent);
  $("steps").addEventListener("change", onStepEvent);
  $("steps").addEventListener("click", (e) => { if ((e.target as HTMLElement).dataset.on) e.stopPropagation(); }, true);
  $("recBtn").addEventListener("click", () => { applyRecommended(); renderSteps(); });
  $("forgeBtn").addEventListener("click", () => { forge(); });
  $("testGroups").addEventListener("click", (e) => { const id = (e.target as HTMLElement).closest<HTMLElement>("[data-test]")?.dataset.test; if (id) runTest(id); });
  $("resharpen").addEventListener("click", () => { if (state.session && !state.session.destroyed) { E.resharpen(state.session); renderTG(); $("feed").insertAdjacentHTML("afterbegin", `<div class="rep"><h3>Resharpened</h3><div class="ev">Back to ${fmt(E.bessOf(state.session.r0))} BESS. Small chips ground out.</div></div>`); } });
  $("newSession").addEventListener("click", () => { if (state.blade) { state.session = E.startSession(state.blade, state.seed + ":" + Math.random()); $("feed").innerHTML = `<p class="muted">An identical blade from the same forging run.</p>`; renderTG(); } });
  $("absBtn").addEventListener("click", () => { for (const t of E.ABS_JOURNEYMAN) { if (state.session?.destroyed) break; runTest(t); } });
  $("cxMat").addEventListener("change", renderCodex);
  $("jA").addEventListener("change", renderJoin);
  $("jB").addEventListener("change", renderJoin);
  $("caAdd").addEventListener("click", () => {
    const comp: E.Composition = {};
    for (const e of ELEMS) { const v = Number(($(`ca-${e}`) as HTMLInputElement).value); if (v > 0) comp[e] = v; }
    const name = ($("caName") as HTMLInputElement).value.trim() || "Custom alloy";
    const id = "custom-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36);
    const m = E.customAlloy(id, name, comp, { pm: ($("caPm") as HTMLInputElement).checked });
    textbook.delete(id);
    refreshMatSelects();
    ($("cxMat") as HTMLSelectElement).value = id;
    renderCodex();
    const p = textbookProps(id);
    $("caOut").textContent = `${m.name} added. Textbook blade: ${fmt(p.edgeHRC, 1)} HRC, ${fmt(p.edgeToughness, 1)} ft-lb, ${fmt(p.tccMm)} mm card, corrosion ${fmt(p.corrosion, 1)}/10.`;
  });
  window.addEventListener("hashchange", route);
  route();
  forge();
}
init();
