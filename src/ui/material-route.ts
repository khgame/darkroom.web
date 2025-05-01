import { GATHER } from "../game/content.ts";
import { JUNK } from "../game/rpg-content.ts";
import type { Resource } from "../game/model.ts";

export function resourceDestination(
  s: {
    technologies: string[];
    junk: Record<string, number>;
  },
  id: Resource,
): [string, string] {
  const gather = GATHER[id];
  if (gather)
    return gather.need && !s.technologies.includes(gather.need)
      ? ["research", `research:${gather.need}`]
      : ["camp", `gather:${id}`];
  if (["scrap", "circuit"].includes(id))
    return !s.technologies.includes("salvage")
      ? ["research", "research:salvage"]
      : JUNK.some((j) => s.junk[j.id] && j.salvage[id])
        ? ["camp", "salvage"]
        : ["explore", "explore:forest"];
  if (id === "metal")
    return s.technologies.includes("smelting")
      ? ["camp", "build:kiln"]
      : ["research", "research:smelting"];
  if (id === "charge")
    return s.technologies.includes("electronics")
      ? ["camp", "build:generator"]
      : ["research", "research:electronics"];
  if (id === "gear")
    return s.technologies.includes("gears")
      ? ["camp", "craft:gear"]
      : ["research", "research:gears"];
  if (id === "crystal" || id === "seal") return s.technologies.includes("cartography")
    ? ["explore", "explore:ruins"] : ["research", "research:cartography"];
  return ["explore", "explore:forest"];
}
