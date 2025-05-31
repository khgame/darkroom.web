import { useState } from "react";
import { Folio, PageTurn } from "./Folio.tsx";
import { Dialog } from "./primitives.tsx";
import {
  TRAIL,
  TRAIL_CHAPTERS,
  trailChoice,
  campaignEnding,
} from "../game/campaign.ts";
import { SPECIAL } from "../game/rpg-content.ts";
import { useGame } from "../store/hooks.ts";
import { ActionButton, Costs } from "./primitives.tsx";
import { RESOURCE_NAMES, formatCost, GATHER } from "../game/content.ts";
import { resourceDestination } from "./material-route.ts";
import { canAfford } from "../game/engine.ts";
import type { Cost, Resource } from "../game/model.ts";

function PrepareGathering({ cost }: { cost: Cost }) {
  const missing = useGame((s) =>
    Object.entries(cost)
      .filter(
        ([id, n]) =>
          GATHER[id as Resource] && s.resources[id as Resource] + 0.000001 < n!,
      )
      .map(([id, n]) => `${id}:${Math.ceil(n!)}`)
      .join("|"),
  );
  if (!missing) return null;
  return (
    <div className="prepare-gathering">
      {missing.split("|").map((entry) => {
        const [id, n] = entry.split(":");
        return (
          <ActionButton
            key={id}
            className="gather-batch"
            action={{
              type: "gather-plan",
              id: id as Resource,
              target: Number(n),
            }}
          >
            先备齐{RESOURCE_NAMES[id as Resource]} <small>库存至少{n}</small>
          </ActionButton>
        );
      })}
    </div>
  );
}

export function Trail({
  prepare,
}: {
  prepare: (tab: string, action?: string) => void;
}) {
  const [option, setOption] = useState("");
  const [history, setHistory] = useState(false);
  const [reading, setReading] = useState(false);
  const [supplies, setSupplies] = useState(false);
  const [historyPage, setHistoryPage] = useState("");
  const campaign = useGame((s) => s.campaign);
  const ending = useGame((s) => s.ending);
  const step = TRAIL[campaign.step];
  const committed = useGame((s) =>
    s.task?.kind === "trail" && s.task.id === step?.id ? s.task.choice : null,
  );
  const choices = useGame((s) =>
    JSON.stringify(step?.choices.map((c) => trailChoice(s, step, c.id)) || []),
  );
  const choiceList: NonNullable<ReturnType<typeof trailChoice>>[] =
    JSON.parse(choices);
  const selectedChoice =
    choiceList.find((c) => c.id === (committed || option)) || choiceList[0];
  const past = TRAIL.slice(0, campaign.step);
  const pastStep =
    past.find((s) => s.id === historyPage) || past[past.length - 1];
  const finalName = useGame((s) => campaignEnding(s));
  const needed = useGame((s) => {
    const usable = choiceList.filter(
      (c) =>
        !c.check || s.character.attributes[c.check.attribute] >= c.check.value,
    );
    if (usable.some((c) => canAfford(s, c.cost))) return "";
    return usable
      .map((c) =>
        Object.entries(c.cost)
          .filter(([id, n]) => s.resources[id as Resource] + 0.000001 < n!)
          .map(([id]) => id)
          .join(","),
      )
      .join("|");
  });
  const missing = [
    ...new Set(needed.split(/[|,]/).filter(Boolean)),
  ] as Resource[];
  const fieldSupply=missing.find(id=>["circuit","scrap","crystal","knowledge"].includes(id));
  const destination=useGame(s=>fieldSupply ? resourceDestination(s,fieldSupply).join("|") : "");
  const preparation = useGame((s) => {
    const electricity = missing.includes("charge");
    const salvage =
      electricity || missing.some((id) => ["scrap", "circuit"].includes(id));
    if (salvage && !s.technologies.includes("salvage"))
      return "research|research:salvage|先研究旧物拆解";
    if (electricity && !s.technologies.includes("electronics"))
      return "research|research:electronics|去研究旧世电学";
    if (electricity)
      return `camp|build:generator|${s.buildings.generator ? "查看发电机与燃料" : "去建手摇发电机"}`;
    if (missing.includes("herb") && !s.technologies.includes("medicine"))
      return "research|research:medicine|先学会辨认草药";
    if (missing.includes("gear")) return "camp|craft:gear|去工作台做齿轮";
    return "";
  }).split("|");
  return (
    <section className="trail-stage">
      <div className="section-top trail-heading">
        <div>
          <p className="eyebrow">第二章 · 火边有人</p>
          <h2>
            {step
              ? TRAIL_CHAPTERS[step.chapter].name
              : "归途的另一端，终于有人。"}
          </h2>
        </div>
        <span className="trail-count">
          {campaign.step} / {TRAIL.length}
        </span>
      </div>
      <div className="trail-chapters" aria-label="第二章进度">
        {TRAIL_CHAPTERS.map((c, i) => (
          <span
            className={
              step
                ? i === step.chapter
                  ? "current"
                  : i < step.chapter
                    ? "done"
                    : ""
                : "done"
            }
            key={c.name}
          >
            <small>{i + 1}</small>
            {c.place}
          </span>
        ))}
      </div>
      {!ending ? (
        <p className="trail-unopened">
          先点亮三枚印记的信标。远方的回应会带你走进第二段旅程。
        </p>
      ) : step ? (
        <>
          <div
            className={`trail-scene chapter-${step.chapter}`}
            role="img"
            aria-label={`${step.place}的手绘荒野`}
          >
            <span>{step.place}</span>
            <p>{TRAIL_CHAPTERS[step.chapter].description}</p>
          </div>
          <article
            className="trail-story"
            data-definition={`trail:${step.id}`}
            tabIndex={-1}
          >
            <h3>{step.name}</h3>
            <div className="trail-content">
              <p className="eyebrow">
                第 {campaign.step + 1} 段 / {step.place}
              </p>

              <p className="trail-prose">{step.text}</p>
              {step.id === "homeward" && (
                <p className="world-consequence">
                  {campaign.choices.bridge === "shared"
                    ? "你修的木桥足够稳固，可以扶着伤者一同返回。"
                    : "先前的索道只能单人通行。回程需要更多绳索、木料与20秒护送。"}
                </p>
              )}
              {step.id === "ridge" && (
                <p className="world-consequence">
                  {campaign.choices.warmth === "coat"
                    ? "防风外套已备好：本段寒风伤害减半。"
                    : "沿途的避风点已经留下，回程的人有地方停下。"}
                </p>
              )}
              <div className="trail-options">
                {choiceList
                  .filter((c) => c.id === selectedChoice?.id)
                  .map((c) => (
                    <div className="trail-option" key={c.id}>
                      {c.check && (
                        <span className="choice-check">
                          {
                            SPECIAL.find((a) => a.id === c.check!.attribute)!
                              .name
                          }{" "}
                          {c.check.value}
                        </span>
                      )}
                      <h4>{c.label}</h4>
                      {committed ? (
                        <p className="trail-committed">
                          已投入 {formatCost(c.cost)}。本段补给已经备好。
                        </p>
                      ) : (
                        <Costs cost={c.cost} />
                      )}

                      <p className="risk">
                        {c.seconds}秒 ·{" "}
                        {c.health || c.sanity
                          ? `生命最多 −${c.health} · 理智 −${c.sanity}`
                          : "无旅途伤害"}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
            {!committed && choiceList.length > 1 && (
              <PageTurn
                items={choiceList.map((c) => ({ id: c.id, name: c.label }))}
                selected={selectedChoice.id}
                select={setOption}
                label="旅途方案"
              />
            )}
            <div className="trail-tools">
              <button onClick={() => setReading(true)}>读这一段</button>
              {!committed && (
                <button onClick={() => setSupplies(true)}>准备补给</button>
              )}
              {committed ? (
                <>
                  <ActionButton
                    action={{
                      type: "trail",
                      id: step.id,
                      choice: selectedChoice.id,
                    }}
                  >
                    沿路前进
                  </ActionButton>
                  <button onClick={() => prepare("camp")}>回营 →</button>
                </>
              ) : (
                <ActionButton
                  action={{
                    type: "trail",
                    id: step.id,
                    choice: selectedChoice.id,
                  }}
                >
                  走这条路 →
                </ActionButton>
              )}
            </div>
          </article>
        </>
      ) : (
        <div className="trail-complete">
          <h3>{finalName}</h3>
          <p>
            铃与苇的故事留在笔记里。原来的空房间，已有新的守夜人。你仍可回到旧地、分配属性，或带着这一轮的记忆重新开始。
          </p>
        </div>
      )}
      {reading && step && (
        <Dialog
          pauseTime
          title={step.name}
          close={() => setReading(false)}
          className="trail-reader"
        >
          <p className="trail-prose">{step.text}</p>
          {step.id === "homeward" && (
            <p className="world-consequence">
              {campaign.choices.bridge === "shared"
                ? "你修的木桥足够稳固，可以扶着伤者一同返回。"
                : "先前的索道只能单人通行。回程需要更多绳索、木料与20秒护送。"}
            </p>
          )}
          {step.id === "ridge" && (
            <p className="world-consequence">
              {campaign.choices.warmth === "coat"
                ? "防风外套已备好：本段寒风伤害减半。"
                : "沿途的避风点已经留下，回程的人有地方停下。"}
            </p>
          )}
          <p className="panel-footnote">
            出发需生命至少45、理智至少35。行动期间可回营采集、制作与补给。完成后选择写入笔记；取消不退还已投入补给。
            <br />
            带回 {formatCost(step.reward)}，获得20点经验。
          </p>
        </Dialog>
      )}
      {supplies && step && selectedChoice && (
        <Dialog
          title="准备这一程的补给"
          close={() => setSupplies(false)}
          className="trail-supplies"
        >
          <h3>{selectedChoice.label}</h3>
          <Costs cost={selectedChoice.cost} />
          <PrepareGathering cost={selectedChoice.cost} />
          <p className="muted">
            个人自动采集达到目标就停，居民照常工作。制作、研究与出行都使用营地实际库存。
          </p>
          {!committed && missing.length > 0 && (
            <div className="trail-preparation">
              <div className="button-row">
                {preparation.length === 3 && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setSupplies(false);
                      prepare(preparation[0], preparation[1]);
                    }}
                  >
                    {preparation[2]} →
                  </button>
                )}
                <button
                  className="text-button"
                  onClick={() => {
                    setSupplies(false);
                    prepare("camp");
                  }}
                >
                  回营准备 →
                </button>
                {fieldSupply && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setSupplies(false);
                      const [tab, action] = destination.split("|");
                      prepare(tab,action);
                    }}
                  >
                    寻找{RESOURCE_NAMES[fieldSupply]} →
                  </button>
                )}
              </div>
            </div>
          )}
        </Dialog>
      )}
      {campaign.step > 0 && (
        <button
          className="trail-history-trigger"
          onClick={() => setHistory(true)}
        >
          沿路留下的 {campaign.step} 页记录
        </button>
      )}
      {history && (
        <Dialog
          pauseTime
          title="沿路的记录"
          close={() => setHistory(false)}
          className="history-book"
        >
          <Folio
            title={pastStep?.place || "沿路"}
            eyebrow="走过的路仍在"
            items={past}
            selected={pastStep?.id}
            select={setHistoryPage}
          >
            {pastStep && (
              <article className="journal-leaf">
                <h3>{pastStep.name}</h3>
                <p>
                  {
                    pastStep.choices.find(
                      (c) => c.id === campaign.choices[pastStep.id],
                    )?.outcome
                  }
                </p>
              </article>
            )}
          </Folio>
        </Dialog>
      )}
    </section>
  );
}
