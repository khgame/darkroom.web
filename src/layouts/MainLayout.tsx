import { Outlet, NavLink } from 'react-router-dom';
import { Resource } from '../store/slices/resourceSlice';
import { useGame, usePlayer, useResources } from '../hooks';

const MainLayout = () => {
  const { health, hunger, sanity, level } = usePlayer();
  const { isGameStarted } = useGame();
  const { resources } = useResources();

  // Get unlocked resources
  const unlockedResources = Object.values(resources).filter(
    (resource: Resource) => resource.unlocked
  );

  return (
    <div className="min-h-screen bg-primary text-text flex flex-col">
      {/* Navigation Header */}
      <header className="bg-primary-dark p-4 shadow-md">
        <div className="container-game flex items-center justify-between">
          <div className="text-xl font-bold">小黑屋</div>
          <nav className="flex space-x-6">
            <NavLink 
              to="/" 
              className={({ isActive }) => 
                isActive ? 'text-accent font-medium' : 'text-text hover:text-accent'
              }
            >
              首页
            </NavLink>
            <NavLink 
              to="/game" 
              className={({ isActive }) => 
                isActive ? 'text-accent font-medium' : 'text-text hover:text-accent'
              }
            >
              游戏
            </NavLink>
            <NavLink 
              to="/settings" 
              className={({ isActive }) => 
                isActive ? 'text-accent font-medium' : 'text-text hover:text-accent'
              }
            >
              设置
            </NavLink>
          </nav>
        </div>
      </header>

      {/* Game Information Bar (only when game started) */}
      {isGameStarted && (
        <div className="bg-secondary py-2 px-4">
          <div className="container-game grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center">
              <span className="text-text-dark mr-2">生命:</span>
              <div className="w-24 bg-primary-dark rounded-full h-2">
                <div 
                  className="bg-accent h-2 rounded-full" 
                  style={{ width: `${health}%` }}
                ></div>
              </div>
              <span className="ml-2 text-sm">{health}%</span>
            </div>
            <div className="flex items-center">
              <span className="text-text-dark mr-2">饥饿:</span>
              <div className="w-24 bg-primary-dark rounded-full h-2">
                <div 
                  className="bg-accent-light h-2 rounded-full" 
                  style={{ width: `${hunger}%` }}
                ></div>
              </div>
              <span className="ml-2 text-sm">{hunger}%</span>
            </div>
            <div className="flex items-center">
              <span className="text-text-dark mr-2">理智:</span>
              <div className="w-24 bg-primary-dark rounded-full h-2">
                <div 
                  className="bg-accent-dark h-2 rounded-full" 
                  style={{ width: `${sanity}%` }}
                ></div>
              </div>
              <span className="ml-2 text-sm">{sanity}%</span>
            </div>
            <div className="flex items-center justify-end md:justify-start">
              <span className="text-text-dark mr-2">等级:</span>
              <span className="text-accent font-medium">{level}</span>
            </div>
          </div>
        </div>
      )}

      {/* Resources Bar (only when game started) */}
      {isGameStarted && unlockedResources.length > 0 && (
        <div className="bg-secondary-dark py-2 px-4 border-t border-primary">
          <div className="container-game flex flex-wrap gap-4">
            {unlockedResources.map((resource: Resource) => (
              <div key={resource.id} className="flex items-center" title={resource.description}>
                <span className="text-text-dark mr-1">{resource.name}:</span>
                <span className="text-text">{resource.amount}</span>
                {resource.maxAmount && (
                  <span className="text-text-dark text-xs">/{resource.maxAmount}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-grow">
        <div className="container-game py-6">
          <Outlet />
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-primary-dark p-4 text-text-dark text-center text-sm">
        <div className="container-game">
          小黑屋 &copy; 2023 - 纯文字生存游戏
        </div>
      </footer>
    </div>
  );
};

export default MainLayout; 