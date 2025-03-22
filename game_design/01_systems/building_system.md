# 小黑屋建造系统设计

本文档详细描述"小黑屋"游戏的建造系统设计，包括建筑物放置、建筑功能和与其他系统的交互。建造系统是游戏核心玩法的重要组成部分，允许玩家构建和扩展基地，应对生存挑战，并发展自动化生产线。

## 1. 系统概述

### 1.1 设计目标

- 提供直观且灵活的建筑物放置机制
- 支持多种建筑类型和功能
- 实现建筑物之间的互联和交互
- 创造有意义的空间规划决策
- 通过建筑进度和质量赋予成就感
- 支持从简单庇护所到复杂自动化基地的演进

### 1.2 建造系统架构

建造系统包含四个核心子系统：

1. **建筑物放置系统**：处理建筑物的放置、旋转和删除
2. **建筑物功能系统**：管理建筑物的功能和交互
3. **资源与耐久系统**：处理建筑物的资源需求和维护
4. **建筑升级与扩展系统**：支持建筑物的进化和自定义

## 2. 建筑物放置系统

### 2.1 网格系统

```typescript
interface GridSystem {
  cellSize: number; // 单元格大小（像素）
  isOccupied(x: number, y: number): boolean;
  getEntitiesAt(x: number, y: number): Entity[];
  canPlace(blueprint: BuildingBlueprint, x: number, y: number, rotation: number): boolean;
  registerBuilding(building: Entity, cells: GridCell[]): void;
  unregisterBuilding(building: Entity): void;
}
```

- **网格特性**：
  - 各向同性网格（正方形）
  - 基础单元大小：32x32像素
  - 支持多单元格建筑物
  - 网格坐标系与世界坐标系对齐

### 2.2 建筑蓝图

```typescript
interface BuildingBlueprint {
  id: string;
  name: string;
  description: string;
  size: { width: number; height: number };
  category: BuildingCategory;
  buildCosts: ResourceCost[];
  buildTime: number;
  unlockRequirements: UnlockRequirement[];
  gridFootprint: boolean[][]; // 网格占用情况
  anchorPoint: { x: number; y: number }; // 放置锚点
  rotatable: boolean;
  placementRules: PlacementRule[];
  preview: PreviewData;
}
```

- **蓝图类型**：
  - 基础建筑（工作台、存储等）
  - 生产建筑（熔炉、组装机等）
  - 基础设施（传送带、电力等）
  - 自动化组件（采矿机、自动化臂等）
  - 防御建筑（墙壁、陷阱等）
  - 舒适建筑（床、装饰等）
  - 特殊建筑（研究站、奥术装置等）

### 2.3 放置规则

```typescript
interface PlacementRule {
  type: PlacementRuleType;
  parameters: any;
  check(position: Vector2, grid: GridSystem, entities: Entity[]): boolean;
  getValidationMessage(): string;
}

enum PlacementRuleType {
  MustBeOnTerrain,
  MustBeConnectedTo,
  MustBeAdjacentTo,
  MustBeIndoors,
  CannotBeNear,
  RequiresFoundation,
  RequiresPower,
  MaximumDistance
}
```

- **放置约束示例**：
  - 必须建在特定地形上
  - 必须连接到特定建筑物
  - 必须在室内/室外
  - 必须有电力连接
  - 最大距离限制

### 2.4 建造过程

```typescript
interface BuildingConstructionComponent extends Component {
  blueprint: BuildingBlueprint;
  progress: number; // 0-1
  totalWorkRequired: number;
  resourcesProvided: ResourceAmount[];
  workers: Entity[];
  startTime: number;
  estimatedCompletionTime: number;
}

class ConstructionSystem extends System {
  update(entities: Entity[], deltaTime: number): void {
    // 更新建造进度
    // 检查资源和工人
    // 完成建造
  }
}
```

- **建造流程**：
  1. 选择建筑蓝图
  2. 预览放置（显示有效性）
  3. 确认放置（消耗资源创建施工现场）
  4. 建造进行（自动或需要工作）
  5. 完成建造（转变为功能性建筑）

- **施工阶段视觉表现**：
  - 地基标记
  - 框架搭建
  - 外部完成
  - 内部完成

## 3. 建筑物功能系统

### 3.1 建筑物组件

```typescript
interface BuildingComponent extends Component {
  buildingId: string;
  category: BuildingCategory;
  footprint: GridCell[];
  health: number;
  maxHealth: number;
  active: boolean;
  powerConsumption: number;
  powerProduction: number;
  interactionPoints: InteractionPoint[];
  storageAccess?: StorageAccessComponent;
  workstationAccess?: WorkstationAccessComponent;
}
```

- **建筑物状态**：
  - 正常/激活
  - 受损
  - 无电力
  - 无资源
  - 闲置
  - 工作中

### 3.2 建筑物类型与功能

#### 3.2.1 存储建筑

```typescript
interface StorageBuildingComponent extends Component {
  capacity: number; // 总容量
  filters: StorageFilter[]; // 物品过滤器
  priorityLevel: number; // 优先级
  currentItems: StoredItem[];
  inputEnabled: boolean;
  outputEnabled: boolean;
}

interface StorageFilter {
  itemTypes: string[]; // 允许的物品类型
  maxAmount: number; // 最大存储量
}
```

- **存储功能**：
  - 物品和资源存储
  - 存储优先级系统
  - 过滤和分类
  - 批量存取

#### 3.2.2 工作站建筑

```typescript
interface WorkstationComponent extends Component {
  recipes: Recipe[]; // 可用配方
  currentRecipe: Recipe | null;
  progress: number; // 0-1
  efficiency: number; // 效率倍数
  inputInventory: Inventory;
  outputInventory: Inventory;
  workPositions: Vector2[];
}

interface Recipe {
  id: string;
  inputs: ResourceAmount[];
  outputs: ResourceAmount[];
  processingTime: number;
  requiredSkill?: SkillRequirement;
}
```

- **工作站功能**：
  - 资源转换和处理
  - 工具和装备制作
  - 研究和开发
  - 食品加工

#### 3.2.3 传输建筑

```typescript
interface ConveyorComponent extends Component {
  direction: Direction;
  speed: number; // 传输速度
  capacity: number; // 最大容纳物品数
  currentItems: ConveyorItem[];
  inputConnections: string[]; // 输入连接的实体ID
  outputConnections: string[]; // 输出连接的实体ID
}

interface ConveyorItem {
  item: Item;
  position: number; // 0-1, 在传送带上的位置
}
```

- **传输功能**：
  - 物品传送
  - 资源分配
  - 过滤和分拣
  - 缓冲和合并

#### 3.2.4 发电建筑

```typescript
interface PowerGeneratorComponent extends Component {
  outputRate: number; // 每秒产生的能量
  fuelConsumption: ResourceConsumptionRate;
  currentFuel: number;
  maxFuel: number;
  efficiency: number; // 效率倍数
  startupTime: number; // 启动所需时间
  shutdownTime: number; // 关闭所需时间
}
```

- **发电类型**：
  - 基础发电机（木材/煤炭）
  - 太阳能电池板
  - 风力发电机
  - 水力发电
  - 高级发电机（奇术能量）

#### 3.2.5 自动化建筑

```typescript
interface AutomationComponent extends Component {
  range: number; // 操作范围
  cycleTime: number; // 操作周期
  operations: Operation[];
  targetedEntities: string[]; // 目标实体IDs
  currentOperation: Operation | null;
  progress: number; // 0-1
}

interface Operation {
  type: OperationType; // 挖掘、收集、建造等
  parameters: Record<string, any>;
}
```

- **自动化功能**：
  - 资源采集
  - 物品转移
  - 自动建造
  - 生产线操作
  - 环境控制

#### 3.2.6 防御建筑

```typescript
interface DefenseComponent extends Component {
  damage: number;
  range: number;
  attackRate: number; // 攻击速率
  targetingPriority: TargetingPriority;
  lastAttackTime: number;
  currentTarget: string | null; // 目标实体ID
}
```

- **防御功能**：
  - 主动防御（攻击敌人）
  - 被动防御（阻挡敌人）
  - 陷阱和地雷
  - 报警系统

#### 3.2.7 舒适建筑

```typescript
interface ComfortBuildingComponent extends Component {
  comfortValue: number;
  range: number; // 效果范围
  affectedStats: ComfortEffect[];
}

interface ComfortEffect {
  stat: StatType;
  modifier: number;
}
```

- **舒适功能**：
  - 休息和恢复
  - 理智恢复
  - 环境美化
  - 技能练习

### 3.3 建筑互动接口

```typescript
interface InteractionPoint {
  position: Vector2; // 相对于建筑物的位置
  type: InteractionType;
  uiComponent: string; // 交互UI组件ID
  allowedActions: string[]; // 允许的操作
}

enum InteractionType {
  Storage,
  Crafting,
  Research,
  Power,
  Control,
  Maintenance
}
```

- **交互模式**：
  - 菜单交互（配置和控制）
  - 直接交互（快速操作）
  - 自动交互（传感器触发）

## 4. 资源与耐久系统

### 4.1 建筑资源需求

```typescript
interface BuildingResourceRequirement {
  buildingId: string;
  initialCost: ResourceCost[]; // 初始建造成本
  maintenanceCost: ResourceCost[]; // 维护成本
  operationalCost: ResourceCost[]; // 运行成本
  upgradesCost: Record<string, ResourceCost[]>; // 升级成本
}

interface ResourceCost {
  resourceType: string;
  amount: number;
}
```

- **资源消耗形式**：
  - 一次性建造成本
  - 周期性维护成本
  - 运行时消耗（燃料、电力等）
  - 升级和扩展成本

### 4.2 建筑耐久系统

```typescript
interface DurabilityComponent extends Component {
  currentDurability: number;
  maxDurability: number;
  decayRate: number; // 自然衰减速率
  damageSources: DamageResistance[]; // 对不同伤害类型的抵抗
  condition: BuildingCondition; // 基于耐久性的状态
  lastMaintenanceTime: number;
}

enum BuildingCondition {
  Perfect,
  Good,
  Worn,
  Damaged,
  Critical,
  Collapsed
}
```

- **影响耐久的因素**：
  - 自然衰减
  - 环境损害（天气、灾害）
  - 敌人攻击
  - 使用频率
  - 维护质量

### 4.3 维护和修复

```typescript
interface MaintenanceAction {
  buildingId: string;
  resourceCost: ResourceCost[];
  timeRequired: number;
  skillRequirement?: SkillRequirement;
  durabilityRestored: number;
}

class MaintenanceSystem extends System {
  performMaintenance(building: Entity, resources: ResourceAmount[]): MaintenanceResult;
  calculateDecay(entities: Entity[], deltaTime: number): void;
  checkCriticalConditions(entities: Entity[]): void;
}
```

- **维护机制**：
  - 定期维护需求
  - 资源消耗维护
  - 维护专业化
  - 自动化维护选项

## 5. 建筑升级与扩展系统

### 5.1 建筑等级

```typescript
interface BuildingTierComponent extends Component {
  currentTier: number;
  maxTier: number;
  tierBonuses: Record<number, TierBonus[]>;
  upgradeProgress: number; // 0-1
  unlockRequirements: Record<number, UnlockRequirement[]>;
}

interface TierBonus {
  stat: BuildingStatType;
  value: number;
}
```

- **升级效果**：
  - 增加容量和效率
  - 降低资源消耗
  - 新增功能解锁
  - 外观变化
  - 新互动选项

### 5.2 建筑模块系统

```typescript
interface ModularBuildingComponent extends Component {
  baseStructure: BuildingComponent;
  modules: Module[];
  moduleSlots: ModuleSlot[];
}

interface Module {
  id: string;
  type: ModuleType;
  level: number;
  effects: ModuleEffect[];
  powerConsumption: number;
}

interface ModuleSlot {
  type: ModuleType;
  position: Vector2;
  currentModule: string | null; // 模块ID
}
```

- **模块类型**：
  - 效率模块
  - 容量模块
  - 速度模块
  - 节能模块
  - 特殊功能模块

### 5.3 建筑自定义

```typescript
interface BuildingCustomizationComponent extends Component {
  colorScheme: ColorScheme;
  decorations: Decoration[];
  nameTag: string;
  priorityLevel: number;
}

interface Decoration {
  type: DecorationType;
  position: Vector2;
  rotation: number;
  scale: number;
  color: string;
}
```

- **自定义选项**：
  - 颜色方案
  - 装饰物
  - 命名
  - 控制逻辑
  - 优先级设置

## 6. 建筑连接系统

### 6.1 电力网络

```typescript
interface PowerNetworkComponent extends Component {
  networkId: string;
  connectedBuildings: string[]; // 建筑物IDs
  totalProduction: number;
  totalConsumption: number;
  powerReserve: number;
  maxPowerReserve: number;
}

interface PowerConnectionComponent extends Component {
  connectionPoints: PowerConnectionPoint[];
  connectedTo: string[]; // 相连的电力组件IDs
  transferRate: number;
}
```

- **电力机制**：
  - 电力生产和消耗
  - 电池储能
  - 电力优先级分配
  - 过载和断电效果

### 6.2 物流网络

```typescript
interface LogisticsNetworkComponent extends Component {
  networkId: string;
  nodes: LogisticsNode[];
  routes: LogisticsRoute[];
  inventorySummary: Record<string, number>; // 物品ID -> 数量
}

interface LogisticsNode {
  buildingId: string;
  type: LogisticsNodeType; // 提供者、请求者、被动
  itemFilters: LogisticsItemFilter[];
}
```

- **物流特性**：
  - 物品传输路线
  - 优先级分配
  - 智能请求系统
  - 物流机器人

### 6.3 管道系统

```typescript
interface PipeNetworkComponent extends Component {
  networkId: string;
  fluidType: string | null; // 流体类型
  totalCapacity: number;
  currentAmount: number;
  flowRate: number; // 流动速率
  pressure: number; // 压力
}

interface PipeConnectionComponent extends Component {
  connectionPoints: PipeConnectionPoint[];
  connectedTo: string[]; // 相连的管道组件IDs
  flowCapacity: number;
}
```

- **流体处理**：
  - 液体和气体传输
  - 压力和流速
  - 储罐和缓冲
  - 混合和分离

## 7. 建筑交互效果

### 7.1 环境影响

```typescript
interface EnvironmentalEffectComponent extends Component {
  affectedArea: Shape;
  effects: EnvironmentalEffect[];
  intensityFalloff: FalloffType;
  pulseFrequency?: number; // 脉冲效果
}

interface EnvironmentalEffect {
  type: EnvironmentalEffectType;
  intensity: number;
  duration: number; // -1表示持续存在
}
```

- **环境效果类型**：
  - 温度变化
  - 光照和阴影
  - 噪音和振动
  - 污染和净化
  - 地形改变
  - 异常现象（克苏鲁）

### 7.2 建筑光照系统

```typescript
interface LightSourceComponent extends Component {
  color: Color;
  intensity: number;
  radius: number;
  flickering: boolean;
  flickerParameters?: FlickerParameters;
  castShadows: boolean;
}
```

- **光照类型**：
  - 工作灯
  - 环境光
  - 警示灯
  - 信号灯
  - 装饰灯

### 7.3 建筑声音系统

```typescript
interface SoundEmitterComponent extends Component {
  soundProfile: SoundProfile;
  volume: number;
  radius: number;
  playbackState: PlaybackState;
  schedule?: SoundSchedule; // 定时播放
}
```

- **声音类型**：
  - 机械运转
  - 警报和通知
  - 环境氛围
  - 互动反馈

## 8. MVP实现计划

### 8.1 MVP范围

最小可行产品阶段将实现：

1. **基础放置系统**
   - 网格放置机制
   - 简单的放置规则
   - 基础建造过程

2. **核心建筑类型**
   - 存储建筑（箱子、架子）
   - 基础工作站（工作台、熔炉）
   - 简单防御（墙壁、门）
   - 基础舒适建筑（床、火堆）

3. **简化功能系统**
   - 建筑物状态和交互
   - 基础资源消耗
   - 简单的电力系统

### 8.2 后期扩展计划

MVP之后将按优先级实现：

1. **高级建筑类型**
   - 自动化建筑
   - 高级工作站
   - 复杂防御系统
   - 特殊用途建筑

2. **完整连接系统**
   - 复杂电力网络
   - 物流自动化
   - 流体处理系统

3. **建筑自定义和升级**
   - 建筑等级系统
   - 模块化扩展
   - 外观自定义

4. **环境交互增强**
   - 复杂环境效果
   - 高级光照系统
   - 建筑物状态可视化

## 9. 界面设计

### 9.1 建造模式界面

```
+-----------------------------------+
| 建造目录        资源信息         |
| [分类1] [分类2]  木材: 24        |
| [分类3] [分类4]  石头: 15        |
+-----------------------------------+
|                                   |
|     【建筑预览和放置区域】        |
|                                   |
+-----------------------------------+
| 名称: 工作台    需求: 木材x10    |
| 描述: 基础工作站 可进行简单制造   |
+-----------------------------------+
```

- 建筑物分类和选择
- 资源需求显示
- 放置有效性反馈
- 建筑信息和提示

### 9.2 建筑管理界面

```
+-----------------------------------+
| 工作台              [配置] [拆除] |
+-----------------------------------+
| 状态: 工作中       效率: 100%    |
| 耐久: 85/100       电力: 已连接  |
+-----------------------------------+
| [制作配方]   [升级]   [维护]     |
+-----------------------------------+
| 物品栏:                          |
| [槽1] [槽2] [槽3] [槽4]          |
+-----------------------------------+
```

- 建筑状态监控
- 功能控制和配置
- 资源输入输出管理
- 升级和维护选项

### 9.3 建筑网络界面

```
+-----------------------------------+
| 电力网络             总览/详细   |
+-----------------------------------+
| 发电: 250kW       消耗: 180kW    |
| 储能: 500kW       余量: 70%      |
+-----------------------------------+
| 发电设备:                        |
| 发电机1: 150kW                   |
| 太阳能板: 100kW                  |
+-----------------------------------+
| 消耗设备:                        |
| 工作站组: 90kW                   |
| 防御系统: 50kW                   |
| 生活设施: 40kW                   |
+-----------------------------------+
```

- 网络连接状态
- 资源流向可视化
- 问题诊断
- 优先级配置

## 10. 与其他系统的集成

### 10.1 与生存系统

- 建筑提供生存需求解决方案
- 环境危害防护
- 生命支持系统

### 10.2 与科技系统

- 科技解锁新建筑类型
- 建筑升级需要研究
- 实验设施支持研究

### 10.3 与自动化系统

- 建筑物作为自动化节点
- 自动化路线和网络
- 智能控制系统

### 10.4 与Roguelike元素

- 建筑保留机制
- 随机建筑发现
- 建筑蓝图系统

## 附录：数据表

### A. 基础建筑示例

| 建筑 | 尺寸 | 主要功能 | 资源需求 | 解锁条件 |
|------|------|----------|----------|----------|
| 工作台 | 2x2 | 基础制造 | 木材x10 | 初始解锁 |
| 存储箱 | 1x1 | 物品存储 | 木材x5 | 初始解锁 |
| 熔炉 | 2x2 | 金属冶炼 | 石头x20, 木材x5 | 初始解锁 |
| 简易床 | 2x1 | 休息恢复 | 木材x15, 织物x5 | 初始解锁 |
| 研究台 | 3x2 | 技术研究 | 木材x15, 金属x5 | 木工技术 |
| 发电机 | 2x2 | 电力供应 | 金属x15, 组件x5 | 基础电力 |
| 自动采矿机 | 3x3 | 资源采集 | 金属x25, 组件x10 | 自动化技术 |

### B. 建筑等级示例

| 建筑 | 等级 | 升级效果 | 升级需求 |
|------|------|----------|----------|
| 工作台 | 1 | 基础版本 | - |
| 工作台 | 2 | 效率+25%, 新配方 | 金属x15, 组件x5 |
| 工作台 | 3 | 效率+50%, 自动化选项 | 高级组件x10, 电路x5 |
| 存储箱 | 1 | 容量30格 | - |
| 存储箱 | 2 | 容量50格, 分类功能 | 金属x10, 木材x20 |
| 存储箱 | 3 | 容量80格, 自动整理 | 高级组件x5, 电路x5 | 