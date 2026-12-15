/**
 * The battle engine: pure rules, no drawing. The battle screen asks it what happens and plays the
 * returned events as animations. Every number comes from data/battle/ (see PHYSICS.md, "Battles").
 *
 * Flow, one unit at a time:
 *   advance()  -> moves to the next unit in the turn order (starting a new round when needed) and
 *                 applies start-of-turn effects (Singed burns, glare may Dazzle).
 *   act(a)     -> resolves the unit's action (party: chosen by the player; enemies: enemyAction()).
 *   outcome    -> 'win' | 'lose' | 'fled' once the battle is over.
 */
import type { BattleData, BuffStat, Element, PartyState, SkillDef, Stats, StatusId } from './types';

export interface Unit {
  uid: string; id: string; side: 'party' | 'enemy'; name: string; sprite: string; faction?: string;
  level: number; max: Stats; hp: number; focus: number;
  statuses: Partial<Record<StatusId, number>>;     // turns left
  buffs: Partial<Record<BuffStat, { dir: number; turns: number }>>;
  defending: boolean; ko: boolean;
  weak: Element[]; resist: Element[]; immune: StatusId[];
  skills: string[];
  intent: Action | null;                           // enemies pick their move at the start of a round
  patternIdx: number; phase: 1 | 2;
  stealable: string[];                             // items Garnish can still take
  boss: boolean; scale: number;
}

export type ActionKind = 'attack' | 'skill' | 'item' | 'defend' | 'flee';
export interface Action { actor: string; kind: ActionKind; skill?: string; item?: string; target?: string }

export type BattleEvent =
  | { t: 'text'; text: string }
  | { t: 'use'; actor: string; name: string; kind: ActionKind }
  | { t: 'damage'; target: string; amount: number; crit?: boolean; weak?: boolean; resist?: boolean; element?: Element; dot?: StatusId }
  | { t: 'miss'; target: string }
  | { t: 'heal'; target: string; amount: number }
  | { t: 'focus'; target: string; amount: number }
  | { t: 'status'; target: string; status: StatusId; on: boolean }
  | { t: 'buff'; target: string; stat: BuffStat; dir: number }
  | { t: 'ko'; target: string }
  | { t: 'revive'; target: string }
  | { t: 'steal'; target: string; item: string }
  | { t: 'reveal' }
  | { t: 'telegraph'; actor: string }
  | { t: 'fled' };

export type Rng = () => number;

export interface Rewards { xp: number; marks: number; items: string[]; levelUps: { id: string; level: number; learned: string[] }[] }

export function statsAt(base: Stats, growth: Stats, level: number): Stats {
  const s = { ...base };
  for (const k of Object.keys(s) as (keyof Stats)[]) s[k] = base[k] + growth[k] * (level - 1);
  return s;
}

export function newParty(data: BattleData, faction: string): PartyState {
  const roster = [...(data.start[faction] ?? data.start.charter)];
  const members: PartyState['members'] = {};
  for (const id of roster) members[id] = { level: 1, xp: 0 };
  return { roster, members, items: { ...data.startItems }, marks: data.startMarks };
}

export class Battle {
  units: Unit[] = [];
  order: string[] = [];        // this round's turn order (uids)
  turn = -1;                   // index into order
  round = 0;
  actor: Unit | null = null;
  outcome: 'win' | 'lose' | 'fled' | null = null;
  revealTurns = 0;             // Read the Current
  stolen: string[] = [];       // items taken with Garnish (added to the party at the end)
  items: Record<string, number>;  // the party's bag during this battle (copied back on a win)

  constructor(readonly data: BattleData, readonly battleId: string, party: PartyState, readonly weather: string, readonly rng: Rng = Math.random, captainName = 'Captain', names: Record<string, string> = {}) {
    const def = data.battles[battleId];
    if (!def) throw new Error(`No battle "${battleId}" in data/battle/battles.json`);
    this.items = { ...party.items };
    party.roster.slice(0, 3).forEach((id, i) => {
      const m = data.members[id], lv = party.members[id]?.level ?? 1, max = statsAt(m.stats, m.growth, lv);
      this.units.push({
        uid: 'p' + i, id, side: 'party', name: m.name ? m.name.replace('{captain}', captainName) : (names[id] ?? id), sprite: m.sprite, faction: m.faction,
        level: lv, max, hp: max.hp, focus: max.focus, statuses: {}, buffs: {}, defending: false, ko: false,
        weak: [], resist: [], immune: [], skills: m.skills.filter(([, l]) => l <= lv).map(([s]) => s),
        intent: null, patternIdx: 0, phase: 1, stealable: [], boss: false, scale: 1,
      });
    });
    def.enemies.forEach((id, i) => {
      const e = data.enemies[id];
      this.units.push({
        uid: 'e' + i, id, side: 'enemy', name: e.name, sprite: e.sprite, level: 1, max: { ...e.stats }, hp: e.stats.hp, focus: e.stats.focus,
        statuses: {}, buffs: {}, defending: false, ko: false, weak: e.weak, resist: e.resist, immune: e.immune ?? [], skills: [],
        intent: null, patternIdx: 0, phase: 1, stealable: e.drops.map(([it]) => it), boss: !!e.boss, scale: e.scale ?? 1,
      });
    });
    // Duplicate enemy names get letters: Smuggler A, Smuggler B...
    const counts: Record<string, number> = {};
    for (const u of this.enemies) counts[u.name] = (counts[u.name] ?? 0) + 1;
    const seen: Record<string, number> = {};
    for (const u of this.enemies) if (counts[u.name] > 1) { seen[u.name] = (seen[u.name] ?? 0) + 1; u.name += ' ' + 'ABCDEF'[seen[u.name] - 1]; }
  }

  get def() { return this.data.battles[this.battleId]; }
  get party() { return this.units.filter((u) => u.side === 'party'); }
  get enemies() { return this.units.filter((u) => u.side === 'enemy'); }
  unit(uid: string | undefined): Unit | undefined { return this.units.find((u) => u.uid === uid); }
  alive(side: 'party' | 'enemy') { return this.units.filter((u) => u.side === side && !u.ko); }
  private B() { return this.data.balance; }
  private W() { return this.B().weather[this.weather] ?? {}; }

  /** Weather never touches a Halcyon unit (the game's biggest clue). */
  private weatherSafe(u: Unit) { return u.faction === 'halcyon'; }

  /** Effects when the battle opens: rain may start anyone Soaked. */
  start(): BattleEvent[] {
    const ev: BattleEvent[] = [];
    const ch = this.W().soakedStartChance ?? 0;
    if (ch > 0) for (const u of this.units) if (!this.weatherSafe(u) && this.rng() < ch) this.addStatus(u, 'soaked', ev);
    return ev;
  }

  effSpeed(u: Unit): number {
    let s = u.max.speed * this.buffMult(u, 'speed');
    if (u.statuses.soaked) s *= this.B().status.soaked.speedMult ?? 1;
    return s;
  }

  private buffMult(u: Unit, stat: BuffStat) { const b = u.buffs[stat]; return b && b.turns > 0 ? 1 + this.B().buff.step * b.dir : 1; }

  /** Turn order for a round: fastest first; ties go to the party. */
  computeOrder(): string[] {
    return this.units.filter((u) => !u.ko).sort((a, b) => this.effSpeed(b) - this.effSpeed(a) || (a.side === b.side ? a.uid.localeCompare(b.uid) : a.side === 'party' ? -1 : 1)).map((u) => u.uid);
  }

  /** The units still to act this round, the current one first (for the turn-order strip). */
  upcoming(): Unit[] {
    const rest = this.order.slice(Math.max(0, this.turn)).map((id) => this.unit(id)!).filter((u) => u && !u.ko);
    return rest;
  }

  private beginRound(): BattleEvent[] {
    this.round++;
    if (this.revealTurns > 0 && this.round > 1) this.revealTurns--;
    this.order = this.computeOrder();
    this.turn = -1;
    for (const e of this.alive('enemy')) e.intent = this.pickIntent(e);
    return [];
  }

  /** Move to the next unit that can act. Returns start-of-turn events; this.actor is null if the battle ended. */
  advance(): BattleEvent[] {
    const ev: BattleEvent[] = [];
    this.actor = null;
    for (let guard = 0; guard < 100 && !this.outcome; guard++) {
      if (this.turn + 1 >= this.order.length || this.round === 0) ev.push(...this.beginRound());
      this.turn++;
      const u = this.unit(this.order[this.turn]);
      if (!u || u.ko) continue;
      u.defending = false;
      // Singed burns at the start of the turn
      if (u.statuses.singed) {
        const T = this.B().status.singed, d = Math.max(1, Math.min(T.maxPerTick ?? Infinity, Math.round(u.max.hp * (T.dotPct ?? 0))));
        this.hurt(u, d, ev, { dot: 'singed' });
        if (u.ko) { this.checkEnd(); continue; }
      }
      // Glare: a chance each turn to be Dazzled
      const gl = this.W().dazzleChancePerTurn ?? 0;
      if (gl > 0 && !this.weatherSafe(u) && !u.statuses.dazzled && this.rng() < gl) { this.addStatus(u, 'dazzled', ev); ev.push({ t: 'text', text: `The glare dazzles ${u.name}!` }); }
      this.actor = u;
      return ev;
    }
    return ev;
  }

  // ---------------- choosing ----------------

  canUseSkill(u: Unit, id: string): boolean { const s = this.data.skills[id]; return !!s && u.focus >= s.cost && (!s.hpCost || u.hp > Math.ceil(u.max.hp * s.hpCost)); }
  canUseItems(u: Unit): boolean { return !u.statuses.bound; }

  private pickIntent(e: Unit): Action {
    const def = this.data.enemies[e.id];
    if (def.pattern) {
      if (e.phase === 1 && def.phase2 && e.hp < e.max.hp / 2) { e.phase = 2; e.patternIdx = 0; }
      const list = e.phase === 2 && def.phase2 ? def.phase2 : def.pattern;
      const id = list[e.patternIdx % list.length];
      e.patternIdx++;
      return this.targetFor(e, id === 'attack' ? { actor: e.uid, kind: 'attack' } : { actor: e.uid, kind: 'skill', skill: id });
    }
    const low = e.hp < e.max.hp / 2;
    const opts = (def.moves ?? [['attack', 1]]).filter((m) => (m[2] !== 'low' || low) && !(m[0] !== 'attack' && this.data.skills[m[0]]?.item && e.statuses.bound));
    let r = this.rng() * opts.reduce((a, m) => a + m[1], 0);
    let pick = opts[0][0];
    for (const m of opts) { r -= m[1]; if (r <= 0) { pick = m[0]; break; } }
    return this.targetFor(e, pick === 'attack' ? { actor: e.uid, kind: 'attack' } : { actor: e.uid, kind: 'skill', skill: pick });
  }

  private targetFor(e: Unit, a: Action): Action {
    const s = a.skill ? this.data.skills[a.skill] : undefined;
    const foes = this.alive(e.side === 'enemy' ? 'party' : 'enemy');
    if (!s || s.target === 'enemy') a.target = foes[Math.floor(this.rng() * foes.length)]?.uid;
    else if (s.target === 'self') a.target = e.uid;
    return a;
  }

  /** The enemy's move this turn: its intent, re-aimed if its target has fallen. */
  enemyAction(e: Unit): Action {
    let a = e.intent ?? this.pickIntent(e);
    const s = a.skill ? this.data.skills[a.skill] : undefined;
    if (s?.item && e.statuses.bound) a = this.targetFor(e, { actor: e.uid, kind: 'attack' });
    const t = this.unit(a.target);
    if ((a.kind === 'attack' || s?.target === 'enemy') && (!t || t.ko)) a = this.targetFor(e, { ...a });
    e.intent = null;
    return a;
  }

  /** A short description of what an enemy plans to do (Read the Current). */
  intentLabel(e: Unit): string {
    const a = e.intent;
    if (!a) return '';
    const s = a.skill ? this.data.skills[a.skill] : undefined;
    const name = s ? s.name : 'Attack';
    const t = this.unit(a.target);
    return t && t.side === 'party' ? `${name} > ${t.name}` : name;
  }

  // ---------------- resolving ----------------

  act(a: Action): BattleEvent[] {
    const ev: BattleEvent[] = [];
    const u = this.unit(a.actor);
    if (!u || u.ko || this.outcome) return ev;
    if (a.kind === 'defend') {
      u.defending = true;
      const g = Math.min(this.B().defend.focusGain, u.max.focus - u.focus);
      ev.push({ t: 'use', actor: u.uid, name: 'Defend', kind: 'defend' });
      if (g > 0) { u.focus += g; ev.push({ t: 'focus', target: u.uid, amount: g }); }
    } else if (a.kind === 'flee') {
      ev.push({ t: 'use', actor: u.uid, name: 'Flee', kind: 'flee' });
      if (!this.def.canFlee) ev.push({ t: 'text', text: 'There is no running from this one!' });
      else {
        const avg = (l: Unit[]) => l.reduce((s, x) => s + this.effSpeed(x), 0) / Math.max(1, l.length);
        const F = this.B().flee, ch = Math.max(F.min, Math.min(F.max, F.base + (avg(this.alive('party')) - avg(this.alive('enemy'))) * F.perSpeed));
        if (this.rng() < ch) { this.outcome = 'fled'; ev.push({ t: 'fled' }); return ev; }
        ev.push({ t: 'text', text: "Couldn't get away!" });
      }
    } else if (a.kind === 'item') {
      this.useItem(u, a, ev);
    } else if (a.kind === 'attack') {
      ev.push({ t: 'use', actor: u.uid, name: 'Attack', kind: 'attack' });
      const t = this.unit(a.target);
      if (t && !t.ko) this.strike(u, t, { power: 0, physical: true }, ev, true);
    } else if (a.kind === 'skill' && a.skill) {
      this.useSkill(u, a, ev);
    }
    this.endTurn(u, ev);
    this.checkEnd();
    return ev;
  }

  private useSkill(u: Unit, a: Action, ev: BattleEvent[]): void {
    const s = this.data.skills[a.skill!];
    if (!s) return;
    if (u.side === 'party') {
      if (!this.canUseSkill(u, a.skill!)) { ev.push({ t: 'text', text: 'Not enough Focus!' }); return; }
      u.focus -= s.cost;
    }
    ev.push({ t: 'use', actor: u.uid, name: s.name, kind: 'skill' });
    if (s.hpCost) this.hurt(u, Math.ceil(u.max.hp * s.hpCost), ev, {});
    const foes = this.alive(u.side === 'party' ? 'enemy' : 'party'), friends = this.alive(u.side);
    const one = this.unit(a.target);
    const targets: Unit[] =
      s.target === 'all_enemies' ? foes :
      s.target === 'all_allies' ? friends :
      s.target === 'self' ? [u] :
      one && !one.ko ? [one] : s.target === 'enemy' && foes.length ? [foes[0]] : [];
    switch (s.kind) {
      case 'damage': case 'steal':
        for (const t of targets) {
          const hit = this.strike(u, t, s, ev, false);
          if (hit && s.kind === 'steal') this.steal(t, ev);
          if (hit && s.status && !t.ko && this.rng() < s.status.chance) this.addStatus(t, s.status.id, ev);
        }
        break;
      case 'status':
        for (const t of targets) {
          if (this.rng() < (s.status?.chance ?? 1)) { if (!this.addStatus(t, s.status!.id, ev)) ev.push({ t: 'text', text: `${t.name} is unaffected.` }); }
          else ev.push({ t: 'miss', target: t.uid });
        }
        break;
      case 'heal':
        for (const t of targets) {
          const amt = Math.round((s.power ?? 0) + u.max.wits * this.buffMult(u, 'wits') * this.B().heal.witsMult);
          this.heal(t, amt, ev);
          for (const c of s.cures ?? []) if (t.statuses[c]) { delete t.statuses[c]; ev.push({ t: 'status', target: t.uid, status: c, on: false }); }
        }
        break;
      case 'cure':
        for (const t of targets) for (const k of Object.keys(t.statuses) as StatusId[]) { delete t.statuses[k]; ev.push({ t: 'status', target: t.uid, status: k, on: false }); }
        break;
      case 'buff': case 'debuff':
        for (const t of targets) { t.buffs[s.buff!.stat] = { dir: s.buff!.dir, turns: this.B().buff.turns }; ev.push({ t: 'buff', target: t.uid, stat: s.buff!.stat, dir: s.buff!.dir }); }
        break;
      case 'reveal':
        this.revealTurns = (s.turns ?? 3) + 1;
        ev.push({ t: 'reveal' });
        break;
      case 'telegraph':
        ev.push({ t: 'telegraph', actor: u.uid });
        if (s.desc) ev.push({ t: 'text', text: s.desc });
        break;
    }
  }

  private useItem(u: Unit, a: Action, ev: BattleEvent[]): void {
    const it = a.item && this.data.items[a.item];
    if (!it) return;
    if (u.statuses.bound) { ev.push({ t: 'text', text: `${u.name} is Bound and can't use items!` }); return; }
    if (u.side === 'party') {
      if (!this.items[a.item!]) { ev.push({ t: 'text', text: `No ${it.name} left!` }); return; }
      this.items[a.item!] -= 1;
      if (this.items[a.item!] <= 0) delete this.items[a.item!];
    }
    ev.push({ t: 'use', actor: u.uid, name: it.name, kind: 'item' });
    const t = this.unit(a.target) ?? u;
    if (it.revive) {
      if (!t.ko) { ev.push({ t: 'text', text: 'It has no effect.' }); return; }
      t.ko = false; t.hp = Math.max(1, Math.round(t.max.hp * it.revive)); ev.push({ t: 'revive', target: t.uid }); ev.push({ t: 'heal', target: t.uid, amount: t.hp });
      return;
    }
    if (t.ko) { ev.push({ t: 'text', text: 'It has no effect.' }); return; }
    if (it.heal) this.heal(t, it.heal, ev);
    if (it.focus) { const g = Math.min(it.focus, t.max.focus - t.focus); t.focus += g; ev.push({ t: 'focus', target: t.uid, amount: g }); }
    for (const c of it.cure ?? []) if (t.statuses[c]) { delete t.statuses[c]; ev.push({ t: 'status', target: t.uid, status: c, on: false }); }
  }

  /** One hit. Returns false on a miss. basicAttack: the Attack command (Power against Guard, can crit). */
  private strike(u: Unit, t: Unit, s: Pick<SkillDef, 'power' | 'physical' | 'element'>, ev: BattleEvent[], basicAttack: boolean): boolean {
    const B = this.B();
    let acc = B.hitChance + (this.W().accuracy ?? 0);
    if (u.statuses.dazzled) acc += B.status.dazzled.accuracy ?? 0;
    if (this.rng() > acc) { ev.push({ t: 'miss', target: t.uid }); return false; }
    let dmg: number;
    if (s.physical) {
      const atk = u.max.power * this.buffMult(u, 'power') * B.attack.powerMult + (s.power ?? 0);
      dmg = atk - t.max.guard * this.buffMult(t, 'guard') * B.attack.guardMult;
    } else {
      dmg = (s.power ?? 0) + u.max.wits * this.buffMult(u, 'wits') * B.skill.witsMult - t.max.wits * this.buffMult(t, 'wits') * B.skill.resistWitsMult;
    }
    let weak = false, resist = false, crit = false;
    if (s.element) {
      if (t.weak.includes(s.element)) { dmg *= B.weakMult; weak = true; }
      if (t.resist.includes(s.element)) { dmg *= B.resistMult; resist = true; }
      dmg *= this.W().elementMult?.[s.element] ?? 1;
      if (s.element === 'storm' && t.statuses.soaked) dmg *= B.status.soaked.stormTakenMult ?? 1;
    }
    if (basicAttack && this.rng() < B.critChance) { dmg *= B.critMult; crit = true; }
    if (t.defending) dmg *= B.defend.damageMult;
    dmg *= 1 + (this.rng() * 2 - 1) * B.variance;
    const amount = Math.max(1, Math.round(dmg));
    this.hurt(t, amount, ev, { crit, weak, resist, element: s.element });
    return true;
  }

  private hurt(t: Unit, amount: number, ev: BattleEvent[], o: { crit?: boolean; weak?: boolean; resist?: boolean; element?: Element; dot?: StatusId }): void {
    t.hp = Math.max(0, t.hp - amount);
    ev.push({ t: 'damage', target: t.uid, amount, ...o });
    if (t.hp <= 0 && !t.ko) { t.ko = true; t.statuses = {}; t.buffs = {}; t.intent = null; ev.push({ t: 'ko', target: t.uid }); }
  }

  private heal(t: Unit, amount: number, ev: BattleEvent[]): void {
    const g = Math.min(amount, t.max.hp - t.hp);
    t.hp += g;
    ev.push({ t: 'heal', target: t.uid, amount: g });
  }

  private steal(t: Unit, ev: BattleEvent[]): void {
    const it = t.stealable.shift();
    if (!it) { ev.push({ t: 'text', text: `${t.name} has nothing left to garnish.` }); return; }
    this.stolen.push(it);
    ev.push({ t: 'steal', target: t.uid, item: it });
  }

  /** Returns false if the unit is immune. */
  addStatus(t: Unit, id: StatusId, ev: BattleEvent[]): boolean {
    if (t.ko || t.immune.includes(id)) return false;
    const tune = this.B().status[id];
    // a soaking puts out a burn
    if (tune.puttingOut && t.statuses[tune.puttingOut]) { delete t.statuses[tune.puttingOut]; ev.push({ t: 'status', target: t.uid, status: tune.puttingOut, on: false }); }
    t.statuses[id] = tune.turns;
    ev.push({ t: 'status', target: t.uid, status: id, on: true });
    return true;
  }

  private endTurn(u: Unit, ev: BattleEvent[]): void {
    if (u.ko) return;
    // Undertow pulls after acting
    if (u.statuses.undertow) {
      const T = this.B().status.undertow, d = Math.max(1, Math.min(T.maxPerTick ?? Infinity, Math.round(u.max.hp * (T.bleedPct ?? 0))));
      this.hurt(u, d, ev, { dot: 'undertow' });
      if (u.ko) return;
    }
    for (const k of Object.keys(u.statuses) as StatusId[]) {
      u.statuses[k]! -= 1;
      if (u.statuses[k]! <= 0) { delete u.statuses[k]; ev.push({ t: 'status', target: u.uid, status: k, on: false }); }
    }
    for (const k of Object.keys(u.buffs) as BuffStat[]) { u.buffs[k]!.turns -= 1; if (u.buffs[k]!.turns <= 0) delete u.buffs[k]; }
  }

  private checkEnd(): void {
    if (this.outcome) return;
    if (!this.alive('enemy').length) this.outcome = 'win';
    else if (!this.alive('party').length) this.outcome = 'lose';
  }

  /** XP, marks and items for a win. Rolls the drops (minus anything already Garnished). */
  rewards(): Rewards {
    const r: Rewards = { xp: 0, marks: 0, items: [...this.stolen], levelUps: [] };
    for (const e of this.enemies) {
      const d = this.data.enemies[e.id];
      r.xp += d.xp; r.marks += d.marks;
      for (const [it, ch] of d.drops) if (e.stealable.includes(it) && this.rng() < ch) r.items.push(it);
    }
    return r;
  }
}

/** Add a win's rewards to the saved party. Every member gets the XP (even the fallen: nobody is left behind). */
export function applyRewards(data: BattleData, party: PartyState, r: Rewards): Rewards {
  party.marks += r.marks;
  for (const it of r.items) party.items[it] = (party.items[it] ?? 0) + 1;
  for (const id of party.roster) {
    const m = party.members[id] ?? (party.members[id] = { level: 1, xp: 0 });
    m.xp += r.xp;
    const learned: string[] = [];
    let up = false;
    while (m.level - 1 < data.balance.xpToNext.length && m.xp >= data.balance.xpToNext[m.level - 1]) {
      m.xp -= data.balance.xpToNext[m.level - 1];
      m.level++; up = true;
      for (const [s, l] of data.members[id].skills) if (l === m.level) learned.push(s);
    }
    if (up) r.levelUps.push({ id, level: m.level, learned });
  }
  return r;
}
