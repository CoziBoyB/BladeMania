import { describe, it, expect } from 'vitest';
import { Vec2, FixedLoop, Body, ParticlePool, ScreenShake, waveHeight } from '../src/physics';

describe('Vec2', () => {
  it('adds, scales and normalises', () => {
    const v = new Vec2(3, 4);
    expect(v.length()).toBe(5);
    v.normalize();
    expect(v.length()).toBeCloseTo(1);
    expect(new Vec2(1, 2).add(new Vec2(2, 3)).scale(2).equals(new Vec2(6, 10))).toBe(true);
  });
  it('clamps length', () => { expect(new Vec2(30, 40).clampLength(10).length()).toBeCloseTo(10); });
});

describe('FixedLoop', () => {
  it('runs a fixed number of steps for elapsed time', () => {
    let n = 0;
    const l = new FixedLoop(() => n++, () => {}, 60);
    l.advance(0.5);
    expect(n).toBe(15); // clamped to maxFrame 0.25 s = 15 steps
    l.advance(1 / 60 + 1e-6);
    expect(n).toBe(16);
  });
  it('carries leftover time between frames', () => {
    let n = 0;
    const l = new FixedLoop(() => n++, () => {}, 60);
    for (let i = 0; i < 4; i++) l.advance(1 / 120);
    expect(n).toBe(2);
  });
});

describe('Body', () => {
  it('moves under a force and drag slows it', () => {
    const b = new Body(1, 0);
    b.applyForce(new Vec2(60, 0));
    b.integrate(1);
    expect(b.pos.x).toBeCloseTo(60);
    const d = new Body(1, 1); d.vel.set(10, 0); d.integrate(0.5);
    expect(d.vel.x).toBeCloseTo(5);
  });
  it('respects max speed', () => { const b = new Body(1, 0, 5); b.applyImpulse(new Vec2(100, 0)); b.integrate(0.1); expect(b.vel.length()).toBeCloseTo(5); });
});

describe('ParticlePool', () => {
  it('never grows past its cap and reports dropped spawns', () => {
    const p = new ParticlePool(10);
    for (let i = 0; i < 15; i++) p.spawn({ x: 0, y: 0, life: 1, color: 0 });
    expect(p.count).toBe(10);
    expect(p.dropped).toBe(5);
  });
  it('frees particles when their life runs out', () => {
    const p = new ParticlePool(4);
    p.spawn({ x: 0, y: 0, life: 0.1, color: 0 });
    p.update(0.2, 0, 0);
    expect(p.count).toBe(0);
    expect(p.spawn({ x: 0, y: 0, life: 1, color: 0 })).toBe(true);
  });
});

describe('ScreenShake', () => {
  it('fades to nothing and can be switched off', () => {
    const s = new ScreenShake(() => 1);
    s.kick(4, 0.2);
    s.update(0.01);
    expect(Math.abs(s.ox)).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) s.update(0.016);
    expect(s.ox).toBe(0);
    const off = new ScreenShake(); off.enabled = false; off.kick(4, 1); off.update(0.01); expect(off.ox).toBe(0);
  });
});

describe('sea', () => {
  it('stays within 1.65x its strength and is flat at strength 0', () => {
    for (let x = 0; x < 180; x += 7) expect(Math.abs(waveHeight(x, 1.3, 2))).toBeLessThanOrEqual(2 * 1.65 + 1e-6);
    expect(waveHeight(50, 2, 0)).toBe(0);
  });
});
