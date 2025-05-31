import assert from "node:assert/strict";
import test from "node:test";
import { ZONES } from "../src/game/content.ts";
import {
  act,
  actionReason,
  CAPS,
  createGame,
  exploreRisk,
  exploreSeconds,
  production,
  tick,
} from "../src/game/engine.ts";
import {
  canReach,
  expeditionRewards,
  knowledgeSource,
  landmarks,
  place,
  routeStart,
} from "../src/game/exploration.ts";
import { possibilities } from "../src/game/experience.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { resourceDestination } from "../src/ui/material-route.ts";

const restore = (s) => parseSave(serializeSave(s)).state;
const trip = (id) => ({ type: "explore", id });
function camp() {
  const s = createGame(undefined, 42);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.nextEvent = 10000;
  return s;
}
function visit(s, id) {
  assert.equal(actionReason(s, trip(id)), null, id);
  act(s, trip(id));
  tick(s, s.task.total);
}
test("the first river journey reveals paths only on return and rewards the actual stock increase", () => {
  const s = camp();
  assert.deepEqual(
    ZONES.filter((z) => canReach(s, z)).map((z) => z.id),
    ["forest", "river"],
  );
  assert.equal(routeStart(s, place("rift")).id, "river");
  assert.match(actionReason(s, trip("ruins")), /河岸/);
  s.resources.water = CAPS.water - 1;
  act(s, trip("river"));
  tick(s, 19);
  assert.equal(s.discoveries.river, undefined);
  assert.equal(s.resources.knowledge, 0);
  const loaded = restore(s);
  act(s, { type: "cancel" });
  assert.equal(s.discoveries.river, undefined);
  assert.equal(s.resources.food, 4);
  tick(loaded, 1);
  assert.equal(loaded.resources.knowledge, 3);
  assert.equal(loaded.resources.water, CAPS.water);
  assert.match(loaded.logs.at(-1).text, /入库 清水 1/);
  assert.match(actionReason(loaded, trip("ruins")), /残图整理/);
  assert.equal(knowledgeSource(loaded).id, "forest");
  loaded.technologies.push("cartography");
  assert.ok(canReach(loaded, place("ruins")));
  assert.ok(canReach(loaded, place("marsh")));
});
test("the map, growth book, commands and seal guidance follow the same chain", () => {
  const s = camp();
  s.technologies.push(
    "masonry",
    "cartography",
    "astronomy",
    "resonance",
    "salvage",
  );
  s.resources.food = s.resources.water = 50;
  for (const id of ["river", "ruins", "observatory", "rift"]) {
    for (const z of ZONES) {
      const available = canReach(s, z);
      const entry = possibilities(s).find((p) => p.id === "explore:" + z.id);
      assert.equal(entry.unlocked, available);
      assert.equal(actionReason(s, trip(z.id)) === null, available);
    }
    assert.equal(routeStart(s, place("rift")).id, id);
    assert.ok(actionReason(s, { type: "scavenge", id }));
    if (id !== "river")
      assert.deepEqual(resourceDestination(s, "seal"), [
        "explore",
        "explore:" + id,
      ]);
    const before = s.resources.seal;
    visit(s, id);
    assert.equal(s.resources.seal, before + (id === "river" ? 0 : 1));
    assert.equal(actionReason(s, { type: "scavenge", id }), null);
  }
  assert.equal(s.resources.seal, 3);
  assert.deepEqual(resourceDestination(s, "seal"), ["camp", "build:beacon"]);
});
test("established routes improve labor once and a familiar trip uses the forecast risk and time", () => {
  const s = camp();
  s.buildings = { shelter: 1, workbench: 1, loft: 1, collector: 1, garden: 1 };
  s.town.population = 16;
  Object.assign(s.town.jobs, { wood: 2, water: 1, stone: 1, food: 1 });
  s.technologies = ["masonry", "cartography"];
  s.resources.food = s.resources.water = 50;
  for (const [zone, job, increase] of [
    ["forest", "wood", 2],
    ["river", "water", 1],
    ["quarry", "stone", 1],
    ["marsh", "food", 1],
  ]) {
    const base = production(s)[job];
    visit(s, zone);
    assert.equal(production(s)[job], base + increase);
  }
  const before = production(s).wood;
  const risk = exploreRisk(s, "forest"),
    seconds = exploreSeconds(s, "forest");
  visit(s, "forest");
  visit(s, "forest");
  assert.equal(production(s).wood, before);
  assert.equal(exploreSeconds(s, "forest"), Math.ceil(seconds * 0.8));
  assert.equal(exploreRisk(s, "forest").damage, risk.damage * 0.75);
  assert.equal(expeditionRewards(s, place("forest")).knowledge, 1);
  const knowledge = s.resources.knowledge;
  visit(s, "forest");
  assert.equal(s.resources.knowledge, knowledge + 1);
  assert.equal(s.discoveries.forest, 4);
});
test("older visits stay reachable even if they predate the route leading there", () => {
  const s = camp();
  s.technologies = ["cartography", "astronomy", "resonance"];
  s.discoveries.observatory = 1;
  s.resources.seal = 1;
  const legacy = restore(s);
  assert.equal(actionReason(legacy, trip("observatory")), null);
  assert.equal(actionReason(legacy, trip("rift")), null);
  assert.equal(expeditionRewards(legacy, place("observatory")).seal, undefined);
  assert.deepEqual(resourceDestination(legacy, "seal"), [
    "explore",
    "explore:ruins",
  ]);
});
test("beacon cancellation returns all unique seals, and only stranded saves recover a lost seal", () => {
  const s = camp();
  s.technologies = ["resonance"];
  s.resources = { ...CAPS, seal: 3 };
  for (const z of landmarks) s.discoveries[z.id] = 1;
  const build = { type: "build", id: "beacon" };
  act(s, build);
  assert.equal(restore(s).resources.seal, 0);
  const completed = restore(s);
  tick(completed, completed.task.total);
  assert.equal(restore(completed).resources.seal, 0);
  act(s, { type: "cancel" });
  assert.equal(s.resources.seal, 3);
  assert.equal(s.resources.wood, CAPS.wood - 10);
  assert.equal(actionReason(s, build), null);
  s.resources.seal = 2;
  assert.equal(restore(s).resources.seal, 3);
  delete s.discoveries.rift;
  assert.equal(restore(s).resources.seal, 2);
});
