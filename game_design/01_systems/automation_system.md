# 小黑屋自动化系统设计

本文档详细描述"小黑屋"游戏的自动化系统设计，包括自动化组件、逻辑控制、物流系统和能源网络。自动化系统是游戏中期到后期的核心玩法，为玩家提供从手工生产到自动化工厂的进阶路径，减轻重复劳动，应对更复杂的挑战。

## 1. 系统概述

### 1.1 设计目标

- 提供渐进式的自动化解决方案，从简单辅助到完全自动化
- 创造有意义的规划和优化挑战
- 支持多种自动化风格和策略
- 确保自动化系统直观可理解且视觉上令人满意
- 平衡自动化与手工操作，避免完全消除玩家参与
- 创造新的游戏深度和复杂性，而非简单消除挑战

### 1.2 自动化系统架构

自动化系统包含五个核心子系统：

1. **自动化组件系统**：处理各类自动化设备的功能和互动
2. **物流网络系统**：管理资源的传输和分配
3. **能源网络系统**：处理能源生产、传输和消耗
4. **控制逻辑系统**：控制自动化行为和条件响应
5. **信号系统**：处理组件间的通信和状态传递

## 2. 自动化组件系统

### 2.1 组件基础结构

```typescript
interface AutomationComponent extends BuildingComponent {
  automationType: AutomationType;
  operationalStatus: OperationalStatus;
  energyRequirement: EnergyRequirement;
  automationTier: AutomationTier;
  controlInputs: ControlInput[];
  controlOutputs: ControlOutput[];
  updateInterval: number; // 更新频率(毫秒)
  
  initialize(): void;
  update(deltaTime: number): void;
  activate(): boolean;
  deactivate(): boolean;
  getStatus(): ComponentStatus;
}

enum AutomationType {
  Extractor, // 资源提取
  Crafter, // 物品制作
  Transporter, // 物品运输
  Storage, // 存储
  Generator, // 能源生产
  Processor, // 资源处理
  Controller, // 控制设备
  Sensor // 传感设备
}

enum AutomationTier {
  Basic = 1,
  Intermediate = 2,
  Advanced = 3,
  Expert = 4,
  Quantum = 5
}
```

### 2.2 主要自动化组件类型

#### 2.2.1 资源提取器

```typescript
interface Extractor extends AutomationComponent {
  resourceType: string;
  extractionRate: number; // 单位时间内提取量
  extractionRange: number; // 作用范围
  efficiencyModifiers: Record<string, number>; // 效率修改因素
  storage: ItemStorage; // 内部存储
  
  extract(deltaTime: number): number;
  canExtract(): boolean;
}
```

- **组件示例**：
  - 自动伐木机（Tier 1）：自动砍伐范围内的树木
  - 矿物提取器（Tier 2）：从矿脉中提取矿物
  - 高级收割机（Tier 3）：自动收获农作物
  - 水泵系统（Tier 2）：从水源抽取水
  - 量子采集器（Tier 5）：从"现实褶皱"中采集异常资源

#### 2.2.2 制造器

```typescript
interface Crafter extends AutomationComponent {
  recipes: Recipe[]; // 可用配方
  currentRecipe: Recipe | null; // 当前选择的配方
  craftingProgress: number; // 制作进度(0-1)
  craftingSpeed: number; // 制作速度倍数
  inputStorage: ItemStorage; // 输入存储
  outputStorage: ItemStorage; // 输出存储
  qualityModifiers: Record<string, number>; // 质量修改因素
  
  setCraftingRecipe(recipeId: string): boolean;
  craft(deltaTime: number): boolean;
  canCraft(): boolean;
}
```

- **组件示例**：
  - 自动工作台（Tier 1）：按配方自动制作简单物品
  - 装配机（Tier 2）：制作机械零件和复杂物品
  - 3D打印机（Tier 3）：制作高精度零件
  - 分子重组器（Tier 4）：创建高级材料
  - 现实编织器（Tier 5）：制作异常物品

#### 2.2.3 运输器

```typescript
interface Transporter extends AutomationComponent {
  transportType: TransportType;
  capacity: number; // 运输容量
  speed: number; // 运输速度
  filters: ItemFilter[]; // 物品过滤器
  sourcePriority: PriorityLevel; // 提取优先级
  targetPriority: PriorityLevel; // 放置优先级
  
  connectSource(sourceId: string): boolean;
  connectTarget(targetId: string): boolean;
  transport(deltaTime: number): number;
}

enum TransportType {
  Conveyor, // 传送带
  Pipe, // 管道
  Robotic, // 机器人
  Teleportation // 传送
}
```

- **组件示例**：
  - 基础传送带（Tier 1）：传输固体物品
  - 过滤传送带（Tier 2）：可过滤物品类型
  - 高速传送带（Tier 3）：传输速度更快
  - 液体管道（Tier 2）：传输液体
  - 物流机器人（Tier 4）：自由移动传输物品
  - 量子传送器（Tier 5）：瞬间传输物品

#### 2.2.4 存储器

```typescript
interface AutomatedStorage extends AutomationComponent {
  capacity: number; // 存储容量
  storedItems: Record<string, number>; // 物品ID -> 数量
  storagePriorities: Record<string, number>; // 物品ID -> 优先级
  filters: ItemFilter[]; // 物品过滤器
  outputMode: OutputMode; // 输出模式
  
  store(itemId: string, amount: number): number;
  retrieve(itemId: string, amount: number): number;
  getPriority(itemId: string): number;
  getAvailableSpace(): number;
}

enum OutputMode {
  FirstInFirstOut,
  LastInFirstOut,
  HighestPriorityFirst,
  LowestFirst,
  EqualDistribution
}
```

- **组件示例**：
  - 自动存储箱（Tier 1）：基础自动存储
  - 分类存储器（Tier 2）：按类型存储不同物品
  - 压缩存储器（Tier 3）：大容量存储
  - 智能仓库（Tier 4）：高级过滤和优先级
  - 量子存储阵列（Tier 5）：几乎无限存储

#### 2.2.5 能源生成器

```typescript
interface EnergyGenerator extends AutomationComponent {
  energyType: EnergyType;
  outputRate: number; // 能源生产率
  fuelType?: string[]; // 燃料类型
  fuelEfficiency: number; // 燃料效率
  currentFuel: number; // 当前燃料量
  maxFuel: number; // 最大燃料容量
  
  generateEnergy(deltaTime: number): number;
  addFuel(fuelId: string, amount: number): number;
  getFuelBurnTime(fuelId: string): number;
}

enum EnergyType {
  Mechanical,
  Electrical,
  Thermal,
  Quantum,
  Arcane
}
```

- **组件示例**：
  - 小型发电机（Tier 1）：燃烧基础燃料
  - 风力涡轮机（Tier 2）：免费但不稳定发电
  - 高效发电站（Tier 3）：高效燃料发电
  - 核反应堆（Tier 4）：高产出但有风险
  - 异常能源提取器（Tier 5）：利用异常能量

### 2.3 自动化组件交互

```typescript
interface ComponentConnection {
  sourceId: string; // 源组件ID
  targetId: string; // 目标组件ID
  connectionType: ConnectionType; // 连接类型
  transferRate: number; // 传输速率
  filters: Filter[]; // 传输过滤器
  isEnabled: boolean; // 是否启用
  
  transfer(deltaTime: number): TransferResult;
  enableConnection(): void;
  disableConnection(): void;
}

enum ConnectionType {
  ItemTransfer, // 物品传输
  EnergyTransfer, // 能源传输
  FluidTransfer, // 液体传输
  SignalTransfer, // 信号传输
  HybridTransfer // 混合传输
}
```

- **交互规则**：
  - 组件必须连接才能传输资源或信号
  - 不同类型的组件有兼容性限制
  - 传输速率受组件等级和连接类型影响
  - 过滤器可限制传输内容
  - 信号可控制连接的启用/禁用

## 3. 物流网络系统

### 3.1 物流网络结构

```typescript
interface LogisticsNetwork {
  id: string;
  nodes: LogisticsNode[]; // 网络节点
  connections: LogisticsConnection[]; // 节点间连接
  networkType: LogisticsNetworkType; // 网络类型
  capacity: number; // 总容量
  throughput: number; // 总吞吐量
  
  addNode(node: LogisticsNode): boolean;
  removeNode(nodeId: string): boolean;
  createConnection(sourceId: string, targetId: string): LogisticsConnection;
  findPath(sourceId: string, targetId: string): LogisticsPath | null;
  getNetworkLoad(): number; // 0-1, 当前负载
}

interface LogisticsNode {
  id: string;
  position: Vector2;
  connections: string[]; // 连接的节点IDs
  storageCapacity: number; // 节点存储容量
  inputCapacity: number; // 输入容量/秒
  outputCapacity: number; // 输出容量/秒
  nodeType: LogisticsNodeType; // 节点类型
}
```

- **网络类型**：
  - 基础物流网（物品传送）
  - 流体网络（液体传输）
  - 能源网络（能源传输）
  - 信号网络（信号传输）
  - 混合网络（多功能）

### 3.2 路径寻找和优化

```typescript
interface LogisticsPathfinder {
  findShortestPath(sourceId: string, targetId: string): LogisticsPath;
  findMostEfficientPath(sourceId: string, targetId: string): LogisticsPath;
  findHighestCapacityPath(sourceId: string, targetId: string): LogisticsPath;
  optimizeNetwork(networkId: string): OptimizationResult;
  getBottlenecks(networkId: string): Bottleneck[];
}

interface LogisticsPath {
  nodes: string[]; // 路径上的节点IDs
  length: number; // 路径长度
  capacity: number; // 最小容量(瓶颈)
  efficiency: number; // 路径效率
}
```

- **物流优化算法**：
  - 最短路径算法（减少延迟）
  - 最大容量算法（提高吞吐量）
  - 负载均衡算法（防止堵塞）
  - 优先级路由（处理重要资源）

### 3.3 物流管理界面

```
+-------------------------------------------+
| 物流网络: 主网络 #1     负载: 78%        |
+-------------------------------------------+
| 状态: [=============-------] 节点: 24     |
+-------------------------------------------+
| 瓶颈警告:                                 |
| - 高速传送带B12 -> B13 (98% 负载)         |
| - 中央存储器S03 (92% 容量)                |
+-------------------------------------------+
| 资源流量:                                 |
| 铁矿石: 240/分钟 ↑                        |
| 铜矿石: 180/分钟 ↑                        |
| 钢板: 80/分钟 ↓                           |
+-------------------------------------------+
| 选项: [优化网络] [分割网络] [设置优先级]   |
+-------------------------------------------+
```

- **界面功能**：
  - 网络状态概览
  - 瓶颈和警告显示
  - 资源流量统计
  - 网络优化工具
  - 节点连接可视化

## 4. 能源网络系统

### 4.1 能源系统基础

```typescript
interface EnergySystem {
  networks: EnergyNetwork[];
  generators: EnergyGenerator[];
  consumers: EnergyConsumer[];
  storage: EnergyStorage[];
  
  updateEnergyFlow(deltaTime: number): void;
  createNetwork(): EnergyNetwork;
  mergeNetworks(networkIds: string[]): EnergyNetwork;
  splitNetwork(networkId: string, nodeIds: string[]): EnergyNetwork[];
}

interface EnergyNetwork {
  id: string;
  nodes: EnergyNode[];
  connections: EnergyConnection[];
  energyType: EnergyType;
  currentProduction: number; // 当前产出/秒
  currentConsumption: number; // 当前消耗/秒
  storedEnergy: number; // 存储的能量
  maxStorage: number; // 最大存储量
  
  distributeEnergy(deltaTime: number): DistributionResult;
  addNode(node: EnergyNode): boolean;
  calculateEfficiency(): number; // 0-1, 网络效率
}
```

- **能源类型**：
  - 机械能（基础机械，低效但简单）
  - 电能（主要能源类型，通用性强）
  - 热能（特殊用途，如冶炼和加工）
  - 量子能（高级能源，高效但复杂）
  - 奥术能（异常能源，强大但有风险）

### 4.2 能源生产和消耗

```typescript
interface EnergyProducer {
  energyType: EnergyType;
  baseProductionRate: number; // 基础产出率/秒
  currentProductionRate: number; // 当前产出率
  efficiency: number; // 效率(0-1)
  operationalStatus: OperationalStatus;
  
  produceEnergy(deltaTime: number): number;
  getMaxProduction(): number;
  setOutputLevel(level: number): void; // 0-1
}

interface EnergyConsumer {
  energyType: EnergyType;
  baseConsumptionRate: number; // 基础消耗率/秒
  currentConsumptionRate: number; // 当前消耗率
  priorityLevel: number; // 优先级(0-100)
  requiredConsumptionLevel: number; // 最低需求比例
  
  consumeEnergy(amount: number): number;
  handleEnergyShortage(availableRatio: number): void;
}
```

- **能源分配算法**：
  - 优先级分配（优先保证高优先级设备）
  - 比例分配（按需求比例分配）
  - 平均分配（均匀分配可用能源）
  - 智能调整（根据设备重要性动态调整）

### 4.3 能源存储和管理

```typescript
interface EnergyStorage {
  energyType: EnergyType;
  capacity: number; // 总容量
  currentEnergy: number; // 当前存储量
  maxInputRate: number; // 最大输入率/秒
  maxOutputRate: number; // 最大输出率/秒
  efficiency: number; // 存储效率(0-1)
  
  storeEnergy(amount: number): number;
  retrieveEnergy(amount: number): number;
  getAvailableCapacity(): number;
}
```

- **存储组件示例**：
  - 基础电池（Tier 1）：小容量基础存储
  - 高容量电池组（Tier 2）：中等容量存储
  - 能量核心（Tier 3）：大容量高效存储
  - 量子电容器（Tier 4）：超大容量存储
  - 奥术能量池（Tier 5）：异常能源存储

### 4.4 能源界面

```
+-------------------------------------------+
| 能源网络: 主电网      状态: 供大于求      |
+-------------------------------------------+
| 产出: 1250kW  消耗: 980kW  储存: 65%      |
+-------------------------------------------+
| 产出来源:                                 |
| - 高效发电站: 600kW                       |
| - 太阳能阵列: 450kW                       |
| - 风力涡轮: 200kW (不稳定)                |
+-------------------------------------------+
| 主要消耗:                                 |
| - 自动化设施: 480kW                       |
| - 环境控制: 320kW                         |
| - 防御系统: 180kW                         |
+-------------------------------------------+
| 选项: [调整优先级] [能源图表] [自动平衡]   |
+-------------------------------------------+
```

- **界面功能**：
  - 能源平衡概览
  - 生产和消耗明细
  - 储能状态显示
  - 效率和损失统计
  - 配置和优化选项

## 5. 控制逻辑系统

### 5.1 基础控制结构

```typescript
interface ControlSystem {
  controllers: Controller[];
  signals: Signal[];
  conditions: Condition[];
  actions: Action[];
  
  processControlCycle(deltaTime: number): void;
  registerController(controller: Controller): void;
  createSignalConnection(sourceId: string, targetId: string): void;
}

interface Controller extends AutomationComponent {
  controlMode: ControlMode;
  inputs: ControlInput[];
  outputs: ControlOutput[];
  conditions: Condition[];
  actions: Action[];
  
  processInputs(): void;
  evaluateConditions(): boolean;
  executeActions(): void;
}

enum ControlMode {
  Sequential, // 顺序执行
  Conditional, // 条件执行
  Threshold, // 阈值触发
  Timer, // 定时执行
  StateBasedRules // 基于状态规则
}
```

- **控制器类型**：
  - 基础开关（Tier 1）：简单开/关控制
  - 计时器（Tier 1）：基于时间的控制
  - 资源监视器（Tier 2）：基于资源数量的控制
  - 逻辑控制器（Tier 3）：复杂条件逻辑
  - 网络协调器（Tier 4）：管理整个网络
  - 智能控制核心（Tier 5）：自主优化的控制系统

### 5.2 条件和动作

```typescript
interface Condition {
  id: string;
  type: ConditionType;
  parameters: Record<string, any>;
  threshold: number;
  compareOperator: CompareOperator;
  logicOperator?: LogicOperator; // 与其他条件的逻辑关系
  
  evaluate(): boolean;
  getDescription(): string;
}

interface Action {
  id: string;
  type: ActionType;
  targets: string[]; // 目标组件IDs
  parameters: Record<string, any>;
  executionDelay: number; // 延迟执行时间
  
  execute(): ActionResult;
  getDescription(): string;
}

enum ConditionType {
  ItemCount, // 物品数量
  EnergyLevel, // 能源水平
  TimePassed, // 时间经过
  SignalValue, // 信号值
  SystemState, // 系统状态
  PlayerProximity, // 玩家接近
  EnvironmentalFactor // 环境因素
}

enum ActionType {
  TogglePower, // 开关电源
  SetRecipe, // 设置配方
  AdjustRate, // 调整速率
  TransferItems, // 传输物品
  SendSignal, // 发送信号
  ActivateSystem, // 激活系统
  DeactivateSystem // 停用系统
}
```

- **条件示例**：
  - "铁矿石 > 500"
  - "能源水平 < 20%"
  - "时间 > 300秒"
  - "工作站空闲 = 真"
  - "缺乏资源 = 真"

- **动作示例**：
  - "激活采矿设备A1"
  - "停用高耗能设备"
  - "将配方设为'钢板'"
  - "传输所有铁矿石到熔炉"
  - "设置优先级为高"

### 5.3 自动化编程界面

```
+-------------------------------------------+
| 控制器: 资源管理系统 #3                   |
+-------------------------------------------+
| 触发条件:                                |
| ✓ IF [铁矿石] < [100] THEN               |
| ✓ AND [能源水平] > [50%] THEN            |
| □ OR [铜矿石] < [50] THEN                |
+-------------------------------------------+
| 执行动作:                                |
| 1. [激活] -> [铁矿采集器]                 |
| 2. [设置优先级:高] -> [矿石精炼]          |
| 3. [等待15秒]                           |
| 4. [检查条件] -> [铁矿石 > 500]           |
+-------------------------------------------+
| 动作结果: [IF_TRUE -> 停止 | IF_FALSE -> 重复] |
+-------------------------------------------+
| [添加条件] [添加动作] [保存] [测试]        |
+-------------------------------------------+
```

- **界面功能**：
  - 可视化条件编辑
  - 行动序列定义
  - 逻辑运算符支持
  - 时序控制选项
  - 测试和模拟功能

## 6. 信号系统

### 6.1 信号类型和传输

```typescript
interface Signal {
  id: string;
  type: SignalType;
  value: number | boolean | string;
  source: string; // 源组件ID
  targets: string[]; // 目标组件IDs
  priority: number; // 优先级
  
  transmit(): TransmissionResult;
  updateValue(newValue: number | boolean | string): void;
}

enum SignalType {
  Digital, // 布尔值(开/关)
  Analog, // 数值(0-100%)
  Complex, // 复合数据
  Pulse, // 脉冲信号
  NetworkState // 网络状态信号
}
```

- **信号用途**：
  - 控制设备开关
  - 传递资源水平信息
  - 协调多设备动作
  - 触发特定条件响应
  - 网络状态监控

### 6.2 信号处理组件

```typescript
interface SignalProcessor extends AutomationComponent {
  inputSignals: Signal[];
  outputSignals: Signal[];
  processingFunction: ProcessingFunctionType;
  processingParameters: Record<string, any>;
  
  processSignals(): Signal[];
  configureProcessor(config: ProcessorConfig): void;
}

enum ProcessingFunctionType {
  Filter, // 过滤信号
  Amplify, // 放大信号
  Combine, // 组合多信号
  Threshold, // 阈值检测
  Counter, // 计数器
  Timer, // 定时器
  LogicGate // 逻辑门
}
```

- **信号处理器示例**：
  - 信号分配器（Tier 2）：将一个信号分发到多目标
  - 逻辑组合器（Tier 3）：基于多输入执行逻辑运算
  - 信号转换器（Tier 3）：转换信号类型
  - 信号调节器（Tier 4）：精确控制信号强度
  - 网络分析器（Tier 4）：分析网络状态并发出信号

## 7. 自动化进阶技术

### 7.1 自定义自动化模板

```typescript
interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
  components: TemplateComponent[];
  connections: TemplateConnection[];
  controlLogic: TemplateLogic;
  resourceRequirements: Record<string, number>;
  
  instantiate(position: Vector2): AutomationSystem;
  estimatePerformance(): PerformanceEstimate;
  validateRequirements(): ValidationResult;
}
```

- **模板功能**：
  - 保存和复用常用设置
  - 快速部署标准化系统
  - 分享优化设计
  - 迭代改进自动化方案

### 7.2 蓝图系统

```typescript
interface Blueprint {
  id: string;
  name: string;
  creator: string;
  components: BlueprintComponent[];
  connections: BlueprintConnection[];
  dimensions: Vector2;
  requiredResearch: string[]; // 需要的研究IDs
  tags: string[]; // 分类标签
  
  place(position: Vector2): PlacementResult;
  rotate(degrees: number): void;
  mirror(): void;
  getResourceCost(): Record<string, number>;
}
```

- **蓝图系统功能**：
  - 规划和预览布局
  - 一键放置复杂系统
  - 保存和加载设计
  - 社区分享功能
  - 版本迭代和优化

### 7.3 自动化挑战和优化

- **典型挑战**：
  - 空间优化（在有限空间中最大化生产）
  - 吞吐量最大化（提高生产效率）
  - 能源效率（减少能源消耗）
  - 资源平衡（维持复杂生产链）
  - 容错系统（应对资源短缺和故障）

- **优化指标**：
  - 每秒产出率
  - 能源效率（产出/能耗）
  - 空间效率（产出/面积）
  - 资源利用率
  - 系统稳定性和可靠性

## 8. MVP实现计划

### 8.1 MVP范围

最小可行产品阶段将实现：

1. **基础自动化组件**
   - 简单的提取器和制造器
   - 基础传送带
   - 简单存储
   - 基础发电机

2. **简化的物流和能源系统**
   - 直接连接组件
   - 简单的能源产出和消耗
   - 基础电网

3. **初级控制逻辑**
   - 基础开关
   - 简单条件触发
   - 计时器控制

### 8.2 后期扩展计划

MVP之后将按优先级实现：

1. **完整组件生态系统**
   - 全部五个层级的组件
   - 特殊功能组件
   - 异常科技组件

2. **高级网络系统**
   - 复杂物流网络
   - 多元能源系统
   - 智能资源分配

3. **复杂控制逻辑**
   - 全功能信号系统
   - 编程式控制
   - 自学习优化

4. **蓝图和模板系统**
   - 完整蓝图功能
   - 社区分享系统
   - 预设优化方案

## 9. 与其他系统的集成

### 9.1 与科技树系统

- 自动化组件通过科技树解锁
- 高级自动化需要特定研究
- 研究可以提升自动化效率
- 异常科技解锁特殊自动化能力

### 9.2 与建造系统

- 自动化组件作为特殊建筑放置
- 建筑质量影响自动化效率
- 建筑限制决定自动化的空间约束
- 建筑连接系统支持自动化网络

### 9.3 与生存系统

- 自动化可满足生存需求
- 某些自动化设备可能产生生存风险
- 自动化失效可能导致生存危机
- 防御自动化可抵御外部威胁

### 9.4 与Roguelike元素

- 随机事件可能影响自动化系统
- 永久解锁的自动化蓝图
- 自动化效率可能受世界种子影响
- 特殊区域可能有独特自动化机会

## 10. 平衡考虑

### 10.1 自动化与手动操作

- **平衡原则**：
  - 自动化提供便利但需要前期投入
  - 手动操作更灵活但效率较低
  - 高级自动化需要持续维护
  - 某些任务只能手动完成或需要监管

### 10.2 资源与成本平衡

- **建造成本**：
  - 低级自动化：基础材料
  - 中级自动化：加工材料和零件
  - 高级自动化：稀有材料和高级零件
  - 顶级自动化：异常材料和量子组件

- **运行成本**：
  - 能源消耗
  - 维护材料
  - 耐久度损失
  - 潜在风险

### 10.3 效率与复杂性

- **效率梯度**：
  - Tier 1: 手动操作的1.5-2倍
  - Tier 2: 手动操作的3-4倍
  - Tier 3: 手动操作的5-8倍
  - Tier 4: 手动操作的10-15倍
  - Tier 5: 手动操作的20-30倍

- **复杂性平衡**：
  - 效率越高，设置越复杂
  - 高效率系统需要更多资源和维护
  - 复杂系统的故障风险更高
  - 异常科技提供巨大效率但伴随理智风险

## 附录：自动化组件示例详情

### A. 自动化组件规格表

| 组件名称 | 层级 | 能源消耗 | 处理速率 | 建造成本 | 特殊功能 |
|---------|------|---------|----------|---------|----------|
| 自动采集器 | 1 | 5/秒 | 1/10秒 | 铁×20, 齿轮×5 | 自动采集基础资源 |
| 基础传送带 | 1 | 1/格/秒 | 1物品/秒 | 铁×5, 皮带×2 | 物品传输 |
| 自动工作台 | 2 | 10/秒 | 1物品/5秒 | 铁×30, 电路×5 | 按配方制作物品 |
| 装配机 | 3 | 25/秒 | 1物品/3秒 | 钢×40, 高级电路×10 | 高效制作复杂物品 |
| 物流机器人 | 4 | 15/秒 | 5物品/10秒 | 钛×20, AI核心×1 | 灵活物品运输 |
| 量子制造器 | 5 | 100/秒 | 1物品/秒 | 量子材料×5, 异常核心×1 | 极高效率制造 |

### B. 自动化蓝图示例

| 蓝图名称 | 功能 | 组件数量 | 能源需求 | 空间需求 |
|---------|------|---------|----------|---------|
| 基础采矿场 | 自动采矿和冶炼 | 8 | 50/秒 | 5×6格 |
| 木材加工线 | 伐木和木材加工 | 6 | 30/秒 | 4×5格 |
| 钢铁生产线 | 钢铁自动化生产 | 12 | 80/秒 | 6×8格 |
| 电子工厂 | 电子元件生产 | 15 | 120/秒 | 8×10格 |
| 食品加工厂 | 食物自动化处理 | 10 | 60/秒 | 6×7格 |
| 完全自动基地 | 全方位资源处理 | 50+ | 500+/秒 | 20×20格 |