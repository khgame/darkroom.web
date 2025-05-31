import { knowledgeSource, routeStart } from "../src/game/exploration.ts";
import { JUNK } from "../src/game/rpg-content.ts";
import { ALL_QUESTS as QUESTS } from "../src/game/return-stories.ts";
import { TRAIL, trailChoice } from "../src/game/campaign.ts";
import { actionReason, createGame, tick, act } from "../src/game/engine.ts";
import {
  BUILDINGS,
  GATHER,
  INCIDENTS,
  RECIPES,
  TECHNOLOGIES,
  ZONES,
} from "../src/game/content.ts";
export const ROUTE = [
  ["build", "shelter"],
  ["build", "workbench"],
  ["research", "tools"],
  ["research", "waterworks"],
  ["build", "collector"],
  ["research", "harvesting"],
  ["research", "agriculture"],
  ["build", "garden"],
  ["research", "logging"],
  ["build", "woodcutter"],
  ["research", "masonry"],
  ["research", "smelting"],
  ["build", "kiln"],
  ["research", "cartography"],
  ["build", "library"],
  ["explore", "ruins"],
  ["research", "medicine"],
  ["build", "infirmary"],
  ["research", "gears"],
  ["research", "automation"],
  ["research", "astronomy"],
  ["explore", "observatory"],
  ["research", "wards"],
  ["build", "ward"],
  ["research", "resonance"],
  ["explore", "rift"],
  ["build", "beacon"],
  ["ritual"],
];
export function routeStep(s, route = ROUTE) {
  return route.find(([type, id]) =>
    type === "build"
      ? !s.buildings[id]
      : type === "research"
        ? !s.technologies.includes(id)
        : type === "explore"
          ? !s.discoveries[id]
          : type === "revisit"
            ? !s.returnVisits.includes(id)
            : type === "trail"
              ? !s.campaign.choices[id]
              : type === "continue"
                ? s.status === "won" && s.campaign.completedAt === null
                : type === "quest"
                  ? !s.quests[id]
                  : !s.ending,
  );
}
export function decide(s, route = ROUTE) {
  if (s.status === "ready") return { type: "start" };
  if (
    s.status === "won" &&
    route.some(([type]) => type === "trail") &&
    s.campaign.completedAt === null
  )
    return { type: "continue" };
  if (s.status !== "playing") return null;
  if (s.event) {
    const choices = INCIDENTS.find((e) => e.id === s.event).choices;
    const preferred = { type: "choose", index: 1 };
    if (!actionReason(s, preferred)) return preferred;
    const index = choices.findIndex((_, i) => !actionReason(s, { type: "choose", index: i }));
    return index < 0 ? null : { type: "choose", index };
  }
  if (!s.lit) return { type: "fire" };
  if (s.hunger < 55 && !actionReason(s, { type: "eat" }))
    return { type: "eat" };
  if (s.thirst < 55 && !actionReason(s, { type: "drink" }))
    return { type: "drink" };
  if ((s.health < 78 || s.sanity < 70) && !actionReason(s, { type: "rest" }))
    return { type: "rest" };
  if (s.fire < 75 && !actionReason(s, { type: "fire" }))
    return { type: "fire" };
  const step = routeStep(s, route);
  function resource(id, needed, depth = 0) {
    if (depth > 12) return null;
    if (s.resources[id] >= needed) return null;
    if (id === "scrap" || id === "circuit") {
      const junk = JUNK.find(
        (j) =>
          s.junk[j.id] &&
          j.salvage[id] &&
          !actionReason(s, { type: "dismantle", id: j.id }),
      );
      if (junk) return { type: "dismantle", id: junk.id };
      return attempt(
        {
          type: "scavenge",
          id: s.technologies.includes("cartography") ? "ruins" : "river",
        },
        depth + 1,
      );
    }
    if (id === "charge") {
      if (!s.buildings.generator)
        return attempt({ type: "build", id: "generator" }, depth + 1);
      if (s.resources.wood < 3) return resource("wood", 10, depth + 1);
      return null;
    }
    if (id === "knowledge")
      return attempt({ type: "explore", id: knowledgeSource(s).id }, depth + 1);
    if (id === "gear") return attempt({ type: "craft", id: "gear" }, depth + 1);
    if (id === "crystal")
      return attempt(
        {
          type: "explore",
          id: s.technologies.includes("astronomy") ? "observatory" : "ruins",
        },
        depth + 1,
      );
    if (id === "metal") {
      if (!s.buildings.kiln)
        return attempt({ type: "build", id: "kiln" }, depth + 1);
      if (s.resources.ore < 5) return resource("ore", 10, depth + 1);
      if (s.resources.wood < 5) return resource("wood", 10, depth + 1);
      return null;
    }
    if (GATHER[id]) {
      if (GATHER[id].need && !s.technologies.includes(GATHER[id].need))
        return attempt({ type: "research", id: GATHER[id].need }, depth + 1);
      const action = { type: "gather", id };
      return !actionReason(s, action) ? action : null;
    }
    return null;
  }
  function attempt(action, depth = 0) {
    if (depth > 12 || s.task) return null;
    if (!actionReason(s, action)) return action;
    if (action.type === "ritual")
      return !actionReason(s, { type: "rest" }) ? { type: "rest" } : null;
    if (action.type === "explore" || action.type === "scavenge") {
      const zone = ZONES.find((z) => z.id === action.id);
      const start = routeStart(s, zone);
      if (start !== zone || (action.type === "scavenge" && !s.discoveries[zone.id]))
        return attempt({type:"explore",id:start.id},depth+1);
    }
    if (action.type === "scavenge") {
      const item = JUNK.find(
        (j) =>
          s.junk[j.id] && !actionReason(s, { type: "dismantle", id: j.id }),
      );
      if (item) return { type: "dismantle", id: item.id };
      if (!s.technologies.includes("salvage"))
        return attempt({ type: "research", id: "salvage" }, depth + 1);
      for (const id of ["food", "water"])
        if (s.resources[id] < 1) return resource(id, 1, depth + 1);
      return null;
    }
    const list =
      action.type === "quest"
        ? QUESTS.flatMap((q) =>
            q.id === action.id
              ? q.choices.map((c) => ({ ...c, id: q.id }))
              : [],
          )
        : action.type === "build"
          ? BUILDINGS
          : action.type === "research"
            ? TECHNOLOGIES
            : action.type === "explore"
              ? ZONES
              : RECIPES;
    const def =
      action.type === "trail"
        ? trailChoice(
            s,
            TRAIL.find((t) => t.id === action.id),
            action.choice,
          )
        : action.type === "quest"
          ? QUESTS.find((q) => q.id === action.id)?.choices.find(
              (c) => c.id === action.choice,
            )
          : list.find((d) => d.id === action.id);
    if (!def) return null;
    if (
      (action.type === "research" || action.type === "craft") &&
      !s.buildings.workbench
    )
      return attempt({ type: "build", id: "workbench" }, depth + 1);
    for (const need of def.requires || [])
      if (!s.technologies.includes(need))
        return attempt({ type: "research", id: need }, depth + 1);
    for (const [id, n] of Object.entries(def.cost))
      if (s.resources[id] < n) {
        const result = resource(id, n, depth + 1);
        if (result) return result;
      }
    return null;
  }
  if (step && !s.task) {
    const action = attempt({
      type: step[0] === "revisit" ? "explore" : step[0],
      ...(step[1] ? { id: step[1] } : {}),
      ...(["quest", "trail"].includes(step[0]) ? { choice: step[2] } : {}),
    });
    if (action) return action;
  }
  // Stock supplies while a timed action or production is running.
  for (const [id, target] of [
    ["food", 14],
    ["water", 18],
    ["wood", 60],
    ["stone", 50],
    ["fiber", 25],
    ["ore", s.buildings.kiln ? 45 : 0],
  ]) {
    if (
      s.resources[id] < target &&
      GATHER[id] &&
      (!GATHER[id].need || s.technologies.includes(GATHER[id].need))
    ) {
      const action = { type: "gather", id };
      if (!actionReason(s, action)) return action;
    }
  }
  return null;
}
export function simulate(
  seed = 1,
  limit = 2400,
  attributes = [],
  route = ROUTE,
) {
  const s = createGame(undefined, seed);
  for (const id of attributes) act(s, { type: "upgrade", id });
  const phases = [];
  let actions = 0;
  for (
    let wall = 0;
    wall < limit &&
    s.status !== "dead" &&
    !(
      s.status === "won" &&
      (!route.some(([type]) => type === "trail") ||
        s.campaign.completedAt !== null)
    );
    wall++
  ) {
    const before = routeStep(s, route)?.join(":");
    const action = decide(s, route);
    if (action) {
      act(s, action);
      actions++;
    }
    tick(s, 1);
    const after = routeStep(s, route)?.join(":");
    if (before !== after) phases.push({ at: s.seconds, completed: before });
  }
  return { state: s, actions, phases };
}
if (process.argv[1]?.split("/").at(-1) === "playthrough.mjs") {
  for (const seed of [1, 2, 3, 19]) {
    const result = simulate(seed);
    console.log(
      JSON.stringify({
        seed,
        status: result.state.status,
        seconds: result.state.seconds,
        actions: result.actions,
        next: routeStep(result.state),
        resources: result.state.resources,
        phases: result.phases,
      }),
    );
  }
}
