import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  act,
  tick,
  CAPS,
  actionReason,
  gatherInterval,
  production,
  exploreRisk,
  exploreSeconds,
  questAvailable,
} from "../src/game/engine.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { RETURN_STORIES, returnStoryText } from "../src/game/return-stories.ts";
import { commandAction } from "../src/game/commands.ts";
import { packWeight, packCapacity } from "../src/game/character.ts";
import { revisitRun, arrangedJourney } from "../scripts/return-playthrough.mjs";

function camp() {
  const s = createGame(undefined, 18);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.buildings = { shelter: 1, workbench: 1 };
  s.nextEvent = 100000;
  return s;
}
test("finite gathering uses ordinary cooldown and consumption, survives pause and finishes without continuing", () => {
  const s = camp(),
    before = s.resources.wood;
  act(s, { type: "gather-plan", id: "wood", target: before + 8 });
  assert.equal(s.resources.wood, before);
  tick(s, 1);
  assert.equal(s.resources.wood, before + 4);
  const interval = gatherInterval(s, "wood");
  const pause = parseSave(serializeSave({ ...s, status: "paused" })).state;
  tick(pause, 100);
  assert.equal(pause.resources.wood, s.resources.wood);
  assert.equal(pause.seconds, s.seconds);
  act(pause, { type: "resume" });
  tick(pause, interval - 1);
  assert.equal(pause.resources.wood, before + 4);
  tick(pause, 1);
  assert.equal(pause.resources.wood, before + 8);
  assert.equal(pause.gathering, null);
  const food = pause.hunger;
  tick(pause, 30);
  assert.equal(pause.resources.wood, before + 8);
  assert(pause.hunger < food);
});
test("residents keep their jobs after personal gathering reaches its target", () => {
  const s = camp();
  s.town.population = 2;
  act(s, { type: "assign", job: "stone", count: 1 });
  act(s, { type: "gather-plan", id: "wood", target: s.resources.wood + 4 });
  tick(s, 1);
  assert.equal(s.gathering, null);
  const wood = s.resources.wood;
  tick(s, 59);
  assert.equal(s.town.jobs.stone, 1);
  assert.ok(Math.abs(s.resources.stone - 4) < 1e-6);
  assert.equal(s.resources.wood, wood);
});
test("events freeze both camp arrangements, stop works while paused, and replacement never resets cooldown", () => {
  const s = camp();
  s.campCare = true;
  s.hunger = 40;
  s.resources.food = 12;
  act(s, { type: "gather-plan", id: "wood", target: 30 });
  s.event = "whisper";
  const before = structuredClone(s);
  tick(s, 50);
  assert.deepEqual(s, before);
  s.event = null;
  tick(s, 1);
  const cooldown = s.cooldowns.wood;
  act(s, { type: "gather-plan", id: "stone", target: 20 });
  act(s, { type: "gather-plan", id: "wood", target: 25 });
  tick(s, 1);
  assert.equal(s.cooldowns.wood, cooldown);
  act(s, { type: "pause" });
  act(s, { type: "stop-gathering" });
  assert.equal(s.gathering, null);
});
test("camp care is opt-in, consumes existing supplies and protects eight whole portions", () => {
  const s = camp();
  s.hunger = 40;
  s.thirst = 40;
  s.resources.food = 9;
  s.resources.water = 9;
  tick(s, 1);
  assert.equal(s.resources.food, 9);
  act(s, { type: "care", enabled: true });
  tick(s, 1);
  assert.equal(s.resources.food, 8);
  assert.equal(s.resources.water, 8);
  assert(s.hunger > 60);
  assert(s.thirst > 60);
  s.hunger = 10;
  s.thirst = 10;
  tick(s, 1);
  assert.equal(s.resources.food, 8);
  assert.equal(s.resources.water, 8);
  act(s, { type: "care", enabled: false });
  assert.equal(s.campCare, false);
});
test("gathering respects actual storage, unavailable resources and technological gates", () => {
  const s = camp();
  s.resources.wood = CAPS.wood - 1;
  act(s, { type: "gather-plan", id: "wood", target: CAPS.wood });
  tick(s, 1);
  assert.equal(s.resources.wood, CAPS.wood);
  assert.equal(s.gathering, null);
  for (const action of [
    { type: "gather-plan", id: "wood", target: CAPS.wood + 1 },
    { type: "gather-plan", id: "ore", target: 10 },
    { type: "gather-plan", id: "charge", target: 10 },
    { type: "gather-plan", id: "stone", target: 1.5 },
  ])
    assert(actionReason(s, action));
  s.buildings.shelter = 0;
  assert(actionReason(s, { type: "care", enabled: true }));
});
test("old saves migrate with no automated behavior, invalid orders and fabricated return visits fail atomically", () => {
  const s = camp();
  delete s.gathering;
  delete s.campCare;
  delete s.returnVisits;
  const valid = parseSave(serializeSave(s)).state;
  assert.equal(valid.gathering, null);
  assert.equal(valid.campCare, false);
  assert.deepEqual(valid.returnVisits, []);
  for (const change of [
    (s) => (s.campCare = "yes"),
    (s) => (s.gathering = { id: "charge", target: 10 }),
    (s) => (s.gathering = { id: "wood", target: 1.2 }),
    (s) => (s.returnVisits = ["river"]),
    (s) => (s.quests["bridge-watch"] = "keepers"),
  ]) {
    const bad = structuredClone(valid);
    change(bad);
    assert.throws(() => parseSave(serializeSave(bad)));
  }
});
test("new commands preserve explicit finite targets and reject invented choices", () => {
  assert.deepEqual(commandAction("备料 木材 30"), {
    type: "gather-plan",
    id: "wood",
    target: 30,
  });
  assert.deepEqual(commandAction("care off"), { type: "care", enabled: false });
  assert.deepEqual(commandAction("停止自动采集"), commandAction("停止采集"));
  assert.deepEqual(commandAction("开启自动补给"), commandAction("care on"));
  assert.deepEqual(commandAction("关闭自动补给"), commandAction("care off"));
  assert.deepEqual(commandAction("quest bridge-watch ferry"), {
    type: "quest",
    id: "bridge-watch",
    choice: "ferry",
  });
  assert.equal(commandAction("batch wood Infinity"), null);
  assert.equal(commandAction("quest bridge-watch forged"), null);
});
test("six return outcomes are reached through natural resources, completed visits and exclusive saved choices", () => {
  for (const choices of [
    {},
    { "bridge-watch": "ferry", "town-table": "repair", "night-path": "chart" },
  ])
    for (const seed of [1, 7, 12]) {
      const r = revisitRun(seed, choices);
      assert.equal(r.state.status, "playing");
      assert.equal(r.state.returnVisits.length, 3);
      for (const q of RETURN_STORIES) {
        assert.equal(r.state.quests[q.id], choices[q.id] || q.choices[0].id);
        assert.equal(questAvailable(r.state, q.id), false);
        const before = structuredClone(r.state.resources);
        act(r.state, { type: "quest", id: q.id, choice: q.choices[1].id });
        assert.deepEqual(r.state.resources, before);
      }
      assert.deepEqual(parseSave(serializeSave(r.state)).state, r.state);
    }
});
test("return stories need the second ending and an actual completed new expedition, not an old visit", () => {
  const s = camp();
  s.discoveries.river = 20;
  assert.equal(questAvailable(s, "bridge-watch"), false);
  const r = revisitRun(1).state;
  delete r.quests["bridge-watch"];
  r.returnVisits = r.returnVisits.filter((z) => z !== "river");
  assert.equal(questAvailable(r, "bridge-watch"), false);
  act(r, { type: "explore", id: "river" });
  tick(r, r.task.total - 1);
  assert.equal(questAvailable(r, "bridge-watch"), false);
  tick(r, 1);
  assert.equal(questAvailable(r, "bridge-watch"), true);
});
test("world consequences change real rates and displayed risk and durations, while sharing scarce fuel safely", () => {
  const s = camp();
  s.buildings = { collector: 1, library: 1, generator: 1 };
  s.resources.wood = 10;
  s.resources.charge = 0;
  const base = production(s),
    risk = exploreRisk(s, "river"),
    duration = exploreSeconds(s, "river");
  s.quests = {
    "bridge-watch": "keepers",
    "town-table": "archive",
    "night-path": "lamps",
  };
  assert.equal(production(s).water, base.water * 1.2);
  assert.equal(production(s).knowledge, base.knowledge * 1.25);
  assert.equal(exploreRisk(s, "river").damage, risk.damage * 0.75);
  assert.equal(exploreRisk(s, "river").sanity, risk.sanity * 0.75);
  s.quests["night-path"] = "chart";
  assert.equal(exploreSeconds(s, "river"), Math.ceil(duration * 0.85));
  s.quests["town-table"] = "repair";
  assert.equal(production(s).wood, -0.75);
  assert.equal(production(s).charge, 3);
  s.buildings.kiln = 1;
  s.resources.wood = 0.01;
  s.resources.ore = 30;
  tick(s, 1);
  assert.equal(s.resources.wood, 0);
  assert(s.resources.metal <= 0.0100001);
  assert(s.resources.charge < 1e-8);
});
test("return dialogue reflects the original bridge, ledger and supply decisions without inventing confessions", () => {
  const s = camp();
  s.campaign.choices = { bridge: "rope", ledger: "mercy", power: "ridge" };
  assert.match(returnStoryText(s, "bridge-watch"), /只能让一个人/);
  assert.match(returnStoryText(s, "town-table"), /没有被拿到众人/);
  assert.match(returnStoryText(s, "night-path"), /下游仍要/);
  s.campaign.choices = { bridge: "shared", ledger: "truth", power: "share" };
  assert.match(returnStoryText(s, "bridge-watch"), /木桥还在/);
  assert.match(returnStoryText(s, "town-table"), /读过/);
  assert.match(returnStoryText(s, "night-path"), /两条旧线/);
});
test("arranged fresh journeys retain the one-hour rules while reducing repeated player instructions", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = arrangedJourney(seed);
    assert.equal(r.state.status, "won", `seed ${seed}`);
    assert.equal(r.state.campaign.step, 28);
    assert(
      r.state.seconds >= 3300 && r.state.seconds <= 4500,
      `seed ${seed}: ${r.state.seconds}`,
    );
    assert(r.actions < 320, `seed ${seed}: ${r.actions}`);
    assert.deepEqual(parseSave(serializeSave(r.state)).state, r.state);
  }
});
test("the ferry adds one real search item, honours weight limits and never changes the search duration", () => {
  const base = camp();
  base.technologies = ["salvage"];
  base.discoveries.river = 1;
  base.resources.food = 10;
  base.resources.water = 10;
  const ferry = structuredClone(base);
  ferry.quests["bridge-watch"] = "ferry";
  for (const s of [base, ferry]) {
    act(s, { type: "scavenge", id: "river" });
    assert.equal(s.task.total, 22);
    tick(s, 22);
  }
  const count = (s) => Object.values(s.junk).reduce((n, x) => n + x, 0);
  assert.equal(count(ferry), count(base) + 1);
  const full = camp();
  full.technologies = ["salvage"];
  full.discoveries.river = 1;
  full.quests["bridge-watch"] = "ferry";
  full.junk = { radio: 7 };
  full.resources.food = 10;
  full.resources.water = 10;
  act(full, { type: "scavenge", id: "river" });
  tick(full, 22);
  assert(packWeight(full) <= packCapacity(full));
  const blocked = camp();
  blocked.technologies = ["salvage"];
  blocked.discoveries.river = 1;
  blocked.junk = { radio: 8 };
  blocked.quests["bridge-watch"] = "ferry";
  assert.match(
    actionReason(blocked, { type: "scavenge", id: "river" }),
    /背包/,
  );
});
