/**
 * Weather reactions in dialogue (brief section 7 and 8).
 *
 * When lightning, a wave or glare hits whoever is speaking, a short timed sequence plays:
 *   lightning: 80 ms white flash with the "struck" portrait, 80 ms with the dark bolt over it,
 *              a 4-pixel screen shake that settles over 200 ms, then the sooty portrait and smoke.
 *   wave:      a pixel wave sweeps up from the bottom left (250 ms), throws droplets,
 *              recedes (300 ms), then the soaked portrait with drips.
 *   glare:     rays and a bloom from the top-right fade in over 400 ms, then the squint portrait.
 *
 * Halcyon agents are never hit: the bolt lands beside them, the water rises behind them,
 * the rays pass behind them, and a faint sky-blue glint shows their stillcharm working.
 */
import type { App } from '../game/app';
import { P } from './world';
import { tintedPortrait } from '../game/portrait';

export type ReactionKind = 'lightning' | 'wave' | 'glare';

export const AFTERMATH: Record<ReactionKind, string> = { lightning: 'sooty', wave: 'soaked', glare: 'squint' };

const T = {
  lightning: { a: 0.08, b: 0.16, block: 0.45, end: 1.66 },
  wave: { up: 0.25, hold: 0.35, down: 0.65, block: 0.7, end: 3.2 },
  glare: { fade: 0.4, block: 0.5, end: 1.6 },
};

export class Reaction {
  t = 0;
  private fired = new Set<string>();
  private spawnAcc = 0;
  /** Set when the aftermath portrait should take over. */
  aftermath: string | null = null;

  constructor(private app: App, readonly kind: ReactionKind, readonly portrait: string, readonly immune: boolean, private px: number, private py: number) {
    if (kind === 'lightning') app.audio.play('lightning');
    if (kind === 'wave') app.audio.play('wave');
    if (kind === 'glare') app.audio.play('glare');
  }

  get blocking(): boolean { return this.t < T[this.kind].block; }
  get done(): boolean { return this.t >= T[this.kind].end; }

  private once(k: string): boolean { if (this.fired.has(k)) return false; this.fired.add(k); return true; }

  update(dt: number): void {
    this.t += dt;
    const a = this.app, t = this.t;
    if (this.kind === 'lightning') {
      if (t >= T.lightning.b && this.once('hit')) {
        a.shake.kick(4, 0.2);
        const cx = this.immune ? 58 : 25, cy = this.immune ? 22 : 14;
        for (let i = 0; i < 16; i++) a.particles.spawn({ x: cx + Math.random() * 10 - 5, y: cy + Math.random() * 10, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 50, gravity: 90, life: 0.45, color: P.spark, layer: 1 });
        if (!this.immune) this.aftermath = 'sooty';
      }
      if (!this.immune && t >= T.lightning.b && t < T.lightning.end - 0.5) {
        this.spawnAcc += dt;
        while (this.spawnAcc > 0.06) { this.spawnAcc -= 0.06; a.particles.spawn({ x: 12 + Math.random() * 26, y: 6 + Math.random() * 12, vx: (Math.random() - 0.5) * 8, vy: -10 - Math.random() * 8, life: 0.9, color: Math.random() < 0.5 ? P.smoke : P.smokeLight, layer: 1, windFactor: 0.4 }); }
      }
    } else if (this.kind === 'wave') {
      if (t >= T.wave.up && this.once('spray')) for (let i = 0; i < 22; i++) a.particles.spawn({ x: 4 + Math.random() * 30, y: 18 + Math.random() * 30, vx: 10 + Math.random() * 40, vy: -40 - Math.random() * 40, gravity: 140, life: 0.6, color: Math.random() < 0.5 ? P.spray : P.foam, layer: 1 });
      if (!this.immune && t >= T.wave.down && this.once('soak')) this.aftermath = 'soaked';
      if (!this.immune && t >= T.wave.down) {
        this.spawnAcc += dt;
        while (this.spawnAcc > 0.22) { this.spawnAcc -= 0.22; a.particles.spawn({ x: 14 + Math.random() * 22, y: 12 + Math.random() * 8, vy: 8, gravity: 50, life: 0.8, color: P.drip, layer: 1 }); }
      }
    } else if (this.kind === 'glare') {
      if (t >= T.glare.fade && this.once('squint') && !this.immune) this.aftermath = 'squint';
      if (t < T.glare.fade && Math.random() < 0.4) a.particles.spawn({ x: 38 + Math.random() * 12, y: Math.random() * 12, vx: -6, vy: 4, life: 0.5, color: P.sun, layer: 1 });
    }
  }

  /** During the lightning frames the portrait is shown recoloured (the sheet's struck row). */
  rowOverride(): string | null {
    if (this.kind === 'lightning' && !this.immune && this.t < T.lightning.b) return 'struck';
    return null;
  }

  /** Effects drawn behind the portrait (only for Halcyon: the weather curves around them). */
  drawBehind(ctx: CanvasRenderingContext2D): void {
    if (!this.immune) return;
    const a = this.app, t = this.t;
    if (this.kind === 'wave') {
      const im = a.assets.byId('wave_splash');
      if (im) {
        const k = this.waveK();
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 180, 160); ctx.clip();
        ctx.drawImage(im, Math.round(this.px - 30 - (1 - k) * 60), Math.round(this.py + (1 - k) * 108), 100, 108);
        ctx.save(); ctx.translate(Math.round(this.px + 130 + (1 - k) * 60), Math.round(this.py + (1 - k) * 108)); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, 100, 108); ctx.restore();
        ctx.restore();
      }
    }
    if (this.kind === 'glare') {
      const im = a.assets.byId('sun_glare');
      if (im) { ctx.globalAlpha = this.glareAlpha(); ctx.drawImage(im, this.px + 40, this.py - 20, 100, 108); ctx.globalAlpha = 1; }
    }
    if (this.kind === 'lightning' && t < 0.4) {
      const im = a.assets.byId('lightning_bolt_bright');
      if (im) ctx.drawImage(im, this.px + 92, this.py - 10, 50, 54);
    }
  }

  /** Effects drawn over the portrait, inside its 100 x 108 frame. */
  drawOver(ctx: CanvasRenderingContext2D, expr: string, col: 'base' | 'blink' | 'talk'): void {
    const a = this.app, t = this.t, x = this.px, y = this.py;
    if (this.immune) {
      // stillcharm glint: a sky-blue edge flickers around them for a moment
      if (t < 1.2 && Math.floor(t * 12) % 2 === 0) {
        const g = tintedPortrait(a, this.portrait, expr, col, '#9fd8ff');
        if (g) {
          ctx.globalAlpha = 0.55;
          for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2]]) ctx.drawImage(g, x + dx, y + dy, 100, 108);
          ctx.globalAlpha = 1;
        }
      }
      return;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, 100, 108); ctx.clip();
    if (this.kind === 'lightning') {
      if (t >= T.lightning.a && t < T.lightning.b + 0.04) { const im = a.assets.byId('lightning_bolt_dark'); if (im) ctx.drawImage(im, x, y, 100, 108); }
      if (t >= T.lightning.b) { const im = a.assets.byId('smoke_puffs'); if (im) { ctx.globalAlpha = Math.max(0, 1 - (t - T.lightning.b) / 1.5); ctx.drawImage(im, x, y, 100, 108); ctx.globalAlpha = 1; } }
    } else if (this.kind === 'wave') {
      const im = a.assets.byId('wave_splash');
      const k = this.waveK();
      if (im && k > 0) ctx.drawImage(im, Math.round(x - (1 - k) * 100), Math.round(y + (1 - k) * 108), 100, 108);
    } else if (this.kind === 'glare') {
      const strong = a.assets.byId('sun_glare'), soft = a.assets.byId('sun_glare_soft');
      const al = this.glareAlpha();
      if (strong && t < T.glare.fade + 0.3) { ctx.globalAlpha = al; ctx.drawImage(strong, x, y, 100, 108); }
      else if (soft) { ctx.globalAlpha = al; ctx.drawImage(soft, x, y, 100, 108); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /** Whole-screen flash, drawn last. */
  drawScreen(ctx: CanvasRenderingContext2D): void {
    const t = this.t, reduced = this.app.settings.reduceFlashing;
    if (this.kind === 'lightning' && t < T.lightning.b + 0.12) {
      if (reduced) { ctx.fillStyle = `rgba(10,13,18,${0.3 * Math.sin(Math.PI * Math.min(1, t / 0.28))})`; ctx.fillRect(0, 0, 180, 320); }
      else { const al = t < T.lightning.a ? 0.9 : t < T.lightning.b ? 0.45 : 0.45 * (1 - (t - T.lightning.b) / 0.12); ctx.fillStyle = `rgba(255,246,200,${al})`; ctx.fillRect(0, 0, 180, 320); }
    }
    if (this.kind === 'glare' && t < T.glare.end) {
      const al = (reduced ? 0.08 : 0.18) * this.glareAlpha();
      const g = ctx.createLinearGradient(180, 0, 60, 140);
      g.addColorStop(0, `rgba(255,246,200,${al * 2})`); g.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 180, 320);
    }
  }

  private waveK(): number {
    const t = this.t;
    if (t < T.wave.up) return 1 - (1 - t / T.wave.up) ** 3;
    if (t < T.wave.hold) return 1;
    if (t < T.wave.down) return 1 - ((t - T.wave.hold) / (T.wave.down - T.wave.hold)) ** 2;
    return 0;
  }

  private glareAlpha(): number {
    const t = this.t;
    if (t < T.glare.fade) return t / T.glare.fade;
    return Math.max(0.35, 1 - (t - T.glare.fade) / 1.2);
  }
}
