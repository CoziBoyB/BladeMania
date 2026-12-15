/**
 * Battle data shapes (data/battle/*.json). WRITING_GUIDE.md explains every field with examples.
 */
import type { Effect } from '../dialogue/types';

export type StatId = 'hp' | 'focus' | 'power' | 'guard' | 'wits' | 'speed';
export type Stats = Record<StatId, number>;
export type Element = 'tide' | 'storm' | 'brass' | 'faith' | 'gloam';
export type StatusId = 'soaked' | 'singed' | 'dazzled' | 'bound' | 'undertow';
export type BuffStat = 'power' | 'guard' | 'wits' | 'speed';
export type Target = 'enemy' | 'all_enemies' | 'ally' | 'all_allies' | 'self' | 'ko_ally';

export interface SkillDef {
  name: string; tree?: string; cost: number; target: Target;
  kind: 'damage' | 'heal' | 'buff' | 'debuff' | 'status' | 'cure' | 'reveal' | 'steal' | 'telegraph';
  element?: Element; power?: number; physical?: boolean;
  status?: { id: StatusId; chance: number };
  buff?: { stat: BuffStat; dir: 1 | -1 };
  cures?: StatusId[];
  hpCost?: number;          // fraction of the user's max HP paid to use it (Collateral)
  turns?: number;           // for reveal
  item?: boolean;           // an enemy using an item: Bound blocks it
  desc?: string;
}

export interface ItemDef { name: string; target: 'ally' | 'ko_ally' | 'all_allies'; heal?: number; focus?: number; cure?: StatusId[]; revive?: number; price: number; desc: string }

export interface MemberDef { name?: string; sprite: string; faction: string; stats: Stats; growth: Stats; skills: [string, number][] }

export type MoveRule = [string, number] | [string, number, 'low'];
export interface EnemyDef {
  name: string; sprite: string; stats: Stats; weak: Element[]; resist: Element[]; immune?: StatusId[];
  moves?: MoveRule[]; pattern?: string[]; phase2?: string[];
  xp: number; marks: number; drops: [string, number][]; boss?: boolean; scale?: number;
}

export interface BattleDef {
  title: string; draft?: boolean; enemies: string[]; backdrop: string; weather: string;
  canFlee: boolean; boss?: boolean; tutorial?: boolean; onWin?: Effect[]; onLose?: Effect[];
}

export interface StatusTuning { name: string; tag: string; colour: string; turns: number; speedMult?: number; stormTakenMult?: number; puttingOut?: StatusId; dotPct?: number; accuracy?: number; bleedPct?: number; maxPerTick?: number }
export interface Balance {
  xpToNext: number[]; hitChance: number; critChance: number; critMult: number; variance: number;
  attack: { powerMult: number; guardMult: number }; skill: { witsMult: number; resistWitsMult: number }; heal: { witsMult: number };
  defend: { damageMult: number; focusGain: number }; weakMult: number; resistMult: number;
  flee: { base: number; perSpeed: number; min: number; max: number };
  buff: { turns: number; step: number };
  status: Record<StatusId, StatusTuning>;
  weather: Record<string, { elementMult?: Partial<Record<Element, number>>; soakedStartChance?: number; accuracy?: number; dazzleChancePerTurn?: number }>;
}

export interface BattleData {
  balance: Balance;
  skills: Record<string, SkillDef>;
  items: Record<string, ItemDef>;
  members: Record<string, MemberDef>;
  enemies: Record<string, EnemyDef>;
  battles: Record<string, BattleDef>;
  start: Record<string, string[]>;
  startItems: Record<string, number>;
  startMarks: number;
}

/** What a save remembers about the party between battles. */
export interface PartyState {
  roster: string[];                                   // member ids, in battle order (max 3 active)
  members: Record<string, { level: number; xp: number }>;
  items: Record<string, number>;
  marks: number;
}
