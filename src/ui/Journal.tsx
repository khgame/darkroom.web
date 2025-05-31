import { useEffect, useState } from "react";
import { useGame } from "../store/hooks.ts";
import { Folio, type FocusRequest } from "./Folio.tsx";
import { clock } from "./format.ts";
import { Dialog } from "./primitives.tsx";
import { SignalNotes } from "./SignalNotes.tsx";

const titles = { notes: "留下的笔记", logs: "营地记事", signal: "信号笔记" };
const modes = { notes: "笔记", logs: "记事", signal: "信号" };
type Mode = keyof typeof modes;

export function Journal({ request, follow }: {
  request?: FocusRequest | null;
  follow: (tab: string, action?: string) => void;
}) {
  const meta = useGame((s) => s.meta);
  const logs = useGame((s) => s.logs);
  const hasSignal = useGame((s) => !!s.discoveries.river || s.campaign.step > 0);
  const [mode, setMode] = useState<Mode>("notes");
  const [selected, setSelected] = useState("");
  const [reading, setReading] = useState<number | null>(null);
  const recent = [...logs].reverse();
  useEffect(() => {
    if (request?.action === "logs" || request?.action === "signal") {
      setMode(request.action);
      setSelected("");
    }
  }, [request]);
  const items = mode === "notes"
    ? meta.journal.map((text, i) => ({
        id: String(i),
        name: String(i + 1).padStart(2, "0") + " · " + text.slice(0, 24),
      }))
    : Array.from({ length: Math.ceil(recent.length / 4) }, (_, i) => ({
        id: String(i),
        name: clock(recent[i * 4].time) + " 起 · 第" + (i + 1) + "页",
      }));
  const current = items.find((i) => i.id === selected) ||
    (mode === "notes" ? items[items.length - 1] : items[0]);
  const entry = meta.journal[Number(current?.id)];
  const start = Number(current?.id || 0) * 4;
  const read = logs.find((l) => l.id === reading);
  return (
    <>
      <Folio
        key={mode}
        title={titles[mode]}
        eyebrow={mode === "notes" ? "即使重来，也不会遗忘"
          : mode === "signal" ? "本轮调查 · 原始记录与推测" : "最近100条记录 · 新的记事在第一页"}
        items={mode === "signal" ? undefined : items}
        selected={current?.id}
        select={setSelected}
        tools={
          <div className="folio-modes">
            {(Object.keys(modes) as Mode[]).map((id) =>
              id === "signal" && !hasSignal && mode !== id ? null : (
                <button key={id} aria-pressed={mode === id}
                  onClick={() => { setMode(id); setSelected(""); }}>
                  {modes[id]}
                </button>
              )
            )}
          </div>
        }
      >
        {mode === "signal" ? <SignalNotes follow={follow} />
          : mode === "logs" ? (
            <div className="journal-timeline" aria-label="最近营地记事">
              {recent.slice(start, start + 4).map((l) => (
                <button key={l.id} onClick={() => setReading(l.id)}>
                  <time>{clock(l.time)}</time><span>{l.text}</span>
                </button>
              ))}
            </div>
          ) : (
            <article className="journal-leaf">
              <span className="journal-number">
                {current ? String(items.indexOf(current) + 1).padStart(2, "0") : "—"}
              </span>
              <p>{entry || "这一页还是空白。先点燃火，再走到它照不到的地方。"}</p>
              {!entry && <button className="journal-empty-action" onClick={() => follow("camp", "fire")}>回到火边 →</button>}
              {entry?.startsWith("湖岸异闻") && hasSignal && (
                <button className="journal-empty-action" onClick={() => setMode("signal")}>对照信号记录 →</button>
              )}
            </article>
          )}
        {mode !== "signal" && <div className="journey-stats">
          <span>已经历 {meta.runs} 轮</span>
          <span>命运 {meta.fate}</span>
          <span>传承 {meta.perks.length}/3</span>
        </div>}
      </Folio>
      {read && (
        <Dialog title={clock(read.time) + " · 营地记事"} close={() => setReading(null)}
          className="discovery-book" pauseTime>
          <p className="quest-story">{read.text}</p>
        </Dialog>
      )}
    </>
  );
}
