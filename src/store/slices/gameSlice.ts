import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// Define types for the game slice
export interface GameState {
  isGameStarted: boolean;
  currentDay: number;
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  gameEvents: string[];
  // Add more game state properties as needed
}

// Define the initial state
const initialState: GameState = {
  isGameStarted: false,
  currentDay: 1,
  timeOfDay: 'dawn',
  gameEvents: [],
};

// Create the game slice
export const gameSlice = createSlice({
  name: 'game',
  initialState,
  reducers: {
    startGame: (state) => {
      state.isGameStarted = true;
    },
    advanceTime: (state) => {
      // Simple day/night cycle
      switch (state.timeOfDay) {
        case 'dawn':
          state.timeOfDay = 'day';
          break;
        case 'day':
          state.timeOfDay = 'dusk';
          break;
        case 'dusk':
          state.timeOfDay = 'night';
          break;
        case 'night':
          state.timeOfDay = 'dawn';
          state.currentDay += 1;
          break;
      }
    },
    addGameEvent: (state, action: PayloadAction<string>) => {
      state.gameEvents.push(action.payload);
      // Keep only the latest 50 events
      if (state.gameEvents.length > 50) {
        state.gameEvents = state.gameEvents.slice(-50);
      }
    },
    resetGame: () => {
      return initialState;
    },
  },
});

// Export actions and reducer
export const { startGame, advanceTime, addGameEvent, resetGame } = gameSlice.actions;
export default gameSlice.reducer; 