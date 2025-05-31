import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  actionReason,
  createGame,
  tick,
  CAPS,
} from "../src/game/engine.ts";
import { parseSave, serializeSave, loadGame } from "../src/game/persistence.ts";
import { decide, simulate } from "../scripts/playthrough.mjs";
const started = () => {
  const s = createGame();
  act(s, { type: "start" });
  act(s, { type: "fire" });
  return s;
};
test("one inventory owns gathering, spending and fire; cooldown cannot be bypassed", () => {
  const s = started();
  const before = s.resources.wood;
  act(s, { type: "gather", id: "wood" });
  const amount = s.resources.wood;
  const harvested = amount - before;
  assert(harvested >= 4 && harvested <= 5);
  act(s, { type: "gather", id: "wood" });
  assert.equal(s.resources.wood, amount);
  act(s, { type: "fire" });
  assert.equal(s.resources.wood, amount - 2);
  tick(s, 7);
  act(s, { type: "gather", id: "wood" });
  assert.equal(s.resources.wood, amount - 2 + harvested);
});
test("pause and an unresolved choice freeze time, consumption, production and tasks", () => {
  const s = started();
  s.buildings.collector = 1;
  act(s, { type: "pause" });
  const before = structuredClone(s);
  tick(s, 600);
  assert.deepEqual(s, before);
  act(s, { type: "resume" });
  s.event = "whisper";
  const choice = structuredClone(s);
  tick(s, 600);
  assert.deepEqual(s, choice);
  assert.match(actionReason(s, { type: "gather", id: "wood" }), /事件/);
  act(s, { type: "choose", index: 2 });
  tick(s, 1);
  assert.equal(s.seconds, 1);
});
test("construction spends once, cannot duplicate, and cancellation has a defined refund", () => {
  const s = started();
  s.resources.wood = 30;
  s.resources.stone = 10;
  act(s, { type: "build", id: "shelter" });
  const resources = structuredClone(s.resources);
  act(s, { type: "build", id: "shelter" });
  assert.deepEqual(s.resources, resources);
  act(s, { type: "cancel" });
  assert.equal(s.resources.wood, 27);
  assert.equal(s.resources.stone, 8);
  act(s, { type: "build", id: "shelter" });
  tick(s, 10);
  assert.equal(s.buildings.shelter, 1);
  assert.equal(actionReason(s, { type: "build", id: "shelter" }), "已经建成");
});
test("production respects inputs, storage limits and facility switches", () => {
  const s = started();
  s.buildings.kiln = 2;
  s.resources.ore = 0;
  s.resources.metal = 0;
  tick(s, 30);
  assert.equal(s.resources.metal, 0);
  s.resources.ore = 0.1;
  tick(s, 30);
  assert(s.resources.ore >= 0);
  assert(s.resources.metal < 1);
  s.buildings.collector = 2;
  s.resources.water = CAPS.water - 0.1;
  tick(s, 30);
  assert.equal(s.resources.water, CAPS.water);
  s.disabled.push("collector");
  s.resources.water = 3;
  tick(s, 10);
  assert.equal(s.resources.water, 3);
});
test("versioned save roundtrips an active expedition and rejects corrupt data", () => {
  const s = started();
  act(s, { type: "explore", id: "forest" });
  tick(s, 5);
  assert.deepEqual(parseSave(serializeSave(s)).state, s);
  for (const mutation of [
    (s) => {
      s.resources.wood = -1;
    },
    (s) => {
      s.technologies = ["no-such-tech"];
    },
    (s) => {
      s.task.remaining = 999;
    },
    (s) => {
      s.health = "100";
    },
    (s) => {
      s.version = 2;
    },
  ]) {
    const bad = structuredClone(s);
    mutation(bad);
    assert.throws(() => parseSave(serializeSave(bad)));
  }
});
test("death stops the clock, rewards once, and preserves only meta progress on rebirth", () => {
  const s = started();
  s.health = 0.01;
  s.hunger = 0;
  s.thirst = 0;
  s.discoveries.forest = 1;
  s.meta.journal.push("不会遗忘");
  tick(s, 1);
  assert.equal(s.status, "dead");
  assert.equal(s.meta.fate, 1);
  const time = s.seconds;
  tick(s, 100);
  assert.equal(s.seconds, time);
  act(s, { type: "rebirth" });
  assert.equal(s.status, "ready");
  assert.equal(s.meta.fate, 1);
  assert(s.meta.journal.includes("不会遗忘"));
  assert.deepEqual(s.buildings, {});
});
test("ritual can fail without destroying the beacon and cannot finish twice", () => {
  const s = started();
  s.buildings.beacon = 1;
  s.fire = 1;
  act(s, { type: "ritual" });
  tick(s, 1);
  assert.equal(s.task, null);
  assert.equal(s.buildings.beacon, 1);
  assert.equal(s.ending, null);
  s.fire = 300;
  act(s, { type: "ritual" });
  tick(s, 90);
  assert.equal(s.status, "won");
  const fate = s.meta.fate;
  act(s, { type: "continue" });
  act(s, { type: "ritual" });
  assert.equal(s.task, null);
  assert.equal(s.meta.fate, fate);
});
test("the playthrough can resolve a fire event without spending unavailable wood", () => {
  const s = started();
  s.event = "whisper";
  assert.deepEqual(decide(s), { type: "choose", index: 1 });
  s.resources.wood = 1;
  const choice = decide(s);
  assert.equal(actionReason(s, choice), null);
  act(s, choice);
  assert.equal(s.event, null);
  assert.equal(s.resources.wood, 1);
});
test("complete fresh runs reach the ending without free resources across varied worlds", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { state } = simulate(seed, 2400);
    assert.equal(
      state.status,
      "won",
      `seed ${seed}, time ${state.seconds}, task ${JSON.stringify(state.task)}`,
    );
    assert(state.seconds >= 600 && state.seconds <= 2100);
    for (const [id, n] of Object.entries(state.resources))
      assert(n >= 0 && n <= CAPS[id]);
    assert.equal(state.discoveries.rift, 1);
    assert.equal(state.resources.seal, 0);
    assert.equal(parseSave(serializeSave(state)).state.status, "won");
  }
});

test("fractional inputs conserve the smelting recipe, including multiple upgraded kilns", () => {
  const s = started();
  s.buildings.kiln = 2;
  s.technologies.push("automation");
  s.resources.ore = 0.1;
  tick(s, 60);
  assert(Math.abs(s.resources.metal - 0.05) < 0.000001);
  assert.equal(s.resources.ore, 0);
});
test("repeated expeditions never duplicate a unique landmark seal", () => {
  const s = started();
  s.technologies.push("cartography");
  s.discoveries.river = 1;
  s.resources.food = 20;
  s.resources.water = 20;
  s.nextEvent = 1e6;
  act(s, { type: "explore", id: "ruins" });
  tick(s, 35);
  assert.equal(s.resources.seal, 1);
  act(s, { type: "explore", id: "ruins" });
  tick(s, 35);
  assert.equal(s.resources.seal, 1);
  assert.equal(s.discoveries.ruins, 2);
});
test("ready-state inheritance applies to the upcoming run and cannot be purchased twice", () => {
  const s = createGame();
  s.meta.fate = 10;
  const before = s.resources.wood;
  act(s, { type: "perk", id: "prepared" });
  assert.equal(s.resources.wood, before + 8);
  assert.equal(s.meta.fate, 8);
  act(s, { type: "perk", id: "prepared" });
  assert.equal(s.resources.wood, before + 8);
  assert.equal(s.meta.fate, 8);
  act(s, { type: "start" });
  act(s, { type: "perk", id: "remember" });
  assert(!s.meta.perks.includes("remember"));
});
test("an exhausted player cannot win a ritual on the same tick as death", () => {
  const s = started();
  s.buildings.beacon = 1;
  act(s, { type: "ritual" });
  s.task.remaining = 1;
  s.health = 0.01;
  s.hunger = 0;
  tick(s, 1);
  assert.equal(s.status, "dead");
  assert.equal(s.ending, null);
});
test("earlier v1 saves migrate their terrain without dropping progress", () => {
  const s = started();
  s.buildings.shelter = 1;
  delete s.worldSeed;
  const migrated = parseSave(serializeSave(s)).state;
  assert.equal(migrated.worldSeed, s.rng);
  assert.equal(migrated.buildings.shelter, 1);
});
test("terrain is stable during play and changes when a new world is generated", () => {
  const s = started();
  const terrain = s.worldSeed;
  s.nextEvent = 1e6;
  tick(s, 181);
  assert.equal(s.worldSeed, terrain);
  act(s, { type: "pause" });
  act(s, { type: "rebirth" });
  assert.notEqual(s.worldSeed, terrain);
});
test("offline recovery caps elapsed time and never advances a paused save", () => {
  const previous = globalThis.localStorage;
  const memory = new Map();
  globalThis.localStorage = {
    getItem: (key) => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value),
  };
  try {
    const s = started();
    s.nextEvent = 1e6;
    s.buildings.collector = 1;
    memory.set("darkroom.save.v1", serializeSave(s, Date.now() - 3600_000));
    const restored = loadGame();
    assert.equal(restored.seconds, 300);
    assert.equal(restored.status, "paused");
    act(s, { type: "pause" });
    memory.set("darkroom.save.v1", serializeSave(s, Date.now() - 3600_000));
    assert.equal(loadGame().seconds, 0);
    memory.set("darkroom.save.v1", "{broken");
    loadGame();
    assert.equal(memory.get("darkroom.save.v1.unreadable"), "{broken");
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});
test("arbitrary action sequences maintain finite bounded resources and player state", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = createGame(undefined, seed);
    act(s, { type: "start" });
    let rng = seed;
    const actions = [
      { type: "fire" },
      { type: "eat" },
      { type: "drink" },
      { type: "rest" },
      { type: "gather", id: "wood" },
      { type: "gather", id: "stone" },
      { type: "gather", id: "food" },
      { type: "gather", id: "water" },
      { type: "build", id: "shelter" },
      { type: "build", id: "workbench" },
      { type: "research", id: "tools" },
      { type: "explore", id: "forest" },
      { type: "cancel" },
    ];
    for (let step = 0; step < 600; step++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      if (s.event) act(s, { type: "choose", index: rng % 2 });
      else act(s, actions[rng % actions.length]);
      tick(s, 1);
      for (const [id, n] of Object.entries(s.resources))
        assert(Number.isFinite(n) && n >= 0 && n <= CAPS[id]);
      for (const id of ["health", "hunger", "thirst", "sanity"])
        assert(Number.isFinite(s[id]) && s[id] >= 0 && s[id] <= 100);
      assert(s.logs.length <= 100);
    }
  }
});

test("passive recovery cannot keep a starving player alive at zero health", () => {
  const s = started();
  s.health = 0.01;
  s.hunger = 0;
  s.thirst = 0;
  s.buildings.infirmary = 1;
  tick(s, 1);
  assert.equal(s.health, 0);
  assert.equal(s.status, "dead");
});

test("fatal incident choices end the run before passive or manual healing", () => {
  const s = started();
  s.health = 1;
  s.buildings.infirmary = 1;
  s.event = "storm";
  act(s, { type: "choose", index: 1 });
  assert.equal(s.health, 0);
  assert.equal(s.status, "dead");
  assert.equal(s.event, null);
  assert.equal(s.meta.runs, 1);
  act(s, { type: "eat" });
  act(s, { type: "rest" });
  tick(s, 30);
  assert.equal(s.health, 0);
  assert.equal(s.status, "dead");
  assert.equal(s.meta.runs, 1);
});
