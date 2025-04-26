import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "./index.ts";
import type { GameState } from "../game/model.ts";
export const useDispatchGame = useDispatch.withTypes<AppDispatch>();
export function useGame<T>(
  selector: (state: GameState) => T,
  equality?: (a: T, b: T) => boolean,
): T {
  return useSelector((s: RootState) => selector(s.game), equality);
}
