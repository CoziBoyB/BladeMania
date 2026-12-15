/**
 * Content: all the data files, gathered in one place, plus the checker that catches mistakes
 * (missing portraits, broken next links, unknown evidence, unreachable lines) with messages
 * naming the file and field.
 */
import type { ShowdownDef, SLine } from './showdown/types';
import type { UiTheme } from './engine/assets';
import type { Scene, Tier, Effect, Cond } from './dialogue/types';

export interface FactionDef { latinName?: string; latinMotto?: string; homeland?: string; theme?: UiTheme; id: string; side: string; name: string; short: string; motto: string; colour: string; accent: string; text: string; lead: string; party: string[]; ship: string | null; intro: string | null; hidden: boolean; pitch: string }
export interface CharacterDef { id: string; name: string; faction: string; portrait: string; sprite: string; quips?: Record<string, string[]> }
export interface WeatherState { name: string; sky: [string, string]; sea: [string, string]; haze: number; rain: number; wind: number; wave: number; skyFlash: number; reactions: Record<string, number>; battle: Record<string, number>; sailing: Record<string, number> }
export interface WeatherData { reactionLimits: Record<string, number>; quipChance: number; glareShieldChance: number; states: Record<string, WeatherState> }
export interface LocationDef { id: string; name: string; reach: string; outdoors: boolean; backgrounds: string[]; horizon: number; showShip?: boolean; weatherTable: Record<string, number> }
export interface EvidenceDef { id: string; name: string; icon: string; short: string; examine: string; source: string; unlocks: string[]; keyItem?: boolean; draft?: boolean }
export interface CodexEntry { id: string; title: string; category: string; voice: string; body: string; unlockedBy: string; redactions?: { text: string; flag: string }[]; silhouette?: string; figure?: string; draft?: boolean }

export interface Content {
  factions: { startingStanding: { home: number; otherVisible: number; halcyon: number }; tiers: Tier[]; factions: FactionDef[] };
  characters: { characters: CharacterDef[] };
  weather: WeatherData;
  locations: { locations: LocationDef[] };
  evidence: { evidence: EvidenceDef[]; presentFallback?: string[] };
  codex: { categories: string[]; entries: CodexEntry[] };
  /** Battle ids from data/battle/battles.json, so dialogue can check its startBattle effects. */
  battles?: Record<string, unknown>;
  scenes: Record<string, Scene>;
  showdowns: Record<string, ShowdownDef>;
}

/** Minimal view of assets/index.json the checker needs. */
export interface AssetIds { portraits: { id: string; rows: string[] }[]; sprites: { id: string }[]; icons: { id: string }[]; ships: { id: string }[]; backgrounds: { id: string }[] }

export function validate(c: Content, a?: AssetIds): string[] {
  const errs: string[] = [];
  const err = (file: string, field: string, msg: string) => errs.push(`data/${file}: ${field}: ${msg}`);
  const chars = new Map(c.characters.characters.map((x) => [x.id, x]));
  const facIds = new Set(c.factions.factions.map((f) => f.id));
  const evIds = new Set(c.evidence.evidence.map((e) => e.id));
  const codexIds = new Set(c.codex.entries.map((e) => e.id));
  const weatherIds = new Set(Object.keys(c.weather.states));
  const locIds = new Set(c.locations.locations.map((l) => l.id));
  const portraitRows = new Map((a?.portraits ?? []).map((p) => [p.id, p.rows]));
  const spriteIds = new Set((a?.sprites ?? []).map((s) => s.id));
  const iconIds = new Set((a?.icons ?? []).map((s) => s.id));
  const bgIds = new Set((a?.backgrounds ?? []).map((s) => s.id));
  const shipIds = new Set((a?.ships ?? []).map((s) => s.id));

  for (const f of c.factions.factions) {
    if (!chars.has(f.lead)) err('factions.json', `${f.id}.lead`, `unknown character "${f.lead}"`);
    for (const p of f.party) if (!chars.has(p)) err('factions.json', `${f.id}.party`, `unknown character "${p}"`);
    if (f.intro && !c.scenes[f.intro]) err('factions.json', `${f.id}.intro`, `no scene "${f.intro}" in data/dialogue/`);
    if (a && f.ship && !shipIds.has(f.ship)) err('factions.json', `${f.id}.ship`, `no ship "${f.ship}" in assets/index.json`);
  }
  for (const ch of c.characters.characters) {
    if (!facIds.has(ch.faction)) err('characters.json', `${ch.id}.faction`, `unknown faction "${ch.faction}"`);
    if (a && !portraitRows.has(ch.portrait)) err('characters.json', `${ch.id}.portrait`, `missing portrait "${ch.portrait}" in assets/index.json`);
    if (a && !spriteIds.has(ch.sprite)) err('characters.json', `${ch.id}.sprite`, `missing sprite "${ch.sprite}" in assets/index.json`);
  }
  for (const l of c.locations.locations) {
    for (const w of Object.keys(l.weatherTable)) if (!weatherIds.has(w)) err('locations.json', `${l.id}.weatherTable`, `unknown weather "${w}"`);
    if (a) for (const b of l.backgrounds) if (!bgIds.has(b)) err('locations.json', `${l.id}.backgrounds`, `no background "${b}" in assets/index.json`);
  }
  for (const e of c.evidence.evidence) {
    if (a && !iconIds.has(e.icon)) err('evidence.json', `${e.id}.icon`, `no icon "${e.icon}" in assets/index.json`);
    for (const u of e.unlocks) if (!codexIds.has(u)) err('evidence.json', `${e.id}.unlocks`, `unknown Dry Texts entry "${u}"`);
  }
  for (const e of c.codex.entries) {
    if (!c.codex.categories.includes(e.category)) err('dry_texts.json', `${e.id}.category`, `unknown category "${e.category}"`);
    if (e.unlockedBy.startsWith('evidence:') && !evIds.has(e.unlockedBy.slice(9))) err('dry_texts.json', `${e.id}.unlockedBy`, `unknown evidence "${e.unlockedBy.slice(9)}"`);
    for (const r of e.redactions ?? []) if (!e.body.includes(r.text)) err('dry_texts.json', `${e.id}.redactions`, `text "${r.text}" is not in the body`);
  }

  const checkCond = (file: string, field: string, cond: Cond | undefined) => {
    if (!cond) return;
    if (cond.evidence && !evIds.has(cond.evidence)) err(file, field, `unknown evidence "${cond.evidence}"`);
    if (cond.notEvidence && !evIds.has(cond.notEvidence)) err(file, field, `unknown evidence "${cond.notEvidence}"`);
    if (cond.standing && !facIds.has(cond.standing.faction)) err(file, field, `unknown faction "${cond.standing.faction}"`);
    for (const w of cond.weather === undefined ? [] : Array.isArray(cond.weather) ? cond.weather : [cond.weather]) if (!weatherIds.has(w)) err(file, field, `unknown weather "${w}"`);
    for (const x of [...(cond.all ?? []), ...(cond.any ?? []), ...(cond.not ? [cond.not] : [])]) checkCond(file, field, x);
  };
  const checkEffects = (file: string, field: string, list: Effect[] | undefined) => {
    for (const e of list ?? []) {
      if (e.giveEvidence && !evIds.has(e.giveEvidence)) err(file, field, `unknown evidence "${e.giveEvidence}"`);
      if (e.takeEvidence && !evIds.has(e.takeEvidence)) err(file, field, `unknown evidence "${e.takeEvidence}"`);
      if (e.standing && !facIds.has(e.standing.faction)) err(file, field, `unknown faction "${e.standing.faction}"`);
      if (e.weather && !weatherIds.has(e.weather)) err(file, field, `unknown weather "${e.weather}"`);
      for (const d of [e.unlockCodex, e.unlockDryText]) if (d && !codexIds.has(d)) err(file, field, `unknown Dry Texts entry "${d}"`);
      if (e.startShowdown && !c.showdowns[e.startShowdown]) err(file, field, `no showdown "${e.startShowdown}" in data/showdowns/`);
      if (e.goto && !c.scenes[e.goto]) err(file, field, `goto points to missing scene "${e.goto}"`);
      if (e.startBattle && c.battles && !c.battles[e.startBattle]) err(file, field, `no battle "${e.startBattle}" in data/battle/battles.json`);
    }
  };

  for (const [sid, s] of Object.entries(c.scenes)) {
    const file = `dialogue/${sid}.json`;
    if (s.id !== sid) err(file, 'id', `should be "${sid}" to match the file name`);
    if (!locIds.has(s.location)) err(file, 'location', `unknown location "${s.location}"`);
    if (s.weather && !weatherIds.has(s.weather)) err(file, 'weather', `unknown weather "${s.weather}"`);
    if (!s.nodes[s.start]) err(file, 'start', `node "${s.start}" does not exist`);
    const reach = new Set<string>();
    const stack = [s.start];
    while (stack.length) {
      const id = stack.pop()!;
      if (reach.has(id) || !s.nodes[id]) continue;
      reach.add(id);
      const n = s.nodes[id];
      const targets: string[] = [];
      if (typeof n.next === 'string') targets.push(n.next);
      else for (const r of n.next ?? []) targets.push(r.to);
      for (const ch of n.choices ?? []) if (ch.next) targets.push(ch.next);
      for (const r of n.present ?? []) targets.push(r.next);
      stack.push(...targets);
    }
    for (const [nid, n] of Object.entries(s.nodes)) {
      const f = `nodes.${nid}`;
      if (n.speaker !== 'narrator' && n.speaker !== 'captain') {
        const ch = chars.get(n.speaker);
        if (!ch) err(file, `${f}.speaker`, `unknown character "${n.speaker}"`);
        else if (a && n.expr && !(portraitRows.get(ch.portrait) ?? []).includes(n.expr)) err(file, `${f}.expr`, `${ch.portrait} has no "${n.expr}" expression`);
      }
      if (typeof n.next === 'string' && !s.nodes[n.next]) err(file, `${f}.next`, `points to missing node "${n.next}"`);
      if (Array.isArray(n.next)) n.next.forEach((r, i) => { if (!s.nodes[r.to]) err(file, `${f}.next[${i}]`, `points to missing node "${r.to}"`); checkCond(file, `${f}.next[${i}].if`, r.if); });
      (n.choices ?? []).forEach((ch, i) => {
        if (ch.next && !s.nodes[ch.next]) err(file, `${f}.choices[${i}].next`, `points to missing node "${ch.next}"`);
        checkCond(file, `${f}.choices[${i}].if`, ch.if);
        checkEffects(file, `${f}.choices[${i}].effects`, ch.effects);
      });
      checkEffects(file, `${f}.effects`, n.effects);
      (n.present ?? []).forEach((r, i) => {
        for (const ev of Array.isArray(r.evidence) ? r.evidence : [r.evidence]) if (!evIds.has(ev)) err(file, `${f}.present[${i}].evidence`, `unknown evidence "${ev}"`);
        if (!s.nodes[r.next]) err(file, `${f}.present[${i}].next`, `points to missing node "${r.next}"`);
        checkEffects(file, `${f}.present[${i}].effects`, r.effects);
      });
      if (n.weather && !weatherIds.has(n.weather)) err(file, `${f}.weather`, `unknown weather "${n.weather}"`);
      const ends = n.next || n.choices?.length || (n.effects ?? []).some((e) => e.end || e.goto || e.startShowdown || e.startBattle);
      if (!ends) err(file, f, 'has no next, no choices and no end/goto effect');
      if (!reach.has(nid)) err(file, f, 'can never be reached from the start node');
    }
  }

  // --- showdowns ---
  for (const [sid, sd] of Object.entries(c.showdowns ?? {})) {
    const file = `showdowns/${sid}.json`;
    if (sd.id !== sid) err(file, 'id', `should be "${sid}" to match the file name`);
    if (!locIds.has(sd.location)) err(file, 'location', `unknown location "${sd.location}"`);
    if (sd.weather && !weatherIds.has(sd.weather)) err(file, 'weather', `unknown weather "${sd.weather}"`);
    if (!['tide_moot', 'tribunal', 'arbitration'].includes(sd.setting)) err(file, 'setting', `should be tide_moot, tribunal or arbitration`);
    for (const [k, who] of [['witness', sd.witness], ['judge', sd.judge]] as const) if (who && !chars.has(who)) err(file, k, `unknown character "${who}"`);
    const checkLines = (field: string, lines: SLine[] | undefined) => (lines ?? []).forEach((l, i) => {
      if (l.speaker === 'narrator' || l.speaker === 'captain') return;
      const ch = chars.get(l.speaker);
      if (!ch) err(file, `${field}[${i}].speaker`, `unknown character "${l.speaker}"`);
      else if (a && l.expr && !(portraitRows.get(ch.portrait) ?? []).includes(l.expr)) err(file, `${field}[${i}].expr`, `${ch.portrait} has no "${l.expr}" expression`);
    });
    checkLines('intro', sd.intro);
    if (!sd.rounds?.length) err(file, 'rounds', 'needs at least one round');
    sd.rounds.forEach((r, ri) => {
      const f = `rounds[${ri}]`;
      checkLines(`${f}.intro`, r.intro);
      const ids = new Set(r.statements.map((st) => st.id));
      const visible = r.statements.filter((st) => !st.hidden).length;
      if (visible < 3 || visible > 6) err(file, `${f}.statements`, `has ${visible} visible statements; testimony should have 3 to 6`);
      if (!r.statements.some((st) => st.contradiction)) err(file, `${f}.statements`, 'no statement has a contradiction, so this round can never be won');
      r.statements.forEach((st, si) => {
        const g = `${f}.statements[${si}]`;
        if (a && st.expr && !(portraitRows.get(chars.get(sd.witness)?.portrait ?? '') ?? []).includes(st.expr)) err(file, `${g}.expr`, `the witness has no "${st.expr}" expression`);
        checkLines(`${g}.press`, st.press);
        checkEffects(file, `${g}.pressEffects`, st.pressEffects);
        if (st.reveals && !r.statements.find((x) => x.id === st.reveals && x.hidden)) err(file, `${g}.reveals`, `no hidden statement "${st.reveals}" in this round`);
        if (st.contradiction) {
          for (const ev of Array.isArray(st.contradiction.evidence) ? st.contradiction.evidence : [st.contradiction.evidence]) if (!evIds.has(ev)) err(file, `${g}.contradiction.evidence`, `unknown evidence "${ev}"`);
          checkLines(`${g}.contradiction.lines`, st.contradiction.lines);
          checkEffects(file, `${g}.contradiction.effects`, st.contradiction.effects);
        }
      });
      if (ids.size !== r.statements.length) err(file, `${f}.statements`, 'two statements share an id');
    });
    sd.wrong.forEach((w, i) => checkLines(`wrong[${i}]`, w));
    for (const k of ['win', 'lose'] as const) { checkLines(`${k}.lines`, sd[k].lines); checkEffects(file, `${k}.effects`, sd[k].effects); }
  }
  return errs;
}

/** Codex entries unlocked by a key such as a flag name or "evidence:almanac". */
export function codexIndex(c: Content): Map<string, string[]> {
  const m = new Map<string, string[]>();
  const add = (k: string, id: string) => { const l = m.get(k) ?? []; if (!l.includes(id)) l.push(id); m.set(k, l); };
  for (const e of c.codex.entries) add(e.unlockedBy, e.id);
  for (const ev of c.evidence.evidence) for (const u of ev.unlocks) add('evidence:' + ev.id, u);
  return m;
}
