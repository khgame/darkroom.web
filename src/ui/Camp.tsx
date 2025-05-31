import { shallowEqual } from "react-redux";
import { useEffect, useRef, useState } from "react";
import { valley } from "./valley.ts";
import { JOBS, population, townName, upgradeReady } from "../game/settlement.ts";
import { FacilityUpgrades, JobStepper, SupplyBalance, Town, TownButton } from "./Settlement.tsx";
import "../homestead.css";
import { Dialog } from "./primitives.tsx";
import { Folio, PageTurn, type FocusRequest } from "./Folio.tsx";
import { InkIcon } from "./InkIcon.tsx";
import { FieldSketch } from "./FieldSketch.tsx";
import { clock } from "./format.ts";
import {
  BUILDINGS,
  GATHER,
  RECIPES,
  RESOURCE_NAMES,
  RESOURCES,
  requirementsMet,
} from "../game/content.ts";
import {
  gatherYield,
  gatherInterval,
  gatherBatchTarget,
  nextGoal,
} from "../game/engine.ts";
import { materialNeeds } from "../game/planning.ts";
import { JUNK } from "../game/rpg-content.ts";
import { packCapacity, packWeight } from "../game/character.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { toggle } from "../store/slices/gameSlice.ts";
import type { Building, Recipe, Resource } from "../game/model.ts";
import { ActionButton, Costs } from "./primitives.tsx";
import {
  BlueprintMaterials,
  ConstructionActions,
  MapMaterials,
  PlannerLab,
} from "./Construction.tsx";
const PRODUCERS = [
  "collector",
  "garden",
  "woodcutter",
  "kiln",
  "infirmary",
  "library",
  "ward",
  "recycler",
  "generator",
  "radio",
];
// The plates and the hearth share a 1536 × 1024 frame, including when cropped.
function Valley({ plate, fire }: { plate: string; fire: number }) {
  const heat = Math.min(1, fire / 180);
  return (
    <div className="valley-view" aria-hidden="true">
      <div className="camp-picture" data-plate={plate}>
        <img src={`${import.meta.env.BASE_URL}art/valley-${plate}.webp`} alt="" fetchPriority="high" />
        <div className="camp-vignette" />
        {fire > 0 && (
          <svg className="hearth-light" viewBox="0 0 1536 1024" preserveAspectRatio="none">
            <defs>
              <radialGradient id="valley-heat">
                <stop stopColor="#ffb142" stopOpacity=".95" />
                <stop offset=".34" stopColor="#f48725" stopOpacity=".38" />
                <stop offset="1" stopColor="#c55617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="valley-flame" x2="0" y2="1">
                <stop stopColor="#f38722" />
                <stop offset=".75" stopColor="#ffc765" />
                <stop offset="1" stopColor="#fff4b9" />
              </linearGradient>
            </defs>
            <g transform={`translate(713 885) scale(${.42 + heat * .36})`}>
              <ellipse rx="310" ry="147" fill="url(#valley-heat)" />
              <ellipse rx="151" ry="174" cy="-40" fill="url(#valley-heat)" />
              <g className="living-flame">
                <path fill="url(#valley-flame)" d="M-50 0Q-42-14-57-36Q-40-32-39-19L-40-39Q-53-58-41-74Q-41-44-23-41C-25-70-8-65-22-105Q-7-93-9-71C1-97 16-92 5-153Q29-119 11-88C34-115 2-52 21-39Q20-52 34-73Q31-47 39-50L37-29Q46-36 52-56Q57-35 45-21L58-9L40-10 25 1 10-5-7 2-18-4-30-2Z" />
                <path fill="#fff3b9" d="M-36 0Q-13-14-24-47Q-8-40-10-26Q13-43 9-72Q27-56 14-28Q32-35 31-46Q37-22 21 3Z" />
                <path d="M-39-119l-3-8m74 27 5-11m-14-65 1-4m-45 25 2-6m75 96 7-13" stroke="#ffca65" strokeWidth="3" />
              </g>
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}

function CampMaterials({ building }: { building: Building }) {
  const summary = useGame((s) => {
    if (s.task?.kind === "build" && s.task.id === building.id) return "";
    const needs = materialNeeds(s, building.id).filter((m) => m.missing);
    if (!needs.length) return "材料已齐";
    if (needs.length > 2) return `缺 ${needs.length} 种材料`;
    return "缺" + needs.map(({ resource, missing }) =>
      (resource === "wood" ? "木" : resource === "stone" ? "石" : RESOURCE_NAMES[resource]) + missing,
    ).join(" ");
  });
  return (
    <>
      <MapMaterials building={building} />
      {summary && <small className="blueprint-brief">{summary}</small>}
    </>
  );
}

function Fire() {
  const fire = useGame((s) => s.fire);
  const lit = useGame((s) => s.lit);
  const automatic = useGame((s) => s.technologies.includes("automation"));
  return (
    <section
      className={`panel fire-panel hearth-scene ${fire > 0 ? "lit" : "unlit"}`}
    >
      <div className="section-top">
        <div>
          <p className="eyebrow">01 / 营地的心脏</p>
          <h2>
            {fire > 0 ? "篝火仍在燃烧" : lit ? "篝火已经熄灭" : "未点燃的篝火"}
          </h2>
        </div>
        <span
          className={`flame ${fire > 0 ? "burning" : ""}`}
          aria-hidden="true"
        >
          <InkIcon id="fire" />
        </span>
      </div>
      <p className="muted">
        {!lit
          ? "墙边的干柴足够生火。光会揭开这间房间，也打开通往外面的路。"
          : automatic
            ? "燃料不足时自动消耗2木材添柴。给机械留一点原料，光就不会断。"
            : "火光保护夜间的理智。添柴消耗2木材，增加3分钟燃烧时间。"}
      </p>
      <div className="fire-track">
        <div style={{ width: `${Math.min(100, fire / 6)}%` }} />
      </div>
      <div className="section-top">
        <small>
          {fire > 0
            ? `燃料可支撑 ${clock(fire)}`
            : "夜间没有火，理智会缓慢下降"}
        </small>
        <ActionButton action={{ type: "fire" }} className="accent">
          {lit ? "添柴 · 木材2" : "点燃篝火 · 木材3"}
        </ActionButton>
      </div>
    </section>
  );
}
function Gather({ id, assign }: { id: Resource; assign: (id: Resource) => void }) {
  const amount = useGame((s) => gatherYield(s, id));
  const cooldown = useGame((s) => gatherInterval(s, id));
  const shelter = useGame((s) => !!s.buildings.shelter);
  const job = JOBS.find((j) => j.id === id);
  const stock = useGame((s) => s.resources[id]);
  const started = useGame((s) => s.cooldownStarted[id] || 0);
  const needed = useGame((s) => !!s.construction?.active &&
    (BUILDINGS.find((b) => b.id === s.construction!.id)?.cost[id] || 0) > s.resources[id]);
  const previous = useRef({ stock, started });
  const [receipt, setReceipt] = useState<{ id: number; amount: number } | null>(null);
  useEffect(() => {
    if (started !== previous.current.started && stock > previous.current.stock)
      setReceipt({ id: started, amount: Math.round((stock - previous.current.stock) * 10) / 10 });
    previous.current = { stock, started };
  }, [stock, started]);
  return (
    <div className="gather-option" data-needed={needed || undefined}>
      <ActionButton action={{ type: "gather", id }}>
        <InkIcon id={id} />
        <span>采集{RESOURCE_NAMES[id]} <b className="gather-stock">{Math.floor(stock)}</b></span>
        <small>
          +{amount} · {cooldown}秒
        </small>
      </ActionButton>
      {receipt && <span key={receipt.id} className="gather-receipt" aria-hidden="true" onAnimationEnd={() => setReceipt(null)}>+{receipt.amount}</span>}
      {shelter && job && <JobStepper job={job} open={() => assign(id)} />}
    </div>
  );
}
function AutoGather({ id, close }: { id: Resource; close: () => void }) {
  const stock = useGame((s) => Math.floor(s.resources[id]));
  const target = useGame((s) => gatherBatchTarget(s, id));
  return (
    <ActionButton action={{ type: "gather-plan", id, target }} after={close}>
      {RESOURCE_NAMES[id]}
      {stock < target && <small>库存 {stock} → {target}</small>}
    </ActionButton>
  );
}
function CampWork({ resources, close }: { resources: Resource[]; close: () => void }) {
  const shelter = useGame((s) => !!s.buildings.shelter);
  const workbench = useGame((s) => !!s.buildings.workbench);
  const care = useGame((s) => s.campCare);
  const plan = useGame((s) => s.gathering);
  const construction = useGame((s) =>
    s.construction?.active
      ? BUILDINGS.find((b) => b.id === s.construction!.id) || null
      : null,
  );
  const progress = useGame((s) =>
    s.gathering ? Math.floor(s.resources[s.gathering.id]) : 0,
  );
  if (!shelter && !workbench && !plan && !construction) return null;
  return (
    <section className="panel camp-work" data-definition="camp-work">
      {plan ? (
        <div className="gathering-note" role="status">
          <div>
            <strong>自动采集{RESOURCE_NAMES[plan.id]}</strong>
            <span>
              库存 {progress} / {plan.target}
            </span>
          </div>
          <progress
            value={Math.min(progress, plan.target)}
            max={plan.target}
            aria-label={`${RESOURCE_NAMES[plan.id]}库存目标`}
          />
          <ActionButton action={{ type: "stop-gathering" }}>
            停止自动采集
          </ActionButton>
        </div>
      ) : construction ? (
        <div className="gathering-note" role="status">
          <div>
            <strong>正在按蓝图备料 · {construction.name}</strong>
          </div>
          <p>
            沿用采集间隔依次准备蓝图所缺的可采材料，齐料后自动停止，由你在建设册确认开工。
          </p>
          <ActionButton action={{ type: "stop-construction" }}>
            停止蓝图备料
          </ActionButton>
        </div>
      ) : null}
      {workbench ? (
        <div className="care-setting">
          <div>
            <h3>个人自动采集</h3>
            <p>选一种材料，你会按平时的间隔和消耗采集，库存达到目标就停。居民照常工作。</p>
            {(plan || construction) && <p>选择新目标会替换当前的{plan ? "自动采集" : "蓝图备料"}。</p>}
          </div>
          <div className="auto-gather">
            {resources.map((id) => <AutoGather key={id} id={id} close={close} />)}
          </div>
        </div>
      ) : (
        <p className="panel-footnote">
          建成工作台后，你可以自动采集一种材料，库存达到目标就停。
        </p>
      )}
      {shelter ? (
        <div className="care-setting">
          <div>
            <h3>自动补给</h3>
            <p>饱食或饮水低于 55 时，自动吃一份食物或喝一份清水。库存各留 8 份。</p>
          </div>
          <ActionButton
            action={{ type: "care", enabled: !care }}
            pressed={care}
            className="care-toggle"
          >
            {care ? "关闭自动补给" : "开启自动补给"}
          </ActionButton>
        </div>
      ) : (
        <p className="panel-footnote">建成避难所后可开启自动补给。</p>
      )}
    </section>
  );
}
function Facility({
  definition: b,
  follow,
  mode,
  selectMode,
}: {
  definition: Building;
  follow: (tab: string, action?: string) => void;
  mode: string;
  selectMode: (mode: string) => void;
}) {
  const count = useGame((s) => s.buildings[b.id] || 0);
  const planner = useGame(
    (s) => s.technologies.includes("agents") && !!s.buildings.radio,
  );
  const improvement = useGame((s) =>
    b.id === "collector" && s.quests["bridge-watch"] === "keepers"
      ? "守桥轮值让基础产水增加20%。"
      : b.id === "library" && s.quests["town-table"] === "archive"
        ? "旧镇的记忆册让知识产量增加25%。"
        : b.id === "generator" && s.quests["town-table"] === "repair"
          ? "修理台让同等电力的木材消耗减少25%。"
          : "",
  );
  return (
    <article
      className={`definition ${count ? "built" : ""}`}
      data-definition={`build:${b.id}`}
      tabIndex={-1}
    >
      <div className="definition-heading">
        <h3>
          {b.name}
          {count > 0 && <span>{b.upgrade ? "已升级" : `已建 ${count}/${b.max}`}</span>}
        </h3>
        <span>{b.seconds}秒</span>
      </div>
      {mode !== "strategy" && (
        <>
          <div className="blueprint-sketch" aria-hidden="true"><FieldSketch id={b.upgrade?.base || b.id} /></div>
          <p>{b.description}</p>
          <p className="effect">基础：{b.effect}</p>
          {count > 0 && <FacilityUpgrades id={b.id} follow={follow} />}
          {improvement && <p className="world-consequence">{improvement}</p>}
        </>
      )}
      {planner && count < b.max && (
        <div className="blueprint-modes" aria-label="蓝图内容">
          <button
            aria-pressed={mode === "materials"}
            onClick={() => selectMode("materials")}
          >
            材料与来源
          </button>
          <button
            aria-pressed={mode === "strategy"}
            onClick={() => selectMode("strategy")}
          >
            代理推演
          </button>
        </div>
      )}
      {count < b.max && (
        <>
          {mode !== "strategy" && (
            <BlueprintMaterials building={b} follow={follow} />
          )}
          {(mode === "strategy" || !planner) && (
            <PlannerLab building={b} follow={follow} />
          )}
        </>
      )}
    </article>
  );
}
function FacilityActions({
  definition: b,
  mode,
  finish,
}: {
  definition: Building;
  mode: string;
  finish: () => void;
}) {
  const dispatch = useDispatchGame();
  const count = useGame((s) => s.buildings[b.id] || 0);
  const disabled = useGame((s) => s.disabled.includes(b.id));
  const ending = useGame((s) => !!s.ending);
  const hasCandidate = useGame(
    (s) =>
      s.task?.kind !== "experiment" &&
      s.intelligence.report?.building === b.id &&
      s.intelligence.report.improved &&
      !s.intelligence.report.deployed,
  );
  if (mode === "strategy" && count < b.max)
    return (
      <div className="definition-bottom planner-actions">
        <ActionButton action={{ type: "experiment", id: b.id }} after={finish}>
          推演这张蓝图<small>电力3 · 知识2 · 18秒</small>
        </ActionButton>
        {hasCandidate && (
          <ActionButton action={{ type: "deploy-plan" }} after={finish}>
            采用候选策略
          </ActionButton>
        )}
      </div>
    );
  return (
    <div className="definition-bottom">
      {count < b.max && (
        <>
          <ActionButton action={{ type: "build", id: b.id }} after={finish}>
            {b.upgrade ? "升级" : count > 0 ? "增建" : "建造"}{b.name}
          </ActionButton>
          <ConstructionActions building={b} after={finish} />
        </>
      )}
      {count > 0 && PRODUCERS.includes(b.id) && (
        <button
          className="text-button"
          data-production={b.id}
          aria-pressed={!disabled}
          onClick={() => dispatch(toggle(b.id))}
        >
          {disabled ? "恢复生产" : "暂停生产"}
          <span className={`operation-dot ${disabled ? "" : "on"}`} />
        </button>
      )}
      {b.id === "beacon" && count > 0 && !ending && (
        <ActionButton action={{ type: "ritual" }} className="accent">
          启动归途仪式 · 90秒
        </ActionButton>
      )}
    </div>
  );
}
function Craft({ definition: r }: { definition: Recipe }) {
  const committed = useGame((s) => s.task?.kind === "craft" && s.task.id === r.id);
  const output = Object.entries(r.output);
  return (
    <article
      className="definition"
      data-definition={`craft:${r.id}`}
      tabIndex={-1}
    >
      <div className="folio-sketch" aria-hidden="true"><FieldSketch id={output[0]?.[0] || (r.id === "medicine" ? "bottle" : "book")} /></div>
      <p className="eyebrow">工作台配方</p>
      <h3>{r.name}</h3>
      <p>{r.description}</p>
      <Costs cost={r.cost} paid={committed} />
      {output.length > 0 && <div className="craft-result"><span>制成</span>{output.map(([id, n]) => <strong key={id}><InkIcon id={id} />{RESOURCE_NAMES[id as Resource]} ×{n}</strong>)}</div>}
    </article>
  );
}
function Salvage({ selected }: { selected?: string }) {
  const junk = useGame((s) => s.junk);
  const weight = useGame((s) => packWeight(s));
  const capacity = useGame((s) => packCapacity(s));
  return (
    <section className="panel salvage-panel">
      <div className="section-top">
        <div>
          <p className="eyebrow">旧物 / 新用途</p>
          <h2>从废墟带回来的东西</h2>
        </div>
        <span className="pack-weight">
          {weight} / {capacity}
          <small>背包负重</small>
        </span>
      </div>
      {weight === 0 ? (
        <p className="empty-note">
          行囊里还没有旧物。在「远方」搜索，每一块残骸都可能连接新的科技。
        </p>
      ) : (
        <div className="junk-grid">
          {JUNK.filter(
            (j) => junk[j.id] && (!selected || selected === j.id),
          ).map((j) => (
            <article key={j.id} className="junk-card">
              <div className="section-top">
                <h3>{j.name}</h3>
                <span>×{junk[j.id]}</span>
              </div>
              <p>{j.description}</p>
              <Costs cost={j.salvage} output />
              <ActionButton action={{ type: "dismantle", id: j.id }}>
                拆解一件{j.rare && <small>珍贵物件 · 手动处理</small>}
              </ActionButton>
            </article>
          ))}
        </div>
      )}
      <p className="panel-footnote">
        拆解把旧物变成上方列出的材料。拆解台每30秒处理普通旧物；珍贵物件由你决定去留。
      </p>
    </section>
  );
}
export function Camp({
  focusRequest,
  prepare,
}: {
  focusRequest: FocusRequest;
  prepare: (tab: string, action?: string) => void;
}) {
  const paused = useGame((s) => s.status === "paused" && !s.event);
  const lit = useGame((s) => s.lit);
  const fire = useGame((s) => s.fire);
  const weather = useGame((s) => s.weather);
  const technologies = useGame((s) => s.technologies);
  const buildings = useGame((s) => s.buildings);
  const junk = useGame((s) => s.junk);
  const care = useGame((s) => s.campCare);
  const plan = useGame((s) => s.gathering);
  const gathered = useGame((s) =>
    s.gathering ? Math.floor(s.resources[s.gathering.id]) : 0,
  );
  const construction = useGame((s) => s.construction);
  const task = useGame((s) => s.task);
  const town = useGame(townName);
  const size = useGame(population);
  const plate = valley[town];
  const goalAction = useGame((s) => nextGoal(s).action || "");
  const disabled = useGame((s) => s.disabled);
  const [book, setBook] = useState("");
  const [selected, setSelected] = useState("");
  const [blueprintMode, setBlueprintMode] = useState("materials");
  const [gatherPage, setGatherPage] = useState("0");
  useEffect(() => {
    const [kind, id] = focusRequest.action.split(":");
    if (kind === "build" || kind === "craft") {
      setBook(kind);
      setSelected(id);
      setBlueprintMode("materials");
    }
    if (kind === "town") setSelected("");
    if (kind === "town" || kind === "fire" || kind === "care" || kind === "salvage") setBook(kind);
    if (kind === "gather") {
      setGatherPage(
        ["wood", "stone", "food", "water"].includes(id) ? "0" : "1",
      );
      setBook("");
    }
  }, [focusRequest]);
  const facilities = useGame(
    (s) => BUILDINGS.filter((b) => requirementsMet(s.technologies, b.requires) && upgradeReady(s, b)),
    shallowEqual,
  );
  const sites = facilities.filter((b) => !b.upgrade && buildings[b.id]);
  const recipes = RECIPES.filter((r) =>
    requirementsMet(technologies, r.requires),
  );
  const found = JUNK.filter((j) => junk[j.id]);
  const building =
    facilities.find((b) => b.id === selected) ||
    facilities.find((b) => (buildings[b.id] || 0) < b.max) ||
    facilities[0];
  const mapBlueprint =
    facilities.find((b) => task?.kind === "build" && task.id === b.id && b.id !== "workbench") ||
    facilities.find((b) => b.id === construction?.id && b.id !== "workbench") ||
    facilities.find((b) => goalAction === `build:${b.id}` && b.id !== "workbench") ||
    facilities.find((b) => b.id === "shelter" && !buildings.shelter) ||
    facilities.find(
      (b) => !b.upgrade && b.id !== "workbench" && (buildings[b.id] || 0) < b.max,
    );
  const recipe = recipes.find((r) => r.id === selected) || recipes[0];
  const item = found.find((j) => j.id === selected) || found[0];
  const gatherable = RESOURCES.filter(
    (id) =>
      GATHER[id] &&
      (!GATHER[id]!.need || technologies.includes(GATHER[id]!.need!)),
  );
  const groups = Array.from(
    { length: Math.ceil(gatherable.length / 4) },
    (_, i) => ({
      id: String(i),
      name: i === 0 ? "基础采集" : "野外采集",
    }),
  );
  const page = Math.min(Number(gatherPage), Math.max(0, groups.length - 1));
  function open(kind: string, id = "") {
    setSelected(id);
    setBlueprintMode("materials");
    setBook(kind);
  }
  function selectBlueprint(id: string) {
    setSelected(id);
    setBlueprintMode("materials");
  }
  function follow(tab: string, action = "") {
    setBook("");
    prepare(tab, action);
  }
  return (
    <section
      className={`camp-stage homestead weather-${weather} ${lit ? "awakened" : "dormant"} ${fire > 0 ? "fire-lit" : "fire-out"}`}
      data-settled={!!buildings.shelter || undefined}
      data-paused={paused || undefined}
      aria-label="营地场景"
    >
      <div className="camp-world">
        <Valley plate={plate} fire={fire} />
        <div className="scene-caption">
          <span className="eyebrow">{!lit ? "荒野 / 初醒" : !fire ? "篝火已熄灭" : buildings.shelter ? "营地 / 人口 " + size.toLocaleString("zh-CN") : "荒野 / 初火"}</span>
          <h1>{lit ? town : "屋里没有火。"}</h1>
          {!lit && <p>墙边有干柴。山那边的灯还亮着。</p>}
        </div>
        {sites.length > 0 && <div className="camp-footprint" aria-label="已建营地设施">
          {sites.slice(0, 4).map((b) => <button key={b.id}
            title={`${b.name} ×${buildings[b.id]}${disabled.includes(b.id) ? " · 生产暂停" : ""}`}
            data-fixture={b.id} data-off={disabled.includes(b.id) || undefined}
            onClick={() => open("build", b.id)}>
            <InkIcon id={b.id} /><span>{b.name}</span>{buildings[b.id] > 1 && <small>×{buildings[b.id]}</small>}
          </button>)}
          {sites.length > 4 && <button onClick={() => open("build")} aria-label="查看全部营地设施">+{sites.length - 4}</button>}
        </div>}
        <div className="valley-actions">
          {lit && <button
            className="scene-hotspot hotspot-home"
            onClick={() => open("build", mapBlueprint?.id)}
            data-camp-view="build"
          >
            <InkIcon id={mapBlueprint?.upgrade?.base || mapBlueprint?.id || "shelter"} />
            <span>
              <strong>{mapBlueprint ? mapBlueprint.name : "营地建设"}</strong>
              {task?.kind === "build" && task.id === mapBlueprint?.id && <small className="scene-working">{mapBlueprint?.upgrade ? "正在升级" : "正在建造"} · {task.remaining}秒</small>}
              {mapBlueprint ? (
                <CampMaterials building={mapBlueprint} />
              ) : (
                <small>
                  {sites.reduce((n, b) => n + buildings[b.id], 0)}处设施 ·
                  打开建设册
                </small>
              )}
            </span>
          </button>}
          <div className="scene-hotspot hotspot-fire">
            <ActionButton action={{ type: "fire" }}>
              <InkIcon id="fire" />
              <span>
                <strong>{!lit ? "点燃篝火" : fire ? "添柴" : "重新点燃"}</strong>
                <small>{!lit ? "木材 3" : !fire ? "木材 2" : <><span className="fuel-cost">木2 · </span>{clock(fire)}</>}</small>
              </span>
            </ActionButton>
            <button
              className="fire-about"
              aria-label="查看篝火"
              onClick={() => open("fire")}
            >
              火况
            </button>
          </div>
          {lit && (
            <button
              className="scene-hotspot hotspot-workbench"
              onClick={() => {
                if (buildings.workbench) open("craft");
                else open("build", "workbench");
              }}
              data-camp-view="craft"
            >
              <InkIcon id="workbench" />
              <span>
                <strong>工作台</strong>
                {task?.kind === "build" && task.id === "workbench" && <small className="scene-working">正在建造 · {task.remaining}秒</small>}
                {!buildings.workbench ? (
                  <CampMaterials
                    building={BUILDINGS.find((b) => b.id === "workbench")!}
                  />
                ) : (
                  <small>打开配方</small>
                )}
              </span>
            </button>
          )}
        </div>
      </div>
      {lit && <aside className="gather-dock" aria-label="采集与营地安排">
        <div className="dock-heading">
          {buildings.shelter ? <TownButton open={() => open("town")} /> : <div>
            <span className="eyebrow">营地 / 采集</span>
            <h2>采集与储备</h2>
            {paused && <p className="dock-time">时间暂停 · 采集时继续</p>}
          </div>}
          {groups.length > 1 && (
            <span>
              <PageTurn
                items={groups}
                selected={String(page)}
                select={setGatherPage}
                label="采集分类"
              />
            </span>
          )}
        </div>
        {buildings.shelter > 0 && <SupplyBalance />}
        <div className="gather-grid">
          {gatherable.slice(page * 4, page * 4 + 4).map((id) => (
            <Gather key={id} id={id} assign={(resource) => open("town", resource)} />
          ))}
        </div>
        {buildings.shelter > 0 && page === 0 && (
          <div className="specialist-jobs">
            {JOBS.filter((j) => j.id === "knowledge" || j.id === "housing").map((job) => (
              <JobStepper key={job.id} job={job} open={() => open("town", job.id)} />
            ))}
          </div>
        )}
        <div className="camp-arrangements">
          <button
            onClick={() => open("care")}
            className={care || plan || construction?.active ? "care-active" : ""}
            data-camp-view="care"
          >
            {plan
              ? `自动采集${RESOURCE_NAMES[plan.id]} ${gathered}/${plan.target}`
              : construction?.active
                ? `备料 · ${BUILDINGS.find((b) => b.id === construction.id)?.name || "蓝图"}`
                : care ? "自动采集 · 补给开" : "自动采集与补给"}
          </button>
          {technologies.includes("salvage") && (
            <button
              onClick={() => open("salvage")}
              data-camp-view="salvage"
            >
              旧物拆解
            </button>
          )}
        </div>
      </aside>}
      {book && (
        <Dialog
          pauseTime
          title={
            book === "town" ? (selected ? "分配人力" : "人口册") : book === "build"
              ? "营地建设册"
              : book === "craft"
                ? "工作台"
                : book === "salvage"
                  ? "旧物拆解"
                  : book === "care"
                    ? "自动采集与补给"
                    : "守住这束火"
          }
          close={() => setBook("")}
          className={`camp-book ${book === "town" ? "town-book" : ""} ${book === "build" && blueprintMode === "strategy" ? "strategy-book" : ""}`}
        >
          {book === "town" && <Town follow={follow} priority={selected} plate={plate} />}
          {book === "fire" && <Fire />}
          {book === "care" &&
            (buildings.shelter || buildings.workbench || plan || construction?.active ? (
              <CampWork resources={gatherable} close={() => setBook("")} />
            ) : (
              <p className="empty-note">
                建成工作台后可以自动采集。建成避难所后可以开启自动补给。
              </p>
            ))}
          {book === "build" && (
            <Folio
              title="一处一处，把家建起来"
              eyebrow="屋顶 / 手艺 / 旧世机械"
              items={facilities}
              selected={building?.id}
              select={selectBlueprint}
              actions={
                building && (
                  <FacilityActions definition={building} mode={blueprintMode} finish={() => setBook("")} />
                )
              }
            >
              {building && (
                <Facility
                  definition={building}
                  follow={follow}
                  mode={blueprintMode}
                  selectMode={setBlueprintMode}
                />
              )}
            </Folio>
          )}
          {book === "craft" && (
            <Folio
              title="材料重新组合"
              eyebrow="工作台 · 已知配方"
              items={recipes}
              selected={recipe?.id}
              select={setSelected}
              actions={
                recipe && (
                  <ActionButton action={{ type: "craft", id: recipe.id }} after={() => setBook("")}>
                    {recipe.name} · {recipe.seconds}秒
                  </ActionButton>
                )
              }
            >
              {recipe ? (
                <Craft definition={recipe} />
              ) : (
                <p className="empty-note">
                  先建成工作台，研究采食经验、草药学或齿轮传动，获得第一张配方。
                </p>
              )}
            </Folio>
          )}
          {book === "salvage" && (
            <Folio
              title="旧物还有下一种用途"
              eyebrow="背包 / 拆解"
              items={found}
              selected={item?.id}
              select={setSelected}
            >
              <Salvage selected={item?.id} />
            </Folio>
          )}
        </Dialog>
      )}
    </section>
  );
}
