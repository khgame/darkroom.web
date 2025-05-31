import { valley } from "./valley.ts";
import { townName } from "../game/settlement.ts";
import { Rescue } from "./Rescue.tsx";
import { signalTested } from "../game/campaign.ts";
import { clock } from "./format.ts";
import { useEffect, useState } from "react";
import { INCIDENTS, PERKS, WORLDS } from "../game/content.ts";
import { DAY_SECONDS, nextGoal, period, taskLabel } from "../game/engine.ts";
import { QUESTS } from "../game/rpg-content.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { ActionButton, Dialog } from "./primitives.tsx";
const WEATHER = { clear: "晴朗", rain: "雨天", fog: "浓雾", cold: "寒冷" };
function Clock() {
  const seconds = useGame((s) => s.seconds);
  return (
    <span className="clock" data-testid="clock">
      {clock(seconds)}
    </span>
  );
}
export function WorldBar() {
  const dispatch = useDispatchGame();
  const state = useGame(
    (s) =>
      `${Math.floor(s.seconds / DAY_SECONDS) + 1}|${period(s)}|${s.weather}|${s.status}|${s.event || ""}|${s.worldSeed % WORLDS.length}`,
  );
  const [day, time, weather, status, event, world] = state.split("|");
  return (
    <div className="world-bar">
      <span
        className={`live-dot ${status === "playing" && !event ? "active" : ""}`}
      />
      <span>第 {day} 天</span>
      <span title={WORLDS[Number(world)].description}>
        {WORLDS[Number(world)].name} · {time} ·{" "}
        {WEATHER[weather as keyof typeof WEATHER]}
      </span>
      <span className="world-status">
        {event
          ? "抉择中 · 时间暂停"
          : (
              {
                playing: "营地正在运转",
                paused: "时间已暂停",
                dead: "本轮结束",
                won: "信标已回应",
              } as Record<string, string>
            )[status]}
      </span>
      <Clock />
      <button
        className="text-button"
        data-action={status === "playing" ? "pause" : "resume"}
        disabled={["dead", "won"].includes(status)}
        title="Space 暂停 / 继续"
        onClick={() =>
          dispatch(perform({ type: status === "playing" ? "pause" : "resume" }))
        }
      >
        {status === "playing" ? "暂停" : "继续"}
      </button>
    </div>
  );
}
export function Goal({
  navigate,
}: {
  navigate: (tab: string, action?: string) => void;
}) {
  const value = useGame((s) => JSON.stringify(nextGoal(s)));
  const goal: ReturnType<typeof nextGoal> = JSON.parse(value);
  return (
    <section className="goal-panel">
      <div>
        <span className="eyebrow">一条可以尝试的路 / 你也可以走向别处</span>
        <h2>{goal.title}</h2>
        <p>
          {goal.action?.startsWith("trail:")
            ? "备好沿途物资，继续救援。翻开这一段故事与可用方案。"
            : goal.text}
        </p>
      </div>
      <button
        className="goal-open"
        aria-label={`查看目标：${goal.title}`}
        onClick={() => navigate(goal.tab, goal.action)}
      >
        翻开目标
      </button>
    </section>
  );
}
export function Events() {
  const event = useGame((s) => s.event);
  const paused = useGame((s) => s.status === "paused");
  const incident = INCIDENTS.find((e) => e.id === event);
  if (!incident) return null;
  return (
    <section className="incident-panel" aria-label="营地事件">
      <span className="eyebrow">有人，或有什么，来了</span>
      <h2>{incident.title}</h2>
      <p>{incident.text}</p>
      {paused && (
        <ActionButton action={{ type: "resume" }}>继续并回应来客</ActionButton>
      )}
      <div className="choice-list">
        {incident.choices.map((choice, index) => (
          <ActionButton key={choice.label} action={{ type: "choose", index }}>
            <strong>{choice.label}</strong>
            <span>{choice.hint}</span>
          </ActionButton>
        ))}
      </div>
      <small className="muted">做出选择前，生存消耗与生产都会暂停。</small>
    </section>
  );
}
export function TaskProgress() {
  const task = useGame((s) => s.task);
  const frozen = useGame((s) =>
    s.event ? "待回应" : s.status === "paused" ? "已暂停" : "",
  );
  if (!task) return null;
  return (
    <section className="task-panel" data-frozen={frozen || undefined}>
      <div className="section-top">
        <strong>{taskLabel(task)}</strong>
        <span>
          {frozen && <i className="task-frozen">{frozen} · </i>}
          {task.remaining}秒{" "}
          <ActionButton action={{ type: "cancel" }}>取消</ActionButton>
        </span>
      </div>
      <div
        className="task-track"
        role="progressbar"
        aria-label={taskLabel(task)}
        aria-valuemin={0}
        aria-valuemax={task.total}
        aria-valuenow={task.total - task.remaining}
        aria-valuetext={`${frozen || "进行中"}，剩余${task.remaining}秒`}
      >
        <div
          style={{ transform: `scaleX(${1 - task.remaining / task.total})` }}
        />
      </div>
      <small>期间可采集、进食、饮水与添柴；营地继续运转。</small>
    </section>
  );
}
export function Discovery({ suppressed = -1 }: { suppressed?: number }) {
  const entry = useGame((s) => {
    for (let i = s.logs.length - 1; i >= 0; i--)
      if (s.logs[i].topic) return s.logs[i];
    return null;
  });
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const [held, setHeld] = useState(false);
  const busy = useGame((s) => !!s.task);
  const entryId = entry?.id;
  useEffect(() => {
    if (entryId === undefined || held || reading) return;
    const timer = window.setTimeout(() => setDismissed(entryId), 10000);
    return () => window.clearTimeout(timer);
  }, [entryId, held, reading]);
  if (!entry || dismissed === entry.id || entry.id <= suppressed) return null;
  return (
    <>
      {!busy && <div className={`discovery-toast ${entry.topic}`} role="status"
        onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}>
        <button className="discovery-read" onClick={() => setReading(true)}>
          <span>{entry.topic === "discovery" ? "⌖" : "✓"}</span>
          <p>{entry.text}</p>
          <small>读一读</small>
        </button>
        <button aria-label="收起发现" onClick={() => setDismissed(entry.id)}>
          ×
        </button>
      </div>}
      {reading && (
        <Dialog
          pauseTime
          title="带回来的故事"
          close={() => { setReading(false); setDismissed(entry.id); }}
          className="discovery-book"
        >
          <p className="eyebrow">{clock(entry.time)} · 留在你的笔记里</p>
          <p className="quest-story">{entry.text}</p>
        </Dialog>
      )}
    </>
  );
}
export function Inheritance() {
  const dispatch = useDispatchGame();
  const meta = useGame((s) => s.meta);
  const status = useGame((s) => s.status);
  return (
    <div className="inheritance">
      <p className="eyebrow">留下来的东西</p>
      <h3>
        命运 <span>{meta.fate}</span>
      </h3>
      <p className="muted">
        笔记永久保留。传承在下一轮生效；重新开始会重置本轮营地和人物。
      </p>
      <div className="perk-list">
        {PERKS.map((perk) => (
          <button
            key={perk.id}
            disabled={
              meta.perks.includes(perk.id) ||
              meta.fate < perk.cost ||
              !["dead", "won", "ready"].includes(status)
            }
            onClick={() => dispatch(perform({ type: "perk", id: perk.id }))}
          >
            <strong>
              {perk.name}
              <span>
                {meta.perks.includes(perk.id) ? "已记住" : `${perk.cost} 命运`}
              </span>
            </strong>
            <small>{perk.description}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
export function Ending({
  reset,
  follow,
}: {
  reset: () => void;
  follow: (tab: string, action?: string) => void;
}) {
  const [reading, setReading] = useState(false);
  const dispatch = useDispatchGame();
  const status = useGame((s) => s.status);
  const seconds = useGame((s) => s.seconds);
  const tech = useGame((s) => s.technologies.length);
  const discovered = useGame((s) => Object.keys(s.discoveries).length);
  const quests = useGame((s) => s.quests);
  const town = useGame(townName);
  const completed = useGame((s) => s.campaign.completedAt !== null);
  const choices = useGame((s) => s.campaign.choices);
  const ending = useGame((s) => s.ending);
  return (
    <section className={`ending-panel ${status}`} role="status">
      <img alt="" className="end-scene" src={`${import.meta.env.BASE_URL}art/${
        status === "dead" ? "valley-empty"
          : !completed ? "trail-signal"
          : ending === "下一盏灯" ? "trail-snow"
          : ending === "共同的火" ? "trail-power" : "valley-" + valley[town]
      }.webp`} />
      <div className="end-page">
      <p className="eyebrow">
        {status === "won"
          ? completed
            ? "火边有人 · 两章旅程完成"
            : "第一章完成 · 信标另一端的求救"
          : "这一轮的最后一页"}
      </p>
      <h1>
        {status === "won"
          ? completed
            ? ending
            : "远方有光，也有人回应。"
          : "火光之后，仍有下一次。"}
      </h1>
      <p>
        {status === "won"
          ? completed
            ? ending === "下一盏灯"
              ? "铃与苇终于回到火边。你把守夜的位置交给他们，带着修好的收音机走向下一次回应。这一次，离开不再意味着没有地方回来。"
              : ending === "共同的火"
                ? "铃与苇终于回到火边。电站的光没有只照着一条路，旧账也不再只有一个人知道。你曾以为归途是离开，如今，它把更多人带回同一张桌旁。"
                : "铃与苇终于回到火边。还有承诺等着兑现，还有名字等着被听见。但原来那间空房里，已经有人为下一位归来者留了热水。"
            : "沙沙声里，有个女孩说：我是铃。别来接光，来接人。先前的归途，把你带到了另一个人的求救。第二章还在前方。"
          : "失败不会带走你的笔记。补给、理智和远征的准备，都可以在下一次改变。"}
      </p>
      {status === "won" && completed && <Rescue />}
      {status === "won" && completed && signalTested(choices.call) &&
        <button className="lake-page" onClick={() => {
          dispatch(perform({ type: "continue" }));
          follow("journal", "signal");
        }}>留下，翻开湖边那一页 →</button>}
      <button className="ending-notes" onClick={() => setReading(true)}>
        翻看这轮留下的故事与传承
      </button>
      {reading && (
        <Dialog
          title="这轮留下的东西"
          close={() => setReading(false)}
          className="ending-book"
        >
          {" "}
          {completed && (
            <div className="campaign-epilogue">
              <p className="epilogue">
                {choices.bridge === "shared"
                  ? "涨水桥头：你搭的木桥留给了两岸，伤者不必再独自过河。"
                  : "涨水桥头：索道一次只能送一个人。你们把更慢、更费力的回程走完了。"}
              </p>
              <p className="epilogue">
                {choices.ledger === "truth"
                  ? "旧水电站：苇读出了当年隐去的账页。铃没有替他回答，也没有再替他藏起它。"
                  : "旧水电站：苇还没有把旧账讲给两岸听。被救回的人，也带回了没有说完的话。"}
              </p>
              <p className="epilogue">
                {choices.power === "share"
                  ? "两条旧线一起亮起。下游送来了第一批食物与清水，火边的人也开始照顾远方。"
                  : "雪脊的路灯先亮了起来。下游仍在等待，你把这件事写在下一页的开头。"}
              </p>
            </div>
          )}
          {QUESTS.filter((q) => quests[q.id]).map((q) => (
            <p className="epilogue" key={q.id}>
              {q.choices.find((c) => c.id === quests[q.id])!.outcome}
            </p>
          ))}
          <Inheritance />
        </Dialog>
      )}
      <p className="muted">
        生存 {clock(seconds)} · 掌握 {tech} 项科技 · 发现 {discovered} 个地点
      </p>
      <div className="button-row">
        {status === "won" && (
          <button
            className="primary-button"
            data-action="continue"
            onClick={() => {
              dispatch(perform({ type: "continue" }));
              follow(completed ? "explore" : "trail");
            }}
          >
            {completed ? "留下，继续探索" : "跟随回应 · 开始第二章"}
          </button>
        )}
        <button className="secondary-button" onClick={reset}>
          带着笔记重新开始
        </button>
      </div>
      </div>
    </section>
  );
}
export function Intro({ character }: { character: () => void }) {
  const dispatch = useDispatchGame();
  const runs = useGame((s) => s.meta.runs);
  const points = useGame((s) => s.character.points);
  const [legacy, setLegacy] = useState(false);
  return (
    <main className="intro valley-cover">
      <div className="intro-text">
        <span className="eyebrow">荒野生存手记 / {runs ? `第 ${runs + 1} 轮` : "第一夜"}</span>
        <h1>小黑屋</h1>
        <p className="intro-copy">
          {runs ? "窗外还是那片山谷。桌上多了一本手记。" : "山那边，有人比你先点了灯。"}
        </p>
        <div className="cover-actions">
          <button
            className="primary-button"
            data-action="start"
            onClick={() => dispatch(perform({ type: "start" }))}
          >
            在房间里醒来 <span>→</span>
          </button>
          <button className="text-button" onClick={character} aria-haspopup="dialog">
            人物档案 <span>{points ? `${points} 点待分配` : "查看"}</span>
          </button>
          {runs > 0 && (
            <button className="intro-legacy" onClick={() => setLegacy(true)} aria-haspopup="dialog">
              翻看传承
            </button>
          )}
        </div>
      </div>
      <div className="intro-visual" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}art/valley-empty.webp`} alt="" fetchPriority="high" />
      </div>
      <p className="intro-note">可随时暂停 · 进度保存在当前浏览器</p>
      {legacy && (
        <Dialog title="留下来的东西" close={() => setLegacy(false)}>
          <Inheritance />
        </Dialog>
      )}
    </main>
  );
}
