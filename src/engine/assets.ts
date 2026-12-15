/**
 * Assets: loads the art pack through assets/index.json, so no art path is hard-coded.
 * Every image is loaded up front (the whole v1 pack is small) and looked up by its id.
 */
export interface PortraitDef {
  id: string; name: string; faction: string; kind: string; role?: string;
  file: string; neutral: string; cell: [number, number];
  rows: string[]; cols: string[]; weatherImmune: boolean;
}
export interface AnimDef { row: number; frames: number; fps: number }
export interface SpriteDef {
  id: string; name: string; faction: string; kind: string; file: string;
  cell?: [number, number]; size?: [number, number]; anims?: Record<string, AnimDef>;
}
export interface SimpleDef { id: string; file: string; size?: [number, number]; slice?: number; layer?: string; parallax?: number }
/** A looping animation strip: frames laid left to right. */
export interface LoopDef { id: string; file: string; frame: [number, number]; frames: number; fps: number; scroll?: { dx: number } }
export interface HomelandLayer { id: string; file: string; parallax: number; y?: number; scroll?: { dx: number }; tile?: string }
export interface HomelandDef {
  faction: string; name: string; description: string; size: [number, number];
  layers: HomelandLayer[]; animations: { animation: string; x: number; y: number; layer: string }[]; uiAccent: string;
}
export interface RoomDef { id: string; file?: string; back?: string; front?: string; size: [number, number]; animations: { animation: string; x: number; y: number; layer?: string }[] }
export interface MapDef { id: string; file: string; size: [number, number]; labels: Record<string, [number, number]> }
/** v4/v5 chibi battle sheet: 56 x 60 cells, rows idle/attack/hit/defeat, facing front, prop in the screen-left hand. */
export interface ChibiDef { id: string; name: string; faction: string; file: string; single?: string; cell: [number, number]; anchor?: string; anims: Record<string, AnimDef>; draft?: boolean }
/** v5 HD dialogue portrait: 128 x 160 cells, rows = expressions, cols = base/blink/talk, plus a wider showdown pose sheet. */
export interface HdPortraitDef {
  id: string; name: string; faction: string; file: string; cell: [number, number]; rows: string[]; cols: string[];
  showdown?: { file: string; cell: [number, number]; cols: string[]; pose?: string };
}
/** v5 full-body art, head to toe. */
export interface FullBodyDef { id: string; name: string; faction: string; file: string; size: [number, number] }
export interface AssetIndex {
  version: number; notes: string[]; palette: Record<string, string>;
  portraits: PortraitDef[]; sprites: SpriteDef[];
  overlays: SimpleDef[]; icons: SimpleDef[]; ships: SimpleDef[]; ui: SimpleDef[]; backgrounds: SimpleDef[];
  animations?: LoopDef[]; homelands?: HomelandDef[]; rooms?: RoomDef[]; maps?: MapDef[];
  chibi?: ChibiDef[]; portraits_hd?: HdPortraitDef[]; fullbody?: FullBodyDef[];
}

/** A faction's interface colours. The brass frame art is recoloured to these. */
export interface UiTheme { frame: string; light: string; fill: string; button: string }
/** The four colours the brass 9-slice art is drawn in (outline stays as is). */
const BRASS = { frame: [176, 141, 60], light: [199, 175, 118], fill: [14, 21, 28], button: [23, 33, 43] } as const;

export class Assets {
  index!: AssetIndex;
  readonly img = new Map<string, HTMLImageElement>();
  readonly portraits = new Map<string, PortraitDef>();
  readonly sprites = new Map<string, SpriteDef>();
  readonly simple = new Map<string, SimpleDef>();
  readonly loops = new Map<string, LoopDef>();
  readonly homelands = new Map<string, HomelandDef>();
  readonly rooms = new Map<string, RoomDef>();
  readonly maps = new Map<string, MapDef>();
  readonly chibi = new Map<string, ChibiDef>();
  readonly hd = new Map<string, HdPortraitDef>();
  readonly fullbody = new Map<string, FullBodyDef>();
  private themed = new Map<string, HTMLCanvasElement>();
  readonly problems: string[] = [];

  constructor(private base = './assets/') {}

  async load(onProgress?: (done: number, total: number) => void): Promise<void> {
    const r = await fetch(this.base + 'index.json');
    if (!r.ok) throw new Error(`assets/index.json could not be loaded (HTTP ${r.status})`);
    this.index = (await r.json()) as AssetIndex;
    if (this.index.version < 3) this.problems.push(`assets/index.json: expected version 3 or later, got ${this.index.version}`);
    const files = new Set<string>();
    for (const p of this.index.portraits) { this.portraits.set(p.id, p); files.add(p.file); files.add(p.neutral); }
    for (const s of this.index.sprites) { this.sprites.set(s.id, s); files.add(s.file); }
    for (const group of [this.index.overlays, this.index.icons, this.index.ships, this.index.ui, this.index.backgrounds]) {
      for (const a of group ?? []) { this.simple.set(a.id, a); files.add(a.file); }
    }
    for (const a of this.index.animations ?? []) { this.loops.set(a.id, a); files.add(a.file); }
    for (const h of this.index.homelands ?? []) { this.homelands.set(h.faction, h); for (const l of h.layers) files.add(l.file); }
    for (const r of this.index.rooms ?? []) { this.rooms.set(r.id, r); for (const f of [r.file, r.back, r.front]) if (f) files.add(f); }
    for (const m of this.index.maps ?? []) { this.maps.set(m.id, m); files.add(m.file); }
    for (const c of this.index.chibi ?? []) { this.chibi.set(c.id, c); files.add(c.file); }
    for (const h of this.index.portraits_hd ?? []) { this.hd.set(h.id, h); files.add(h.file); if (h.showdown) files.add(h.showdown.file); }
    for (const f of this.index.fullbody ?? []) { this.fullbody.set(f.id, f); files.add(f.file); }
    let done = 0;
    const total = files.size;
    await Promise.all([...files].map((f) => new Promise<void>((res) => {
      const im = new Image();
      im.onload = () => { this.img.set(f, im); onProgress?.(++done, total); res(); };
      im.onerror = () => { this.problems.push(`assets/${f}: listed in index.json but could not be loaded`); onProgress?.(++done, total); res(); };
      im.src = this.base + f;
    })));
  }

  file(f: string): HTMLImageElement | undefined { return this.img.get(f); }
  byId(id: string): HTMLImageElement | undefined { const d = this.simple.get(id); return d && this.img.get(d.file); }

  /** Source rectangle for one portrait frame. Falls back to neutral if the expression is missing. */
  portraitFrame(id: string, expr: string, col: 'base' | 'blink' | 'talk' = 'base') {
    const p = this.portraits.get(id);
    if (!p) return null;
    let row = p.rows.indexOf(expr);
    if (row < 0) row = 0;
    let c = p.cols.indexOf(col);
    if (c < 0 || p.rows[row] === 'struck') c = 0; // the struck row only has a base frame
    const im = this.img.get(p.file);
    if (!im) return null;
    return { img: im, sx: c * p.cell[0], sy: row * p.cell[1], w: p.cell[0], h: p.cell[1], def: p };
  }

  /** One frame of a looping animation at time t (seconds). frozen = always frame 0 (reduce motion). */
  loopFrame(id: string, t: number, frozen = false) {
    const a = this.loops.get(id), im = a && this.img.get(a.file);
    if (!a || !im) return null;
    const f = frozen || a.fps <= 0 ? 0 : Math.floor(t * a.fps) % a.frames;
    return { img: im, sx: f * a.frame[0], sy: 0, w: a.frame[0], h: a.frame[1] };
  }

  /**
   * The brass frame/button art recoloured to a faction theme (made once, then cached).
   * Pass no theme for the original brass.
   */
  ui(id: string, theme?: UiTheme | null): CanvasImageSource | undefined {
    const d = this.simple.get(id), im = d && this.img.get(d.file);
    if (!im || !theme) return im;
    const key = id + JSON.stringify(theme);
    let c = this.themed.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = im.width; c.height = im.height;
      const g = c.getContext('2d')!;
      g.drawImage(im, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height);
      const to = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      const map: [readonly number[], number[]][] = [[BRASS.frame, to(theme.frame)], [BRASS.light, to(theme.light)], [BRASS.fill, to(theme.fill)], [BRASS.button, to(theme.button)]];
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        for (const [from, dest] of map) {
          if (px[i] === from[0] && px[i + 1] === from[1] && px[i + 2] === from[2]) { px[i] = dest[0]; px[i + 1] = dest[1]; px[i + 2] = dest[2]; break; }
        }
      }
      g.putImageData(data, 0, 0);
      this.themed.set(key, c);
    }
    return c;
  }

  hasExpr(id: string, expr: string): boolean { return !!this.portraits.get(id)?.rows.includes(expr); }

  /** One HD portrait frame, or null if this character has no HD sheet (or not that expression). */
  hdFrame(id: string, expr: string, col: 'base' | 'blink' | 'talk' = 'base') {
    const p = this.hd.get(id), im = p && this.img.get(p.file);
    if (!p || !im) return null;
    if (expr === 'intense' && p.showdown) {
      const sim = this.img.get(p.showdown.file);
      if (sim) { const c = col === 'talk' ? 1 : 0; return { img: sim, sx: c * p.showdown.cell[0], sy: 0, w: p.showdown.cell[0], h: p.showdown.cell[1], wide: p.showdown.cell[0] - p.cell[0] }; }
    }
    const row = p.rows.indexOf(expr);
    if (row < 0) return null;
    const c = Math.max(0, p.cols.indexOf(col));
    return { img: im, sx: c * p.cell[0], sy: row * p.cell[1], w: p.cell[0], h: p.cell[1], wide: 0 };
  }

  /** One frame of a chibi battle animation. Falls back to the older battle sprites (e.g. the wrack-eel). */
  chibiFrame(id: string, anim: string, t: number, once = false) {
    const c = this.chibi.get(id), im = c && this.img.get(c.file);
    if (!c || !im) return this.spriteFrame(id, anim, t);
    const a = c.anims[anim] ?? c.anims.idle;
    let f = Math.floor(t * a.fps);
    f = once ? Math.min(f, a.frames - 1) : f % a.frames;
    return { img: im, sx: f * c.cell[0], sy: a.row * c.cell[1], w: c.cell[0], h: c.cell[1] };
  }

  /** Source rectangle for one sprite animation frame. */
  spriteFrame(id: string, anim: string, t: number) {
    const s = this.sprites.get(id);
    if (!s) return null;
    const im = this.img.get(s.file);
    if (!im) return null;
    if (!s.cell || !s.anims) { const [w, h] = s.size ?? [im.width, im.height]; return { img: im, sx: 0, sy: 0, w, h }; }
    const a = s.anims[anim] ?? s.anims.idle;
    const f = Math.floor(t * a.fps) % a.frames;
    return { img: im, sx: f * s.cell[0], sy: a.row * s.cell[1], w: s.cell[0], h: s.cell[1] };
  }
}
