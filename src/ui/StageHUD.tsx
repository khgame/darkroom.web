import { useState } from "react";
import { useGame } from "../store/hooks.ts";
import { RESOURCES, RESOURCE_NAMES } from "../game/content.ts";
import { InkIcon } from "./InkIcon.tsx";
import { ActionButton, Dialog } from "./primitives.tsx";
import { ResourceRow } from "./Sidebar.tsx";
import { PageTurn } from "./Folio.tsx";
const VITALS = [
  { id: "health", name: "生命" },
  { id: "hunger", name: "饱食" },
  { id: "thirst", name: "饮水" },
  { id: "sanity", name: "理智" },
] as const;
function Vital({ id, name }: (typeof VITALS)[number]) {
  const value = useGame((s) => Math.floor(s[id]));
  return (
    <div
      className={`hud-vital ${value < 25 ? "critical" : ""}`}
      data-vital={id}
      title={`${name} ${value}/100`}
    >
      <InkIcon id={id} />
      <span>
        {name}
        <strong>{value}</strong>
      </span>
      <meter aria-label={name} min={0} max={100} value={value} />
    </div>
  );
}
export function SurvivalHUD({
  inventory,
  command,
}: {
  inventory: () => void;
  command: () => void;
}) {
  const care = useGame((s) => s.campCare);
  return (
    <div className="survival-hud">
      <div className="hud-vitals">
        {VITALS.map((v) => (
          <Vital key={v.id} {...v} />
        ))}
      </div>
      <div className="hud-supplies">
        <ActionButton action={{ type: "eat" }}>
          <InkIcon id="food" />
          <span>进食</span>
        </ActionButton>
        <ActionButton action={{ type: "drink" }}>
          <InkIcon id="water" />
          <span>饮水</span>
        </ActionButton>
        <ActionButton action={{ type: "rest" }}>
          <span>休息</span>
        </ActionButton>
        <button onClick={inventory} className="hud-pack">
          行囊{care && <i title="自动补给已开启">●</i>}
        </button>
        <button onClick={command} aria-label="输入行动" className="hud-command">
          ⌘
        </button>
      </div>
    </div>
  );
}
export function ResourceTray({ inventory }: { inventory: () => void }) {
  return (
    <div className="resource-tray" aria-label="常用库存">
      {(["wood", "stone", "food", "water", "knowledge"] as const).map((id) => (
        <ResourceRow key={id} id={id} />
      ))}
      <button onClick={inventory} aria-label="查看完整行囊">
        行囊
      </button>
    </div>
  );
}
export function Inventory({ close }: { close: () => void }) {
  const visible = useGame((s) =>
    RESOURCES.filter(
      (id) =>
        s.resources[id] > 0 || ["wood", "stone", "food", "water"].includes(id),
    ).join("|"),
  );
  const ids = visible.split("|") as typeof RESOURCES;
  const [page, setPage] = useState("0");
  const groups = Array.from({ length: Math.ceil(ids.length / 5) }, (_, i) => ({
    id: String(i),
    name: ids
      .slice(i * 5, i * 5 + 5)
      .map((id) => RESOURCE_NAMES[id])
      .join(" · "),
  }));
  const current = Math.min(Number(page), groups.length - 1);
  return (
    <Dialog title="行囊与储藏" close={close} className="inventory-dialog" pauseTime>
      <p className="muted">完整份数与每分钟生产。到达上限时自动停产。</p>
      <div className="inventory-leaf">
        {ids.slice(current * 5, current * 5 + 5).map((id) => (
          <ResourceRow key={id} id={id} />
        ))}
      </div>
      <PageTurn
        items={groups}
        selected={String(current)}
        select={setPage}
        label="库存分类"
      />
    </Dialog>
  );
}
export function LatestAction({ open }: { open: () => void }) {
  const text = useGame(
    (s) => s.logs[s.logs.length - 1]?.text || "营火在等你。",
  );
  return (
    <button className="latest-action" onClick={open} title={text}>
      <span>记事</span>
      <p>{text}</p>
    </button>
  );
}
