/** Gathers data/battle/*.json into one BattleData object (and checks it: see checkBattleData). */
import type { BattleData } from './types';
import balance from '../../data/battle/balance.json';
import party from '../../data/battle/party.json';
import skills from '../../data/battle/skills.json';
import items from '../../data/battle/items.json';
import enemies from '../../data/battle/enemies.json';
import battles from '../../data/battle/battles.json';

export const battleData = {
  balance, skills: skills.skills, items: items.items, members: party.members, enemies: enemies.enemies,
  battles: battles.battles, start: party.start, startItems: party.startItems, startMarks: party.startMarks,
} as unknown as BattleData;

/** Mistakes in the battle files, as "data/battle/<file>: <field>: <problem>" lines. */
export function checkBattleData(d: BattleData, opts: { sprites?: Set<string>; locations?: Set<string>; weather?: Set<string>; evidence?: Set<string>; scenes?: Set<string> } = {}): string[] {
  const out: string[] = [];
  const err = (f: string, field: string, m: string) => out.push(`data/battle/${f}: ${field}: ${m}`);
  const elements = ['tide', 'storm', 'brass', 'faith', 'gloam'];
  const statuses = Object.keys(d.balance.status);
  for (const [id, s] of Object.entries(d.skills)) {
    if (s.element && !elements.includes(s.element)) err('skills.json', `${id}.element`, `unknown element "${s.element}"`);
    if (s.status && !statuses.includes(s.status.id)) err('skills.json', `${id}.status`, `unknown status "${s.status.id}"`);
    if ((s.kind === 'buff' || s.kind === 'debuff') && !s.buff) err('skills.json', id, 'a buff needs "buff": { "stat", "dir" }');
  }
  for (const [id, m] of Object.entries(d.members)) {
    for (const [s] of m.skills) if (!d.skills[s]) err('party.json', `${id}.skills`, `unknown skill "${s}"`);
    if (opts.sprites && !opts.sprites.has(m.sprite)) err('party.json', `${id}.sprite`, `no chibi or sprite "${m.sprite}" in assets/index.json`);
  }
  for (const [f, list] of Object.entries(d.start)) for (const id of list) if (!d.members[id]) err('party.json', `start.${f}`, `unknown member "${id}"`);
  for (const it of Object.keys(d.startItems)) if (!d.items[it]) err('party.json', 'startItems', `unknown item "${it}"`);
  for (const [id, e] of Object.entries(d.enemies)) {
    for (const [mv] of e.moves ?? []) if (mv !== 'attack' && !d.skills[mv]) err('enemies.json', `${id}.moves`, `unknown skill "${mv}"`);
    for (const mv of [...(e.pattern ?? []), ...(e.phase2 ?? [])]) if (mv !== 'attack' && !d.skills[mv]) err('enemies.json', `${id}.pattern`, `unknown skill "${mv}"`);
    if (!e.moves && !e.pattern) err('enemies.json', id, 'needs "moves" or "pattern"');
    for (const [it] of e.drops) if (!d.items[it]) err('enemies.json', `${id}.drops`, `unknown item "${it}"`);
    for (const el of [...e.weak, ...e.resist]) if (!elements.includes(el)) err('enemies.json', `${id}.weak/resist`, `unknown element "${el}"`);
    if (opts.sprites && !opts.sprites.has(e.sprite)) err('enemies.json', `${id}.sprite`, `no chibi or sprite "${e.sprite}" in assets/index.json`);
  }
  for (const [id, b] of Object.entries(d.battles)) {
    if (!b.enemies.length || b.enemies.length > 4) err('battles.json', `${id}.enemies`, 'needs 1 to 4 enemies');
    for (const e of b.enemies) if (!d.enemies[e]) err('battles.json', `${id}.enemies`, `unknown enemy "${e}"`);
    if (opts.weather && !opts.weather.has(b.weather)) err('battles.json', `${id}.weather`, `unknown weather "${b.weather}"`);
    if (opts.locations && b.backdrop !== 'wreck' && !opts.locations.has(b.backdrop)) err('battles.json', `${id}.backdrop`, `unknown location "${b.backdrop}"`);
    for (const e of [...(b.onWin ?? []), ...(b.onLose ?? [])]) {
      if (e.goto && opts.scenes && !opts.scenes.has(e.goto)) err('battles.json', `${id}.onWin/onLose`, `no scene "${e.goto}" in data/dialogue/`);
      if (e.giveEvidence && opts.evidence && !opts.evidence.has(e.giveEvidence)) err('battles.json', `${id}.onWin`, `unknown evidence "${e.giveEvidence}"`);
    }
  }
  return out;
}
