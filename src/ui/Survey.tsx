import { useState } from "react";
import { useGame } from "../store/hooks.ts";
import {
  clues,
  crewNote,
  hasEvidence,
  methods,
  surveyCrew,
  surveyTerms,
} from "../game/investigation.ts";
import { formatCost } from "../game/content.ts";
import type { SurveyMode, Zone } from "../game/model.ts";
import { ActionButton } from "./primitives.tsx";
import "./fieldwork.css";

export function Survey({ zone }: { zone: Zone }) {
  const [solo, setSolo] = useState(false);
  const [mode, setMode] = useState<SurveyMode>("walk");
  const { id } = zone;
  const clue = clues.find((c) => c.id === id);
  const known = useGame((s) => hasEvidence(s, id));
  const busy = useGame((s) => s.task !== null);
  const onSite = useGame((s) => s.task?.kind === "explore" && s.task.id === id);
  const order = useGame((s) => s.task?.survey);
  const tech = useGame((s) => s.technologies);
  const crew = useGame((s) => surveyCrew(s, id));
  const discovered = useGame((s) => s.discoveries[id] || 0);
  const note = useGame((s) =>
    crewNote(s, order ? order.crew : solo ? undefined : surveyCrew(s, id)),
  );
  if (!clue || (busy && !onSite)) return null;
  if (known) return <p className="survey-done">◆ 已留证 · {clue.title}</p>;
  if (order)
    return (
      <p className="survey-done">
        调查中 · {note} · 理智另减 {surveyTerms(order).loss}
      </p>
    );
  if (discovered + 1 >= clue.visit)
    return <p className="survey-done">◆ 这趟会带回新证据，无需加时。</p>;
  const choices = methods.filter((m) => !m.tech || tech.includes(m.tech));
  const active = choices.find((m) => m.id === mode) || choices[0];
  const assisted = !solo && !!crew;
  const terms = surveyTerms({ mode: active.id, crew: assisted ? crew : undefined });
  return (
    <details className="survey">
      <summary>
        {onSite ? "途中发现" : "可选调查"} · {clue.lead}
      </summary>
      <p>这趟可带回证据，也可按原路补给，等第 {clue.visit} 次来访。</p>
      {choices.length > 1 && (
        <div className="survey-modes">
          {choices.map((m) => (
            <button key={m.id} aria-pressed={active.id === m.id} onClick={() => setMode(m.id)}>
              {m.name}
            </button>
          ))}
        </div>
      )}
      {crew && (
        <label>
          <input type="checkbox" checked={assisted} onChange={(e) => setSolo(!e.target.checked)} />
          调 1 人同行，调查时间和额外理智损失减半
        </label>
      )}
      <p>
        {note} · 另耗 {terms.seconds} 秒，理智 −{terms.loss}
        {Object.keys(terms.cost).length > 0 && "，" + formatCost(terms.cost)}
      </p>
      <ActionButton action={{ type: "survey", id, mode: active.id, assisted }}>
        {onSite ? "顺路调查" : "出发并调查"}
      </ActionButton>
    </details>
  );
}
