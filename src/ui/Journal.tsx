import { useEffect, useState } from "react";
import { useGame } from "../store/hooks.ts";
import { Folio, type FocusRequest } from "./Folio.tsx";
import { clock } from "./format.ts";
import { Dialog } from "./primitives.tsx";
export function Journal({ request, follow }: { request?: FocusRequest | null; follow: (tab: string, action?: string) => void }) {
  const meta = useGame((s) => s.meta);
  const logs = useGame((s) => s.logs);
  const [mode, setMode] = useState("notes");
  const [selected, setSelected] = useState("");
  const [reading, setReading] = useState<number | null>(null);
  const recent = [...logs].reverse();
  useEffect(() => {
    if (request?.action === "logs") {
      setMode("logs");
      setSelected("");
    }
  }, [request]);
  const items =
    mode === "notes"
      ? meta.journal.map((text, i) => ({
          id: String(i),
          name: `${String(i + 1).padStart(2, "0")} · ${text.slice(0, 24)}`,
        }))
      : Array.from({length: Math.ceil(recent.length / 4)}, (_, i) => ({ id: String(i), name: `${clock(recent[i * 4].time)} 起 · 第${i + 1}页` }));
  const current = items.find((i) => i.id === selected) || (mode === "notes" ? items[items.length - 1] : items[0]);
  const entry =
    mode === "notes"
      ? meta.journal[Number(current?.id)]
      : undefined;
  const read = logs.find((l) => l.id === reading);
  return (
    <>
    <Folio
      title={mode === "notes" ? "留下的笔记" : "营地记事"}
      eyebrow={
        mode === "notes"
          ? "即使重来，也不会遗忘"
          : "最近100条记录 · 新的记事在第一页"
      }
      items={items}
      selected={current?.id}
      select={setSelected}
      tools={
        <div className="folio-modes">
          <button
            aria-pressed={mode === "notes"}
            onClick={() => {
              setMode("notes");
              setSelected("");
            }}
          >
            笔记
          </button>
          <button
            aria-pressed={mode === "logs"}
            onClick={() => {
              setMode("logs");
              setSelected("");
            }}
          >
            记事
          </button>
        </div>
      }
    >
      {mode === "logs" ? <div className="journal-timeline" aria-label="最近营地记事">
        {recent.slice(Number(current?.id || 0) * 4, Number(current?.id || 0) * 4 + 4).map((l) => <button key={l.id} onClick={() => setReading(l.id)}><time>{clock(l.time)}</time><span>{l.text}</span></button>)}
      </div> : <article className="journal-leaf">
        <span className="journal-number">
          {current ? String(items.indexOf(current) + 1).padStart(2, "0") : "—"}
        </span>
        <p>{entry || "这一页还是空白。先点燃火，再走到它照不到的地方。"}</p>
        {!entry && <button className="journal-empty-action" onClick={() => follow("camp", "fire")}>回到火边 →</button>}
      </article>}
      <div className="journey-stats">
        <span>已经历 {meta.runs} 轮</span>
        <span>命运 {meta.fate}</span>
        <span>传承 {meta.perks.length}/3</span>
      </div>
    </Folio>
    {read && <Dialog title={`${clock(read.time)} · 营地记事`} close={() => setReading(null)} className="discovery-book" pauseTime><p className="quest-story">{read.text}</p></Dialog>}
    </>
  );
}
