/** Settings: text speed and size, flashing, screen shake, colour-safe callouts, sprite style. */
import type { App, View } from '../app';
import { frame, text, rect, PAL, FONT_HEAD, FONT_TEXT, accent } from '../../engine/draw';
import { drawBackdrop } from '../homeland';
import { TEXT_PX, type Settings } from '../../engine/storage';

type Row = { label: string; key: keyof Settings; options: { v: any; name: string }[] };
const ROWS: Row[] = [
  { label: 'Text speed', key: 'textSpeed', options: [{ v: 'slow', name: 'Slow' }, { v: 'normal', name: 'Normal' }, { v: 'fast', name: 'Fast' }, { v: 'instant', name: 'Instant' }] },
  { label: 'Text size', key: 'textSize', options: [{ v: 'small', name: 'Small' }, { v: 'medium', name: 'Medium' }, { v: 'large', name: 'Large' }] },
  { label: 'Reduce flashing', key: 'reduceFlashing', options: [{ v: false, name: 'Off' }, { v: true, name: 'On' }] },
  { label: 'Screen shake', key: 'screenShake', options: [{ v: true, name: 'On' }, { v: false, name: 'Off' }] },
  { label: 'Colour-safe callouts', key: 'colourSafeCallouts', options: [{ v: false, name: 'Off' }, { v: true, name: 'On' }] },
  { label: 'Reduce motion', key: 'reduceMotion', options: [{ v: false, name: 'Off' }, { v: true, name: 'On' }] },
  { label: 'HD portraits', key: 'hdPortraits', options: [{ v: true, name: 'On' }, { v: false, name: 'Off' }] },
  { label: 'Battle sprites', key: 'spriteStyle', options: [{ v: 'chibi', name: 'Chibi' }, { v: 'tall', name: 'Tall' }] },
];

export class SettingsView implements View {
  constructor(private app: App, private back: () => View) {}
  update(): void {}
  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, s = app.settings as any;
    drawBackdrop(app, ctx, 0.72);
    text(ctx, 'SETTINGS', 90, 8, { font: FONT_HEAD, size: 9, align: 'center', color: accent() });
    ROWS.forEach((r, i) => {
      const y = 26 + i * 25;
      text(ctx, r.label, 8, y, { size: 11 });
      const idx = Math.max(0, r.options.findIndex((o) => o.v === s[r.key]));
      if (ui.button(r.options[idx].name, 96, y - 3, 78, 22, { size: 6, active: true })) {
        s[r.key] = r.options[(idx + 1) % r.options.length].v;
        app.applySettings(); app.audio.play('tap');
      }
      rect(ctx, 8, y + 22, 164, 1, 'rgba(255,255,255,0.08)');
    });
    frame(ctx, app.assets, 'frame_brass', 4, 232, 172, 50);
    text(ctx, 'Sample: "Quod scriptum est, est."', 12, 241, { size: TEXT_PX[app.settings.textSize], font: FONT_TEXT });
    text(ctx, 'Tap a value to change it.', 12, 262, { size: 9, color: PAL.mute });
    if (ui.button('Back', 10, 288, 160)) app.setView(this.back());
  }
}
