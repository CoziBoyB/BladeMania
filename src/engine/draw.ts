/** Small drawing helpers that keep everything on whole logical pixels. */
import type { Assets, UiTheme } from './assets';

export const PAL = {
  deep: '#0e151c', storm: '#3a4650', brass: '#b08d3c', gold: '#c9a23a', bone: '#d9d0b8',
  crimson: '#8e2b2b', teal: '#235f63', glow: '#7ef0e6', navy: '#2c3c6e', white: '#eef2f5',
  sky: '#9fd8ff', flash: '#fff6c8', outline: '#0a0d12', mute: '#8a949c', panel: '#121b23',
};

export const FONT_HEAD = '"Press Start 2P", monospace';
export const FONT_TEXT = 'VT323, monospace';

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draw an image region at whole-pixel positions, optionally scaled by a whole number. */
export function blit(ctx: CanvasRenderingContext2D, img: CanvasImageSource, sx: number, sy: number, w: number, h: number, dx: number, dy: number, scale = 1, flip = false): void {
  dx = Math.round(dx); dy = Math.round(dy);
  if (flip) {
    ctx.save(); ctx.translate(dx + w * scale, dy); ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, w, h, 0, 0, w * scale, h * scale); ctx.restore();
  } else ctx.drawImage(img, sx, sy, w, h, dx, dy, w * scale, h * scale);
}

/** Nine-slice: stretch a small framed image to any size, keeping its corners crisp. */
export function nineSlice(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, b: number, x: number, y: number, w: number, h: number): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const iw = img.width, ih = img.height, mw = iw - 2 * b, mh = ih - 2 * b, cw = w - 2 * b, ch = h - 2 * b;
  const d = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => { if (dw > 0 && dh > 0) ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); };
  d(0, 0, b, b, x, y, b, b); d(b, 0, mw, b, x + b, y, cw, b); d(iw - b, 0, b, b, x + w - b, y, b, b);
  d(0, b, b, mh, x, y + b, b, ch); d(b, b, mw, mh, x + b, y + b, cw, ch); d(iw - b, b, b, mh, x + w - b, y + b, b, ch);
  d(0, ih - b, b, b, x, y + h - b, b, b); d(b, ih - b, mw, b, x + b, y + h - b, cw, b); d(iw - b, ih - b, b, b, x + w - b, y + h - b, b, b);
}

/** The interface theme in use: null = brass (before a faction is chosen). Set by App from factions.json. */
let THEME: UiTheme | null = null;
export function setUiTheme(t: UiTheme | null): void { THEME = t; }
export function uiTheme(): UiTheme | null { return THEME; }
/** The main accent colour of the current theme (brass before a faction is chosen). */
export function accent(): string { return THEME?.light ?? PAL.brass; }

export function frame(ctx: CanvasRenderingContext2D, a: Assets, id: 'frame_brass' | 'button_brass', x: number, y: number, w: number, h: number, themed = true): void {
  const d = a.simple.get(id), im = a.ui(id, themed ? THEME : null) as HTMLImageElement | HTMLCanvasElement | undefined;
  if (d && im) nineSlice(ctx, im, d.slice ?? 5, x, y, w, h);
  else { rect(ctx, x, y, w, h, PAL.brass); rect(ctx, x + 4, y + 4, w - 8, h - 8, PAL.panel); }
}

export interface TextOpts { font?: string; size?: number; color?: string; align?: CanvasTextAlign; shadow?: string | null; baseline?: CanvasTextBaseline }
/** Text is drawn through the logical transform but rendered by the browser at full resolution. */
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts = {}): void {
  ctx.font = `${o.size ?? 8}px ${o.font ?? FONT_TEXT}`;
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = o.baseline ?? 'top';
  if (o.shadow !== null) { ctx.fillStyle = o.shadow ?? PAL.outline; ctx.fillText(s, x + 0.5, y + 0.5); }
  ctx.fillStyle = o.color ?? PAL.bone;
  ctx.fillText(s, x, y);
}

/** Break text into lines that fit maxW logical pixels. */
export function wrap(ctx: CanvasRenderingContext2D, s: string, maxW: number, font: string): string[] {
  ctx.font = font;
  const out: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/** Checkerboard dither between two colours, the house style for skies and shadows.
 * Uses a cached 2 x 2 pattern, so a whole sky costs one fill instead of thousands. */
const patCache = new Map<string, CanvasPattern>();
export function dither(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, phase = 0): void {
  const k = c + phase;
  let p = patCache.get(k);
  if (!p) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 2;
    const x2 = cv.getContext('2d')!; x2.fillStyle = c;
    if (phase % 2) { x2.fillRect(1, 0, 1, 1); x2.fillRect(0, 1, 1, 1); } else { x2.fillRect(0, 0, 1, 1); x2.fillRect(1, 1, 1, 1); }
    p = ctx.createPattern(cv, 'repeat')!;
    patCache.set(k, p);
  }
  ctx.fillStyle = p;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
