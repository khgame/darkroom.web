import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  actionReason,
  CAPS,
  createGame,
  gatherYield,
  nextGoal,
  production,
  tick,
  toggleProduction,
} from "../src/game/engine.ts";
import {
  gainExperience,
  packCapacity,
  packWeight,
} from "../src/game/character.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { JUNK, QUESTS } from "../src/game/rpg-content.ts";
import { commandAction } from "../src/game/commands.ts";
import { simulate } from "../scripts/playthrough.mjs";
function started(seed = 9) {
  const s = createGame(undefined, seed);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.nextEvent = 1e6;
  return s;
}
function upgraded(s, id, count) {
  for (let i = 0; i < count; i++) act(s, { type: "upgrade", id });
}
function supplied() {
  const s = started();
  s.buildings.workbench = 1;
  s.technologies = ["tools", "salvage", "cartography", "gears", "electronics"];
  for (const id of Object.keys(s.resources)) s.resources[id] = 20;
  return s;
}

test("seven initial points are finite, affect actions, and survive save/reload", () => {
  const s = started();
  const amount = gatherYield(s, "wood");
  const capacity = packCapacity(s);
  upgraded(s, "strength", 3);
  upgraded(s, "agility", 2);
  upgraded(s, "intelligence", 2);
  assert.equal(s.character.points, 0);
  assert.equal(gatherYield(s, "wood"), amount + 1);
  assert.equal(packCapacity(s), capacity + 12);
  act(s, { type: "upgrade", id: "strength" });
  assert.equal(s.character.attributes.strength, 4);
  act(s, { type: "gather", id: "wood" });
  assert.equal(s.cooldowns.wood, 7); // ceil(7*.92)
  act(s, { type: "explore", id: "forest" });
  assert.equal(s.task.total, 17);
  assert.deepEqual(parseSave(serializeSave(s)).state.character, s.character);
});
test("attributes open dialogue checks without bypassing material or location requirements", () => {
  const s = supplied();
  assert(actionReason(s, { type: "quest", id: "river-help", choice: "unite" }));
  s.discoveries.river = 1;
  assert.equal(
    actionReason(s, { type: "quest", id: "river-help", choice: "unite" }),
    "需要魅力3",
  );
  upgraded(s, "charisma", 2);
  act(s, { type: "pause" });
  act(s, { type: "quest", id: "river-help", choice: "unite" });
  assert.equal(s.quests["river-help"], "unite");
  assert.equal(s.resources.water, 18);
  const resources = { ...s.resources };
  act(s, { type: "quest", id: "river-help", choice: "strip" });
  assert.deepEqual(s.resources, resources);
  assert.equal(s.quests["river-help"], "unite");
});
test("experience crosses multiple levels, grants points once and resets only the current character", () => {
  const s = started();
  assert.equal(gainExperience(s, 170), 2);
  assert.equal(s.character.level, 3);
  assert.equal(s.character.xp, 20);
  assert.equal(s.character.points, 11);
  s.meta.journal.push("记忆仍在");
  act(s, { type: "pause" });
  act(s, { type: "rebirth" });
  assert.equal(s.character.level, 1);
  assert.equal(s.character.points, 7);
  assert(s.meta.journal.includes("记忆仍在"));
});
test("scavenging uses timed paid searches, deterministic loot, weight limits and real dismantling", () => {
  const s = supplied(),
    same = structuredClone(s);
  s.resources.food = 5;
  same.resources.food = 5;
  for (const state of [s, same]) {
    state.discoveries.ruins = 1;
    act(state, { type: "scavenge", id: "ruins" });
    assert.equal(state.resources.food, 4);
    tick(state, 22);
  }
  assert.deepEqual(s.junk, same.junk);
  assert(packWeight(s) > 0 && packWeight(s) <= packCapacity(s));
  const item = JUNK.find((j) => s.junk[j.id] > 0);
  const before = { ...s.resources };
  const quantity = s.junk[item.id];
  act(s, { type: "dismantle", id: item.id });
  assert.equal(s.junk[item.id], quantity - 1);
  for (const [id, n] of Object.entries(item.salvage))
    assert.equal(s.resources[id], before[id] + n);
  s.junk = { radio: 8 };
  assert.match(actionReason(s, { type: "scavenge", id: "ruins" }), /背包/);
});
test("full output storage never consumes a manually or automatically dismantled item; rare objects are protected", () => {
  const s = supplied();
  s.junk = { can: 2, radio: 1, cell: 1, clock: 1 };
  s.buildings.recycler = 1;
  s.resources.scrap = CAPS.scrap;
  act(s, { type: "dismantle", id: "can" });
  assert.equal(s.junk.can, 2);
  tick(s, 30);
  assert.equal(s.junk.can, 2);
  s.resources.scrap = 0;
  tick(s, 30);
  assert.equal(s.junk.can, 1);
  assert.equal(s.resources.scrap, 2);
  tick(s, 90);
  assert.equal(s.junk.can, 0);
  assert.equal(s.junk.radio, 1);
  assert.equal(s.junk.cell, 1);
  assert.equal(s.junk.clock, 1);
});
test("generator and radio conserve fractional fuel and stop independently at storage or switches", () => {
  const s = started();
  s.buildings.generator = 1;
  s.buildings.radio = 1;
  s.resources.wood = 0.01;
  tick(s, 1);
  assert(Math.abs(s.resources.charge - 0.03) < 1e-8);
  assert.equal(s.resources.wood, 0);
  tick(s, 60);
  assert(s.resources.knowledge <= 0.0600001);
  assert(s.resources.charge >= 0);
  s.resources.wood = 10;
  s.resources.charge = CAPS.charge;
  s.buildings.radio = 0;
  const wood = s.resources.wood;
  tick(s, 10);
  assert.equal(s.resources.wood, wood);
  s.resources.charge = 0;
  toggleProduction(s, "generator");
  tick(s, 10);
  assert.equal(s.resources.charge, 0);
});
test("kilns and generators sharing scarce wood cannot create energy or metal from overspent inputs", () => {
  const s = started();
  s.buildings.kiln = 2;
  s.buildings.generator = 1;
  s.resources.wood = 0.01;
  s.resources.ore = 50;
  s.technologies = ["automation"];
  tick(s, 1);
  assert.equal(s.resources.wood, 0);
  assert(s.resources.metal <= 0.01000001);
  assert(s.resources.charge < 1e-8);
});
test("each quest choice is exclusive, persists, changes the world and requires its stated check", () => {
  for (const q of QUESTS)
    for (const c of q.choices) {
      const s = supplied();
      s.discoveries.river = 1;
      s.discoveries.ruins = 1;
      s.buildings.radio = 1;
      s.buildings.collector = 1;
      s.buildings.library = 1;
      for (const id of Object.keys(s.resources))
        s.resources[id] = Math.min(CAPS[id], 100);
      if (c.check) upgraded(s, c.check.attribute, c.check.value - 1);
      const before = s.resources.knowledge;
      act(s, { type: "quest", id: q.id, choice: c.id });
      assert.equal(s.quests[q.id], c.id);
      assert.equal(
        s.resources.knowledge,
        before - (c.cost.knowledge || 0) + (c.rewards.knowledge || 0),
      );
      const saved = parseSave(serializeSave(s)).state;
      assert.equal(saved.quests[q.id], c.id);
      assert(saved.meta.journal.some((n) => n.includes(c.outcome)));
      if (c.id === "unite") assert(Math.abs(production(s).water - 7.2) < 1e-8);
      if (c.id === "restore")
        assert(Math.abs(production(s).knowledge - 3.2) < 1e-8);
    }
});
test("all earlier v1 progress migrates without filling missing legacy resources or trusting bad RPG fields", () => {
  const s = started();
  s.buildings.shelter = 1;
  delete s.character;
  delete s.junk;
  delete s.quests;
  for (const id of ["scrap", "circuit", "charge"]) delete s.resources[id];
  const migrated = parseSave(serializeSave(s)).state;
  assert.equal(migrated.buildings.shelter, 1);
  assert.equal(migrated.character.points, 7);
  assert.equal(migrated.resources.charge, 0);
  for (const mutate of [
    (s) => (s.character.attributes.luck = 11),
    (s) => (s.character.points = -1),
    (s) => (s.junk.cell = 1.5),
    (s) => (s.quests.memory = "no-such-choice"),
    (s) => delete s.resources.wood,
  ]) {
    const bad = structuredClone(migrated);
    mutate(bad);
    assert.throws(() => parseSave(serializeSave(bad)));
  }
});
test("goals locate the next real operation rather than a finished prerequisite tab", () => {
  const s = started();
  s.buildings = { shelter: 1, workbench: 1 };
  s.technologies = ["tools", "waterworks"];
  assert.deepEqual(
    [nextGoal(s).tab, nextGoal(s).action],
    ["camp", "build:collector"],
  );
  s.buildings.collector = 1;
  s.technologies.push("harvesting", "agriculture");
  assert.equal(nextGoal(s).action, "build:garden");
});
test("receipt topics survive saves and near-full gathering reports actual obtained materials", () => {
  const s = started();
  s.resources.wood = CAPS.wood - 0.25;
  act(s, { type: "gather", id: "wood" });
  assert(s.logs.at(-1).text.includes("+0.25"));
  s.resources.wood = 30;
  s.resources.stone = 10;
  act(s, { type: "build", id: "shelter" });
  tick(s, 10);
  assert.equal(s.logs.at(-1).topic, "milestone");
  assert.equal(
    parseSave(serializeSave(s)).state.logs.at(-1).topic,
    "milestone",
  );
  assert.equal(
    actionReason({ ...s, health: 100, sanity: 100 }, { type: "rest" }),
    "当前无需休息",
  );
});
test("Chinese and English commands reach the same search, construction and research actions", () => {
  assert.deepEqual(commandAction("搜索 河岸"), {
    type: "scavenge",
    id: "river",
  });
  assert.deepEqual(commandAction("scavenge ruins"), {
    type: "scavenge",
    id: "ruins",
  });
  assert.deepEqual(commandAction("采集木材"), { type: "gather", id: "wood" });
  assert.deepEqual(commandAction("build 避难所"), {
    type: "build",
    id: "shelter",
  });
  assert.equal(commandAction("invent free resources"), null);
});
test("fresh journeys with different attribute builds still complete the original survival route", () => {
  // The original route remains an independent, unmodified completion oracle.
  for (let seed = 30; seed < 36; seed++) {
    const builds = [
      [
        "strength",
        "strength",
        "strength",
        "perception",
        "perception",
        "luck",
        "luck",
      ],
      [
        "intelligence",
        "intelligence",
        "intelligence",
        "intelligence",
        "agility",
        "agility",
        "endurance",
      ],
      [
        "charisma",
        "charisma",
        "charisma",
        "intelligence",
        "intelligence",
        "endurance",
        "endurance",
      ],
    ];
    const result = simulate(seed, 2400, builds[seed % 3]);
    assert.equal(result.state.status, "won");
  }
});

test("the full scavenging, electronic shelter and branching story route is reachable from fresh resources", async () => {
  const { RPG_ROUTE, RPG_ATTRIBUTES } = await import(
    "../scripts/rpg-playthrough.mjs"
  );
  for (let seed = 1; seed <= 12; seed++) {
    const { state } = simulate(seed, 3600, RPG_ATTRIBUTES, RPG_ROUTE);
    assert.equal(
      state.status,
      "won",
      `seed ${seed}, task ${JSON.stringify(state.task)}, quests ${JSON.stringify(state.quests)}`,
    );
    assert.equal(Object.keys(state.quests).length, 3);
    assert.equal(state.buildings.radio, 1);
    assert.equal(state.buildings.generator, 1);
    assert.equal(state.buildings.recycler, 1);
    assert.deepEqual(parseSave(serializeSave(state)).state, state);
  }
});

test("knowledge capacity stops radio power consumption after reserving library output and all bonuses", () => {
  const s = supplied();
  s.buildings.library = 1;
  s.buildings.radio = 1;
  s.quests.memory = "restore";
  s.quests.settlement = "network";
  s.technologies.push("automation");
  s.resources.knowledge = CAPS.knowledge - 0.05;
  s.resources.charge = 10;
  const library = (1 * 1.3 * 1.2 * 1.3) / 60;
  const deficit = 0.05 - library;
  tick(s, 1);
  assert(Math.abs(s.resources.knowledge - CAPS.knowledge) < 1e-8);
  assert(Math.abs(10 - s.resources.charge - deficit / (2 * 1.3 * 1.3)) < 1e-8);
  const charge = s.resources.charge;
  tick(s, 10);
  assert.equal(s.resources.charge, charge);
});
test("crafting refuses wasted outputs and dismantling preserves space for a paid pending recipe", () => {
  const s = supplied();
  s.resources.gear = CAPS.gear;
  s.junk.clock = 1;
  const before = s.resources.metal;
  act(s, { type: "craft", id: "gear" });
  assert.equal(s.task, null);
  assert.equal(s.resources.metal, before);
  s.resources.gear = CAPS.gear - 1;
  act(s, { type: "craft", id: "gear" });
  assert(s.task);
  assert.match(actionReason(s, { type: "dismantle", id: "clock" }), /储存空间/);
  act(s, { type: "dismantle", id: "clock" });
  assert.equal(s.junk.clock, 1);
  tick(s, 5);
  assert.equal(s.resources.gear, CAPS.gear);
});

test("import rejects fractional clocks and tasks, duplicate log identities and future log times", () => {
  const s = started();
  act(s, { type: "explore", id: "forest" });
  for (const mutate of [
    (s) => (s.seconds = 0.5),
    (s) => (s.fire = 0.5),
    (s) => (s.rng = 0.1),
    (s) => (s.task.remaining = 1.5),
    (s) => (s.character.xp = 0.5),
    (s) => s.logs.push({ ...s.logs[0] }),
    (s) => (s.logs[0].time = s.seconds + 1),
  ]) {
    const invalid = structuredClone(s);
    mutate(invalid);
    assert.throws(() => parseSave(serializeSave(invalid)));
  }
});
