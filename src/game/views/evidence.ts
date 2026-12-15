/**
 * The evidence screen: every item the Captain holds, with its icon, source and examine text.
 * Opened from a conversation or a showdown it also has a Present button: pick an item and
 * show it to whoever you're talking to.
 */
import type { App, View } from '../app';
import { frame, text, rect, wrap, PAL, FONT_HEAD, FONT_TEXT, accent } from '../../engine/draw';
import { drawBackdrop } from '../homeland';

export class EvidenceView implements View {
  private sel = 0;
  constructor(private app: App, private back: () => View, private onPresent?: (id: string) => void) {}
  update(): void {}
  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, s = app.state!;
    const items = s.evidence.map((id) => app.content.evidence.evidence.find((e) => e.id === id)!).filter(Boolean);
    drawBackdrop(app, ctx, 0.75);
    text(ctx, this.onPresent ? 'PRESENT WHICH?' : 'EVIDENCE', 90, 8, { font: FONT_HEAD, size: 9, align: 'center', color: accent() });
    if (!items.length) {
      text(ctx, 'Nothing yet. Talk to people.', 90, 120, { size: 11, align: 'center', color: PAL.mute });
    } else {
      items.forEach((e, i) => {
        const x = 8 + (i % 4) * 42, y = 24 + Math.floor(i / 4) * 44;
        frame(ctx, app.assets, i === this.sel ? 'button_brass' : 'frame_brass', x, y, 40, 40);
        if (i === this.sel) { rect(ctx, x + 4, y + 4, 32, 32, 'rgba(255,255,255,0.12)'); rect(ctx, x + 2, y + 38, 36, 2, accent()); }
        const icon = app.assets.byId(e.icon);
        if (icon) ctx.drawImage(icon, x + 4, y + 4, 32, 32);
        if (ui.hit(x, y, 40, 40)) { this.sel = i; app.audio.play('tap'); }
      });
      const e = items[Math.min(this.sel, items.length - 1)];
      const top = items.length > 4 ? 114 : 72, h = 280 - top;
      frame(ctx, app.assets, 'frame_brass', 4, top, 172, h);
      const icon = app.assets.byId(e.icon);
      if (icon) ctx.drawImage(icon, 12, top + 8, 32, 32);
      wrap(ctx, e.name, 120, `12px ${FONT_TEXT}`).forEach((l, i) => text(ctx, l, 50, top + 8 + i * 12, { size: 12, color: PAL.flash }));
      text(ctx, wrap(ctx, e.source, 120, `9px ${FONT_TEXT}`)[0] ?? '', 50, top + 32, { size: 9, color: PAL.mute });
      wrap(ctx, e.examine, 156, `11px ${FONT_TEXT}`).slice(0, Math.floor((h - 52) / 12)).forEach((l, i) => text(ctx, l, 12, top + 46 + i * 12, { size: 11 }));
      if (this.onPresent && ui.button('Present', 94, 288, 82, 26, { color: '#7ec8ff' })) { this.onPresent(e.id); return; }
    }
    if (ui.button('Back', this.onPresent && items.length ? 4 : 10, 288, this.onPresent && items.length ? 86 : 160)) app.setView(this.back());
  }
}
