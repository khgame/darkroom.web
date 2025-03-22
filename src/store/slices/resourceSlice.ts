import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// Define types for resource management
export interface Resource {
  id: string;
  name: string;
  description: string;
  amount: number;
  maxAmount: number | null;
  category: 'basic' | 'crafted' | 'special';
  unlocked: boolean;
}

export interface ResourceState {
  resources: Record<string, Resource>;
  resourcesUnlocked: string[];
}

// Define initial resources based on game design
const initialResources: Record<string, Resource> = {
  wood: {
    id: 'wood',
    name: '木材',
    description: '基础的建筑材料',
    amount: 0,
    maxAmount: 100,
    category: 'basic',
    unlocked: true,
  },
  stone: {
    id: 'stone',
    name: '石头',
    description: '坚硬的建筑材料',
    amount: 0,
    maxAmount: 100,
    category: 'basic',
    unlocked: true,
  },
  food: {
    id: 'food',
    name: '食物',
    description: '维持生命的必需品',
    amount: 0,
    maxAmount: 50,
    category: 'basic',
    unlocked: true,
  },
  water: {
    id: 'water',
    name: '水',
    description: '生存必需的液体',
    amount: 0,
    maxAmount: 50,
    category: 'basic',
    unlocked: true,
  },
  fiber: {
    id: 'fiber',
    name: '纤维',
    description: '可用于制作绳索和布料',
    amount: 0,
    maxAmount: 50,
    category: 'basic',
    unlocked: false,
  },
  metal: {
    id: 'metal',
    name: '金属',
    description: '加工过的金属材料',
    amount: 0,
    maxAmount: 50,
    category: 'crafted',
    unlocked: false,
  },
  tools: {
    id: 'tools',
    name: '工具',
    description: '提高工作效率的物品',
    amount: 0,
    maxAmount: 10,
    category: 'crafted',
    unlocked: false,
  },
};

// Define the initial state
const initialState: ResourceState = {
  resources: initialResources,
  resourcesUnlocked: ['wood', 'stone', 'food', 'water'],
};

// Create the resource slice
export const resourceSlice = createSlice({
  name: 'resources',
  initialState,
  reducers: {
    // Add resource to the player's inventory
    addResource: (state, action: PayloadAction<{ resourceId: string; amount: number }>) => {
      const { resourceId, amount } = action.payload;
      const resource = state.resources[resourceId];
      
      if (resource) {
        // If resource has a max amount, don't exceed it
        if (resource.maxAmount !== null) {
          resource.amount = Math.min(resource.amount + amount, resource.maxAmount);
        } else {
          resource.amount += amount;
        }
      }
    },
    
    // Remove resource from the player's inventory
    removeResource: (state, action: PayloadAction<{ resourceId: string; amount: number }>) => {
      const { resourceId, amount } = action.payload;
      const resource = state.resources[resourceId];
      
      if (resource) {
        resource.amount = Math.max(resource.amount - amount, 0);
      }
    },
    
    // Unlock a new resource
    unlockResource: (state, action: PayloadAction<string>) => {
      const resourceId = action.payload;
      const resource = state.resources[resourceId];
      
      if (resource && !resource.unlocked) {
        resource.unlocked = true;
        if (!state.resourcesUnlocked.includes(resourceId)) {
          state.resourcesUnlocked.push(resourceId);
        }
      }
    },
    
    // Reset resources to initial state (for new game)
    resetResources: () => {
      return initialState;
    },
  },
});

// Export actions and reducer
export const { addResource, removeResource, unlockResource, resetResources } = resourceSlice.actions;
export default resourceSlice.reducer; 