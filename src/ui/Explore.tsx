import { useEffect, useState } from "react";
import { Folio, type FocusRequest } from "./Folio.tsx";
import { BUILDINGS, ZONES, TECHNOLOGIES, formatCost } from "../game/content.ts";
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
import type { Zone } from "../game/model.ts";
const PLACES: Record<string, [number, number]> = {
  camp: [89, 295],
  forest: [88, 96],
  river: [201, 191],
  quarry: [254, 62],
  ruins: [365, 164],
  marsh: [380, 302],
  observatory: [472, 62],
  rift: [605, 268],
};

const DISTANT: Record<string, string> = {
  quarry: "山腰的车辙",
  ruins: "下游的断墙",
  marsh: "南岸的微光",
  observatory: "山脊的高塔",
  rift: "东谷的裂口",
};
function road(z: Zone, continuing = false) {
  const [x, y] = PLACES[z.via || "camp"];
  const [endX, endY] = PLACES[z.id];
  return (
    (continuing ? "" : `M${x} ${y} `) +
    `Q${(x + endX) / 2 - 16} ${(y + endY) / 2 + 20} ${endX} ${endY}`
  );
}

function RouteLines({ destination }: { destination: Zone }) {
  const s = useGame((state) => state);
  const task = s.task;
  const traveling =
    task && (task.kind === "explore" || task.kind === "scavenge");
  const path: Zone[] = [];
  for (
    let z: Zone | undefined = destination;
    z;
    z = z.via ? place(z.via) : undefined
  )
    path.unshift(z);
  const visible = ZONES.filter((z) => routeStart(s, z) === z);
  const progress = traveling ? 1 - task.remaining / task.total : 0;
  const fraction = 1 - Math.abs(1 - 2 * progress);
  const journey = path.map((node, i) => road(node, i > 0)).join(" ");
  return (
    <svg
      className="expedition-roads"
      viewBox="0 0 720 390"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {visible
        .filter((z) => !path.includes(z))
        .map((z) => (
          <path
            key={z.id}
            d={road(z)}
            className={s.discoveries[z.id] ? "known-road" : "lead-road"}
          />
        ))}
      <path className="route-outline" d={journey} />
      <path className="route-focus" d={journey} />
      {traveling && (
        <path
          className="route-traveled"
          d={journey}
          pathLength="1"
          strokeDasharray={`${fraction} 1`}
        />
      )}
    </svg>
  );
}

type Follow = (tab: string, action?: string) => void;
function Region({
  zone: z,
  follow,
  select,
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
  const gate = !s.lit
    ? "先点燃篝火"
    : unknown
      ? `去${start.name}探路`
      : tech
        ? !s.buildings.workbench
          ? "先建工作台"
          : `研究${technologyName(tech)}`
        : "";
  const task = s.task;
  const committed =
    task?.id === z.id && ["explore", "scavenge"].includes(task.kind);
  const searched = committed && task.kind === "scavenge";
  const familiar = surveyed(s, z);
  const salvage = s.technologies.includes("salvage");
  const risk = exploreRisk(s, z.id);
  const low = Math.round(risk.damage * 0.6),
    high = Math.round(risk.damage);
  const revisit =
    s.campaign.step === TRAIL.length &&
    RETURN_STORIES.some((q) => q.zone === z.id) &&
    !s.returnVisits.includes(z.id);
  const action = revisit
    ? "回访"
    : !visits
      ? "探路"
      : familiar
        ? "补给"
        : "勘察";
  const consequence = RETURN_STORIES.filter(
    (q) => s.quests[q.id] && (q.zone === z.id || q.id === "night-path"),
  )
    .map((q) => q.choices.find((c) => c.id === s.quests[q.id])!.description)
    .join(" ");
  const next =
    visits && !committed && !revisit
      ? leads(z).filter((child) => !s.discoveries[child.id])
      : [];
  const hint = searched
    ? "搜索旧物 · 放入行囊，带回营地拆解"
    : revisit
      ? "此行可开启新的回访故事"
      : familiar
        ? "熟路 · 耗时 −20% · 风险 −25%"
        : routeHint(s, z);
  const go = () => {
    if (!s.lit) follow("camp", "fire");
    else if (unknown) select(start.id);
    else if (!s.buildings.workbench) follow("camp", "build:workbench");
    else follow("research", `research:${tech}`);
  };
  const title = unknown ? DISTANT[z.id] : z.name;
  return (
    <article
      className="definition region-detail"
      data-definition={`explore:${z.id}`}
      tabIndex={-1}
    >
      <div className="definition-heading">
        <h3>{title}</h3>
        <span>
          {unknown
            ? "缺少线索"
            : tech
              ? "已获线索"
              : `见闻 ${Math.min(visits, z.stories.length)} / ${z.stories.length}`}
        </span>
      </div>
      {(!s.lit || unknown) && !committed ? (
        <div className="route-gate">
          <p>
            {!s.lit
              ? "点亮屋里的火，才能认出回营的路。"
              : `从${start.name}开始，沿途的路标会指向下一站。找到线索后，再决定要不要往前走。`}
          </p>
          <div className="button-row">
            <button
              className="route-forward"
              data-route-next={start.id}
              onClick={go}
            >
              {gate} →
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="region-story">
            {visits
              ? z.stories[Math.min(visits, z.stories.length) - 1]
              : z.description}
          </div>
          {next.length === 0 ? (
            <div className="region-benefit">{hint}</div>
          ) : (
            <div className="next-leads">
              <span>沿线可去</span>
              {next.map((child) => (
                <button
                  key={child.id}
                  data-lead={child.id}
                  onClick={() => select(child.id)}
                >
                  {child.name} →
                </button>
              ))}
            </div>
          )}
          {consequence && <p className="world-consequence">{consequence}</p>}
          <div className="region-facts">
            {searched ? (
              <>
                <div>
                  <small>可能找到</small>
                  <p className="effect">
                    {Array.from(new Set(LOOT[z.id]))
                      .map((id) => JUNK.find((j) => j.id === id)?.name)
                      .join("、")}
                  </p>
                </div>
                <div>
                  <small>搜索风险</small>
                  <p className="risk">生命 −{searchDamage(s, z).toFixed(1)}</p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <small>{familiar ? "沿路补给" : "本次远征"} · 可带回</small>
                  <p className="effect">
                    {formatCost(expeditionRewards(s, z))}
                  </p>
                </div>
                <div>
                  <small>远征风险</small>
                  <p className="risk">
                    生命 −{low === high ? high : `${low}–${high}`} · 理智 −
                    {Math.round(risk.sanity)}
                  </p>
                </div>
              </>
            )}
          </div>
          {committed ? (
            <div className="trip-stores">
              已带上{formatCost(searched ? { food: 1, water: 1 } : z.cost)} ·{" "}
              {task.remaining * 2 > task.total ? "去程" : "返程"}
            </div>
          ) : (
            <div className="trip-stores">
              出发消耗 <Costs cost={z.cost} />
            </div>
          )}
          <div className="button-row">
            {tech && !committed ? (
              <button
                className="route-forward"
                data-route-tech={tech}
                onClick={go}
              >
                {gate} →
              </button>
            ) : (
              <>
                {(!committed || !searched) && (
                  <ActionButton action={{ type: "explore", id: z.id }}>
                    {action} · {exploreSeconds(s, z.id)}秒
                  </ActionButton>
                )}
                {salvage && (searched || (visits > 0 && !committed)) && (
                  <ActionButton action={{ type: "scavenge", id: z.id }}>
                    搜索旧物 · {searchSeconds(s)}秒
                    <small>食物 1 · 清水 1</small>
                  </ActionButton>
                )}
              </>
            )}
          </div>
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
      className="atlas-stage"
      data-show-map={compactMap || undefined}
      aria-label="荒野地图与地点行动"
    >
      <div className="atlas-canvas">
        <div className="atlas-caption">
          <h1>荒野路线</h1>
          <span>
            已探 {ZONES.filter((z) => discoveries[z.id]).length} /{" "}
            {ZONES.length}
          </span>
          <button
            className="map-switch"
            aria-pressed={!!compactMap}
            onClick={() => setCompactMap(!compactMap)}
          >
            {compactMap ? "看详情" : "看地图"}
          </button>
          {tracker}
        </div>
        <div className="world-map" role="group" aria-label="荒野地图">
          <div className="atlas-plane">
            <img
              className="map-art"
              src={`${import.meta.env.BASE_URL}art/map.webp`}
              alt=""
            />
            <RouteLines destination={destination} />
            <span
              className="road-origin"
              style={{
                left: `${PLACES.camp[0] / 7.2}%`,
                top: `${PLACES.camp[1] / 3.9}%`,
              }}
            >
              营地
            </span>
            {ZONES.map((z) => {
              const unknown = routeStart(atlas, z) !== z;
              const [x, y] = PLACES[z.id];
              const traveling = travel && task.id === z.id;
              const name = unknown ? DISTANT[z.id] : z.name;
              const state = unknown
                ? `先探索${routeStart(atlas, z).name}`
                : missingTech(atlas, z)
                  ? `需要${technologyName(missingTech(atlas, z)!)}`
                  : surveyed(atlas, z)
                    ? "熟路"
                    : discoveries[z.id]
                      ? "已到访"
                      : "可探路";
              return (
                <button
                  key={z.id}
                  className={`map-node ${zone.id === z.id ? "selected" : ""} ${discoveries[z.id] ? "visited" : ""}`}
                  style={{ left: `${x / 7.2}%`, top: `${y / 3.9}%` }}
                  data-locked={!canReach(atlas, z) || undefined}
                  data-unknown={unknown || undefined}
                  aria-pressed={zone.id === z.id}
                  aria-label={`${name}，${state}`}
                  title={`${name} · ${state}`}
                  data-region={z.id}
                  onClick={() => pick(z.id)}
                >
                  <span className="map-pin">
                    {unknown
                      ? "?"
                      : discoveries[z.id]
                        ? "✓"
                        : missingTech(atlas, z)
                          ? "◇"
                          : "◆"}
                  </span>
                  {!unknown && <span className="map-node-label">{z.name}</span>}
                  {traveling && (
                    <span className="map-journey">
                      {task.remaining * 2 > task.total ? "去程" : "返程"} ·{" "}
                      {task.remaining}秒
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="atlas-tools">
          {reports.length > 0 && (
            <button onClick={() => setBook("reports")} data-map-book="reports">
              沿途见闻
            </button>
          )}
          <button onClick={() => setBook("stories")} data-map-book="stories">
            荒野里的声音{" "}
            <small>{QUESTS.filter((q) => resolved[q.id]).length}/3</small>
          </button>
          {trailStep === TRAIL.length && (
            <button onClick={() => setBook("returns")} data-map-book="returns">
              后来发生的事{" "}
              <small>
                {RETURN_STORIES.filter((q) => resolved[q.id]).length}/3
              </small>
            </button>
          )}
          {trailStep >= 0 && trailStep < TRAIL.length && (
            <button onClick={followTrail}>循着回应 · 继续旅途</button>
          )}
        </div>
      </div>
      <div className="atlas-detail">
        <label className="region-index">
          选择远征地点
          <select
            aria-label="选择远征地点"
            value={zone.id}
            onChange={(e) => pick(e.target.value)}
          >
            {ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {routeStart(atlas, z) !== z
                  ? `${DISTANT[z.id]} · 先去${routeStart(atlas, z).name}`
                  : z.name +
                    (missingTech(atlas, z)
                      ? ` · 需${technologyName(missingTech(atlas, z)!)}`
                      : discoveries[z.id]
                        ? " ✓"
                        : "")}
              </option>
            ))}
          </select>
        </label>
        <Region key={zone.id} zone={zone} follow={follow} select={pick} />
        <span className="map-key">◆ 可探路 · ◇ 需研究 · ✓ 已到访</span>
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
