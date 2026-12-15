/** Battle rules (src/battle/engine.ts) and the data in data/battle/. */
import { it, expect, describe } from 'vitest';
import { readFileSync } from 'node:fs';
import { Battle, newParty, applyRewards, type Unit, type Action } from '../src/battle/engine';
import { battleData, checkBattleData } from '../src/battle/data';
import { content } from '../src/data';
import type { PartyState } from '../src/battle/types';

/** A small repeatable random-number generator, so a failing test fails the same way every time. */
function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const fixed = (v: number) => () => v;

const index = JSON.parse(readFileSync(new URL('../public/assets/index.json', import.meta.url), 'utf8'));

it('battle data files are valid', () => {
  const sprites = new Set<string>([...index.chibi.map((c: { id: string }) => c.id), ...index.sprites.map((s: { id: string }) => s.id)]);
  const errs = checkBattleData(battleData, {
    sprites, locations: new Set(content.locations.locations.map((l) => l.id)), weather: new Set(Object.keys(content.weather.states)),
    evidence: new Set(content.evidence.evidence.map((e) => e.id)), scenes: new Set(Object.keys(content.scenes)),
  });
  if (errs.length) console.log(errs.join('\n'));
  expect(errs).toEqual([]);
});

it('no banned franchise terms in battle data', () => {
  const text = JSON.stringify(battleData).toLowerCase();
  for (const w of ['objection', 'hold it!', 'take that!', 'chocobo', 'moogle', 'phoenix down', 'potion', 'ether', 'inquisit']) expect(text.includes(w), w).toBe(false);
});

it('each faction starts with the Captain and its two recruits (brief section 6)', () => {
  expect(newParty(battleData, 'throne').roster).toEqual(['captain_throne', 'throne_ser_odo', 'throne_sister_mireille']);
  expect(newParty(battleData, 'wardens').roster).toEqual(['captain_wardens', 'wardens_apprentice_kio', 'wardens_crake']);
  expect(newParty(battleData, 'charter').roster).toEqual(['captain_charter', 'charter_deckhand_juno', 'charter_engineer_hadiza']);
});

describe('rules', () => {
  const mk = (id = 'smugglers_quay', faction = 'charter', rng = fixed(0.5)) => new Battle(battleData, id, newParty(battleData, faction), 'calm', rng, 'Will');

  it('names the Captain and letters duplicate enemies', () => {
    const b = mk();
    expect(b.party[0].name).toBe('Will');
    expect(b.enemies.map((e) => e.name)).toEqual(['Smuggler A', 'Smuggler B', 'Smuggler C']);
  });

  it('turn order is by Speed, and Soaked slows a unit down', () => {
    const b = mk();
    const order = b.computeOrder().map((id) => b.unit(id)!);
    for (let i = 1; i < order.length; i++) expect(b.effSpeed(order[i - 1])).toBeGreaterThanOrEqual(b.effSpeed(order[i]));
    const juno = b.party[1], before = b.effSpeed(juno);
    b.addStatus(juno, 'soaked', []);
    expect(b.effSpeed(juno)).toBeCloseTo(before * 0.6);
  });

  it('weakness and resistance change elemental damage', () => {
    const dmg = (enemyId: string, skill: string) => {
      const b = new Battle(battleData, 'reef_eels', newParty(battleData, 'wardens'), 'calm', fixed(0.5));
      const t = b.enemies[0]; t.weak = []; t.resist = [];
      if (enemyId === 'weak') t.weak = ['tide']; if (enemyId === 'resist') t.resist = ['tide'];
      const ev = b.act({ actor: 'p0', kind: 'skill', skill, target: t.uid });
      return (ev.find((e) => e.t === 'damage') as { amount: number }).amount;
    };
    const plain = dmg('plain', 'riptide');
    expect(dmg('weak', 'riptide')).toBeGreaterThan(plain);
    expect(dmg('resist', 'riptide')).toBeLessThan(plain);
  });

  it('Writ of Seizure Binds, and a Bound unit cannot use items', () => {
    const b = new Battle(battleData, 'smugglers_quay', newParty(battleData, 'throne'), 'calm', fixed(0.5));
    b.party[0].skills.push('writ_of_seizure');
    b.act({ actor: 'p0', kind: 'skill', skill: 'writ_of_seizure', target: 'e0' });
    expect(b.unit('e0')!.statuses.bound).toBeGreaterThan(0);
    b.addStatus(b.party[1], 'bound', []);
    expect(b.canUseItems(b.party[1])).toBe(false);
    const ev = b.act({ actor: 'p1', kind: 'item', item: 'salt_tonic', target: 'p1' });
    expect(ev.some((e) => e.t === 'text' && e.text.includes("can't use items"))).toBe(true);
  });

  it('Soaked puts out Singed, and Storm hits a Soaked target harder', () => {
    const b = mk('reef_eels', 'charter');
    const t = b.enemies[0]; t.weak = []; t.resist = [];
    b.addStatus(t, 'singed', []);
    b.addStatus(t, 'soaked', []);
    expect(t.statuses.singed).toBeUndefined();
    const b2 = mk('reef_eels', 'charter'); const t2 = b2.enemies[0]; t2.weak = []; t2.resist = [];
    const dry = (b2.act({ actor: 'p2', kind: 'skill', skill: 'overcharge' }).find((e) => e.t === 'damage' && e.target === t2.uid) as { amount: number }).amount;
    const b3 = mk('reef_eels', 'charter'); const t3 = b3.enemies[0]; t3.weak = []; t3.resist = []; b3.addStatus(t3, 'soaked', []);
    const wet = (b3.act({ actor: 'p2', kind: 'skill', skill: 'overcharge' }).find((e) => e.t === 'damage' && e.target === t3.uid) as { amount: number }).amount;
    expect(wet).toBeGreaterThan(dry);
  });

  it('weather never touches a Halcyon unit: rain soaks everyone else', () => {
    const b = new Battle(battleData, 'smugglers_quay', newParty(battleData, 'charter'), 'rain', fixed(0.0));
    b.party[0].faction = 'halcyon';
    b.start();
    expect(b.party[0].statuses.soaked).toBeUndefined();
    expect(b.party[1].statuses.soaked).toBeGreaterThan(0);
  });

  it('enemies choose their move at the start of a round, so Read the Current can show it', () => {
    const b = mk('smugglers_quay', 'wardens', seeded(3));
    b.advance();
    expect(b.enemies.every((e) => e.intent)).toBe(true);
    expect(b.intentLabel(b.enemies[0]).length).toBeGreaterThan(0);
    const kio = b.party[0];
    b.act({ actor: kio.uid, kind: 'skill', skill: 'read_current' });
    expect(b.revealTurns).toBeGreaterThan(0);
  });

  it('the Brass Steward follows its orders, and winds up Clause Nine below half HP', () => {
    const b = new Battle(battleData, 'steward_boss', newParty(battleData, 'charter'), 'storm', seeded(1));
    b.advance();
    const boss = b.enemies[0];
    expect(boss.intent?.skill).toBe('order_repel');
    boss.hp = Math.floor(boss.max.hp / 2) - 1;
    while (b.round < 2) { if (b.actor?.side === 'party') b.act({ actor: b.actor.uid, kind: 'defend' }); else if (b.actor) b.act(b.enemyAction(b.actor)); b.advance(); }
    expect(boss.intent?.skill).toBe('order_windup');
  });

  it('Garnish steals an item, Collateral costs HP, Flee is refused in a boss fight', () => {
    const b = mk('smugglers_quay', 'charter');
    const ev = b.act({ actor: 'p0', kind: 'skill', skill: 'garnish', target: 'e0' });
    expect(ev.some((e) => e.t === 'steal')).toBe(true);
    const hp = b.party[0].hp;
    b.act({ actor: 'p0', kind: 'skill', skill: 'collateral', target: 'e1' });
    expect(b.party[0].hp).toBeLessThan(hp);
    const boss = new Battle(battleData, 'steward_boss', newParty(battleData, 'charter'), 'storm', fixed(0));
    boss.act({ actor: 'p0', kind: 'flee' });
    expect(boss.outcome).toBeNull();
  });

  it('a win gives XP and marks and levels the party up', () => {
    const p = newParty(battleData, 'throne');
    const r = applyRewards(battleData, p, { xp: 40, marks: 12, items: ['salt_tonic'], levelUps: [] });
    expect(p.members.captain_throne.level).toBe(2);
    expect(r.levelUps.find((l) => l.id === 'captain_throne')?.learned).toContain('writ_of_seizure');
    expect(p.marks).toBe(battleData.startMarks + 12);
    expect(p.items.salt_tonic).toBe(battleData.startItems.salt_tonic + 1);
  });
});

/**
 * Balance check: a plain-but-sensible player (attacks the weakest enemy, heals anyone below a third,
 * uses the strongest affordable damage skill) plays the whole chapter for each faction.
 * The chapter must be winnable but not a walkover.
 */
describe('balance: the milestone 5 chapter', () => {
  const chain = (f: string) => ['smugglers_quay', f === 'throne' ? 'liquidator_patrol' : 'bellguard_patrol', 'reef_eels', 'steward_boss'];
  const weatherOf = (id: string) => battleData.battles[id].weather;

  function play(b: Battle, smart: boolean): string {
    b.start();
    for (let n = 0; n < 400 && !b.outcome; n++) {
      b.advance();
      const u = b.actor;
      if (!u) break;
      if (u.side === 'enemy') { b.act(b.enemyAction(u)); continue; }
      b.act(choose(b, u, smart));
    }
    return b.outcome ?? 'timeout';
  }
  function choose(b: Battle, u: Unit, smart: boolean): Action {
    const foes = b.alive('enemy').sort((a, c) => a.hp - c.hp);
    const target = foes[0].uid;
    if (!smart) return { actor: u.uid, kind: 'attack', target };
    const hurt = b.alive('party').filter((p) => p.hp < p.max.hp / 3).sort((a, c) => a.hp - c.hp)[0];
    const heal = u.skills.find((s) => battleData.skills[s].kind === 'heal' && b.canUseSkill(u, s));
    if (hurt && heal) return { actor: u.uid, kind: 'skill', skill: heal, target: hurt.uid };
    if (hurt && b.items.salt_tonic && !u.statuses.bound) {
      return { actor: u.uid, kind: 'item', item: 'salt_tonic', target: hurt.uid };
    }
    const boss = foes.find((f) => f.boss);
    if (boss?.intent?.skill === 'order_cost') return { actor: u.uid, kind: 'defend' };
    const dmg = u.skills.filter((s) => battleData.skills[s].kind === 'damage' && b.canUseSkill(u, s) && !battleData.skills[s].hpCost)
      .sort((a, c) => (battleData.skills[c].power ?? 0) - (battleData.skills[a].power ?? 0))[0];
    if (dmg) return { actor: u.uid, kind: 'skill', skill: dmg, target };
    return { actor: u.uid, kind: 'attack', target };
  }
  function runChapter(f: string, seed: number, smart: boolean): string[] {
    const rng = seeded(seed), party: PartyState = newParty(battleData, f), results: string[] = [];
    for (const id of chain(f)) {
      let out = '';
      for (let tries = 0; tries < 3 && out !== 'win'; tries++) out = play(new Battle(battleData, id, party, weatherOf(id), rng), smart);
      results.push(out);
      if (out !== 'win') break;
      const b = new Battle(battleData, id, party, weatherOf(id), rng);
      applyRewards(battleData, party, b.rewards());
      party.items = { ...party.items };
    }
    return results;
  }

  for (const f of ['throne', 'wardens', 'charter']) {
    it(`${f}: a sensible player finishes the chapter (within 3 tries per fight)`, () => {
      let finished = 0;
      for (let s = 1; s <= 40; s++) if (runChapter(f, s * 7919, true).every((r) => r === 'win') && runChapter(f, s * 7919, true).length === 4) finished++;
      expect(finished / 40).toBeGreaterThanOrEqual(0.9);
    });
  }

  it('the boss is a real fight: only pressing Attack loses it most of the time', () => {
    let wins = 0;
    for (let s = 1; s <= 30; s++) {
      const party = newParty(battleData, 'charter');
      for (const id of party.roster) party.members[id].level = 3; // the level a player reaches the boss at
      if (play(new Battle(battleData, 'steward_boss', party, 'storm', seeded(s * 31)), false) === 'win') wins++;
    }
    expect(wins / 30).toBeLessThan(0.6);
  });
});
