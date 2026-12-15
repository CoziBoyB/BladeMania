/**
 * World renderer: draws the sky and sea from the current weather, the location's background
 * layers on top (they're transparent where sky and sea show through), rain, and sky lightning.
 * Nothing here changes game rules; it only paints what the weather state says.
 */
import type { App } from '../game/app';
import type { LocationDef, WeatherState } from '../content';
import { dither, rect, blit } from '../engine/draw';
import { waveHeight } from '../physics';

export const PCOL = ['#5d7484', '#d9f2ff', '#6b7680', '#fff6c8', '#7cc4ea', '#7ef0e6', '#8a949c', '#cfefff', '#f5c542'];
export const P = { rain: 0, spray: 1, smoke: 2, spark: 3, drip: 4, gloam: 5, smokeLight: 6, foam: 7, sun: 8 };

const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

export class World {
  skyBolt = 0;          // seconds left on a sky lightning flash
  skyBoltX = 120;
  private rainAcc = 0;

  constructor(private app: App) {}

  update(dt: number, w: WeatherState, sceneH: number): void {
    const a = this.app;
    // rain: spawn by rate, pushed by wind
    this.rainAcc += w.rain * dt;
    while (this.rainAcc >= 1) {
      this.rainAcc -= 1;
      a.particles.spawn({ x: Math.random() * 220 - 30, y: -4, vx: w.wind * 0.6, vy: 150 + Math.random() * 60, life: (sceneH + 10) / 170, color: P.rain, size: 2, windFactor: 0.3 });
    }
    if (w.skyFlash > 0 && this.skyBolt <= 0 && Math.random() < w.skyFlash * dt) {
      this.skyBolt = 0.18; this.skyBoltX = 20 + Math.random() * 140;
      if (!a.settings.reduceFlashing) a.audio.play('lightning');
    }
    if (this.skyBolt > 0) this.skyBolt -= dt;
  }

  /** Draws sky, sea and backgrounds into the top band of the screen (0..sceneH). */
  draw(ctx: CanvasRenderingContext2D, loc: LocationDef, w: WeatherState, t: number, sceneH: number): void {
    const hz = loc.horizon;
    // Sky: banded gradient, every other band dithered into the next for the house style.
    const bands = 8, bh = Math.ceil(hz / bands);
    for (let i = 0; i < bands; i++) {
      const c = mix(w.sky[0], w.sky[1], i / (bands - 1));
      rect(ctx, 0, i * bh, 180, bh, c);
      if (i < bands - 1) dither(ctx, 0, i * bh + bh - 2, 180, 2, mix(w.sky[0], w.sky[1], (i + 1) / (bands - 1)), i);
    }
    if (this.skyBolt > 0) {
      const flash = this.app.settings.reduceFlashing ? 'rgba(255,246,200,0.08)' : 'rgba(255,246,200,0.35)';
      ctx.fillStyle = flash; ctx.fillRect(0, 0, 180, hz);
      const bolt = this.app.assets.byId('lightning_bolt_bright');
      if (bolt) blit(ctx, bolt, 0, 0, 50, 54, this.skyBoltX - 25, hz - 62);
    }
    // Sea: rows that ripple with the wave function.
    rect(ctx, 0, hz, 180, sceneH - hz, w.sea[0]);
    dither(ctx, 0, hz, 180, 3, w.sea[1]);
    ctx.fillStyle = w.sea[1];
    for (let row = hz + 5; row < sceneH; row += 4) {
      const depth = (row - hz) / (sceneH - hz);
      for (let x = 0; x < 180; x += 9) {
        const off = Math.round(waveHeight(x + row * 3, t, w.wave) * (0.4 + depth));
        const len = 2 + Math.round(depth * 4);
        ctx.fillRect(x + ((row * 7) % 9), row + off, len, 1);
      }
    }
    // Backgrounds: far, mid, near, drifting slightly with their parallax factor.
    const drift = Math.sin(t * 0.2) * 3;
    for (const id of loc.backgrounds) {
      const d = this.app.assets.simple.get(id), im = d && this.app.assets.file(d.file);
      if (im) ctx.drawImage(im, Math.round(drift * (d.parallax ?? 1)) - 0, 0);
    }
    if (w.haze > 0) { ctx.globalAlpha = w.haze; dither(ctx, 0, 0, 180, sceneH, w.sky[1]); ctx.globalAlpha = 1; }
  }

  /** The player's ship, bobbing and tilting on the wave function. */
  drawShip(ctx: CanvasRenderingContext2D, shipId: string, x: number, sea: number, w: WeatherState, t: number): void {
    const d = this.app.assets.simple.get(shipId), im = d && this.app.assets.file(d.file);
    if (!im) return;
    const bob = Math.round(waveHeight(x, t, w.wave));
    blit(ctx, im, 0, 0, im.width, im.height, x - im.width / 2, sea - im.height + 4 + bob);
  }

  drawParticles(ctx: CanvasRenderingContext2D, layer: number, ox = 0, oy = 0, scale = 1): void {
    const p = this.app.particles;
    p.forEach((i) => {
      if (p.layer[i] !== layer) return;
      ctx.fillStyle = PCOL[p.color[i]];
      const s = p.size[i];
      if (p.color[i] === P.rain) ctx.fillRect(Math.round(p.x[i]), Math.round(p.y[i]), 1, s);
      else ctx.fillRect(ox + Math.round(p.x[i]) * scale, oy + Math.round(p.y[i]) * scale, s * scale, s * scale);
    });
  }
}
