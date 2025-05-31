import { useEffect, useState } from "react";
import { Folio, type FocusRequest } from "./Folio.tsx";
import {
  BUILDINGS,
  ZONES,
  TECHNOLOGIES,
  formatCost,
  requirementsMet,
} from "../game/content.ts";
import { questAvailable, exploreSeconds, exploreRisk } from "../game/engine.ts";
import { QUESTS, SPECIAL } from "../game/rpg-content.ts";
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
  forest: [100, 96],
  river: [205, 188],
  quarry: [245, 62],
  ruins: [365, 165],
  marsh: [380, 305],
  observatory: [472, 62],
  rift: [605, 270],
};
function Region({ zone: z }: { zone: Zone }) {
  const visits = useGame((s) => s.discoveries[z.id] || 0);
  const seconds = useGame((s) => exploreSeconds(s, z.id));
  const damage = useGame((s) => exploreRisk(s, z.id).damage);
  const sanity = useGame((s) => Math.round(exploreRisk(s, z.id).sanity));
  const consequence = useGame((s) =>
    RETURN_STORIES.filter(
      (q) => s.quests[q.id] && (q.zone === z.id || q.id === "night-path"),
    )
      .map((q) => q.choices.find((c) => c.id === s.quests[q.id])!.description)
      .join(" "),
  );
  const salvage = useGame((s) => s.technologies.includes("salvage"));
  const committed = useGame((s) => s.task?.id === z.id && ["explore", "scavenge"].includes(s.task.kind));
  const minDamage = Math.round(damage * 0.6);
  const maxDamage = Math.round(damage);
  const firstSeal = !visits && ["ruins", "observatory", "rift"].includes(z.id);
  return (
    <article
      className="definition region-detail"
      data-definition={`explore:${z.id}`}
      tabIndex={-1}
    >
      <div className="definition-heading">
        <div>
          <p className="eyebrow">沿途见闻</p>
          <h3>{z.name}</h3>
        </div>
        <span>{visits ? `已去过 ${visits} 次` : "尚未踏足"}</span>
      </div>
      <p>{z.description}</p>
      {consequence && <p className="world-consequence">{consequence}</p>}
      <div className="region-facts">
        <div>
          <small>预计收获</small>
          <p className="effect">
            {formatCost(z.rewards)}
            {firstSeal ? " · 古老印记 1" : ""}
          </p>
        </div>
        <div>
          <small>远征风险</small>
          <p className="risk">
            生命 −{minDamage === maxDamage ? maxDamage : `${minDamage}–${maxDamage}`} · 理智 −
            {sanity}
          </p>
        </div>
      </div>
      {committed ? <p className="region-provisioned">补给已投入 · 营地仍可照料</p>
        : <><p className="region-supplies-title">携带补给</p><Costs cost={z.cost} /></>}
      <div className="button-row">
        <ActionButton action={{ type: "explore", id: z.id }}>
          探索{z.name} · {seconds}秒
        </ActionButton>
        {salvage && (
          <ActionButton action={{ type: "scavenge", id: z.id }}>
            搜索旧物<small>1食物 · 1清水 · 约22秒</small>
          </ActionButton>
        )}
      </div>
      <p className="panel-footnote">
        探索记录这片区域的故事；搜索把可拆解的旧物带回行囊。期间仍可采集和补给。
      </p>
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
  const frozen = useGame((s) => s.status !== "playing" || !!s.event);
  const destination = task && ["explore", "scavenge"].includes(task.kind) ? task.id : selected;
  const [routeX, routeY] = PLACES[destination] || PLACES.forest;
  const [book, setBook] = useState("");
  const [storyFocus, setStoryFocus] = useState("");
  useEffect(() => {
    if (focusRequest.action === "returns") setBook("returns");
    if (focusRequest.action.startsWith("quest:")) {
      const id = focusRequest.action.slice(6);
      setBook(RETURN_STORIES.some((q) => q.id === id) ? "returns" : "stories");
      setStoryFocus(id);
    }
  }, [focusRequest]);
  const available = ZONES.filter((z) =>
    requirementsMet(technologies, z.requires),
  );
  const zone = available.find((z) => z.id === selected) || available[0];
  function read(id: string) {
    setBook("");
    openQuest(id);
  }
  return (
    <section className="atlas-stage" aria-label="荒野地图与地点行动">
      <div className="atlas-canvas">
        <div className="atlas-caption">
          <span className="eyebrow">旧地图 / 新的脚印</span>
          <h1>火光之外</h1>
        </div>
        <div className="world-map" role="group" aria-label="荒野地图">
          <div className="atlas-plane">
          <img className="map-art" src={`${import.meta.env.BASE_URL}art/map.webp`} alt="" />
          <svg className="atlas-route" viewBox="0 0 720 390" preserveAspectRatio="none" aria-hidden="true" data-travel={!!task && ["explore", "scavenge"].includes(task.kind) || undefined} data-frozen={frozen || undefined}>
            <path d={`M55 310 Q${routeX * .45} ${routeY + 75} ${routeX} ${routeY}`} />
            <circle cx="55" cy="310" r="5" />
          </svg>
          {ZONES.map((z) => {
            const unlocked = available.includes(z),
              [x, y] = PLACES[z.id];
            return (
              <button
                key={z.id}
                className={`map-node ${zone?.id === z.id ? "selected" : ""} ${discoveries[z.id] ? "visited" : ""}`}
                style={{
                  left: `clamp(44px, ${(x / 720) * 100}%, calc(100% - 44px))`,
                  top: `clamp(36px, ${(y / 390) * 100}%, calc(100% - 36px))`,
                }}
                data-locked={!unlocked || undefined}
                aria-pressed={zone?.id === z.id}
                aria-label={`${z.name}${!unlocked ? "，尚未开放" : ""}`}
                title={
                  unlocked
                    ? z.description
                    : `需要${z.requires?.map(technologyName).join("、")}`
                }
                data-region={z.id}
                onClick={() => unlocked ? selectRegion(z.id) : follow("research", `research:${z.requires?.find((id) => !technologies.includes(id))}`)}
              >
                <span className="map-pin">
                  {discoveries[z.id] ? "◆" : unlocked ? "◇" : "×"}
                </span>
                <span className="map-node-label">{z.name}</span>
                {task && ["explore", "scavenge"].includes(task.kind) && task.id === z.id && <span className="map-journey">途中 · {task.remaining}秒</span>}
              </button>
            );
          })}
          </div>
        </div>
        <div className="atlas-tools">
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
            value={zone?.id}
            onChange={(e) => {
              const z = ZONES.find((z) => z.id === e.target.value)!;
              if (available.includes(z)) selectRegion(z.id);
              else follow("research", `research:${z.requires?.find((id) => !technologies.includes(id))}`);
            }}
          >
            {ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
                {!available.includes(z) ? ` · 需${technologyName(z.requires?.find((id) => !technologies.includes(id)) || "")}` : ""}
              </option>
            ))}
          </select>
        </label>
        {zone && <Region key={zone.id} zone={zone} />}
        <span className="map-key">◆ 已到访 · ◇ 可探索 · × 查看解锁手艺</span>
      </div>
      {book && (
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
      )}
    </section>
  );
}
// Names stay in content; the map itself has no gameplay authority.
const technologyName = (id: string) =>
  TECHNOLOGIES.find((t) => t.id === id)?.name || id;
