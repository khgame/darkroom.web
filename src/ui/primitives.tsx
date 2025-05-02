import { Children, useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../store/index.ts";
import { ReadingPause, useReadingPause } from "./ReadingPause.tsx";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { actionState } from "./action-state.ts";
import { actionWait, type ActionWait } from "../game/experience.ts";
import { RESOURCE_NAMES, RESOURCE_SOURCES } from "../game/content.ts";
import { perform } from "../store/slices/gameSlice.ts";
import type { Action, Cost, Resource } from "../game/model.ts";
export function ActionButton({
  action,
  children,
  className = "",
  after,
  pressed,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  after?: () => void;
  pressed?: boolean;
}) {
  const dispatch = useDispatchGame();
  const store = useStore<RootState>();
  const reading = useContext(ReadingPause);
  const availability = JSON.parse(useGame((s) => JSON.stringify(actionState(s, action, reading)))) as ReturnType<typeof actionState>;
  const { reason, announce } = availability;
  const encoded = useGame((s) => JSON.stringify(actionWait(s, action)));
  const wait = JSON.parse(encoded) as ActionWait | null;
  const waitId = useId();
  const nodes = Children.toArray(children);
  const splitAt = nodes.findIndex((n) => typeof n !== "string" && typeof n !== "number");
  const head = splitAt === -1 ? nodes : nodes.slice(0, splitAt);
  const tail = splitAt === -1 ? [] : nodes.slice(splitAt);
  return (
    <button
      className={`action-button ${className} ${wait ? "has-wait" : ""}`}
      data-action={action.type + ("id" in action ? `:${action.id}` : "")}
      data-choice={"choice" in action ? action.choice : undefined}
      disabled={!!reason}
      aria-busy={wait ? true : undefined}
      aria-describedby={wait ? waitId : undefined}
      data-wait={wait?.kind}
      data-frozen={wait?.frozen || undefined}
      data-remaining={wait?.remaining}
      data-wakes={announce || undefined}
      aria-pressed={pressed}
      title={
        wait
          ? `${wait.label} · 剩余${wait.remaining}秒${wait.frozen ? ` · ${wait.frozen}` : ""}`
          : reason || undefined
      }
      onClick={() => {
        const s = store.getState().game;
        const { reason, wake: waking } = actionState(s, action, reading);
        if (reason) return;
        if (waking) dispatch(perform({ type: "resume" }));
        dispatch(perform(action));
        if (after) after();
        else if (waking && reading && store.getState().game.status === "playing")
          dispatch(perform({ type: "pause" }));
      }}
    >
      {wait?.kind === "task" ? (
        <span className="wait-operation">{wait.label}</span>
      ) : head.length > 0 ? (
        <>
          <span className="action-label">
            {announce && <span className="action-wake">继续 · </span>}
            {head}
          </span>
          {tail}
        </>
      ) : (
        <>{announce && <span className="action-wake">继续 · </span>}{children}</>
      )}
      {reason && <small className="action-reason">{reason}</small>}
      {wait && (
        <>
          <span id={waitId} className="wait-description">
            {wait.label}，{wait.frozen || "进行中"}，剩余{wait.remaining}秒
          </span>
          <span
            className="wait-fill"
            aria-hidden="true"
            style={{ transform: `scaleX(${wait.percent / 100})` }}
          />
          <span className="wait-indicator" aria-hidden="true">
            <svg viewBox="0 0 28 28">
              <circle className="wait-ring-back" cx="14" cy="14" r="11" />
              <circle
                className="wait-ring"
                cx="14"
                cy="14"
                r="11"
                pathLength="100"
                strokeDasharray={`${wait.percent} 100`}
              />
              <path className="wait-grain" d="M10 8h8l-2 6 2 6h-8l2-6Z" />
            </svg>
            <span>
              <b>
                {wait.remaining}
                <em>秒</em>
              </b>
              <i>
                {wait.frozen || (wait.kind === "task" ? "进行中" : "准备中")}
              </i>
            </span>
          </span>
        </>
      )}
    </button>
  );
}
function Material({
  id,
  amount,
  output,
  paid,
}: {
  id: Resource;
  amount: number;
  output: boolean;
  paid: boolean;
}) {
  const deficit = useGame((s) =>
    output || paid ? 0 : Math.max(0, Math.ceil(amount - s.resources[id] - 0.000001)),
  );
  return (
    <span
      className={deficit ? "missing" : ""}
      title={
        output
          ? `拆解得到${RESOURCE_NAMES[id]}${amount}`
          : RESOURCE_SOURCES[id] || "在营地采集"
      }
    >
      {RESOURCE_NAMES[id]} {output ? "+" : ""}
      {amount}
      {paid && <small>已投入</small>}
      {deficit > 0 && <small>还缺{deficit}</small>}
    </span>
  );
}
export function Costs({
  cost,
  output = false,
  paid = false,
}: {
  cost: Cost;
  output?: boolean;
  paid?: boolean;
}) {
  return (
    <div className="costs">
      {Object.entries(cost).map(([id, n]) => (
        <Material key={id} id={id as Resource} amount={n!} output={output} paid={paid} />
      ))}
    </div>
  );
}
export function Dialog({
  title,
  close,
  children,
  className = "",
  pauseTime = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
  pauseTime?: boolean;
}) {
  const reading = useReadingPause(pauseTime);
  const status = useGame((s) => s.status);
  const event = useGame((s) => !!s.event);
  const closeText = /book|inventory-dialog/.test(className) ? "合上" : "关闭";
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    element.showModal();
    element.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => {
      element.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`settings-modal ${className}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <div className="section-top dialog-heading">
        <h2 id={id}>{title}</h2>
        <button
          className="text-button"
          aria-label={`关闭${title}`}
          onClick={close}
        >
          <span>{closeText}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6L14 14M14 6L6 14" /></svg>
        </button>
      </div>
      {pauseTime && <p className="reading-status">{reading
        ? "阅读时停表 · 开始行动或合上册子后继续"
        : event ? "来客正等着回应 · 时间已暂停" : status === "paused" ? "时间暂停 · 可放心翻阅" : "随手翻阅，进度留在这里"}</p>}
      <ReadingPause.Provider value={reading}>{children}</ReadingPause.Provider>
    </dialog>
  );
}
