/** Prologue: Choose Your Colours. Land, Sea or Air, then the Captain's name. */
import type { App, View } from '../app';
import { frame, text, rect, wrap, PAL, FONT_HEAD, FONT_TEXT } from '../../engine/draw';
import { waveHeight } from '../../physics';
import { newGame } from '../../dialogue/state';
import { DialogueView } from './dialogue';
import { TitleView } from './title';

export class FactionView implements View {
  readonly brass = true;
  private sel: string | null = null;
  private naming = false;
  private input: HTMLInputElement | null = null;
  constructor(private app: App) {}
  update(): void {}

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, t = app.t;
    rect(ctx, 0, 0, 180, 320, PAL.deep);
    text(ctx, 'CHOOSE YOUR COLOURS', 90, 8, { font: FONT_HEAD, size: 6, align: 'center', color: PAL.brass });
    const facs = app.content.factions.factions.filter((f) => !f.hidden);
    facs.forEach((f, i) => {
      const y = 20 + i * 82, on = this.sel === f.id;
      frame(ctx, app.assets, on ? 'button_brass' : 'frame_brass', 4, y, 172, 78);
      rect(ctx, 9, y + 5, 162, 68, on ? f.colour : '#121b23');
      const p = app.assets.portraitFrame(f.lead, on ? 'smile' : 'neutral', 'base');
      if (p) ctx.drawImage(p.img, p.sx, p.sy, p.w, p.h, 12, y + 13, p.w, p.h);
      text(ctx, f.side.toUpperCase(), 68, y + 10, { font: FONT_HEAD, size: 8, color: on ? '#fff6c8' : f.text });
      text(ctx, f.name, 68, y + 21, { size: 11, color: PAL.bone });
      wrap(ctx, `"${f.motto}"`, 100, `9px ${FONT_TEXT}`).slice(0, 3).forEach((l, j) => text(ctx, l, 68, y + 31 + j * 8, { size: 9, color: '#b9c3c9' }));
      const ship = f.ship && app.assets.byId(f.ship);
      if (ship) {
        const bob = Math.round(waveHeight(i * 40, t, 0.8));
        // The ship sits low in the water under the motto, clipped to the card.
        ctx.save(); ctx.beginPath(); ctx.rect(9, y + 5, 162, 68); ctx.clip();
        ctx.drawImage(ship, 128, y + 45 + bob, ship.width, ship.height);
        rect(ctx, 120, y + 69, 51, 4, '#1d3a48');
        ctx.restore();
      }
      if (!this.naming && ui.hit(4, y, 172, 78)) { this.sel = f.id; app.audio.play('tap'); }
    });
    const f = facs.find((x) => x.id === this.sel);
    if (f && !this.naming) wrap(ctx, f.pitch, 168, `10px ${FONT_TEXT}`).slice(0, 3).forEach((l, j) => text(ctx, l, 6, 265 + j * 9, { size: 10, color: PAL.bone }));
    if (this.naming) { this.renderNaming(ctx); return; }
    if (ui.button('Back', 4, 296, 56, 22, { size: 5 })) app.setView(new TitleView(app));
    if (ui.button('Set sail', 64, 296, 112, 22, { disabled: !this.sel })) { this.naming = true; this.makeInput(); }
  }

  private renderNaming(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    rect(ctx, 0, 0, 180, 320, 'rgba(10,13,18,0.8)');
    frame(ctx, app.assets, 'frame_brass', 10, 100, 160, 120);
    text(ctx, 'NAME YOUR CAPTAIN', 90, 112, { font: FONT_HEAD, size: 6, align: 'center', color: PAL.brass });
    this.placeInput(20, 132, 140, 24);
    if (ui.button('Begin', 20, 184, 140, 26) || ui.key('Enter')) this.begin();
  }

  private makeInput(): void {
    const el = document.createElement('input');
    el.maxLength = 16; el.placeholder = 'Captain'; el.autocomplete = 'off';
    Object.assign(el.style, { position: 'fixed', zIndex: '5', font: '20px VT323, monospace', background: '#0a0d12', color: '#d9d0b8', border: '2px solid #b08d3c', padding: '2px 8px', boxSizing: 'border-box', outline: 'none' });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.begin(); });
    document.body.appendChild(el);
    this.input = el;
    setTimeout(() => el.focus(), 50);
  }

  private placeInput(x: number, y: number, w: number, h: number): void {
    const s = this.app.screen, el = this.input;
    if (!el) return;
    const k = s.S / s.dpr;
    Object.assign(el.style, { left: `${(s.ox / s.dpr) + x * k}px`, top: `${(s.oy / s.dpr) + y * k}px`, width: `${w * k}px`, height: `${h * k}px`, fontSize: `${Math.round(12 * k)}px` });
  }

  private begin(): void {
    const app = this.app, f = app.factionOf(this.sel!);
    if (!f || !f.intro) return;
    const name = (this.input?.value || '').trim().slice(0, 16) || 'Captain';
    this.input?.remove(); this.input = null;
    const s = newGame(f.id, name, app.content.factions.startingStanding, app.content.factions.factions.map((x) => x.id));
    s.codex = app.content.codex.entries.filter((e) => e.unlockedBy === 'start').map((e) => e.id);
    app.state = s;
    app.setView(new DialogueView(app, f.intro));
  }
}
