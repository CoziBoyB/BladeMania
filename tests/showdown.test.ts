import { describe, it, expect } from 'vitest';
import { ShowdownRunner } from '../src/showdown/runner';
import type { ShowdownDef } from '../src/showdown/types';
import type { Effect } from '../src/dialogue/types';
import greaves from '../data/showdowns/greaves.json';

const L = (t: string) => ({ speaker: 'w', text: t });
const def: ShowdownDef = {
  id: 't', title: 'T', setting: 'tide_moot', location: 'x', witness: 'w', composure: 3,
  intro: [L('hi')],
  rounds: [
    { id: 'r1', title: 'one', statements: [
      { id: 'a', text: 'A', press: [L('pa')], reveals: 'h' },
      { id: 'h', text: 'H', hidden: true, press: [L('ph')], pressEffects: [{ giveEvidence: 'log' }] },
      { id: 'b', text: 'B', press: [L('pb')], contradiction: { evidence: 'page', lines: [L('belay')], effects: [{ setFlag: 'r1' }] } },
      { id: 'c', text: 'C', press: [L('pc')] },
    ] },
    { id: 'r2', title: 'two', statements: [
      { id: 'd', text: 'D', press: [] },
      { id: 'e', text: 'E', press: [], contradiction: { evidence: ['log', 'other'], lines: [L('belay2')] } },
      { id: 'f', text: 'F', press: [] },
    ] },
  ],
  wrong: [[L('w1')], [L('w2')]],
  win: { lines: [L('won')], effects: [{ setFlag: 'won' }] },
  lose: { lines: [L('lost')], effects: [{ setFlag: 'lost' }] },
};

function make(holding: string[] = ['page', 'log']) {
  const applied: Effect[] = [];
  const r = new ShowdownRunner(def, (e) => applied.push(e), (ev) => holding.includes(ev));
  return { r, applied };
}

describe('ShowdownRunner', () => {
  it('hides statements until a press reveals them', () => {
    const { r } = make();
    expect(r.statements().map((s) => s.id)).toEqual(['a', 'b', 'c']);
    r.press();
    expect(r.statements().map((s) => s.id)).toEqual(['a', 'h', 'b', 'c']);
  });
  it('steps through statements and wraps around', () => {
    const { r } = make();
    r.next(); r.next();
    expect(r.current.id).toBe('c');
    expect(r.next()).toBe(true);
    expect(r.current.id).toBe('a');
    r.prev();
    expect(r.current.id).toBe('c');
  });
  it('press effects are applied', () => {
    const { r, applied } = make();
    r.press(); r.next();
    r.press();
    expect(applied).toContainEqual({ giveEvidence: 'log' });
  });
  it('the right evidence on the right statement wins the round', () => {
    const { r, applied } = make();
    r.next();
    const res = r.present('page');
    expect(res.correct).toBe(true);
    expect(res.lines[0].text).toBe('belay');
    expect(res.nextRound?.id).toBe('r2');
    expect(r.round).toBe(1);
    expect(r.index).toBe(0);
    expect(applied).toContainEqual({ setFlag: 'r1' });
    expect(r.composure).toBe(3);
  });
  it('the right evidence on the wrong statement costs composure', () => {
    const { r } = make();
    const res = r.present('page');
    expect(res.correct).toBe(false);
    expect(r.composure).toBe(2);
    expect(r.round).toBe(0);
  });
  it('evidence you do not hold never counts', () => {
    const { r } = make(['page']);
    r.present('page'); // wrong statement
    r.next(); r.present('page'); // round 1 won
    r.next();
    expect(r.present('log').correct).toBe(false);
  });
  it('wrong reactions are used in turn', () => {
    const { r } = make();
    expect(r.present('x').lines[0].text).toBe('w1');
    expect(r.present('x').lines[0].text).toBe('w2');
  });
  it('losing all composure loses the showdown and applies the lose effects', () => {
    const { r, applied } = make();
    r.present('x'); r.present('x');
    const res = r.present('x');
    expect(res.outcome).toBe('lost');
    expect(r.outcome).toBe('lost');
    expect(applied).toContainEqual({ setFlag: 'lost' });
    expect(r.present('page').correct).toBe(false); // nothing more happens once it's over
  });
  it('winning the last round wins the showdown; any listed evidence works', () => {
    const { r, applied } = make();
    r.next(); r.present('page');
    r.next();
    const res = r.present('log');
    expect(res.outcome).toBe('won');
    expect(applied).toContainEqual({ setFlag: 'won' });
  });
});

describe('the Greaves showdown can be won', () => {
  it('with the evidence the story gives you', () => {
    const sd = greaves as unknown as ShowdownDef;
    const held = new Set(['almanac', 'almanac_calm_page', 'dry_handkerchief', 'kio_statement']);
    const r = new ShowdownRunner(sd, (e) => { if (e.giveEvidence) held.add(e.giveEvidence); }, (ev) => held.has(ev));
    for (let round = 0; round < sd.rounds.length; round++) {
      // press everything first (that's how the log is handed over), then find the contradiction
      for (let i = 0; i < r.statements().length; i++) { r.index = i; r.press(); }
      const idx = r.statements().findIndex((s) => s.contradiction);
      r.index = idx;
      const c = r.statements()[idx].contradiction!;
      const ev = Array.isArray(c.evidence) ? c.evidence[0] : c.evidence;
      expect(r.present(ev).correct).toBe(true);
    }
    expect(r.outcome).toBe('won');
    expect(r.composure).toBe(5);
  });
});
