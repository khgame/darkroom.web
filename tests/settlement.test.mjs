import assert from "node:assert/strict";
import test from "node:test";
import {
  CAPS,
  act,
  actionReason,
  createGame,
  nextGoal,
  production,
  residentWork,
  tick,
  toggleProduction,
} from "../src/game/engine.ts";
import { commandAction } from "../src/game/commands.ts";
import { blueprintAvailable } from "../src/game/planning.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { beds, population, townName, waiting } from "../src/game/settlement.ts";
import { possibilities } from "../src/game/experience.ts";
import { HOUR_ATTRIBUTES, HOUR_ROUTE } from "../scripts/hour-playthrough.mjs";
import { decide } from "../scripts/playthrough.mjs";

function start() {
  const s = createGame(undefined, 42);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  return s;
}
function setup() {
  const s = start();
  s.buildings = { shelter: 1, workbench: 1 };
  act(s, { type: "welcome", id: "he" });
  return s;
}
function run(s, action) {
  assert.equal(actionReason(s, action), null, JSON.stringify(action));
  act(s, action);
}
function construct(s, id) {
  run(s, { type: "prepare-build", id });
  for (let t = 0; s.construction.active && t < 90; t++) tick(s, 1);
  run(s, { type: "build", id });
  tick(s, s.task.remaining);
  assert.equal(s.buildings[id], 1);
}

test("the first guest helps build the workbench and a trip brings a reason to expand", () => {
  const s = start();
  assert.ok(actionReason(s, { type: "welcome", id: "he" }));
  construct(s, "shelter");
  assert.equal(nextGoal(s).action, "town");
  run(s, { type: "welcome", id: "he" });
  assert.equal(nextGoal(s).action, "build:workbench");
  assert.equal(production(s).wood, 6);
  assert.equal(s.resources.food, 3);
  act(s, { type: "welcome", id: "he" });
  assert.equal(s.resources.food, 3);
  assert.equal(population(s), 2);
  assert.ok(!blueprintAvailable(s, "loft"));
  construct(s, "workbench");
  run(s, { type: "gather", id: "food" });
  run(s, { type: "gather", id: "water" });
  run(s, { type: "explore", id: "forest" });
  tick(s, s.task.remaining);
  assert.equal(nextGoal(s).action, "build:loft");
  assert.equal(waiting(s)[0].name, "小桐");
  assert.match(actionReason(s, { type: "welcome", id: "lin" }), /床位/);
  construct(s, "loft");
  assert.equal(beds(s), 4);
  assert.equal(nextGoal(s).action, "town");
  run(s, { type: "gather", id: "food" });
  run(s, { type: "gather", id: "water" });
  run(s, { type: "welcome", id: "lin" });
  run(s, { type: "assign", id: "lin", job: "knowledge" });
  assert.equal(population(s), 3);
  assert.equal(townName(s), "林间村落");
  assert.equal(production(s).knowledge, 1);
  assert.equal(nextGoal(s).action, "research:tools");
});

test("resident shifts pay for work, stop for shortages and respect pause, events and full storage", () => {
  const s = setup();
  assert.ok(actionReason(s, { type: "assign", id: "he", job: "food" }));
  run(s, { type: "assign", id: "he", job: "stone" });
  tick(s, 60);
  assert.ok(Math.abs(s.resources.stone - 4) < 1e-8);
  assert.ok(Math.abs(s.resources.food - 2.5) < 1e-8);
  s.resources.stone = CAPS.stone;
  assert.equal(residentWork(s).status.he, "仓满");
  assert.equal(residentWork(s).consumption, 0);
  s.resources.stone = 0;
  s.resources.food = 2;
  assert.equal(residentWork(s).status.he, "缺饭水");
  tick(s, 3);
  assert.equal(s.resources.stone, 0);
  run(s, { type: "gather", id: "food" });
  assert.equal(production(s).stone, 4);
  s.status = "paused";
  tick(s, 5);
  s.status = "playing";
  s.event = "whisper";
  tick(s, 5);
  assert.equal(s.resources.stone, 0);
  assert.ok(actionReason(s, { type: "assign", id: "he", job: "rest" }));
  s.event = null;
  run(s, { type: "assign", id: "he", job: "rest" });
  assert.equal(residentWork(s).consumption, 0);
});

test("production upgrades apply to each unit, preserve inputs and observe facility switches", () => {
  const s = setup();
  s.buildings = { ...s.buildings, collector: 2, garden: 1, woodcutter: 1 };
  run(s, { type: "assign", id: "he", job: "water" });
  assert.equal(production(s).water, 12 - 2 + 4 - 0.5);
  s.buildings.cistern = 1;
  assert.equal(production(s).water, 18 - 2 + 4 - 0.5);
  toggleProduction(s, "collector");
  assert.equal(residentWork(s).status.he, "设施停产");
  assert.equal(production(s).water, -2);
  assert.equal(production(s).food, 4);
  assert.equal(production(s).wood, 8);
  assert.ok(!blueprintAvailable(s, "terrace"));
  s.buildings.loft = 1;
  s.discoveries = { river: 1, forest: 1 };
  s.resources.food = s.resources.water = 20;
  for (const id of ["lin", "an"]) {
    run(s, { type: "welcome", id });
    run(s, { type: "assign", id, job: "rest" });
  }
  assert.ok(blueprintAvailable(s, "terrace"));
  s.buildings.terrace = s.buildings.sawmill = 1;
  assert.equal(production(s).food, 6);
  assert.equal(production(s).water, -2);
  assert.equal(production(s).wood, 12);
  s.resources.food = CAPS.food;
  assert.equal(production(s).water, undefined);
});

test("upgrades share materials, one task, cancellation and save validation with construction", () => {
  const s = setup();
  s.resources.wood = 14;
  s.resources.stone = 6;
  assert.equal(
    possibilities(s).find((p) => p.id === "build:loft").unlocked,
    true,
  );
  run(s, { type: "build", id: "loft" });
  assert.equal(s.resources.wood, 0);
  assert.ok(actionReason(s, { type: "build", id: "loft" }));
  const restored = parseSave(serializeSave(s)).state;
  assert.deepEqual(restored, s);
  run(s, { type: "cancel" });
  assert.equal(s.resources.wood, 10);
  assert.equal(beds(s), 2);
  tick(restored, restored.task.remaining);
  assert.equal(beds(restored), 4);
  assert.ok(actionReason(restored, { type: "build", id: "loft" }));
  assert.equal(blueprintAvailable(restored, "loft"), false);
  act(restored, { type: "pause" });
  act(restored, { type: "rebirth" });
  assert.equal(population(restored), 1);
  assert.equal(beds(restored), 1);
});

test("old saves add no free workers and invalid residents or building chains cannot load", () => {
  const old = setup();
  delete old.residents;
  const migrated = parseSave(serializeSave(old)).state;
  assert.deepEqual(migrated.residents, {});
  assert.equal(migrated.buildings.shelter, 1);
  for (const mutate of [
    (s) => (s.residents.he = "food"),
    (s) => (s.residents.he = "invented"),
    (s) => (s.residents.unknown = "wood"),
    (s) => (s.buildings.cottages = 1),
    (s) => (s.buildings.cistern = 1),
    (s) => (s.residents.lin = "rest"),
    (s) => {
      s.discoveries.forest = 1;
      s.residents.lin = "wood";
    },
    (s) => {
      s.task = { kind: "build", id: "loft", remaining: 1, total: 1 };
    },
  ]) {
    const s = setup();
    mutate(s);
    assert.throws(() => parseSave(serializeSave(s)));
  }
});

test("a working town can house all six guests and finish both chapters on natural resources", () => {
  const route = HOUR_ROUTE.flatMap((step) => {
    const extra = {
      workbench: [
        ["explore", "forest"],
        ["build", "loft"],
      ],
      collector: [["build", "cistern"]],
      garden: [
        ["build", "terrace"],
        ["build", "cottages"],
      ],
      kiln: [["build", "sawmill"]],
    };
    return step[0] === "build" ? [step, ...(extra[step[1]] || [])] : [step];
  });
  for (const seed of [1, 7, 42]) {
    const s = createGame(undefined, seed);
    for (const id of HOUR_ATTRIBUTES) act(s, { type: "upgrade", id });
    for (let i = 0; i < 6000 && s.campaign.completedAt === null; i++) {
      const guest = waiting(s)[0];
      const invite = guest && { type: "welcome", id: guest.id };
      const action =
        invite && !actionReason(s, invite) ? invite : decide(s, route);
      if (action) act(s, action);
      tick(s, 1);
    }
    assert.equal(s.status, "won", `world ${seed}: ${nextGoal(s).title}`);
    assert.ok(s.campaign.completedAt);
    run(s, { type: "continue" });
    run(s, { type: "welcome", id: "ling" });
    assert.equal(townName(s), "灯火小城");
    assert.equal(population(s), 7);
    assert.equal(beds(s), 7);
    assert.equal(s.buildings.sawmill, 1);
    assert.deepEqual(parseSave(serializeSave(s)).state, s);
  }
});

test("keyboard and blueprint titles start the same gated upgrade", () => {
  for (const text of ["升级 阁楼", "build loft", "建造 避难所Ⅱ · 阁楼"]) {
    assert.deepEqual(commandAction(text), { type: "build", id: "loft" });
    assert.ok(actionReason(start(), commandAction(text)));
  }
  assert.equal(commandAction("升级 不存在"), null);
});

test("two workers sharing the last storage space only consume the fraction they produce", () => {
  const s = setup();
  s.buildings.loft = 1;
  s.discoveries.forest = 1;
  s.resources.food = s.resources.water = 10;
  run(s, { type: "welcome", id: "lin" });
  s.resources.wood = CAPS.wood - 0.05;
  const before = s.resources.food;
  tick(s, 1);
  assert.equal(s.resources.wood, CAPS.wood);
  assert.ok(Math.abs(before - s.resources.food - 0.25 / 60) < 1e-8);
  assert.equal(residentWork(s).consumption, 0);
});
