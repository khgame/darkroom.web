import { useState, type FormEvent } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../store/index.ts";
import {
  BUILDINGS,
  RECIPES,
  GATHER,
  RESOURCES,
  RESOURCE_NAMES,
  TECHNOLOGIES,
  ZONES,
} from "../game/content.ts";
import { commandAction } from "../game/commands.ts";
import { TRAIL } from "../game/campaign.ts";
import { actionState } from "./action-state.ts";
import type { Action } from "../game/model.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { Dialog } from "./primitives.tsx";
const COMMANDS: { text: string; action: Action }[] = [
  ...TRAIL.flatMap((s) =>
    s.choices.map((c) => ({
      text: `trail ${s.id} ${c.id} / ${c.label}`,
      action: { type: "trail" as const, id: s.id, choice: c.id },
    })),
  ),
  { text: "resume / 继续游戏", action: { type: "resume" } },
  { text: "pause / 暂停游戏", action: { type: "pause" } },
  { text: "start / 在房间里醒来", action: { type: "start" } },
  { text: "stay / 留下，继续探索", action: { type: "continue" } },
  { text: "cancel / 取消当前行动", action: { type: "cancel" } },
  { text: "fire / 添柴", action: { type: "fire" } },
  { text: "eat / 进食", action: { type: "eat" } },
  { text: "drink / 喝水", action: { type: "drink" } },
  { text: "rest / 休息", action: { type: "rest" } },
  { text: "care on / 开启自动补给", action: { type: "care", enabled: true } },
  { text: "care off / 关闭自动补给", action: { type: "care", enabled: false } },
  { text: "stop-gathering / 停止自动采集", action: { type: "stop-gathering" } },
  ...RESOURCES.filter((id) => GATHER[id]).map((id) => ({
    text: `gather ${RESOURCE_NAMES[id]}`,
    action: { type: "gather" as const, id },
  })),
  ...BUILDINGS.map((b) => ({
    text: `build ${b.name}`,
    action: { type: "build" as const, id: b.id },
  })),
  ...TECHNOLOGIES.map((t) => ({
    text: `research ${t.name}`,
    action: { type: "research" as const, id: t.id },
  })),
  ...ZONES.map((z) => ({
    text: `explore ${z.name}`,
    action: { type: "explore" as const, id: z.id },
  })),
  ...ZONES.map((z) => ({
    text: `scavenge ${z.name}`,
    action: { type: "scavenge" as const, id: z.id },
  })),
  ...RECIPES.map((r) => ({
    text: `craft ${r.name}`,
    action: { type: "craft" as const, id: r.id },
  })),
];
const CONTROL_STATES: Record<string, string> = {
  start: "ready",
  pause: "playing",
  resume: "paused",
  continue: "won",
};
export function Command({
  close,
  history,
  remember,
}: {
  close: () => void;
  history: string[];
  remember: (text: string) => void;
}) {
  const dispatch = useDispatchGame();
  const store = useStore<RootState>();
  const paused = useGame((s) => s.status === "paused" && !s.event);
  const [command, setCommand] = useState("");
  const [index, setIndex] = useState(-1);
  const [message, setMessage] = useState("");
  const available = useGame((s) =>
    COMMANDS.map((c, i) =>
      actionState(s, c.action).reason === null &&
      (!(c.action.type in CONTROL_STATES) ||
        s.status === CONTROL_STATES[c.action.type])
        ? i
        : "",
    )
      .filter((i) => i !== "")
      .join("|"),
  );
  const matching = COMMANDS.filter(
    (c, i) =>
      available.split("|").includes(String(i)) &&
      (!command.trim() ||
        c.text.toLowerCase().includes(command.toLowerCase()) ||
        ("id" in c.action && c.action.id.includes(command.toLowerCase()))),
  ).slice(0, 7);
  const reason = useGame((s) => {
    const action = commandAction(command);
    return action ? actionState(s, action).reason : null;
  });
  function execute(action: Action, text: string) {
    const { reason, wake } = actionState(store.getState().game, action);
    if (reason) { setMessage(reason); return; }
    if (wake) dispatch(perform({ type: "resume" }));
    dispatch(perform(action));
    remember(text);
    close();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (["help", "帮助"].includes(command.trim())) {
      setMessage(
        "fire / eat / drink / rest；gather 木材；build 避难所；research 石制工具；explore 林缘；scavenge 河岸；craft gear；trail reply listen（第二章）；pause / resume。上下方向键回看历史。",
      );
      return;
    }
    const action = commandAction(command);
    if (action && !reason) execute(action, command);
    else
      setMessage(
        reason ||
          "试试 gather 木材、build 避难所、research 石制工具，或点选下方行动。",
      );
  }
  return (
    <Dialog title="你想做什么？" close={close} className="command-dialog">
      <p className="muted">{paused ? "时间暂停 · 执行有效行动时继续。" : "按钮与命令共享规则。"}按 ↑ / ↓ 回看历史，Esc 关闭。</p>
      <form className="command-form" onSubmit={submit}>
        <label htmlFor="command">›</label>
        <input
          id="command"
          data-initial-focus
          autoComplete="off"
          value={command}
          placeholder="行动或名称，例如 gather 木材"
          onChange={(e) => {
            setCommand(e.target.value);
            setMessage("");
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const next =
                e.key === "ArrowUp"
                  ? Math.min(history.length - 1, index + 1)
                  : Math.max(-1, index - 1);
              setIndex(next);
              setCommand(history[next] || "");
            }
          }}
        />
        <button aria-label="执行命令" disabled={!command.trim() || !!reason}>
          执行
        </button>
      </form>
      {(message || reason) && (
        <p className="command-message" role="status">
          {message || reason}
        </p>
      )}
      <div className="command-suggestions">
        {matching.map((c) => (
          <button
            key={c.text}
            onClick={() => execute(c.action, c.text.split(" / ")[0])}
          >
            <span>{c.text}</span>
            <span>执行</span>
          </button>
        ))}
      </div>
      <div className="keyboard-guide">
        <span>
          <kbd>Space</kbd> 暂停 / 继续
        </span>
        <span>
          <kbd>/</kbd> 行动
        </span>
        <span>
          <kbd>Esc</kbd> 返回
        </span>
      </div>
    </Dialog>
  );
}
