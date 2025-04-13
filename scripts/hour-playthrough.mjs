import { RPG_ROUTE, RPG_ATTRIBUTES } from "./rpg-playthrough.mjs";
import { TRAIL } from "../src/game/campaign.ts";
import { decide, simulate } from "./playthrough.mjs";
export const hourRoute = (choices = {}) => [
  ...RPG_ROUTE,
  ["continue"],
  ...TRAIL.map((s) => ["trail", s.id, choices[s.id] || s.choices[0].id]),
];
export const HOUR_ROUTE = hourRoute();
export const decideHour = (s) => decide(s, HOUR_ROUTE);
export { RPG_ATTRIBUTES as HOUR_ATTRIBUTES };
if (process.argv[1]?.endsWith("hour-playthrough.mjs"))
  for (let seed = 1; seed <= 12; seed++) {
    const r = simulate(seed, 5400, RPG_ATTRIBUTES, HOUR_ROUTE);
    console.log(
      JSON.stringify({
        seed,
        status: r.state.status,
        seconds: r.state.seconds,
        step: r.state.campaign.step,
        ending: r.state.ending,
        actions: r.actions,
        last: r.phases.at(-1),
      }),
    );
  }
