import type { Building, Cost, GameState, Job } from "./model.ts";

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
    description: "把房梁下的空间隔成几间通铺。",
    cost: { wood: 14, stone: 6 },
    effect: "住房容量 4 → 16 人",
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
    description: "沿着水渠修一条街，把新住宅接入营地。",
    cost: { wood: 28, stone: 18, fiber: 8 },
    effect: "住房容量 16 → 64 人，开放营造岗位，持续扩建住宅",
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

export const JOBS: {
  id: Job;
  name: string;
  rate: number;
  facility?: string;
  site?: string;
}[] = [
  { id: "wood", site: "forest", name: "伐木", rate: 6 },
  { id: "stone", site: "quarry", name: "采石", rate: 4 },
  { id: "water", site: "river", name: "汲水", rate: 4, facility: "collector" },
  { id: "food", site: "marsh", name: "务农", rate: 3, facility: "garden" },
  { id: "knowledge", name: "研习", rate: 1, facility: "workbench" },
  { id: "housing", name: "营造", rate: 6, facility: "cottages" },
];

export function jobRate(s: GameState, job: (typeof JOBS)[number]) {
  return job.rate + (job.site && s.discoveries[job.site] ? 1 : 0);
}

export const RESERVE = 2;
export const RATION = 0.5;
export const INTERVAL = 20;
export const emptyTown = (): GameState["town"] => ({
  population: 1,
  jobs: { wood: 0, stone: 0, water: 0, food: 0, knowledge: 0, housing: 0 },
  automatic: false,
  growthSeconds: 0,
  housing: 0,
  labor: 0,
});
export const population = (s: GameState) => s.town.population;
export const available = (s: GameState) =>
  population(s) - 1 - away(s) - Object.values(s.town.jobs).reduce((a, b) => a + b, 0);
export const beds = (s: GameState) =>
  (s.rescue.plan === "lodge" && s.campaign.completedAt !== null ? PARTY : 0) +
  (s.buildings.cottages
    ? 64 + s.town.housing
    : s.buildings.loft
      ? 16
      : s.buildings.shelter
        ? 4
        : 1);
export const townName = (s: GameState) => {
  const n = population(s);
  return n >= 10000
    ? "万家灯火"
    : n >= 1000
      ? "山间城市"
      : n >= 64
        ? "河谷小镇"
        : n >= 8
          ? "林间村落"
          : "篝火营地";
};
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

// Assign whole groups, with enough workers to feed the town before expansion.
// Recalculate only on arrivals or construction, never once per inhabitant.
export function balanceJobs(s: GameState) {
  if (!s.town.automatic) return;
  const n = population(s) - 1 - away(s);
  const jobs = emptyTown().jobs;
  let free = n;
  function staff(id: Job, wanted: number) {
    if (!jobAvailable(s, id)) return;
    jobs[id] = Math.min(free, wanted);
    free -= jobs[id];
  }
  staff("food", Math.ceil(n / 5));
  staff("water", Math.ceil(n / 6));
  staff("housing", Math.floor(n / 10));
  staff("knowledge", Math.floor(n / 12));
  staff("stone", Math.floor(free * 0.4));
  staff("wood", free);
  s.town.jobs = jobs;
}

// All flows are per minute. Net out concurrent production and consumption
// before applying storage limits so a large town can feed itself in real time.
export function shifts(s: GameState, base: Cost) {
  const { jobs, labor } = s.town;
  const demand = (population(s) - 1) * RATION;
  const rates: Cost = { ...base };
  const short: ("food" | "water")[] = [];
  const need: ("food" | "water")[] = [];
  const space = beds(s) - population(s) - reservedBeds(s);
  // Recruitment slows relative to city size. A fixed percentage every
  // twenty seconds would multiply the population out of scale in one run.
  const n = population(s);
  const batch = Math.min(
    space,
    Math.max(1, Math.floor(Math.min(n / 5, 2 * Math.sqrt(n)))),
  );
  for (const job of JOBS) {
    if (
      job.id === "housing" ||
      !jobs[job.id] ||
      (job.facility && s.disabled.includes(job.facility))
    )
      continue;
    rates[job.id] = (rates[job.id] || 0) + jobRate(s, job) * jobs[job.id];
  }
  for (const id of ["food", "water"] as const) {
    const gross = rates[id] || 0;
    const stock = Math.max(0, s.resources[id] - RESERVE);
    if (gross + stock * 60 + 1e-7 < demand) short.push(id);
    if (gross + stock + 1e-7 < demand + batch * RATION) need.push(id);
    if (demand)
      rates[id] = Math.max(gross - demand, Math.min(gross, 0) - stock * 60);
  }
  if (short.length) {
    for (const id of ["wood", "stone", "knowledge"] as const) {
      if (base[id] !== undefined) rates[id] = base[id];
      else delete rates[id];
    }
  }
  // One housing place takes ten worker-seconds, two wood and one stone.
  // Keep enough spare housing for the next waves without draining the camp.
  const target = Math.max(16, Math.ceil(population(s) / 2));
  const building = jobs.housing > 0 && !short.length && space < target;
  const effort = labor + (building ? jobs.housing : 0);
  const materials = Math.max(
    0,
    Math.floor(
      Math.min(
        (s.resources.wood + (rates.wood || 0) / 60 - 16) / 2,
        s.resources.stone + (rates.stone || 0) / 60 - 8,
      ) + 1e-7,
    ),
  );
  const built = building
    ? Math.min(
        Math.floor(effort / 10),
        materials,
        target - space,
        Number.MAX_SAFE_INTEGER - beds(s) - (readyForRescue(s) && s.rescue.plan === "lodge" ? PARTY : 0),
      )
    : 0;
  if (built) {
    rates.wood = (rates.wood || 0) - built * 120;
    rates.stone = (rates.stone || 0) - built * 60;
  }
  const nextLabor = Math.min(9, effort - built * 10);
  const blocked = !s.buildings.shelter
    ? "需要避难所"
    : !space
      ? reservedBeds(s) ? "为归队留床" : "住房已满"
      : !s.fire
        ? "篝火熄灭"
        : need.length
          ? "补给不足"
          : "";
  const construction = !jobs.housing
    ? ""
    : short.length
      ? "缺饭水"
      : !building
        ? "空房充足"
        : !materials
          ? "缺木石"
          : "扩建中";
  return {
    rates,
    demand,
    short,
    need,
    batch,
    blocked,
    built,
    nextLabor,
    construction,
  };
}

export function advanceTown(s: GameState, work: ReturnType<typeof shifts>) {
  const town = s.town;
  town.housing += work.built;
  town.labor = work.nextLabor;
  if (work.blocked) return 0;
  town.growthSeconds++;
  if (town.growthSeconds < INTERVAL) return 0;
  town.growthSeconds = 0;
  s.rescue.admitted += Math.min(work.batch, pendingGuests(s));
  town.population += work.batch;
  balanceJobs(s);
  return work.batch;
}

// A companion is still fed at home but cannot work two shifts at once.
export function away(s: GameState) {
  return s.task?.kind === "explore" && s.task.survey?.crew ? 1 : 0;
}

export const PARTY = 7;
export const emptyRescue = (): GameState["rescue"] => ({
  plan: "beds", admitted: 0,
});
export const readyForRescue = (s: GameState) =>
  !!s.campaign.choices.avalanche && !s.campaign.choices.hearth;
export function reservedBeds(s: GameState) {
  if (!readyForRescue(s) || s.rescue.plan !== "beds") return 0;
  return Math.min(PARTY, beds(s) - population(s));
}
export function pendingGuests(s: GameState) {
  return s.campaign.completedAt !== null && s.rescue.plan === "beds"
    ? PARTY - s.rescue.admitted : 0;
}
export function canRelay(s: GameState) {
  return s.campaign.choices.bridge === "shared" || s.campaign.choices.power === "share";
}
export function provisionHearth(s: GameState, cost: Cost) {
  if (s.rescue.plan === "lodge") {
    cost.wood = (cost.wood || 0) + PARTY * 2;
    cost.stone = (cost.stone || 0) + PARTY;
  } else if (s.rescue.plan === "relay") {
    cost.food = Math.max(0, (cost.food || 0) - 3);
    cost.water = Math.max(0, (cost.water || 0) - 3);
  }
}
// Called exactly once, after the last decision. The free beds and the
// annex are physical capacity; guests waiting for housing have no jobs.
export function settleParty(s: GameState) {
  const n = s.rescue.plan === "relay" ? 0 :
    Math.min(PARTY, beds(s) - population(s));
  s.town.population += n;
  s.rescue.admitted = n;
  balanceJobs(s);
}
export function guestRecord(s: GameState) {
  const local = s.rescue.admitted;
  return `接回七人 · 入住 ${local} 人，暂住 ${pendingGuests(s)} 人，下游 ${s.rescue.plan === "relay" ? PARTY : 0} 人。`;
}
