import { TypedUseSelectorHook, useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '../store';
import { GameState } from '../store/slices/gameSlice';
import { PlayerState } from '../store/slices/playerSlice';
import { ResourceState } from '../store/slices/resourceSlice';

// 使用这些类型化的 hooks 替代普通的 useDispatch 和 useSelector
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// 提供类型安全的选择器函数
export const useGame = () => useAppSelector((state) => state.game) as GameState;
export const usePlayer = () => useAppSelector((state) => state.player) as PlayerState;
export const useResources = () => useAppSelector((state) => state.resources) as ResourceState; 