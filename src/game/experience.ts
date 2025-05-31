import {
  BUILDINGS,
  GATHER,
  RECIPES,
  RESOURCE_NAMES,
  TECHNOLOGIES,
  ZONES,
} from "./content.ts";
import { place } from "./exploration.ts";
import { population } from "./settlement.ts";
import { TRAIL } from "./campaign.ts";
import { RETURN_STORIES } from "./return-stories.ts";
import { QUESTS } from "./rpg-content.ts";
import {
  capacity,
  gatherInterval,
  questAvailable,
  taskLabel,
} from "./engine.ts";
import type { Action, GameState, Resource } from "./model.ts";

export interface Requirement {
  name: string;
  met: boolean;
  tab: string;
  action: string;
}
export interface Possibility {
  id: string;
  name: string;
  group: string;
  icon: string;
  description: string;
  tab: string;
  action: string;
  needs: Requirement[];
  unlocked: boolean;
  completed: boolean;
}
// Availability is permanent progression, independent of materials, pause or a busy task.
// Execution still goes through actionReason; these records never grant resources or skills.
export function possibilities(s: GameState): Possibility[] {
  const fire: Requirement = {
    name: "点燃篝火",
    met: s.lit,
    tab: "camp",
    action: "fire",
  };
  const building = (id: string): Requirement => ({
    name: `建成${BUILDINGS.find((b) => b.id === id)!.name}`,
    met: !!s.buildings[id],
    tab: "camp",
    action: `build:${id}`,
  });
  const tech = (id: string): Requirement => ({
    name: TECHNOLOGIES.find((t) => t.id === id)!.name,
    met: s.technologies.includes(id),
    tab: "research",
    action: `research:${id}`,
  });
  const chapter: Requirement = {
    name: "完成第二章",
    met: s.campaign.step === TRAIL.length,
    tab: "trail",
    action: "",
  };
  const signal: Requirement = {
    name: "完成信标仪式",
    met: !!s.ending,
    tab: "camp",
    action: "build:beacon",
  };
  const entry = (
    id: string,
    name: string,
    group: string,
    icon: string,
    description: string,
    tab: string,
    action: string,
    needs: Requirement[],
    completed = false,
  ): Possibility => ({
    id,
    name,
    group,
    icon,
    description,
    tab,
    action,
    needs,
    unlocked: needs.every((n) => n.met),
    completed,
  });
  return [
    entry(
      "research",
      "科技研究",
      "生活",
      "knowledge",
      "把带回来的知识写成手艺，解锁材料、设施和更远的道路。",
      "research",
      "",
      [fire, building("workbench")],
    ),
    entry(
      "town", "人口与分工", "生活", "shelter",
      "有空房、火光和饭水，人口就会增长。按工种分配劳力，发展生产和住宅。",
      "camp", "town", [fire, building("shelter")],
    ),
    entry(
      "care",
      "自动补给",
      "生活",
      "food",
      "避难所建成后，可开启自动补给。消耗实际库存，并留足八份饭水。",
      "camp",
      "care",
      [fire, building("shelter")],
    ),
    entry(
      "queue",
      "个人自动采集",
      "生活",
      "wood",
      "打开「自动采集与补给」，选一种材料。你会采到目标库存，居民继续原来的工作。",
      "camp",
      "care",
      [fire, building("workbench")],
    ),
    entry(
      "blueprints",
      "按蓝图备料",
      "生活",
      "workbench",
      "地图显示建造需求，按蓝图准备可采集材料，齐料后确认开工。",
      "camp",
      "build:shelter",
      [fire],
    ),
    entry(
      "planner",
      "营地代理推演",
      "生活",
      "circuit",
      "用电力测试备料策略，比较速度与补给，再把采用的策略作为下一轮改进的起点。",
      "camp",
      "build:collector",
      [fire, building("radio"), tech("agents")],
    ),
    entry(
      "salvage",
      "搜索与旧物拆解",
      "生活",
      "scrap",
      "到已探索的区域搜索旧物，带回工作台拆成零件、纤维与电子元件。",
      "explore",
      "explore:forest",
      [fire, building("workbench"), tech("salvage")],
    ),
    entry(
      "trail",
      "第二章 · 寻人之路",
      "故事",
      "fire",
      "信标回应后，继续进入二十八段救援旅程。选择路线、备好物资，把人带回火边。",
      "trail",
      "",
      [signal],
      s.campaign.step === TRAIL.length,
    ),
    entry(
      "returns",
      "旧地回访",
      "故事",
      "shelter",
      "第二章结束后重新探索河岸、旧镇和观星台。三处故事会记住你留下的安排。",
      "explore",
      "returns",
      [chapter],
      RETURN_STORIES.every((q) => !!s.quests[q.id]),
    ),
    ...Object.entries(GATHER).map(([id, g]) =>
      entry(
        `gather:${id}`,
        `采集${RESOURCE_NAMES[id as Resource]}`,
        "材料",
        id,
        `${RESOURCE_NAMES[id as Resource]}可以从营地带回。每次采集后需要重新准备。`,
        "camp",
        `gather:${id}`,
        [fire, ...(g!.need ? [tech(g!.need)] : [])],
      ),
    ),
    ...BUILDINGS.map((b) =>
      entry(
        `build:${b.id}`,
        b.name,
        "设施",
        b.upgrade?.base || b.id,
        b.effect,
        "camp",
        `build:${b.id}`,
        [fire, ...(b.requires || []).map(tech),
          ...(b.upgrade?.needs || []).map(building),
          ...(b.upgrade ? [{ name: `人口达到${b.upgrade.population}人`, met: population(s) >= b.upgrade.population, tab: "camp", action: "town" }] : [])],
        (s.buildings[b.id] || 0) >= b.max,
      ),
    ),
    ...TECHNOLOGIES.map((t) =>
      entry(
        `research:${t.id}`,
        t.name,
        "手艺",
        "knowledge",
        t.unlock,
        "research",
        `research:${t.id}`,
        [fire, building("workbench"), ...(t.requires || []).map(tech)],
        s.technologies.includes(t.id),
      ),
    ),
    ...RECIPES.map((r) =>
      entry(
        `craft:${r.id}`,
        r.name,
        "手艺",
        "gear",
        r.description,
        "camp",
        `craft:${r.id}`,
        [fire, building("workbench"), ...(r.requires || []).map(tech)],
      ),
    ),
    ...ZONES.map((z) =>
      entry(
        `explore:${z.id}`,
        z.name,
        "地图",
        "knowledge",
        z.description,
        "explore",
        `explore:${z.id}`,
        [fire, ...(z.via ? [{
          name: `探索${place(z.via).name}，找到路线`,
          met: !!s.discoveries[z.via] || !!s.discoveries[z.id],
          tab: "explore", action: `explore:${z.via}`,
        }] : []), ...(z.requires || []).map(tech)],
        (s.discoveries[z.id] || 0) >= z.stories.length,
      ),
    ),
    ...QUESTS.map((q) =>
      entry(
        `quest:${q.id}`,
        q.name,
        "故事",
        "shelter",
        q.text,
        "explore",
        `quest:${q.id}`,
        [
          ...(q.zone
            ? [
                {
                  name: `探索${ZONES.find((z) => z.id === q.zone)!.name}`,
                  met: !!s.discoveries[q.zone],
                  tab: "explore",
                  action: `explore:${q.zone}`,
                },
              ]
            : []),
          ...(q.building ? [building(q.building)] : []),
        ],
        !!s.quests[q.id],
      ),
    ).map((p) => ({
      ...p,
      unlocked: !!s.quests[p.id.slice(6)] || questAvailable(s, p.id.slice(6)),
    })),
  ];
}
export interface Footstep {
  id: string;
  name: string;
  icon: string;
  text: string;
  reward: string;
  done: boolean;
  target: string;
}
export function footsteps(s: GameState): Footstep[] {
  return [
    {
      id: "light",
      name: "第一束光",
      icon: "fire",
      text: "先用干柴照亮这间屋子。",
      reward: "基础采集、营地建设、林缘与河岸",
      done: s.lit,
      target: "gather:wood",
    },
    {
      id: "home",
      name: "有门可关",
      icon: "shelter",
      text: "给第一个夜晚留一处能躲雨的地方。",
      reward: "人口增长、分配岗位、自动补给与夜间庇护",
      done: !!s.buildings.shelter,
      target: "build:shelter",
    },
    {
      id: "hands",
      name: "想法落地",
      icon: "workbench",
      text: "搭起工作台，让双手开始做更复杂的事。",
      reward: "科技研究、配方制作与个人自动采集",
      done: !!s.buildings.workbench,
      target: "build:workbench",
    },
    {
      id: "blade",
      name: "石刃与纤维",
      icon: "fiber",
      text: "研究石制工具，采集更多，也打开第一条科技分支。",
      reward: "纤维采集、采食、石工、引水与地图研究",
      done: s.technologies.includes("tools"),
      target: "research:tools",
    },
    {
      id: "oldworld",
      name: "旧物新生",
      icon: "scrap",
      text: "读懂旧物拆解，让废弃的东西再次有用。",
      reward: "搜索旧物、零件与电子元件、旧世电学研究",
      done: s.technologies.includes("salvage"),
      target: "research:salvage",
    },
    {
      id: "map",
      name: "纸上的远方",
      icon: "knowledge",
      text: "把走过的路拼成残图。",
      reward: "失落旧镇、荧光沼泽、档案室与星图研究",
      done: s.technologies.includes("cartography"),
      target: "research:cartography",
    },
    {
      id: "stars",
      name: "抬头看星",
      icon: "crystal",
      text: "解读星图，前往荒废观星台。",
      reward: "观星台、守夜符文与共鸣理论的前置",
      done: s.technologies.includes("astronomy"),
      target: "research:astronomy",
    },
    {
      id: "answer",
      name: "远方回应",
      icon: "charge",
      text: "集齐三枚印记，建成归途信标并完成仪式。",
      reward: "第二章：寻人、修路与二十八段归途",
      done: !!s.ending,
      target: "trail",
    },
    {
      id: "people",
      name: "火边有人",
      icon: "shelter",
      text: "完成第二章，再回到走过的地方。",
      reward: "三处回访故事、六种长期营地影响",
      done: s.campaign.step === TRAIL.length,
      target: "returns",
    },
  ];
}
export function lockedTab(s: GameState, tab: string): string | null {
  if (tab === "research" && !s.buildings.workbench) return "research";
  if (tab === "trail" && !s.ending) return "trail";
  return null;
}
export interface ActionWait {
  remaining: number;
  total: number;
  percent: number;
  frozen: string;
  kind: "cooldown" | "task";
  label: string;
}
export function actionWait(s: GameState, a: Action): ActionWait | null {
  if (!["playing", "paused"].includes(s.status)) return null;
  const frozen = s.event ? "待回应" : s.status === "paused" ? "已暂停" : "";
  let remaining = 0,
    total = 0,
    kind: ActionWait["kind"] = "cooldown",
    label = "重新准备";
  if (a.type === "gather" || a.type === "rest") {
    const key = a.type === "gather" ? a.id : "rest";
    const definition = a.type === "gather" ? GATHER[a.id] : null;
    if (
      a.type === "gather" &&
      (!s.lit ||
        s.resources[a.id] >= capacity(a.id) ||
        !definition ||
        (definition.need && !s.technologies.includes(definition.need)))
    )
      return null;
    if (a.type === "rest" && (s.task || (s.health >= 99 && s.sanity >= 99)))
      return null;
    remaining = Math.max(0, (s.cooldowns[key] || 0) - s.seconds);
    total =
      (s.cooldowns[key] || 0) -
      (s.cooldownStarted[key] ??
        Math.max(
          0,
          (s.cooldowns[key] || 0) -
            (a.type === "gather" ? gatherInterval(s, a.id) : 20),
        ));
    label = a.type === "rest" ? "休息间隔" : "重新准备";
  } else if (
    s.task &&
    s.task.kind === a.type &&
    ("id" in a ? s.task.id === a.id : a.type === "ritual") &&
    (!("choice" in a) || s.task.choice === a.choice)
  ) {
    remaining = s.task.remaining;
    total = s.task.total;
    kind = "task";
    label = taskLabel(s.task);
  }
  if (remaining <= 0 || total <= 0) return null;
  return {
    remaining: Math.ceil(remaining),
    total,
    percent: Math.min(100, Math.max(0, 100 * (1 - remaining / total))),
    frozen,
    kind,
    label,
  };
}
