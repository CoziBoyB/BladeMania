import { Vec2 } from './vec';

/**
 * Body: anything that moves with weight and momentum (ships, debris, a knocked-back fighter).
 *
 * Each step: forces push -> acceleration = force / mass -> velocity changes -> position changes.
 * Drag slowly bleeds speed away, like water resistance. Example: drag 0.5 means the body
 * loses about half its speed every second if nothing pushes it.
 */
export class Body {
  pos = new Vec2();
  /** Where it was before the last step; the renderer blends between prev and pos. */
  prev = new Vec2();
  vel = new Vec2();
  acc = new Vec2();

  constructor(public mass = 1, public drag = 0, public maxSpeed = Infinity) {}

  applyForce(f: Vec2): void { this.acc.addScaled(f, 1 / this.mass); }
  /** An instant kick that ignores mass scaling over time (knockback, a wave hit). */
  applyImpulse(i: Vec2): void { this.vel.addScaled(i, 1 / this.mass); }

  integrate(dt: number): void {
    this.prev.copy(this.pos);
    this.vel.addScaled(this.acc, dt);
    if (this.drag > 0) this.vel.scale(Math.max(0, 1 - this.drag * dt));
    this.vel.clampLength(this.maxSpeed);
    this.pos.addScaled(this.vel, dt);
    this.acc.set(0, 0);
  }

  /** Smoothed position for drawing, snapped to whole pixels. */
  drawX(alpha: number): number { return Math.round(this.prev.x + (this.pos.x - this.prev.x) * alpha); }
  drawY(alpha: number): number { return Math.round(this.prev.y + (this.pos.y - this.prev.y) * alpha); }
}
