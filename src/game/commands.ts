import {
  BUILDINGS,
  RECIPES,
  RESOURCES,
  RESOURCE_NAMES,
  TECHNOLOGIES,
  ZONES,
} from "./content.ts";
import type { Action } from "./model.ts";
import { TRAIL } from "./campaign.ts";
import { ALL_QUESTS } from "./return-stories.ts";
export function commandAction(text: string): Action | null {
  const [verb, argument, choiceId] = text.trim().toLowerCase().split(/\s+/);
  if (["build", "建造", "升级"].includes(verb) && argument) {
    const name = text.trim().slice(verb.length).trim().replace(/\s+/g, "");
    const plan = BUILDINGS.find((b) =>
      b.upgrade && (b.id === argument || b.name.replace(/\s+/g, "") === name || b.name.endsWith("· " + name)));
    if (plan) return { type: "build", id: plan.id };
  }
  if (["batch", "备料"].includes(verb)) {
    const id = RESOURCES.find(
      (r) => r === argument || RESOURCE_NAMES[r] === argument,
    );
    const target = Number(choiceId);
    return id && Number.isInteger(target) && target > 0
      ? { type: "gather-plan", id, target }
      : null;
  }
  if (
    ["care", "照料"].includes(verb) &&
    ["on", "off", "开", "关"].includes(argument)
  )
    return { type: "care", enabled: ["on", "开"].includes(argument) };
  if (["quest", "故事"].includes(verb)) {
    const q = ALL_QUESTS.find((q) => q.id === argument || q.name === argument);
    return q?.choices.some((c) => c.id === choiceId)
      ? { type: "quest", id: q.id, choice: choiceId }
      : null;
  }
  if (["trail", "journey", "旅途"].includes(verb)) {
    const step = TRAIL.find((s) => s.id === argument || s.name === argument);
    const choice = step?.choices.find((c) =>
      choiceId ? c.id === choiceId : c === step.choices[0],
    );
    return step && choice
      ? { type: "trail", id: step.id, choice: choice.id }
      : null;
  }
  const basic: Record<string, Action> = {
    start: { type: "start" },
    醒来: { type: "start" },
    stay: { type: "continue" },
    留下: { type: "continue" },
    fire: { type: "fire" },
    生火: { type: "fire" },
    添柴: { type: "fire" },
    eat: { type: "eat" },
    吃: { type: "eat" },
    进食: { type: "eat" },
    drink: { type: "drink" },
    喝水: { type: "drink" },
    rest: { type: "rest" },
    休息: { type: "rest" },
    pause: { type: "pause" },
    暂停: { type: "pause" },
    resume: { type: "resume" },
    继续: { type: "resume" },
    cancel: { type: "cancel" },
    取消: { type: "cancel" },
    "stop-gathering": { type: "stop-gathering" },
    停止采集: { type: "stop-gathering" },
    停止自动采集: { type: "stop-gathering" },
    开启自动补给: { type: "care", enabled: true },
    关闭自动补给: { type: "care", enabled: false },
    ritual: { type: "ritual" },
    仪式: { type: "ritual" },
  };
  if (basic[verb]) return basic[verb];
  const gather =
    verb.startsWith("采集") && verb !== "采集"
      ? verb.slice(2)
      : ["gather", "采集"].includes(verb)
        ? argument
        : verb.startsWith("gather-")
          ? verb.slice(7)
          : null;
  if (gather) {
    const id = RESOURCES.find(
      (r) => r === gather || RESOURCE_NAMES[r] === gather,
    );
    if (id) return { type: "gather", id };
  }
  const type = (
    {
      build: "build",
      建造: "build",
      research: "research",
      研究: "research",
      explore: "explore",
      探索: "explore",
      scavenge: "scavenge",
      搜索: "scavenge",
      craft: "craft",
      制作: "craft",
    } as const
  )[verb as "build"];
  if (type && argument) {
    const list =
      type === "build"
        ? BUILDINGS
        : type === "research"
          ? TECHNOLOGIES
          : type === "explore" || type === "scavenge"
            ? ZONES
            : RECIPES;
    const definition = list.find(
      (item) => item.id === argument || item.name === argument,
    );
    if (definition) return { type, id: definition.id };
  }
  return null;
}
