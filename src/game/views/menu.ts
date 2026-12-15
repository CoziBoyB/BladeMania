/** The in-game menu: resume, save to a slot, settings, back to the title. */
import type { App, View } from '../app';
import { frame, rect, text, PAL, FONT_HEAD, FONT_TEXT } from '../../engine/draw';
import { readSave, type Slot } from '../../engine/storage';
import { SettingsView } from './settings';
import { TitleView } from './title';
import { DebugView } from './debug';

export class MenuOverlay implements View {
  private mode: 'main' | 'save' = 'main';
  constructor(private app: App, private back: () => View) {}
  update(): void {}
  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui;
    rect(ctx, 0, 0, 180, 320, 'rgba(10,13,18,0.75)');
    frame(ctx, app.assets, 'frame_brass', 20, 60, 140, 190);
    if (this.mode === 'main') {
      text(ctx, 'MENU', 90, 72, { font: FONT_HEAD, size: 8, align: 'center', color: PAL.brass });
      if (ui.button('Resume', 34, 90, 112)) { app.overlay = null; }
      if (ui.button('Save game', 34, 120, 112)) this.mode = 'save';
      if (ui.button('Settings', 34, 150, 112)) app.setView(new SettingsView(app, this.back));
      if (ui.button('Title screen', 34, 180, 112)) { app.autosave(); app.setView(new TitleView(app)); }
      if (app.debug && ui.button('Debug', 34, 210, 112)) app.setView(new DebugView(app, this.back));
    } else {
      text(ctx, 'SAVE', 90, 72, { font: FONT_HEAD, size: 8, align: 'center', color: PAL.brass });
      (['1', '2', '3'] as Slot[]).forEach((slot, i) => {
        const s = readSave(slot);
        const label = s ? `Slot ${slot}: ${new Date(s.savedAt).toLocaleDateString()}` : `Slot ${slot}: empty`;
        if (ui.button(label, 34, 90 + i * 30, 112, 26, { size: 5 })) { if (app.saveTo(slot)) app.toast(`Saved to slot ${slot}`); else app.toast('Could not save on this device'); }
      });
      text(ctx, 'Autosave happens at every scene.', 90, 186, { size: 9, align: 'center', color: PAL.mute, font: FONT_TEXT });
      if (ui.button('Back', 34, 210, 112)) this.mode = 'main';
    }
  }
}
