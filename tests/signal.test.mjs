import test from "node:test";
import assert from "node:assert/strict";
import {
  TRAIL,
  LAKE_NOTE,
  campaignEnding,
  signalReady,
  signalTested,
  trailChoice,
  trailText,
} from "../src/game/campaign.ts";
import { act, actionReason, createGame, nextGoal, tick } from "../src/game/engine.ts";
import { parseSave, serializeSave } from "../src/game/persistence.ts";
import { clues } from "../src/game/investigation.ts";
import { commandAction } from "../src/game/commands.ts";
import { guestRecord } from "../src/game/settlement.ts";
import { HOUR_ATTRIBUTES, hourRoute } from "../scripts/hour-playthrough.mjs";
import { decide } from "../scripts/playthrough.mjs";

const find = (id) => TRAIL.find((step) => step.id === id);
const trial = (choice) => ({ type: "trail", id: "call", choice });
const roundTrip = (s) => parseSave(serializeSave(s)).state;

function at(id, evidence = true) {
  const s = createGame(undefined, 17);
  Object.assign(s, {
    status: "playing",
    lit: true,
    ending: "归途",
    awarded: true,
    fire: 300,
    nextEvent: 1e6,
    discoveries: { river: 1, ruins: 1 },
    investigations: evidence ? ["river", "ruins"] : [],
  });
  Object.assign(s.resources, {
    wood: 80,
    stone: 80,
    metal: 30,
    gear: 5,
    food: 50,
    water: 50,
    fiber: 35,
    circuit: 15,
    charge: 20,
    crystal: 20,
    knowledge: 45,
  });
  s.campaign.startedAt = 0;
  s.campaign.step = TRAIL.indexOf(find(id));
  for (const step of TRAIL.slice(0, s.campaign.step))
    s.campaign.choices[step.id] = step.choices[0].id;
  return s;
}

test("each memory decision changes the forest and the actual notebook, even without a quest", () => {
  for (const [memory, match] of [
    ["restore", /修好的记忆匣/],
    ["broadcast", /我们记得他们/],
    ["trade", /卖掉记忆匣/],
    [null, /笔记背面/],
  ]) {
    const s = at("names");
    if (memory) s.quests.memory = memory;
    const scene = trailText(s, find("names"));
    assert.match(scene, match);
    assert.ok(nextGoal(s).text.includes(scene));
    act(s, { type: "trail", id: "names", choice: "lantern" });
    tick(s, 65);
    assert.equal(s.campaign.choices.names, "lantern");
    assert.match(roundTrip(s).meta.journal.at(-1), match);
  }
});

test("two different locations unlock the test, including mixed revisit and field investigations", () => {
  for (const a of clues) {
    const s = at("call", false);
    s.discoveries[a.id] = a.visit;
    s.investigations = [a.id];
    assert.equal(signalReady(s), false, "a place cannot count twice");
    const before = { ...s.resources };
    for (const id of ["silence", "retest"]) {
      assert.match(actionReason(s, trial(id)), /两处/);
      act(s, trial(id));
      assert.equal(s.task, null);
      assert.deepEqual(s.resources, before);
    }
    assert.equal(actionReason(s, trial("broadcast")), null);
    for (const b of clues.filter((clue) => clue !== a)) {
      const copy = structuredClone(s);
      copy.discoveries[b.id] = 1;
      copy.investigations.push(b.id);
      assert.equal(signalReady(roundTrip(copy)), true);
      assert.equal(actionReason(copy, trial("silence")), null);
    }
  }
});

test("the original command still calls immediately, while both experiments charge time and power once", () => {
  assert.deepEqual(commandAction("trail call"), trial("broadcast"));
  assert.deepEqual(commandAction("trail call retest"), trial("retest"));
  for (const [id, time, energy, result] of [
    ["broadcast", 65, 6, /三声短响后/],
    ["silence", 95, 8, /第三拍/],
    ["retest", 125, 10, /拔掉发射线/],
  ]) {
    let s = at("call", id !== "broadcast");
    act(s, trial(id));
    assert.equal(s.task.total, time);
    assert.equal(s.resources.charge, 20 - energy);
    tick(s, 40);
    s = roundTrip(s);
    assert.equal(s.task.choice, id);
    tick(s, time - 41);
    assert.equal(s.campaign.choices.call, undefined);
    assert.equal(s.meta.journal.length, 0);
    tick(s, 1);
    assert.equal(s.campaign.choices.call, id);
    assert.match(roundTrip(s).meta.journal.at(-1), result);
    assert.equal(signalTested(id), id !== "broadcast");
    assert.equal(TRAIL[s.campaign.step].id, "warmth");
    const remaining = s.resources.charge;
    act(s, trial(id));
    assert.equal(s.resources.charge, remaining);
    assert.equal(s.meta.journal.length, 1);
  }
});

test("a cancelled experiment leaves no receipt and invented trial progress without evidence fails validation", () => {
  const s = at("call");
  act(s, trial("silence"));
  tick(s, 20);
  const bad = structuredClone(s);
  bad.investigations = [];
  assert.throws(() => roundTrip(bad), /证据|在途/);
  act(s, { type: "cancel" });
  assert.equal(s.campaign.choices.call, undefined);
  assert.deepEqual(s.meta.journal, []);
  assert.equal(s.resources.charge, 12);
  act(s, trial("silence"));
  tick(s, 95);
  assert.equal(s.campaign.choices.call, "silence");
  s.investigations = [];
  assert.throws(() => roundTrip(s), /证据/);
});

test("the recording seam yields an earlier timestamp and both ledgers stay unresolved", () => {
  const s = at("call");
  s.campaign.choices.names = "reason";
  act(s, trial("retest"));
  tick(s, 125);
  assert.match(s.meta.journal.at(-1), /早一秒/);
  assert.match(trailText(s, find("lightkeepers")), /收到/);
  assert.match(trailChoice(s, find("lightkeepers"), "mend").outcome, /接收栏/);
});

test("the optional lake note leaves the three endings intact and seven people accounted for", () => {
  for (const call of ["broadcast", "silence", "retest"]) {
    for (const [ledger, power, hearth, expected] of [
      ["truth", "share", "common", "共同的火"],
      ["mercy", "ridge", "common", "有人的房间"],
      ["truth", "share", "roam", "下一盏灯"],
    ]) {
      const s = at("hearth");
      Object.assign(s.campaign.choices, { ledger, power, call });
      act(s, { type: "trail", id: "hearth", choice: hearth });
      tick(s, 100);
      const done = roundTrip(s);
      assert.equal(campaignEnding(done), expected);
      assert.equal(done.ending, expected);
      assert.equal(done.status, "won");
      assert.equal(done.meta.journal.includes(LAKE_NOTE), call !== "broadcast");
      assert.equal(
        done.logs.some((l) => l.text.includes("先答了到")),
        false,
      );
      assert.ok(done.meta.journal.includes(guestRecord(done)));
      assert.match(guestRecord(done), /接回七人/);
    }
  }
});

test("two first-visit surveys reach the optional lake page from a fresh camp without supplied inventory", () => {
  for (const call of ["silence", "retest"]) {
    const route = hourRoute({ call });
    const s = createGame(undefined, 17);
    for (const id of HOUR_ATTRIBUTES) act(s, { type: "upgrade", id });
    for (let i = 0; i < 6000 && s.campaign.completedAt === null; i++) {
      const order = decide(s, route);
      if (order) act(s, order);
      if (s.task?.kind === "explore" && !s.task.survey && ["river", "ruins"].includes(s.task.id)) {
        const survey = { type: "survey", id: s.task.id, mode: "walk", assisted: false };
        if (!actionReason(s, survey)) act(s, survey);
      }
      tick(s, 1);
    }
    const done = roundTrip(s);
    assert.deepEqual(done.investigations, ["river", "ruins"]);
    assert.equal(done.status, "won");
    assert.equal(done.campaign.choices.call, call);
    assert.ok(done.meta.journal.includes(LAKE_NOTE));
  }
});
