import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { act, tick, toggleProduction, log } from "../../game/engine.ts";
import { loadGame } from "../../game/persistence.ts";
import type { Action, GameState } from "../../game/model.ts";
const slice = createSlice({
  name: "game",
  initialState: () => loadGame(),
  reducers: {
    perform: (state, action: PayloadAction<Action>) => {
      act(state, action.payload);
    },
    advance: (state, action: PayloadAction<number>) => {
      tick(state, action.payload);
    },
    toggle: (state, action: PayloadAction<string>) => {
      toggleProduction(state, action.payload);
    },
    restore: (_state, action: PayloadAction<GameState>) => action.payload,
    notify: (state, action: PayloadAction<string>) => {
      log(state, action.payload, "story");
    },
  },
});
export const { perform, advance, toggle, restore, notify } = slice.actions;
export default slice.reducer;
