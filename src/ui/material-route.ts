import { knowledgeSource, landmarks, routeStart } from "../game/exploration.ts";
import { GATHER } from "../game/content.ts";
import { JUNK } from "../game/rpg-content.ts";
import type { Resource } from "../game/model.ts";

export function resourceDestination(
  s: {
    technologies: string[];
    discoveries: Record<string, number>;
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
        : [
            "explore",
            `explore:${s.discoveries.ruins ? "ruins" : s.discoveries.river ? "river" : "forest"}`,
          ];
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
  if (id === "seal") {
    const target = landmarks.find((z) => !s.discoveries[z.id]);
    return target
      ? ["explore", `explore:${target.id}`]
      : ["camp", "build:beacon"];
  }
  if (id === "crystal")
    return ["explore", `explore:${routeStart(s, landmarks[0]).id}`];
  return ["explore", `explore:${knowledgeSource(s).id}`];
}
