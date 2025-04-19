import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  act,
  tick,
  actionReason,
  nextGoal,
} from "../src/game/engine.ts";
import { TRAIL, trailChoice, campaignEnding } from "../src/game/campaign.ts";
import { serializeSave, parseSave } from "../src/game/persistence.ts";
import { simulate } from "../scripts/playthrough.mjs";
import {
  HOUR_ROUTE,
  HOUR_ATTRIBUTES,
  hourRoute,
} from "../scripts/hour-playthrough.mjs";
import { PRESETS } from "../src/game/rpg-content.ts";
import { commandAction } from "../src/game/commands.ts";
test("journey commands preserve explicit choices, support named defaults, and reject unknown stages or choices", () => {
  assert.deepEqual(commandAction("trail bridge rope"), {
    type: "trail",
    id: "bridge",
    choice: "rope",
  });
  assert.deepEqual(commandAction("旅途 选择一座怎样的桥"), {
    type: "trail",
    id: "bridge",
    choice: "shared",
  });
  assert.deepEqual(commandAction("journey reply listen"), {
    type: "trail",
    id: "reply",
    choice: "listen",
  });
  assert.equal(commandAction("trail bridge invented"), null);
  assert.equal(commandAction("trail nowhere shared"), null);
});
function chapterTwo() {
  const s = createGame();
  s.status = "playing";
  s.lit = true;
  s.fire = 300;
  s.ending = "归途";
  s.nextEvent = 1e6;
  Object.assign(s.resources, {
    wood: 100,
    stone: 100,
    food: 60,
    water: 60,
    fiber: 80,
    herb: 30,
    metal: 40,
    gear: 20,
    scrap: 70,
    circuit: 30,
    charge: 20,
    knowledge: 100,
    crystal: 30,
  });
  return s;
}
function finishedBefore(s, index) {
  s.campaign.step = index;
  s.campaign.startedAt = 0;
  for (const t of TRAIL.slice(0, index))
    s.campaign.choices[t.id] = t.choices[0].id;
}
test("the rescue is a sequential paid journey gated by the first chapter; a task cannot be paid or rewarded twice", () => {
  const s = chapterTwo();
  s.ending = null;
  assert.match(
    actionReason(s, { type: "trail", id: "reply", choice: "listen" }),
    /信标/,
  );
  s.ending = "归途";
  assert.match(
    actionReason(s, { type: "trail", id: "dial", choice: "repair" }),
    /眼前/,
  );
  const charge = s.resources.charge;
  act(s, { type: "trail", id: "reply", choice: "listen" });
  assert.equal(s.resources.charge, charge - 4);
  act(s, { type: "trail", id: "reply", choice: "listen" });
  assert.equal(s.resources.charge, charge - 4);
  tick(s, 50);
  assert.equal(s.campaign.step, 1);
  assert.equal(s.campaign.choices.reply, "listen");
  const knowledge = s.resources.knowledge;
  act(s, { type: "trail", id: "reply", choice: "listen" });
  assert.equal(s.resources.knowledge, knowledge);
  assert.equal(s.campaign.step, 1);
  assert.equal(nextGoal(s).action, "trail:dial");
});
test("a paused in-flight choice survives save/reload, cancellation loses supplies and never advances the story", () => {
  const s = chapterTwo();
  act(s, { type: "trail", id: "reply", choice: "listen" });
  tick(s, 13);
  act(s, { type: "pause" });
  const restored = parseSave(serializeSave(s)).state;
  tick(restored, 50);
  assert.equal(restored.task.remaining, 37);
  assert.equal(restored.seconds, 13);
  act(restored, { type: "resume" });
  act(restored, { type: "cancel" });
  assert.equal(restored.campaign.step, 0);
  assert.equal(restored.resources.charge, 16);
  act(restored, { type: "trail", id: "reply", choice: "listen" });
  tick(restored, 50);
  assert.equal(restored.campaign.step, 1);
  assert.equal(restored.resources.charge, 12);
});
test("attribute alternatives are checked before payment and preserve their distinct work and costs", () => {
  const s = chapterTwo();
  finishedBefore(s, 1);
  assert.equal(
    actionReason(s, { type: "trail", id: "dial", choice: "decode" }),
    "需要智力3",
  );
  const knowledge = s.resources.knowledge;
  act(s, { type: "trail", id: "dial", choice: "decode" });
  assert.equal(s.resources.knowledge, knowledge);
  act(s, { type: "upgrade", id: "intelligence" });
  act(s, { type: "upgrade", id: "intelligence" });
  act(s, { type: "trail", id: "dial", choice: "decode" });
  assert.equal(s.task.total, 55);
  assert.equal(s.task.choice, "decode");
  assert.equal(s.resources.knowledge, knowledge - 6);
});
test("building a shared bridge, preparing coats and sharing power change later logistics and damage", () => {
  const s = chapterTwo();
  const find = (id) => TRAIL.find((t) => t.id === id);
  s.campaign.choices.bridge = "shared";
  const wide = trailChoice(s, find("homeward"), "return");
  s.campaign.choices.bridge = "rope";
  const rope = trailChoice(s, find("homeward"), "return");
  assert.equal(rope.seconds, wide.seconds + 20);
  assert.equal(rope.cost.wood, 24);
  assert(rope.health > wide.health);
  s.campaign.choices.warmth = "coat";
  assert.equal(trailChoice(s, find("ridge"), "climb").health, 6);
  s.campaign.choices.power = "share";
  assert.equal(trailChoice(s, find("lightkeepers"), "mend").cost.charge, 0);
  s.quests["river-help"] = "unite";
  assert.equal(trailChoice(s, find("banks"), "pledge").cost.wood, 8);
});
test("old first-chapter v1 saves migrate to an unopened rescue, while fabricated future choices and in-flight branches fail", () => {
  const s = chapterTwo();
  delete s.campaign;
  const valid = parseSave(serializeSave(s)).state;
  assert.equal(valid.campaign.step, 0);
  assert.equal(valid.ending, "归途");
  assert.equal(nextGoal(valid).tab, "trail");
  for (const mutate of [
    (s) => (s.campaign.choices.hearth = "common"),
    (s) => (s.campaign.step = 1),
    (s) => (s.campaign.completedAt = 10),
    (s) => (s.campaign.startedAt = s.seconds + 1),
    (s) =>
      (s.task = {
        kind: "trail",
        id: "hearth",
        choice: "common",
        total: 90,
        remaining: 90,
      }),
    (s) => (s.campaign.step = 0.5),
  ]) {
    const bad = structuredClone(valid);
    mutate(bad);
    assert.throws(() => parseSave(serializeSave(bad)));
  }
});
test("different final commitments produce three endings and reward the second chapter exactly once", () => {
  for (const [ledger, power, hearth, ending] of [
    ["truth", "share", "common", "共同的火"],
    ["mercy", "ridge", "common", "有人的房间"],
    ["truth", "share", "roam", "下一盏灯"],
  ]) {
    const s = chapterTwo();
    finishedBefore(s, 27);
    s.campaign.choices.ledger = ledger;
    s.campaign.choices.power = power;
    s.awarded = true;
    act(s, { type: "trail", id: "hearth", choice: hearth });
    tick(s, 100);
    assert.equal(s.status, "won");
    assert.equal(s.campaign.step, 28);
    assert.equal(s.ending, ending);
    assert.equal(campaignEnding(s), ending);
    assert.equal(s.meta.fate, 10);
    const restored = parseSave(serializeSave(s)).state;
    act(restored, { type: "continue" });
    act(restored, { type: "trail", id: "hearth", choice: hearth });
    tick(restored, 100);
    assert.equal(restored.meta.fate, 10);
    assert.equal(restored.campaign.step, 28);
    assert.equal(restored.status, "playing");
  }
});
test("twelve fresh worlds complete both chapters near one hour using actual resources and production", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = simulate(seed, 5400, HOUR_ATTRIBUTES, HOUR_ROUTE);
    assert.equal(r.state.status, "won", `seed ${seed}`);
    assert.equal(r.state.campaign.step, 28);
    assert(
      r.state.seconds >= 3300 && r.state.seconds <= 4500,
      `seed ${seed}: ${r.state.seconds}s`,
    );
    assert.equal(r.state.campaign.completedAt, r.state.seconds);
  }
});
test("all three character presets can complete the rescue with affordable fallback story paths", () => {
  for (const preset of PRESETS) {
    const n = (id) => 1 + preset.points.filter((p) => p === id).length;
    const route = HOUR_ROUTE.map((step) =>
      step[0] !== "quest"
        ? step
        : [
            step[0],
            step[1],
            step[1] === "river-help"
              ? n("charisma") >= 3
                ? "unite"
                : "repair"
              : step[1] === "memory"
                ? n("intelligence") >= 3
                  ? "restore"
                  : "trade"
                : n("charisma") >= 4
                  ? "network"
                  : "shelter",
          ],
    );
    const r = simulate(19, 5400, preset.points, route);
    assert.equal(r.state.status, "won", preset.name);
    assert.equal(r.state.campaign.step, 28);
    assert(
      r.state.seconds >= 3000 && r.state.seconds <= 4800,
      `${preset.name}: ${r.state.seconds}`,
    );
  }
});
test("opposing commitments and the roaming ending are reachable from a fresh camp without supplied inventory", () => {
  for (const [choices, ending] of [
    [
      { bridge: "rope", warmth: "shelters", power: "ridge", ledger: "mercy" },
      "有人的房间",
    ],
    [{ hearth: "roam" }, "下一盏灯"],
  ]) {
    for (const seed of [3, 19]) {
      const r = simulate(seed, 5400, HOUR_ATTRIBUTES, hourRoute(choices));
      assert.equal(r.state.status, "won");
      assert.equal(r.state.ending, ending);
      assert.equal(r.state.campaign.step, 28);
      assert(r.state.seconds >= 3300 && r.state.seconds <= 4500);
      for (const [id, choice] of Object.entries(choices))
        assert.equal(r.state.campaign.choices[id], choice);
    }
  }
});
