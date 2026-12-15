/**
 * GameState: everything about one playthrough that a save file must remember.
 * Kept as plain JSON so saving is just JSON.stringify.
 */
import type { PartyState } from '../battle/types';

export const SAVE_VERSION = 3;

export interface GameState {
  version: number;
  captain: string;
  home: string;                         // throne | wardens | charter: the faction you started with
  faction: string;                      // the faction you belong to now (changes on defection; sets the interface theme)
  flags: Record<string, boolean>;
  evidence: string[];
  standing: Record<string, number>;     // -100..100 per faction
  codex: string[];                      // unlocked Dry Texts entry ids
  scene: string;
  node: string;
  weather: string | null;               // story override; null = use the scene/location weather
  party: PartyState | null;             // battle party, items and marks (made on the first battle if missing)
  savedAt: number;
}

export function newGame(home: string, captain: string, start: { home: number; otherVisible: number; halcyon: number }, factions: string[]): GameState {
  const standing: Record<string, number> = {};
  for (const f of factions) standing[f] = f === home ? start.home : f === 'halcyon' ? start.halcyon : start.otherVisible;
  return { version: SAVE_VERSION, captain, home, faction: home, flags: {}, evidence: [], standing, codex: [], scene: '', node: '', weather: null, party: null, savedAt: 0 };
}

export const clampStanding = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
