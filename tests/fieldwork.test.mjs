import test from "node:test";
import assert from "node:assert/strict";
import { act, actionReason, createGame, tick, exploreSeconds, CAPS } from "../src/game/engine.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import {
  available,
  away,
  beds,
  reservedBeds,
  pendingGuests,
  shifts,
  advanceTown,
} from "../src/game/settlement.ts";
import { TRAIL, trailChoice } from "../src/game/campaign.ts";
import { hasEvidence } from "../src/game/investigation.ts";

const restore = (s) => parseSave(serializeSave(s)).state;
const survey = { type: "survey", id: "river", mode: "walk", assisted: true };
function camp() {
  const s = createGame(undefined, 11);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.buildings = { shelter: 1, collector: 1 };
  s.town.population = 4;
  Object.assign(s.town.jobs, { wood: 2, water: 1 });
  Object.assign(s.resources, CAPS);
  s.nextEvent = 5000;
  return s;
}
test("joining an expedition changes production until the same crew returns", () => {
  const s = camp();
  const water = shifts(s, {}).rates.water;
  act(s, { type: "explore", id: "river" });
  tick(s, 5);
  const time = s.task.remaining;
  const food = s.resources.food;
  act(s, survey);
  assert.equal(s.task.remaining, time + 15);
  assert.equal(s.resources.food, food - 1);
  assert.equal(away(s), 1);
  assert.equal(available(s), 0);
  assert.equal(shifts(s, {}).rates.water, water - 4);
  assert.ok(actionReason(s, { type: "assign", job: "wood", count: 3 }));
  assert.ok(actionReason(s, survey));
  const saved = restore(s);
  assert.deepEqual(saved, s);
  act(s, { type: "cancel" });
  assert.equal(available(s), 0);
  assert.equal(s.town.jobs.water, 1);
  assert.equal(hasEvidence(s, "river"), false);
  tick(saved, saved.task.remaining);
  assert.equal(saved.discoveries.river, 1);
  assert.equal(hasEvidence(saved, "river"), true);
  assert.equal(saved.town.jobs.water, 1);
  assert.equal(saved.meta.journal.filter((x) => x.includes("星图碎片")).length, 1);
  assert.ok(actionReason(saved, survey));
  assert.deepEqual(restore(saved), saved);
});
test("an idle worker, auto jobs and changing assignments never duplicate the crew", () => {
  const s = camp();
  s.town.jobs.wood = 1;
  act(s, survey);
  assert.equal(s.task.survey.crew, "idle");
  act(s, { type: "auto-jobs", enabled: true });
  assert.equal(available(s), 0);
  assert.equal(away(s), 1);
  act(s, { type: "cancel" });
  assert.equal(available(s), 0);
  assert.equal(away(s), 0);
  assert.deepEqual(restore(s), s);
});
test("a lone player can investigate by spending time or using a researched method", () => {
  for (const [mode, tech, delay] of [
    ["walk", null, 30],
    ["chart", "astronomy", 14],
    ["shield", "wards", 24],
    ["ink", "forbidden", 5],
  ]) {
    const s = camp();
    s.town.population = 1;
    s.town.jobs.water = s.town.jobs.wood = 0;
    assert.ok(actionReason(s, survey));
    const action = { ...survey, assisted: false, mode };
    if (tech) {
      assert.ok(actionReason(s, action));
      s.technologies.push(tech);
    }
    act(s, action);
    assert.equal(s.task.total, exploreSeconds(s, "river") + delay);
    assert.equal(away(s), 0);
    tick(s, s.task.total);
    assert.ok(hasEvidence(s, "river"));
  }
  const s = camp();
  s.resources.food = 1;
  assert.ok(actionReason(s, survey));
  act(s, survey);
  assert.equal(s.task, null);
  assert.equal(s.resources.food, 1);
  s.discoveries.river = 2;
  assert.ok(actionReason(s, survey));
});
function finalCamp() {
  const s = camp();
  s.ending = "归途";
  s.campaign.step = TRAIL.length - 1;
  s.campaign.startedAt = 0;
  for (const step of TRAIL.slice(0, -1)) s.campaign.choices[step.id] = step.choices[0].id;
  return s;
}
function finish(s) {
  const choice = trailChoice(s, TRAIL.at(-1), "common");
  act(s, { type: "trail", id: "hearth", choice: "common" });
  assert.ok(actionReason(s, { type: "rescue", plan: "relay" }));
  assert.deepEqual(restore(s), s);
  tick(s, choice.seconds);
  assert.equal(s.status, "won");
  assert.deepEqual(restore(s), s);
}
test("empty beds are held for the party; a full camp houses guests as space opens", () => {
  const s = finalCamp();
  s.buildings.workbench = 1;
  s.buildings.loft = 1;
  s.town.population = 13;
  assert.equal(reservedBeds(s), 3);
  assert.equal(shifts(s, {}).batch, 0);
  finish(s);
  assert.equal(s.town.population, 16);
  assert.equal(s.rescue.admitted, 3);
  assert.equal(pendingGuests(s), 4);
  act(s, { type: "continue" });
  s.buildings.cottages = 1;
  s.buildings.garden = 1;
  for (let i = 0; i < 60; i++) advanceTown(s, shifts(s, {}));
  assert.equal(s.rescue.admitted, 7);
  assert.equal(pendingGuests(s), 0);
  assert.deepEqual(restore(s), s);
});
test("building a bunkhouse or sharing power changes actual admission and costs", () => {
  for (const plan of ["lodge", "relay"]) {
    const s = finalCamp();
    const cost = () => trailChoice(s, TRAIL.at(-1), "common").cost;
    const before = cost();
    act(s, { type: "rescue", plan });
    if (plan === "lodge") {
      assert.equal(cost().wood, before.wood + 14);
      assert.equal(cost().stone, before.stone + 7);
    } else {
      assert.equal(cost().food, before.food - 3);
      assert.equal(cost().water, before.water - 3);
    }
    finish(s);
    const n = plan === "lodge" ? 7 : 0;
    assert.equal(s.rescue.admitted, n);
    assert.equal(s.town.population, 4 + n);
    assert.equal(beds(s), 4 + n);
    assert.equal(pendingGuests(s), 0);
    act(s, { type: "continue" });
    assert.ok(actionReason(s, { type: "rescue", plan: "beds" }));
  }
  const s = finalCamp();
  Object.assign(s.campaign.choices, { bridge: "rope", power: "ridge" });
  assert.ok(actionReason(s, { type: "rescue", plan: "relay" }));
});
test("old saves migrate and invalid evidence, crew and lodging are rejected", () => {
  const s = camp();
  const old = structuredClone(s);
  delete old.investigations;
  delete old.rescue;
  assert.deepEqual(restore(old), s);
  for (const corrupt of [
    (x) => x.investigations.push("river"),
    (x) => (x.rescue.admitted = 7),
    (x) => (x.rescue.plan = "lodge"),
    (x) => {
      act(x, survey);
      x.task.survey.crew = "missing";
    },
    (x) => {
      act(x, survey);
      x.discoveries.river = 2;
    },
    (x) => {
      act(x, survey);
      x.task.id = "ruins";
    },
    (x) => {
      act(x, survey);
      x.task.survey.mode = "chart";
    },
    (x) => {
      act(x, survey);
      x.town.jobs.water++;
    },
  ]) {
    const x = structuredClone(s);
    corrupt(x);
    assert.throws(() => restore(x));
  }
});
