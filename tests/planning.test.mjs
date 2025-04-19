import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  actionReason,
  createGame,
  evaluatePlan,
  tick,
} from "../src/game/engine.ts";
import { blueprintReady, materialNeeds } from "../src/game/planning.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { actionWait } from "../src/game/experience.ts";
import { simulate } from "../scripts/playthrough.mjs";
import { RPG_ATTRIBUTES, RPG_ROUTE } from "../scripts/rpg-playthrough.mjs";
function camp() {
  const s = createGame(undefined, 42);
  act(s, { type: "start" });
  act(s, { type: "fire" });
  s.nextEvent = 100000;
  return s;
}
function lab() {
  const s = camp();
  s.buildings = { radio: 1, workbench: 1, shelter: 1 };
  s.technologies = [
    "agents",
    "electronics",
    "automation",
    "tools",
    "waterworks",
    "gears",
    "salvage",
  ];
  s.resources.charge = 20;
  s.resources.knowledge = 20;
  return s;
}
test("the agent branch is reachable from fresh resources and leaves the original ending playable", () => {
  const route = RPG_ROUTE.flatMap((step) =>
    step.join(":") === "research:automation"
      ? [step, ["research", "agents"]]
      : [step],
  );
  for (const seed of [1, 7, 42]) {
    const { state } = simulate(seed, 3600, RPG_ATTRIBUTES, route);
    assert.equal(state.status, "won", `seed ${seed}`);
    assert(state.technologies.includes("agents"));
    assert.equal(state.buildings.radio, 1);
    assert.deepEqual(parseSave(serializeSave(state)).state, state);
  }
});
test("first blueprint prepares multiple real materials before a workbench, then waits for confirmation", () => {
  const s = camp();
  act(s, { type: "prepare-build", id: "shelter" });
  assert.equal(s.resources.wood, 3);
  tick(s, 1);
  assert.equal(s.resources.wood, 7);
  assert(s.cooldowns.wood > s.seconds);
  tick(s, 40);
  assert(blueprintReady(s, "shelter"));
  assert.equal(s.construction.active, false);
  assert.equal(s.buildings.shelter, undefined);
  const resources = structuredClone(s.resources);
  tick(s, 10);
  assert.deepEqual(s.resources, resources);
  act(s, { type: "build", id: "shelter" });
  assert.equal(s.construction, null);
  assert.equal(s.resources.wood, resources.wood - 12);
  tick(s, 10);
  assert.equal(s.buildings.shelter, 1);
});
test("non-gatherable and locked materials have explicit gaps, no fabricated outputs, and a finite stop", () => {
  const s = camp();
  s.technologies = ["electronics"];
  act(s, { type: "prepare-build", id: "generator" });
  tick(s, 70);
  assert.equal(s.resources.scrap, 0);
  assert.equal(s.resources.circuit, 0);
  assert.equal(s.resources.metal, 0);
  assert.equal(s.construction.active, false);
  assert.equal(blueprintReady(s, "generator"), false);
  assert(
    materialNeeds(s, "generator")
      .filter((m) => m.missing)
      .every((m) => !m.gatherable),
  );
  assert.match(
    actionReason(s, { type: "prepare-build", id: "generator" }),
    /生产/,
  );
  assert(actionReason(s, { type: "prepare-build", id: "collector" }));
});
test("pause and incidents freeze construction, manual batches replace it without resetting cooldown", () => {
  const s = camp();
  s.buildings.workbench = 1;
  act(s, { type: "prepare-build", id: "shelter" });
  tick(s, 1);
  const deadline = s.cooldowns.wood;
  s.event = "whisper";
  const frozen = structuredClone(s);
  tick(s, 20);
  assert.deepEqual(s, frozen);
  s.event = null;
  act(s, { type: "pause" });
  const paused = structuredClone(s);
  tick(s, 20);
  assert.deepEqual(s, paused);
  act(s, { type: "gather-plan", id: "wood", target: 30 });
  assert.equal(s.construction.active, false);
  act(s, { type: "prepare-build", id: "shelter" });
  assert.equal(s.gathering, null);
  assert.equal(s.cooldowns.wood, deadline);
  act(s, { type: "stop-construction" });
  assert.equal(s.construction.active, false);
  assert.deepEqual(parseSave(serializeSave(s)).state, s);
});
test("evaluations use actual rules on isolated copies, select a faster cooldown schedule and preserve every live field", () => {
  const s = lab(),
    before = structuredClone(s);
  const r = evaluatePlan(s, "collector");
  assert.deepEqual(s, before);
  assert.equal(r.improved, true);
  assert(r.after.seconds < r.before.seconds);
  assert.equal(r.candidate.mode, "adaptive");
  for (const [policy, expected] of [
    [r.baseline, r.before.seconds],
    [r.candidate, r.after.seconds],
  ]) {
    const shadow = structuredClone(s);
    shadow.weather = "fog";
    shadow.intelligence.policy = policy;
    act(shadow, { type: "prepare-build", id: "collector" });
    let elapsed = 0;
    while (!blueprintReady(shadow, "collector") && elapsed < 240) {
      tick(shadow, 1);
      elapsed++;
    }
    assert.equal(elapsed, expected);
    assert.equal(shadow.buildings.collector, undefined);
  }
});
test("paid timed experiments cannot deploy early; waiting and learned strategies survive saves", () => {
  const s = lab();
  act(s, { type: "experiment", id: "collector" });
  assert.equal(s.resources.charge, 17);
  assert.equal(s.resources.knowledge, 18);
  assert.match(actionReason(s, { type: "deploy-plan" }), /等待/);
  assert.equal(
    actionWait(s, { type: "experiment", id: "collector" }).remaining,
    18,
  );
  act(s, { type: "pause" });
  const restored = parseSave(serializeSave(s)).state;
  tick(restored, 18);
  assert.equal(restored.task.remaining, 18);
  act(restored, { type: "resume" });
  tick(restored, 18);
  assert.equal(restored.task, null);
  act(restored, { type: "deploy-plan" });
  assert.equal(restored.intelligence.generation, 1);
  assert.equal(restored.intelligence.report.deployed, true);
  act(restored, { type: "deploy-plan" });
  assert.equal(restored.intelligence.generation, 1);
  assert.deepEqual(parseSave(serializeSave(restored)).state, restored);
});
test("each new experiment starts from the deployed winner, cancellations discard candidates and failed trials retain policy", () => {
  const s = lab();
  act(s, { type: "experiment", id: "collector" });
  tick(s, 18);
  act(s, { type: "deploy-plan" });
  const policy = structuredClone(s.intelligence.policy);
  act(s, { type: "experiment", id: "collector" });
  assert.deepEqual(s.intelligence.report.baseline, policy);
  act(s, { type: "cancel" });
  assert.equal(s.intelligence.report, null);
  assert.deepEqual(s.intelligence.policy, policy);
  s.resources.food = 30;
  s.resources.water = 30;
  act(s, { type: "experiment", id: "collector" });
  tick(s, 18);
  assert.equal(s.intelligence.report.improved, false);
  assert(actionReason(s, { type: "deploy-plan" }));
  assert.deepEqual(s.intelligence.policy, policy);
});
test("buffers can improve a later generation's actual supply outcome without creating food or altering gather cooldowns", () => {
  const s = lab();
  s.intelligence.policy = { mode: "adaptive", reserve: 0 };
  s.resources.food = 0;
  s.resources.water = 0;
  const stock = structuredClone(s.resources);
  const r = evaluatePlan(s, "collector");
  assert(r.improved);
  assert(r.candidate.reserve > 0);
  assert(r.after.supplies > r.before.supplies);
  assert.deepEqual(s.resources, stock);
  s.intelligence.policy = r.candidate;
  act(s, { type: "prepare-build", id: "collector" });
  tick(s, 2);
  assert(s.resources.food > 0);
  assert(s.resources.water > 0);
  assert(s.hunger < 85);
  assert(s.cooldowns.food > s.seconds);
});
test("invalid plans, impossible report generations and missing new state fail import atomically", () => {
  const s = lab();
  act(s, { type: "experiment", id: "collector" });
  tick(s, 18);
  for (const corrupt of [
    (s) => {
      s.construction = { id: "invented", active: true };
    },
    (s) => {
      s.intelligence.policy.reserve = 3;
    },
    (s) => {
      s.intelligence.report.generation = 10;
    },
    (s) => {
      s.intelligence.report.after.seconds = -1;
    },
    (s) => {
      delete s.intelligence;
    },
    (s) => {
      s.technologies = s.technologies.filter((id) => id !== "agents");
    },
    (s) => {
      s.intelligence.policy.mode = "adaptive";
    },
  ]) {
    const copy = structuredClone(s);
    corrupt(copy);
    assert.throws(() => parseSave(serializeSave(copy)));
  }
});
