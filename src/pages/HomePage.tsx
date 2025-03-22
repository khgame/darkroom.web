import { Link } from 'react-router-dom';

const HomePage = () => {
  return (
    <div className="max-w-4xl mx-auto text-center">
      <h1 className="text-4xl font-bold mb-6 text-accent">
        欢迎来到小黑屋
      </h1>
      <p className="text-xl mb-8">
        一款深度的文字生存游戏，融合了自动化建造与克苏鲁元素
      </p>
      <div className="bg-secondary p-6 rounded-lg mb-8 text-left">
        <h2 className="text-2xl mb-4 font-semibold">游戏特色</h2>
        <ul className="space-y-2 list-disc list-inside">
          <li>从黑暗中开始，逐步探索与发现世界</li>
          <li>文字描述的生存体验，注重资源管理</li>
          <li>建造自动化系统，解放时间探索更多</li>
          <li>融入克苏鲁元素，理智系统增添挑战</li>
          <li>死亡重开机制，每次游戏体验不同</li>
        </ul>
      </div>
      <Link to="/game" className="btn-primary inline-block text-xl px-8 py-3">
        开始游戏
      </Link>
    </div>
  );
};

export default HomePage; 