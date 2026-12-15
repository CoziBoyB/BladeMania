/**
 * FixedLoop: the heartbeat of the game.
 *
 * Phones run at different frame rates (60, 90, 120 Hz) and sometimes stall.
 * If we moved things "a bit every frame", a fast phone would play faster than a slow one.
 * Instead the game world always updates in equal steps of 1/60 of a second.
 *
 * Example: if 50 ms passed since the last frame, that is 3 whole steps (3 x 16.7 ms)
 * with 0 ms left over; if 20 ms passed, that is 1 step with 3.3 ms saved in the
 * "accumulator" for next time.
 *
 * Drawing happens once per screen frame, with alpha (0..1) telling the renderer how far
 * we are between the last step and the next, so motion can be smoothed.
 */
export class FixedLoop {
  readonly step: number;
  private acc = 0;
  private last = -1;
  private raf = 0;
  /** Never simulate more than this much time in one frame (stops the "spiral of death"). */
  maxFrame = 0.25;
  steps = 0;

  constructor(private update: (dt: number) => void, private render: (alpha: number) => void, hz = 60) {
    this.step = 1 / hz;
  }

  /** Feed in real elapsed seconds; returns how many fixed steps ran. Used by tests and by tick(). */
  advance(elapsed: number): number {
    this.acc += Math.min(Math.max(elapsed, 0), this.maxFrame);
    let n = 0;
    while (this.acc >= this.step) {
      this.update(this.step);
      this.acc -= this.step;
      n++;
    }
    this.steps += n;
    return n;
  }

  get alpha(): number { return this.acc / this.step; }

  start(): void {
    const tick = (now: number) => {
      const t = now / 1000;
      if (this.last >= 0) this.advance(t - this.last);
      this.last = t;
      this.render(this.alpha);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void { cancelAnimationFrame(this.raf); this.last = -1; }
}
