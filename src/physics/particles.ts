/**
 * ParticlePool: rain, spray, smoke, sparks, drips and Gloam motes.
 *
 * A phone can't afford to create and throw away thousands of objects a second, so every
 * particle lives in fixed arrays made once at start-up. "Spawning" just switches on a free
 * slot; when a particle's life runs out, the slot is free again. If all slots are busy,
 * new particles are simply skipped: the hard cap keeps the frame rate safe.
 *
 * Example: pool of 400. A storm asks for 600 raindrops; 400 appear, the rest are dropped.
 */
export interface SpawnOpts {
  x: number; y: number; vx?: number; vy?: number;
  life: number; size?: number; color: number;
  gravity?: number; drag?: number;
  /** 0..1: how strongly wind pushes this particle (smoke 1, heavy drops 0.2). */
  windFactor?: number;
  /** Layer: 0 = scene, 1 = portrait close-up (drawn at 2x). */
  layer?: number;
}

export class ParticlePool {
  readonly cap: number;
  readonly x: Float32Array; readonly y: Float32Array;
  readonly vx: Float32Array; readonly vy: Float32Array;
  readonly life: Float32Array; readonly maxLife: Float32Array;
  readonly size: Uint8Array; readonly color: Uint16Array;
  readonly gravity: Float32Array; readonly drag: Float32Array; readonly wind: Float32Array;
  readonly layer: Uint8Array;
  private alive: Uint8Array;
  private freeList: Int32Array;
  private freeTop: number;
  count = 0;
  dropped = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.x = new Float32Array(cap); this.y = new Float32Array(cap);
    this.vx = new Float32Array(cap); this.vy = new Float32Array(cap);
    this.life = new Float32Array(cap); this.maxLife = new Float32Array(cap);
    this.size = new Uint8Array(cap); this.color = new Uint16Array(cap);
    this.gravity = new Float32Array(cap); this.drag = new Float32Array(cap); this.wind = new Float32Array(cap);
    this.layer = new Uint8Array(cap);
    this.alive = new Uint8Array(cap);
    this.freeList = new Int32Array(cap);
    for (let i = 0; i < cap; i++) this.freeList[i] = cap - 1 - i;
    this.freeTop = cap;
  }

  spawn(o: SpawnOpts): boolean {
    if (this.freeTop === 0) { this.dropped++; return false; }
    const i = this.freeList[--this.freeTop];
    this.alive[i] = 1;
    this.x[i] = o.x; this.y[i] = o.y; this.vx[i] = o.vx ?? 0; this.vy[i] = o.vy ?? 0;
    this.life[i] = o.life; this.maxLife[i] = o.life; this.size[i] = o.size ?? 1; this.color[i] = o.color;
    this.gravity[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0; this.wind[i] = o.windFactor ?? 0;
    this.layer[i] = o.layer ?? 0;
    this.count++;
    return true;
  }

  update(dt: number, windX = 0, windY = 0): void {
    for (let i = 0; i < this.cap; i++) {
      if (!this.alive[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const w = this.wind[i];
      this.vx[i] += windX * w * dt;
      this.vy[i] += (this.gravity[i] + windY * w) * dt;
      const d = this.drag[i];
      if (d > 0) { const k = Math.max(0, 1 - d * dt); this.vx[i] *= k; this.vy[i] *= k; }
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
    }
  }

  kill(i: number): void {
    if (!this.alive[i]) return;
    this.alive[i] = 0;
    this.freeList[this.freeTop++] = i;
    this.count--;
  }

  clear(): void { for (let i = 0; i < this.cap; i++) this.kill(i); }

  /** Calls fn for every live particle; fn receives the slot index. No allocation. */
  forEach(fn: (i: number) => void): void {
    for (let i = 0; i < this.cap; i++) if (this.alive[i]) fn(i);
  }

  /** 1 when just born, 0 when about to die. */
  lifeFrac(i: number): number { return this.life[i] / this.maxLife[i]; }
}
