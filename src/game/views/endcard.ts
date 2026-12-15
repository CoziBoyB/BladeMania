/** Shown at the end of the current playable slice. */
import type { App, View } from '../app';
import { frame, text, FONT_HEAD, FONT_TEXT, wrap, accent } from '../../engine/draw';
import { drawBackdrop } from '../homeland';
import { TitleView } from './title';
import { CodexView } from './codex';
import { EvidenceView } from './evidence';

export class EndCard implements View {
  constructor(private app: App) {}
  update(): void {}
  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    drawBackdrop(app, ctx, 0.5);
    frame(ctx, app.assets, 'frame_brass', 10, 40, 160, 150);
    text(ctx, 'TO BE', 90, 56, { font: FONT_HEAD, size: 10, align: 'center', color: accent() });
    text(ctx, 'CONTINUED', 90, 70, { font: FONT_HEAD, size: 10, align: 'center', color: accent() });
    const s = app.state!;
    const moot = s.flags.greaves_confessed ? 'Greaves cracked at the Tide-Moot.' : s.flags.greaves_showdown_lost ? 'Greaves held out at the Tide-Moot. (The Moot can be lost: that is a story branch, not a game over.)' : '';
    const lv = s.party ? Math.max(...Object.values(s.party.members).map((m) => m.level)) : 1;
    const msg = s.flags.m5_complete
      ? `That's the milestone 5 slice. ${moot} You beat the Patience's Brass Steward at level ${lv} and found the Clause Nine Order. You hold ${s.evidence.length} evidence and ${s.codex.length} Dry Texts. Sailing comes next.`
      : `${moot} You hold ${s.evidence.length} evidence and ${s.codex.length} Dry Texts.`;
    wrap(ctx, msg, 140, `10px ${FONT_TEXT}`).forEach((l, i) => text(ctx, l, 20, 92 + i * 11, { size: 10 }));
    if (ui.button('Evidence', 20, 200, 140)) app.setView(new EvidenceView(app, () => this));
    if (ui.button('Dry Texts', 20, 230, 140)) app.setView(new CodexView(app, () => this));
    if (ui.button('Title screen', 20, 260, 140)) app.setView(new TitleView(app));
  }
}
