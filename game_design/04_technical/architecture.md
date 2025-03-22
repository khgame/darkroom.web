# 小黑屋游戏技术架构设计

本文档详细说明"小黑屋"纯文字游戏的技术架构、系统设计原则和实现策略。作为指导开发的技术蓝图，本文档旨在确保游戏系统具有可维护性、可扩展性和良好性能。

## 1. 系统架构概述

### 1.1 架构目标

- **可扩展性**：支持不断添加新内容和功能
- **模块化**：系统组件高内聚低耦合
- **性能优化**：确保复杂世界模拟的流畅运行
- **可测试性**：便于单元测试和集成测试
- **部署简便**：支持Web部署和易于访问

### 1.2 架构总览图

```
+-----------------------------------+
|           用户界面层               |
|  +-----------------------------+  |
|  |        React UI组件         |  |
|  +-----------------------------+  |
+-----------------------------------+
|           游戏逻辑层               |
| +-------------+ +---------------+ |
| | Game Systems| | Entity System | |
| +-------------+ +---------------+ |
+-----------------------------------+
|           数据管理层               |
| +----------+ +--------+ +-------+ |
| | Game State| | Events | | Save | |
| +----------+ +--------+ +-------+ |
+-----------------------------------+
|           服务层                  |
| +----------+ +----------------+   |
| | API服务  | | 持久化存储      |   |
| +----------+ +----------------+   |
+-----------------------------------+
```

### 1.3 核心技术栈

- **前端框架**：React 18+
- **状态管理**：Redux + Redux Toolkit
- **类型系统**：TypeScript 5+
- **样式解决方案**：Styled Components / Tailwind CSS
- **构建工具**：Vite
- **测试框架**：Jest + React Testing Library
- **后端选项**：Firebase (MVP阶段主要客户端)

## 2. 核心系统设计

### 2.1 实体组件系统(ECS)

实体组件系统将作为游戏核心架构，提供高效的游戏对象管理和处理。

#### 2.1.1 关键特性

- **实体(Entity)**：唯一ID标识的游戏对象容器
- **组件(Component)**：纯数据结构，无行为逻辑
- **系统(System)**：处理特定组件组合的实体的逻辑单元

#### 2.1.2 实现方案

```typescript
// 实体定义
interface Entity {
  id: string;
  components: Map<ComponentType, Component>;
}

// 组件基础接口
interface Component {
  type: ComponentType;
}

// 系统定义
abstract class System {
  abstract requiredComponents: ComponentType[];
  abstract update(entities: Entity[], deltaTime: number): void;
}
```

#### 2.1.3 实体管理

- 实体工厂负责创建和回收实体
- 实体管理器跟踪所有活动实体
- 实体原型系统支持预定义实体模板

### 2.2 游戏世界管理

#### 2.2.1 网格系统

```typescript
interface GridCell {
  x: number;
  y: number;
  terrain: TerrainType;
  entities: Set<string>; // 实体IDs
  properties: Map<string, any>; // 自定义属性
}

class WorldGrid {
  private cells: Map<string, GridCell>; // 稀疏存储
  
  // 核心方法
  getCell(x: number, y: number): GridCell;
  getEntitiesAt(x: number, y: number): Entity[];
  getCellsInArea(x1: number, y1: number, x2: number, y2: number): GridCell[];
}
```

#### 2.2.2 世界状态管理

- 区域探索和发现机制
- 实体状态更新优先级
- 世界状态序列化

#### 2.2.3 交互系统

- 基于文字的交互命令处理
- 动作结果计算
- 玩家选择和决策处理

### 2.3 文本内容管理系统

#### 2.3.1 文本资源管理

```typescript
class TextContentManager {
  private textResources: Map<string, TextResource>;
  private templates: Map<string, TextTemplate>;
  
  // 核心方法
  getTextResource(id: string, context?: object): string;
  formatTemplate(templateId: string, params: object): string;
  getRandomVariation(textGroupId: string, context?: object): string;
}
```

#### 2.3.2 动态文本生成

- 基于上下文的文本组合
- 变量替换和条件文本
- 文本多样性和随机化

### 2.4 用户界面系统

#### 2.4.1 UI组件层次

```
+----------------------------------------+
| 游戏容器                                |
+----------------------------------------+
| +---------------+ +------------------+ |
| | 状态区域       | | 主要内容区域      | |
| +---------------+ +------------------+ |
| | - 生存指标     | | - 位置描述        | |
| | - 资源计数     | | - 事件文本        | |
| | - 效果状态     | | - 交互选项        | |
| +---------------+ +------------------+ |
+----------------------------------------+
| +------------------------------------+ |
| | 命令与控制区域                      | |
| +------------------------------------+ |
| | - 动作按钮                          | |
| | - 快捷指令                          | |
| | - 菜单选项                          | |
| +------------------------------------+ |
+----------------------------------------+
```

#### 2.4.2 响应式设计

- 适应不同屏幕尺寸
- 可访问性考虑
- 键盘导航支持

### 2.5 状态管理

#### 2.5.1 Redux状态结构

```typescript
interface GameState {
  player: PlayerState;
  world: WorldState;
  inventory: InventoryState;
  tech: TechState;
  entities: Record<string, SerializedEntity>;
  ui: UIState;
  gameTime: GameTimeState;
  settings: SettingsState;
}
```

#### 2.5.2 状态更新流程

```
User Action -> Dispatch Action -> Middleware -> Reducer -> 
New State -> UI Update
```

#### 2.5.3 状态持久化

- 定期自动保存
- 手动保存点
- 状态压缩和序列化

### 2.6 事件系统

#### 2.6.1 事件总线

```typescript
class EventBus {
  private listeners: Map<EventType, Set<EventListener>>;
  
  subscribe(type: EventType, listener: EventListener): () => void;
  publish(event: GameEvent): void;
}
```

#### 2.6.2 事件处理流程

- 事件发布
- 事件过滤
- 异步事件处理
- 事件日志记录

## 3. 子系统设计

### 3.1 生存系统

#### 3.1.1 状态系统

```typescript
interface StatusEffect {
  id: string;
  type: StatusEffectType;
  value: number;
  duration: number;
  description: string; // 文字描述
  applyEffect(entity: Entity): void;
  tick(entity: Entity, deltaTime: number): boolean; // 返回是否结束
}

class StatusSystem extends System {
  // 处理所有状态效果，更新持续时间，应用效果
}
```

#### 3.1.2 需求系统

- 饥饿、健康等需求的管理
- 需求消耗和恢复机制
- 需求状态对玩家能力的影响
- 文字描述状态变化

### 3.2 建造系统

#### 3.2.1 建筑放置系统

```typescript
interface BuildingBlueprint {
  id: string;
  name: string;
  description: string;
  requirements: Record<string, number>; // 资源需求
  buildTime: number; // 建造时间
  effects: BuildingEffect[]; // 建筑效果
}

class BuildingSystem extends System {
  canBuild(blueprintId: string): boolean;
  startBuilding(blueprintId: string, location: string): boolean;
  updateConstruction(deltaTime: number): void;
  getBuildingStatus(buildingId: string): string; // 返回描述文本
}
```

#### 3.2.2 建筑交互

- 建筑功能定义
- 文字交互界面
- 建筑状态更新和描述

### 3.3 物品和资源系统

#### 3.3.1 物品管理

```typescript
interface Item {
  id: string;
  type: ItemType;
  name: string;
  description: string;
  stackable: boolean;
  maxStack: number;
  properties: Record<string, any>;
  useDescription: string; // 使用时的文字描述
  use(entity: Entity): void;
}

class InventorySystem extends System {
  addItem(inventory: InventoryComponent, item: Item, quantity: number): boolean;
  removeItem(inventory: InventoryComponent, itemId: string, quantity: number): boolean;
  transferItem(source: InventoryComponent, target: InventoryComponent, itemId: string, quantity: number): boolean;
  getInventoryDescription(inventoryId: string): string[]; // 返回描述文本
}
```

#### 3.3.2 资源传输和管理

- 资源分配和消耗机制
- 资源优先级
- 资源获取和消耗的文字反馈

### 3.4 科技树系统

```typescript
interface Technology {
  id: string;
  name: string;
  description: string;
  cost: Record<string, number>; // 资源代码 -> 数量
  requiredTechnologies: string[];
  unlocks: TechUnlock[];
  researchTime: number;
  flavorText: string; // 研究描述文本
  branchType: TechBranchType;
}

class TechSystem extends System {
  canResearch(techId: string): boolean;
  startResearch(techId: string): boolean;
  updateResearch(deltaTime: number): void;
  isUnlocked(unlockableId: string): boolean;
  getResearchStatus(techId: string): string; // 返回研究状态描述
}
```

### 3.5 自动化系统

#### 3.5.1 自动化节点

```typescript
interface AutomationNode {
  id: string;
  name: string;
  description: string;
  inputs: AutomationInput[];
  outputs: AutomationOutput[];
  processingTime: number;
  statusDescription: string; // 运行状态描述
}

class AutomationSystem extends System {
  processAutomation(deltaTime: number): void;
  getNodeStatus(nodeId: string): string; // 返回节点状态描述
  connectNodes(sourceId: string, targetId: string, resourceType: string): boolean;
}
```

#### 3.5.2 自动生产

- 生产配方系统
- 资源消耗和生产
- 生产描述和状态反馈

### 3.6 Roguelike元素系统

#### 3.6.1 随机生成系统

```typescript
interface GenerationParams {
  seed: number;
  worldSize: { width: number; height: number };
  biomeDistribution: BiomeDistribution;
  resourceDensity: Record<string, number>;
  specialFeatures: SpecialFeature[];
}

class WorldGenerator {
  generateWorld(params: GenerationParams): WorldData;
  generateRegionDescription(regionId: string): string; // 生成区域描述文本
  generateDiscoveryEvent(location: string, playerContext: PlayerContext): DiscoveryEvent;
}
```

#### 3.6.2 持久进度系统

- 游戏间保留的进度数据
- 解锁机制和条件
- 命运点数和消耗
- 成就和解锁描述

## 4. 数据模型

### 4.1 核心数据结构

- **实体数据**：实体的组件组合和属性
- **世界数据**：地形、资源分布、环境属性
- **物品数据**：物品属性、效果、分类
- **配方数据**：资源转换和生产规则
- **科技数据**：研究树结构和解锁内容
- **文本数据**：游戏文本和描述内容

### 4.2 数据存储策略

#### 4.2.1 游戏内数据

- Redux状态中存储活动游戏数据
- 分区存储减少内存占用
- 惰性加载非关键数据

#### 4.2.2 永久存储

- IndexedDB存储本地游戏存档
- 可选云存储(后期实现)
- 数据压缩和冗余备份

## 5. 性能优化

### 5.1 关键性能考虑

- **React渲染性能**：减少不必要的重渲染
- **状态更新效率**：避免过大的状态更新
- **文本生成性能**：优化动态文本生成
- **游戏循环效率**：确保游戏循环不阻塞UI

### 5.2 优化策略

#### 5.2.1 React优化

- 组件记忆化(React.memo, useMemo, useCallback)
- 虚拟列表优化长列表
- 状态规范化和选择器优化

#### 5.2.2 游戏逻辑优化

- 分时执行游戏逻辑
- 批量处理状态更新
- 使用Web Workers处理复杂计算

## 6. 开发流程和工具

### 6.1 开发环境

- **代码管理**：Git + GitHub
- **CI/CD**：GitHub Actions
- **包管理**：npm/yarn
- **代码规范**：ESLint + Prettier
- **文档工具**：TypeDoc

### 6.2 开发流程

- 特性分支开发模式
- 代码审查要求
- 自动化测试集成
- 版本发布流程

### 6.3 调试和测试工具

- Redux DevTools集成
- 游戏内调试模式
- 单元测试和集成测试
- 用户体验测试

## 7. 部署和扩展

### 7.1 部署策略

- 静态网站托管
- 渐进式Web应用(PWA)
- 轻量化资源管理

### 7.2 后期扩展计划

- 多人游戏支持架构
- 模组化系统设计
- 内容扩展框架
- 服务端持久化选项

## 8. 技术风险和缓解措施

| 风险 | 风险级别 | 影响 | 缓解措施 |
|------|----------|------|----------|
| 复杂状态管理性能瓶颈 | 中 | 游戏响应延迟 | 状态分片、选择器优化和中间件优化 |
| 游戏状态膨胀 | 中 | 存档大小增长和加载时间延长 | 数据压缩、差异存储和状态规范化 |
| 文本生成系统复杂度 | 低 | 维护困难和一致性问题 | 模板系统、内容管理工具和自动化测试 |
| 浏览器兼容性 | 低 | 跨浏览器体验不一致 | 特性检测、降级方案和兼容层 |

## 9. 附录

### 9.1 架构演进计划

| 阶段 | 关注重点 | 技术改进 |
|------|----------|----------|
| MVP | 核心功能可行性 | 基础ECS实现、React UI框架 |
| Alpha | 内容丰富度和用户体验 | 优化文本生成、改进状态管理 |
| Beta | 稳定性和游戏平衡 | 性能优化、内容扩展框架 |
| 1.0 | 完整功能集和稳定性 | 精细优化、全面测试 |
| 后续 | 内容扩展和社区功能 | 多人支持、模组框架 |

### 9.2 技术依赖评估

| 依赖 | 用途 | 优势 | 风险 | 替代方案 |
|------|------|------|------|----------|
| React | UI渲染 | 强大组件模型、生态系统 | 状态管理复杂性 | Vue、Svelte |
| Redux | 状态管理 | 可预测状态、调试工具 | 样板代码、复杂性 | MobX、Context API |
| TypeScript | 类型安全 | 开发效率、错误减少 | 构建复杂性 | 纯JavaScript + JSDoc |
| Styled-Components | 样式管理 | 组件封装、主题支持 | 运行时开销 | CSS Modules、Tailwind |
| Vite | 构建工具 | 快速HMR、现代化 | 新技术稳定性 | Webpack、Parcel |

### 9.3 参考资料和标准

- React性能优化指南
- Redux状态管理最佳实践
- ECS架构在文字游戏中的应用
- 游戏状态序列化标准
- TypeScript编码规范 