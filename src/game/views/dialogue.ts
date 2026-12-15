/**
 * The dialogue screen (brief section 8, "Phone layout"):
 *   standing bar at the top, the scene with the speaker's 2x portrait, a brass-framed dialogue
 *   box with a name tag and typewriter text, and context buttons at the bottom.
 * Tap the box: finish the line; tap again: continue.
 */
import type { App, View } from '../app';
import type { Scene } from '../../dialogue/types';
import type { LocationDef } from '../../content';
import { DialogueRunner } from '../../dialogue/runner';
import { World } from '../../weather/world';
import { Reaction, type ReactionKind } from '../../weather/reactions';
import { PortraitAnim, drawSpeaker } from '../portrait';
import { frame, text, wrap, rect, PAL, FONT_HEAD, FONT_TEXT } from '../../engine/draw';
import { CPS, TEXT_PX } from '../../engine/storage';
import { drawStandingBar } from './standing';
import { MenuOverlay } from './menu';
import { CodexView } from './codex';
import { EvidenceView } from './evidence';
import { EndCard } from './endcard';
import { ShowdownView } from './showdown';
import { BattleView } from './battle';
import { Callout } from '../callout';

const SCENE_H = 160, PX = 40, PY = SCENE_H - 108;
const BOX_Y = 162, BOX_H = 120, BTN_Y = 288;

interface Line { speaker: string; expr: string; text: string; isQuip?: boolean }

export class DialogueView implements View {
  private runner: DialogueRunner;
  private scene: Scene;
  private loc: LocationDef;
  private world: World;
  private baseWeather: string;
  private line: Line | null = null;
  private shown = 0;
  private reaction: Reaction | null = null;
  private counts: Record<string, number> = { lightning: 0, wave: 0, glare: 0 };
  private afflicted = new Map<string, string>();
  private pendingShield = new Set<string>();
  private quips: Line[] = [];
  private forced: ReactionKind | null = null;
  private pendingGoto: string | null = null;
  private anims = new Map<string, PortraitAnim>();
  private boxPulse = 0;
  private pendingShowdown: string | null = null;
  private pendingBattle: string | null = null;
  /** A one-off line (a reaction to presented evidence) after which the current node is shown again. */
  private aside = false;
  private callout: Callout | null = null;
  private afterCallout: (() => void) | null = null;

  constructor(private app: App, sceneId: string, nodeId?: string, private back?: () => View) {
    const scene = app.content.scenes[sceneId];
    if (!scene) throw new Error(`No scene "${sceneId}" in data/dialogue/`);
    this.scene = scene;
    this.loc = app.content.locations.locations.find((l) => l.id === scene.location) ?? app.content.locations.locations[0];
    this.world = new World(app);
    const s = app.state!;
    if (!nodeId) s.weather = null;
    this.baseWeather = scene.weather ?? this.rollWeather();
    this.runner = new DialogueRunner(s, {
      onNotice: (t) => app.toast(t),
      evidenceName: (id) => app.content.evidence.evidence.find((e) => e.id === id)?.name ?? id,
      codexUnlocks: (k) => app.codexByKey.get(k) ?? [],
      currentWeather: () => this.weatherId,
      onExternal: (e) => {
        if (e.goto) this.pendingGoto = e.goto;
        if (e.weatherReaction) this.forced = e.weatherReaction;
        if (e.startShowdown) this.pendingShowdown = e.startShowdown;
        if (e.startBattle) this.pendingBattle = e.startBattle;
      },
    });
    this.runner.start(scene, nodeId);
    if (!scene.test) app.autosave();
    this.showNode();
  }

  get weatherId(): string { return this.app.state?.weather ?? this.baseWeather; }

  private rollWeather(): string {
    const table = Object.entries(this.loc.weatherTable);
    let r = Math.random() * table.reduce((a, [, w]) => a + w, 0);
    for (const [id, w] of table) { r -= w; if (r <= 0) return id; }
    return table[0]?.[0] ?? 'calm';
  }

  private anim(id: string): PortraitAnim { let a = this.anims.get(id); if (!a) { a = new PortraitAnim(); this.anims.set(id, a); } return a; }
  private fill(s: string): string { return s.replace(/\{captain\}/g, this.app.state?.captain || 'Captain'); }

  private showNode(): void {
    const n = this.runner.node;
    if (n.weather) this.app.state!.weather = n.weather;
    this.setLine({ speaker: n.speaker, expr: n.expr ?? 'neutral', text: this.fill(n.text) }, n.react ?? this.forced ?? null, !!n.quip);
    this.forced = null;
  }

  private setLine(line: Line, force: ReactionKind | null, quip: boolean): void {
    this.line = line;
    this.shown = 0;
    this.boxPulse = 0.15;
    const ch = this.app.chars.get(line.speaker);
    if (!ch || line.isQuip) return;
    // Glare follow-up: the next line may switch from squint to shielding.
    if (this.pendingShield.has(ch.id)) {
      this.pendingShield.delete(ch.id);
      if (Math.random() < this.app.content.weather.glareShieldChance && this.app.assets.hasExpr(ch.portrait, 'shielding')) this.afflicted.set(ch.id, 'shielding');
    }
    let kind = force;
    if (!kind && this.loc.outdoors && !this.scene.noWeatherGags) {
      const w = this.app.weatherState(this.weatherId), lim = this.app.content.weather.reactionLimits;
      for (const [k, chance] of Object.entries(w.reactions) as [ReactionKind, number][]) {
        if ((this.counts[k] ?? 0) < (lim[k] ?? 0) && Math.random() < chance) { kind = k; break; }
      }
    }
    if (!kind) return;
    this.counts[kind] = (this.counts[kind] ?? 0) + 1;
    const immune = !!this.app.assets.portraits.get(ch.portrait)?.weatherImmune;
    this.reaction = new Reaction(this.app, kind, ch.portrait, immune, PX, PY);
    if (immune) { this.runner.apply({ setFlag: 'seen_weather_miss' }); return; }
    const quips = ch.quips?.[kind];
    if (quips?.length && (quip || Math.random() < this.app.content.weather.quipChance)) {
      this.quips.push({ speaker: ch.id, expr: 'neutral', text: quips[Math.floor(Math.random() * quips.length)], isQuip: true });
    }
  }

  private get typing(): boolean { return !!this.line && this.shown < this.line.text.length; }

  update(dt: number): void {
    if (this.callout) {
      this.callout.update(dt);
      if (this.callout.done) { this.callout = null; const f = this.afterCallout; this.afterCallout = null; f?.(); }
    }
    const w = this.app.weatherState(this.weatherId);
    this.app.wind = w.wind;
    this.world.update(dt, w, SCENE_H);
    if (this.reaction) {
      this.reaction.update(dt);
      const r = this.reaction, ch = this.line && this.app.chars.get(this.line.speaker);
      if (r.aftermath && ch && this.afflicted.get(ch.id) !== r.aftermath) {
        this.afflicted.set(ch.id, r.aftermath);
        if (r.kind === 'glare') this.pendingShield.add(ch.id);
      }
      if (r.done) this.reaction = null;
    }
    if (this.line && !(this.reaction?.blocking)) this.shown = Math.min(this.line.text.length, this.shown + CPS[this.app.settings.textSpeed] * dt);
    for (const [id, a] of this.anims) { a.talking = !!this.line && this.line.speaker === id && this.typing; a.update(dt); }
    if (this.boxPulse > 0) this.boxPulse -= dt;
  }

  private next(): void {
    if (this.aside) { this.aside = false; this.showNode(); return; }
    if (this.quips.length) { const q = this.quips.shift()!; this.setLine(q, null, false); return; }
    if (this.pendingGoto) {
      const to = this.pendingGoto; this.pendingGoto = null;
      this.app.setView(new DialogueView(this.app, to, undefined, this.back));
      return;
    }
    if (this.pendingShowdown) {
      const id = this.pendingShowdown; this.pendingShowdown = null;
      this.app.setView(new ShowdownView(this.app, id));
      return;
    }
    if (this.pendingBattle) {
      const id = this.pendingBattle; this.pendingBattle = null;
      this.app.setView(new BattleView(this.app, id));
      return;
    }
    if (this.runner.ended) { this.finish(); return; }
    const prev = this.runner.nodeId;
    this.runner.advance();
    if (this.runner.nodeId !== prev) this.showNode(); else this.finish();
  }

  private choose(i: number): void {
    const prev = this.runner.nodeId;
    this.runner.choose(i);
    this.app.audio.play('tap');
    if (this.runner.nodeId !== prev) this.showNode();
    else this.next();
  }

  private finish(): void {
    if (this.scene.test && this.back) { this.app.setView(this.back()); return; }
    this.app.autosave();
    this.app.setView(new EndCard(this.app));
  }

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, w = app.weatherState(this.weatherId), t = app.t;
    // --- the scene ---
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 180, SCENE_H); ctx.clip();
    this.world.draw(ctx, this.loc, w, t, SCENE_H);
    if (this.loc.showShip && app.state) {
      const ship = app.factionOf(app.state.home)?.ship;
      if (ship) this.world.drawShip(ctx, ship, 150, this.loc.horizon + 14, w, t);
    }
    this.world.drawParticles(ctx, 0);
    const line = this.line, ch = line && app.chars.get(line.speaker);
    if (ch && line) {
      const a = this.anim(ch.id), col = a.col();
      const expr = this.reaction?.rowOverride() ?? this.afflicted.get(ch.id) ?? (app.assets.hasExpr(ch.portrait, line.expr) ? line.expr : 'neutral');
      this.reaction?.drawBehind(ctx);
      // HD art only while the weather leaves this character alone (the reaction rows are classic-only)
      drawSpeaker(app, ctx, ch.portrait, expr, col, PX, PY, !this.reaction && !this.afflicted.has(ch.id));
      this.reaction?.drawOver(ctx, expr, col);
    }
    this.world.drawParticles(ctx, 1, PX, PY, 2);
    ctx.restore();

    drawStandingBar(app, ctx);

    // --- dialogue box ---
    frame(ctx, app.assets, 'frame_brass', 4, BOX_Y, 172, BOX_H);
    if (ch || (line && line.speaker !== 'narrator')) {
      const name = ch?.name ?? (line?.speaker === 'captain' ? app.state?.captain ?? 'Captain' : '');
      ctx.font = `6px ${FONT_HEAD}`;
      const nw = Math.ceil(ctx.measureText(name).width) + 14;
      frame(ctx, app.assets, 'frame_brass', 8, BOX_Y - 9, nw, 15);
      const fac = ch && app.factionOf(ch.faction);
      const showFac = fac && !(fac.hidden);
      text(ctx, name, 15, BOX_Y - 4.5, { font: FONT_HEAD, size: 6, color: showFac ? fac.text : PAL.bone });
    }
    if (line) {
      const size = TEXT_PX[app.settings.textSize];
      const font = `${size}px ${FONT_TEXT}`;
      const lines = wrap(ctx, line.text, 158, font);
      let left = Math.floor(this.shown), y = BOX_Y + 10;
      const colour = line.speaker === 'narrator' ? '#b9c3c9' : PAL.bone;
      for (const l of lines) {
        if (left <= 0) break;
        text(ctx, l.slice(0, left), 11, y, { size, color: colour });
        left -= l.length + 1; y += size + 1;
      }
      if (!this.typing && !this.choicesVisible() && Math.floor(t * 2) % 2 === 0) rect(ctx, 164, BOX_Y + BOX_H - 12, 4, 3, PAL.brass);
    }

    // --- choices (over the lower part of the scene) ---
    if (this.choicesVisible()) {
      const ch2 = this.runner.visibleChoices();
      const h = 26, gap = 3, top = SCENE_H - ch2.length * (h + gap) - 2;
      rect(ctx, 0, top - 3, 180, SCENE_H - top + 3, 'rgba(10,13,18,0.55)');
      ch2.forEach((c, i) => { if (this.choiceButton(ctx, this.fill(c.text), 6, top + i * (h + gap), 168, h)) this.choose(i); });
    }

    // --- context buttons ---
    if (app.ui.button('Evidence', 4, BTN_Y, 56)) app.setView(new EvidenceView(app, () => this.resume(), this.canPresent() ? (id) => this.present(id) : undefined));
    if (app.ui.button('Dry Texts', 62, BTN_Y, 56, 26, { size: 5 })) app.setView(new CodexView(app, () => this.resume()));
    if (app.ui.button('Menu', 120, BTN_Y, 56)) app.overlay = new MenuOverlay(app, () => this.resume());

    // tap the box (or press space/enter) to continue
    const tapped = app.ui.hit(0, BOX_Y - 10, 180, BOX_H + 10) || app.ui.key(' ') || app.ui.key('Enter');
    if (tapped && !this.choicesVisible() && !this.callout) {
      if (this.typing) { if (!this.reaction?.blocking) this.shown = this.line!.text.length; }
      else this.next();
    }
    this.reaction?.drawScreen(ctx);
    this.callout?.draw(ctx);
  }

  /** Evidence can be shown to a character once their line has finished. */
  private canPresent(): boolean {
    return !!this.line && !this.typing && !this.reaction && !this.aside && !this.line.isQuip && !this.runner.ended && this.app.chars.has(this.line.speaker);
  }

  /**
   * Present evidence in ordinary conversation. If the line has a matching "present" rule the
   * conversation goes where the rule says; otherwise the speaker shrugs it off (evidence.json
   * presentFallback) and the conversation picks up where it was.
   */
  private present(id: string): void {
    const app = this.app;
    app.setView(this);
    const n = this.runner.node, speaker = this.line!.speaker;
    const rule = (n.present ?? []).find((r) => (Array.isArray(r.evidence) ? r.evidence : [r.evidence]).includes(id));
    this.callout = new Callout(app, 'mark');
    this.afterCallout = () => {
      if (rule) { this.runner.jump(rule.next, rule.effects); this.showNode(); return; }
      const lines = app.content.evidence.presentFallback ?? ['{name} doesn\'t see what that has to do with anything.'];
      const ev = app.content.evidence.evidence.find((e) => e.id === id)?.name ?? id;
      const who = app.chars.get(speaker)?.name ?? 'They';
      const t = lines[Math.floor(Math.random() * lines.length)].replace('{name}', who).replace('{evidence}', ev.toLowerCase());
      this.aside = true;
      this.setLine({ speaker, expr: 'neutral', text: t, isQuip: true }, null, false);
    };
  }

  private choicesVisible(): boolean { return !this.typing && !this.quips.length && !!this.runner.node.choices?.length && this.line?.isQuip !== true && this.runner.visibleChoices().length > 0; }

  private choiceButton(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, w: number, h: number): boolean {
    const ui = this.app.ui, p = ui.pressed(x, y, w, h);
    frame(ctx, this.app.assets, 'button_brass', x, y + (p ? 1 : 0), w, h);
    const lines = wrap(ctx, label, w - 14, `10px ${FONT_TEXT}`).slice(0, 2);
    const y0 = y + h / 2 - (lines.length * 10) / 2 + (p ? 1 : 0);
    lines.forEach((l, i) => text(ctx, l, x + 8, y0 + i * 10, { size: 10, color: PAL.bone }));
    return ui.hit(x, y, w, h);
  }

  /** Coming back from the codex or evidence screen continues where we left off. */
  private resume(): View { return this; }
}
