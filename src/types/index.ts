import { GameState } from '../store/slices/gameSlice';
import { PlayerState } from '../store/slices/playerSlice';
import { ResourceState } from '../store/slices/resourceSlice';

// 整个应用的状态类型
export interface AppState {
  game: GameState;
  player: PlayerState;
  resources: ResourceState;
}

// 重新导出各个 slice 的类型，方便其他文件使用
export * from '../store/slices/gameSlice';
export * from '../store/slices/playerSlice';
export * from '../store/slices/resourceSlice'; 