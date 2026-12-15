/**
 * Callouts (brief section 7/8): "AVAST!", "MARK THIS!" and "BELAY THAT!" slam onto the screen
 * in the pixel font, with a screen shake and a short sting.
 * Colour-safe callouts: every callout is drawn bone-white on black, and each one gets its
 * own border pattern, so they can be told apart without relying on colour.
 */
import type { App } from './app';
import { rect, text, PAL, FONT_HEAD } from '../engine/draw';

export type CalloutKind = 'avast' | 'mark' | 'belay';
const WORDS: Record<CalloutKind, string> = { avast: 'AVAST!', mark: 'MARK THIS!', belay: 'BELAY THAT!' };
const FILL: Record<CalloutKind, string> = { avast: '#e0a23c', mark: '#4f9fd8', belay: '#c0392b' };
const SLAM = 0.12, HOLD = 0.75, OUT = 0.15;

export class Callout {
  private t = 0;
  constructor(private app: App, readonly kind: CalloutKind) {
    app.shake.kick(kind === 'belay' ? 6 : 4, 0.3);
    app.audio.play('callout');
  }
  update(dt: number): void { this.t += dt; }
  get done(): boolean { return this.t >= SLAM + HOLD + OUT; }

  draw(ctx: CanvasRenderingContext2D): void {
    const t = this.t, safe = this.app.settings.colourSafeCallouts;
    const a = t > SLAM + HOLD ? Math.max(0, 1 - (t - SLAM - HOLD) / OUT) : 1;
    const s = t < SLAM ? 2.2 - 1.2 * (t / SLAM) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    rect(ctx, 0, 0, 180, 320, 'rgba(6,8,12,0.45)');
    ctx.translate(90, 118);
    ctx.rotate(-0.07);
    ctx.scale(s, s);
    // a jagged burst behind the words
    const pts = 18, ro = 84, ri = 62;
    ctx.beginPath();
    for (let i = 0; i <= pts * 2; i++) {
      const ang = (i / (pts * 2)) * Math.PI * 2, r = i % 2 ? ri : ro;
      const x = Math.cos(ang) * r, y = Math.sin(ang) * r * 0.42;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = PAL.outline; ctx.fill();
    ctx.scale(0.92, 0.88);
    ctx.fillStyle = safe ? PAL.bone : FILL[this.kind]; ctx.fill();
    if (safe) {
      ctx.lineWidth = 2; ctx.strokeStyle = PAL.outline;
      if (this.kind === 'avast') ctx.setLineDash([2, 3]);
      if (this.kind === 'mark') ctx.setLineDash([8, 2, 1, 2]);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.scale(1 / 0.92, 1 / 0.88);
    const word = WORDS[this.kind], size = word.length > 8 ? 12 : 16;
    text(ctx, word, 0, -size / 2, { font: FONT_HEAD, size, align: 'center', color: safe ? PAL.outline : '#fff6dc', shadow: safe ? null : PAL.outline });
    ctx.restore();
  }
}
