import { useState } from "react";
import { PRESETS, SPECIAL } from "../game/rpg-content.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { ActionButton } from "./primitives.tsx";
import { perform } from "../store/slices/gameSlice.ts";
import { Folio } from "./Folio.tsx";
import { InkIcon } from "./InkIcon.tsx";
import { attributePreview } from "../game/attribute-preview.ts";
export function Character() {
  const dispatch = useDispatchGame();
  const c = useGame((s) => s.character);
  const canTrain = useGame(
    (s) => ["ready", "playing", "paused"].includes(s.status) && !s.event,
  );
  const [selected, setSelected] = useState(SPECIAL[0].id);
  const a = SPECIAL.find((a) => a.id === selected)!;
  const preview = JSON.parse(useGame((s) => JSON.stringify(attributePreview(s, selected)))) as ReturnType<typeof attributePreview>;
  return (
    <Folio
      title="荒野中的你"
      eyebrow={`人物档案 · 等级 ${c.level}`}
      items={SPECIAL}
      selected={selected}
      select={(id) => setSelected(id as typeof selected)}
      actions={
        <ActionButton action={{ type: "upgrade", id: a.id }}>
          提升{a.name} · 1点
        </ActionButton>
      }
    >
      <div className="character-summary">
        <span>
          可分配 <strong>{c.points}</strong> 点
        </span>
        <span>
          经验 {c.xp}/{c.level * 50}
        </span>
      </div>
      <div className="special-index" aria-label="七种能力">
        {SPECIAL.map((x) => (
          <button
            key={x.id}
            aria-pressed={selected === x.id}
            onClick={() => setSelected(x.id)}
          >
            <span className="stat-name">{x.name}</span>
            <small>{c.attributes[x.id]}</small>
          </button>
        ))}
      </div>
      <article className="special-leaf">
        <div className="attribute-portrait" aria-hidden="true">
          <img src={`${import.meta.env.BASE_URL}art/scribe.webp`} alt="" width="480" height="720" />
        </div>
        <div>
          <p className="eyebrow attribute-caption"><InkIcon id={a.id} /> SPECIAL / {a.letter}</p>
          <h3>
            {a.name}
            <strong>
              {c.attributes[a.id]}
              <small>/10</small>
            </strong>
          </h3>
          <p>{a.effect}</p>
          <div className="attribute-preview" aria-label="提升后的实际变化">
            <p><span>当前世界中的表现</span><span>{c.attributes[a.id] < 10 ? "提升后" : "已到上限"}</span></p>
            {preview.map((p) => <div key={p.label}><span>{p.label}</span><span>{p.before}</span><strong>{p.after}</strong></div>)}
          </div>
          <div className="attribute-pips" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className={i < c.attributes[a.id] ? "filled" : ""}
              />
            ))}
          </div>
        </div>
      </article>
      {c.points === 7 && SPECIAL.every((x) => c.attributes[x.id] === 1) && (
        <div className="character-presets">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              disabled={!canTrain}
              onClick={() =>
                p.points.forEach((id) =>
                  dispatch(perform({ type: "upgrade", id })),
                )
              }
            >
              <strong>{p.name}</strong>
              <small>{p.description}</small>
            </button>
          ))}
        </div>
      )}
      <p className="panel-footnote">
        属性本轮内不能撤回。探索、建设、研究和故事获得经验，升级获得2点。
      </p>
    </Folio>
  );
}
