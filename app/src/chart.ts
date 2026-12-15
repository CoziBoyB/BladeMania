// Quench cooling chart: edge vs spine temperature over (log) time, with the
// steel's Ms line and the textbook pearlite nose. Touch/hover scrubs a readout.

import type { QuenchCurve } from "../../src/engine/index.js";

const C = { surface: "#1f1915", text: "#efe6dc", dim: "#b3a597", grid: "#3a2f27", edge: "#e76624", spine: "#338ced", nose: "rgba(243,178,61,.16)", noseLine: "rgba(243,178,61,.55)" };

export interface ChartExtras { msC: number; noseS: number; progress?: number }

export function drawQuenchChart(cv: HTMLCanvasElement, q: QuenchCurve, ex: ChartExtras, scrubX: number | null = null) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 320, H = cv.clientHeight || 180;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext("2d")!;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);
  const padL = 38, padR = 44, padT = 10, padB = 24;
  const t0 = 0.05, t1 = q.t[q.t.length - 1] || 30;
  const tx = (t: number) => padL + ((Math.log10(Math.max(t0, t)) - Math.log10(t0)) / (Math.log10(t1) - Math.log10(t0))) * (W - padL - padR);
  const ty = (T: number) => padT + (1 - T / 900) * (H - padT - padB);
  x.font = "12px Barlow, sans-serif";
  x.fillStyle = C.dim;
  x.strokeStyle = C.grid;
  x.lineWidth = 1;
  for (const T of [0, 300, 600, 900]) {
    x.beginPath(); x.moveTo(padL, ty(T)); x.lineTo(W - padR, ty(T)); x.stroke();
    x.fillText(`${T}°`, 4, ty(T) + 4);
  }
  for (const t of [0.1, 1, 10]) { if (t < t1) x.fillText(`${t}s`, tx(t) - 8, H - 6); }
  // Pearlite nose (textbook C-curve around 550 °C)
  x.fillStyle = C.nose;
  x.beginPath();
  for (let T = 720; T >= 420; T -= 10) { const w = 1 + ((T - 550) / 120) ** 2 * 3; x.lineTo(tx(ex.noseS * w), ty(T)); }
  x.lineTo(tx(t1), ty(420)); x.lineTo(tx(t1), ty(720)); x.closePath(); x.fill();
  x.strokeStyle = C.noseLine; x.setLineDash([3, 3]);
  x.beginPath();
  for (let T = 720; T >= 420; T -= 10) { const w = 1 + ((T - 550) / 120) ** 2 * 3; x.lineTo(tx(ex.noseS * w), ty(T)); }
  x.stroke();
  // Ms
  x.beginPath(); x.moveTo(padL, ty(ex.msC)); x.lineTo(W - padR, ty(ex.msC)); x.stroke();
  x.setLineDash([]);
  x.fillStyle = C.dim;
  x.fillText("Ms", W - padR + 4, ty(ex.msC) + 4);
  x.fillText("nose", Math.min(W - padR - 30, tx(ex.noseS) + 6), ty(560));
  // Curves (only up to the live progress during the dunk)
  const lim = ex.progress ?? 1;
  const n = Math.max(2, Math.round(q.t.length * lim));
  const line = (arr: number[], col: string) => {
    x.strokeStyle = col; x.lineWidth = 2; x.lineJoin = "round";
    x.beginPath();
    for (let i = 0; i < n; i++) { const X = tx(Math.max(t0, q.t[i])); const Y = ty(arr[i]); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }
    x.stroke();
  };
  line(q.spine, C.spine);
  line(q.edge, C.edge);
  // Direct labels at the line ends (identity never by colour alone)
  x.fillStyle = C.text;
  x.font = "600 12px Barlow, sans-serif";
  const lx = tx(Math.max(t0, q.t[n - 1]));
  const ye = ty(q.edge[n - 1]), ys = ty(q.spine[n - 1]);
  const sep = Math.abs(ye - ys) < 14 ? 7 : 0;
  x.fillText("edge", Math.min(W - padR + 4, lx + 4), ye + 4 + (ye > ys ? sep : -sep));
  x.fillText("spine", Math.min(W - padR + 4, lx + 4), ys + 4 + (ys >= ye ? sep : -sep));
  // Scrub readout
  if (scrubX !== null) {
    const X = Math.min(W - padR, Math.max(padL, scrubX));
    const tt = Math.pow(10, Math.log10(t0) + ((X - padL) / (W - padR - padL)) * (Math.log10(t1) - Math.log10(t0)));
    let i = q.t.findIndex((t) => t >= tt); if (i < 0) i = q.t.length - 1;
    x.strokeStyle = C.dim; x.beginPath(); x.moveTo(X, padT); x.lineTo(X, H - padB); x.stroke();
    for (const [arr, col] of [[q.edge, C.edge], [q.spine, C.spine]] as const) { x.fillStyle = C.surface; x.beginPath(); x.arc(X, ty(arr[i]), 5, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(X, ty(arr[i]), 4, 0, 7); x.fill(); }
    const label = `${q.t[i].toFixed(2)} s · edge ${Math.round(q.edge[i])}° · spine ${Math.round(q.spine[i])}° · ${q.stage[i]}`;
    x.font = "12px Barlow, sans-serif";
    const w = x.measureText(label).width + 12;
    const bx = Math.min(W - w - 2, Math.max(2, X - w / 2));
    x.fillStyle = "rgba(20,16,13,.92)"; x.fillRect(bx, padT, w, 20);
    x.fillStyle = C.text; x.fillText(label, bx + 6, padT + 14);
  }
}
