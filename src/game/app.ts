/**
 * App: owns the screen, the loop, the art, the data, settings and the current playthrough,
 * and switches between views (title, faction choice, dialogue, codex...).
 */
import { Screen, LW } from '../engine/screen';
import { Assets } from '../engine/assets';
import { Ui } from '../engine/ui';
import { Audio, type Cue } from '../engine/audio';
import { loadSettings, saveSettings, writeSave, type Settings, type Slot } from '../engine/storage';
import { FixedLoop, ParticlePool, ScreenShake } from '../physics';
import { content } from '../data';
import { codexIndex, validate, type CharacterDef, type Content, type WeatherState } from '../content';
import type { GameState } from '../dialogue/state';
import { text, rect, PAL, FONT_HEAD, wrap, FONT_TEXT, setUiTheme } from '../engine/draw';
import { battleData, checkBattleData } from '../battle/data';
import audioData from '../../data/audio.json';

export interface View {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, alpha: number): void;
  /** true for screens shown before a faction is chosen: they keep the brass look. */
  brass?: boolean;
}

export class App {
  readonly screen: Screen;
  readonly assets = new Assets();
  readonly content: Content = content;
  readonly codexByKey = codexIndex(content);
  readonly chars = new Map<string, CharacterDef>(content.characters.characters.map((c) => [c.id, c]));
  readonly particles = new ParticlePool(700);
  readonly shake = new ScreenShake();
  readonly audio = new Audio((audioData as { sfx: Record<string, Cue> }).sfx);
  settings: Settings = loadSettings();
  ui!: Ui;
  loop!: FixedLoop;
  state: GameState | null = null;
  view!: View;
  overlay: View | null = null;
  t = 0;
  debug = location.hash === '#debug';
  physicsOverlay = false;
  problems: string[] = [];
  private toasts: { text: string; t: number }[] = [];
  private fps = 60;
  wind = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas);
    addEventListener('hashchange', () => { this.debug = location.hash === '#debug'; });
  }

  async boot(onProgress: (d: number, t: number) => void): Promise<void> {
    await this.assets.load(onProgress);
    this.problems = [...this.assets.problems, ...validate(this.content, this.assets.index), ...checkBattleData(battleData, this.battleCheckOpts())];
    this.ui = new Ui(this.screen, this.assets, () => this.audio.unlock());
    this.applySettings();
    this.loop = new FixedLoop((dt) => this.update(dt), (a) => this.render(a));
  }

  start(first: View): void { this.view = first; this.loop.start(); }

  setView(v: View): void { this.view = v; this.overlay = null; this.particles.clear(); }

  applySettings(): void { this.shake.enabled = this.settings.screenShake; saveSettings(this.settings); }

  toast(s: string): void {
    // The same message twice in a row just refreshes the old one ("Codex updated" x3 becomes one line).
    const same = this.toasts.find((t) => t.text === s);
    if (same) { same.t = 2.2; return; }
    this.toasts.push({ text: s, t: 2.2 });
    if (this.toasts.length > 3) this.toasts.shift();
    this.audio.play('notice');
  }

  weatherState(id: string): WeatherState { return this.content.weather.states[id] ?? this.content.weather.states.calm; }

  autosave(): void { if (this.state) writeSave('auto', this.state); }
  saveTo(slot: Slot): boolean { return !!this.state && writeSave(slot, this.state); }

  private update(dt: number): void {
    this.t += dt;
    this.shake.update(dt);
    this.particles.update(dt, this.wind, 0);
    (this.overlay ?? this.view).update(dt);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);
  }

  private last = performance.now();
  private render(alpha: number): void {
    const now = performance.now();
    this.fps = this.fps * 0.9 + (1000 / Math.max(1, now - this.last)) * 0.1;
    this.last = now;
    const ctx = this.screen.begin(this.shake.ox, this.shake.oy);
    this.ui.ctx = ctx;
    setUiTheme(this.view.brass || !this.state ? null : this.factionOf(this.state.faction)?.theme ?? null);
    this.view.render(ctx, alpha);
    if (this.overlay) this.overlay.render(ctx, alpha);
    this.drawToasts(ctx);
    if (this.physicsOverlay) this.drawDebug(ctx);
    if (this.problems.length && this.debug) this.drawProblems(ctx);
    this.screen.end();
    this.ui.endFrame();
  }

  private drawToasts(ctx: CanvasRenderingContext2D): void {
    let y = 18;
    for (const t of this.toasts) {
      ctx.globalAlpha = Math.min(1, t.t * 3);
      ctx.font = `6px ${FONT_HEAD}`;
      let label = t.text;
      while (label.length > 4 && ctx.measureText(label).width > 158) label = label.slice(0, -2) + '…';
      const w = Math.min(170, ctx.measureText(label).width + 12);
      rect(ctx, (LW - w) / 2, y, w, 13, PAL.outline);
      rect(ctx, (LW - w) / 2 + 1, y + 1, w - 2, 11, '#1d2a35');
      text(ctx, label, LW / 2, y + 3.5, { font: FONT_HEAD, size: 6, align: 'center', color: PAL.flash });
      y += 15;
    }
    ctx.globalAlpha = 1;
  }

  private drawDebug(ctx: CanvasRenderingContext2D): void {
    rect(ctx, 0, 300, 180, 20, 'rgba(10,13,18,0.85)');
    text(ctx, `fps ${this.fps.toFixed(0)}  particles ${this.particles.count}/${this.particles.cap}  dropped ${this.particles.dropped}  x${this.screen.S}`, 3, 302, { size: 8, color: PAL.glow, shadow: null });
    // wind arrow
    const cx = 160, cy = 314, w = Math.max(-14, Math.min(14, this.wind / 3));
    ctx.fillStyle = PAL.glow; ctx.fillRect(Math.min(cx, cx + w), cy, Math.abs(w) || 1, 1);
    ctx.fillRect(cx + w, cy - 1, 1, 3);
  }

  private drawProblems(ctx: CanvasRenderingContext2D): void {
    rect(ctx, 0, 0, 180, 60, 'rgba(80,10,10,0.9)');
    const lines = this.problems.slice(0, 3).flatMap((p) => wrap(ctx, p, 172, `8px ${FONT_TEXT}`));
    lines.slice(0, 7).forEach((l, i) => text(ctx, l, 4, 3 + i * 8, { size: 8, color: '#ffd0d0', shadow: null }));
  }

  /** What the battle checker needs to know about the art and the other data files. */
  battleCheckOpts() {
    const ix = this.assets.index;
    return {
      sprites: new Set([...(ix?.chibi ?? []), ...(ix?.sprites ?? [])].map((x) => x.id)),
      locations: new Set(this.content.locations.locations.map((l) => l.id)),
      weather: new Set(Object.keys(this.content.weather.states)),
      evidence: new Set(this.content.evidence.evidence.map((e) => e.id)),
      scenes: new Set(Object.keys(this.content.scenes)),
    };
  }

  charName(id: string): string { return this.chars.get(id)?.name ?? this.assets.portraits.get(id)?.name ?? id; }
  factionOf(id: string) { return this.content.factions.factions.find((f) => f.id === id); }
}
