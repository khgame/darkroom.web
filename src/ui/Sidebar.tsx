import { InkIcon } from "./InkIcon.tsx";
import { number } from "./format.ts";
import { CAPS, production } from "../game/engine.ts";
import { RESOURCES, RESOURCE_NAMES } from "../game/content.ts";
import type { Resource } from "../game/model.ts";
import { useGame } from "../store/hooks.ts";
import { ActionButton } from "./primitives.tsx";
function Meter({
  name,
  id,
  note,
}: {
  name: string;
  id: "health" | "hunger" | "thirst" | "sanity";
  note: string;
}) {
  const value = useGame((s) => Math.floor(s[id]));
  return (
    <div className={`meter ${value < 25 ? "critical" : ""}`}>
      <div className="meter-heading">
        <InkIcon id={id} />
        <span>{name}</span>
        <strong>
          {value}
          <small> / 100</small>
        </strong>
      </div>
      <div
        className="meter-track"
        role="meter"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div style={{ width: `${value}%` }} />
      </div>
      <span className="meter-note">
        {value < 15 ? "危险 · 请立即恢复" : note}
      </span>
    </div>
  );
}
export function ResourceRow({ id }: { id: Resource }) {
  const values = useGame(
    (s) =>
      `${Math.floor(s.resources[id] + 0.000001)}|${production(s)[id]?.toFixed(1) || ""}`,
  );
  const [amount, rate] = values.split("|");
  return (
    <div className="resource-row" data-resource={id}>
      <span>
        <InkIcon id={id} />
        {RESOURCE_NAMES[id]}
        {rate && (
          <small className={Number(rate) >= 0 ? "positive" : "negative"}>
            {Number(rate) >= 0 ? "+" : ""}
            {number(Number(rate))} / 分
          </small>
        )}
      </span>
      <strong>
        {amount}
        <small> / {CAPS[id]}</small>
      </strong>
    </div>
  );
}
function SurvivalAlert() {
  const warning = useGame((s) => {
    if (["dead", "won", "ready"].includes(s.status)) return "";
    if (s.thirst < 15) return "饮水低于安全线，先补充清水。";
    if (s.hunger < 15) return "饱食低于安全线，先补充食物。";
    if (s.sanity < 15) return "理智处于危险区，先休息恢复并保持火光。";
    if (s.health < 25) return "生命低于远征安全线，先休息或使用药剂。";
    return "";
  });
  return warning ? (
    <div className="survival-alert" role="alert">
      {warning}
    </div>
  ) : null;
}
function CareNote() {
  const enabled = useGame((s) => s.campCare);
  return enabled ? (
    <p className="care-note">火边已留饭水 · 自动照料保留各8份储备</p>
  ) : null;
}
export function Sidebar() {
  const visible = useGame((s) =>
    RESOURCES.filter(
      (id) =>
        s.resources[id] > 0 ||
        ["wood", "stone", "food", "water"].includes(id) ||
        (id === "knowledge" && s.buildings.workbench),
    ).join("|"),
  );
  const level = useGame((s) => s.character.level);
  return (
    <aside className="sidebar">
      <section className="status-panel">
        <div className="section-top">
          <div>
            <p className="eyebrow">
              守夜人 / 等级 {String(level).padStart(2, "0")}
            </p>
            <h2>照顾好自己</h2>
          </div>
          <span className="survivor-symbol" aria-hidden="true">
            ⌖
          </span>
        </div>
        <SurvivalAlert />
        <CareNote />
        <Meter name="生命" id="health" note="低于25时无法远征" />
        <Meter name="饱食" id="hunger" note="低于15会失去生命" />
        <Meter name="饮水" id="thirst" note="低于15会失去生命" />
        <Meter name="理智" id="sanity" note="火光与休息，让你保持清醒" />
        <div className="survival-actions">
          <ActionButton action={{ type: "eat" }}>
            进食<small>食物1</small>
          </ActionButton>
          <ActionButton action={{ type: "drink" }}>
            饮水<small>清水1</small>
          </ActionButton>
          <ActionButton action={{ type: "rest" }}>
            休息<small>恢复生命与理智</small>
          </ActionButton>
          <ActionButton action={{ type: "fire" }}>
            添柴<small>木材2</small>
          </ActionButton>
        </div>
      </section>
      <details className="inventory-panel" open={window.innerWidth > 700}>
        <summary className="section-top">
          <h2>行囊与储藏</h2>
          <small>展开 / 收起</small>
        </summary>
        <div className="resource-list">
          {visible.split("|").map((id) => (
            <ResourceRow key={id} id={id as Resource} />
          ))}
        </div>
        <p className="panel-footnote">
          显示完整份数；不足一份的生产进度仍会保存。上限后停止积累。
        </p>
      </details>
      <section className="sidebar-note">
        <span>◈</span>
        <p>
          每一次建设，
          <br />
          都应让明天轻松一点。
        </p>
      </section>
    </aside>
  );
}
export function MobileActions({ command }: { command: () => void }) {
  return (
    <div className="mobile-actions" aria-label="快捷补给">
      <ActionButton action={{ type: "eat" }}>进食</ActionButton>
      <ActionButton action={{ type: "drink" }}>饮水</ActionButton>
      <ActionButton action={{ type: "fire" }}>添柴</ActionButton>
      <button className="mobile-command" onClick={command}>
        行动 <span>/</span>
      </button>
    </div>
  );
}
