// Grain-coarsening temperature per material: ~35 °C above the steel's proper
// austenitising temperature (where its pinning carbides start to dissolve).
import { recommendHeatTreat } from "./properties.js";

const cache = new Map<string, number>();
export function coarseningC(materialId: string): number {
  let v = cache.get(materialId);
  if (v === undefined) {
    const r = recommendHeatTreat(materialId);
    // Plain carbon steels coarsen around 930 °C; alloy steels just above their own hardening heat.
    v = Math.max((r.austenitizeC || 900) + 35, 930);
    cache.set(materialId, v);
  }
  return v;
}
