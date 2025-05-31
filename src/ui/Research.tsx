import { useEffect, useState } from "react";
import { RESOURCE_NAMES, TECHNOLOGIES, requirementsMet } from "../game/content.ts";
import { rank } from "../game/character.ts";
import { useGame } from "../store/hooks.ts";
import { ActionButton, Costs } from "./primitives.tsx";
import { Folio, type FocusRequest } from "./Folio.tsx";
import { InkIcon } from "./InkIcon.tsx";
import { FieldSketch } from "./FieldSketch.tsx";
import type { Resource, Technology } from "../game/model.ts";
import { resourceDestination } from "./material-route.ts";
import { possibilities } from "../game/experience.ts";
type Follow = (tab: string, action?: string) => void;
const SKETCH: Record<string, string> = { tools: "tools", harvesting: "food", waterworks: "collector", agriculture: "garden", logging: "woodcutter", cartography: "perception", masonry: "stone", smelting: "kiln", gears: "gear", medicine: "herb", wards: "ward", optics: "crystal", resonance: "beacon", salvage: "recycler", electronics: "radio", automation: "generator", agents: "intelligence" };
function TechnologyCard({ t, follow }: { t: Technology; follow: Follow }) {
  const known = useGame((s) => s.technologies.includes(t.id));
  const committed = useGame((s) => s.task?.kind === "research" && s.task.id === t.id);
  const prerequisites = useGame((s) => (t.requires || []).filter((id) => !s.technologies.includes(id)).join("|"));
  const tech = useGame((s) => s.technologies);
  const junk = useGame((s) => s.junk);
  const discoveries = useGame((s) => s.discoveries);
  const missing = JSON.parse(useGame((s) => JSON.stringify(Object.entries(t.cost).filter(([id, n]) => s.resources[id as Resource] < n! - .000001).map(([id, n]) => ({ id, amount: Math.ceil(n! - s.resources[id as Resource]) }))))) as { id: Resource; amount: number }[];
  const options = JSON.parse(useGame((s) => JSON.stringify(known ? possibilities(s)
    .filter((p) => p.unlocked && !p.completed && p.needs.some((n) => n.action === `research:${t.id}`))
    .map(({ name, icon, tab, action }) => ({ name, icon, tab, action })).slice(0, 4) : []))) as { name: string; icon: string; tab: string; action: string }[];
  return (
    <article
      className={`definition technology-leaf ${known ? "known" : ""}`}
      data-definition={`research:${t.id}`}
      tabIndex={-1}
    >
      <div className="folio-sketch" aria-hidden="true">
        <FieldSketch id={SKETCH[t.id] || "book"} />
      </div>
      <p className="eyebrow">{known ? "已经掌握" : "尚未写完的一页"}</p>
      <h3>{t.name}</h3>
      <p>{t.description}</p>
      <p className="effect">{t.unlock}</p>
      {!known && <Costs cost={t.cost} paid={committed} />}
      {!known && !committed && <div className="research-route">
        {prerequisites ? prerequisites.split("|").map((id) => <button key={id} onClick={() => follow("research", `research:${id}`)}>先掌握{TECHNOLOGIES.find((x) => x.id === id)!.name}</button>)
          : missing.length ? missing.map((m) => <button key={m.id} onClick={() => follow(...resourceDestination({ technologies: tech, junk, discoveries }, m.id))}><InkIcon id={m.id} /><span>准备{RESOURCE_NAMES[m.id]}</span><small>还缺{m.amount}</small></button>) : <span className="research-ready">材料已齐，可以开始研究。</span>}
      </div>}
      {known && <p className="learned-stamp">✓ 已成为你的手艺</p>}
      {known && options.length > 0 && <div className="research-unlocks" aria-label="这门手艺带来的新行动">
        <p className="eyebrow">现在可以做</p>
        {options.map((p) => <button key={p.action} onClick={() => follow(p.tab, p.action)}><InkIcon id={p.icon} /><span>{p.name}</span></button>)}
      </div>}
      <p className="panel-footnote">
        前置：
        {t.requires
          ?.map((id) => TECHNOLOGIES.find((x) => x.id === id)?.name)
          .join(" + ") || "工作台"}
      </p>
    </article>
  );
}
export function Research({ focusRequest, follow }: { focusRequest: FocusRequest; follow: Follow }) {
  const tech = useGame((s) => s.technologies);
  const workbench = useGame((s) => !!s.buildings.workbench);
  const reduction = useGame((s) => 1 - rank(s, "intelligence") * 0.03);
  const [selected, setSelected] = useState("");
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (focusRequest.action.startsWith("research:")) {
      setSelected(focusRequest.action.slice(9));
      setAll(true);
    }
  }, [focusRequest]);
  const items = TECHNOLOGIES.filter(
    (t) => all || t.id === selected || (!tech.includes(t.id) && requirementsMet(tech, t.requires)),
  );
  const current = items.find((t) => t.id === selected) || items[0];
  return (
    <Folio
      title="手艺册"
      eyebrow={`营地的知识 · 已掌握 ${tech.length}/${TECHNOLOGIES.length}`}
      items={items}
      selected={current?.id}
      select={setSelected}
      actions={
        current && !tech.includes(current.id) ? (
          <ActionButton action={{ type: "research", id: current.id }} after={() => setSelected(current.id)}>
            研究{current.name} · {Math.ceil(current.seconds * reduction)}秒
          </ActionButton>
        ) : undefined
      }
      tools={
        <button
          className="text-button"
          aria-pressed={all}
          onClick={() => {
            setAll(!all);
            setSelected("");
          }}
        >
          {all ? "待研究" : "全部科技"}
        </button>
      }
    >
      {!workbench && (
        <p className="warning-text">
          先回营地搭起工作台。林缘与河岸能带回知识。
        </p>
      )}
      {current ? (
        <TechnologyCard t={current} follow={follow} />
      ) : (
        <p className="empty-note">
          这一页的知识，都已成为你的手艺。可以在「全部科技」翻阅。
        </p>
      )}
    </Folio>
  );
}
