import type { store as appStore } from "../store/index.ts";
import { advance, notify } from "../store/slices/gameSlice.ts";
import { saveGame } from "./persistence.ts";
import type { GameState } from "./model.ts";

// No timers while paused, deciding, or before the journey. Elapsed time is monotonic.
export function startRuntime(
  store: Pick<typeof appStore, "getState" | "dispatch" | "subscribe">,
): () => void {
  let interval: number | undefined;
  let pendingSave: number | undefined;
  let previous = performance.now();
  let accumulated = 0;
  let observed = store.getState().game;
  let saved: GameState | null = null;
  let saveWarningShown = false;
  const active = (s: GameState) => s.status === "playing" && !s.event;
  const persist = () => {
    window.clearTimeout(pendingSave);
    pendingSave = undefined;
    const state = store.getState().game;
    if (state === saved) return;
    saved = state;
    const error = saveGame(state);
    if (error && !saveWarningShown) {
      saveWarningShown = true;
      store.dispatch(notify(error));
    }
  };
  const pulse = () => {
    const now = performance.now();
    accumulated += Math.max(0, Math.min(5, (now - previous) / 1000));
    previous = now;
    const seconds = Math.floor(accumulated);
    if (seconds) {
      accumulated -= seconds;
      store.dispatch(advance(seconds));
    }
  };
  const schedule = () => {
    const state = store.getState().game;
    if (active(state) && interval === undefined) {
      previous = performance.now();
      accumulated = 0;
      interval = window.setInterval(pulse, 1000);
    } else if (!active(state) && interval !== undefined) {
      window.clearInterval(interval);
      interval = undefined;
      accumulated = 0;
    }
    if (state !== observed) {
      observed = state;
      if (!active(state)) persist();
      else if (pendingSave === undefined)
        pendingSave = window.setTimeout(persist, 5000);
    }
  };
  const unsubscribe = store.subscribe(schedule);
  schedule();
  const visibility = () => {
    if (document.visibilityState === "hidden") persist();
  };
  window.addEventListener("pagehide", persist);
  window.addEventListener("beforeunload", persist);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    unsubscribe();
    window.clearInterval(interval);
    window.clearTimeout(pendingSave);
    window.removeEventListener("pagehide", persist);
    window.removeEventListener("beforeunload", persist);
    document.removeEventListener("visibilitychange", visibility);
    persist();
  };
}
