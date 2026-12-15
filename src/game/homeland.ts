/**
 * Homelands (brief section 9): each faction's living backdrop, built from layers at 180 x 320
 * plus small looping animations, exactly as assets/index.json lays them out.
 *
 * Draw order: sky, back clouds (scrolling), middle, its animations, near, the animations that
 * sit on top of near, front animations, then front clouds (scrolling). Airships marked
 * "mid_moving" drift across the sky and wrap around.
 * Reduce motion freezes clouds, grass and airships on one frame.
 */
import type { App } from './app';
import type { HomelandDef } from '../engine/assets';
import { rect, PAL } from '../engine/draw';

export function drawHomeland(app: App, ctx: CanvasRenderingContext2D, faction: string, t: number, alpha = 1): void {
  const h = app.assets.homelands.get(faction);
  if (!h) { rect(ctx, 0, 0, 180, 320, PAL.deep); return; }
  const frozen = app.settings.reduceMotion;
  const tm = frozen ? 0 : t;
  ctx.save();
  ctx.globalAlpha = alpha;
  const anims = (layer: string) => drawAnims(app, ctx, h, layer, tm, frozen);
  for (const l of h.layers) {
    const im = app.assets.file(l.file);
    if (!im) continue;
    if (l.id === 'clouds_front') anims('mid_moving');
    if (l.tile === 'horizontal') {
      // a strip that loops sideways: draw it twice, offset by its scroll
      const off = (((tm * (l.scroll?.dx ?? 0)) % im.width) + im.width) % im.width;
      const x = Math.round(-off);
      ctx.drawImage(im, x, l.y ?? 0);
      ctx.drawImage(im, x + im.width, l.y ?? 0);
    } else ctx.drawImage(im, 0, l.y ?? 0);
    if (l.id === 'mid') { anims('mid'); if (!h.layers.some((x) => x.id === 'clouds_front')) anims('mid_moving'); }
    if (l.id === 'near') anims('near_top');
  }
  anims('front');
  ctx.restore();
}

function drawAnims(app: App, ctx: CanvasRenderingContext2D, h: HomelandDef, layer: string, t: number, frozen: boolean): void {
  h.animations.forEach((a, i) => {
    if (a.layer !== layer) return;
    const f = app.assets.loopFrame(a.animation, t + i * 0.37, frozen);
    if (!f) return;
    let x = a.x;
    if (layer === 'mid_moving') {
      // drift across the sky, alternating direction, and wrap around off-screen
      const speed = (i % 2 ? -1 : 1) * 5, span = 180 + f.w;
      x = ((((a.x + f.w + t * speed) % span) + span) % span) - f.w;
    }
    ctx.drawImage(f.img, f.sx, f.sy, f.w, f.h, Math.round(x), a.y, f.w, f.h);
  });
}

/**
 * The backdrop for menus (settings, evidence, Dry Texts...): the player's homeland once a
 * faction is chosen; before that the three playable homelands take turns, crossfading.
 * dim darkens it so panels on top stay readable.
 */
export const TITLE_CYCLE = ['throne', 'wardens', 'charter'];
export function drawBackdrop(app: App, ctx: CanvasRenderingContext2D, dim = 0.55, cycle = false): void {
  const fac = cycle ? null : app.state?.faction;
  if (fac) drawHomeland(app, ctx, fac, app.t);
  else {
    const period = 9, fade = 1.2, t = app.t;
    const i = Math.floor(t / period) % TITLE_CYCLE.length, into = t % period;
    drawHomeland(app, ctx, TITLE_CYCLE[i], t);
    if (into > period - fade) drawHomeland(app, ctx, TITLE_CYCLE[(i + 1) % TITLE_CYCLE.length], t, (into - (period - fade)) / fade);
  }
  if (dim > 0) rect(ctx, 0, 0, 180, 320, `rgba(8,11,16,${dim})`);
}
