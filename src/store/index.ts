import { configureStore } from '@reduxjs/toolkit';
import gameReducer from './slices/gameSlice';
import resourceReducer from './slices/resourceSlice';
import playerReducer from './slices/playerSlice';

// Configure the store with our reducers
export const store = configureStore({
  reducer: {
    game: gameReducer,
    resources: resourceReducer,
    player: playerReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch; 