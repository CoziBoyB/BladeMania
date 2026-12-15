/**
 * DialogueRunner: walks through a scene's nodes, checks conditions and applies effects.
 * It knows nothing about drawing; the dialogue screen asks it what to show next.
 *
 * Example: node "a5" has three choices. The runner hides any whose "if" fails,
 * and when the player picks one it applies that choice's effects, then moves to its "next".
 */
import type { Cond, DNode, Effect, NextRule, Scene, Choice } from './types';
import { clampStanding, type GameState } from './state';

export interface RunnerHooks {
  /** Called for effects the runner can't handle itself (battles, showdowns, reactions, scene jumps). */
  onExternal?: (e: Effect) => void;
  /** Called when an effect unlocks something the player should hear about. */
  onNotice?: (text: string) => void;
  evidenceName?: (id: string) => string;
  /** Codex entries unlocked by evidence or flags, by id. */
  codexUnlocks?: (key: string) => string[];
  currentWeather?: () => string;
}

export function check(c: Cond | undefined, s: GameState, weather = ''): boolean {
  if (!c) return true;
  if (c.flag !== undefined && !s.flags[c.flag]) return false;
  if (c.notFlag !== undefined && s.flags[c.notFlag]) return false;
  if (c.evidence !== undefined && !s.evidence.includes(c.evidence)) return false;
  if (c.notEvidence !== undefined && s.evidence.includes(c.notEvidence)) return false;
  if (c.standing) {
    const v = s.standing[c.standing.faction] ?? 0;
    if (c.standing.min !== undefined && v < c.standing.min) return false;
    if (c.standing.max !== undefined && v > c.standing.max) return false;
  }
  if (c.weather !== undefined) {
    const list = Array.isArray(c.weather) ? c.weather : [c.weather];
    if (!list.includes(weather)) return false;
  }
  if (c.home !== undefined && s.home !== c.home) return false;
  if (c.all && !c.all.every((x) => check(x, s, weather))) return false;
  if (c.any && !c.any.some((x) => check(x, s, weather))) return false;
  if (c.not && check(c.not, s, weather)) return false;
  return true;
}

export class DialogueRunner {
  scene!: Scene;
  nodeId = '';
  ended = false;

  constructor(public state: GameState, private hooks: RunnerHooks = {}) {}

  get node(): DNode { return this.scene.nodes[this.nodeId]; }

  start(scene: Scene, nodeId?: string): void {
    this.scene = scene;
    this.ended = false;
    this.state.scene = scene.id;
    this.enter(nodeId ?? scene.start);
  }

  private weather(): string { return this.hooks.currentWeather?.() ?? ''; }

  private enter(id: string): void {
    if (!this.scene.nodes[id]) throw new Error(`Scene ${this.scene.id}: node "${id}" does not exist`);
    this.nodeId = id;
    this.state.node = id;
    for (const e of this.node.effects ?? []) this.apply(e);
  }

  /** Jump straight to a node in this scene (used when evidence is presented). */
  jump(id: string, effects: Effect[] = []): void {
    for (const e of effects) this.apply(e);
    if (!this.ended) this.enter(id);
  }

  visibleChoices(): Choice[] {
    return (this.node.choices ?? []).filter((c) => check(c.if, this.state, this.weather()));
  }

  /** Move on from a line with no choices. Returns false when the scene is over. */
  advance(): boolean {
    if (this.ended) return false;
    const n = this.node;
    if (n.choices && this.visibleChoices().length) throw new Error(`Scene ${this.scene.id}: node "${this.nodeId}" needs a choice`);
    const to = this.resolveNext(n.next);
    if (!to) { this.ended = true; return false; }
    this.enter(to);
    return !this.ended;
  }

  choose(index: number): boolean {
    const c = this.visibleChoices()[index];
    if (!c) throw new Error(`Scene ${this.scene.id}: no visible choice ${index} at node "${this.nodeId}"`);
    for (const e of c.effects ?? []) this.apply(e);
    if (this.ended) return false;
    if (!c.next) { this.ended = true; return false; }
    this.enter(c.next);
    return !this.ended;
  }

  resolveNext(rule: NextRule | undefined): string | null {
    if (!rule) return null;
    if (typeof rule === 'string') return rule;
    for (const r of rule) if (check(r.if, this.state, this.weather())) return r.to;
    return null;
  }

  apply(e: Effect): void {
    const s = this.state;
    if (e.setFlag) { s.flags[e.setFlag] = true; this.unlockFor(e.setFlag); }
    if (e.clearFlag) delete s.flags[e.clearFlag];
    if (e.giveEvidence && !s.evidence.includes(e.giveEvidence)) {
      s.evidence.push(e.giveEvidence);
      this.hooks.onNotice?.(`Evidence: ${this.hooks.evidenceName?.(e.giveEvidence) ?? e.giveEvidence}`);
      this.unlockFor('evidence:' + e.giveEvidence);
    }
    if (e.takeEvidence) s.evidence = s.evidence.filter((x) => x !== e.takeEvidence);
    if (e.standing) s.standing[e.standing.faction] = clampStanding((s.standing[e.standing.faction] ?? 0) + e.standing.delta);
    if (e.unlockDryText) this.unlockCodex(e.unlockDryText);
    if (e.unlockCodex) this.unlockCodex(e.unlockCodex);
    if (e.weather !== undefined) s.weather = e.weather;
    if (e.end) this.ended = true;
    if (e.goto || e.startBattle || e.startShowdown || e.weatherReaction || e.end) this.hooks.onExternal?.(e);
    if (e.goto) this.ended = true;
  }

  unlockCodex(id: string): void {
    if (this.state.codex.includes(id)) return;
    this.state.codex.push(id);
    this.hooks.onNotice?.('Dry Texts updated');
  }

  private unlockFor(key: string): void {
    for (const id of this.hooks.codexUnlocks?.(key) ?? []) this.unlockCodex(id);
  }
}
