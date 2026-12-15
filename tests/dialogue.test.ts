import { describe, it, expect } from 'vitest';
import { DialogueRunner, check } from '../src/dialogue/runner';
import { newGame } from '../src/dialogue/state';
import { tierOf, canDefect } from '../src/dialogue/standing';
import { migrate } from '../src/engine/storage';
import type { Scene } from '../src/dialogue/types';
import factions from '../data/factions.json';

const start = { home: 30, otherVisible: 0, halcyon: 0 };
const fresh = () => newGame('wardens', 'Ada', start, ['throne', 'wardens', 'charter', 'halcyon']);

const scene: Scene = {
  id: 't', title: 'T', location: 'x', start: 'a',
  nodes: {
    a: { speaker: 'n', text: 'hi', effects: [{ setFlag: 'met' }], next: 'b' },
    b: { speaker: 'n', text: 'pick', choices: [
      { text: 'kind', effects: [{ standing: { faction: 'throne', delta: 15 } }], next: 'c' },
      { text: 'secret', if: { evidence: 'still_air_jar' }, next: 'd' },
    ] },
    c: { speaker: 'n', text: 'x', next: [{ if: { standing: { faction: 'throne', min: 10 } }, to: 'd' }, { to: 'e' }] },
    d: { speaker: 'n', text: 'end', effects: [{ giveEvidence: 'almanac' }, { end: true }] },
    e: { speaker: 'n', text: 'other' },
  },
} as unknown as Scene;

describe('DialogueRunner', () => {
  it('applies effects, hides locked choices and follows conditional next', () => {
    const s = fresh();
    const unlocked: string[] = [];
    const r = new DialogueRunner(s, { codexUnlocks: (k) => (k === 'evidence:almanac' ? ['codex_almanac'] : []), onNotice: (t) => unlocked.push(t) });
    r.start(scene);
    expect(s.flags.met).toBe(true);
    r.advance();
    expect(r.visibleChoices().map((c) => c.text)).toEqual(['kind']);
    r.choose(0);
    expect(s.standing.throne).toBe(15);
    r.advance();
    expect(r.nodeId).toBe('d');
    expect(s.evidence).toContain('almanac');
    expect(s.codex).toContain('codex_almanac');
    expect(r.ended).toBe(true);
  });
  it('shows a choice once its evidence is held', () => {
    const s = fresh(); s.evidence.push('still_air_jar');
    const r = new DialogueRunner(s); r.start(scene, 'b');
    expect(r.visibleChoices()).toHaveLength(2);
  });
  it('clamps standing to -100..100', () => {
    const s = fresh(); const r = new DialogueRunner(s); r.start(scene, 'e');
    r.apply({ standing: { faction: 'charter', delta: -500 } });
    expect(s.standing.charter).toBe(-100);
  });
  it('checks nested conditions', () => {
    const s = fresh(); s.flags.a = true;
    expect(check({ all: [{ flag: 'a' }, { not: { flag: 'b' } }], any: [{ home: 'wardens' }, { home: 'throne' }] }, s)).toBe(true);
    expect(check({ weather: ['storm', 'rain'] }, s, 'calm')).toBe(false);
  });
});

describe('presenting evidence in dialogue', () => {
  it('jump applies effects then enters the node', () => {
    const s = fresh(); const r = new DialogueRunner(s); r.start(scene, 'b');
    r.jump('e', [{ setFlag: 'shown' }]);
    expect(r.nodeId).toBe('e');
    expect(s.flags.shown).toBe(true);
  });
});

describe('standing', () => {
  it('starts home at +30 and others at 0', () => { const s = fresh(); expect(s.standing.wardens).toBe(30); expect(s.standing.throne).toBe(0); });
  it('names tiers', () => {
    const tiers = (factions as any).tiers;
    expect(tierOf(45, tiers).name).toBe('Trusted');
    expect(tierOf(-60, tiers).name).toBe('Hostile');
    expect(tierOf(100, tiers).name).toBe('Sworn');
  });
  it('defection needs evidence, Trusted standing and the flag', () => {
    const gate = { evidence: 'kio_statement', faction: 'throne', minStanding: 40, flag: 'f' };
    const s = fresh(); s.evidence.push('kio_statement'); s.standing.throne = 45;
    expect(canDefect(s, gate)).toBe(false);
    s.flags.f = true; expect(canDefect(s, gate)).toBe(true);
    s.standing.throne = 39; expect(canDefect(s, gate)).toBe(false);
  });
});

describe('save migrations', () => {
  it('upgrades a version-0 save all the way', () => {
    const old = { captain: 'Ada', home: 'throne', flags: {}, evidence: [], standing: {}, scene: '', node: '' };
    const s = migrate(old);
    expect(s.version).toBe(3);
    expect(s.codex).toEqual([]);
    expect(s.weather).toBeNull();
    expect(s.faction).toBe('throne');
  });
  it('renames codex entries to Dry Texts ids (0.3.0 -> 0.4.0)', () => {
    const v1 = { version: 1, captain: 'Ada', home: 'wardens', flags: {}, evidence: [], standing: {}, codex: ['codex_wrack', 'codex_ilse'], scene: 'harbour_arrival', node: 'h3', weather: null, savedAt: 0 };
    const s = migrate(v1);
    expect(s.codex).toEqual(['dt_wrack', 'dt_ilse']);
    expect(s.faction).toBe('wardens');
    expect(s.node).toBe('h3');
  });
});
