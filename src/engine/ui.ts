/**
 * Ui: "immediate mode" buttons. Each frame a screen draws its buttons and asks
 * "was I tapped?" in the same call. Example:
 *   if (ui.button('New game', 30, 200, 120, 26)) startNewGame();
 * Taps are collected from touch/mouse events and handed to the first button that contains them.
 */
import type { Screen } from './screen';
import type { Assets } from './assets';
import { frame, text, PAL, FONT_HEAD } from './draw';

interface Tap { x: number; y: number; used: boolean }

export class Ui {
  private taps: Tap[] = [];
  private keys: string[] = [];
  private down: { x: number; y: number } | null = null;
  ctx!: CanvasRenderingContext2D;
  dragY = 0;
  private lastY = 0;

  constructor(screen: Screen, private assets: Assets, onFirstGesture: () => void) {
    const c = screen.canvas;
    c.addEventListener('pointerdown', (e) => { onFirstGesture(); this.down = screen.toLogical(e.clientX, e.clientY); this.lastY = this.down.y; c.setPointerCapture?.(e.pointerId); });
    c.addEventListener('pointermove', (e) => { if (!this.down) return; const p = screen.toLogical(e.clientX, e.clientY); this.dragY += p.y - this.lastY; this.lastY = p.y; });
    c.addEventListener('pointerup', (e) => {
      const p = screen.toLogical(e.clientX, e.clientY);
      if (this.down && Math.abs(p.y - this.down.y) < 8 && Math.abs(p.x - this.down.x) < 8) this.taps.push({ x: p.x, y: p.y, used: false });
      this.down = null;
    });
    c.addEventListener('pointercancel', () => { this.down = null; });
    addEventListener('keydown', (e) => { onFirstGesture(); if ((e.target as HTMLElement)?.tagName === 'INPUT') return; this.keys.push(e.key); if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault(); });
  }

  /** True once if a tap landed in this rectangle this frame (and nothing else claimed it). */
  hit(x: number, y: number, w: number, h: number): boolean {
    for (const t of this.taps) if (!t.used && t.x >= x && t.x < x + w && t.y >= y && t.y < y + h) { t.used = true; return true; }
    return false;
  }
  /** True if the finger is currently pressing inside this rectangle. */
  pressed(x: number, y: number, w: number, h: number): boolean {
    const d = this.down; return !!d && d.x >= x && d.x < x + w && d.y >= y && d.y < y + h;
  }
  key(k: string): boolean { const i = this.keys.indexOf(k); if (i < 0) return false; this.keys.splice(i, 1); return true; }
  anyTap(): boolean { const t = this.taps.find((t) => !t.used); if (t) t.used = true; return !!t; }

  button(label: string, x: number, y: number, w: number, h = 26, o: { disabled?: boolean; active?: boolean; size?: number; color?: string } = {}): boolean {
    const ctx = this.ctx, p = !o.disabled && this.pressed(x, y, w, h), dy = p ? 1 : 0;
    ctx.globalAlpha = o.disabled ? 0.45 : 1;
    frame(ctx, this.assets, 'button_brass', x, y + dy, w, h);
    if (o.active) { ctx.fillStyle = 'rgba(176,141,60,0.35)'; ctx.fillRect(x + 4, y + 4 + dy, w - 8, h - 8); }
    const sz = o.size ?? 6;
    text(ctx, label, x + w / 2, y + h / 2 - sz / 2 + dy + 0.5, { font: FONT_HEAD, size: sz, align: 'center', color: o.color ?? (o.active ? '#fff6c8' : PAL.bone) });
    ctx.globalAlpha = 1;
    return !o.disabled && this.hit(x, y, w, h);
  }

  /** Called at the end of every frame: unclaimed taps expire. */
  endFrame(): void { this.taps.length = 0; this.keys.length = 0; this.dragY = 0; }
}
