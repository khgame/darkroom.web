import { useRef, useState, type ChangeEvent } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../store/index.ts";
import { useDispatchGame } from "../store/hooks.ts";
import { restore } from "../store/slices/gameSlice.ts";
import { parseSave, saveGame, serializeSave } from "../game/persistence.ts";
import { Dialog } from "./primitives.tsx";
export function Settings({
  close,
  reset,
  imported,
  font,
  setFont,
}: {
  close: () => void;
  reset: () => void;
  imported: () => void;
  font: string;
  setFont: (font: string) => void;
}) {
  const store = useStore<RootState>();
  const dispatch = useDispatchGame();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  function exportSave() {
    const state = store.getState().game;
    const blob = new Blob([serializeSave(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `darkroom-day-${Math.floor(state.seconds / 180) + 1}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("存档已导出。");
  }
  async function importSave(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const state = parseSave(await file.text()).state;
      if (state.status === "playing") state.status = "paused";
      dispatch(restore(state));
      imported();
      setMessage(saveGame(state) || "存档已导入。关闭设置后可继续。");
    } catch (error) {
      setMessage(
        `导入失败：${error instanceof Error ? error.message : "文件无法读取"}`,
      );
    }
    e.target.value = "";
  }
  return (
    <Dialog title="设置与存档" close={close}>
      <p className="muted">
        设置期间已暂停。离线最多结算5分钟；恢复存档后需手动继续。
      </p>
      <label className="setting-row">
        文字大小
        <select value={font} onChange={(e) => setFont(e.target.value)}>
          <option value="normal">标准</option>
          <option value="large">较大</option>
        </select>
      </label>
      <div className="button-row">
        <button
          className="secondary-button"
          onClick={() =>
            setMessage(saveGame(store.getState().game) || "进度已保存。")
          }
        >
          立即保存
        </button>
        <button className="secondary-button" onClick={exportSave}>
          导出存档
        </button>
        <button
          className="secondary-button"
          onClick={() => fileRef.current?.click()}
        >
          导入存档
        </button>
        <input
          type="file"
          accept=".json,application/json"
          hidden
          ref={fileRef}
          onChange={importSave}
        />
      </div>
      <p className="muted">
        导入会替换当前营地与传承。需要保留当前进度时，先导出备份。
      </p>
      {message && (
        <p className="settings-message" role="status">
          {message}
        </p>
      )}
      <div className="reset-area">
        {confirm ? (
          <>
            <p>重新开始会重置营地、人物与本轮资源，保留笔记并结算命运。</p>
            <div className="button-row">
              <button className="danger-button" onClick={reset}>
                确认重新开始
              </button>
              <button className="text-button" onClick={() => setConfirm(false)}>
                取消
              </button>
            </div>
          </>
        ) : (
          <button
            className="text-button danger-text"
            onClick={() => setConfirm(true)}
          >
            重新开始这一轮
          </button>
        )}
      </div>
    </Dialog>
  );
}
