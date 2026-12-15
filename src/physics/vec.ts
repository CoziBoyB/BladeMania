/**
 * Vec2: a 2D vector, an arrow with an x and a y part.
 * We use it for positions ("where is it?"), velocities ("how fast and which way?")
 * and forces ("what is pushing it?").
 *
 * Example: a ship at (10, 5) moving at (2, 0) per second is at (12, 5) one second later.
 *
 * The methods change the vector in place and return it, so we never create new objects
 * every frame (creating objects makes the phone's garbage collector stutter).
 */
export class Vec2 {
  constructor(public x = 0, public y = 0) {}

  set(x: number, y: number): this { this.x = x; this.y = y; return this; }
  copy(v: Vec2): this { this.x = v.x; this.y = v.y; return this; }
  clone(): Vec2 { return new Vec2(this.x, this.y); }
  add(v: Vec2): this { this.x += v.x; this.y += v.y; return this; }
  sub(v: Vec2): this { this.x -= v.x; this.y -= v.y; return this; }
  /** Add v times s, e.g. position.addScaled(velocity, dt). */
  addScaled(v: Vec2, s: number): this { this.x += v.x * s; this.y += v.y * s; return this; }
  scale(s: number): this { this.x *= s; this.y *= s; return this; }
  dot(v: Vec2): number { return this.x * v.x + this.y * v.y; }
  length(): number { return Math.hypot(this.x, this.y); }
  lengthSq(): number { return this.x * this.x + this.y * this.y; }
  /** Make the arrow 1 long, keeping its direction. A zero vector stays zero. */
  normalize(): this { const l = this.length(); if (l > 0) { this.x /= l; this.y /= l; } return this; }
  /** Shorten the arrow to at most max, keeping its direction. */
  clampLength(max: number): this { const l = this.length(); if (l > max && l > 0) this.scale(max / l); return this; }
  /** Blend toward v: t = 0 stays here, t = 1 lands on v. */
  lerp(v: Vec2, t: number): this { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; return this; }
  equals(v: Vec2, eps = 1e-9): boolean { return Math.abs(this.x - v.x) <= eps && Math.abs(this.y - v.y) <= eps; }

  static distance(a: Vec2, b: Vec2): number { return Math.hypot(a.x - b.x, a.y - b.y); }
}
