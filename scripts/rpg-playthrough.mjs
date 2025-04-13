import { ROUTE, decide, simulate } from "./playthrough.mjs";
export const RPG_ROUTE = ROUTE.flatMap((step) => {
  const key = step.join(":");
  if (key === "research:tools")
    return [
      step,
      ["research", "salvage"],
      ["explore", "river"],
      ["quest", "river-help", "unite"],
      ["build", "recycler"],
    ];
  if (key === "explore:ruins") return [step, ["quest", "memory", "restore"]];
  if (key === "research:gears")
    return [
      step,
      ["research", "electronics"],
      ["build", "generator"],
      ["build", "radio"],
      ["quest", "settlement", "network"],
    ];
  return [step];
});
export const RPG_ATTRIBUTES = [
  "charisma",
  "charisma",
  "charisma",
  "intelligence",
  "intelligence",
  "endurance",
  "endurance",
];
export const decideRpg = (s) => decide(s, RPG_ROUTE);
if (process.argv[1]?.endsWith("rpg-playthrough.mjs"))
  for (let seed = 1; seed <= 12; seed++) {
    const result = simulate(seed, 3600, RPG_ATTRIBUTES, RPG_ROUTE);
    console.log(
      JSON.stringify({
        seed,
        status: result.state.status,
        time: result.state.seconds,
        quests: result.state.quests,
        buildings: result.state.buildings,
        next: result.phases.at(-1),
      }),
    );
  }
