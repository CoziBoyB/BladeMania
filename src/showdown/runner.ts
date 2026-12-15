/**
 * ShowdownRunner: the rules of a showdown, with no drawing. The showdown screen asks it
 * which statement is current, and tells it when the player presses or presents.
 */
import type { Effect } from '../dialogue/types';
import type { ShowdownDef, Statement, SLine, Round } from './types';

export type Outcome = 'won' | 'lost' | null;

export interface PresentResult {
  correct: boolean;
  /** What is said straight away: the contradiction lines, or a wrong-presentation reaction. */
  lines: SLine[];
  /** Lines for the next round's opening, if a round was just won and another follows. */
  nextRound?: Round;
  outcome: Outcome;
}

export class ShowdownRunner {
  round = 0;
  index = 0;
  composure: number;
  readonly maxComposure: number;
  outcome: Outcome = null;
  private revealed = new Set<string>();
  private wrongCount = 0;

  constructor(readonly def: ShowdownDef, private apply: (e: Effect) => void, private holds: (evidence: string) => boolean = () => true) {
    this.maxComposure = this.composure = def.composure ?? 5;
  }

  /** The round being played (the last one, once the showdown is over). */
  get roundDef(): Round { return this.def.rounds[Math.min(this.round, this.def.rounds.length - 1)]; }

  /** The statements the player can see in this round, in order. */
  statements(): Statement[] {
    const out: Statement[] = [];
    for (const st of this.roundDef.statements) {
      if (st.hidden && !this.revealed.has(st.id)) continue;
      out.push(st);
    }
    return out;
  }

  get current(): Statement { const s = this.statements(); return s[Math.min(this.index, s.length - 1)]; }

  /** Step forward; returns true when it wrapped back to the first statement. */
  next(): boolean { const n = this.statements().length; this.index = (this.index + 1) % n; return this.index === 0; }
  prev(): void { const n = this.statements().length; this.index = (this.index - 1 + n) % n; }

  press(): SLine[] {
    const st = this.current;
    for (const e of st.pressEffects ?? []) this.apply(e);
    if (st.reveals && !this.revealed.has(st.reveals)) this.revealed.add(st.reveals);
    return st.press;
  }

  isRevealed(id: string): boolean { return this.revealed.has(id); }

  present(evidence: string): PresentResult {
    if (this.outcome) return { correct: false, lines: [], outcome: this.outcome };
    const st = this.current, c = st.contradiction;
    const want = c ? (Array.isArray(c.evidence) ? c.evidence : [c.evidence]) : [];
    if (c && want.includes(evidence) && this.holds(evidence)) {
      for (const e of c.effects ?? []) this.apply(e);
      this.round++;
      this.index = 0;
      if (this.round >= this.def.rounds.length) {
        this.outcome = 'won';
        for (const e of this.def.win.effects ?? []) this.apply(e);
        return { correct: true, lines: c.lines, outcome: 'won' };
      }
      return { correct: true, lines: c.lines, nextRound: this.roundDef, outcome: null };
    }
    this.composure = Math.max(0, this.composure - 1);
    const lines = this.def.wrong.length ? this.def.wrong[this.wrongCount++ % this.def.wrong.length] : [];
    if (this.composure === 0) {
      this.outcome = 'lost';
      for (const e of this.def.lose.effects ?? []) this.apply(e);
    }
    return { correct: false, lines, outcome: this.outcome };
  }
}
