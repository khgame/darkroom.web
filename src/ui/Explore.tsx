import { useEffect, useState } from "react";
import { Folio, type FocusRequest } from "./Folio.tsx";
import { BUILDINGS, ZONES, TECHNOLOGIES, RESOURCE_NAMES, formatCost } from "../game/content.ts";
import {
  canReach,
  expeditionRewards,
  landmarks,
  leads,
  missingTech,
  place,
  routeHint,
  routeStart,
  surveyed,
} from "../game/exploration.ts";
import {
  CAPS,
  questAvailable,
  exploreSeconds,
  exploreRisk,
  searchSeconds,
  searchDamage,
} from "../game/engine.ts";
import { QUESTS, SPECIAL, LOOT, JUNK } from "../game/rpg-content.ts";
import { TRAIL } from "../game/campaign.ts";
import {
  ALL_QUESTS,
  RETURN_STORIES,
  returnStoryText,
} from "../game/return-stories.ts";
import { ReturnBoard } from "./ReturnBoard.tsx";
import { useGame } from "../store/hooks.ts";
import { ActionButton, Costs, Dialog } from "./primitives.tsx";
import { packCapacity, packWeight } from "../game/character.ts";
import { Survey } from "./Survey.tsx";
import type { Resource, Zone } from "../game/model.ts";
// Anchor positions are percentages of the full 3:2 plate, including its margins.
const PLACES: Record<string, [number, number]> = {
  camp: [12, 83],
  forest: [14, 42],
  river: [33, 70],
  quarry: [33, 27],
  ruins: [55, 53],
  marsh: [54, 86],
  observatory: [72, 20],
  rift: [88, 64],
};
const DISTANT: Record<string, string> = {
  quarry: "山腰的车辙",
  ruins: "下游的断墙",
  marsh: "南岸的微光",
  observatory: "山脊的高塔",
  rift: "东谷的裂口",
};
const position = (id: string) => ({
  left: `${PLACES[id][0]}%`,
  top: `${PLACES[id][1]}%`,
});

function route(z: Zone): Zone[] {
  return z.via ? [...route(place(z.via)), z] : [z];
}
function RouteLines({ destination }: { destination: Zone }) {
  const s = useGame((state) => state);
  const task = s.task;
  const traveling = task?.kind === "explore" || task?.kind === "scavenge";
  const path = route(destination);
  const progress = traveling ? 1 - task.remaining / task.total : 0;
  const fraction = 1 - Math.abs(1 - 2 * progress);
  const journey = ["camp", ...path.map((z) => z.id)].map((id) => PLACES[id].join(",")).join(" ");
  return (
    <svg className="chart-roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {ZONES.filter((z) => routeStart(s, z) === z && !path.includes(z)).map((z) => (
        <polyline
          key={z.id}
          points={`${PLACES[z.via || "camp"]} ${PLACES[z.id]}`}
          className={s.discoveries[z.id] ? "known-road" : "lead-road"}
        />
      ))}
      <polyline className="route-outline" points={journey} />
      <polyline className="route-focus" points={journey} />
      {traveling && (
        <polyline
          className="route-traveled"
          points={journey}
          pathLength="1"
          strokeDasharray={`${fraction} 1`}
        />
      )}
    </svg>
  );
}

type Follow = (tab: string, action?: string) => void;

function Salvage({ zone: z, underway }: { zone: Zone; underway: boolean }) {
  const s = useGame((state) => state);
  const items = [...new Set(LOOT[z.id])].map((id) => JUNK.find((j) => j.id === id)?.name);
  return (
    <div className="search-stores">
      <small>旧物线索 · 背包余量 {packCapacity(s) - packWeight(s)}</small>
      <p>{items.join("、")}</p>
      <p className="trip-risk">
        {underway ? "已带上" : "消耗"}食物 1、清水 1 · 生命 −{searchDamage(s, z).toFixed(1)}
      </p>
      <div className="button-row">
        <ActionButton action={{ type: "scavenge", id: z.id }}>
          搜索旧物 · {searchSeconds(s)}秒
        </ActionButton>
      </div>
    </div>
  );
}

function Region({
  zone: z, follow, select,
}: {
  zone: Zone;
  follow: Follow;
  select: (id: string) => void;
}) {
  const s = useGame((state) => state);
  const visits = s.discoveries[z.id] || 0;
  const start = routeStart(s, z);
  const unknown = start !== z;
  const tech = missingTech(s, z);
  const task = s.task;
  const committed = task?.id === z.id && (task.kind === "explore" || task.kind === "scavenge");
  const searched = committed && task.kind === "scavenge";
  const familiar = surveyed(s, z);
  const risk = exploreRisk(s, z.id);
  const low = +(risk.damage * 0.6).toFixed(1), high = +risk.damage.toFixed(1);
  const rewards = expeditionRewards(s, z);
  const overflow = (Object.keys(rewards) as Resource[]).filter((id) =>
    s.resources[id] + rewards[id]! - (committed ? 0 : z.cost[id] || 0) > CAPS[id],
  );
  const story = s.campaign.step === TRAIL.length && RETURN_STORIES.find((q) => q.zone === z.id);
  const revisit = story && !s.returnVisits.includes(z.id);
  const action = revisit ? "回访" : !visits ? "探路" : familiar ? "补给" : "勘察";
  const consequence = RETURN_STORIES.filter(
    (q) => s.quests[q.id] && (q.zone === z.id || q.id === "night-path"),
  )
    .map((q) => q.choices.find((c) => c.id === s.quests[q.id])!.description)
    .join(" ");
  const next = visits && !committed && !revisit
    ? leads(z).filter((child) => !s.discoveries[child.id])
    : [];
  const hint = revisit
    ? "此行可开启新的回访故事"
    : familiar
      ? "熟路 · 耗时 −20% · 风险 −25%"
      : visits
        ? `再勘察 ${z.stories.length - visits} 次可走熟这条路`
        : routeHint(s, z);
  const title = unknown ? DISTANT[z.id] : z.name;
  const status = committed
    ? `${task.remaining * 2 > task.total ? "去程" : "返程"} · 剩余 ${task.remaining} 秒`
    : unknown ? "缺少线索" : tech ? "已获线索" : `见闻 ${Math.min(visits, z.stories.length)} / ${z.stories.length}`;
  return (
    <article className="itinerary" data-definition={`explore:${z.id}`} tabIndex={-1}>
      <header>
        <small className="desk-kicker">远方 / {status}</small>
        <h2>{title}</h2>
      </header>
      <div className="trip-path" aria-label="前置路线">
        营地
        {route(start).map((point) => (
          <span key={point.id}> › {point.name}</span>
        ))}
        {unknown && " › …"}
      </div>
      {(!s.lit || unknown) && !committed ? (
        !s.lit ? (
          <>
            <p>点亮屋里的火，才能认出回营的路。</p>
            <button className="route-forward" onClick={() => follow("camp", "fire")}>
              先点燃篝火 →
            </button>
          </>
        ) : (
          <>
            <p>还不知道路怎么走。先去{start.name}，沿途的路标会指向下一站。</p>
            <button className="route-forward" data-route-next={start.id} onClick={() => select(start.id)}>
              去{start.name}探路 →
            </button>
          </>
        )
      ) : searched ? (
        <Salvage zone={z} underway />
      ) : (
        <>
          <p>{visits ? z.stories[Math.min(visits, z.stories.length) - 1] : z.description}</p>
          <div className="region-benefit">{hint}</div>
          {consequence && <p className="trip-consequence">{consequence}</p>}
          {story && !revisit && !s.quests[story.id] && (
            <button onClick={() => follow("explore", `quest:${story.id}`)}>
              回访有了回应 · {story.name} →
            </button>
          )}
          <div className="trip-facts">
            <small>{committed ? "已带上" : "出发消耗"}</small>
            {committed ? formatCost(z.cost) : <Costs cost={z.cost} />}
            <small>预计带回</small>
            <span>{formatCost(rewards)}</span>
            <small>{committed && task.survey ? "基础风险" : "归营风险"}</small>
            <span className="trip-risk">
              生命 −{low === high ? high : `${low}–${high}`} · 理智 −{+risk.sanity.toFixed(1)}
            </span>
          </div>
          {overflow.length > 0 && (
            <p className="trip-risk">{overflow.map((id) => RESOURCE_NAMES[id]).join("、")}存放空间有限，超出容量的部分无法入库。</p>
          )}
          {tech && !committed ? (
            <button
              className="route-forward"
              data-route-tech={tech}
              onClick={() => s.buildings.workbench
                ? follow("research", `research:${tech}`)
                : follow("camp", "build:workbench")}
            >
              {s.buildings.workbench ? `研究${technologyName(tech)}` : `先建工作台，研究${technologyName(tech)}`} →
            </button>
          ) : (
            <>
              <Survey zone={z} />
              <div className="button-row">
                <ActionButton action={{ type: "explore", id: z.id }}>
                  {action} · {exploreSeconds(s, z.id)}秒
                </ActionButton>
              </div>
              {next.length > 0 && (
                <div className="next-leads">
                  <small>沿线可去</small>
                  {next.map((child) => (
                    <button key={child.id} data-lead={child.id} onClick={() => select(child.id)}>
                      {child.name} →
                    </button>
                  ))}
                </div>
              )}
              {s.technologies.includes("salvage") && visits > 0 && !committed && (
                <Salvage zone={z} underway={false} />
              )}
            </>
          )}
        </>
      )}
    </article>
  );
}

export function QuestDialog({ id, close }: { id: string; close: () => void }) {
  const quest = ALL_QUESTS.find((q) => q.id === id)!;
  const text = useGame((s) => returnStoryText(s, id));
  const revisit = RETURN_STORIES.some((q) => q.id === id);
  const [selected, setSelected] = useState(quest.choices[0].id);
  const choice = quest.choices.find((c) => c.id === selected)!;
  return (
    <Dialog
      title={quest.name}
      close={close}
      className="quest-dialog quest-book"
    >
      <Folio
        title="你会怎样回应"
        eyebrow="选择后不可更改 · 时间已暂停"
        items={quest.choices.map((c) => ({ id: c.id, name: c.label }))}
        selected={selected}
        select={setSelected}
        actions={
          <ActionButton
            action={{ type: "quest", id, choice: choice.id }}
            after={close}
          >
            作出这个选择 →
          </ActionButton>
        }
      >
        <p className="eyebrow">
          {revisit ? "旧地的新回应" : "荒野中的另一条路"} / 时间已暂停
        </p>
        <p className="quest-story">{text}</p>
        <div className="quest-choices" data-choice-count="1">
          {quest.choices
            .filter((c) => c.id === selected)
            .map((c) => (
              <article key={c.id}>
                <div className="choice-check">
                  {c.check && (
                    <span>
                      {SPECIAL.find((a) => a.id === c.check!.attribute)!.name}{" "}
                      {c.check.value}
                    </span>
                  )}
                  {c.building && (
                    <span>
                      {BUILDINGS.find((b) => b.id === c.building)!.name}
                    </span>
                  )}
                </div>
                <h3>{c.label}</h3>
                <p>{c.description}</p>
                {Object.keys(c.cost).length > 0 && <Costs cost={c.cost} />}
                <p className="effect">收获 {formatCost(c.rewards)}</p>
              </article>
            ))}
        </div>
        <p className="panel-footnote">
          选择后不可更改。这段故事会写进笔记，世界会记住你的处理方式。
        </p>
      </Folio>
    </Dialog>
  );
}
function Stories({
  open,
  focus,
}: {
  open: (id: string) => void;
  focus: string;
}) {
  const available = useGame((s) =>
    QUESTS.filter((q) => questAvailable(s, q.id) || s.quests[q.id])
      .map((q) => q.id)
      .join("|"),
  );
  const resolved = useGame((s) => s.quests);
  const blocked = useGame(
    (s) => !!s.task || !!s.event || !["playing", "paused"].includes(s.status),
  );
  const [selected, setSelected] = useState(focus);
  const items = QUESTS.filter((q) => available.split("|").includes(q.id));
  const q = items.find((q) => q.id === selected) || items[0];
  if (!q)
    return (
      <p className="empty-note">
        继续探索河岸、旧镇与远方的聚落，会听见这里的人。
      </p>
    );
  const choice = q.choices.find((c) => c.id === resolved[q.id]);
  return (
    <Folio
      title="荒野里的声音"
      eyebrow={`${QUESTS.filter((q) => resolved[q.id]).length}/3 已回应`}
      items={items}
      selected={q.id}
      select={setSelected}
    >
      <article className="story-card" data-definition={`quest:${q.id}`}>
        <p className="eyebrow">
          {q.zone ? ZONES.find((z) => z.id === q.zone)?.name : "信号室"}
        </p>
        <h3>{q.name}</h3>
        <p>{choice ? choice.outcome : q.text}</p>
        {choice ? (
          <p className="return-result">✓ {choice.label}</p>
        ) : (
          <button
            className="story-open"
            data-quest={q.id}
            disabled={blocked}
            onClick={() => open(q.id)}
          >
            读这段故事
          </button>
        )}
        {blocked && !choice && (
          <p className="warning-text">先完成当前行动并回应营地来客。</p>
        )}
      </article>
    </Folio>
  );
}
export function Explore({
  openQuest,
  selected,
  selectRegion,
  followTrail,
  focusRequest,
  follow,
}: {
  openQuest: (id: string) => void;
  selected: string;
  selectRegion: (id: string) => void;
  followTrail: () => void;
  focusRequest: FocusRequest;
  follow: (tab: string, action?: string) => void;
}) {
  const technologies = useGame((s) => s.technologies);
  const discoveries = useGame((s) => s.discoveries);
  const trailStep = useGame((s) => (s.ending ? s.campaign.step : -1));
  const resolved = useGame((s) => s.quests);
  const task = useGame((s) => s.task);
  const atlas = { technologies, discoveries };
  const travel = task && (task.kind === "explore" || task.kind === "scavenge");
  const zone = place(selected) || ZONES[0];
  const destination = travel ? place(task.id) : routeStart(atlas, zone);
  const zoneLabel = routeStart(atlas, zone) !== zone ? DISTANT[zone.id] : zone.name;
  const nextSeal = landmarks.find((z) => !discoveries[z.id]);
  const [compactMap, setCompactMap] = useState(!focusRequest.action && !travel);
  function pick(id: string) {
    setCompactMap(false);
    selectRegion(id);
  }
  const tracker = (
    <button
      className="seal-tracker"
      data-seal-tracker
      onClick={() =>
        nextSeal ? pick(nextSeal.id) : follow("camp", "build:beacon")
      }
    >
      {nextSeal
        ? `印记 ${landmarks.filter((z) => discoveries[z.id]).length} / ${landmarks.length} ›`
        : "印记已齐 · 信标 ›"}
    </button>
  );
  const [book, setBook] = useState("");
  const reports = useGame((s) => s.logs)
    .filter((l) => l.topic === "discovery")
    .slice(-5)
    .reverse();
  const [storyFocus, setStoryFocus] = useState("");
  useEffect(() => {
    if (focusRequest.action.startsWith("explore:")) setCompactMap(false);
    if (focusRequest.action === "returns") setBook("returns");
    if (focusRequest.action.startsWith("quest:")) {
      const id = focusRequest.action.slice(6);
      setBook(RETURN_STORIES.some((q) => q.id === id) ? "returns" : "stories");
      setStoryFocus(id);
    }
  }, [focusRequest]);
  function read(id: string) {
    setBook("");
    openQuest(id);
  }
  return (
    <section
      className="field-desk expedition-desk"
      data-show-map={compactMap || undefined}
      aria-label="荒野地图与地点行动"
    >
      <div className="chart">
        <div className="chart-head">
          <h1>荒野路线</h1>
          <span>已探 {ZONES.filter((z) => discoveries[z.id]).length} / {ZONES.length}</span>
          {tracker}
        </div>
        <div className="chart-window" role="group" aria-label="荒野地图">
          <div className="atlas-plane">
            <img className="map-art" src={`${import.meta.env.BASE_URL}art/atlas.webp`} alt="" />
            <RouteLines destination={destination} />
            <button className="map-node road-origin" style={position("camp")} onClick={() => follow("camp")}>
              <span>营地</span>
            </button>
            {ZONES.map((z) => {
              const start = routeStart(atlas, z);
              const unknown = start !== z;
              const visiting = travel && task.id === z.id;
              const name = unknown ? DISTANT[z.id] : z.name;
              const tech = missingTech(atlas, z);
              const visited = discoveries[z.id];
              const state = unknown
                ? `先探索${start.name}`
                : tech ? `需要${technologyName(tech)}`
                  : surveyed(atlas, z) ? "熟路" : visited ? "已到访" : "可探路";
              return (
                <button
                  key={z.id}
                  className="map-node"
                  style={position(z.id)}
                  data-locked={!canReach(atlas, z) || undefined}
                  data-unknown={unknown || undefined}
                  data-visited={!!visited || undefined}
                  data-travel={visiting || undefined}
                  aria-pressed={zone.id === z.id}
                  aria-label={`${name}，${state}`}
                  title={`${name} · ${state}`}
                  data-region={z.id}
                  onClick={() => pick(z.id)}
                >
                  <span>
                    {unknown ? "?" : `${visited ? "✓" : tech ? "◇" : "◆"} ${name}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="chart-tools">
          <div className="chart-key">
            <span>✓ 已探</span> ◆ 可探 · ◇ 需研究 · ? 未知
          </div>
          {travel && (
            <button className="chart-progress" onClick={() => pick(task.id)}>
              {destination.name} · {task.remaining * 2 > task.total ? "去程" : "返程"} {task.remaining}秒
            </button>
          )}
          <div className="chart-selection">
            <p>
              {routeStart(atlas, zone) !== zone
                ? `还缺线索，先去${routeStart(atlas, zone).name}探路。`
                : discoveries[zone.id]
                  ? zone.stories[Math.min(discoveries[zone.id], zone.stories.length) - 1]
                  : zone.description}
            </p>
            <button className="desk-back" onClick={() => setCompactMap(false)}>查看{zoneLabel} →</button>
          </div>
          {reports.length > 0 && (
            <button onClick={() => setBook("reports")} data-map-book="reports">
              沿途见闻
            </button>
          )}
          <button onClick={() => setBook("stories")} data-map-book="stories">
            荒野里的声音 <small>{QUESTS.filter((q) => resolved[q.id]).length}/{QUESTS.length}</small>
          </button>
          {trailStep === TRAIL.length && (
            <button onClick={() => setBook("returns")} data-map-book="returns">
              后来发生的事 <small>{RETURN_STORIES.filter((q) => resolved[q.id]).length}/{RETURN_STORIES.length}</small>
            </button>
          )}
          {trailStep >= 0 && trailStep < TRAIL.length && (
            <button onClick={followTrail}>循着回应 · 继续旅途</button>
          )}
        </div>
      </div>
      <div className="atlas-detail" key={zone.id}>
        <div className="chart-pick">
          <button className="desk-back" onClick={() => setCompactMap(true)}>← 地图</button>
          <select
            aria-label="选择远征地点"
            value={zone.id}
            onChange={(e) => pick(e.target.value)}
          >
            {ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {routeStart(atlas, z) !== z
                  ? `${DISTANT[z.id]} · 先去${routeStart(atlas, z).name}`
                  : z.name + (missingTech(atlas, z)
                    ? ` · 需${technologyName(missingTech(atlas, z)!)}`
                    : discoveries[z.id] ? " ✓" : "")}
              </option>
            ))}
          </select>
        </div>
        <Region zone={zone} follow={follow} select={pick} />
      </div>
      {book === "reports" ? (
        <Dialog
          pauseTime
          title="沿途见闻"
          close={() => setBook("")}
          className="discovery-book"
        >
          <div className="trip-reports">
            {reports.map((report) => (
              <p key={report.id}>{report.text}</p>
            ))}
            <button
              className="text-button"
              onClick={() => follow("journal", "logs")}
            >
              查看全部记录 →
            </button>
          </div>
        </Dialog>
      ) : (
        book && (
          <Dialog
            title={book === "returns" ? "后来发生的事" : "荒野里的声音"}
            close={() => setBook("")}
            className="story-book"
          >
            {book === "returns" ? (
              <ReturnBoard
                open={read}
                initial={storyFocus}
                leave={() => setBook("")}
              />
            ) : (
              <Stories key={storyFocus} open={read} focus={storyFocus} />
            )}
          </Dialog>
        )
      )}
    </section>
  );
}
// Names stay in content; the map itself has no gameplay authority.
const technologyName = (id: string) =>
  TECHNOLOGIES.find((t) => t.id === id)?.name || id;
