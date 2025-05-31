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
import {
  available,
  beds,
  population,
  townName,
} from "../src/game/settlement.ts";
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
  s.town.population = 2;
  return s;
}
function city(n = 64) {
  const s = setup();
  Object.assign(s.buildings, { loft: 1, collector: 1, garden: 1, cottages: 1 });
  s.town.population = n;
  s.town.housing = Math.max(0, n - 64);
  s.resources.food = s.resources.water = 60;
  return s;
}
function run(s, action) {
  assert.equal(actionReason(s, action), null, JSON.stringify(action));
  act(s, action);
}
function construct(s, id) {
  run(s, { type: "prepare-build", id });
  for (let t = 0; s.construction.active && t < 90; t++) {
    tick(s, 1);
    if (s.event) run(s, decide(s));
  }
  run(s, { type: "build", id });
  tick(s, s.task.remaining);
  assert.equal(s.buildings[id], 1);
}

test("a lit shelter fills every twenty supplied seconds without recruiting", () => {
  const s = start();
  assert.equal(beds(s), 1);
  construct(s, "shelter");
  assert.equal(beds(s), 4);
  tick(s, 19);
  assert.equal(population(s), 1);
  s.status = "paused";
  tick(s, 12);
  s.status = "playing";
  s.event = "whisper";
  tick(s, 12);
  s.event = null;
  assert.equal(s.town.growthSeconds, 19);
  s.resources.water = 2;
  tick(s, 1);
  assert.equal(residentWork(s).blocked, "补给不足");
  run(s, { type: "gather", id: "water" });
  tick(s, 1);
  assert.equal(population(s), 2);
  assert.equal(nextGoal(s).action, "town");
  run(s, { type: "assign", job: "wood", count: 1 });
  assert.equal(nextGoal(s).action, "build:workbench");
  assert.equal(production(s).wood, 6);
  tick(s, 40);
  assert.equal(population(s), 4);
  assert.equal(residentWork(s).blocked, "住房已满");
  assert.equal(available(s), 2);
  assert.ok(!blueprintAvailable(s, "loft"));
  construct(s, "workbench");
  assert.equal(nextGoal(s).action, "build:loft");
  construct(s, "loft");
  assert.equal(beds(s), 16);
  run(s, { type: "assign", job: "knowledge", count: 2 });
  assert.equal(production(s).knowledge, 2);
});

test("population waits for fire and provisions, retaining partial progress", () => {
  const s = setup();
  s.fire = 5;
  tick(s, 10);
  assert.equal(s.town.growthSeconds, 4);
  assert.equal(residentWork(s).blocked, "篝火熄灭");
  s.fire = 100;
  s.resources.food = 2.6;
  tick(s, 5);
  assert.equal(s.town.growthSeconds, 4);
  assert.deepEqual(residentWork(s).need, ["food"]);
  s.resources.food = 10;
  tick(s, 16);
  assert.equal(population(s), 3);
});

test("manual counts cannot overbook, fractionalize, unlock or duplicate labor", () => {
  const s = setup();
  const assign = (count, job = "stone") => ({ type: "assign", job, count });
  for (const n of [2, -1, 0.3, NaN, "1", Infinity])
    assert.ok(actionReason(s, assign(n)));
  assert.ok(actionReason(s, assign(1, "food")));
  assert.ok(actionReason(s, assign(1, "housing")));
  run(s, assign(1));
  run(s, assign(1));
  assert.equal(available(s), 0);
  assert.ok(actionReason(s, assign(1, "wood")));
  s.resources.stone = CAPS.stone - 0.01;
  tick(s, 1);
  assert.equal(s.resources.stone, CAPS.stone);
  s.resources.stone = 0;
  s.resources.food = 2;
  assert.deepEqual(residentWork(s).short, ["food"]);
  tick(s, 3);
  assert.equal(s.resources.stone, 0);
  assert.equal(s.resources.food, 2);
  run(s, { type: "gather", id: "food" });
  assert.equal(production(s).stone, 4);
  run(s, assign(0));
  assert.equal(available(s), 1);
  assert.equal(residentWork(s).demand, 0.5);
  s.event = "whisper";
  assert.ok(actionReason(s, assign(1)));
});

test("automatic jobs cover new arrivals until the player reallocates labor", () => {
  const s = setup();
  run(s, { type: "auto-jobs", enabled: true });
  assert.equal(available(s), 0);
  tick(s, 20);
  assert.equal(population(s), 3);
  assert.equal(available(s), 0);
  run(s, { type: "assign", job: "wood", count: 0 });
  assert.equal(s.town.automatic, false);
  tick(s, 20);
  assert.equal(available(s), 3);
  run(s, { type: "auto-jobs", enabled: true });
  assert.equal(available(s), 0);
  assert.equal(s.town.jobs.stone, 1);
});

test("production upgrades affect each facility while disabled jobs and shortages recover", () => {
  const s = setup();
  Object.assign(s.buildings, { collector: 2, garden: 1, woodcutter: 1 });
  run(s, { type: "assign", job: "water", count: 1 });
  assert.equal(production(s).water, 12 - 2 + 4 - 0.5);
  s.buildings.cistern = 1;
  assert.equal(production(s).water, 18 - 2 + 4 - 0.5);
  toggleProduction(s, "collector");
  assert.equal(production(s).water, -2.5);
  assert.equal(production(s).food, 3.5);
  assert.equal(production(s).wood, 8);
  assert.ok(!blueprintAvailable(s, "terrace"));
  s.town.population = 4;
  assert.ok(blueprintAvailable(s, "terrace"));
  s.buildings.terrace = s.buildings.sawmill = 1;
  assert.equal(production(s).food, 4.5);
  assert.equal(production(s).water, -3.5);
  assert.equal(production(s).wood, 12);
  toggleProduction(s, "collector");
  s.resources.food = s.resources.water = 2;
  run(s, { type: "assign", job: "food", count: 1 });
  tick(s, 5);
  assert.ok(s.resources.food > 2 && s.resources.water > 2);
});

test("housing grows in worker seconds, paying for each place and preserving building supplies", () => {
  const s = city();
  assert.equal(nextGoal(s).action, "town");
  s.resources.wood = 18;
  s.resources.stone = 9;
  run(s, { type: "assign", job: "housing", count: 1 });
  tick(s, 9);
  assert.equal(beds(s), 64);
  const restored = parseSave(serializeSave(s)).state;
  tick(restored, 1);
  assert.equal(beds(restored), 65);
  assert.equal(restored.resources.wood, 16);
  assert.equal(restored.resources.stone, 8);
  tick(restored, 20);
  assert.equal(beds(restored), 65);
  assert.equal(population(restored), 65);
  assert.equal(residentWork(restored).construction, "缺木石");
  assert.equal(townName(restored), "河谷小镇");
});

test("a million residents can feed each other and expand with six job counts", () => {
  const s = city(1_000_000);
  s.resources.food = s.resources.water = 2;
  run(s, { type: "auto-jobs", enabled: true });
  assert.deepEqual(residentWork(s).short, []);
  assert.equal(available(s), 0);
  tick(s, 21);
  assert.ok(beds(s) > population(s));
  assert.equal(population(s), 1_002_000);
  assert.equal(available(s), 0);
  assert.equal(Object.keys(s.town.jobs).length, 6);
  assert.ok(JSON.stringify(s.town).length < 300);
  assert.deepEqual(parseSave(serializeSave(s)).state, s);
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
  assert.equal(beds(s), 4);
  tick(restored, restored.task.remaining);
  assert.equal(beds(restored), 16);
  assert.ok(actionReason(restored, { type: "build", id: "loft" }));
  assert.equal(blueprintAvailable(restored, "loft"), false);
  act(restored, { type: "pause" });
  act(restored, { type: "rebirth" });
  assert.equal(population(restored), 1);
  assert.equal(beds(restored), 1);
});

test("earlier saves preserve existing jobs, idle labor and story progress", () => {
  const old = setup();
  delete old.town;
  const read = () => parseSave(serializeSave(old)).state;
  assert.equal(population(read()), 1);
  old.buildings.loft = 1;
  old.residents = { first: "stone", second: "stone", third: "rest" };
  old.meta.journal = [
    "原有故事",
    "旅人住了下来，先去伐木。可在人口册换岗。篝火营地 · 人口 2/2",
  ];
  const s = read();
  assert.equal(population(s), 4);
  assert.equal(available(s), 1);
  assert.equal(s.town.jobs.stone, 2);
  assert.equal("residents" in s, false);
  assert.equal(s.meta.journal[0], "原有故事");
  assert.doesNotMatch(s.meta.journal[1], /旅人/);
  assert.deepEqual(s.resources, old.resources);
  assert.deepEqual(parseSave(serializeSave(s)).state, s);
  old.residents.first = "invented";
  assert.throws(read);
});

test("invalid population, labor, construction and upgrade chains cannot load", () => {
  for (const mutate of [
    (s) => (s.town.population = 0),
    (s) => (s.town.population = 5),
    (s) => (s.town.population = 1.5),
    (s) => (s.town.automatic = 1),
    (s) => (s.town.growthSeconds = 20),
    (s) => (s.town.housing = 1),
    (s) => (s.town.labor = 10),
    (s) => (s.town.jobs.stone = -1),
    (s) => (s.town.jobs.wood = 0.25),
    (s) => (s.town.jobs.extra = 1),
    (s) => (s.town.jobs.food = 1),
    (s) => (s.town.jobs.stone = s.town.jobs.wood = 1),
    (s) => (s.buildings.cottages = 1),
    (s) => (s.buildings.cistern = 1),
    (s) => {
      s.task = { kind: "build", id: "loft", remaining: 1, total: 1 };
    },
  ]) {
    const s = setup();
    mutate(s);
    assert.throws(() => parseSave(serializeSave(s)));
  }
});

test("three worlds can grow past ten thousand and finish both chapters on natural resources", () => {
  const extra = {
    workbench: ["loft"],
    collector: ["cistern"],
    garden: ["terrace", "cottages"],
    kiln: ["sawmill"],
  };
  const route = HOUR_ROUTE.flatMap((step) =>
    step[0] === "build"
      ? [step, ...(extra[step[1]] || []).map((id) => ["build", id])]
      : [step],
  );
  for (const seed of [1, 7, 42]) {
    const s = createGame(undefined, seed);
    for (const id of HOUR_ATTRIBUTES) act(s, { type: "upgrade", id });
    for (let i = 0; i < 6000 && !s.campaign.completedAt; i++) {
      if (s.buildings.shelter && !s.town.automatic && !s.event)
        run(s, { type: "auto-jobs", enabled: true });
      const action = decide(s, route);
      if (action) act(s, action);
      tick(s, 1);
    }
    assert.equal(s.status, "won", `world ${seed}: ${nextGoal(s).title}`);
    assert.ok(s.campaign.completedAt);
    assert.equal(townName(s), "万家灯火");
    assert.ok(population(s) > 10000);
    assert.ok(beds(s) > population(s));
    assert.equal(available(s), 0);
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
