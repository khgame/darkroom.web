import { upgradeReady } from "./settlement.ts";
import { BUILDINGS, GATHER, requirementsMet } from "./content.ts";
import type { GameState, PlannerPolicy, Resource } from "./model.ts";

export const INITIAL_POLICY: PlannerPolicy = { mode: "ordered", reserve: 0 };
export function policyName(p: PlannerPolicy): string {
  return `${p.mode === "adaptive" ? "穿插采集" : "逐项备料"}${p.reserve ? ` · 留${p.reserve}份饭水` : ""}`;
}
export function materialNeeds(s: GameState, id: string) {
  const b = BUILDINGS.find((b) => b.id === id);
  return Object.entries(b?.cost || {}).map(([key, required]) => {
    const resource = key as Resource;
    const gather = GATHER[resource];
    return {
      resource,
      required: required!,
      stock: Math.floor(s.resources[resource] + 0.000001),
      missing: Math.max(
        0,
        Math.ceil(required! - s.resources[resource] - 0.000001),
      ),
      gatherable:
        !!gather && (!gather.need || s.technologies.includes(gather.need)),
    };
  });
}
export function blueprintReady(s: GameState, id: string): boolean {
  return materialNeeds(s, id).every((m) => !m.missing);
}
export function blueprintAvailable(s: GameState, id: string): boolean {
  const b = BUILDINGS.find((b) => b.id === id);
  return (
    !!b &&
    s.lit &&
    upgradeReady(s, b) &&
    requirementsMet(s.technologies, b.requires) &&
    (s.buildings[id] || 0) < b.max
  );
}
// One ordinary gather per second. Adaptive policies use another ready resource
// while the first is cooling down; stock buffers never grant free supplies.
export function nextMaterial(
  s: GameState,
  id: string,
  policy: PlannerPolicy,
): Resource | null {
  const targets = materialNeeds(s, id)
    .filter((m) => m.missing && m.gatherable)
    .map((m) => m.resource);
  if (policy.reserve) {
    for (const resource of ["water", "food"] as const)
      if (
        s.resources[resource] + 0.000001 < policy.reserve &&
        !targets.includes(resource)
      )
        targets.unshift(resource);
  }
  const available = (resource: Resource) =>
    (s.cooldowns[resource] || 0) <= s.seconds;
  return policy.mode === "adaptive"
    ? targets.find(available) || null
    : targets[0] && available(targets[0])
      ? targets[0]
      : null;
}
export function policyCandidates(current: PlannerPolicy): PlannerPolicy[] {
  // Each accepted policy becomes the next search's starting point.
  return [
    { ...current, mode: "adaptive" as const },
    { ...current, reserve: Math.min(12, current.reserve + 4) },
    {
      ...current,
      mode: "adaptive" as const,
      reserve: Math.min(12, current.reserve + 4),
    },
    { ...current, reserve: Math.max(0, current.reserve - 4) },
  ].filter(
    (p, i, all) =>
      JSON.stringify(p) !== JSON.stringify(current) &&
      all.findIndex((q) => JSON.stringify(q) === JSON.stringify(p)) === i,
  );
}
