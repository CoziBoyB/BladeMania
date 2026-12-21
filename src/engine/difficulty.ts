// Forge difficulty. One setting drives three things: how much the smith's own skill
// smooths over the physics (`skill`, used by every defect roll), how forgiving the
// hands-on steps are (`tolerance`, `speed`), and how much the forge tells you (`guides`,
// `readouts`). The metallurgy itself never changes: a bad quench is a bad quench.
export type DifficultyId = "apprentice" | "journeyman" | "master" | "legend";

export interface Difficulty {
  id: DifficultyId;
  name: string;
  blurb: string;
  /** 0..1 smith skill passed to createBillet / smelt. */
  skill: number;
  /** Width of the "good" band in the hands-on steps (1 = normal). */
  tolerance: number;
  /** How fast steel cools and moving targets move (1 = real time). */
  speed: number;
  /** Target zones drawn on the work. */
  guides: boolean;
  /** Exact numbers shown (°C, angle). Off = judge by colour and eye. */
  readouts: boolean;
  /** Can a step be done over before it's locked in? */
  redo: boolean;
  /** Multiplier on the maker's score. */
  reward: number;
}

export const DIFFICULTIES: Difficulty[] = [
  { id: "apprentice", name: "Apprentice", blurb: "Wide targets, slow cooling, every guide on. Steps can be redone.", skill: 0.9, tolerance: 1.6, speed: 0.6, guides: true, readouts: true, redo: true, reward: 1 },
  { id: "journeyman", name: "Journeyman", blurb: "Real cooling speed with guides and temperature readouts.", skill: 0.6, tolerance: 1, speed: 1, guides: true, readouts: true, redo: true, reward: 1.25 },
  { id: "master", name: "Master", blurb: "Tight targets and no guide zones. One go at each step.", skill: 0.35, tolerance: 0.65, speed: 1.15, guides: false, readouts: true, redo: false, reward: 1.6 },
  { id: "legend", name: "Legend", blurb: "No numbers at all: judge the heat by its colour, like the old smiths.", skill: 0.1, tolerance: 0.4, speed: 1.3, guides: false, readouts: false, redo: false, reward: 2 },
];

export const getDifficulty = (id: string): Difficulty => {
  const d = DIFFICULTIES.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown difficulty '${id}'`);
  return d;
};

/** Turns how far off the mark a hands-on step was (0 = perfect, 1 = one normal band out) into 0..1 quality. */
export function stepQuality(miss: number, difficulty: string): number {
  const x = Math.abs(miss) / getDifficulty(difficulty).tolerance;
  return x <= 0.35 ? 1 : Math.max(0, 1 - (x - 0.35) / 1.65);
}
