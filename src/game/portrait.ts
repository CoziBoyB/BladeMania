/**
 * Portraits: the 50 x 54 close-ups, always drawn at 2x.
 * PortraitAnim decides which column of the sheet to show: blink every 2 to 6 seconds
 * (one closed-eye frame), and flip between base and talk while text is typing.
 */
import type { App } from './app';

export class PortraitAnim {
  private nextBlink = 2 + Math.random() * 4;
  private blinkLeft = 0;
  private talkT = 0;
  talking = false;

  update(dt: number): void {
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blinkLeft = 0.12; this.nextBlink = 2 + Math.random() * 4; }
    if (this.blinkLeft > 0) this.blinkLeft -= dt;
    this.talkT += dt;
  }

  col(): 'base' | 'blink' | 'talk' {
    if (this.blinkLeft > 0) return 'blink';
    if (this.talking && Math.floor(this.talkT / 0.11) % 2 === 1) return 'talk';
    return 'base';
  }
}

export function drawPortrait(app: App, ctx: CanvasRenderingContext2D, id: string, expr: string, col: 'base' | 'blink' | 'talk', x: number, y: number, scale = 2): void {
  const f = app.assets.portraitFrame(id, expr, col);
  if (!f) return;
  ctx.drawImage(f.img, f.sx, f.sy, f.w, f.h, Math.round(x), Math.round(y), f.w * scale, f.h * scale);
}

/** A solid one-colour copy of a portrait frame (for silhouettes and the Halcyon stillcharm glint). */
const tintCache = new Map<string, HTMLCanvasElement>();
export function tintedPortrait(app: App, id: string, expr: string, col: 'base' | 'blink' | 'talk', colour: string): HTMLCanvasElement | null {
  const k = `${id}|${expr}|${col}|${colour}`;
  const hit = tintCache.get(k);
  if (hit) return hit;
  const f = app.assets.portraitFrame(id, expr, col);
  if (!f) return null;
  const c = document.createElement('canvas'); c.width = f.w; c.height = f.h;
  const x = c.getContext('2d')!;
  x.drawImage(f.img, f.sx, f.sy, f.w, f.h, 0, 0, f.w, f.h);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = colour; x.fillRect(0, 0, f.w, f.h);
  tintCache.set(k, c);
  return c;
}

/** Where an HD portrait sits in the 180 x 160 scene: centred, its lowest rows tucked behind the dialogue box. */
export const HD_X = 26, HD_Y = 12;

/**
 * Draw a speaker: the v5 HD portrait (128 x 160 at 1x) when that character has one and the setting is on,
 * otherwise the classic 50 x 54 portrait at 2x. Weather rows (struck, sooty, soaked, squint, shielding)
 * only exist on the classic sheets, so a character caught by the weather shows the classic portrait.
 * Returns true if the HD art was drawn.
 */
export function drawSpeaker(app: App, ctx: CanvasRenderingContext2D, id: string, expr: string, col: 'base' | 'blink' | 'talk', px: number, py: number, allowHd = true): boolean {
  if (allowHd && app.settings.hdPortraits !== false) {
    const f = app.assets.hdFrame(id, expr, col);
    if (f) { ctx.drawImage(f.img, f.sx, f.sy, f.w, f.h, HD_X - f.wide, HD_Y, f.w, f.h); return true; }
  }
  drawPortrait(app, ctx, id, expr, col, px, py);
  return false;
}
