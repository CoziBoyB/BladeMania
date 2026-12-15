/**
 * Debug menu (open the game with #debug at the end of its link).
 * Change the weather, trigger any reaction, jump to any scene, give evidence, nudge standing,
 * show the physics overlay, and the milestone-1 pixel test.
 */
import type { App, View } from '../app';
import { rect, text, PAL, FONT_HEAD, FONT_TEXT, frame } from '../../engine/draw';
import { ShowdownView } from './showdown';
import { newGame } from '../../dialogue/state';
import { DialogueView } from './dialogue';
import { BattleView } from './battle';
import { battleData } from '../../battle/data';

export class DebugView implements View {
  private page: 'main' | 'scenes' | 'pixel' = 'main';
  constructor(private app: App, private back: () => View) {
    if (!app.state) app.state = newGame('charter', 'Captain', app.content.factions.startingStanding, app.content.factions.factions.map((f) => f.id));
  }
  update(): void {}

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, s = app.state!;
    rect(ctx, 0, 0, 180, 320, PAL.deep);
    text(ctx, 'DEBUG', 90, 6, { font: FONT_HEAD, size: 8, align: 'center', color: PAL.glow });
    if (this.page === 'pixel') return this.pixelTest(ctx);
    if (this.page === 'scenes') {
      const all = [...Object.keys(app.content.scenes).map((id) => ({ id, k: 'scene' })), ...Object.keys(app.content.showdowns).map((id) => ({ id, k: 'showdown' })), ...Object.keys(battleData.battles).map((id) => ({ id, k: 'battle' }))];
      all.forEach(({ id, k }, i) => {
        if (ui.button(k === 'scene' ? id : `${k === 'battle' ? 'Battle' : 'Showdown'}: ${id}`, 4 + (i % 2) * 88, 20 + Math.floor(i / 2) * 19, 84, 17, { size: 4 })) {
          app.setView(k === 'showdown' ? new ShowdownView(app, id) : k === 'battle' ? new BattleView(app, id) : new DialogueView(app, id, undefined, this.back));
        }
      });
      if (ui.button('Back', 10, 290, 160, 24)) this.page = 'main';
      return;
    }
    const ws = Object.keys(app.content.weather.states);
    const cur = s.weather ?? '(scene)';
    if (ui.button(`Weather: ${cur}`, 10, 20, 160, 22, { size: 5 })) s.weather = ws[(ws.indexOf(s.weather ?? '') + 1) % ws.length];
    if (ui.button('Jump to scene', 10, 46, 160, 22, { size: 5 })) this.page = 'scenes';
    if (ui.button('Reaction test (Hale + Hollis)', 10, 72, 160, 22, { size: 4 })) app.setView(new DialogueView(app, 'weather_demo', undefined, this.back));
    if (ui.button('Give all evidence', 10, 98, 160, 22, { size: 5 })) { for (const e of app.content.evidence.evidence) if (!s.evidence.includes(e.id)) s.evidence.push(e.id); app.toast('All evidence given'); }
    if (ui.button('Unlock all Dry Texts', 10, 124, 160, 22, { size: 5 })) { s.codex = app.content.codex.entries.map((e) => e.id); app.toast('Dry Texts unlocked'); }
    app.content.factions.factions.forEach((f, i) => {
      const y = 150 + i * 24;
      text(ctx, `${f.short === '???' ? 'Halcyon' : f.short} ${s.standing[f.id]}`, 10, y + 6, { size: 10, color: f.text });
      if (ui.button('-10', 96, y, 36, 21, { size: 5 })) s.standing[f.id] = Math.max(-100, s.standing[f.id] - 10);
      if (ui.button('+10', 136, y, 36, 21, { size: 5 })) s.standing[f.id] = Math.min(100, s.standing[f.id] + 10);
    });
    if (ui.button(`Physics: ${app.physicsOverlay ? 'on' : 'off'}`, 10, 248, 78, 22, { size: 4 })) app.physicsOverlay = !app.physicsOverlay;
    if (ui.button('Pixel test', 92, 248, 78, 22, { size: 4 })) this.page = 'pixel';
    text(ctx, `flags ${Object.keys(s.flags).length}  problems ${app.problems.length}`, 10, 274, { size: 9, color: PAL.mute });
    if (ui.button('Back', 10, 290, 160, 24)) app.setView(this.back());
  }

  /** Milestone 1: one portrait at 2x and one sprite at 1x, loaded through assets/index.json. */
  private pixelTest(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, t = app.t;
    for (let y = 18; y < 150; y += 2) for (let x = (y / 2) % 2 ? 1 : 0; x < 180; x += 2) { ctx.fillStyle = '#121c25'; ctx.fillRect(x, y, 1, 1); }
    frame(ctx, app.assets, 'frame_brass', 6, 20, 112, 120);
    const p = app.assets.portraitFrame('charter_commodore_hale', 'neutral', Math.floor(t * 2) % 6 === 0 ? 'blink' : 'base');
    if (p) ctx.drawImage(p.img, p.sx, p.sy, p.w, p.h, 12, 26, p.w * 2, p.h * 2);
    const sp = app.assets.spriteFrame('charter_commodore_hale', 'idle', t);
    if (sp) ctx.drawImage(sp.img, sp.sx, sp.sy, sp.w, sp.h, 130, 80, sp.w, sp.h);
    const at = app.assets.spriteFrame('charter_commodore_hale', 'attack', t);
    if (at) ctx.drawImage(at.img, at.sx, at.sy, at.w, at.h, 150, 80, at.w, at.h);
    const tall = app.assets.spriteFrame('charter_commodore_hale_tall', 'idle', t);
    if (tall) ctx.drawImage(tall.img, tall.sx, tall.sy, tall.w, tall.h, 140, 115, tall.w, tall.h);
    const s = app.screen;
    const info = [`Scale: x${s.S} (whole number)`, `Device pixel ratio: ${s.dpr}`, `1 logical px = ${s.S} device px`, `Portrait: 2x   Sprites: 1x`, `Assets loaded: ${app.assets.img.size}`, `Problems: ${app.problems.length}`];
    info.forEach((l, i) => text(ctx, l, 8, 160 + i * 12, { size: 11, font: FONT_TEXT }));
    if (ui.button('Back', 10, 290, 160, 24)) this.page = 'main';
  }
}
