/**
 * Showdown data format (data/showdowns/*.json). WRITING_GUIDE.md has a worked example.
 *
 * A showdown is a witness giving testimony in rounds. Each round is 3 to 6 statements.
 * The player steps through them and can Press one (AVAST!) for more detail, or Present
 * evidence against it (MARK THIS!). The right evidence on the right statement is a
 * contradiction (BELAY THAT!) and moves to the next round. A wrong presentation costs
 * 1 Composure; at 0 the showdown is lost, which is a story branch, not a game over.
 */
import type { Effect } from '../dialogue/types';

/** One spoken line. speaker: a character id, "narrator" or "captain". */
export interface SLine { speaker: string; expr?: string; text: string }

export interface Statement {
  id: string;
  text: string;
  expr?: string;
  /** Hidden statements only appear once a press reveals them. */
  hidden?: boolean;
  /** What the witness says when pressed. */
  press: SLine[];
  /** Effects of pressing (for example giveEvidence). Applied every press; giving evidence twice is harmless. */
  pressEffects?: Effect[];
  /** Pressing reveals this hidden statement, inserted straight after this one. */
  reveals?: string;
  /** The evidence that breaks this statement, and what is said when it does. */
  contradiction?: { evidence: string | string[]; lines: SLine[]; effects?: Effect[] };
}

export interface Round { id: string; title: string; intro?: SLine[]; statements: Statement[] }

export interface ShowdownDef {
  id: string;
  title: string;
  draft?: boolean;
  /** tide_moot (Wardens), tribunal (Inkquisition) or arbitration (Charter). Sets the banner and colours. */
  setting: 'tide_moot' | 'tribunal' | 'arbitration';
  location: string;
  weather?: string;
  witness: string;
  /** Who presides (speaks the rules). Optional. */
  judge?: string;
  composure?: number;
  intro: SLine[];
  rounds: Round[];
  /** Reactions to a wrong presentation, used in turn. */
  wrong: SLine[][];
  win: { lines: SLine[]; effects?: Effect[] };
  lose: { lines: SLine[]; effects?: Effect[] };
}
