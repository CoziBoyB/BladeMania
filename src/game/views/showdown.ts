/**
 * The showdown screen (brief section 7, "Dialogue showdowns").
 *   Top: the setting, the round and the Composure pips.
 *   Middle: the scene, with whoever is speaking.
 *   Box: testimony, or the statement being cross-examined (tap < > or the box to move along).
 *   Bottom: Press, Present, Evidence.
 * The rules live in ShowdownRunner; this file only shows them.
 */
import type { App, View } from '../app';
import type { ShowdownDef, SLine } from '../../showdown/types';
import type { LocationDef } from '../../content';
import { ShowdownRunner } from '../../showdown/runner';
import { DialogueRunner } from '../../dialogue/runner';
import { World } from '../../weather/world';
import { PortraitAnim, drawSpeaker } from '../portrait';
import { Callout, type CalloutKind } from '../callout';
import { frame, text, wrap, rect, PAL, FONT_HEAD, FONT_TEXT, accent } from '../../engine/draw';
import { CPS, TEXT_PX } from '../../engine/storage';
import { EvidenceView } from './evidence';
import { DialogueView } from './dialogue';
import { EndCard } from './endcard';

const SCENE_H = 160, PX = 40, PY = SCENE_H - 108;
const BOX_Y = 162, BOX_H = 120, BTN_Y = 288;
const SETTING_NAME: Record<ShowdownDef['setting'], string> = { tide_moot: 'TIDE-MOOT', tribunal: 'TRIBUNAL', arbitration: 'ARBITRATION' };

type Phase = 'talk' | 'cross';

export class ShowdownView implements View {
  readonly runner: ShowdownRunner;
  private def: ShowdownDef;
  private loc: LocationDef;
  private world: World;
  private phase: Phase = 'talk';
  private queue: SLine[] = [];
  private line: SLine | null = null;
  private after: (() => void) | null = null;
  private shown = 0;
  private portrait: { id: string; expr: string } | null = null;
  private anims = new Map<string, PortraitAnim>();
  private callout: Callout | null = null;
  private afterCallout: (() => void) | null = null;
  private banner: { text: string; t: number } | null = null;
  private hurt = 0;
  private pendingGoto: string | null = null;

  constructor(private app: App, id: string) {
    const def = app.content.showdowns[id];
    if (!def) throw new Error(`No showdown "${id}" in data/showdowns/`);
    this.def = def;
    this.loc = app.content.locations.locations.find((l) => l.id === def.location) ?? app.content.locations.locations[0];
    this.world = new World(app);
    const s = app.state!;
    const effects = new DialogueRunner(s, {
      onNotice: (t) => app.toast(t),
      evidenceName: (e) => app.content.evidence.evidence.find((x) => x.id === e)?.name ?? e,
      codexUnlocks: (k) => app.codexByKey.get(k) ?? [],
      onExternal: (e) => { if (e.goto) this.pendingGoto = e.goto; },
    });
    this.runner = new ShowdownRunner(def, (e) => effects.apply(e), (ev) => s.evidence.includes(ev));
    s.scene = 'showdown:' + id; s.node = '';
    app.autosave();
    this.say(def.intro, () => this.beginRound());
  }

  // ---------- flow ----------
  private say(lines: SLine[], after: () => void): void {
    this.queue = [...lines];
    this.after = after;
    this.phase = 'talk';
    this.nextLine();
  }

  private nextLine(): void {
    const l = this.queue.shift();
    if (!l) { this.line = null; const a = this.after; this.after = null; a?.(); return; }
    this.line = { ...l, text: l.text.replace(/\{captain\}/g, this.app.state?.captain || 'Captain') };
    this.shown = 0;
    if (this.app.chars.has(l.speaker)) this.portrait = { id: l.speaker, expr: l.expr ?? 'neutral' };
  }

  private beginRound(): void {
    const r = this.runner.roundDef, wit = this.def.witness;
    const testimony = this.runner.statements().map((st) => ({ speaker: wit, expr: st.expr, text: st.text }));
    this.say(r.intro ?? [], () => {
      this.showBanner(`TESTIMONY: ${r.title.toUpperCase()}`);
      this.say(testimony, () => this.startCross());
    });
  }

  private startCross(): void {
    this.showBanner('CROSS-EXAMINATION');
    this.runner.index = 0;
    this.enterCross();
  }

  private enterCross(): void {
    this.phase = 'cross';
    const st = this.runner.current;
    this.line = { speaker: this.def.witness, expr: st.expr, text: st.text };
    this.portrait = { id: this.def.witness, expr: st.expr ?? 'neutral' };
    this.shown = 0;
  }

  private showBanner(t: string): void { this.banner = { text: t, t: 1.4 }; }

  private shout(kind: CalloutKind, then: () => void): void { this.callout = new Callout(this.app, kind); this.afterCallout = then; }

  private press(): void {
    const before = this.runner.statements().length;
    this.shout('avast', () => {
      const lines = this.runner.press();
      if (this.runner.statements().length > before) this.app.toast('New statement added');
      this.say(lines, () => this.enterCross());
    });
  }

  private openPresent(): void {
    this.app.setView(new EvidenceView(this.app, () => this, (id) => { this.app.setView(this); this.present(id); }));
  }

  private present(id: string): void {
    this.shout('mark', () => {
      const res = this.runner.present(id);
      if (res.correct) {
        this.shout('belay', () => this.say(res.lines, () => {
          if (res.outcome === 'won') this.say(this.def.win.lines, () => this.finish());
          else this.beginRound();
        }));
        return;
      }
      this.hurt = 0.6;
      this.app.shake.kick(3, 0.2);
      this.say(res.lines, () => {
        if (res.outcome === 'lost') this.say(this.def.lose.lines, () => this.finish());
        else this.enterCross();
      });
    });
  }

  private finish(): void {
    this.app.autosave();
    if (this.pendingGoto) this.app.setView(new DialogueView(this.app, this.pendingGoto));
    else this.app.setView(new EndCard(this.app));
  }

  private get typing(): boolean { return !!this.line && this.shown < this.line.text.length; }
  private anim(id: string): PortraitAnim { let a = this.anims.get(id); if (!a) { a = new PortraitAnim(); this.anims.set(id, a); } return a; }

  update(dt: number): void {
    const w = this.app.weatherState(this.def.weather ?? 'overcast');
    this.app.wind = w.wind;
    this.world.update(dt, w, SCENE_H);
    if (this.callout) {
      this.callout.update(dt);
      if (this.callout.done) { this.callout = null; const f = this.afterCallout; this.afterCallout = null; f?.(); }
      return;
    }
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.hurt > 0) this.hurt -= dt;
    if (this.line && !this.banner) this.shown = Math.min(this.line.text.length, this.shown + CPS[this.app.settings.textSpeed] * dt);
    for (const [id, a] of this.anims) { a.talking = !!this.line && this.line.speaker === id && this.typing; a.update(dt); }
  }

  // ---------- drawing ----------
  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, t = app.t, ui = app.ui, w = app.weatherState(this.def.weather ?? 'overcast');
    const busy = !!this.callout || !!this.banner;

    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 180, SCENE_H); ctx.clip();
    this.world.draw(ctx, this.loc, w, t, SCENE_H);
    this.world.drawParticles(ctx, 0);
    if (this.portrait) {
      const ch = app.chars.get(this.portrait.id);
      if (ch) {
        const dim = this.line && !app.chars.has(this.line.speaker);
        if (dim) ctx.globalAlpha = 0.55;
        { const e = this.portrait.expr, hdOk = e === 'intense' && !!app.assets.hdFrame(ch.portrait, e); drawSpeaker(app, ctx, ch.portrait, hdOk || app.assets.hasExpr(ch.portrait, e) ? e : 'neutral', this.anim(ch.id).col(), PX, PY); }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // top bar: setting, round, composure
    rect(ctx, 0, 0, 180, 14, 'rgba(8,11,16,0.85)');
    rect(ctx, 0, 14, 180, 1, accent());
    text(ctx, `${SETTING_NAME[this.def.setting]} ${Math.min(this.runner.round + 1, this.def.rounds.length)}/${this.def.rounds.length}`, 4, 4.5, { font: FONT_HEAD, size: 5, color: accent() });
    for (let i = 0; i < this.runner.maxComposure; i++) {
      const x = 172 - i * 10, on = i < this.runner.composure;
      const lost = !on && this.hurt > 0 && i === this.runner.composure;
      rect(ctx, x - 3, 3, 7, 7, PAL.outline);
      rect(ctx, x - 2, 4, 5, 5, on ? accent() : lost && Math.floor(t * 16) % 2 ? '#ff6a5a' : '#2a3440');
    }
    text(ctx, 'COMPOSURE', 172 - this.runner.maxComposure * 10 + 4, 4.5, { font: FONT_HEAD, size: 4, align: 'right', color: PAL.mute, shadow: null });

    // the dialogue box
    frame(ctx, app.assets, 'frame_brass', 4, BOX_Y, 172, BOX_H);
    const line = this.line;
    if (line && line.speaker !== 'narrator') {
      const ch = app.chars.get(line.speaker);
      const name = ch?.name ?? (line.speaker === 'captain' ? app.state?.captain || 'Captain' : '');
      ctx.font = `6px ${FONT_HEAD}`;
      const nw = Math.ceil(ctx.measureText(name).width) + 14;
      frame(ctx, app.assets, 'frame_brass', 8, BOX_Y - 9, nw, 15);
      text(ctx, name, 15, BOX_Y - 4.5, { font: FONT_HEAD, size: 6, color: ch ? (app.factionOf(ch.faction)?.text ?? PAL.bone) : PAL.gold });
    }
    if (line) {
      const size = TEXT_PX[app.settings.textSize], font = `${size}px ${FONT_TEXT}`;
      const isStatement = this.phase === 'cross';
      const colour = isStatement ? '#9fe3a3' : line.speaker === 'narrator' ? '#b9c3c9' : PAL.bone;
      let left = Math.floor(this.shown), y = BOX_Y + 10;
      for (const l of wrap(ctx, line.text, 158, font)) {
        if (left <= 0) break;
        text(ctx, l.slice(0, left), 11, y, { size, color: colour });
        left -= l.length + 1; y += size + 1;
      }
    }
    if (this.phase === 'cross') {
      const n = this.runner.statements().length, i = this.runner.index;
      text(ctx, `Statement ${i + 1} of ${n}`, 90, BOX_Y + BOX_H - 19, { size: 9, align: 'center', color: PAL.mute });
      if (ui.button('<', 10, BOX_Y + BOX_H - 26, 30, 20, { size: 7, disabled: busy })) { this.runner.prev(); this.enterCross(); app.audio.play('tap'); }
      if (ui.button('>', 140, BOX_Y + BOX_H - 26, 30, 20, { size: 7, disabled: busy })) { this.runner.next(); this.enterCross(); app.audio.play('tap'); }
    } else if (line && !this.typing && Math.floor(t * 2) % 2 === 0) rect(ctx, 164, BOX_Y + BOX_H - 12, 4, 3, accent());

    // bottom buttons
    const cross = this.phase === 'cross' && !busy;
    if (ui.button('Press', 4, BTN_Y, 56, 26, { disabled: !cross, color: '#e0a23c' })) this.press();
    if (ui.button('Present', 62, BTN_Y, 56, 26, { disabled: !cross, color: '#7ec8ff' })) this.openPresent();
    if (ui.button('Evidence', 120, BTN_Y, 56, 26, { disabled: busy })) app.setView(new EvidenceView(app, () => this));

    // tapping the box: finish the line / continue / next statement
    if (!busy && (ui.hit(0, BOX_Y - 10, 180, BOX_H + 10) || ui.key(' ') || ui.key('Enter'))) {
      if (this.typing) this.shown = line!.text.length;
      else if (this.phase === 'cross') { this.runner.next(); this.enterCross(); }
      else this.nextLine();
    }

    if (this.banner) {
      const b = this.banner, a = Math.min(1, b.t * 3, (1.4 - b.t) * 6);
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      rect(ctx, 0, 62, 180, 30, 'rgba(8,11,16,0.85)');
      rect(ctx, 0, 62, 180, 1, accent()); rect(ctx, 0, 91, 180, 1, accent());
      const words = wrap(ctx, b.text, 168, `7px ${FONT_HEAD}`);
      words.slice(0, 2).forEach((l, i) => text(ctx, l, 90, 70 + i * 10 - (words.length > 1 ? 4 : 0), { font: FONT_HEAD, size: 7, align: 'center', color: PAL.bone }));
      ctx.restore();
    }
    this.callout?.draw(ctx);
  }
}
