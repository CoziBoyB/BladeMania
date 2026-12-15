/**
 * Storage: settings and save files, kept on the device (localStorage).
 * Every save carries a version number. When the game changes what it saves, we add a
 * migration that upgrades old saves step by step, so an update never breaks a save.
 * Example: a version 0 save had no "codex" list; migration 0 -> 1 adds an empty one.
 */
import { SAVE_VERSION, type GameState } from '../dialogue/state';

export interface Settings {
  textSpeed: 'slow' | 'normal' | 'fast' | 'instant';
  textSize: 'small' | 'medium' | 'large';
  reduceFlashing: boolean;
  screenShake: boolean;
  colourSafeCallouts: boolean;
  spriteStyle: 'chibi' | 'tall';
  reduceMotion: boolean;   // freezes clouds, grass and other background motion
  hdPortraits: boolean;    // v5 HD portraits where they exist (the Gilded Charter so far)
  asked: boolean;          // has the first-launch flashing question been answered?
}
export const defaultSettings: Settings = { textSpeed: 'normal', textSize: 'medium', reduceFlashing: false, screenShake: true, colourSafeCallouts: false, spriteStyle: 'chibi', reduceMotion: false, hdPortraits: true, asked: false };
export const CPS: Record<Settings['textSpeed'], number> = { slow: 18, normal: 30, fast: 60, instant: 100000 };
export const TEXT_PX: Record<Settings['textSize'], number> = { small: 10, medium: 11, large: 13 };

const KEY_SETTINGS = 'dd.settings';
const KEY_SLOT = (s: string) => `dd.save.${s}`;

function safeGet(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k: string, v: string): boolean { try { localStorage.setItem(k, v); return true; } catch { return false; } }

export function loadSettings(): Settings {
  const raw = safeGet(KEY_SETTINGS);
  if (!raw) return { ...defaultSettings };
  try { return { ...defaultSettings, ...JSON.parse(raw) }; } catch { return { ...defaultSettings }; }
}
export function saveSettings(s: Settings): void { safeSet(KEY_SETTINGS, JSON.stringify(s)); }

type Migration = (s: any) => any;
/** migrations[n] upgrades a version-n save to version n+1. */
export const migrations: Record<number, Migration> = {
  0: (s) => ({ ...s, codex: s.codex ?? [], weather: s.weather ?? null, version: 1 }),
  // 0.4.0: the codex became the Dry Texts (ids codex_x -> dt_x), and saves remember your current faction.
  1: (s) => ({ ...s, codex: (s.codex ?? []).map((id: string) => id.replace(/^codex_/, 'dt_')), faction: s.faction ?? s.home, version: 2 }),
  // 0.5.0: battles. The party is made from data/battle/party.json the first time it is needed.
  2: (s) => ({ ...s, party: s.party ?? null, version: 3 }),
};

export function migrate(raw: any): GameState {
  let s = raw;
  let v = typeof s.version === 'number' ? s.version : 0;
  while (v < SAVE_VERSION) {
    const m = migrations[v];
    if (!m) throw new Error(`No migration from save version ${v}`);
    s = m(s);
    v = s.version;
  }
  return s as GameState;
}

export type Slot = 'auto' | '1' | '2' | '3';
export function writeSave(slot: Slot, s: GameState): boolean { s.savedAt = Date.now(); return safeSet(KEY_SLOT(slot), JSON.stringify(s)); }
export function readSave(slot: Slot): GameState | null {
  const raw = safeGet(KEY_SLOT(slot));
  if (!raw) return null;
  try { return migrate(JSON.parse(raw)); } catch { return null; }
}
