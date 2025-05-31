import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  actionReason,
  capacity,
  createGame,
  tick,
} from "../src/game/engine.ts";
import {
  actionWait,
  footsteps,
  lockedTab,
  possibilities,
} from "../src/game/experience.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { TRAIL } from "../src/game/campaign.ts";
const camp = () => {
  const s = createGame(undefined, 42);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.nextEvent = 10000;
  return s;
};
const entry = (s, id) => possibilities(s).find((p) => p.id === id);

test("unlock gates expose permanent possibilities, independent of stocks, busy tasks and pause", () => {
  const s = camp();
  assert.equal(lockedTab(s, "research"), "research");
  assert.equal(entry(s, "research").unlocked, false);
  assert.equal(entry(s, "gather:fiber").unlocked, false);
  assert.equal(entry(s, "explore:quarry").unlocked, false);
  s.buildings.workbench = 1;
  assert.equal(lockedTab(s, "research"), null);
  assert.equal(entry(s, "research:tools").unlocked, true);
  assert.equal(entry(s, "queue").unlocked, true);
  s.technologies.push("tools", "masonry", "waterworks");
  assert.equal(entry(s, "explore:quarry").unlocked, false);
  s.discoveries.forest = 1;
  for (const id of [
    "gather:fiber",
    "gather:ore",
    "build:collector",
    "explore:quarry",
  ])
    assert.equal(entry(s, id).unlocked, true, id);
  const unlocked = possibilities(s)
    .filter((p) => p.unlocked)
    .map((p) => p.id);
  s.status = "paused";
  s.resources.wood = 0;
  s.event = "whisper";
  s.task = { kind: "research", id: "smelting", remaining: 12, total: 25 };
  assert.deepEqual(
    possibilities(s)
      .filter((p) => p.unlocked)
      .map((p) => p.id),
    unlocked,
  );
});
test("workbench, salvage, medicine and chapter gates match actionable rules", () => {
  const s = camp();
  s.technologies = ["tools", "harvesting", "medicine", "salvage"];
  assert.equal(entry(s, "craft:medicine").unlocked, false);
  s.buildings.workbench = 1;
  assert.equal(entry(s, "craft:medicine").unlocked, true);
  assert.equal(entry(s, "salvage").unlocked, true);
  assert.equal(entry(s, "trail").unlocked, false);
  assert.equal(lockedTab(s, "trail"), "trail");
  s.ending = "归途";
  assert.equal(entry(s, "trail").unlocked, true);
  assert.equal(lockedTab(s, "trail"), null);
  assert.equal(entry(s, "returns").unlocked, false);
  s.campaign.step = TRAIL.length;
  assert.equal(entry(s, "returns").unlocked, true);
  assert.equal(entry(s, "returns").completed, false);
  s.quests = {
    "bridge-watch": "keepers",
    "town-table": "archive",
    "night-path": "lamps",
  };
  assert.equal(entry(s, "returns").completed, true);
  assert.equal(footsteps(s).filter((p) => p.done).length, 6);
});
test("gather progress keeps the captured duration when agility changes and freezes with time", () => {
  const s = camp(),
    a = { type: "gather", id: "wood" };
  act(s, a);
  assert.deepEqual(actionWait(s, a), {
    remaining: 7,
    total: 7,
    percent: 0,
    frozen: "",
    kind: "cooldown",
    label: "重新准备",
  });
  tick(s, 2);
  const progress = actionWait(s, a);
  s.character.attributes.agility = 10;
  assert.equal(actionWait(s, a).total, 7);
  assert.equal(actionWait(s, a).remaining, 5);
  assert.equal(actionWait(s, a).percent, progress.percent);
  act(s, { type: "pause" });
  tick(s, 60);
  assert.equal(actionWait(s, a).frozen, "已暂停");
  assert.equal(actionWait(s, a).remaining, 5);
  act(s, { type: "resume" });
  s.event = "whisper";
  tick(s, 60);
  assert.equal(actionWait(s, a).frozen, "待回应");
  assert.equal(actionWait(s, a).remaining, 5);
  act(s, { type: "choose", index: 2 });
  tick(s, 5);
  assert.equal(actionWait(s, a), null);
  assert.equal(actionReason(s, a), null);
});
test("only the committed task animates, never a different choice or a missing prerequisite", () => {
  const s = camp();
  assert.equal(actionWait(s, { type: "research", id: "tools" }), null);
  s.task = {
    kind: "trail",
    id: "road",
    choice: "repair",
    remaining: 15,
    total: 30,
  };
  assert.equal(
    actionWait(s, { type: "trail", id: "road", choice: "scout" }),
    null,
  );
  assert.equal(actionWait(s, { type: "explore", id: "forest" }), null);
  assert.equal(
    actionWait(s, { type: "trail", id: "road", choice: "repair" }).percent,
    50,
  );
  s.task = { kind: "research", id: "tools", remaining: 4, total: 12 };
  assert.equal(actionWait(s, { type: "research", id: "tools" }).remaining, 4);
  assert.equal(actionWait(s, { type: "rest" }), null);
});
test("old v1 cooldown saves migrate; active cooldown origins roundtrip and corrupt starts are rejected", () => {
  const s = camp();
  tick(s, 10);
  act(s, { type: "gather", id: "stone" });
  tick(s, 2);
  act(s, { type: "pause" });
  assert.deepEqual(parseSave(serializeSave(s)).state, s);
  const old = JSON.parse(serializeSave(s));
  delete old.state.cooldownStarted;
  const restored = parseSave(JSON.stringify(old)).state;
  assert.equal(restored.cooldownStarted.stone, 10);
  assert.equal(actionWait(restored, { type: "gather", id: "stone" }).total, 9);
  for (const bad of [null, { stone: -1 }, { stone: 99 }, { missing: 1 }]) {
    const corrupt = JSON.parse(serializeSave(s));
    corrupt.state.cooldownStarted = bad;
    assert.throws(() => parseSave(JSON.stringify(corrupt)), /冷却起点/);
  }
});
test("finite automatic gathering stamps each real cooldown and retains its original consumptions", () => {
  const s = camp();
  s.buildings.workbench = 1;
  act(s, { type: "gather-plan", id: "wood", target: 15 });
  const before = s.resources.wood;
  tick(s, 1);
  assert(s.resources.wood > before);
  assert.equal(s.cooldownStarted.wood, s.seconds);
  assert(actionWait(s, { type: "gather", id: "wood" }));
  tick(s, 30);
  assert.equal(s.gathering, null);
  assert(s.resources.wood >= 15);
});
test("a full stock or a fully recovered person shows its real block, not a misleading cooldown", () => {
  const s = camp();
  act(s, { type: "gather", id: "wood" });
  s.resources.wood = capacity("wood");
  assert.equal(actionWait(s, { type: "gather", id: "wood" }), null);
  s.cooldowns.rest = 20;
  s.cooldownStarted.rest = 0;
  assert.equal(actionWait(s, { type: "rest" }), null);
  s.sanity = 70;
  assert.equal(actionWait(s, { type: "rest" }).remaining, 20);
});
