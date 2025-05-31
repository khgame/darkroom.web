import { useEffect, useState } from "react";
import { RESOURCE_NAMES, TECHNOLOGIES, requirementsMet } from "../game/content.ts";
import { rank } from "../game/character.ts";
import { possibilities } from "../game/experience.ts";
import type { Resource, Technology } from "../game/model.ts";
import { useGame } from "../store/hooks.ts";
import { ActionButton, Costs } from "./primitives.tsx";
import type { FocusRequest } from "./Folio.tsx";
import { InkIcon } from "./InkIcon.tsx";
import { FieldSketch } from "./FieldSketch.tsx";
import { resourceDestination } from "./material-route.ts";
import "./Research.css";

type Follow = (tab: string, action?: string) => void;

const SKETCH: Record<string, string> = {
  tools: "tools", harvesting: "food", waterworks: "collector", agriculture: "garden",
  logging: "woodcutter", cartography: "book", masonry: "stone", smelting: "kiln",
  gears: "gear", medicine: "bottle", wards: "ward", astronomy: "crystal",
  resonance: "beacon", salvage: "recycler", automation: "generator",
  agents: "radio", forbidden: "book",
};

// The longest prerequisite chain determines the row. Shared ancestors count once.
const byId = new Map(TECHNOLOGIES.map((t) => [t.id, t]));
const prerequisites = (t: Technology) => (t.requires || []).map((id) => byId.get(id)!);
function tier(t: Technology): number {
  return 1 + Math.max(0, ...prerequisites(t).map(tier));
}
const levels = Array.from({ length: Math.max(...TECHNOLOGIES.map(tier)) }, (_, i) =>
  TECHNOLOGIES.filter((t) => tier(t) === i + 1),
);
function ancestry(t: Technology, path = new Set<string>()) {
  if (!path.has(t.id)) {
    path.add(t.id);
    prerequisites(t).forEach((p) => ancestry(p, path));
  }
  return path;
}

function TechnologyCard({
  t, follow, pathSize,
}: {
  t: Technology;
  follow: Follow;
  pathSize: number;
}) {
  const s = useGame((s) => s);
  const known = s.technologies.includes(t.id);
  const committed = s.task?.kind === "research" && s.task.id === t.id;
  const ready = requirementsMet(s.technologies, t.requires);
  const seconds = Math.ceil(t.seconds * (1 - rank(s, "intelligence") * 0.03));
  const missing = (Object.keys(t.cost) as Resource[]).filter((id) =>
    s.resources[id] < t.cost[id]! - 0.000001,
  );
  const options = known ? possibilities(s)
    .filter((p) => p.unlocked && !p.completed && p.needs.some((n) => n.action === `research:${t.id}`))
    .slice(0, 4) : [];
  const successors = TECHNOLOGIES.filter((x) => x.requires?.includes(t.id));
  const jump = (id: string) => follow("research", `research:${id}`);

  return (
    <article className="craft-leaf" data-definition={`research:${t.id}`} tabIndex={-1}>
      {t.id === "electronics" && (
        <img className="craft-radio" src={`${import.meta.env.BASE_URL}art/receiver.webp`} alt="旧世电台" />
      )}
      <header>
        <div>
          <small className="desk-kicker">
            {known ? "已掌握" : committed ? "研究中" : "研究"} / 含本项共 {pathSize} 项
          </small>
          <h2>{t.name}</h2>
        </div>
        {t.id !== "electronics" && <FieldSketch id={SKETCH[t.id]} />}
      </header>
      <p>{t.description}</p>
      <p className="craft-effect">{t.unlock}</p>
      {t.requires?.length ? (
        <div className="craft-links" aria-label="直接前置">
          <small>直接前置</small>
          {prerequisites(t).map((p) => (
            <button key={p.id} data-prerequisite={p.id} onClick={() => jump(p.id)}>
              {s.technologies.includes(p.id) ? "✓ " : "先掌握"}{p.name}
            </button>
          ))}
        </div>
      ) : <small>起点 · {s.buildings.workbench ? "已有工作台" : "需工作台"}</small>}
      {!known && (
        <>
          <div className="craft-input">
            <small>{committed ? "已投入" : "研究消耗"} · {seconds} 秒</small>
            <Costs cost={t.cost} paid={committed} />
          </div>
          {!s.buildings.workbench ? (
            <button className="craft-prepare" onClick={() => follow("camp", "build:workbench")}>
              回营地搭建工作台 →
            </button>
          ) : ready && !committed && (
            missing.length ? (
              <div className="craft-links" aria-label="寻找缺少的材料">
                {missing.map((id) => (
                  <button key={id} onClick={() => follow(...resourceDestination(s, id))}>
                    <InkIcon id={id} /> 准备{RESOURCE_NAMES[id]} →
                  </button>
                ))}
              </div>
            ) : <small>材料已齐</small>
          )}
          <ActionButton action={{ type: "research", id: t.id }}>
            研究{t.name} · {seconds}秒
          </ActionButton>
        </>
      )}
      {known && options.length > 0 && (
        <div className="craft-links" aria-label="这门手艺带来的新行动">
          <small>现在可以做</small>
          {options.map((p) => (
            <button key={p.action} onClick={() => follow(p.tab, p.action)}>
              <InkIcon id={p.icon} /> {p.name}
            </button>
          ))}
        </div>
      )}
      {known && successors.length > 0 && (
        <div className="craft-links">
          <small>后续研究</small>
          {successors.map((p) => (
            <button key={p.id} onClick={() => jump(p.id)}>
              {s.technologies.includes(p.id) && "✓ "}{p.name}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function Research({ focusRequest, follow }: { focusRequest: FocusRequest; follow: Follow }) {
  const tech = useGame((s) => s.technologies);
  const inProgress = useGame((s) => s.task?.kind === "research" ? s.task.id : "");
  const [selected, setSelected] = useState(() => inProgress || TECHNOLOGIES.find(
    (t) => !tech.includes(t.id) && requirementsMet(tech, t.requires),
  )?.id || levels[0][0].id);
  const [detail, setDetail] = useState(!!inProgress);
  useEffect(() => {
    if (focusRequest.action.startsWith("research:")) {
      setSelected(focusRequest.action.slice(9));
      setDetail(true);
    }
  }, [focusRequest]);
  const current = byId.get(selected) || levels[0][0];
  const path = ancestry(current);

  return (
    <section className="field-desk craft-desk" aria-label="研究" data-reading={detail || undefined}>
      <div className="craft-tree" aria-label="全部科技">
        <header>
          <h1>手艺谱</h1>
          <span>已掌握 {tech.length} / {TECHNOLOGIES.length}</span>
        </header>
        <p><b>琥珀色</b> 为所选项及前置 · <span>✓ 已掌握</span> · <i>◇ 前置已齐</i></p>
        {levels.map((row, i) => (
          <div className="craft-tier" key={i} role="group" aria-label={`第 ${i + 1} 层`}>
            <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <div>
              {row.map((t) => {
                const known = tech.includes(t.id);
                const ready = requirementsMet(tech, t.requires);
                const busy = inProgress === t.id;
                const state = known ? "已掌握" : busy ? "研究中" : ready ? "前置已齐" : "缺少前置";
                return (
                  <button
                    key={t.id}
                    data-technology={t.id}
                    data-path={path.has(t.id) || undefined}
                    data-known={known || undefined}
                    aria-label={`${t.name}，${state}`}
                    aria-pressed={current.id === t.id}
                    onClick={() => { setSelected(t.id); setDetail(true); }}
                  >
                    {known ? "✓ " : busy ? "◷ " : ready ? "◇ " : ""}{t.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="craft-record" key={current.id}>
        <button className="desk-back" onClick={() => setDetail(false)}>← 手艺谱 {tech.length} / {TECHNOLOGIES.length}</button>
        <TechnologyCard t={current} follow={follow} pathSize={path.size} />
      </div>
    </section>
  );
}
