import { useState } from 'react';
import { useAppDispatch } from '../hooks';
import { resetGame } from '../store/slices/gameSlice';
import { resetResources } from '../store/slices/resourceSlice';
import { resetPlayer } from '../store/slices/playerSlice';

const SettingsPage = () => {
  const dispatch = useAppDispatch();
  const [confirmReset, setConfirmReset] = useState(false);

  const handleGameReset = () => {
    if (confirmReset) {
      dispatch(resetGame());
      dispatch(resetResources());
      dispatch(resetPlayer());
      setConfirmReset(false);
    } else {
      setConfirmReset(true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-3xl font-bold mb-8 text-accent">游戏设置</h2>
      
      <div className="bg-secondary rounded-lg p-6 mb-6">
        <h3 className="text-xl font-semibold mb-4">游戏数据</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="mb-2">重置游戏数据将清除所有进度</p>
            {confirmReset && (
              <p className="text-accent text-sm">再次点击确认重置</p>
            )}
          </div>
          <button 
            onClick={handleGameReset}
            className={confirmReset ? "btn bg-accent-dark text-text-light" : "btn-secondary"}
          >
            {confirmReset ? "确认重置" : "重置游戏"}
          </button>
        </div>
      </div>
      
      <div className="bg-secondary rounded-lg p-6 mb-6">
        <h3 className="text-xl font-semibold mb-4">接口设置</h3>
        <div className="mb-4">
          <label className="block text-text-dark mb-2">文本大小</label>
          <select className="input-text w-full">
            <option value="small">小</option>
            <option value="medium" selected>中</option>
            <option value="large">大</option>
          </select>
        </div>
        <div className="mb-4">
          <label className="block text-text-dark mb-2">命令历史记录数量</label>
          <select className="input-text w-full">
            <option value="50">50条</option>
            <option value="100" selected>100条</option>
            <option value="200">200条</option>
          </select>
        </div>
      </div>
      
      <div className="bg-secondary rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4">关于游戏</h3>
        <p className="mb-2">小黑屋 - 纯文字生存游戏</p>
        <p className="mb-2">版本: 0.1.0 (MVP开发中)</p>
        <p className="text-sm text-text-dark">
          © 2023 - 小黑屋团队
        </p>
      </div>
    </div>
  );
};

export default SettingsPage; 