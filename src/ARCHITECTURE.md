# 小黑屋游戏 - 前端架构文档

## 项目结构

```
src/
├── assets/         # 静态资源文件（图标、字体等）
├── components/     # 可复用UI组件
├── hooks/          # 自定义React Hooks
├── layouts/        # 页面布局组件
├── pages/          # 页面组件
├── services/       # 业务逻辑服务
├── slices/         # Redux状态切片
├── store/          # Redux全局状态管理
├── types/          # TypeScript类型定义
└── utils/          # 工具函数
```

## 技术栈

- **React 18+**: 用于构建用户界面
- **TypeScript**: 提供静态类型检查
- **Redux Toolkit**: 状态管理
- **Tailwind CSS 4.0**: 样式系统
- **Vite**: 构建和开发工具

## Tailwind CSS 4.0 规范

在2025年，我们从Tailwind CSS 3.x升级到了4.0版本，带来了以下重要变化：

### 配置方式

我们不再使用`tailwind.config.js`进行主题配置，而是采用CSS-first配置。主题配置位于`src/index.css`中：

```css
@import "tailwindcss";

@theme {
  --color-primary: #1a1a1a;
  --color-primary-dark: #0d0d0d;
  /* 其他颜色变量... */
}
```

### 组件样式

组件样式直接使用CSS变量而非`@apply`指令：

```css
/* ✅ 推荐写法 */
.btn {
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  font-weight: 500;
  background-color: var(--color-accent);
  color: var(--color-text-light);
}

/* ❌ 不再使用 */
.btn {
  @apply px-4 py-2 rounded-md font-medium bg-accent text-text-light;
}
```

### Vite插件

我们使用`@tailwindcss/vite`插件优化构建流程：

```ts
// vite.config.ts
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

## 组件开发指南

### 组件结构

每个组件应遵循以下结构：

```tsx
// 导入语句
import { useState } from 'react';
import { useGame, useResources } from '../hooks';

// 类型定义
interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

// 组件实现
export function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  const className = variant === 'primary' ? 'btn-primary' : 'btn-secondary';
  
  return (
    <button className={`btn ${className}`} onClick={onClick}>
      {label}
    </button>
  );
}
```

### 状态管理

- 使用我们的类型安全Hooks访问Redux状态：
  - `useGame()`: 访问游戏状态
  - `usePlayer()`: 访问玩家状态
  - `useResources()`: 访问资源状态

```tsx
// ✅ 推荐写法
function ResourceDisplay() {
  const { resources } = useResources();
  // ...
}

// ❌ 避免使用泛型selector
function ResourceDisplay() {
  const resources = useAppSelector(state => state.resources.resources);
  // ...
}
```

## 后续开发计划

### 近期任务

1. 完成文本命令系统实现
   - 命令解析器
   - 命令执行器
   - 命令历史记录

2. 资源管理系统
   - 资源获取逻辑
   - 资源消耗机制
   - 资源限制检查

3. 游戏核心循环
   - 日夜循环系统
   - 事件触发机制
   - 状态变化通知

### 代码质量规范

- 所有新组件必须使用TypeScript并提供适当的类型注解
- 遵循函数式组件和Hooks范式
- 将复杂逻辑抽取为自定义Hooks
- 优先使用命名导出而非默认导出
- 避免过度使用内联样式，优先使用CSS类

## 性能优化指南

- 使用`React.memo`包装纯展示组件
- 使用`useCallback`和`useMemo`减少不必要的重渲染
- 合理拆分Redux状态避免不必要的组件更新
- 使用虚拟列表展示大量重复数据

## 贡献指南

1. 创建新功能前先在docs/plan.md中确认任务
2. 所有新代码必须遵循本文档规范
3. 重要更改应更新相关文档
4. 提交前运行测试确保没有破坏现有功能 