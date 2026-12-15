/**
 * Feel helpers: the little touches that make the game feel alive.
 */

/** Easing curves take t in 0..1 and bend it. Example: easeOutCubic(0.5) = 0.875, fast start then gentle. */
export const ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inCubic: (t: number) => t ** 3,
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t: number) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/**
 * ScreenShake: kick(4, 0.2) shakes up to 4 pixels and settles to nothing over 0.2 s.
 * The offset is always whole pixels so pixel art never blurs.
 */
export class ScreenShake {
  private amp = 0;
  private dur = 0;
  private t = 0;
  enabled = true;
  ox = 0;
  oy = 0;
  constructor(private rand: () => number = Math.random) {}

  kick(pixels: number, seconds: number): void {
    if (!this.enabled) return;
    if (pixels >= this.currentAmp()) { this.amp = pixels; this.dur = seconds; this.t = 0; }
  }
  currentAmp(): number { return this.dur > 0 ? this.amp * Math.max(0, 1 - this.t / this.dur) : 0; }
  update(dt: number): void {
    if (this.dur <= 0) { this.ox = this.oy = 0; return; }
    this.t += dt;
    const a = this.currentAmp();
    if (a <= 0.01) { this.dur = 0; this.ox = this.oy = 0; return; }
    this.ox = Math.round((this.rand() * 2 - 1) * a);
    this.oy = Math.round((this.rand() * 2 - 1) * a);
  }
}

/**
 * Spring: pulls a value toward a target with a bit of bounce, like a weight on a rubber band.
 * Used for UI pop-ins and the camera. stiffness = how hard it pulls, damping = how fast the bounce dies.
 */
export class Spring {
  vel = 0;
  constructor(public value = 0, public target = 0, public stiffness = 180, public damping = 18) {}
  update(dt: number): void {
    const f = (this.target - this.value) * this.stiffness - this.vel * this.damping;
    this.vel += f * dt;
    this.value += this.vel * dt;
  }
  settled(eps = 0.01): boolean { return Math.abs(this.target - this.value) < eps && Math.abs(this.vel) < eps; }
}
