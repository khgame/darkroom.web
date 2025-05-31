import type { Cost, GameState, Job, SurveyMode, SurveyOrder, Task } from "./model.ts";
import { JOBS, available, balanceJobs, jobRate } from "./settlement.ts";
import { ZONES } from "./content.ts";

export const clues: { id: string; visit: number; job: Job; lead: string; title: string }[] = [
  { id: "river", visit: 3, job: "water", lead: "沿支流找回漂走的纸片", title: "干燥的星图" },
  { id: "ruins", visit: 3, job: "knowledge", lead: "去地下档案室核对墨迹", title: "未干的名单" },
  {
    id: "observatory",
    visit: 2,
    job: "knowledge",
    lead: "把镜筒对准没有星星的方向",
    title: "异常频率",
  },
  { id: "rift", visit: 2, job: "wood", lead: "穿过裂隙清点对岸的火光", title: "另一座营地" },
];

export const hasEvidence = (s: GameState, id: string) => {
  const clue = clues.find((c) => c.id === id);
  return !!clue && (s.investigations.includes(id) || s.discoveries[id] >= clue.visit);
};
export function evidenceText(id: string) {
  const clue = clues.find((c) => c.id === id)!;
  const z = ZONES.find((z) => z.id === id)!;
  return z.name + "：" + z.stories[clue.visit - 1];
}

export const methods: {
  id: SurveyMode;
  name: string;
  tech?: string;
  extra: number;
  sanity: number;
  cost: Cost;
}[] = [
  { id: "walk", name: "步行追查", extra: 30, sanity: 4, cost: { food: 1, water: 1 } },
  {
    id: "chart",
    name: "星图测向",
    tech: "astronomy",
    extra: 14,
    sanity: 4,
    cost: { knowledge: 3 },
  },
  { id: "shield", name: "符文护行", tech: "wards", extra: 24, sanity: 0, cost: { crystal: 1 } },
  { id: "ink", name: "手稿拓印", tech: "forbidden", extra: 5, sanity: 10, cost: {} },
];

export function surveyCrew(s: GameState, id: string) {
  const clue = clues.find((c) => c.id === id);
  if (!clue) return;
  if (available(s) > 0) return "idle";
  if (s.town.jobs[clue.job] > 0) return clue.job;
  return JOBS.find((j) => s.town.jobs[j.id] > 0)?.id;
}

export function surveyTerms(order: SurveyOrder) {
  const method = methods.find((m) => m.id === order.mode)!;
  return {
    ...method,
    seconds: order.crew ? Math.ceil(method.extra / 2) : method.extra,
    loss: order.crew ? Math.ceil(method.sanity / 2) : method.sanity,
  };
}

export function crewNote(s: GameState, crew: SurveyOrder["crew"]) {
  if (!crew) return "独行";
  if (crew === "idle") return "空闲 1 人随行";
  const job = JOBS.find((j) => j.id === crew)!;
  const rate = job.facility && s.disabled.includes(job.facility) ? 0 : jobRate(s, job);
  return `${job.name} 1 人随行 · ${job.name}产能 −${rate}/分`;
}

// At this point the task must already have left the active slot.
export function returnCrew(s: GameState, task: Task | null) {
  const crew = task?.survey?.crew;
  if (!crew) return;
  if (s.town.automatic) balanceJobs(s);
  else if (crew !== "idle") s.town.jobs[crew]++;
}
