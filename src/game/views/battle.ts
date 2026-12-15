/**
 * The battle screen (milestone 5).
 *
 *   top strip ........ who acts next this round (head crops), and the weather
 *   battlefield ...... enemies on the left (mirrored), the party on the right
 *   party panel ...... HP and Focus for each member, with status tags
 *   message line ..... what just happened
 *   commands ......... Attack, Skill, Item, Defend, Flee
 *
 * All the rules live in src/battle/engine.ts. This screen only asks the engine what happened
 * (a list of events) and plays those events back one at a time, so the numbers are never
 * decided here.
 */
import type { App, View } from '../app';
import type { LocationDef } from '../../content';
import type { Effect } from '../../dialogue/types';
import { Battle, newParty, applyRewards, type Action, type BattleEvent, type Unit, type Rewards } from '../../battle/engine';
import { battleData } from '../../battle/data';
import type { Element } from '../../battle/types';
import { DialogueRunner } from '../../dialogue/runner';
import { World } from '../../weather/world';
import { frame, text, rect, blit, wrap, dither, accent, PAL, FONT_HEAD, FONT_TEXT } from '../../engine/draw';
import { DialogueView } from './dialogue';
import { EndCard } from './endcard';
import { TitleView } from './title';

const FIELD_H = 192;
const PANEL_Y = 194, MSG_Y = 236, CMD_Y = 256;
const EL_COL: Record<Element | 'none', string> = { tide: '#7cc4ea', storm: '#fff6c8', brass: '#c9a23a', faith: '#f5e6a8', gloam: '#7ef0e6', none: '#d9d0b8' };

type Mode = 'play' | 'command' | 'skill' | 'item' | 'target' | 'win' | 'lose' | 'fled';

interface Look { anim: 'idle' | 'attack' | 'hit' | 'defeat'; t: number; dx: number; lunge: number; hitT: number; fade: number }
interface Float { x: number; y: number; text: string; color: string; t: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; color: string }

/** Where each unit's feet go, by how many share its side. x is the centre for enemies; the party mirrors it. */
const SLOTS: Record<number, [number, number][]> = {
  1: [[46, 168]],
  2: [[42, 122], [50, 176]],
  3: [[44, 96], [28, 142], [52, 188]],
  4: [[44, 90], [24, 124], [52, 156], [30, 188]],
};

export class BattleView implements View {
  private b: Battle;
  private world: World;
  private loc: LocationDef | undefined;
  private mode: Mode = 'play';
  private queue: BattleEvent[] = [];
  private wait = 0.6;
  private needAdvance = true;
  private msg = '';
  private banner: { text: string; t: number } | null = null;
  private flash = 0;
  private looks = new Map<string, Look>();
  private floats: Float[] = [];
  private sparks: Spark[] = [];
  private pending: Action | null = null;
  private lastAction: Action | null = null;
  private targets: Unit[] = [];
  private page = 0;
  private rewards: Rewards | null = null;
  private nextScene: string | null = null;
  private tutorialShown = false;

  constructor(private app: App, private battleId: string) {
    const s = app.state!;
    if (!s.party) s.party = newParty(battleData, s.home);
    const def = battleData.battles[battleId];
    if (!def) throw new Error(`No battle "${battleId}" in data/battle/battles.json`);
    const names = Object.fromEntries(app.content.characters.characters.map((c) => [c.id, c.name]));
    this.b = new Battle(battleData, battleId, s.party, def.weather, Math.random, s.captain || 'Captain', names);
    this.loc = app.content.locations.locations.find((l) => l.id === def.backdrop);
    this.world = new World(app);
    for (const u of this.b.units) this.looks.set(u.uid, { anim: 'idle', t: Math.random(), dx: 0, lunge: 0, hitT: 0, fade: 1 });
    s.scene = 'battle:' + battleId; s.node = '';
    app.autosave();
    this.msg = def.title + '!';
    this.queue.push(...this.b.start());
  }

  // ------------------------------------------------------------ flow

  update(dt: number): void {
    const w = this.app.weatherState(this.b.weather);
    this.app.wind = w.wind;
    this.world.update(dt, w, FIELD_H);
    for (const l of this.looks.values()) {
      l.t += dt;
      if (l.lunge > 0) l.lunge = Math.max(0, l.lunge - dt);
      if (l.hitT > 0) l.hitT = Math.max(0, l.hitT - dt);
      if (l.anim !== 'defeat' && l.lunge <= 0 && l.hitT <= 0 && l.anim !== 'idle') { l.anim = 'idle'; l.t = 0; }
    }
    for (const u of this.b.units) { const l = this.looks.get(u.uid)!; if (u.ko && u.side === 'enemy') l.fade = Math.max(0, l.fade - dt * 1.2); }
    for (const f of this.floats) { f.t += dt; f.y -= dt * 14; }
    this.floats = this.floats.filter((f) => f.t < 0.9);
    for (const p of this.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; }
    this.sparks = this.sparks.filter((p) => p.t < 0.5);
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.flash > 0) this.flash -= dt;

    if (this.mode !== 'play') return;
    if (this.wait > 0) { this.wait -= dt; return; }
    if (this.queue.length) { this.show(this.queue.shift()!); return; }
    this.step();
  }

  /** Ask the engine for the next thing to happen. */
  private step(): void {
    const b = this.b;
    if (b.outcome) { this.finish(); return; }
    if (this.needAdvance) {
      this.needAdvance = false;
      this.queue.push(...b.advance());
      return;
    }
    const u = b.actor;
    if (!u) { this.needAdvance = true; return; }
    if (u.side === 'enemy') {
      const a = b.enemyAction(u);
      this.lastAction = a;
      this.queue.push(...b.act(a));
      this.needAdvance = true;
      return;
    }
    this.mode = 'command';
    this.page = 0;
    this.msg = b.def.tutorial && !this.tutorialShown ? `${u.name}'s turn. Tap Attack, then tap an enemy.` : `${u.name}'s turn.`;
    this.tutorialShown = true;
  }

  private submit(a: Action): void {
    this.lastAction = a;
    this.queue.push(...this.b.act(a));
    this.needAdvance = true;
    this.mode = 'play';
    this.wait = 0;
    this.app.audio.play('tap');
  }

  /** Choose a target for an action, or send it straight away if it needs none. */
  private aim(a: Action, kind: 'enemy' | 'ally' | 'ko_ally' | 'none'): void {
    if (kind === 'none') { this.submit(a); return; }
    const list = kind === 'enemy' ? this.b.alive('enemy') : kind === 'ally' ? this.b.alive('party') : this.b.party.filter((u) => u.ko);
    if (!list.length) { this.msg = kind === 'ko_ally' ? 'Nobody needs reviving.' : 'No one to target.'; return; }
    if (list.length === 1) { this.submit({ ...a, target: list[0].uid }); return; }
    this.pending = a; this.targets = list; this.mode = 'target';
    this.msg = 'Choose a target.';
  }

  // ------------------------------------------------------------ playing events back

  private name(uid: string): string { return this.b.unit(uid)?.name ?? '?'; }
  private look(uid: string): Look { return this.looks.get(uid)!; }

  private show(e: BattleEvent): void {
    const app = this.app, B = battleData.balance;
    switch (e.t) {
      case 'text': this.msg = e.text; this.wait = 0.9; break;
      case 'use': {
        const u = this.b.unit(e.actor)!;
        if (e.kind === 'attack' || e.kind === 'skill') { const l = this.look(e.actor); l.anim = 'attack'; l.t = 0; l.lunge = 0.3; }
        const sk = this.lastAction?.skill ? battleData.skills[this.lastAction.skill] : undefined;
        if (u.boss && e.kind === 'skill') { this.banner = { text: e.name, t: 1.3 }; this.msg = `${u.name}: ${e.name}`; this.wait = 1.1; app.audio.play('callout'); }
        else if (e.kind === 'defend') { this.msg = `${u.name} defends.`; this.wait = 0.5; }
        else if (e.kind === 'flee') { this.msg = `${u.name} tries to run...`; this.wait = 0.6; }
        else { this.msg = e.kind === 'attack' ? `${u.name} attacks!` : `${u.name}: ${e.name}${sk?.item && u.side === 'enemy' ? '' : '!'}`; this.wait = 0.45; }
        break;
      }
      case 'damage': {
        const c = this.centre(e.target), l = this.look(e.target);
        if (!this.b.unit(e.target)!.ko) { l.anim = 'hit'; l.t = 0; }
        l.hitT = 0.3;
        const col = e.dot ? B.status[e.dot].colour : e.crit ? PAL.flash : '#ff8a7a';
        this.floats.push({ x: c[0], y: c[1] - 10, text: String(e.amount) + (e.crit ? '!' : ''), color: col, t: 0 });
        if (e.weak) this.floats.push({ x: c[0], y: c[1] - 20, text: 'WEAK', color: '#ffd166', t: 0 });
        if (e.resist) this.floats.push({ x: c[0], y: c[1] - 20, text: 'RESIST', color: PAL.mute, t: 0 });
        if (e.dot) this.msg = `${this.name(e.target)} ${e.dot === 'singed' ? 'burns' : 'is dragged by the undertow'}.`;
        this.burst(c[0], c[1], EL_COL[e.element ?? 'none'], e.crit ? 16 : 9);
        app.shake.kick(e.crit ? 3 : 1.5, 0.18);
        app.audio.play(e.element === 'storm' ? 'lightning' : e.element === 'tide' ? 'wave' : 'tap');
        this.wait = e.crit ? 0.55 : 0.4;
        break;
      }
      case 'miss': { const c = this.centre(e.target); this.floats.push({ x: c[0], y: c[1] - 10, text: 'MISS', color: PAL.mute, t: 0 }); this.wait = 0.4; break; }
      case 'heal': { const c = this.centre(e.target); this.floats.push({ x: c[0], y: c[1] - 10, text: '+' + e.amount, color: '#8ef0a0', t: 0 }); this.burst(c[0], c[1], '#8ef0a0', 6); this.wait = 0.4; break; }
      case 'focus': { const c = this.centre(e.target); this.floats.push({ x: c[0], y: c[1] - 2, text: '+' + e.amount + 'F', color: '#9fd8ff', t: 0 }); this.wait = 0.25; break; }
      case 'status': {
        const st = B.status[e.status], c = this.centre(e.target);
        this.msg = e.on ? `${this.name(e.target)} is ${st.name}!` : `${this.name(e.target)} is no longer ${st.name}.`;
        if (e.on) this.floats.push({ x: c[0], y: c[1] - 18, text: st.tag, color: st.colour, t: 0 });
        this.wait = 0.6;
        break;
      }
      case 'buff': this.msg = `${this.name(e.target)}'s ${e.stat} ${e.dir > 0 ? 'rises' : 'falls'}!`; this.wait = 0.55; break;
      case 'ko': {
        const u = this.b.unit(e.target)!, l = this.look(e.target);
        l.anim = 'defeat'; l.t = 0;
        this.msg = u.side === 'enemy' ? `${u.name} is beaten!` : `${u.name} falls!`;
        this.wait = 0.7;
        break;
      }
      case 'revive': { const l = this.look(e.target); l.anim = 'idle'; l.t = 0; this.msg = `${this.name(e.target)} is back on their feet!`; this.wait = 0.7; break; }
      case 'steal': this.msg = `Garnished: ${battleData.items[e.item]?.name ?? e.item}!`; this.wait = 0.7; break;
      case 'reveal': this.msg = 'Read the Current: you can see what the enemy plans.'; this.wait = 0.9; break;
      case 'telegraph': {
        const sk = this.lastAction?.skill ? battleData.skills[this.lastAction.skill] : undefined;
        this.msg = sk?.desc ?? 'Something is winding up...';
        if (!app.settings.reduceFlashing) this.flash = 0.25;
        this.wait = 1.4;
        break;
      }
      case 'fled': this.msg = 'Got away!'; this.wait = 0.8; break;
    }
  }

  private burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 40;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: Math.random() * 0.15, color });
    }
  }

  // ------------------------------------------------------------ the end of a battle

  private finish(): void {
    const b = this.b, s = this.app.state!, def = b.def;
    const runner = new DialogueRunner(s, {
      onNotice: (t) => this.app.toast(t),
      evidenceName: (id) => this.app.content.evidence.evidence.find((e) => e.id === id)?.name ?? id,
      codexUnlocks: (k) => this.app.codexByKey.get(k) ?? [],
    });
    const run = (list: Effect[] | undefined, skipAllButGoto = false) => {
      for (const e of list ?? []) {
        if (e.goto) { this.nextScene = e.goto; continue; }
        if (!skipAllButGoto) runner.apply(e);
      }
    };
    if (b.outcome === 'win') {
      s.party!.items = { ...b.items };
      this.rewards = applyRewards(battleData, s.party!, b.rewards());
      run(def.onWin);
      this.mode = 'win';
    } else if (b.outcome === 'fled') {
      s.party!.items = { ...b.items };
      run(def.onWin, true);   // running away still moves the story on, but earns nothing
      this.mode = 'fled';
    } else {
      if (def.onLose) run(def.onLose);
      this.mode = 'lose';
    }
    this.app.audio.play('notice');
  }

  private continueStory(): void {
    const app = this.app;
    if (this.nextScene) app.setView(new DialogueView(app, this.nextScene));
    else { app.autosave(); app.setView(new EndCard(app)); }
  }

  // ------------------------------------------------------------ drawing

  /** Feet position for a unit. */
  private slot(u: Unit): [number, number] {
    const side = u.side === 'enemy' ? this.b.enemies : this.b.party;
    const list = SLOTS[Math.min(4, side.length)] ?? SLOTS[3];
    const [x, y] = list[side.indexOf(u)] ?? list[0];
    return u.side === 'enemy' ? [x, y] : [180 - x, y];
  }

  private centre(uid: string): [number, number] {
    const u = this.b.unit(uid)!, [x, y] = this.slot(u);
    return [x, y - 26 * u.scale];
  }

  private frameOf(u: Unit) {
    const l = this.look(u.uid);
    const anim = u.ko && u.side === 'party' ? 'defeat' : l.anim;
    return this.app.assets.chibiFrame(u.sprite, anim, l.t, anim !== 'idle');
  }

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, b = this.b, t = app.t, w = app.weatherState(b.weather);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 180, FIELD_H); ctx.clip();
    this.drawBackdrop(ctx, t);

    // units, back row first
    const units = [...b.units].sort((a, c) => this.slot(a)[1] - this.slot(c)[1]);
    for (const u of units) this.drawUnit(ctx, u, t);
    this.world.drawParticles(ctx, 0);
    for (const p of this.sparks) rect(ctx, p.x, p.y, 2, 2, p.color);
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, (0.9 - f.t) * 4);
      text(ctx, f.text, f.x, f.y, { font: FONT_HEAD, size: 6, align: 'center', color: f.color });
      ctx.globalAlpha = 1;
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,246,200,${this.flash})`; ctx.fillRect(0, 0, 180, FIELD_H); }
    if (this.banner) this.drawBanner(ctx);
    ctx.restore();

    this.drawTurnStrip(ctx, w.name);
    this.drawPanel(ctx);
    this.drawMessage(ctx);
    this.drawCommands(ctx);
    if (this.mode === 'win' || this.mode === 'lose' || this.mode === 'fled') this.drawEnd(ctx);
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, t: number): void {
    const app = this.app, w = app.weatherState(this.b.weather), bd = this.b.def.backdrop;
    const fake: LocationDef = { id: bd, name: '', reach: '', outdoors: true, backgrounds: [], horizon: 70, weatherTable: {} };
    const reefArt = app.assets.byId('battle_reef_dusk');
    if (bd === 'wreck' || bd === 'saltmarrow_reef') {
      this.world.draw(ctx, { ...fake, horizon: 60 }, w, t, FIELD_H);
      if (reefArt) ctx.drawImage(reefArt, 0, FIELD_H - reefArt.height);
      if (bd === 'wreck') {
        ctx.fillStyle = 'rgba(8,12,18,0.45)'; ctx.fillRect(0, 0, 180, FIELD_H);
        // the Patience's broken ribs, sticking out of the reef
        for (let i = 0; i < 6; i++) {
          const x = 8 + i * 30, top = 62 + (i % 2) * 10;
          ctx.fillStyle = '#3b2a1c'; ctx.fillRect(x, top, 4, FIELD_H - top);
          ctx.fillStyle = '#5c4430'; ctx.fillRect(x, top, 1, FIELD_H - top);
          ctx.fillStyle = PAL.brass; ctx.fillRect(x - 1, top + 18, 6, 2);
        }
        ctx.fillStyle = '#2a1e14'; ctx.fillRect(0, 150, 180, 3);
        dither(ctx, 0, 153, 180, 4, '#1c140e');
      }
    } else {
      this.world.draw(ctx, this.loc ?? fake, w, t, FIELD_H);
      // the quay boards the fight happens on
      const top = 150;
      rect(ctx, 0, top, 180, FIELD_H - top, '#3a2d22');
      for (let y = top + 1; y < FIELD_H; y += 6) rect(ctx, 0, y, 180, 1, '#2a2019');
      for (let x = (Math.floor(t * 0) % 20); x < 180; x += 23) rect(ctx, x, top, 1, FIELD_H - top, '#2a2019');
      dither(ctx, 0, top - 2, 180, 2, '#2a2019');
    }
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: Unit, t: number): void {
    const l = this.look(u.uid);
    if (l.fade <= 0) return;
    const [x, y] = this.slot(u);
    const fr = this.frameOf(u);
    const toward = u.side === 'enemy' ? 1 : -1;
    const lunge = l.lunge > 0 ? Math.sin((1 - l.lunge / 0.3) * Math.PI) * 10 * toward : 0;
    const knock = l.hitT > 0 ? -toward * Math.round(l.hitT * 10) : 0;
    const sc = u.scale;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(Math.round(x + lunge), Math.round(y - 1), 13 * sc, 3 * sc, 0, 0, Math.PI * 2); ctx.fill();
    // target highlight
    const aimed = this.mode === 'target' && this.targets.includes(u);
    if (fr) {
      ctx.globalAlpha = l.fade * (u.ko && u.side === 'party' ? 0.6 : 1);
      if (l.hitT > 0.2 && Math.floor(t * 30) % 2 === 0) ctx.globalAlpha *= 0.4;
      blit(ctx, fr.img, fr.sx, fr.sy, fr.w, fr.h, x - (fr.w * sc) / 2 + lunge + knock, y - fr.h * sc, sc, u.side === 'enemy');
      ctx.globalAlpha = 1;
    }
    const top = y - (fr?.h ?? 50) * sc + 6;
    if (aimed) {
      const bob = Math.floor(t * 4) % 2;
      ctx.fillStyle = accent();
      ctx.beginPath(); ctx.moveTo(x - 4, top - 6 + bob); ctx.lineTo(x + 4, top - 6 + bob); ctx.lineTo(x, top - 1 + bob); ctx.fill();
      text(ctx, u.name, x, top - 14, { size: 8, align: 'center', color: PAL.flash });
    }
    if (u.side === 'enemy' && !u.ko) {
      // a small health bar, no numbers
      const bw = u.boss ? 60 : 30, bx = Math.round(x - bw / 2), by = y + 1;
      rect(ctx, bx, by, bw, 3, PAL.outline);
      rect(ctx, bx + 1, by + 1, Math.max(0, Math.round((bw - 2) * u.hp / u.max.hp)), 1, u.hp < u.max.hp / 3 ? '#e05a4a' : '#9ad06a');
      // Read the Current: show what it means to do
      const label = this.b.revealTurns > 0 ? this.b.intentLabel(u) : '';
      if (label) {
        ctx.font = `8px ${FONT_TEXT}`;
        const tw = Math.min(110, ctx.measureText(label).width + 6), lx = Math.max(1, Math.min(178 - tw, x - tw / 2));
        rect(ctx, lx, top - 22, tw, 9, 'rgba(10,13,18,0.75)');
        text(ctx, label, lx + 3, top - 22, { size: 8, color: PAL.glow, shadow: null });
      }
      this.drawTags(ctx, u, x - 14, y + 5);
    }
    if (u.defending && !u.ko) text(ctx, 'DEF', x + (u.side === 'enemy' ? 10 : -22), y - 12, { font: FONT_HEAD, size: 4, color: '#9fd8ff' });
  }

  private drawTags(ctx: CanvasRenderingContext2D, u: Unit, x: number, y: number): void {
    let i = 0;
    for (const [id, turns] of Object.entries(u.statuses)) {
      if (!turns) continue;
      const st = battleData.balance.status[id as keyof typeof battleData.balance.status];
      rect(ctx, x + i * 10, y, 9, 7, st.colour);
      text(ctx, st.tag.slice(0, 1), x + i * 10 + 4.5, y + 0.5, { font: FONT_HEAD, size: 4, align: 'center', color: PAL.outline, shadow: null });
      i++;
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.banner!, a = Math.min(1, b.t * 4, (1.3 - b.t) * 6);
    ctx.globalAlpha = Math.max(0, a);
    rect(ctx, 0, 66, 180, 26, 'rgba(10,13,18,0.85)');
    rect(ctx, 0, 66, 180, 1, PAL.brass); rect(ctx, 0, 91, 180, 1, PAL.brass);
    const lines = b.text.length > 22 ? [b.text.slice(0, b.text.lastIndexOf(' ', 22)), b.text.slice(b.text.lastIndexOf(' ', 22) + 1)] : [b.text];
    lines.forEach((l, i) => text(ctx, l, 90, 79 - lines.length * 4 + i * 9, { font: FONT_HEAD, size: 6, align: 'center', color: '#ffd166' }));
    ctx.globalAlpha = 1;
  }

  private drawTurnStrip(ctx: CanvasRenderingContext2D, weatherName: string): void {
    rect(ctx, 0, 0, 180, 16, 'rgba(10,13,18,0.8)');
    rect(ctx, 0, 16, 180, 1, PAL.outline);
    const list = this.b.upcoming().slice(0, 6);
    list.forEach((u, i) => {
      const fr = this.app.assets.chibiFrame(u.sprite, 'idle', 0);
      const x = 2 + i * 20;
      rect(ctx, x, 1, 18, 14, u.side === 'enemy' ? '#3a1d1d' : '#1d2f3a');
      if (fr) {
        const chibi = fr.w >= 56;
        const cx = fr.sx + Math.floor((fr.w - 18) / 2), cy = fr.sy + (chibi ? 17 : 20);
        ctx.save(); ctx.beginPath(); ctx.rect(x, 1, 18, 14); ctx.clip();
        blit(ctx, fr.img, cx, cy, 18, 14, x, 1, 1, u.side === 'enemy');
        ctx.restore();
      }
      if (i === 0 && this.b.actor === u) { ctx.strokeStyle = accent(); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, 1.5, 17, 13); }
    });
    text(ctx, weatherName.toUpperCase(), 178, 5, { font: FONT_HEAD, size: 4, align: 'right', color: PAL.mute });
  }

  private drawPanel(ctx: CanvasRenderingContext2D): void {
    rect(ctx, 0, FIELD_H, 180, 320 - FIELD_H, PAL.panel);
    frame(ctx, this.app.assets, 'frame_brass', 2, PANEL_Y - 1, 176, 41);
    this.b.party.forEach((u, i) => {
      const y = PANEL_Y + 3 + i * 12, me = this.b.actor === u && (this.mode !== 'play');
      if (me) rect(ctx, 6, y - 1, 168, 11, 'rgba(176,141,60,0.25)');
      ctx.font = `9px ${FONT_TEXT}`;
      const nm = ctx.measureText(u.name).width > 50 ? u.name.split(' ').pop()! : u.name;   // "Sister Mireille" -> "Mireille"
      text(ctx, nm, 8, y, { size: 9, color: u.ko ? PAL.mute : me ? PAL.flash : PAL.bone });
      this.drawTags(ctx, u, 60, y + 1);
      // HP
      const hx = 92;
      rect(ctx, hx, y + 6, 40, 3, PAL.outline);
      rect(ctx, hx + 1, y + 7, Math.round(38 * u.hp / u.max.hp), 1, u.hp < u.max.hp / 3 ? '#e05a4a' : '#9ad06a');
      text(ctx, `${u.hp}`, hx + 40, y - 1, { size: 8, align: 'right', color: u.hp < u.max.hp / 3 ? '#ff9a8a' : PAL.bone });
      // Focus
      const fx = 138;
      rect(ctx, fx, y + 6, 34, 3, PAL.outline);
      rect(ctx, fx + 1, y + 7, Math.round(32 * u.focus / Math.max(1, u.max.focus)), 1, '#7cc4ea');
      text(ctx, `${u.focus}F`, fx + 34, y - 1, { size: 8, align: 'right', color: '#9fd8ff' });
    });
  }

  private drawMessage(ctx: CanvasRenderingContext2D): void {
    const back = this.mode === 'skill' || this.mode === 'item' || this.mode === 'target';
    const wdt = back ? 132 : 176;
    frame(ctx, this.app.assets, 'frame_brass', 2, MSG_Y, wdt, 18);
    const lines = wrap(ctx, this.msg, wdt - 10, `9px ${FONT_TEXT}`);
    const l = lines.length > 1 ? lines.slice(0, 2) : lines;
    l.forEach((s, i) => text(ctx, s, 7, MSG_Y + (l.length > 1 ? 1 : 4) + i * 8, { size: l.length > 1 ? 8 : 9, color: PAL.bone }));
    if (back && this.app.ui.button('Back', 136, MSG_Y, 42, 18, { size: 5 })) {
      this.mode = this.mode === 'target' && this.pending?.kind !== 'attack' ? (this.pending?.kind === 'item' ? 'item' : 'skill') : 'command';
      if (this.mode === 'command') this.msg = `${this.b.actor?.name}'s turn.`;
      this.pending = null;
    }
  }

  private drawCommands(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, b = this.b, u = b.actor;
    const live = u && u.side === 'party';
    if (this.mode === 'command' && live) {
      const bound = !b.canUseItems(u);
      if (ui.button('Attack', 2, CMD_Y, 86, 20)) this.aim({ actor: u.uid, kind: 'attack' }, 'enemy');
      if (ui.button('Skill', 92, CMD_Y, 86, 20, { disabled: !u.skills.length })) { this.mode = 'skill'; this.page = 0; this.msg = 'Choose a skill.'; }
      if (ui.button('Item', 2, CMD_Y + 22, 86, 20, { disabled: bound })) { this.mode = 'item'; this.page = 0; this.msg = 'Choose an item.'; }
      if (ui.button('Defend', 92, CMD_Y + 22, 86, 20)) this.submit({ actor: u.uid, kind: 'defend' });
      if (ui.button('Flee', 2, CMD_Y + 44, 176, 18, { size: 5, disabled: !b.def.canFlee })) this.submit({ actor: u.uid, kind: 'flee' });
      if (bound) text(ctx, 'Bound', 45, CMD_Y + 27, { size: 8, align: 'center', color: '#e0a35a' });
    } else if (this.mode === 'skill' && live) {
      this.list(u.skills.map((id) => {
        const s = battleData.skills[id];
        return { label: `${s.name}`, right: s.hpCost ? `${Math.round(s.hpCost * 100)}%HP` : `${s.cost}F`, ok: b.canUseSkill(u, id), pick: () => {
          this.msg = s.desc ?? s.name;
          const kind = s.target === 'enemy' ? 'enemy' : s.target === 'ally' ? 'ally' : s.target === 'ko_ally' ? 'ko_ally' : 'none';
          this.aim({ actor: u.uid, kind: 'skill', skill: id }, kind);
        } };
      }));
    } else if (this.mode === 'item' && live) {
      const have = Object.entries(b.items).filter(([, n]) => n > 0);
      if (!have.length) text(ctx, 'The bag is empty.', 90, CMD_Y + 20, { size: 10, align: 'center', color: PAL.mute });
      this.list(have.map(([id, n]) => {
        const it = battleData.items[id];
        return { label: it?.name ?? id, right: `x${n}`, ok: !!it, pick: () => {
          const kind = it.target === 'ko_ally' ? 'ko_ally' : it.target === 'ally' ? 'ally' : 'none';
          this.msg = it.desc;
          this.aim({ actor: u.uid, kind: 'item', item: id }, kind);
        } };
      }));
    } else if (this.mode === 'target') {
      // tap a highlighted unit, or one of these buttons
      this.targets.forEach((tu, i) => {
        if (ui.button(tu.name, 2 + (i % 2) * 90, CMD_Y + Math.floor(i / 2) * 22, 86, 20, { size: 5 })) this.pick(tu);
      });
      for (const tu of this.targets) {
        const [x, y] = this.slot(tu);
        const h = 50 * tu.scale, w2 = 40 * tu.scale;
        if (ui.hit(x - w2 / 2, y - h, w2, h)) { this.pick(tu); break; }
      }
    } else if (this.mode === 'play') {
      // a quiet hint while the enemy acts
      text(ctx, b.round > 0 ? `Round ${b.round}` : '', 90, CMD_Y + 26, { font: FONT_HEAD, size: 5, align: 'center', color: PAL.mute });
    }
  }

  private pick(tu: Unit): void {
    if (!this.pending) return;
    const a = { ...this.pending, target: tu.uid };
    this.pending = null;
    this.submit(a);
  }

  private list(rows: { label: string; right: string; ok: boolean; pick: () => void }[]): void {
    const ui = this.app.ui, ctx = ui.ctx, per = rows.length > 6 ? 4 : 6, pages = Math.max(1, Math.ceil(rows.length / per));
    this.page = Math.min(this.page, pages - 1);
    rows.slice(this.page * per, this.page * per + per).forEach((r, i) => {
      const x = 2 + (i % 2) * 90, y = CMD_Y + Math.floor(i / 2) * 20;
      if (ui.button('', x, y, 86, 19, { disabled: !r.ok })) r.pick();
      ctx.globalAlpha = r.ok ? 1 : 0.45;
      text(ctx, r.label, x + 6, y + 4, { size: 9, color: PAL.bone });
      text(ctx, r.right, x + 81, y + 5, { size: 8, align: 'right', color: '#9fd8ff' });
      ctx.globalAlpha = 1;
    });
    if (pages > 1 && ui.button(`More (${this.page + 1}/${pages})`, 2, CMD_Y + 40, 176, 19, { size: 5 })) this.page = (this.page + 1) % pages;
  }

  private drawEnd(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    rect(ctx, 0, 0, 180, 320, 'rgba(10,13,18,0.6)');
    frame(ctx, app.assets, 'frame_brass', 10, 40, 160, 200);
    const title = this.mode === 'win' ? 'VICTORY' : this.mode === 'fled' ? 'ESCAPED' : 'DEFEATED';
    text(ctx, title, 90, 54, { font: FONT_HEAD, size: 10, align: 'center', color: this.mode === 'lose' ? '#e05a4a' : accent() });
    let y = 74;
    const line = (s: string, color: string = PAL.bone) => { for (const l of wrap(ctx, s, 140, `10px ${FONT_TEXT}`)) { text(ctx, l, 20, y, { size: 10, color }); y += 11; } };
    if (this.mode === 'win' && this.rewards) {
      const r = this.rewards;
      line(`XP +${r.xp} each    Marks +${r.marks}`);
      if (r.items.length) {
        const counts: Record<string, number> = {};
        for (const it of r.items) counts[it] = (counts[it] ?? 0) + 1;
        line('Found: ' + Object.entries(counts).map(([id, n]) => `${battleData.items[id]?.name ?? id}${n > 1 ? ' x' + n : ''}`).join(', '));
      }
      for (const lu of r.levelUps) {
        const nm = this.b.units.find((u) => u.id === lu.id)?.name ?? lu.id;
        line(`${nm} reached level ${lu.level}!`, PAL.flash);
        for (const s of lu.learned) line(`  Learned ${battleData.skills[s]?.name ?? s}.`, '#9fd8ff');
      }
      if (ui.button('Continue', 20, 206, 140, 26)) this.continueStory();
    } else if (this.mode === 'fled') {
      line('You got away. Running earns nothing, but the story goes on.');
      if (ui.button('Continue', 20, 206, 140, 26)) this.continueStory();
    } else {
      if (this.b.def.onLose) {
        line('The fight is lost, but the story goes on.');
        if (ui.button('Continue', 20, 206, 140, 26)) this.continueStory();
      } else {
        line('Your crew is down. Try again? The fight starts over with everyone fresh.');
        if (this.b.def.boss) line('Tip: when it opens its chest-plate, everyone Defend.', '#9fd8ff');
        if (ui.button('Retry', 20, 176, 140, 26)) app.setView(new BattleView(app, this.battleId));
        if (ui.button('Title screen', 20, 206, 140, 26)) app.setView(new TitleView(app));
      }
    }
  }
}
