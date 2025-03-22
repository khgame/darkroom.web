import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// Define types for player state
export interface PlayerState {
  health: number;
  maxHealth: number;
  hunger: number;
  maxHunger: number;
  sanity: number;
  maxSanity: number;
  level: number;
  experience: number;
  experienceToNextLevel: number;
  isDead: boolean;
}

// Define the initial state
const initialState: PlayerState = {
  health: 100,
  maxHealth: 100,
  hunger: 100,
  maxHunger: 100,
  sanity: 100,
  maxSanity: 100,
  level: 1,
  experience: 0,
  experienceToNextLevel: 100,
  isDead: false,
};

// Create the player slice
export const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    // Modify player health
    changeHealth: (state, action: PayloadAction<number>) => {
      const newHealth = state.health + action.payload;
      state.health = Math.min(Math.max(newHealth, 0), state.maxHealth);
      
      // Check if player is dead
      if (state.health <= 0) {
        state.isDead = true;
      }
    },
    
    // Modify hunger level
    changeHunger: (state, action: PayloadAction<number>) => {
      const newHunger = state.hunger + action.payload;
      state.hunger = Math.min(Math.max(newHunger, 0), state.maxHunger);
      
      // If hunger reaches zero, player should lose health over time
      // This effect is handled in the game loop, not here
    },
    
    // Modify sanity level
    changeSanity: (state, action: PayloadAction<number>) => {
      const newSanity = state.sanity + action.payload;
      state.sanity = Math.min(Math.max(newSanity, 0), state.maxSanity);
      
      // Low sanity effects are handled elsewhere
    },
    
    // Add experience points
    addExperience: (state, action: PayloadAction<number>) => {
      state.experience += action.payload;
      
      // Check for level up
      while (state.experience >= state.experienceToNextLevel) {
        state.experience -= state.experienceToNextLevel;
        state.level += 1;
        
        // Increase max stats with level up
        state.maxHealth += 10;
        state.health = state.maxHealth;
        state.maxHunger += 5;
        state.hunger = state.maxHunger;
        state.maxSanity += 5;
        state.sanity = state.maxSanity;
        
        // Increase experience needed for next level
        state.experienceToNextLevel = Math.floor(state.experienceToNextLevel * 1.5);
      }
    },
    
    // Resurrect the player (for roguelike elements)
    resurrectPlayer: (state) => {
      state.isDead = false;
      state.health = state.maxHealth;
      state.hunger = state.maxHunger;
      state.sanity = state.maxSanity;
    },
    
    // Reset player stats to initial values (for new game)
    resetPlayer: () => {
      return initialState;
    },
  },
});

// Export actions and reducer
export const {
  changeHealth,
  changeHunger,
  changeSanity,
  addExperience,
  resurrectPlayer,
  resetPlayer,
} = playerSlice.actions;
export default playerSlice.reducer; 