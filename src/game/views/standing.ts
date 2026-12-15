/** The standing bar along the top: how each faction feels about you. Tap it for details. */
import type { App } from '../app';
import { rect, text, frame, PAL, FONT_HEAD, FONT_TEXT, accent, uiTheme } from '../../engine/draw';
import { tierOf } from '../../dialogue/standing';

let open = false;

export function drawStandingBar(app: App, ctx: CanvasRenderingContext2D): void {
  const s = app.state;
  if (!s) return;
  const facs = app.content.factions.factions;
  const revealed = !!s.flags.act4_halcyon_revealed;
  const th = uiTheme();
  rect(ctx, 0, 0, 180, 12, th ? th.fill : 'rgba(10,13,18,0.85)');
  rect(ctx, 0, 12, 180, 1, accent());
  facs.forEach((f, i) => {
    const x = i * 45, hidden = f.hidden && !revealed, v = s.standing[f.id] ?? 0;
    const label = hidden ? '???' : `${f.side === 'Atmosphere' ? 'ATMOS' : f.side.toUpperCase()} ${v > 0 ? '+' : ''}${v}`;
    text(ctx, label, x + 22.5, 3.5, { font: FONT_HEAD, size: 5, align: 'center', color: hidden ? PAL.mute : f.text });
    if (f.id === s.faction) rect(ctx, x + 6, 10, 33, 1, f.accent);
  });
  if (app.ui.hit(0, 0, 180, 13)) open = !open;
  if (!open) return;
  frame(ctx, app.assets, 'frame_brass', 4, 15, 172, 66);
  facs.forEach((f, i) => {
    const hidden = f.hidden && !revealed, v = s.standing[f.id] ?? 0, tier = tierOf(v, app.content.factions.tiers);
    const y = 22 + i * 13;
    text(ctx, hidden ? '???' : f.name, 11, y, { size: 10, color: hidden ? PAL.mute : f.text, font: FONT_TEXT });
    text(ctx, hidden ? '' : `${v > 0 ? '+' : ''}${v}  ${tier.name}`, 169, y, { size: 10, align: 'right', color: PAL.bone });
  });
  if (app.ui.hit(4, 15, 172, 66)) open = false;
}
