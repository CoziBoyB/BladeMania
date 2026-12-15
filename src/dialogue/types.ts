/** The shapes of the data files in data/. WRITING_GUIDE.md explains each field. */

export type Cond = {
  flag?: string;              // true when this flag is set
  notFlag?: string;           // true when this flag is NOT set
  evidence?: string;          // true when the player holds this evidence
  notEvidence?: string;
  standing?: { faction: string; min?: number; max?: number };
  weather?: string | string[];
  home?: string;              // the player's starting faction
  all?: Cond[];
  any?: Cond[];
  not?: Cond;
};

export type Effect = {
  setFlag?: string;
  clearFlag?: string;
  giveEvidence?: string;
  takeEvidence?: string;
  standing?: { faction: string; delta: number };
  /** Unlock a Dry Texts entry by id. (unlockCodex is the old name, still accepted.) */
  unlockDryText?: string;
  unlockCodex?: string;
  weather?: string;
  weatherReaction?: 'lightning' | 'wave' | 'glare';
  goto?: string;              // jump to another scene file
  startShowdown?: string;
  startBattle?: string;
  end?: boolean;
};

export type NextRule = string | { if?: Cond; to: string }[];

export interface Choice { text: string; next?: string; if?: Cond; effects?: Effect[] }

export interface DNode {
  speaker: string;            // a character id, "narrator", or "captain"
  expr?: string;              // portrait row, e.g. neutral, smile, angry, shocked, nervous
  text: string;
  next?: NextRule;
  choices?: Choice[];
  effects?: Effect[];
  react?: 'lightning' | 'wave' | 'glare';  // force a weather reaction on this line
  quip?: boolean;             // always follow a reaction here with the speaker's quip
  weather?: string;           // change the weather when this line appears
  /** What happens when the player presents evidence on this line (Evidence -> Present). */
  present?: PresentRule[];
}

/** Presenting evidence during ordinary dialogue: the first rule whose evidence matches wins. */
export interface PresentRule { evidence: string | string[]; next: string; effects?: Effect[] }

export interface Scene {
  id: string; title: string; draft?: boolean; test?: boolean;
  location: string; weather?: string; noWeatherGags?: boolean;
  start: string; nodes: Record<string, DNode>;
}

export interface Tier { id: string; name: string; min: number; max: number }
