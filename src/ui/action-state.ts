import { actionReason } from "../game/engine.ts";
import type { Action, GameState } from "../game/model.ts";

// Navigation and management actions already valid while paused keep their state.
export function actionState(state: GameState, action: Action, reading = false) {
  const reason = actionReason(state, action);
  const paused = state.status === "paused" && !state.event;
  const availableReason = paused
    ? actionReason({ ...state, status: "playing" }, action)
    : reason;
  const canWake = paused && (reading || !!reason);
  return { reason: availableReason, wake: canWake && !availableReason, announce: canWake && !reading && !availableReason };
}
