export type Resource =
  | "wood"
  | "stone"
  | "food"
  | "water"
  | "fiber"
  | "herb"
  | "ore"
  | "metal"
  | "gear"
  | "crystal"
  | "knowledge"
  | "seal"
  | "scrap"
  | "circuit"
  | "charge";
export type Cost = Partial<Record<Resource, number>>;
export type Status = "ready" | "playing" | "paused" | "dead" | "won";
export type Weather = "clear" | "rain" | "fog" | "cold";
export type SurveyMode = "walk" | "chart" | "shield" | "ink";
export type RescuePlan = "beds" | "lodge" | "relay";
export interface SurveyOrder {
  mode: SurveyMode;
  crew?: Job | "idle";
}
export interface Task {
  survey?: SurveyOrder;
  kind:
    | "build"
    | "research"
    | "explore"
    | "craft"
    | "ritual"
    | "scavenge"
    | "experiment"
    | "trail";
  id: string;
  remaining: number;
  total: number;
  choice?: string;
}
export interface Log {
  id: number;
  time: number;
  text: string;
  kind: "story" | "good" | "warning" | "action";
  topic?: "discovery" | "milestone";
}
export interface Meta {
  fate: number;
  runs: number;
  perks: string[];
  journal: string[];
  best: number;
}
export type SpecialId =
  | "strength"
  | "perception"
  | "endurance"
  | "charisma"
  | "intelligence"
  | "agility"
  | "luck";
export type JunkId = "can" | "radio" | "cell" | "coat" | "wrench" | "clock";
export interface Character {
  attributes: Record<SpecialId, number>;
  points: number;
  xp: number;
  level: number;
}
export interface Campaign {
  step: number;
  choices: Record<string, string>;
  startedAt: number | null;
  completedAt: number | null;
}
export interface QuestChoice {
  id: string;
  label: string;
  description: string;
  cost: Cost;
  rewards: Cost;
  check?: { attribute: SpecialId; value: number };
  building?: string;
  outcome: string;
}
export interface Quest {
  id: string;
  name: string;
  text: string;
  zone?: string;
  building?: string;
  choices: QuestChoice[];
}
export interface Recipe extends Definition {
  output: Cost;
}
export interface PlannerPolicy {
  mode: "ordered" | "adaptive";
  reserve: number;
}
export interface PlanScore {
  seconds: number | null;
  supplies: number;
  health: number;
}
export interface PlannerReport {
  building: string;
  generation: number;
  baseline: PlannerPolicy;
  candidate: PlannerPolicy;
  before: PlanScore;
  after: PlanScore;
  improved: boolean;
  deployed: boolean;
}
export interface Intelligence {
  generation: number;
  policy: PlannerPolicy;
  report: PlannerReport | null;
}
export type Job = "housing" | "wood" | "stone" | "water" | "food" | "knowledge";
export interface GameState {
  town: {
    population: number;
    jobs: Record<Job, number>;
    automatic: boolean;
    growthSeconds: number;
    housing: number;
    labor: number;
  };
  version: 1;
  status: Status;
  seconds: number;
  resources: Record<Resource, number>;
  character: Character;
  junk: Partial<Record<JunkId, number>>;
  quests: Record<string, string>;
  campaign: Campaign;
  gathering: { id: Resource; target: number } | null;
  campCare: boolean;
  construction: { id: string; active: boolean } | null;
  intelligence: Intelligence;
  returnVisits: string[];
  health: number;
  hunger: number;
  thirst: number;
  sanity: number;
  fire: number;
  lit: boolean;
  buildings: Record<string, number>;
  technologies: string[];
  discoveries: Record<string, number>;
  investigations: string[];
  rescue: { plan: RescuePlan; admitted: number };
  disabled: string[];
  cooldowns: Record<string, number>;
  cooldownStarted: Record<string, number>;
  task: Task | null;
  weather: Weather;
  event: string | null;
  nextEvent: number;
  rng: number;
  worldSeed: number;
  logs: Log[];
  logId: number;
  meta: Meta;
  awarded: boolean;
  ending: string | null;
}
export interface Definition {
  id: string;
  name: string;
  description: string;
  cost: Cost;
  seconds: number;
  requires?: string[];
}
export interface Building extends Definition {
  upgrade?: { base: string; needs: string[]; population: number };
  effect: string;
  max: number;
}
export interface Technology extends Definition {
  unlock: string;
}
export interface Zone extends Definition {
  via?: string;
  seal?: string;
  rewards: Cost;
  danger: number;
  sanity: number;
  stories: string[];
}
export interface Choice {
  label: string;
  hint: string;
  resources?: Cost;
  health?: number;
  sanity?: number;
  journal?: string;
}
export interface Incident {
  id: string;
  title: string;
  text: string;
  choices: Choice[];
}
export type Action =
  | {
      type:
        | "start"
        | "pause"
        | "resume"
        | "eat"
        | "drink"
        | "rest"
        | "fire"
        | "cancel"
        | "continue";
    }
  | { type: "auto-jobs"; enabled: boolean }
  | { type: "rescue"; plan: RescuePlan }
  | { type: "survey"; id: string; mode: SurveyMode; assisted: boolean }
  | { type: "assign"; job: Job; count: number }
  | { type: "gather"; id: Resource }
  | { type: "gather-plan"; id: Resource; target: number }
  | { type: "stop-gathering" }
  | { type: "care"; enabled: boolean }
  | { type: "prepare-build" | "experiment"; id: string }
  | { type: "stop-construction" }
  | { type: "deploy-plan" }
  | { type: "build" | "research" | "explore" | "craft"; id: string }
  | { type: "upgrade"; id: SpecialId }
  | { type: "dismantle"; id: JunkId }
  | { type: "quest"; id: string; choice: string }
  | { type: "trail"; id: string; choice: string }
  | { type: "scavenge"; id: string }
  | { type: "choose"; index: number }
  | { type: "ritual" }
  | { type: "rebirth" }
  | { type: "perk"; id: string };
