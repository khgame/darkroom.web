import {
  createCharacter,
  gainExperience,
  packCapacity,
  packWeight,
  rank,
} from "./character.ts";
import { clues, evidenceText, hasEvidence, methods, returnCrew, surveyCrew, surveyTerms } from "./investigation.ts";
import {
  canRelay, emptyRescue, guestRecord, PARTY, readyForRescue, settleParty,
  JOBS, advanceTown, available, balanceJobs, beds, emptyTown, jobAvailable,
  population, shifts, townName, upgradeReady,
} from "./settlement.ts";
import {
  expeditionRewards, knowledgeSource, place, routeHint, routeStart, siteJob, surveyed,
} from "./exploration.ts";
import { JUNK, LOOT, SPECIAL } from "./rpg-content.ts";
import {
  INITIAL_POLICY,
  blueprintAvailable,
  blueprintReady,
  materialNeeds,
  nextMaterial,
  policyCandidates,
  policyName,
} from "./planning.ts";
import {
  ALL_QUESTS,
  RETURN_STORIES,
  returnEffects,
  returnStoryText,
} from "./return-stories.ts";
import {
  TRAIL,
  createCampaign,
  trailChoice,
  trailText,
  campaignEnding,
} from "./campaign.ts";
import {
  BUILDINGS,
  GATHER,
  INCIDENTS,
  PERKS,
  RECIPES,
  RESOURCE_NAMES,
  RESOURCES,
  TECHNOLOGIES,
  WORLDS,
  ZONES,
  formatCost,
  requirementsMet,
} from "./content.ts";
import type {
  Action,
  Cost,
  GameState,
  Meta,
  Resource,
  Task,
  Weather,
  PlannerPolicy,
  PlanScore,
  PlannerReport,
} from "./model.ts";

export const DAY_SECONDS = 180;
export const CAPS: Record<Resource, number> = {
  wood: 250,
  stone: 200,
  food: 100,
  water: 150,
  fiber: 150,
  herb: 80,
  ore: 150,
  metal: 100,
  gear: 60,
  crystal: 80,
  knowledge: 300,
  seal: 10,
  scrap: 150,
  circuit: 80,
  charge: 30,
};
const clamp = (n: number, max = 100) => Math.max(0, Math.min(max, n));
export function createGame(meta?: Meta, seed = 20261002): GameState {
  const resources = Object.fromEntries(
    RESOURCES.map((id) => [id, 0]),
  ) as Record<Resource, number>;
  Object.assign(resources, { wood: 6, food: 5, water: 6 });
  if (meta?.perks.includes("prepared")) {
    resources.wood += 8;
    resources.food += 3;
    resources.water += 3;
  }
  if (meta?.perks.includes("remember")) resources.knowledge += 6;
  return {
    version: 1,
    status: "ready",
    seconds: 0,
    resources,
    character: createCharacter(),
    junk: {},
    quests: {},
    campaign: createCampaign(),
    gathering: null,
    campCare: false,
    construction: null,
    intelligence: {
      generation: 0,
      policy: { ...INITIAL_POLICY },
      report: null,
    },
    returnVisits: [],
    health: 100,
    hunger: 85,
    thirst: 85,
    sanity: 100,
    fire: 0,
    lit: false,
    buildings: {},
    town: emptyTown(),
    technologies: [],
    discoveries: {},
    investigations: [],
    rescue: emptyRescue(),
    disabled: [],
    cooldowns: {},
    cooldownStarted: {},
    task: null,
    weather: "clear",
    event: null,
    nextEvent: 130,
    rng: seed >>> 0 || 1,
    worldSeed: seed >>> 0,
    logs: [
      {
        id: 1,
        time: 0,
        text: "你在一间黑暗的房间里醒来。墙边有干柴，行囊里还有一点食物和水。先让这里亮起来。",
        kind: "story",
      },
    ],
    logId: 1,
    meta: meta
      ? { ...meta, perks: [...meta.perks], journal: [...meta.journal] }
      : { fate: 0, runs: 0, perks: [], journal: [], best: 0 },
    awarded: false,
    ending: null,
  };
}
export function log(
  s: GameState,
  text: string,
  kind: GameState["logs"][number]["kind"] = "action",
  topic?: GameState["logs"][number]["topic"],
): void {
  s.logs.push({
    id: ++s.logId,
    time: s.seconds,
    text,
    kind,
    ...(topic ? { topic } : {}),
  });
  if (s.logs.length > 100) s.logs = s.logs.slice(-100);
}
function experience(s: GameState, amount: number): void {
  const levels = gainExperience(s, amount);
  if (levels)
    log(
      s,
      `成长至等级${s.character.level}，获得${levels * 2}点属性。你可以在「人物」页分配。`,
      "good",
      "milestone",
    );
}
function random(s: GameState): number {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}
export function canAfford(s: GameState, cost: Cost): boolean {
  return Object.entries(cost).every(
    ([id, amount]) => s.resources[id as Resource] + 0.000001 >= amount!,
  );
}
export function changeResources(s: GameState, cost: Cost): void {
  for (const [id, amount] of Object.entries(cost)) {
    const key = id as Resource;
    s.resources[key] = clamp(s.resources[key] + amount!, CAPS[key]);
  }
}
function pay(s: GameState, cost: Cost): boolean {
  if (!canAfford(s, cost)) return false;
  changeResources(
    s,
    Object.fromEntries(Object.entries(cost).map(([id, n]) => [id, -n!])),
  );
  return true;
}
function journal(s: GameState, text: string): void {
  if (!s.meta.journal.includes(text)) s.meta.journal.push(text);
}
export function period(s: GameState): "黎明" | "白天" | "黄昏" | "夜晚" {
  const progress = (s.seconds % DAY_SECONDS) / DAY_SECONDS;
  return progress < 0.12
    ? "黎明"
    : progress < 0.62
      ? "白天"
      : progress < 0.75
        ? "黄昏"
        : "夜晚";
}
export function capacity(id: Resource): number {
  return CAPS[id];
}
export function gatherYield(s: GameState, id: Resource): number {
  const definition = GATHER[id];
  if (!definition) return 0;
  const bonus =
    (s.technologies.includes("tools") ? 1.25 : 1) *
    (s.weather === "fog" ? 0.85 : 1);
  return (
    Math.max(1, Math.round(definition.amount * bonus)) +
    (id === "food" && s.technologies.includes("harvesting") ? 1 : 0) +
    Math.floor(rank(s, "strength") / 3) +
    (WORLDS[s.worldSeed % WORLDS.length].resource === id ? 1 : 0)
  );
}
export function gatherInterval(s: GameState, id: Resource): number {
  return Math.max(
    3,
    Math.ceil((GATHER[id]?.cooldown || 0) * (1 - rank(s, "agility") * 0.04)),
  );
}
export function gatherBatchTarget(s: GameState, id: Resource): number {
  return Math.min(
    CAPS[id],
    Math.floor(s.resources[id]) + gatherYield(s, id) * 3,
  );
}
export function searchDamage(s: GameState, zone: (typeof ZONES)[number]) {
  return zone.danger * 0.3 * (1 - rank(s, "endurance") * 0.03) * returnEffects(s, zone.id).damage;
}
export const searchSeconds = (s: GameState) => Math.ceil(22 * (1 - rank(s, "agility") * 0.03));
export function exploreSeconds(s: GameState, id: string): number {
  const z = ZONES.find((z) => z.id === id)!;
  return Math.ceil(
    z.seconds * (surveyed(s,z) ? 0.8 : 1) * (1 - rank(s, "agility") * 0.03) * returnEffects(s).travel,
  );
}
export function exploreRisk(s: GameState, id: string) {
  const z = ZONES.find((z) => z.id === id)!;
  const effects = returnEffects(s, id);
  const exposure = surveyed(s,z) ? 0.75 : 1;
  return {
    damage:
      z.danger * exposure *
      (s.buildings.ward ? 0.6 : 1) *
      (1 - rank(s, "endurance") * 0.03) *
      effects.damage,
    sanity:
      z.sanity * exposure *
      (s.technologies.includes("wards") ? 0.65 : 1) *
      (s.meta.perks.includes("steady") ? 0.75 : 1) *
      effects.sanity,
  };
}
function facilities(s: GameState): Cost {
  const enabled = (id: string) =>
    s.disabled.includes(id) ? 0 : s.buildings[id] || 0;
  const efficiency =
    (s.technologies.includes("automation") ? 1.3 : 1) *
    (s.quests.settlement === "shelter" ? 1.15 : 1);
  const rates: Cost = {};
  const effects = returnEffects(s);
  if (enabled("collector"))
    rates.water =
      enabled("collector") *
      (s.buildings.cistern ? 9 : 6) *
      efficiency *
      (s.weather === "rain" ? 2 : 1) *
      (s.quests["river-help"] === "unite"
        ? 1.2
        : s.quests["river-help"] === "repair"
          ? 1.1
          : 1) *
      effects.water;
  const harvest = (s.buildings.terrace ? 6 : 4) * efficiency;
  const gardens = Math.max(
    0,
    Math.min(
      enabled("garden"),
      s.resources.water / (2 / 60),
      (CAPS.food - s.resources.food) / (harvest / 60),
    ),
  );
  if (gardens > 0) {
    rates.food = gardens * harvest;
    rates.water = (rates.water || 0) - gardens * 2;
  }
  if (enabled("woodcutter"))
    rates.wood = enabled("woodcutter") * (s.buildings.sawmill ? 12 : 8) * efficiency;
  const kilns = Math.max(
    0,
    Math.min(
      enabled("kiln"),
      s.resources.ore / ((4 * efficiency) / 60),
      s.resources.wood / ((2 * efficiency) / 60),
      (CAPS.metal - s.resources.metal) / ((2 * efficiency) / 60),
    ),
  );
  if (kilns > 0) {
    rates.metal = kilns * 2 * efficiency;
    rates.ore = -kilns * 4 * efficiency;
    rates.wood = (rates.wood || 0) - kilns * 2 * efficiency;
  }
  const memoryBonus =
    s.quests.memory === "restore"
      ? 1.2
      : s.quests.memory === "broadcast"
        ? 1.1
        : 1;
  const networkBonus = s.quests.settlement === "network" ? 1.3 : 1;
  if (enabled("library") && s.sanity > 35)
    rates.knowledge = Math.min(
      (s.technologies.includes("forbidden") ? 1.5 : 1) *
        efficiency *
        memoryBonus *
        networkBonus *
        effects.knowledge,
      (CAPS.knowledge - s.resources.knowledge) * 60,
    );
  const generators = Math.max(
    0,
    Math.min(
      enabled("generator"),
      Math.max(0, s.resources.wood + Math.min(0, rates.wood || 0) / 60) /
        (effects.fuel / 60),
      (CAPS.charge - s.resources.charge) / ((3 * efficiency) / 60),
    ),
  );
  if (generators) {
    rates.charge = generators * 3 * efficiency;
    rates.wood = (rates.wood || 0) - generators * effects.fuel;
  }
  const radioOutput = 2 * efficiency * networkBonus;
  const radios = Math.max(
    0,
    Math.min(
      enabled("radio"),
      s.resources.charge / (1 / 60),
      Math.max(
        0,
        CAPS.knowledge - s.resources.knowledge - (rates.knowledge || 0) / 60,
      ) /
        (radioOutput / 60),
    ),
  );
  if (radios && s.sanity > 35) {
    rates.charge = (rates.charge || 0) - radios;
    rates.knowledge = (rates.knowledge || 0) + radios * radioOutput;
  }
  return rates;
}
export function residentWork(s: GameState) {
  return shifts(s, facilities(s));
}

export function production(s: GameState): Cost {
  return residentWork(s).rates;
}

export function questAvailable(s: GameState, id: string): boolean {
  const q = ALL_QUESTS.find((q) => q.id === id);
  const revisit = RETURN_STORIES.some((q) => q.id === id);
  return (
    !!q &&
    !s.quests[id] &&
    (!revisit ||
      (s.campaign.step === TRAIL.length && s.returnVisits.includes(q.zone!))) &&
    (!q.zone || !!s.discoveries[q.zone]) &&
    (!q.building || !!s.buildings[q.building])
  );
}
function outputsFit(s: GameState, output: Cost): boolean {
  const reserved =
    s.task?.kind === "craft"
      ? RECIPES.find((r) => r.id === s.task!.id)?.output || {}
      : {};
  return Object.entries(output).every(
    ([id, n]) =>
      s.resources[id as Resource] + n! + (reserved[id as Resource] || 0) <=
      CAPS[id as Resource] + 0.000001,
  );
}
export function actionReason(s: GameState, action: Action): string | null {
  if (action.type === "rescue") {
    if (!["playing", "paused"].includes(s.status) || s.event || !readyForRescue(s))
      return "翻过雪脊后选择安置地点";
    if (s.task?.kind === "trail" && s.task.id === "hearth") return "已开始安置";
    if (action.plan === "lodge" && !s.buildings.shelter) return "先建避难所";
    if (action.plan === "lodge" && beds(s) > Number.MAX_SAFE_INTEGER - PARTY)
      return "住房已达上限";
    if (action.plan === "relay" && !canRelay(s)) return "需要承重木桥或两岸供电";
    return ["beds", "lodge", "relay"].includes(action.plan) ? null : "未知安置计划";
  }
  if (action.type === "assign" || action.type === "auto-jobs") {
    if (!["playing","paused"].includes(s.status)) return "先开始或继续旅程";
    if (s.event) return "先回应眼前的事件";
    if (!s.buildings.shelter) return "先建避难所";
    if (action.type === "auto-jobs") return typeof action.enabled === "boolean" ? null : "分工设置无效";
    if (!jobAvailable(s, action.job)) return "岗位尚未开放";
    return Number.isSafeInteger(action.count) && action.count >= 0 &&
      action.count <= available(s) + s.town.jobs[action.job] ? null : "人数不能超过可用劳力";
  }
  if (action.type === "stop-construction")
    return s.construction?.active ? null : "没有进行中的备料";
  if (action.type === "prepare-build" || action.type === "deploy-plan") {
    if (!["playing", "paused"].includes(s.status)) return "先开始旅程";
    if (s.event) return "先回应眼前的事件";
    if (action.type === "deploy-plan") {
      if (!s.technologies.includes("agents") || !s.buildings.radio)
        return "需要营地代理与信号室";
      const report = s.intelligence.report;
      return s.task?.kind === "experiment"
        ? "等待推演完成"
        : s.intelligence.generation >= 1000
          ? "已达到调度记录上限"
          : !report || !report.improved
            ? "本轮没有更好的策略"
            : report.deployed
              ? "策略已经采用"
              : report.generation !== s.intelligence.generation
                ? "这份推演已过期，请重新测试"
                : null;
    }
    if (!blueprintAvailable(s, action.id)) return "这张蓝图尚未开放或已建满";
    if (s.task?.kind === "build" && s.task.id === action.id) return "已经开工";
    if (blueprintReady(s, action.id)) return "材料已齐，可以开工";
    return materialNeeds(s, action.id).some((m) => m.missing && m.gatherable)
      ? null
      : "余下材料需要生产、制作或探索";
  }
  if (action.type === "stop-gathering")
    return s.gathering ? null : "当前没有自动采集";
  if (action.type === "care" || action.type === "gather-plan") {
    if (action.type === "care" && !action.enabled) return null;
    if (!["playing", "paused"].includes(s.status)) return "先开始或继续旅程";
    if (s.event) return "先回应眼前的事件";
    if (action.type === "care")
      return s.buildings.shelter ? null : "先建避难所";
    if (!s.buildings.workbench) return "建成工作台后可自动采集";
    const definition = GATHER[action.id];
    if (
      !definition ||
      (definition.need && !s.technologies.includes(definition.need))
    )
      return "这种材料尚不能采集";
    if (!s.lit) return "先点燃篝火";
    if (s.resources[action.id] >= CAPS[action.id]) return "库存已满";
    return !Number.isInteger(action.target) ||
      action.target <= s.resources[action.id] ||
      action.target > CAPS[action.id]
      ? "目标需大于当前库存，且不超过储藏上限"
      : null;
  }
  if (
    ["start", "pause", "resume", "rebirth", "perk", "continue"].includes(
      action.type,
    )
  )
    return null;
  if (action.type === "upgrade") {
    if (!["ready", "playing", "paused"].includes(s.status)) return "本轮已结束";
    if (s.event) return "先回应眼前的事件";
    if (!SPECIAL.some((a) => a.id === action.id)) return "未知属性";
    if (s.character.attributes[action.id] >= 10) return "已达上限";
    return s.character.points < 1 ? "升级后获得更多属性点" : null;
  }
  if (action.type === "quest") {
    if (!["playing", "paused"].includes(s.status)) return "先开始旅程";
    if (s.event) return "先回应眼前的事件";
    if (s.task) return "先完成当前行动";
    if (!questAvailable(s, action.id))
      return s.quests[action.id] ? "这段故事已经有了结局" : "尚未发现这段故事";
    const choice = ALL_QUESTS.find((q) => q.id === action.id)?.choices.find(
      (c) => c.id === action.choice,
    );
    if (!choice) return "未知选择";
    if (
      choice.check &&
      s.character.attributes[choice.check.attribute] < choice.check.value
    )
      return `需要${SPECIAL.find((a) => a.id === choice.check!.attribute)!.name}${choice.check.value}`;
    if (choice.building && !s.buildings[choice.building])
      return `需要${BUILDINGS.find((b) => b.id === choice.building)!.name}`;
    return canAfford(s, choice.cost)
      ? null
      : `材料不足：${formatCost(choice.cost)}`;
  }
  if (action.type === "cancel") {
    if (!["playing", "paused"].includes(s.status)) return "先开始旅程";
    if (s.event) return "先回应眼前的事件";
    return s.task ? null : "没有进行中的行动";
  }
  if (s.status !== "playing")
    return s.status === "paused"
      ? "先继续游戏"
      : s.status === "ready"
        ? "先开始旅程"
        : "本轮已结束";
  if (s.event && action.type !== "choose") return "先回应眼前的事件";
  if (action.type === "choose") {
    const choice = INCIDENTS.find((e) => e.id === s.event)?.choices[
      action.index
    ];
    if (!choice) return "没有这个选项";
    if (choice.resources) {
      for (const [id, n] of Object.entries(choice.resources))
        if (n! < 0 && s.resources[id as Resource] < -n!)
          return `${RESOURCE_NAMES[id as Resource]}不足`;
    }
    return null;
  }
  if (action.type === "dismantle") {
    const item = JUNK.find((j) => j.id === action.id);
    if (!s.buildings.workbench || !s.technologies.includes("salvage"))
      return "需要工作台与旧物拆解";
    if (!item || !s.junk[action.id]) return "没有这件旧物";
    return outputsFit(s, item.salvage) ? null : "拆解产物储存空间不足";
  }
  if (action.type === "gather") {
    const definition = GATHER[action.id];
    if (!definition) return "这种资源需要通过生产或探索获得";
    if (!s.lit) return "先点燃篝火";
    if (definition.need && !s.technologies.includes(definition.need))
      return `需要研究${TECHNOLOGIES.find((t) => t.id === definition.need)?.name}`;
    if (s.resources[action.id] >= CAPS[action.id]) return "储存已满";
    const remaining = Math.ceil((s.cooldowns[action.id] || 0) - s.seconds);
    return remaining > 0 ? `准备中 ${remaining}秒` : null;
  }
  if (action.type === "fire")
    return s.resources.wood < (s.lit ? 2 : 3)
      ? "木材不足"
      : s.fire >= 550
        ? "燃料充足"
        : null;
  if (action.type === "eat" || action.type === "drink") {
    const id = action.type === "eat" ? "food" : "water";
    if (s.resources[id] < 1) return `${RESOURCE_NAMES[id]}不足`;
    if ((id === "food" ? s.hunger : s.thirst) >= 99) return "当前无需补充";
    return null;
  }
  if (action.type === "rest") {
    if (s.task) return "先完成当前行动";
    if (s.health >= 99 && s.sanity >= 99) return "当前无需休息";
    const left = Math.ceil((s.cooldowns.rest || 0) - s.seconds);
    return left > 0
      ? `休息间隔 ${left}秒`
      : s.hunger < 5 || s.thirst < 5
        ? "先补充食物和清水"
        : null;
  }
  if (action.type === "survey") {
    const { id, mode, assisted } = action;
    const clue = clues.find(c => c.id === id);
    const method = methods.find(m => m.id === mode);
    if (!clue || !method || typeof assisted !== "boolean") return "未知调查方式";
    if (s.task && (s.task.kind !== "explore" || s.task.id !== id))
      return "先完成当前行动";
    if (s.task?.survey || hasEvidence(s, id)) return "已有调查或记录";
    if ((s.discoveries[id] || 0) + 1 >= clue.visit) return "这趟即可取得证据";
    if (method.tech && !s.technologies.includes(method.tech)) return "尚未掌握这门手艺";
    if (assisted && !surveyCrew(s, id)) return "暂无可随行的居民";
    if (!s.task) {
      const reason = actionReason(s, { type: "explore", id });
      if (reason) return reason;
    }
    const cost = { ...(s.task ? {} : place(id).cost) };
    for (const [key, n] of Object.entries(method.cost)) {
      const r = key as Resource;
      cost[r] = (cost[r] || 0) + n;
    }
    return canAfford(s, cost) ? null : "补给不足，需要" + formatCost(cost);
  }
  if (s.task) return `正在${taskLabel(s.task)}`;
  if (action.type === "experiment") {
    if (!s.technologies.includes("agents") || !s.buildings.radio)
      return "需要营地代理与信号室";
    if (!blueprintAvailable(s, action.id) || blueprintReady(s, action.id))
      return "选择一张仍需备料的蓝图";
    if (s.disabled.includes("radio")) return "先恢复信号室运转";
    return canAfford(s, { charge: 3, knowledge: 2 })
      ? null
      : "推演需要3电力、2知识";
  }
  if (action.type === "trail") {
    if (!s.ending) return "先点亮信标，听见远方的回应";
    const step = TRAIL[s.campaign.step];
    if (!step) return "这段归途已经完成";
    if (step.id !== action.id) return "先完成眼前这段旅程";
    const choice = trailChoice(s, step, action.choice);
    if (!choice) return "未知路线";
    if (choice.blocked) return choice.blocked;
    if (
      choice.check &&
      s.character.attributes[choice.check.attribute] < choice.check.value
    )
      return `需要${SPECIAL.find((a) => a.id === choice.check!.attribute)!.name}${choice.check.value}`;
    if (s.health < 45 || s.sanity < 35) return "旅途需要生命至少45、理智至少35";
    return canAfford(s, choice.cost)
      ? null
      : `准备不足：${formatCost(choice.cost)}`;
  }
  if (action.type === "explore" || action.type === "scavenge") {
    const zone = place(action.id);
    if (!zone) return "未知地点";
    if (!s.lit) return "先点燃篝火";
    const start = routeStart(s,zone);
    if (start !== zone) return `先探索${start.name}，找到路线`;
  }
  if (action.type === "scavenge") {
    const zone = place(action.id);
    if (!s.technologies.includes("salvage"))
      return "需要点火并研究旧物拆解";
    if (!requirementsMet(s.technologies, zone.requires))
      return "这片区域尚未开放";
    if (!s.discoveries[zone.id]) return `先探索${zone.name}，再搜索旧物`;
    if (s.health < 25) return "生命低于25，先恢复再搜索";
    if (packCapacity(s) - packWeight(s) < 3) return "背包余量不足3，先拆解旧物";
    return canAfford(s, { food: 1, water: 1 }) ? null : "搜索需要1食物、1清水";
  }
  if (action.type === "ritual") {
    if (!s.buildings.beacon) return "先建成归途信标";
    if (s.ending) return "信标已经回应";
    if (s.sanity < 45 || s.hunger < 40 || s.thirst < 40 || s.health < 45)
      return "仪式需要生命、理智至少45，饱食、饮水至少40";
    return null;
  }
  if (!("id" in action)) return "未知行动";
  const definition =
    action.type === "build"
      ? BUILDINGS.find((d) => d.id === action.id)
      : action.type === "research"
        ? TECHNOLOGIES.find((d) => d.id === action.id)
        : action.type === "explore"
          ? ZONES.find((d) => d.id === action.id)
          : RECIPES.find((d) => d.id === action.id);
  if (!definition) return "未知行动";
  if (!s.lit) return "先点燃篝火";
  if (
    (action.type === "research" || action.type === "craft") &&
    !s.buildings.workbench
  )
    return "先建造工作台";
  if (!requirementsMet(s.technologies, definition.requires))
    return `需要${(definition.requires || [])
      .filter((id) => !s.technologies.includes(id))
      .map((id) => TECHNOLOGIES.find((t) => t.id === id)?.name)
      .join("、")}`;
  if (action.type === "build") {
    const building = BUILDINGS.find((d) => d.id === action.id)!;
    if (!upgradeReady(s, building)) return "先满足升级所需的设施与人口";
    if ((s.buildings[action.id] || 0) >= building.max) return "已经建成";
  }
  if (action.type === "research" && s.technologies.includes(action.id))
    return "已经掌握";
  if (action.type === "craft") {
    const recipe = RECIPES.find((r) => r.id === action.id)!;
    if (!outputsFit(s, recipe.output)) return "产物储存空间不足";
    if (action.id === "medicine" && s.health >= 99 && s.sanity >= 99)
      return "当前无需药剂";
    if (
      action.id === "meal" &&
      s.hunger >= 99 &&
      s.health >= 99 &&
      s.sanity >= 99
    )
      return "当前无需热食";
  }
  if (action.type === "explore" && s.health < 25)
    return "生命低于25，先恢复再远征";
  if (!canAfford(s, definition.cost))
    return `缺少${Object.entries(definition.cost)
      .filter(([id, n]) => s.resources[id as Resource] < n!)
      .map(
        ([id, n]) =>
          `${RESOURCE_NAMES[id as Resource]} ${Math.ceil(n! - s.resources[id as Resource])}`,
      )
      .join("、")}`;
  return null;
}
export function taskLabel(task: Task): string {
  if (task.kind === "experiment") return "推演备料策略";
  if (task.kind === "trail")
    return TRAIL.find((s) => s.id === task.id)?.name || task.id;
  if (task.kind === "ritual") return "守护信标";
  if (task.kind === "scavenge")
    return "搜索" + (ZONES.find((z) => z.id === task.id)?.name || task.id);
  const list =
    task.kind === "build"
      ? BUILDINGS
      : task.kind === "research"
        ? TECHNOLOGIES
        : task.kind === "explore"
          ? ZONES
          : RECIPES;
  if (task.kind === "build") {
    const plan = BUILDINGS.find((b) => b.id === task.id);
    if (plan?.upgrade) return "升级" + plan.name;
  }
  const prefix = {
    build: "建造",
    research: "研究",
    explore: "探索",
    craft: "",
  }[task.kind];
  return prefix + (list.find((d) => d.id === task.id)?.name || task.id);
}
function award(s: GameState): void {
  if (s.awarded) return;
  const fate =
    Math.floor(s.technologies.length / 3) +
    Object.keys(s.discoveries).length +
    (s.ending ? 4 : 0);
  s.meta.fate += fate;
  s.meta.runs++;
  s.meta.best = Math.max(s.meta.best, s.seconds);
  s.awarded = true;
  log(
    s,
    `这一轮留下了 ${fate} 点命运。笔记和已获得的传承会带入下一轮。`,
    "story",
  );
}
function die(s: GameState): void {
  s.health = 0;
  s.status = "dead";
  const stopped = s.task;
  s.task = null;
  returnCrew(s, stopped);
  s.event = null;
  log(
    s,
    s.thirst < 15
      ? "你没能再找到清水。黑暗慢慢合拢。"
      : s.hunger < 15
        ? "饥饿耗尽了最后的力气。黑暗慢慢合拢。"
        : s.sanity < 15
          ? "你再也无法分清低语与自己的呼吸。黑暗慢慢合拢。"
          : "伤势耗尽了最后的力气。黑暗慢慢合拢。",
    "warning",
  );
  award(s);
}
export function evaluatePlan(s: GameState, id: string): PlannerReport {
  const run = (policy: PlannerPolicy): PlanScore => {
    const scenarios = (["clear", "fog"] as const).map((weather) => {
      // JSON also handles the Redux draft passed by act. Nothing in the live
      // world, its RNG, inventory or cooldowns is changed by these dry runs.
      const shadow: GameState = JSON.parse(JSON.stringify(s));
      shadow.status = "playing";
      shadow.event = null;
      shadow.task = null;
      shadow.nextEvent = Number.MAX_SAFE_INTEGER;
      shadow.weather = weather;
      shadow.gathering = null;
      shadow.construction = { id, active: true };
      shadow.intelligence = {
        generation: 0,
        policy: { ...policy },
        report: null,
      };
      let elapsed = 0;
      while (
        elapsed < 240 &&
        !blueprintReady(shadow, id) &&
        shadow.health > 0
      ) {
        tick(shadow, 1);
        elapsed++;
      }
      return {
        seconds: blueprintReady(shadow, id) ? elapsed : null,
        supplies: Math.floor(
          Math.min(shadow.resources.food, shadow.resources.water),
        ),
        health: shadow.health,
      };
    });
    return {
      seconds: scenarios.some((r) => r.seconds === null)
        ? null
        : Math.max(...scenarios.map((r) => r.seconds!)),
      supplies: Math.min(...scenarios.map((r) => r.supplies)),
      health: Math.min(...scenarios.map((r) => r.health)),
    };
  };
  const score = (r: PlanScore) =>
    (r.seconds ?? 300) +
    Math.max(0, 8 - r.supplies) * 6 +
    Math.max(0, s.health - r.health) * 12;
  const baseline = { ...s.intelligence.policy },
    before = run(baseline);
  let candidate = baseline,
    after = before;
  for (const policy of policyCandidates(baseline)) {
    const result = run(policy);
    if (
      result.health + 0.000001 >= before.health &&
      score(result) < score(after) - 0.000001
    ) {
      candidate = policy;
      after = result;
    }
  }
  return {
    building: id,
    generation: s.intelligence.generation,
    baseline,
    candidate,
    before,
    after,
    improved: score(after) < score(before) - 0.000001,
    deployed: false,
  };
}
export function act(s: GameState, action: Action): void {
  const reason = actionReason(s, action);
  if (reason) {
    log(s, reason, "warning");
    return;
  }
  switch (action.type) {
    case "rescue":
      s.rescue.plan = action.plan;
      log(s, "七人归队 · " + ({ beds: "先留空床", lodge: "添建通铺", relay: "下游接应" })[action.plan]);
      return;
    case "survey": {
      if (!s.task) act(s, { type: "explore", id: action.id });
      const task = s.task!;
      const crew = action.assisted ? surveyCrew(s, action.id) : undefined;
      const order: NonNullable<Task["survey"]> = { mode: action.mode, ...(crew ? { crew } : {}) };
      const terms = surveyTerms(order);
      pay(s, terms.cost);
      if (crew && crew !== "idle") s.town.jobs[crew]--;
      task.survey = order;
      task.remaining += terms.seconds;
      task.total += terms.seconds;
      log(s, `${place(task.id).name} · ${terms.name}，多留 ${terms.seconds} 秒。${crew ? "1 人离岗随行，回来后归队。" : "独自前往。"}`, "story");
      return;
    }
    case "auto-jobs":
      s.town.automatic = action.enabled;
      balanceJobs(s);
      log(s, action.enabled ? "开启自动分工。人口增长和新设施建成时会重新安排岗位。" : "已改为手动分工，现有岗位保留。");
      return;
    case "assign": {
      s.town.automatic = false;
      s.town.jobs[action.job] = action.count;
      const job = JOBS.find((j) => j.id === action.job)!;
      log(s, `${job.name} · ${action.count}人，待分配${available(s)}人。`, "action");
      return;
    }
    case "prepare-build":
      s.construction = { id: action.id, active: true };
      s.gathering = null;
      log(
        s,
        `按${BUILDINGS.find((b) => b.id === action.id)!.name}蓝图安排备料。沿用真实采集间隔；材料齐后等你确认开工。`,
        "story",
      );
      return;
    case "stop-construction":
      s.construction!.active = false;
      log(s, "备料已停止，材料留在储藏里。", "story");
      return;
    case "experiment":
      pay(s, { charge: 3, knowledge: 2 });
      s.intelligence.report = evaluatePlan(s, action.id);
      s.task = { kind: "experiment", id: action.id, remaining: 18, total: 18 };
      log(
        s,
        "信号室开始在晴朗与浓雾两种情境中推演。只使用营地的模拟副本，不产生实际材料。",
        "story",
      );
      return;
    case "deploy-plan": {
      const report = s.intelligence.report!;
      s.intelligence.policy = { ...report.candidate };
      s.intelligence.generation++;
      report.deployed = true;
      log(
        s,
        `采用第${s.intelligence.generation}代调度：${policyName(report.candidate)}。下一轮从这份策略继续搜索。`,
        "good",
        "milestone",
      );
      return;
    }
    case "start":
      if (s.status === "ready") {
        s.status = "playing";
        log(s, "你摸到墙边的干柴。先点火，再考虑去哪里。", "story");
      }
      return;
    case "pause":
      if (s.status === "playing") s.status = "paused";
      return;
    case "resume":
      if (s.status === "paused") s.status = "playing";
      return;
    case "continue":
      if (s.status === "won") {
        s.status = "playing";
        log(
          s,
          s.campaign.completedAt === null
            ? "你沿着信标的回应继续出发。归途的另一端，仍有人等着回家。"
            : "你选择留下。火边已经有人，荒野里仍有路可以走。",
          "story",
        );
      }
      return;
    case "rebirth": {
      if (!["dead", "won", "paused", "ready"].includes(s.status)) return;
      award(s);
      const next = createGame(s.meta, (s.rng + 7919) >>> 0);
      Object.assign(s, next);
      return;
    }
    case "perk": {
      const perk = PERKS.find((p) => p.id === action.id);
      if (
        !perk ||
        s.meta.perks.includes(perk.id) ||
        s.meta.fate < perk.cost ||
        !["dead", "won", "ready"].includes(s.status)
      )
        return;
      s.meta.fate -= perk.cost;
      s.meta.perks.push(perk.id);
      if (s.status === "ready" && perk.id === "prepared")
        changeResources(s, { wood: 8, food: 3, water: 3 });
      if (s.status === "ready" && perk.id === "remember")
        changeResources(s, { knowledge: 6 });
      log(
        s,
        `你记住了「${perk.name}」。${s.status === "ready" ? "这次出发已经带上了它。" : "从下一轮起生效。"}`,
        "good",
      );
      return;
    }
    case "upgrade":
      s.character.attributes[action.id]++;
      s.character.points--;
      log(
        s,
        `${SPECIAL.find((a) => a.id === action.id)!.name}提升至${s.character.attributes[action.id]}。`,
        "good",
      );
      return;
    case "gather-plan":
      if (s.construction) s.construction.active = false;
      s.gathering = { id: action.id, target: action.target };
      log(
        s,
        `你开始自动采集${RESOURCE_NAMES[action.id]}，库存达到 ${action.target} 后停止。居民照常工作。`,
        "story",
      );
      return;
    case "stop-gathering":
      s.gathering = null;
      log(s, "自动采集已停止，已采集的材料仍在库存里。", "story");
      return;
    case "care":
      s.campCare = action.enabled;
      log(
        s,
        action.enabled
          ? "你把饭和水留在火边。饱食或饮水低于55时自动使用一份，保留各8份储备。"
          : "你收起了预留补给，之后自行进食与饮水。",
        "story",
      );
      return;
    case "quest": {
      const quest = ALL_QUESTS.find((q) => q.id === action.id)!;
      const choice = quest.choices.find((c) => c.id === action.choice)!;
      pay(s, choice.cost);
      changeResources(s, choice.rewards);
      s.quests[quest.id] = choice.id;
      experience(s, 40);
      journal(s, `${quest.name} · ${choice.label}：${choice.outcome}`);
      log(
        s,
        `${quest.name}：${choice.outcome} ${choice.description}`,
        "story",
        "discovery",
      );
      return;
    }
    case "dismantle": {
      const item = JUNK.find((j) => j.id === action.id)!;
      s.junk[item.id]!--;
      changeResources(s, item.salvage);
      log(s, `拆解「${item.name}」，获得${formatCost(item.salvage)}。`, "good");
      return;
    }
    case "trail": {
      const step = TRAIL[s.campaign.step];
      const choice = trailChoice(s, step, action.choice)!;
      pay(s, choice.cost);
      if (s.campaign.startedAt === null) s.campaign.startedAt = s.seconds;
      s.task = {
        kind: "trail",
        id: step.id,
        choice: choice.id,
        remaining: choice.seconds,
        total: choice.seconds,
      };
      log(
        s,
        `${choice.label}。你开始${step.name}，投入${formatCost(choice.cost)}。`,
        "story",
      );
      return;
    }
    case "scavenge": {
      pay(s, { food: 1, water: 1 });
      const seconds = searchSeconds(s);
      s.task = {
        kind: "scavenge",
        id: action.id,
        remaining: seconds,
        total: seconds,
      };
      log(s, `开始${taskLabel(s.task)}，寻找能重新使用的旧物。`);
      return;
    }
    case "fire": {
      pay(s, { wood: s.lit ? 2 : 3 });
      s.fire = Math.min(600, s.fire + (s.lit ? 180 : 240));
      if (!s.lit) {
        s.lit = true;
        log(
          s,
          "火焰照亮了房间。门外是林地与溪流，墙根有碎石。你终于能看见自己的选择。",
          "story",
        );
        journal(s, "第一束火光。先活下来，再寻找回家的路。");
      } else log(s, "你添了柴。篝火还能照亮这里一段时间。", "good");
      return;
    }
    case "gather": {
      const definition = GATHER[action.id]!;
      const amount = Math.min(
        gatherYield(s, action.id),
        CAPS[action.id] - s.resources[action.id],
      );
      changeResources(s, { [action.id]: amount });
      s.cooldowns[action.id] = s.seconds + gatherInterval(s, action.id);
      s.cooldownStarted[action.id] = s.seconds;
      s.hunger = clamp(s.hunger - 1);
      s.thirst = clamp(s.thirst - 0.7);
      log(
        s,
        `${definition.text} ${RESOURCE_NAMES[action.id]} +${Number(amount.toFixed(2))}。`,
      );
      return;
    }
    case "eat":
      pay(s, { food: 1 });
      s.hunger = clamp(
        s.hunger + (s.technologies.includes("harvesting") ? 28 : 22),
      );
      s.health = clamp(s.health + 1);
      log(s, "你吃了一份食物。饥饿暂时退去了。", "good");
      return;
    case "drink":
      pay(s, { water: 1 });
      s.thirst = clamp(s.thirst + 25);
      log(s, "你喝了一份清水，呼吸平稳了些。", "good");
      return;
    case "rest":
      s.health = clamp(s.health + (s.buildings.shelter ? 12 : 6));
      s.sanity = clamp(s.sanity + (s.fire > 0 ? 12 : 6));
      s.hunger = clamp(s.hunger - 2);
      s.thirst = clamp(s.thirst - 2);
      s.cooldowns.rest = s.seconds + 20;
      s.cooldownStarted.rest = s.seconds;
      log(s, "你放下工具休息了一会儿。明天仍有事情可以做。", "good");
      return;
    case "choose": {
      const incident = INCIDENTS.find((e) => e.id === s.event)!;
      const choice = incident.choices[action.index];
      if (choice.resources) changeResources(s, choice.resources);
      s.health = clamp(s.health + (choice.health || 0));
      s.sanity = clamp(s.sanity + (choice.sanity || 0));
      if (choice.journal) journal(s, choice.journal);
      log(
        s,
        `${incident.title}：${choice.label}。${choice.journal || choice.hint}`,
        "story",
      );
      s.event = null;
      s.nextEvent = s.seconds + 160 + Math.floor(random(s) * 80);
      if (s.health <= 0) die(s);
      return;
    }
    case "cancel": {
      const task = s.task!;
      if (task.kind === "experiment") s.intelligence.report = null;
      const list =
        task.kind === "build"
          ? BUILDINGS
          : task.kind === "research"
            ? TECHNOLOGIES
            : task.kind === "craft"
              ? RECIPES
              : [];
      const cost = list.find((d) => d.id === task.id)?.cost;
      if (cost)
        changeResources(
          s,
          Object.fromEntries(
            Object.entries(cost).map(([id, amount]) => [
              id,
              id === "seal" ? amount! : Math.floor(amount! * 0.75),
            ]),
          ),
        );
      log(
        s,
        `你停止了${taskLabel(task)}。${cost?.seal ? "印记全部取回，其余材料回收75%（向下取整）。" : cost ? "回收了75%的材料（向下取整）。" : task.kind === "experiment" ? "已消耗的电力与知识无法回收，候选策略已丢弃。" : "远征补给或仪式准备无法回收。"}`,
        "warning",
      );
      s.task = null;
      returnCrew(s, task);
      return;
    }
    case "ritual":
      s.task = { kind: "ritual", id: "beacon", remaining: 90, total: 90 };
      log(
        s,
        "信标开始共鸣。接下来的90秒，保持火光、生命与理智。你仍可进食、饮水和添柴。",
        "story",
      );
      return;
    default: {
      const list =
        action.type === "build"
          ? BUILDINGS
          : action.type === "research"
            ? TECHNOLOGIES
            : action.type === "explore"
              ? ZONES
              : RECIPES;
      const definition = list.find((d) => d.id === action.id)!;
      pay(s, definition.cost);
      if (action.type === "build" && s.construction?.id === action.id)
        s.construction = null;
      s.task = {
        kind: action.type,
        id: definition.id,
        remaining:
          action.type === "explore"
            ? exploreSeconds(s, action.id)
            : Math.ceil(
                definition.seconds *
                  (1 -
                    (action.type === "research" ? rank(s, "intelligence") : 0) *
                      0.03),
              ),
        total:
          action.type === "explore"
            ? exploreSeconds(s, action.id)
            : Math.ceil(
                definition.seconds *
                  (1 -
                    (action.type === "research" ? rank(s, "intelligence") : 0) *
                      0.03),
              ),
      };
      log(
        s,
        `开始${taskLabel(s.task)}。已投入 ${formatCost(definition.cost)}。`,
      );
    }
  }
}
function finishTask(s: GameState, task: Task): void {
  switch (task.kind) {
    case "experiment":
      log(
        s,
        s.intelligence.report?.improved
          ? "推演完成，找到了更好的备料策略。到建设册比较结果，再决定是否采用。"
          : "推演完成。候选没有胜过当前策略，保留原有调度。",
        "good",
        "milestone",
      );
      return;
    case "trail": {
      const step = TRAIL[s.campaign.step];
      if (!step || step.id !== task.id) return;
      const choice = trailChoice(s, step, task.choice!)!;
      s.campaign.choices[step.id] = choice.id;
      s.campaign.step++;
      changeResources(s, step.reward);
      s.health = clamp(
        s.health - choice.health * (1 - rank(s, "endurance") * 0.03),
      );
      s.sanity = clamp(s.sanity - choice.sanity);
      experience(s, 20);
      journal(s, `${step.place} · ${step.name}：${choice.outcome}`);
      if (choice.aside) journal(s, choice.aside);
      log(
        s,
        `${choice.outcome} 收获${formatCost(step.reward)}。`,
        "story",
        "discovery",
      );
      if (s.campaign.step === TRAIL.length) {
        s.campaign.completedAt = s.seconds;
        settleParty(s);
        journal(s, guestRecord(s));
        log(s, guestRecord(s), "good");
        s.status = "won";
        s.ending = campaignEnding(s);
        s.meta.fate += 10;
        log(
          s,
          `归途 · ${s.ending}。第二章完成，留下10点命运。`,
          "good",
          "milestone",
        );
        journal(s, `火边有人：${s.ending}。每个人都有回到光里的路。`);
      }
      return;
    }
    case "build": {
      s.buildings[task.id] = (s.buildings[task.id] || 0) + 1;
      balanceJobs(s);
      experience(s, 12);
      const building = BUILDINGS.find((d) => d.id === task.id)!;
      if (task.id === "shelter") {
        log(s, "避难所建成，可住4人。留住火光、食物和清水，人口就会增长。", "story", "milestone");
        return;
      }
      log(s, `${building.name}建成。${building.effect}。`, "good", "milestone");
      if (task.id === "garden")
        journal(s, "第一片菜园。建设的意义，是让明天不必重复今天的艰难。");
      if (task.id === "woodcutter")
        journal(s, "水轮转动起来。营地第一次在你离开时，继续工作。");
      return;
    }
    case "research": {
      s.technologies.push(task.id);
      experience(s, 10);
      const tech = TECHNOLOGIES.find((t) => t.id === task.id)!;
      log(s, `掌握「${tech.name}」。${tech.unlock}。`, "good", "milestone");
      if (task.id === "agents")
        journal(
          s,
          "信号里的调度程序：先提出策略，用相同的营地条件测试，再采用更好的结果。八份饭水也被写进目标。旧世界曾把一切都叫作产出，却忘了谁还需要回到火边。",
        );
      if (task.id === "forbidden") {
        s.sanity = clamp(s.sanity - 12);
        journal(s, "你读完了禁忌手稿。纸上的字迹，确实是你自己的。");
      }
      return;
    }
    case "craft": {
      const recipe = RECIPES.find((r) => r.id === task.id)!;
      changeResources(s, recipe.output);
      if (task.id === "medicine") {
        s.health = clamp(s.health + 18);
        s.sanity = clamp(s.sanity + 8);
      }
      if (task.id === "meal") {
        s.hunger = clamp(s.hunger + 38);
        s.health = clamp(s.health + 8);
        s.sanity = clamp(s.sanity + 5);
      }
      log(s, `${recipe.name}完成。${recipe.description}`, "good");
      return;
    }
    case "explore": {
      const zone = ZONES.find((z) => z.id === task.id)!;
      returnCrew(s, task);
      const visits = s.discoveries[zone.id] || 0;
      // Settle against the same visit count used for the departure preview.
      const rewards = expeditionRewards(s,zone);
      const risk = exploreRisk(s, zone.id);
      const before = { ...s.resources };
      changeResources(s, rewards);
      const gained: Cost = {};
      for (const id of Object.keys(rewards) as Resource[]) {
        const amount = Number((s.resources[id] - before[id]).toFixed(2));
        if (amount > 0) gained[id] = amount;
      }
      s.discoveries[zone.id] = visits + 1;
      experience(s, visits < zone.stories.length ? 12 : 3);
      if (task.survey) {
        s.investigations.push(zone.id);
        risk.sanity += surveyTerms(task.survey).loss;
        journal(s, evidenceText(zone.id));
      }
      const damage = risk.damage * (0.6 + random(s) * 0.4);
      s.health = clamp(s.health - damage);
      s.sanity = clamp(s.sanity - risk.sanity);
      const familiar = [
        "你循着自己留下的标记完成了补给，平安返回。",
        "你沿着熟悉的小路走了一圈，没发现新的岔路。",
        "你避开了已经辨认出的危险，记下沿途的变化，然后回到火边。",
      ];
      const story =
        visits < zone.stories.length
          ? zone.stories[visits]
          : familiar[visits % familiar.length];
      if (visits < zone.stories.length) journal(s, `${zone.name}：${story}`);
      const job = siteJob(zone);
      const lead = clues.find(c => c.id === zone.id);
      const investigation = task.survey
        ? `调查记录 · ${evidenceText(zone.id)}${task.survey.crew ? " 随行者已归队。" : ""}`
        : lead && !hasEvidence(s, zone.id) ? `可随行调查 · ${lead.lead}。` : "";
      const benefit = !visits && job ? `${job.name}每人每分钟 +1。` : "";
      const clue = visits+1 === zone.stories.length ? routeHint(s,zone)+"。" : "";
      const carried = formatCost(gained) || "仓库已满";
      log(
        s,
        `${zone.name} · ${story} ${benefit}${clue}${investigation}入库 ${carried}。生命 −${Math.round(damage)}，理智 −${Math.round(risk.sanity)}。`,
        "story",
        "discovery",
      );
      const revisit = RETURN_STORIES.find((q) => q.zone === zone.id);
      if (
        s.campaign.step === TRAIL.length &&
        revisit &&
        !s.returnVisits.includes(zone.id)
      ) {
        s.returnVisits.push(zone.id);
        journal(s, `${revisit.name}：${returnStoryText(s, revisit.id)}`);
        log(
          s,
          `${revisit.name}：旧地已有新的回应。回到「远方」读这段故事。`,
          "story",
          "milestone",
        );
      }
      return;
    }
    case "scavenge": {
      const zone = ZONES.find((z) => z.id === task.id)!;
      const pool = LOOT[zone.id];
      const count =
        2 +
        (random(s) < 0.15 + rank(s, "perception") * 0.06 ? 1 : 0) +
        returnEffects(s, zone.id).loot;
      const found: string[] = [];
      for (let i = 0; i < count; i++) {
        const rare = random(s) < 0.15 + rank(s, "luck") * 0.04;
        const ids = rare
          ? pool.filter((id) => ["radio", "cell"].includes(id))
          : pool;
        const id = ids[Math.floor(random(s) * ids.length)];
        const item = JUNK.find((j) => j.id === id)!;
        if (packWeight(s) + item.weight <= packCapacity(s)) {
          s.junk[id] = (s.junk[id] || 0) + 1;
          found.push(item.name);
        }
      }
      s.health = clamp(s.health - searchDamage(s,zone));
      experience(s, 6);
      log(
        s,
        `从${zone.name}带回${found.join("、") || "空行囊"}。每一件旧物，都有尚未耗尽的用途。`,
        "story",
        "discovery",
      );
      return;
    }
    case "ritual": {
      s.status = "won";
      s.ending = "归途";
      log(
        s,
        "远方终于有光回应。你看到一条穿过黑暗的路，也看到路上无数还未熄灭的营火。你没有独自战胜这个世界，你只是为后来的人，留下了方向。",
        "story",
      );
      journal(s, "归途：信标点亮。黑暗仍在，但它不再是全部。");
      award(s);
      return;
    }
  }
}
export function tick(s: GameState, elapsed: number): void {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return;
  const total = Math.min(3600, Math.floor(elapsed));
  for (let i = 0; i < total; i++) {
    if (s.status !== "playing" || s.event) break;
    if (s.health <= 0) {
      die(s);
      break;
    }
    s.seconds++;
    const previousFire = s.fire;
    s.fire = Math.max(0, s.fire - 1);
    if (
      s.technologies.includes("automation") &&
      s.fire < 30 &&
      s.resources.wood >= 2
    ) {
      pay(s, { wood: 2 });
      s.fire = Math.min(600, s.fire + 180);
    }
    if (previousFire > 0 && s.fire === 0)
      log(s, "篝火熄灭了。夜里更难保持理智；用2份木材重新添火。", "warning");
    s.hunger = clamp(s.hunger - 0.035 * (1 - rank(s, "endurance") * 0.02));
    s.thirst = clamp(
      s.thirst -
        (s.weather === "cold" ? 0.035 : 0.045) *
          (1 - rank(s, "endurance") * 0.02),
    );
    if (s.campCare && s.buildings.shelter) {
      for (const [type, resource, value] of [
        ["eat", "food", s.hunger],
        ["drink", "water", s.thirst],
      ] as const)
        if (value < 55 && s.resources[resource] >= 9) {
          act(s, { type });
          s.logs[s.logs.length - 1].text =
            `预留补给：${s.logs[s.logs.length - 1].text}`;
        }
    }
    let healthChange = 0;
    if (s.hunger < 15) healthChange -= 0.1;
    if (s.thirst < 15) healthChange -= 0.13;
    if (period(s) === "夜晚" && s.fire === 0)
      s.sanity = clamp(s.sanity - (s.buildings.shelter ? 0.02 : 0.055));
    if (s.weather === "cold" && !s.buildings.shelter && s.fire === 0)
      healthChange -= 0.025;
    if (s.sanity < 15) healthChange -= 0.065;
    if (s.buildings.infirmary && !s.disabled.includes("infirmary"))
      healthChange += 2 / 60;
    s.health = clamp(s.health + healthChange);
    if (s.buildings.ward && !s.disabled.includes("ward"))
      s.sanity = clamp(s.sanity + 3 / 60);
    const work = residentWork(s);
    const rates = work.rates;
    const previousTown = townName(s);
    const admitted = s.rescue.admitted;
    const arrivals = advanceTown(s, work);
    if (admitted !== s.rescue.admitted) log(s, guestRecord(s), "good", "milestone");
    if (arrivals && (previousTown !== townName(s) || population(s) === 2 || population(s) === beds(s))) {
      const note = population(s) === beds(s) ? "住房已满，打开人口册扩建。" :
        s.town.automatic ? "已自动分配岗位。" : "打开人口册分配岗位。";
      log(s, `${townName(s)} · 人口 +${arrivals}，共${population(s)}人。${note}`, "good", "milestone");
    }
    changeResources(
      s,
      Object.fromEntries(
        Object.entries(rates).map(([id, rate]) => [id, rate! / 60]),
      ),
    );
    if (s.construction?.active && s.health > 0) {
      const id = s.construction.id;
      if (!blueprintAvailable(s, id)) s.construction.active = false;
      else if (blueprintReady(s, id)) {
        s.construction.active = false;
        log(
          s,
          `${BUILDINGS.find((b) => b.id === id)!.name}材料已齐。回到蓝图确认开工。`,
          "good",
          "milestone",
        );
      } else {
        const resource = nextMaterial(s, id, s.intelligence.policy);
        if (resource && !actionReason(s, { type: "gather", id: resource }))
          act(s, { type: "gather", id: resource });
        if (!materialNeeds(s, id).some((m) => m.missing && m.gatherable)) {
          s.construction.active = false;
          log(
            s,
            blueprintReady(s, id)
              ? `${BUILDINGS.find((b) => b.id === id)!.name}材料已齐，等你确认开工。`
              : "可采集的备料完成。余下材料请从蓝图上的来源获取。",
            "good",
            "milestone",
          );
        }
      }
    }
    if (s.gathering && s.health > 0) {
      const plan = s.gathering;
      if (
        s.resources[plan.id] + 0.000001 < plan.target &&
        !actionReason(s, { type: "gather", id: plan.id })
      )
        act(s, { type: "gather", id: plan.id });
      if (s.resources[plan.id] + 0.000001 >= plan.target) {
        log(
          s,
          `${RESOURCE_NAMES[plan.id]}库存已达到目标 ${plan.target}，自动采集结束。`,
          "good",
        );
        s.gathering = null;
      }
    }
    if (
      s.buildings.recycler &&
      !s.disabled.includes("recycler") &&
      s.seconds % 30 === 0
    ) {
      const item = JUNK.find(
        (j) => !j.rare && (s.junk[j.id] || 0) > 0 && outputsFit(s, j.salvage),
      );
      if (item) {
        s.junk[item.id]!--;
        changeResources(s, item.salvage);
        log(
          s,
          `拆解台处理了${item.name}，获得${formatCost(item.salvage)}。`,
          "good",
        );
      }
    }
    if (s.seconds % DAY_SECONDS === 0) {
      const weather: Weather[] = ["clear", "rain", "fog", "cold"];
      s.weather = weather[Math.floor(random(s) * weather.length)];
      const descriptions = {
        clear: "天空放晴。林地重新清晰起来。",
        rain: "雨落在屋檐上，集水器更快地装满。",
        fog: "浓雾封住了远处的路，采集效率暂时降低。",
        cold: "冷风掠过营地。有屋顶和火，会好过许多。",
      };
      log(
        s,
        `第${Math.floor(s.seconds / DAY_SECONDS) + 1}天。${descriptions[s.weather]}`,
        "story",
      );
    }
    if (s.task && s.health > 0) {
      if (s.task.kind === "ritual") {
        s.sanity = clamp(s.sanity - (s.buildings.ward ? 0.04 : 0.12));
        if (s.fire === 0 || s.sanity < 15) {
          log(
            s,
            "火光或理智不足，仪式中断。信标仍然完好；恢复后可以重新尝试。",
            "warning",
          );
          s.task = null;
        }
      }
      if (s.task) {
        s.task.remaining--;
        if (s.task.remaining <= 0) {
          const task = { ...s.task };
          s.task = null;
          finishTask(s, task);
        }
      }
    }
    if (s.health <= 0) {
      die(s);
      break;
    }
    if (
      s.status === "playing" &&
      s.lit &&
      !s.task &&
      s.seconds >= s.nextEvent
    ) {
      s.event = INCIDENTS[Math.floor(random(s) * INCIDENTS.length)].id;
      log(s, "营地发生了一件事。做出选择之前，时间暂时停下。", "story");
    }
  }
}
export function toggleProduction(s: GameState, id: string): void {
  if (
    !s.buildings[id] ||
    ![
      "recycler",
      "generator",
      "radio",
      "collector",
      "garden",
      "woodcutter",
      "kiln",
      "infirmary",
      "library",
      "ward",
    ].includes(id)
  )
    return;
  s.disabled = s.disabled.includes(id)
    ? s.disabled.filter((key) => key !== id)
    : [...s.disabled, id];
}
export function nextGoal(s: GameState): {
  title: string;
  text: string;
  tab: string;
  action?: string;
} {
  if (s.construction && blueprintAvailable(s, s.construction.id)) {
    const id = s.construction.id,
      b = BUILDINGS.find((b) => b.id === id)!;
    if (s.construction.active || blueprintReady(s, id))
      return {
        title: blueprintReady(s, id)
          ? `${b.name} · 可以开工`
          : `正在准备${b.name}`,
        text: blueprintReady(s, id)
          ? "材料已齐。查看蓝图，确认投入材料并开始建造。"
          : "按蓝图逐项准备；冷却、体力与生产照常结算。点此查看缺口。",
        tab: "camp",
        action: `build:${id}`,
      };
  }
  if (s.campaign.step === TRAIL.length) {
    const next = RETURN_STORIES.find((q) => !s.quests[q.id]);
    if (next)
      return {
        title: next.name,
        text: s.returnVisits.includes(next.zone!)
          ? "回访的人有话想说。读完故事，再决定把材料留给什么。"
          : `回到${ZONES.find((z) => z.id === next.zone)!.name}，看看你留下的路现在通向谁。`,
        tab: "explore",
        action: s.returnVisits.includes(next.zone!)
          ? `quest:${next.id}`
          : `explore:${next.zone}`,
      };
    return {
      title: "旧路已有灯",
      text: "三处旧地有了新的安排。继续寻找旧物、经营营地，或带着这些笔记再次出发。",
      tab: "explore",
    };
  }
  if (s.ending && s.campaign.step < TRAIL.length) {
    const step = TRAIL[s.campaign.step];
    return {
      title: step.name,
      text: `第二章 · ${step.place}。${trailText(s, step)}`,
      tab: "trail",
      action: `trail:${step.id}`,
    };
  }
  if (s.buildings.shelter && !s.buildings.workbench && available(s) > 0)
    return {
      title: "分配营地劳力",
      text: "安排伐木和采石，凑齐工作台需要的16木材和8石料。",
      tab: "camp", action: "town",
    };
  if (s.buildings.workbench && population(s) === beds(s) &&
      s.buildings.shelter && !s.buildings.loft && !s.buildings.collector)
    return {
      title: "扩建避难所", text: "住房已满。搭建阁楼可让营地从4人扩至16人。",
      tab: "camp", action: "build:loft",
    };
  if (population(s) === beds(s) && s.buildings.loft && s.buildings.collector &&
      s.buildings.garden && !s.buildings.cottages && !s.buildings.woodcutter)
    return {
      title: "沿水渠修建长街", text: "把住房扩至64人，开放营造岗位。之后可以持续建设住宅。",
      tab: "camp", action: "build:cottages",
    };
  if (population(s) === beds(s) && s.buildings.cottages && !s.town.jobs.housing && !s.buildings.kiln)
    return {
      title: "安排营造人手", text: "分配营造岗位或开启自动分工，用木材和石料继续扩建。",
      tab: "camp", action: "town",
    };
  const steps: {
    type: "fire" | "build" | "research" | "explore" | "ritual";
    id: string;
    title: string;
    text: string;
  }[] = [
    {
      type: "fire",
      id: "",
      title: "让房间亮起来",
      text: "用3份木材点燃篝火。光会让更多选择出现。",
    },
    {
      type: "build",
      id: "shelter",
      title: "搭起避难所",
      text: "收集12木材、6石料。让第一个夜晚有处可躲。",
    },
    {
      type: "build",
      id: "workbench",
      title: "把想法变成工具",
      text: "建造工作台。林缘和河岸的远征可以获得研究所需的知识。",
    },
    {
      type: "research",
      id: "tools",
      title: "掌握石制工具",
      text: "研究石制工具，提高产量并获得纤维。",
    },
    {
      type: "research",
      id: "waterworks",
      title: "先留住水",
      text: "研究引水工程，开启集水器。",
    },
    {
      type: "build",
      id: "collector",
      title: "让营地留住每一滴水",
      text: "建造集水器。自动生产会在你探索时继续运转。",
    },
    {
      type: "research",
      id: "harvesting",
      title: "认识能吃的东西",
      text: "研究采食经验，提高食物采集与进食效果。",
    },
    {
      type: "research",
      id: "agriculture",
      title: "为明天留下一片土地",
      text: "研究简易农业，让营地开始自己生产食物。",
    },
    {
      type: "build",
      id: "garden",
      title: "让营地养活自己",
      text: "建造菜园。它每分钟消耗2清水，产出4食物。",
    },
    {
      type: "research",
      id: "logging",
      title: "把流水变成力量",
      text: "研究水力伐木，然后建造伐木装置。",
    },
    {
      type: "build",
      id: "woodcutter",
      title: "腾出双手",
      text: "建成伐木装置，把时间留给远方。",
    },
    {
      type: "research",
      id: "cartography",
      title: "把记忆画在同一张纸上",
      text: "整理残图，开启旧镇和新的故事。",
    },
    {
      type: "explore",
      id: "ruins",
      title: "找到第一枚印记",
      text: "准备补给，前往失落旧镇。也许那里还留着谁的声音。",
    },
    {
      type: "research",
      id: "masonry",
      title: "打开山的骨骼",
      text: "研究石工，开始采集铁矿。",
    },
    {
      type: "research",
      id: "smelting",
      title: "让矿石成为工具",
      text: "研究冶炼。熔炉需要铁矿与木材。",
    },
    {
      type: "build",
      id: "kiln",
      title: "建起一座熔炉",
      text: "建造熔炉，为机械准备铁锭。",
    },
    {
      type: "research",
      id: "gears",
      title: "让机械彼此咬合",
      text: "研究齿轮传动，在工作台制作齿轮。",
    },
    {
      type: "research",
      id: "automation",
      title: "让营地学会照顾自己",
      text: "研究自动调节，提升生产效率并自动添柴。",
    },
    {
      type: "research",
      id: "astronomy",
      title: "读懂没有星星的天空",
      text: "研究星图解读，前往观星台。",
    },
    {
      type: "explore",
      id: "observatory",
      title: "取回守望的印记",
      text: "带足补给前往观星台。恢复生命和理智后再出发。",
    },
    {
      type: "research",
      id: "resonance",
      title: "找到光的频率",
      text: "研究共鸣理论。守夜灯可以减轻下一段远征的代价。",
    },
    {
      type: "explore",
      id: "rift",
      title: "取回最后一枚印记",
      text: "前往寂静裂隙。另一侧的光，还不知道你的名字。",
    },
    {
      type: "build",
      id: "beacon",
      title: "建成归途信标",
      text: "将三枚不同遗迹的印记嵌进塔身，把它们连接成一条路。",
    },
    {
      type: "ritual",
      id: "",
      title: "守住最后一束光",
      text: "吃饱、喝水、恢复理智，再启动90秒的仪式。",
    },
  ];
  const step = steps.find((step) =>
    step.type === "fire"
      ? !s.lit
      : step.type === "build"
        ? !s.buildings[step.id]
        : step.type === "research"
          ? !s.technologies.includes(step.id)
          : step.type === "explore"
            ? !s.discoveries[step.id]
            : !s.ending,
  );
  if (step?.type === "explore") {
    const target=place(step.id);
    const start=routeStart(s,target);
    if(start!==target) return {
      title: `先去${start.name}探路`, text:`顺着沿途线索找到${target.name}。`,
      tab:"explore", action:`explore:${start.id}`,
    };
  }
  const research = step?.type === "research" && TECHNOLOGIES.find(t => t.id === step.id);
  if (research && s.resources.knowledge < (research.cost.knowledge || 0)) {
    const zone=knowledgeSource(s);
    return {
      title: `去${zone.name}寻找知识`, text: `为${research.name}准备知识。这一趟可带回 ${expeditionRewards(s,zone).knowledge} 知识。`,
      tab: "explore", action: `explore:${zone.id}`,
    };
  }
  return step
    ? {
        title: step.title,
        text: step.text,
        tab:
          step.type === "research"
            ? "research"
            : step.type === "explore"
              ? "explore"
              : "camp",
        action: step.type + (step.id ? ":" + step.id : ""),
      }
    : {
        title: "光已经回应",
        text: "你可以继续探索、回应荒野的故事，或带着命运开始新一轮。",
        tab: "journal",
      };
}
