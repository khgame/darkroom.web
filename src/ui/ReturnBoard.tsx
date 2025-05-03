import { useState } from "react";
import { Folio } from "./Folio.tsx";
import { RETURN_STORIES, returnStoryText } from "../game/return-stories.ts";
import { exploreSeconds } from "../game/engine.ts";
import { TRAIL } from "../game/campaign.ts";
import { ZONES } from "../game/content.ts";
import type { Quest } from "../game/model.ts";
import { useGame } from "../store/hooks.ts";
import { ActionButton, Costs } from "./primitives.tsx";

function ReturnCard({
  story,
  open,
  leave,
}: {
  story: Quest;
  open: (id: string) => void;
  leave: () => void;
}) {
  const visited = useGame((s) => s.returnVisits.includes(story.zone!));
  const choice = useGame((s) => s.quests[story.id] || "");
  const text = useGame((s) => returnStoryText(s, story.id));
  const seconds = useGame((s) => exploreSeconds(s, story.zone!));
  const blockedReason = useGame((s) =>
    s.event
      ? "先回应营地来客，再回来听这段故事。"
      : s.task
        ? "等当前行动完成后，再听这段故事。"
        : !["playing", "paused"].includes(s.status)
          ? "先选择留下，继续探索。"
          : "",
  );
  const result = story.choices.find((c) => c.id === choice);
  const zone = ZONES.find((z) => z.id === story.zone)!;
  return (
    <article
      className={`return-card ${result ? "resolved" : ""}`}
      data-definition={`quest:${story.id}`}
      tabIndex={-1}
    >
      <p className="eyebrow">
        {zone.name} ·{" "}
        {result ? "新的安排" : visited ? "有人正在等你" : "回去看看"}
      </p>
      <h3>{story.name}</h3>
      <p>{result ? result.outcome : text}</p>
      {result ? (
        <p className="return-result">
          ✓ {result.label}
          <br />
          <span>{result.description}</span>
        </p>
      ) : visited ? (
        <>
          <button
            className="story-open"
            data-quest={story.id}
            disabled={!!blockedReason}
            title={blockedReason || undefined}
            onClick={() => open(story.id)}
          >
            听听他们的安排
          </button>
          {blockedReason && (
            <p className="return-wait" role="status">
              {blockedReason}
            </p>
          )}
        </>
      ) : (
        <>
          <Costs cost={zone.cost} />
          <ActionButton action={{ type: "explore", id: zone.id }} after={leave}>
            回访{zone.name} · {seconds}秒
          </ActionButton>
        </>
      )}
    </article>
  );
}
export function ReturnBoard({
  open,
  initial,
  leave,
}: {
  open: (id: string) => void;
  initial: string;
  leave: () => void;
}) {
  const completed = useGame((s) => s.campaign.step === TRAIL.length);
  const count = useGame(
    (s) => RETURN_STORIES.filter((q) => s.quests[q.id]).length,
  );
  const [selected, setSelected] = useState(initial);
  const story =
    RETURN_STORIES.find((q) => q.id === selected) || RETURN_STORIES[0];
  if (!completed) return null;
  return (
    <div className="return-board">
      <Folio
        title="旧路有了回应"
        eyebrow={`${count}/3 已回应 · 火边有人`}
        items={RETURN_STORIES}
        selected={story.id}
        select={setSelected}
      >
        <ReturnCard story={story} open={open} leave={leave} />
        <p className="panel-footnote">
          实际完成一次回访后才能回应。结果改变本轮的生产、拾荒或远征，并留在永久笔记。
        </p>
      </Folio>
    </div>
  );
}
