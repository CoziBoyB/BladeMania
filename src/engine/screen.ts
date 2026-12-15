/**
 * Screen: the pixel-perfect window onto the game.
 *
 * The game world is drawn on a 180 x 320 grid of "logical pixels". On the phone that grid is
 * blown up by the biggest WHOLE number that fits (never 2.5x: half pixels blur pixel art).
 * Example: a 1080 x 2400 screen fits 6x (1080 / 180 = 6), so each logical pixel is 6 x 6 real pixels,
 * and the 480 real pixels left over at the top and bottom get a dark dithered sea pattern.
 *
 * We draw everything straight onto one full-screen canvas with a scale transform, so art lands on
 * exact pixel boundaries while text, drawn through the same transform, stays sharp at the phone's
 * real resolution.
 */
export const LW = 180;
export const LH = 320;

export class Screen {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  S = 1; ox = 0; oy = 0; dpr = 1;
  private border: CanvasPattern | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available on this device');
    this.ctx = ctx;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * this.dpr);
    const h = Math.round(window.innerHeight * this.dpr);
    this.canvas.width = w; this.canvas.height = h;
    this.S = Math.max(1, Math.floor(Math.min(w / LW, h / LH)));
    this.ox = Math.floor((w - LW * this.S) / 2);
    this.oy = Math.floor((h - LH * this.S) / 2);
    this.border = this.makeBorder();
  }

  private makeBorder(): CanvasPattern | null {
    const S = this.S, c = document.createElement('canvas');
    c.width = c.height = 4 * S;
    const x = c.getContext('2d')!;
    x.fillStyle = '#0e151c'; x.fillRect(0, 0, 4 * S, 4 * S);
    x.fillStyle = '#111c25';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i + j) % 2 === 0 && j % 2 === 0) x.fillRect(i * S, j * S, S, S);
    return this.ctx.createPattern(c, 'repeat');
  }

  /** Start a frame: paint the border, then aim all drawing at the logical grid (plus shake). */
  begin(shakeX = 0, shakeY = 0): CanvasRenderingContext2D {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.border ?? '#0e151c';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(this.S, 0, 0, this.S, this.ox + shakeX * this.S, this.oy + shakeY * this.S);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, LW, LH); ctx.clip();
    return ctx;
  }

  end(): void { this.ctx.restore(); }

  /** Convert a touch/click position into logical pixels. */
  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    return { x: (clientX * this.dpr - this.ox) / this.S, y: (clientY * this.dpr - this.oy) / this.S };
  }

  /** How many CSS pixels one logical pixel covers (used to keep buttons >= 48 CSS px). */
  get cssPerLogical(): number { return this.S / this.dpr; }
}
