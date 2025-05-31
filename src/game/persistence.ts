import { clues, hasEvidence, methods } from "./investigation.ts";
import { canRelay, emptyRescue, PARTY, readyForRescue, INTERVAL, JOBS, UPGRADES, available, beds, emptyTown, jobAvailable, population, upgradeReady } from "./settlement.ts";
import { canReach, landmarks, place } from "./exploration.ts";
import { createCharacter } from "./character.ts";
import { TRAIL, createCampaign, signalReady, signalTested } from "./campaign.ts";
import { JUNK, SPECIAL } from "./rpg-content.ts";
import { ALL_QUESTS, RETURN_STORIES } from "./return-stories.ts";
import {
  BUILDINGS,
  GATHER,
  INCIDENTS,
  PERKS,
  RECIPES,
  RESOURCES,
  TECHNOLOGIES,
  ZONES,
} from "./content.ts";
import { CAPS, createGame, gatherInterval, log, tick } from "./engine.ts";
import { blueprintAvailable } from "./planning.ts";
import type { GameState, Resource } from "./model.ts";

export const SAVE_KEY = "darkroom.save.v1";
type Envelope = { version: 1; savedAt: number; state: GameState };
const finite = (
  value: unknown,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
// Replace retired roster prompts in old logs without changing story entries.
function populationNote(text: string) {
  if (/^避难所建成。.*在门外等你。打开人口册/.test(text))
    return "避难所建成。留住火光、食物和清水，人口就会增长。";
  if (/遇到了.+。(先给避难所添床位|在人口册邀请入住)。$/.test(text))
    return "旅途中遇到了其他幸存者。";
  if (text.includes("住了下来，先去伐木。可在人口册换岗。"))
    return "人口 +1，新增伐木劳力 1 人。";
  return text
    .replace(/^\S{1,4} · (休息|伐木|采石|汲水|务农|研习)。$/, "调整分工 · $1。")
    .replace(/^(避难所[ⅡⅢ] · .+建成。)人口上限.*$/, "$1住房已扩建。");
}
export function parseSave(text: string): Envelope {
  if (text.length > 1_000_000) throw new Error("存档过大");
  const data: unknown = JSON.parse(text);
  if (
    !record(data) ||
    data.version !== 1 ||
    !finite(data.savedAt) ||
    !record(data.state)
  )
    throw new Error("存档格式或版本不兼容");
  const s = data.state;
  // Earlier v1 saves predate world terrain; migrate their current seed once.
  if (s.worldSeed === undefined) s.worldSeed = s.rng;
  // v1 expands additively: only newly introduced fields receive defaults.
  if (record(s.resources))
    for (const id of ["scrap", "circuit", "charge"])
      if (s.resources[id] === undefined) s.resources[id] = 0;
  if (s.character === undefined) s.character = createCharacter();
  if (s.junk === undefined) s.junk = {};
  if (s.quests === undefined) s.quests = {};
  if (s.campaign === undefined) s.campaign = createCampaign();
  if (s.rescue === undefined) s.rescue = emptyRescue();
  if (s.investigations === undefined) s.investigations = [];
  // Legacy saves stored one job per resident. Count jobs once and discard the
  // old keys. Idle residents contribute to population without taking a post.
  const hasRoster = s.town === undefined && s.residents !== undefined;
  if (s.town === undefined) {
    const migrated = emptyTown();
    if (s.residents !== undefined) {
      if (!record(s.residents)) throw new Error("旧人口记录无效");
      for (const id of Object.values(s.residents)) {
        migrated.population++;
        if (id === "rest") continue;
        const job = JOBS.find((j) => j.id === id && id !== "housing");
        if (!job) throw new Error("旧岗位无效");
        migrated.jobs[job.id]++;
      }
    }
    s.town = migrated;
  }
  if (s.gathering === undefined) s.gathering = null;
  if (s.campCare === undefined) s.campCare = false;
  if (s.returnVisits === undefined) s.returnVisits = [];
  const campaign = s.campaign;
  if (
    !record(campaign) ||
    !finite(campaign.step, 0, TRAIL.length) ||
    !Number.isInteger(campaign.step) ||
    !record(campaign.choices)
  )
    throw new Error("旅途进度无效");
  const completed = TRAIL.slice(0, campaign.step as number);
  if (
    Object.keys(campaign.choices).length !== completed.length ||
    !completed.every((step) =>
      step.choices.some(
        (c) => c.id === (campaign.choices as Record<string, unknown>)[step.id],
      ),
    )
  )
    throw new Error("旅途选择无效");
  for (const key of ["startedAt", "completedAt"])
    if (
      campaign[key] !== null &&
      (!finite(campaign[key], 0, s.seconds as number) ||
        !Number.isInteger(campaign[key]))
    )
      throw new Error("旅途时间无效");
  if (
    (campaign.completedAt !== null) !== (campaign.step === TRAIL.length) ||
    ((campaign.step as number) > 0 && campaign.startedAt === null)
  )
    throw new Error("旅途结局无效");
  const character = s.character;
  if (
    !record(character) ||
    !record(character.attributes) ||
    !SPECIAL.every(
      (a) =>
        finite(
          (character.attributes as Record<string, unknown>)[a.id],
          1,
          10,
        ) &&
        Number.isInteger(
          (character.attributes as Record<string, unknown>)[a.id],
        ),
    ) ||
    !finite(character.points, 0, 1000) ||
    !Number.isInteger(character.points) ||
    !finite(character.level, 1, 20) ||
    !Number.isInteger(character.level) ||
    !finite(character.xp, 0, (character.level as number) * 50) ||
    !Number.isInteger(character.xp)
  )
    throw new Error("人物数据无效");
  if (
    !record(s.junk) ||
    !Object.entries(s.junk).every(
      ([id, n]) =>
        JUNK.some((j) => j.id === id) &&
        finite(n, 0, 1000) &&
        Number.isInteger(n),
    )
  )
    throw new Error("旧物数据无效");
  if (
    !record(s.quests) ||
    !Object.entries(s.quests).every(([id, choice]) =>
      ALL_QUESTS.some(
        (q) => q.id === id && q.choices.some((c) => c.id === choice),
      ),
    )
  )
    throw new Error("故事数据无效");
  if (
    s.version !== 1 ||
    !["ready", "playing", "paused", "dead", "won"].includes(String(s.status))
  )
    throw new Error("游戏状态无效");
  for (const key of ["health", "hunger", "thirst", "sanity"])
    if (!finite(s[key], 0, 100)) throw new Error("玩家属性无效");
  for (const key of ["seconds", "fire", "nextEvent", "rng", "logId"])
    if (!finite(s[key]) || !Number.isInteger(s[key]))
      throw new Error("游戏时间无效");
  if (
    !finite(s.fire, 0, 600) ||
    !finite(s.rng, 0, 0xffffffff) ||
    !finite(s.worldSeed, 0, 0xffffffff) ||
    !Number.isInteger(s.worldSeed)
  )
    throw new Error("世界数据无效");
  if (
    !record(s.resources) ||
    !RESOURCES.every((id) =>
      finite(
        (s.resources as Record<string, unknown>)[id],
        0,
        CAPS[id as Resource],
      ),
    )
  )
    throw new Error("资源数据无效");
  if (
    !record(s.buildings) ||
    !Object.entries(s.buildings).every(([id, n]) =>
      BUILDINGS.some(
        (b) => b.id === id && finite(n, 0, b.max) && Number.isInteger(n),
      ),
    )
  )
    throw new Error("建筑数据无效");
  if (
    !Array.isArray(s.technologies) ||
    !s.technologies.every((id) => TECHNOLOGIES.some((t) => t.id === id)) ||
    new Set(s.technologies).size !== s.technologies.length
  )
    throw new Error("科技数据无效");
  if (
    !record(s.discoveries) ||
    !Object.entries(s.discoveries).every(
      ([id, n]) =>
        ZONES.some((z) => z.id === id) && finite(n) && Number.isInteger(n),
    )
  )
    throw new Error("探索数据无效");
  if (
    typeof s.campCare !== "boolean" ||
    (s.campCare && !(s.buildings as Record<string, number>).shelter) ||
    !Array.isArray(s.returnVisits) ||
    new Set(s.returnVisits).size !== s.returnVisits.length ||
    !s.returnVisits.every(
      (id) =>
        RETURN_STORIES.some((q) => q.zone === id) &&
        (s.discoveries as Record<string, number>)[id] > 0,
    ) ||
    (s.returnVisits.length > 0 && campaign.step !== TRAIL.length) ||
    RETURN_STORIES.some(
      (q) =>
        (s.quests as Record<string, unknown>)[q.id] &&
        !(s.returnVisits as string[]).includes(q.zone!),
    )
  )
    throw new Error("营地照料或回访数据无效");
  if (s.gathering !== null) {
    const g = s.gathering;
    if (
      !record(g) ||
      !RESOURCES.includes(g.id as Resource) ||
      !GATHER[g.id as Resource] ||
      !finite(g.target, 1, CAPS[g.id as Resource]) ||
      !Number.isInteger(g.target) ||
      !(s.buildings as Record<string, number>).workbench ||
      !s.lit ||
      (GATHER[g.id as Resource]!.need &&
        !(s.technologies as string[]).includes(GATHER[g.id as Resource]!.need!))
    )
      throw new Error("采集安排无效");
  }
  const policy = (p: unknown) =>
    record(p) &&
    ["ordered", "adaptive"].includes(String(p.mode)) &&
    [0, 4, 8, 12].includes(p.reserve as number);
  const score = (r: unknown) =>
    record(r) &&
    (r.seconds === null ||
      (finite(r.seconds, 0, 240) && Number.isInteger(r.seconds))) &&
    finite(r.supplies, 0, 100) &&
    Number.isInteger(r.supplies) &&
    finite(r.health, 0, 100);
  const intelligence = s.intelligence;
  if (
    !record(intelligence) ||
    !finite(intelligence.generation, 0, 1000) ||
    !Number.isInteger(intelligence.generation) ||
    !policy(intelligence.policy)
  )
    throw new Error("调度策略无效");
  if (intelligence.report !== null) {
    const r = intelligence.report;
    if (
      !record(r) ||
      !BUILDINGS.some((b) => b.id === r.building) ||
      !finite(r.generation, 0, intelligence.generation) ||
      !Number.isInteger(r.generation) ||
      !policy(r.baseline) ||
      !policy(r.candidate) ||
      !score(r.before) ||
      !score(r.after) ||
      typeof r.improved !== "boolean" ||
      typeof r.deployed !== "boolean" ||
      (r.deployed &&
        (!r.improved ||
          r.generation !== (intelligence.generation as number) - 1)) ||
      (!r.deployed && r.generation !== intelligence.generation)
    )
      throw new Error("推演记录无效");
    const selected = (r.deployed ? r.candidate : r.baseline) as Record<
      string,
      unknown
    >;
    const current = intelligence.policy as Record<string, unknown>;
    if (selected.mode !== current.mode || selected.reserve !== current.reserve)
      throw new Error("推演与当前策略不一致");
  }
  const currentPolicy = intelligence.policy as Record<string, unknown>;
  if (
    (intelligence.generation > 0 ||
      currentPolicy.mode !== "ordered" ||
      currentPolicy.reserve !== 0 ||
      intelligence.report !== null) &&
    (!(s.technologies as string[]).includes("agents") ||
      !(s.buildings as Record<string, number>).radio)
  )
    throw new Error("代理能力尚未解锁");
  const town = s as unknown as GameState;
  const dataTown = s.town;
  const whole = (n: unknown, max = Number.MAX_SAFE_INTEGER) =>
    finite(n, 0, max) && Number.isSafeInteger(n);
  if (!Array.isArray(s.investigations) ||
      new Set(s.investigations).size !== s.investigations.length ||
      !s.investigations.every(id => clues.some(c => c.id === id) && town.discoveries[id] > 0))
    throw new Error("调查记录无效");
  const { call } = town.campaign.choices;
  if (signalTested(call) && !signalReady(town))
    throw new Error("信号证据不足");
  if (!record(s.rescue) || !["beds", "lodge", "relay"].includes(town.rescue.plan) ||
      !whole(s.rescue.admitted, PARTY) ||
      (campaign.completedAt === null && (s.rescue.admitted ||
        (s.rescue.plan !== "beds" && !readyForRescue(town)))) ||
      (s.rescue.plan === "relay" && (s.rescue.admitted || !canRelay(town))) ||
      (s.rescue.plan === "lodge" && (!town.buildings.shelter ||
        (campaign.completedAt !== null && s.rescue.admitted !== PARTY))))
    throw new Error("安置记录无效");
  if (!record(dataTown) || !record(dataTown.jobs) ||
      typeof dataTown.automatic !== "boolean" ||
      !whole(dataTown.population) || population(town) < 1 ||
      !whole(dataTown.housing, Number.MAX_SAFE_INTEGER - 64) ||
      !whole(dataTown.labor, 9) || !whole(dataTown.growthSeconds, INTERVAL-1) ||
      (!town.buildings.cottages && (dataTown.housing || dataTown.labor)) ||
      population(town) <= town.rescue.admitted || population(town) > beds(town) ||
      !Number.isSafeInteger(beds(town)) ||
      Object.keys(dataTown.jobs).length !== JOBS.length ||
      !JOBS.every(({id}) => whole(town.town.jobs[id], population(town)-1) &&
        (!town.town.jobs[id] || jobAvailable(town,id))) ||
      available(town) < 0 ||
      UPGRADES.some((b) => town.buildings[b.id] && !upgradeReady(town, b)))
    throw new Error("人口、岗位或升级条件无效");
  if (s.construction !== null) {
    const order = s.construction;
    if (
      !record(order) ||
      typeof order.active !== "boolean" ||
      !BUILDINGS.some((b) => b.id === order.id) ||
      (order.active &&
        (!blueprintAvailable(s as unknown as GameState, order.id as string) ||
          s.gathering !== null))
    )
      throw new Error("建设备料无效");
  }
  if (
    !Array.isArray(s.disabled) ||
    !s.disabled.every((id) => BUILDINGS.some((b) => b.id === id)) ||
    !record(s.cooldowns) ||
    !Object.values(s.cooldowns).every((n) => finite(n))
  )
    throw new Error("冷却数据无效");
  // Old v1 saves only recorded the deadline. Reconstruct a display baseline;
  // new actions retain their actual start even if agility changes mid-cooldown.
  if (s.cooldownStarted === undefined)
    s.cooldownStarted = Object.fromEntries(
      Object.entries(s.cooldowns).map(([id, end]) => [
        id,
        Math.max(
          0,
          (end as number) -
            (id === "rest"
              ? 20
              : gatherInterval(s as unknown as GameState, id as Resource)),
        ),
      ]),
    );
  if (
    !record(s.cooldownStarted) ||
    !Object.entries(s.cooldownStarted).every(([id, start]) =>
      finite(
        start,
        0,
        Math.min(
          s.seconds as number,
          (s.cooldowns as Record<string, number>)[id] ?? -1,
        ),
      ),
    )
  )
    throw new Error("冷却起点无效");
  if (
    !["clear", "rain", "fog", "cold"].includes(String(s.weather)) ||
    (s.event !== null && !INCIDENTS.some((e) => e.id === s.event))
  )
    throw new Error("环境数据无效");
  if (
    !Array.isArray(s.logs) ||
    s.logs.length > 100 ||
    new Set(s.logs.map((l) => (record(l) ? l.id : null))).size !==
      s.logs.length ||
    !s.logs.every(
      (l) =>
        record(l) &&
        finite(l.id, 0, s.logId as number) &&
        Number.isInteger(l.id) &&
        finite(l.time, 0, s.seconds as number) &&
        Number.isInteger(l.time) &&
        typeof l.text === "string" &&
        l.text.length < 2000 &&
        ["story", "good", "warning", "action"].includes(String(l.kind)) &&
        (l.topic === undefined ||
          ["discovery", "milestone"].includes(String(l.topic))),
    )
  )
    throw new Error("日志数据无效");
  if (
    !record(s.meta) ||
    !finite(s.meta.fate) ||
    !finite(s.meta.runs) ||
    !finite(s.meta.best) ||
    !Array.isArray(s.meta.perks) ||
    !s.meta.perks.every((id) => PERKS.some((p) => p.id === id)) ||
    !Array.isArray(s.meta.journal) ||
    s.meta.journal.length > 1000 ||
    !s.meta.journal.every((n) => typeof n === "string" && n.length < 2000)
  )
    throw new Error("传承数据无效");
  if (
    typeof s.lit !== "boolean" ||
    typeof s.awarded !== "boolean" ||
    (s.ending !== null &&
      !["归途", "共同的火", "有人的房间", "下一盏灯"].includes(
        String(s.ending),
      ))
  )
    throw new Error("进度数据无效");
  if (s.task !== null) {
    const task = s.task;
    if (
      !record(task) ||
      !finite(task.remaining, 1, 300) ||
      !finite(task.total, 1, 300) ||
      !Number.isInteger(task.remaining) ||
      !Number.isInteger(task.total) ||
      task.remaining > task.total
    )
      throw new Error("行动数据无效");
    if (task.survey !== undefined) {
      const order = task.survey;
      if (task.kind !== "explore" || !record(order) ||
          !clues.some(c => c.id === task.id && (town.discoveries[c.id] || 0) + 1 < c.visit) ||
          !canReach(town, place(task.id as string)) || hasEvidence(town, task.id as string) ||
          !methods.some(m => m.id === order.mode && (!m.tech || town.technologies.includes(m.tech))) ||
          (order.crew !== undefined && order.crew !== "idle" &&
            !JOBS.some(j => j.id === order.crew && jobAvailable(town, j.id))))
        throw new Error("随行调查无效");
    }
    if (task.kind === "trail" && task.id === "call" &&
        signalTested(task.choice as string | undefined) && !signalReady(town))
      throw new Error("在途信号证据不足");
    const lists = {
      build: BUILDINGS,
      research: TECHNOLOGIES,
      explore: ZONES,
      scavenge: ZONES,
      craft: RECIPES,
      ritual: [{ id: "beacon" }],
      trail: TRAIL,
      experiment: BUILDINGS,
    };
    if (
      !(String(task.kind) in lists) ||
      !lists[task.kind as keyof typeof lists].some((d) => d.id === task.id)
    )
      throw new Error("行动类型无效");
    if (
      task.kind === "build" && UPGRADES.some((b) => b.id === task.id &&
        (town.buildings[b.id] || !upgradeReady(town, b) || task.total !== b.seconds))
    )
      throw new Error("在建升级无效");
    if (
      task.kind === "trail" &&
      (!TRAIL[campaign.step as number] ||
        TRAIL[campaign.step as number].id !== task.id ||
        !TRAIL[campaign.step as number].choices.some(
          (c) => c.id === task.choice,
        ) ||
        !s.ending ||
        campaign.startedAt === null)
    )
      throw new Error("在途路线无效");
    if (
      task.kind === "experiment" &&
      (!record(intelligence.report) ||
        intelligence.report.building !== task.id ||
        intelligence.report.deployed ||
        !(s.technologies as string[]).includes("agents") ||
        !(s.buildings as Record<string, number>).radio)
    )
      throw new Error("在途推演无效");
  }
  const clean = createGame();
  for (const key of Object.keys(clean) as (keyof GameState)[])
    Object.assign(clean, { [key]: s[key] });
  // Earlier versions refunded only two of the three unique seals on cancel.
  if (clean.resources.seal === 2 && !clean.buildings.beacon &&
      !(clean.task?.kind === "build" && clean.task.id === "beacon") &&
      landmarks.every(z=>clean.discoveries[z.id])) clean.resources.seal = 3;
  if (hasRoster) {
    for (const entry of clean.logs) entry.text = populationNote(entry.text);
    clean.meta.journal = clean.meta.journal.map(populationNote);
  }
  return { version: 1, savedAt: data.savedAt, state: clean };
}
export function serializeSave(state: GameState, now = Date.now()): string {
  return JSON.stringify({ version: 1, savedAt: now, state });
}
function freshGame(): GameState {
  return createGame(undefined, crypto.getRandomValues(new Uint32Array(1))[0]);
}
export function loadGame(): GameState {
  let original: string | null = null;
  try {
    original = localStorage.getItem(SAVE_KEY);
    if (!original) return freshGame();
    const { state, savedAt } = parseSave(original);
    if (state.status === "playing") {
      const seconds = Math.min(
        300,
        Math.max(0, Math.floor((Date.now() - savedAt) / 1000)),
      );
      const before = state.seconds;
      tick(state, seconds);
      if (state.seconds > before)
        log(
          state,
          `离开期间，营地推进了${state.seconds - before}秒（最多结算5分钟）。`,
          "story",
        );
      if (state.status === "playing") state.status = "paused";
      log(state, "进度已恢复。准备好后继续，时间会从这里开始。", "story");
    }
    return state;
  } catch {
    const state = freshGame();
    let backedUp = false;
    if (original)
      try {
        localStorage.setItem(`${SAVE_KEY}.unreadable`, original);
        backedUp = true;
      } catch {
        /* Storage may be unavailable or full. */
      }
    log(
      state,
      backedUp
        ? "旧存档无法读取，原始文件已单独备份在浏览器中。本轮可从头开始。"
        : "无法读取本地存档。本轮可从头开始，请通过导出存档保存进度。",
      "warning",
    );
    return state;
  }
}
export function saveGame(state: GameState): string | null {
  try {
    localStorage.setItem(SAVE_KEY, serializeSave(state));
    return null;
  } catch {
    return "浏览器无法保存进度，请导出存档备份。";
  }
}
