import {
  act,
  actionReason,
  tick,
  createGame,
  CAPS,
} from "../src/game/engine.ts";
import { RETURN_STORIES } from "../src/game/return-stories.ts";
import { simulate, decide } from "./playthrough.mjs";
import { HOUR_ATTRIBUTES, HOUR_ROUTE } from "./hour-playthrough.mjs";

export function revisitRoute(choices = {}) {
  return RETURN_STORIES.flatMap((q) => [
    ["revisit", q.zone],
    ["quest", q.id, choices[q.id] || q.choices[0].id],
  ]);
}
// Starts with the completed natural route, never supplies materials or alters clocks.
export function revisitRun(seed = 1, choices = {}, arrange = true) {
  const base = simulate(seed, 5400, HOUR_ATTRIBUTES, HOUR_ROUTE);
  const state = base.state,
    start = state.seconds;
  const route = revisitRoute(choices);
  let actions = 0,
    gatherOrders = 0;
  act(state, { type: "continue" });
  act(state, { type: "care", enabled: true });
  for (
    let second = 0;
    second < 1200 &&
    RETURN_STORIES.some((q) => !state.quests[q.id]) &&
    state.status !== "dead";
    second++
  ) {
    let action = decide(state, route);
    if (arrange && action?.type === "gather" && state.buildings.workbench) {
      if (state.gathering) action = null;
      else {
        // A finite inventory goal. The engine alone performs the repeated gathering.
        const desired = Math.min(
          CAPS[action.id],
          Math.ceil(state.resources[action.id]) + 12,
        );
        action = { type: "gather-plan", id: action.id, target: desired };
        if (!actionReason(state, action)) gatherOrders++;
      }
    }
    if (action && !actionReason(state, action)) {
      act(state, action);
      actions++;
    }
    tick(state, 1);
  }
  return { state, seconds: state.seconds - start, actions, gatherOrders };
}
export function arrangedJourney(seed = 1) {
  const state = createGame(undefined, seed);
  for (const id of HOUR_ATTRIBUTES) act(state, { type: "upgrade", id });
  let actions = 0,
    orders = 0;
  for (
    let wall = 0;
    wall < 5400 &&
    state.status !== "dead" &&
    state.campaign.completedAt === null;
    wall++
  ) {
    let action = decide(state, HOUR_ROUTE);
    if (
      state.status === "playing" &&
      !state.event &&
      state.buildings.shelter &&
      !state.campCare
    )
      action = { type: "care", enabled: true };
    else if (action?.type === "gather" && state.buildings.workbench) {
      if (state.gathering) action = null;
      else {
        action = {
          type: "gather-plan",
          id: action.id,
          target: Math.min(
            CAPS[action.id],
            Math.ceil(state.resources[action.id]) + 12,
          ),
        };
        orders++;
      }
    }
    if (action && !actionReason(state, action)) {
      act(state, action);
      actions++;
    }
    tick(state, 1);
  }
  return { state, actions, orders };
}
if (process.argv[1]?.split("/").at(-1) === "return-playthrough.mjs") {
  if (process.argv.includes("--arranged")) {
    for (let seed = 1; seed <= 12; seed++) {
      const manual = simulate(seed, 5400, HOUR_ATTRIBUTES, HOUR_ROUTE);
      const arranged = arrangedJourney(seed);
      console.log(
        JSON.stringify({
          seed,
          manual: { seconds: manual.state.seconds, actions: manual.actions },
          arranged: {
            seconds: arranged.state.seconds,
            actions: arranged.actions,
            orders: arranged.orders,
            status: arranged.state.status,
          },
          reduction: 1 - arranged.actions / manual.actions,
        }),
      );
    }
  } else {
    for (const seed of [1, 7, 12])
      for (const choices of [
        {},
        {
          "bridge-watch": "ferry",
          "town-table": "repair",
          "night-path": "chart",
        },
      ]) {
        const r = revisitRun(seed, choices);
        console.log(
          JSON.stringify({
            seed,
            choices,
            seconds: r.seconds,
            actions: r.actions,
            gatherOrders: r.gatherOrders,
            health: r.state.health,
            returnVisits: r.state.returnVisits,
            results: Object.fromEntries(
              RETURN_STORIES.map((q) => [q.id, r.state.quests[q.id] || null]),
            ),
          }),
        );
      }
  }
}
