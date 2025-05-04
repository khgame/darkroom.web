import { useEffect, useRef, useState } from "react";
import {
  footsteps,
  possibilities,
  type Footstep,
  type Possibility,
} from "../game/experience.ts";
import { useGame } from "../store/hooks.ts";
import { Dialog } from "./primitives.tsx";
import { Folio } from "./Folio.tsx";
import { FieldSketch } from "./FieldSketch.tsx";
import { Discovery } from "./Journey.tsx";
type Navigate = (tab: string, action?: string) => void;

export function Progression({
  close,
  navigate,
  initial = "",
}: {
  close: () => void;
  navigate: Navigate;
  initial?: string;
}) {
  const encoded = useGame((s) =>
    JSON.stringify({ steps: footsteps(s), entries: possibilities(s) }),
  );
  const { steps, entries } = JSON.parse(encoded) as {
    steps: Footstep[];
    entries: Possibility[];
  };
  const [library, setLibrary] = useState(!!initial);
  const [group, setGroup] = useState("全部");
  const [selected, setSelected] = useState(
    initial || steps.find((x) => !x.done)?.id || steps[0].id,
  );
  const groups = ["全部", "生活", "设施", "手艺", "材料", "地图", "故事"];
  const catalog = entries.filter((x) => group === "全部" || x.group === group);
  const items = library
    ? catalog.map((p) => ({
        id: p.id,
        name: `${p.completed ? "✓" : p.unlocked ? "◇" : "⌑"} ${p.name}`,
      }))
    : steps;
  const step =
    steps.find((x) => x.id === selected) ||
    steps.find((x) => !x.done) ||
    steps[0];
  const current = library
    ? catalog.find((p) => p.id === selected) || catalog[0]
    : entries.find((p) => p.id === step.target)!;
  const next = current.needs.find((n) => !n.met);
  const completed = library ? current.completed : step.done;
  function follow(tab: string, action: string) {
    close();
    navigate(tab, action);
  }
  return (
    <Dialog title="成长册" close={close} className="growth-book">
      <Folio
        title={library ? "尚有许多可能" : "火光一步步照向远方"}
        eyebrow={`${steps.filter((s) => s.done).length}/${steps.length} 足迹 · ${entries.filter((p) => p.unlocked).length}/${entries.length} 种可能已开放`}
        items={items}
        selected={library ? current.id : step.id}
        select={setSelected}
        tools={
          <button
            className="text-button"
            aria-pressed={library}
            onClick={() => {
              setLibrary(!library);
              setSelected("");
            }}
          >
            {library ? "成长足迹" : "全部解锁"}
          </button>
        }
        actions={
          <button
            className="growth-follow"
            onClick={() =>
              follow(next?.tab || current.tab, next?.action || current.action)
            }
          >
            {next
              ? `下一步 · ${next.name}`
              : completed
                ? "去看一看"
                : `进入${current.name}`}
          </button>
        }
      >
        {library && (
          <label className="growth-filter">
            翻阅{" "}
            <select
              aria-label="解锁分类"
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                setSelected("");
              }}
            >
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
        )}
        {!library && (
          <div className="growth-footprints" aria-label="九段成长足迹">
            {steps.map((s, i) => (
              <button
                key={s.id}
                aria-label={`${s.name}${s.done ? "，已完成" : "，待完成"}`}
                aria-pressed={step.id === s.id}
                onClick={() => setSelected(s.id)}
              >
                <span>{s.done ? "✓" : String(i + 1).padStart(2, "0")}</span>
              </button>
            ))}
          </div>
        )}
        <article className="growth-leaf" data-unlock={current.id}>
          <div className="growth-sketch" aria-hidden="true">
            <FieldSketch id={library ? current.icon : step.icon} />
          </div>
          <p
            className={`growth-stamp ${completed || current.unlocked ? "open" : ""}`}
          >
            {completed
              ? "✓ 已留下足迹"
              : current.unlocked
                ? "◇ 已开放"
                : "⌑ 尚未开放"}
          </p>
          <h3>{library ? current.name : step.name}</h3>
          <p>{library ? current.description : step.text}</p>
          {!library && <p className="growth-reward">带来：{step.reward}</p>}
          <div className="growth-needs" aria-label="解锁条件">
            {current.needs.map((n) => (
              <button
                key={n.name}
                className={n.met ? "met" : ""}
                onClick={() => follow(n.tab, n.action)}
              >
                {n.met ? "✓" : "○"} {n.name}
              </button>
            ))}
          </div>
          <p className="panel-footnote">
            开放后仍需备齐材料。每条道路的代价，都写在相应的册页里。
          </p>
        </article>
      </Folio>
    </Dialog>
  );
}

// Baseline loaded progress silently. Imported saves / new runs remount this component;
// only new capabilities earned during this session produce a receipt.
export function UnlockNotice({ open }: { open: (id: string) => void }) {
  const value = useGame((s) =>
    JSON.stringify(
      possibilities(s)
        .filter((p) => p.unlocked)
        .map((p) => ({ id: p.id, name: p.name })),
    ),
  );
  const latest = useGame((s) => s.logId);
  const previous = useRef<Set<string> | null>(null);
  const [pending, setPending] = useState<{ id: string; name: string }[]>([]);
  const [readAt, setReadAt] = useState(latest);
  const [held, setHeld] = useState(false);
  const latestRef = useRef(latest);
  useEffect(() => { latestRef.current = latest; }, [latest]);
  useEffect(() => {
    if (!pending.length || held) return;
    const timer = window.setTimeout(() => {
      setPending([]);
      setReadAt(latestRef.current);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [pending, held]);
  useEffect(() => {
    const entries = JSON.parse(value) as { id: string; name: string }[];
    const old = previous.current;
    previous.current = new Set(entries.map((p) => p.id));
    if (!old) return;
    const fresh = entries.filter((p) => !old.has(p.id));
    if (fresh.length)
      setPending((p) => [
        ...p.filter((x) => entries.some((e) => e.id === x.id)),
        ...fresh,
      ]);
  }, [value]);
  function dismiss() {
    setPending([]);
    setReadAt(latest);
  }
  if (!pending.length) return <Discovery suppressed={readAt} />;
  return (
    <div className="discovery-toast unlock-receipt" role="status" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocusCapture={() => setHeld(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}>
      <button
        className="discovery-read"
        onClick={() => {
          open(pending[0].id);
          dismiss();
        }}
      >
        <span aria-hidden="true">✧</span>
        <p>
          <strong>{pending.length}种新可能</strong>
          <span>
            {pending
              .slice(0, 2)
              .map((p) => p.name)
              .join("、")}
            {pending.length > 2 ? "…" : ""}
          </span>
        </p>
        <small>翻开</small>
      </button>
      <button aria-label="收起解锁提示" onClick={dismiss}>
        ×
      </button>
    </div>
  );
}
