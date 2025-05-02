import { createContext, useEffect, useState } from "react";
import { useStore } from "react-redux";
import type { RootState } from "../store/index.ts";
import { useDispatchGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";

// A reading window owns only the pause it created. Existing player pauses stay intact.
export const ReadingPause = createContext(false);
export function useReadingPause(enabled: boolean) {
  const store = useStore<RootState>();
  const dispatch = useDispatchGame();
  const [owned] = useState(() => {
    const s = store.getState().game;
    return enabled && s.status === "playing" && !s.event;
  });
  useEffect(() => {
    if (!owned) return;
    dispatch(perform({ type: "pause" }));
    return () => {
      if (store.getState().game.status === "paused")
        dispatch(perform({ type: "resume" }));
    };
  }, [owned, store, dispatch]);
  return owned;
}
