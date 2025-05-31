import type { Building, Cost, GameState, Job, Resource } from "./model.ts";

// Upgrades are one-off blueprints. Their own IDs keep existing counts, orders
// and in-flight construction intact when a v1 save gains this system.
export const UPGRADES: Building[] = [
  {
    id: "loft",
    name: "避难所Ⅱ · 阁楼",
    max: 1,
    seconds: 12,
    upgrade: {
      base: "shelter",
      needs: ["shelter", "workbench"],
      population: 2,
    },
    description: "用工作台锯出榫口，在房梁下搭两张铺。",
    cost: { wood: 14, stone: 6 },
    effect: "人口上限 2 → 4，林缘和河岸的来客有地方住了",
  },
  {
    id: "cottages",
    name: "避难所Ⅲ · 长街",
    max: 1,
    seconds: 24,
    upgrade: {
      base: "shelter",
      needs: ["loft", "collector", "garden"],
      population: 3,
    },
    description: "顺着菜园的水渠，在街边添三间屋。",
    cost: { wood: 28, stone: 18, fiber: 8 },
    effect: "人口上限 4 → 7，为远方归来的人留出床位",
  },
  {
    id: "cistern",
    name: "集水器Ⅱ · 蓄水池",
    max: 1,
    seconds: 16,
    upgrade: { base: "collector", needs: ["collector"], population: 2 },
    description: "石砌的池壁接住了屋檐下原本流失的水。",
    cost: { stone: 12, wood: 8, fiber: 4 },
    effect: "每座集水器基础产水 6 → 9 份/分",
  },
  {
    id: "terrace",
    name: "菜园Ⅱ · 梯田",
    max: 1,
    seconds: 18,
    upgrade: { base: "garden", needs: ["garden"], population: 3 },
    description: "用石埂把坡地分层，同一股水能浇两片地。",
    cost: { wood: 12, stone: 10, fiber: 6 },
    effect: "每座菜园基础产粮 4 → 6 份/分，用水不变",
  },
  {
    id: "sawmill",
    name: "伐木装置Ⅱ · 锯木坊",
    max: 1,
    seconds: 20,
    upgrade: { base: "woodcutter", needs: ["woodcutter"], population: 4 },
    description: "守在水轮旁的两个人，终于不用轮流推同一把锯。",
    cost: { wood: 16, stone: 12, metal: 3 },
    effect: "每座伐木装置基础产木 8 → 12 份/分",
  },
];

export const PEOPLE = [
  {
    id: "he",
    name: "阿禾",
    from: "第一夜",
    story: "屋外有人敲门。她把斧头放在门槛上，问能不能用一捆柴换一夜安稳。",
    met: (s: GameState) => !!s.buildings.shelter,
  },
  {
    id: "lin",
    name: "小桐",
    from: "林缘",
    story: "树上的路标是他刻的。他想在屋旁种一棵新树。",
    met: (s: GameState) => !!s.discoveries.forest,
  },
  {
    id: "an",
    name: "安婆婆",
    from: "河岸",
    story: "她带来一把种子，问这里的水够不够浇一畦菜。",
    met: (s: GameState) => !!s.discoveries.river,
  },
  {
    id: "xu",
    name: "老徐",
    from: "失落旧镇",
    story: "砌墙的泥刀还在，他想给新街砌第一块砖。",
    met: (s: GameState) => !!s.discoveries.ruins,
  },
  {
    id: "xing",
    name: "星野",
    from: "荒废观星台",
    story: "他带着一摞星图，想找一盏能彻夜亮着的灯。",
    met: (s: GameState) =>
      !!s.discoveries.observatory || s.quests.settlement === "shelter",
  },
  {
    id: "ling",
    name: "铃",
    from: "第二章归途",
    story: "收音机终于安静下来。铃想在火边留一张自己的椅子。",
    met: (s: GameState) => s.campaign.completedAt !== null,
  },
];
export const JOBS: {
  id: Job;
  name: string;
  rate: number;
  facility?: string;
}[] = [
  { id: "rest", name: "休息", rate: 0 },
  { id: "wood", name: "伐木", rate: 6 },
  { id: "stone", name: "采石", rate: 4 },
  { id: "water", name: "汲水", rate: 4, facility: "collector" },
  { id: "food", name: "务农", rate: 3, facility: "garden" },
  { id: "knowledge", name: "研习", rate: 1, facility: "workbench" },
];
export const WELCOME: Cost = { food: 2, water: 2 };
export const RESERVE = 2;
export const RATION = 0.5;
export const population = (s: GameState) => 1 + Object.keys(s.residents).length;
export const beds = (s: GameState) =>
  s.buildings.cottages ? 7 : s.buildings.loft ? 4 : s.buildings.shelter ? 2 : 1;
export const townName = (s: GameState) =>
  population(s) >= 5
    ? "灯火小城"
    : population(s) >= 3
      ? "林间村落"
      : "篝火营地";
export const waiting = (s: GameState) =>
  PEOPLE.filter((p) => p.met(s) && !s.residents[p.id]);
export const nextHousing = (s: GameState) =>
  UPGRADES.find((b) => b.upgrade?.base === "shelter" && !s.buildings[b.id]);

export function upgradeReady(s: GameState, b: Building) {
  return (
    !b.upgrade ||
    (b.upgrade.needs.every((id) => !!s.buildings[id]) &&
      population(s) >= b.upgrade.population)
  );
}

export function jobAvailable(s: GameState, job: Job) {
  return JOBS.some(
    (j) => j.id === job && (!j.facility || !!s.buildings[j.facility]),
  );
}

// Each second, pay for productive shifts only. Cap output against what the
// other facilities will actually leave available in storage this tick.
export function shifts(
  s: GameState,
  caps: Record<Resource, number>,
  base: Cost,
) {
  const rates: Cost = {};
  const status: Record<string, string> = {};
  let working = 0;
  for (const [person, id] of Object.entries(s.residents)) {
    const job = JOBS.find((j) => j.id === id)!;
    if (id === "rest") status[person] = "休息";
    else if (job.facility && s.disabled.includes(job.facility))
      status[person] = "设施停产";
    else {
      const room =
        (caps[id] - s.resources[id]) * 60 - (base[id] || 0) - (rates[id] || 0);
      if (room <= 0.000001) status[person] = "仓满";
      else {
        const output = Math.min(job.rate, room);
        rates[id] = (rates[id] || 0) + output;
        working += output / job.rate;
        status[person] = "当班";
      }
    }
  }
  const consumption = working * RATION;
  const short = (["food", "water"] as const).filter(
    (id) =>
      consumption > 0 &&
      s.resources[id] + Math.min(0, base[id] || 0) / 60 <
        RESERVE + consumption / 60,
  );
  if (short.length) {
    for (const id of Object.keys(status))
      if (status[id] === "当班") status[id] = "缺饭水";
    return { rates: {} as Cost, status, consumption: 0, short };
  }
  if (consumption) {
    rates.food = (rates.food || 0) - consumption;
    rates.water = (rates.water || 0) - consumption;
  }
  return { rates, status, consumption, short };
}
