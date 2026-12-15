/**
 * The codex: the in-game lore journal. Each faction writes in its own voice:
 * Ledgerhouse records, Charter brochures, Warden tide-songs and Almanac excerpts.
 * Redacted words show as black bars until the flag that reveals them is set.
 */
import type { App, View } from '../app';
import type { CodexEntry } from '../../content';
import { frame, text, rect, wrap, PAL, FONT_HEAD, FONT_TEXT, accent } from '../../engine/draw';
import { drawBackdrop } from '../homeland';
import { tintedPortrait } from '../portrait';

const VOICE: Record<string, { bg: string; ink: string; head: string; label: string }> = {
  ledgerhouse: { bg: '#d9d0b8', ink: '#2a2418', head: '#8e2b2b', label: 'Ledgerhouse record' },
  brochure: { bg: '#2c3c6e', ink: '#eef2f5', head: '#c9a23a', label: 'A Charter publication' },
  tidesong: { bg: '#10292b', ink: '#7ef0e6', head: '#d9d0b8', label: 'Tide-song' },
  almanac: { bg: '#eef2f5', ink: '#1d2a35', head: '#3a6f9a', label: 'From the Almanac' },
  plain: { bg: '#121b23', ink: '#d9d0b8', head: '#b08d3c', label: '' },
};

export function redact(e: CodexEntry, flags: Record<string, boolean>): string {
  let body = e.body;
  for (const r of e.redactions ?? []) if (!flags[r.flag]) body = body.split(r.text).join('█'.repeat(r.text.length));
  return body;
}

export class CodexView implements View {
  private cat: string | null = null;
  private entry: CodexEntry | null = null;
  private scroll = 0;
  constructor(private app: App, private back: () => View) {}
  update(): void {}

  render(ctx: CanvasRenderingContext2D): void {
    const app = this.app, ui = app.ui, s = app.state!;
    const unlocked = app.content.codex.entries.filter((e) => s.codex.includes(e.id));
    drawBackdrop(this.app, ctx, 0.78);
    text(ctx, 'THE DRY TEXTS', 90, 8, { font: FONT_HEAD, size: 9, align: 'center', color: accent() });

    if (this.entry) { this.renderEntry(ctx, this.entry); return; }
    if (!this.cat) {
      app.content.codex.categories.forEach((c, i) => {
        const n = unlocked.filter((e) => e.category === c).length, total = app.content.codex.entries.filter((e) => e.category === c).length;
        if (ui.button(`${c}  ${n}/${total}`, 10, 26 + i * 29, 160, 26, { size: 6, disabled: n === 0 })) { this.cat = c; this.scroll = 0; }
      });
      if (ui.button('Back', 10, 288, 160)) app.setView(this.back());
      return;
    }
    text(ctx, this.cat, 90, 22, { size: 11, align: 'center', color: PAL.bone });
    const list = unlocked.filter((e) => e.category === this.cat);
    list.forEach((e, i) => { if (ui.button(e.title.length > 26 ? e.title.slice(0, 25) + '…' : e.title, 6, 38 + i * 29, 168, 26, { size: 5 })) { this.entry = e; this.scroll = 0; } });
    if (ui.button('Back', 10, 288, 160)) this.cat = null;
  }

  private renderEntry(ctx: CanvasRenderingContext2D, e: CodexEntry): void {
    const app = this.app, ui = app.ui, v = VOICE[e.voice] ?? VOICE.plain;
    frame(ctx, app.assets, 'frame_brass', 4, 20, 172, 262);
    rect(ctx, 9, 25, 162, 252, v.bg);
    const body = redact(e, app.state!.flags);
    ctx.save(); ctx.beginPath(); ctx.rect(9, 25, 162, 252); ctx.clip();
    let y = 30 - this.scroll;
    if (v.label) { text(ctx, v.label.toUpperCase(), 14, y, { font: FONT_HEAD, size: 4, color: v.head, shadow: null }); y += 9; }
    const titleLines = wrap(ctx, e.title, e.silhouette ? 100 : 150, `13px ${FONT_TEXT}`);
    titleLines.forEach((l) => { text(ctx, l, 14, y, { size: 13, color: v.head, shadow: null }); y += 13; });
    if (e.silhouette) {
      const sil = tintedPortrait(app, e.silhouette, 'neutral', 'base', '#0a0d12');
      if (sil) { ctx.globalAlpha = 0.9; ctx.drawImage(sil, 118, 32 - this.scroll, 50, 54); ctx.globalAlpha = 1; }
      y = Math.max(y, 90 - this.scroll);
    }
    y += 4;
    const lines = wrap(ctx, body, 150, `11px ${FONT_TEXT}`);
    for (const l of lines) {
      let x = e.voice === 'tidesong' ? 90 - ctx.measureText(l).width / 2 : 14;
      for (const seg of l.split(/(█+)/)) {
        if (!seg) continue;
        ctx.font = `11px ${FONT_TEXT}`;
        const w = ctx.measureText(seg.startsWith('█') ? 'x'.repeat(seg.length) : seg).width;
        if (seg.startsWith('█')) rect(ctx, x, y + 2, w, 8, '#0a0d12');
        else text(ctx, seg, x, y, { size: 11, color: v.ink, shadow: null });
        x += w;
      }
      y += 12;
    }
    // v5 full-body art at the foot of a People entry, at 1x
    const fig = e.figure && app.assets.fullbody.get(e.figure), figIm = fig && app.assets.file(fig.file);
    if (fig && figIm) { y += 6; ctx.drawImage(figIm, Math.round(90 - fig.size[0] / 2), Math.round(y), fig.size[0], fig.size[1]); y += fig.size[1]; }
    if (e.draft && app.debug) text(ctx, 'draft: awaiting Will\'s review', 14, y + 6, { size: 9, color: '#b05050', shadow: null });
    ctx.restore();
    const contentH = y + this.scroll - 30;
    this.scroll = Math.max(0, Math.min(Math.max(0, contentH - 230), this.scroll - ui.dragY));
    if (ui.button('Back', 10, 288, 160)) this.entry = null;
  }
}
