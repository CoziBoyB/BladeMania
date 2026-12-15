/** Title screen: the harbour in a storm, the three visible leads on the dock, and the main menu. */
import type { App, View } from '../app';
import { drawBackdrop } from '../homeland';
import { resumeView } from './resume';
import { frame, text, rect, wrap, PAL, FONT_HEAD, FONT_TEXT } from '../../engine/draw';
import { readSave } from '../../engine/storage';
import { FactionView } from './faction';
import { SettingsView } from './settings';
import { DialogueView } from './dialogue';
import { DebugView } from './debug';
import { newGame } from '../../dialogue/state';

export class TitleView implements View {
  readonly brass = true;
  constructor(private app: App) {}

  update(): void {}

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    // The three playable homelands take turns behind the title (brief section 9).
    drawBackdrop(app, ctx, 0, true);
    const g = ctx.createLinearGradient(0, 150, 0, 320);
    g.addColorStop(0, 'rgba(8,11,16,0)'); g.addColorStop(0.25, 'rgba(8,11,16,0.72)'); g.addColorStop(1, 'rgba(8,11,16,0.9)');
    ctx.fillStyle = g; ctx.fillRect(0, 150, 180, 170);
    rect(ctx, 0, 0, 180, 70, 'rgba(8,11,16,0.45)');
    text(ctx, 'THE DROWNED', 90, 18, { font: FONT_HEAD, size: 11, align: 'center', color: PAL.bone, shadow: PAL.outline });
    text(ctx, 'DOMINION', 90, 33, { font: FONT_HEAD, size: 14, align: 'center', color: PAL.gold, shadow: PAL.outline });
    text(ctx, 'AtD 301', 90, 52, { size: 10, align: 'center', color: PAL.bone });

    if (!app.settings.asked) { this.askFlashing(ctx); return; }
    const save = readSave('auto');
    let y = 172;
    if (save && ui.button('Continue', 20, y, 140)) { app.state = save; app.setView(resumeView(app, save.scene, save.node)); }
    if (save) y += 30;
    if (ui.button('New game', 20, y, 140)) app.setView(new FactionView(app));
    y += 30;
    if (ui.button('Settings', 20, y, 140)) app.setView(new SettingsView(app, () => new TitleView(app)));
    y += 30;
    if (ui.button('Weather test', 20, y, 140, 26, { size: 5 })) {
      if (!app.state) { app.state = newGame('charter', 'Captain', app.content.factions.startingStanding, app.content.factions.factions.map((f) => f.id)); }
      app.setView(new DialogueView(app, 'weather_demo', undefined, () => new TitleView(app)));
    }
    y += 30;
    if (app.debug && ui.button('Debug', 20, y, 140)) app.setView(new DebugView(app, () => new TitleView(app)));
    text(ctx, 'Milestone 5 build', 90, 310, { size: 8, align: 'center', color: PAL.mute, shadow: null });
  }

  private askFlashing(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    frame(ctx, app.assets, 'frame_brass', 8, 168, 164, 140);
    const msg = 'This game shows bright lightning flashes. Reduce flashing replaces them with a gentle dim pulse. You can change this later in Settings.';
    wrap(ctx, msg, 148, `11px ${FONT_TEXT}`).forEach((l, i) => text(ctx, l, 16, 176 + i * 12, { size: 11 }));
    if (ui.button('Reduce flashing', 16, 244, 148, 26, { size: 5 })) { app.settings.reduceFlashing = true; app.settings.asked = true; app.applySettings(); }
    if (ui.button('Keep flashes', 16, 274, 148, 26, { size: 5 })) { app.settings.reduceFlashing = false; app.settings.asked = true; app.applySettings(); }
  }
}
