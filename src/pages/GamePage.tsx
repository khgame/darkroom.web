import { useState } from 'react';
import { useAppDispatch, useGame, useResources } from '../hooks';
import { startGame, addGameEvent } from '../store/slices/gameSlice';
import { addResource } from '../store/slices/resourceSlice';

const GamePage = () => {
  const dispatch = useAppDispatch();
  const [command, setCommand] = useState('');
  const { isGameStarted, gameEvents } = useGame();
  const { resources } = useResources();

  const handleStartGame = () => {
    dispatch(startGame());
    dispatch(addGameEvent('你醒来，周围一片黑暗。'));
    dispatch(addGameEvent('这里冷，非常冷。你需要生火取暖。'));
  };

  const executeCommand = (commandText: string) => {
    if (!commandText.trim()) return;

    // 将命令添加到显示区域
    dispatch(addGameEvent(`> ${commandText}`));
    
    // 命令处理逻辑
    const lowerCommand = commandText.toLowerCase().trim();
    
    if (lowerCommand === 'help' || lowerCommand === '帮助') {
      dispatch(addGameEvent('命令列表: 采集木材, 采集石头, 生火, 查看状态'));
    } else if (lowerCommand === '采集木材' || lowerCommand === 'gather wood') {
      dispatch(addResource({ resourceId: 'wood', amount: 5 }));
      dispatch(addGameEvent('你收集了一些木材。'));
    } else if (lowerCommand === '采集石头' || lowerCommand === 'gather stone') {
      dispatch(addResource({ resourceId: 'stone', amount: 3 }));
      dispatch(addGameEvent('你收集了一些石头。'));
    } else if (lowerCommand === '生火' || lowerCommand === 'make fire') {
      const woodAmount = resources.wood.amount;
      
      if (woodAmount >= 10) {
        dispatch(addResource({ resourceId: 'wood', amount: -10 }));
        dispatch(addGameEvent('你生起了一堆火，周围立刻温暖了起来。'));
      } else {
        dispatch(addGameEvent('没有足够的木材来生火。需要10个木材。'));
      }
    } else {
      dispatch(addGameEvent(`未知命令: ${commandText}`));
    }
  };

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    
    executeCommand(command);
    setCommand('');
  };

  if (!isGameStarted) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh]">
        <h2 className="text-3xl font-bold mb-8 text-accent">黑暗中的故事</h2>
        <p className="text-xl mb-8 max-w-2xl text-center">
          你将在一片未知的黑暗中醒来，没有记忆，没有方向。
          只有你的求生本能和对光明的渴望能带你走出这个小黑屋。
        </p>
        <button 
          onClick={handleStartGame} 
          className="btn-primary text-xl px-8 py-3"
        >
          点燃第一簇火光
        </button>
      </div>
    );
  }

  return (
    <div className="h-[70vh] flex flex-col">
      {/* 游戏输出区 */}
      <div className="flex-grow bg-primary-dark rounded-lg p-4 mb-4 overflow-y-auto">
        {gameEvents.map((event: string, index: number) => (
          <div key={index} className="mb-2">
            {event.startsWith('>') ? (
              <>
                <span className="text-accent">{event}</span>
              </>
            ) : (
              <>
                <span className="text-text-dark">&gt; </span>
                <span className="text-text">{event}</span>
              </>
            )}
          </div>
        ))}
      </div>

      {/* 操作按钮区 */}
      <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        <button 
          onClick={() => executeCommand('帮助')}
          className="btn-secondary text-sm py-1"
        >
          帮助
        </button>
        <button 
          onClick={() => executeCommand('采集木材')}
          className="btn-secondary text-sm py-1"
        >
          采集木材
        </button>
        <button 
          onClick={() => executeCommand('采集石头')}
          className="btn-secondary text-sm py-1"
        >
          采集石头
        </button>
        <button 
          onClick={() => executeCommand('生火')}
          className="btn-secondary text-sm py-1"
        >
          生火
        </button>
      </div>

      {/* 命令输入区 (保留作为高级功能) */}
      <form onSubmit={handleCommand} className="flex">
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          className="input-text flex-grow"
          placeholder="输入自定义命令..."
          autoFocus
        />
        <button type="submit" className="btn-primary ml-2">
          执行
        </button>
      </form>
    </div>
  );
};

export default GamePage; 