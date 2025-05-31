import { valley } from "./valley.ts";
import { useState } from "react";
import { Folio } from "./Folio.tsx";
import { ActionButton, Costs, Dialog } from "./primitives.tsx";
import { Rescue } from "./Rescue.tsx";
import {
  TRAIL,
  TRAIL_CHAPTERS,
  campaignEnding,
  signalTested,
  trailChoice,
  trailText,
  type TrailChoice,
  type TrailStep,
} from "../game/campaign.ts";
import { SPECIAL } from "../game/rpg-content.ts";
import { townName } from "../game/settlement.ts";
import { useGame } from "../store/hooks.ts";
import { RESOURCE_NAMES, formatCost, GATHER } from "../game/content.ts";
import { resourceDestination } from "./material-route.ts";
import type { Cost, Resource } from "../game/model.ts";
import "./trail.css";

type Prepare = (tab: string, action?: string) => void;
const scenes = ["signal", "bridge", "forest", "power", "snow"];
const homeward = TRAIL.find((step) => step.id === "homeward")!;
function illustration(town: ReturnType<typeof townName>, step?: TrailStep) {
  const scene = !step || step.place === "营地"
    ? "valley-" + valley[town]
    : "trail-" + (step.id === "homeward" ? "bridge" : scenes[step.chapter]);
  return import.meta.env.BASE_URL + "art/" + scene + ".webp";
}

function SupplyItem({ id, amount, go }: {
  id: Resource; amount: number; go: Prepare;
}) {
  const missing = useGame((s) => s.resources[id] + 0.000001 < amount);
  const [tab, action] = useGame((s) => resourceDestination(s, id).join("|")).split("|");
  if (!missing) return null;
  if (GATHER[id] && tab === "camp") {
    return (
      <ActionButton action={{ type: "gather-plan", id, target: amount }}>
        先备齐{RESOURCE_NAMES[id]} · 库存至少{amount}
      </ActionButton>
    );
  }
  return <button onClick={() => go(tab, action)}>寻找{RESOURCE_NAMES[id]} →</button>;
}

function Supplies({ choice, prepare, close }: {
  choice: TrailChoice; prepare: Prepare; close: () => void;
}) {
  const go: Prepare = (tab, action) => {
    close();
    prepare(tab, action);
  };
  return (
    <Dialog title="准备这一程的补给" close={close} className="road-supplies">
      <h3>{choice.label}</h3>
      <Costs cost={choice.cost} />
      <p>个人采集达到目标就停。居民照常工作。制作、研究与出行共用营地库存。</p>
      <div>
        {Object.entries(choice.cost).map(([id, amount]) =>
          <SupplyItem key={id} id={id as Resource} amount={amount} go={go} />
        )}
        <button onClick={() => go("camp")}>回营准备 →</button>
      </div>
    </Dialog>
  );
}

function RoadHistory({ close }: { close: () => void }) {
  const progress = useGame((s) => s.campaign.step);
  const past = TRAIL.slice(0, progress);
  const [id, select] = useState(past[past.length - 1].id);
  const page = past.find((t) => t.id === id)!;
  const outcome = useGame((s) => {
    const choice = trailChoice(s, page, s.campaign.choices[id]);
    if (!choice) return "";
    // Older records can predate a later visit to the memory box.
    const prefix = page.place + " · " + page.name + "：";
    const entries = s.meta.journal.filter((entry) => entry.startsWith(prefix));
    return entries.length && !entries.includes(prefix + choice.outcome)
      ? entries[entries.length - 1].slice(prefix.length)
      : choice.outcome;
  });
  return (
    <Dialog pauseTime title="沿路的记录" close={close} className="history-book">
      <Folio title={page.place} eyebrow="走过的路仍在" items={past} selected={id} select={select}>
        <article className="journal-leaf">
          <h3>{page.name}</h3>
          <p>{outcome}</p>
        </article>
      </Folio>
    </Dialog>
  );
}

function RouteCost({ cost, paid }: { cost: Cost; paid: boolean }) {
  const missing = useGame((s) => Object.entries(cost)
    .filter(([id, n]) => !paid && s.resources[id as Resource] + 0.000001 < n)
    .map(([id]) => id).join("|")).split("|");
  return (
    <span className="road-cost">
      {paid && <span>已投入</span>}
      {Object.entries(cost).map(([id, n]) => n > 0 && (
        <span key={id} className={missing.includes(id) ? "short" : ""}>
          {RESOURCE_NAMES[id as Resource]} {n}{missing.includes(id) && " 缺"}
        </span>
      ))}
    </span>
  );
}

function BridgeForecast({ bridge }: { bridge: string }) {
  const forecast = useGame((s) => {
    const campaign = { ...s.campaign, choices: { ...s.campaign.choices, bridge } };
    const trip = trailChoice({ ...s, campaign }, homeward, "return")!;
    return [
      bridge === "rope" ? "返程单人过河" : "返程两人并行",
      trip.seconds + " 秒",
      "木材 " + trip.cost.wood,
      "纤维 " + trip.cost.fiber,
      "生命最多 −" + trip.health,
    ].join(" · ");
  });
  return <span className="road-forecast">{forecast}</span>;
}

function RouteOption({ choice, comparing, selected, paid, bridge, select }: {
  choice: TrailChoice;
  comparing: boolean;
  selected: boolean;
  paid: boolean;
  bridge: boolean;
  select: () => void;
}) {
  const check = choice.check;
  const body = <>
    <strong>{choice.label}</strong>
    <span className="road-terms">
      <span>{choice.seconds} 秒</span>
      {check && <span>需要{SPECIAL.find((a) => a.id === check.attribute)!.name} {check.value}</span>}
      {!!choice.health && <span>生命最多 −{choice.health}</span>}
      {!!choice.sanity && <span>理智 −{choice.sanity}</span>}
      {!choice.health && !choice.sanity && <span>无伤害</span>}
    </span>
    <RouteCost cost={choice.cost} paid={paid} />
    {bridge && <BridgeForecast bridge={choice.id} />}
    {choice.blocked && <span className="road-locked">{choice.blocked}</span>}
  </>;
  return comparing ? (
    <button className="road-option" aria-pressed={selected} onClick={select}>{body}</button>
  ) : <div className="road-option">{body}</div>;
}

function Passage({ step, prepare }: { step: TrailStep; prepare: Prepare }) {
  const [option, setOption] = useState(step.choices[0].id);
  const [retest, setRetest] = useState(false);
  const [reading, setReading] = useState(false);
  const [supplies, setSupplies] = useState(false);
  const committed = useGame((s) =>
    s.task?.kind === "trail" && s.task.id === step.id ? s.task.choice : null,
  );
  const text = useGame((s) => trailText(s, step));
  const choices: TrailChoice[] = JSON.parse(useGame((s) => JSON.stringify(
    step.choices.map((c) => trailChoice(s, step, c.id)),
  )));
  const chosen = committed || (option === "silence" && retest ? "retest" : option);
  const choice = choices.find((c) => c.id === chosen)!;
  const options = committed ? [choice] : choices.filter((c) => c.id !== "retest");
  const call = step.id === "call";
  const bridge = step.id === "bridge";
  const prior = useGame((s) => s.campaign.choices);
  const consequence =
    step.id === "ridge" && prior.warmth === "coat" ? "防风外套挡住寒气，这段路的生命损失减半。"
      : step.id === "lightkeepers" && prior.power === "share" ? "两路供电都还在，修灯无需另带电力。"
      : step.id === "hearth" && prior.power === "share" ? "下游送来食物与清水，少备 4 份食物和 4 份水。"
      : step.id === "crossing" && prior.bridge === "shared" ? "木桥已经能承重。渡河不会损失生命。"
      : "";
  return (
    <article data-definition={"trail:" + step.id} tabIndex={-1}>
      <h2>{step.name}</h2>
      <p className="road-prose">{text}</p>
      {consequence && <p className="road-effect">{consequence}</p>}
      {(step.id === "homeward" || step.id === "hearth") && <Rescue />}
      <div className="road-plans" role="group" aria-label="旅途方案">
        {options.map((item) => {
          const shown = item.id === "silence" && retest && !committed ? choices.find((c) => c.id === "retest")! : item;
          return <RouteOption key={item.id} choice={shown} comparing={options.length > 1}
            selected={shown.id === chosen} paid={!!committed}
            bridge={bridge} select={() => setOption(item.id)} />;
        })}
      </div>
      {bridge && (
        <p className="road-effect">
          返程另需食物 {homeward.choices[0].cost.food}、清水 {homeward.choices[0].cost.water}，理智 −{homeward.choices[0].sanity}。
        </p>
      )}
      {call && !committed && (
        <div className="road-experiment">
          {signalTested(chosen) && !choice.blocked && (
            <label>
              <input type="checkbox" checked={retest} onChange={(e) => setRetest(e.target.checked)} />
              再试一次，拉长间隔，第二响后拔掉发射线
            </label>
          )}
          <p>{signalTested(chosen) ?
            (retest ? "复测会晚两轮（60 秒）拿到坐标。" : "试验会晚一轮（30 秒）拿到坐标。")
            : "按时取得坐标。出发后，不能再用这台机器做试验。"}</p>
          <button onClick={() => prepare("journal", "signal")}>对照调查记录 →</button>
        </div>
      )}
      <div className="road-commit">
        <ActionButton className="road-action" action={{ type: "trail", id: step.id, choice: chosen }}>
          {committed ? "沿路前进" : options.length > 1 ? "选定 · " + choice.label : "出发 →"}
        </ActionButton>
        {committed ? <button onClick={() => prepare("camp")}>回营 →</button>
          : <button onClick={() => setSupplies(true)}>准备补给</button>}
      </div>
      <div className="road-tools">
        <button onClick={() => setReading(true)}>读这一段</button>
        {(step.id === "names" || step.id === "warmth" || step.id === "lightkeepers") &&
          <button onClick={() => prepare("journal", "signal")}>查阅信号笔记 →</button>}
      </div>
      {reading && (
        <Dialog pauseTime title={step.name} close={() => setReading(false)} className="road-reader">
          <p>{text}</p>
          {consequence && <p>{consequence}</p>}
          <p>出发需生命至少 45、理智至少 35。行动期间可回营采集与补给。取消不退还已投入的物资。</p>
          <p>带回 {formatCost(step.reward)}，获得 20 点经验。完成后写入笔记。</p>
        </Dialog>
      )}
      {supplies && !committed &&
        <Supplies choice={choice} prepare={prepare} close={() => setSupplies(false)} />}
    </article>
  );
}

export function Trail({ prepare }: { prepare: Prepare }) {
  const [history, setHistory] = useState(false);
  const campaign = useGame((s) => s.campaign);
  const ending = useGame((s) => s.ending);
  const town = useGame(townName);
  const finalName = useGame(campaignEnding);
  const step = TRAIL[campaign.step];
  const chapter = step && TRAIL_CHAPTERS[step.chapter];
  return (
    <section className="roadbook" key={campaign.step} aria-label="第二章 · 火边有人">
      <header className="road-scene">
        <img src={illustration(town, step)} alt="" />
        <div>
          <span>第二章 · {step ? step.place : "营地"} {Math.min(campaign.step + 1, TRAIL.length)} / {TRAIL.length}</span>
          <h3>{chapter ? chapter.name : "火边有人"}</h3>
          {chapter && <p>{chapter.description}</p>}
        </div>
      </header>
      <div className="road-page">
        {!ending ? <p className="road-prose">先点亮三枚印记的信标。远方的回应会带你走进第二段旅程。</p>
          : step ? <Passage step={step} prepare={prepare} /> : (
            <article>
              <h2>{finalName}</h2>
              <p className="road-prose">门边有七双鞋。铃挂好那盏修过的灯，把笔记摊在火边。</p>
              <Rescue />
              <button onClick={() => prepare("journal", "signal")}>
                {signalTested(campaign.choices.call) ? "翻开湖岸异闻" : "查阅信号笔记"} →
              </button>
            </article>
          )}
        {campaign.step > 0 && (
          <button className="road-history" onClick={() => setHistory(true)}>
            沿路留下的 {campaign.step} 页记录 →
          </button>
        )}
      </div>
      {history && <RoadHistory close={() => setHistory(false)} />}
    </section>
  );
}
