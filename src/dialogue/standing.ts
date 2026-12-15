import type { Tier } from './types';

/** Which tier a standing value falls in. Example: +45 -> Trusted. */
export function tierOf(value: number, tiers: Tier[]): Tier {
  for (const t of tiers) if (value >= t.min && value <= t.max) return t;
  return value < 0 ? tiers[0] : tiers[tiers.length - 1];
}

/**
 * Defection gate (section 5): a key evidence item, standing of at least Trusted (+40)
 * with the target faction, and a specific story flag. All three, or no scene.
 */
export function canDefect(s: { evidence: string[]; standing: Record<string, number>; flags: Record<string, boolean> },
  gate: { evidence: string; faction: string; minStanding: number; flag: string }): boolean {
  return s.evidence.includes(gate.evidence) && (s.standing[gate.faction] ?? 0) >= gate.minStanding && !!s.flags[gate.flag];
}
