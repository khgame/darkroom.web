# 小黑屋科技树系统设计

本文档详细描述"小黑屋"游戏的科技树系统设计，包括科技分支、研究机制、解锁效果和进度保存。科技树是游戏长期目标和进度的核心驱动力，通过解锁新能力和内容，为玩家提供明确的发展路径和成就感。

## 1. 系统概述

### 1.1 设计目标

- 创建多样化且有意义的进步路径
- 将生存、建造和异常元素融合在技术进步中
- 提供短期和长期研究目标
- 支持不同游戏风格的技术选择
- 通过技术解锁实现游戏内容的渐进式引入
- 在理性科学与超自然之间创造张力和选择

### 1.2 科技系统架构

科技树系统包含四个核心子系统：

1. **科技分支系统**：管理不同类型的技术路线和分支
2. **研究机制系统**：处理研究进度、资源消耗和条件
3. **解锁效果系统**：控制科技解锁的游戏内容和能力
4. **进度保存系统**：管理跨游戏周期的技术保留和遗忘

## 2. 科技分支系统

### 2.1 分支结构

```typescript
interface TechBranch {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  parentBranch?: string; // 父分支ID
  prerequisiteBranches?: string[]; // 前置分支IDs
  techNodes: TechNode[]; // 包含的技术节点
  unlockRequirements: UnlockRequirement[]; // 解锁分支的条件
}
```

- **主要分支类型**：
  - 实用科技：基础生存和工艺技术
  - 工业科技：自动化和大规模生产
  - 奥术科技：异常研究和超自然能力
  - 防御科技：安全和武器技术
  - 探索科技：移动和环境适应
  - 融合科技：跨领域技术（需要多分支前置）

### 2.2 科技节点

```typescript
interface TechNode {
  id: string;
  name: string;
  description: string;
  flavorText: string; // 风味文本
  icon: string;
  tier: TechTier; // 技术等级
  position: Vector2; // 在科技树UI中的位置
  branchId: string; // 所属分支
  prerequisites: string[]; // 前置科技节点IDs
  alternatives?: string[]; // 互斥选择科技IDs
  researchRequirements: ResearchRequirement[];
  unlocks: TechUnlock[];
  insanityRisk: number; // 研究导致的理智风险
  discoveryChance: number; // 在野外/事件中发现的几率
}

enum TechTier {
  Primitive = 0,
  Basic = 1,
  Intermediate = 2,
  Advanced = 3,
  Expert = 4,
  Transcendent = 5
}
```

- **科技节点分级**：
  - 原始（Tier 0）：基础生存技能，初始可用
  - 基础（Tier 1）：简单工具和基础建筑
  - 中级（Tier 2）：初级自动化和专业工艺
  - 高级（Tier 3）：高效自动化和先进材料
  - 专家（Tier 4）：复杂系统和特殊能力
  - 超越（Tier 5）：终极科技和异常利用

### 2.3 互斥科技

```typescript
interface MutuallyExclusiveTechGroup {
  id: string;
  name: string;
  description: string;
  techNodes: string[]; // 互斥节点IDs
  maxSelections: number; // 最多可选数量
}
```

- **互斥设计理念**：
  - 强制玩家在不同技术路径间做出选择
  - 提供不同游戏风格的支持
  - 增加重玩价值
  - 创造角色特色化机会

### 2.4 分支交叉点

```typescript
interface CrossBranchTech extends TechNode {
  branches: string[]; // 涉及的所有分支IDs
  branchRequirements: Record<string, number>; // 分支ID -> 需要的分支级别
  synthesisBonuses: TechUnlock[]; // 额外合成奖励
}
```

- **交叉科技特性**：
  - 需要多个分支的前置科技
  - 提供跨领域的独特能力
  - 解锁融合类建筑和功能
  - 通常具有强大但复杂的效果

## 3. 研究机制系统

### 3.1 研究需求

```typescript
interface ResearchRequirement {
  type: ResearchRequirementType;
  value: number; // 需求值
  current?: number; // 当前进度
}

enum ResearchRequirementType {
  ResearchPoints, // 研究点数
  Time, // 时间
  Resources, // 特定资源
  SpecificAction, // 特定行动
  DiscoveryItem, // 发现物品
  SanityThreshold, // 理智阈值
  AreaExploration // 区域探索
}
```

- **研究需求类型**：
  - 研究点：通用研究资源
  - 特定资源：稀有或特殊材料
  - 时间：纯粹的研究时间
  - 特定行动：需要完成特定任务
  - 发现物品：需要找到特定样本
  - 理智阈值：需要特定理智状态
  - 区域探索：需要探索特定区域

### 3.2 研究点系统

```typescript
interface ResearchPointSystem {
  types: ResearchPointType[];
  pools: Record<string, number>; // 类型ID -> 当前数量
  generation: Record<string, GenerationMethod[]>; // 类型ID -> 生成方法
  
  generate(type: string, method: string, amount: number): void;
  consume(type: string, amount: number): boolean;
  getGenerationRate(type: string): number;
}

interface ResearchPointType {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  maxStorage: number; // 最大存储量
  carryOverPercentage: number; // 死亡后保留百分比
}
```

- **研究点类型**：
  - 基础研究点：通过标准研究设施获得
  - 工程点：通过工程实践和原型测试获得
  - 洞察点：通过探索和发现获得
  - 奥术点：通过研究异常现象获得
  - 灵感点：随机获得或特殊事件触发

### 3.3 研究设施

```typescript
interface ResearchFacility extends BuildingComponent {
  researchCapability: ResearchCapability;
  activeResearch: string | null; // 技术ID
  researchProgress: number; // 0-1
  researchEfficiency: number; // 效率倍数
  researchBonus: Record<string, number>; // 特定技术类型的加成
  activeResearchers: string[]; // 研究人员IDs
}

interface ResearchCapability {
  supportedTiers: TechTier[]; // 支持的技术等级
  supportedBranches: string[]; // 支持的分支
  specializations: string[]; // 特殊加成领域
  pointGenerationRate: Record<string, number>; // 点类型 -> 生成速率
}
```

- **设施层级**：
  - 研究桌：基础研究，Tier 0-1
  - 实验室：中级研究，Tier 1-3
  - 高级实验室：高级研究，Tier 2-4
  - 奥术研究站：异常研究，专注奥术
  - 量子计算机：最高级研究，Tier 3-5

### 3.4 研究过程

```typescript
class ResearchSystem extends System {
  startResearch(techId: string, facilityId: string): boolean;
  updateResearch(deltaTime: number): void;
  completeResearch(techId: string): void;
  calculateResearchSpeed(techId: string, facilityId: string): number;
  applyResearchEffects(techId: string): void;
}
```

- **研究流程**：
  1. 选择研究项目
  2. 分配研究设施和资源
  3. 研究进度积累
  4. 满足特殊条件（如需要）
  5. 完成研究并应用效果
  6. 解锁新的研究选项

- **研究加速因素**：
  - 研究设施等级和专业化
  - 相关样本和资料
  - 已完成的相关研究
  - 特殊道具和效果
  - 研究人员的专业度（多人模式）

## 4. 解锁效果系统

### 4.1 解锁类型

```typescript
interface TechUnlock {
  type: UnlockType;
  id: string; // 解锁内容的ID
  data: any; // 附加数据
}

enum UnlockType {
  Building, // 建筑解锁
  Recipe, // 配方解锁
  Item, // 物品解锁
  Resource, // 资源利用
  Ability, // 能力解锁
  StatBoost, // 属性提升
  WorldFeature, // 世界特性
  UIFeature, // 界面功能
  AutomationOption // 自动化选项
}
```

- **常见解锁效果**：
  - 新建筑和结构
  - 制造配方和加工选项
  - 装备和工具
  - 新资源利用方式
  - 角色能力和行动
  - 自动化功能
  - 界面和信息增强
  - 特殊交互选项

### 4.2 技术效果系统

```typescript
interface TechEffect {
  id: string;
  description: string;
  type: TechEffectType;
  value: number | string | boolean;
  condition?: TechEffectCondition;
  scalingFactor?: ScalingFactor;
}

enum TechEffectType {
  ProductionSpeedMultiplier, // 生产速度乘数
  ResourceYieldMultiplier, // 资源产出乘数
  EnergyEfficiencyBonus, // 能源效率提升
  UnlockableContent, // 解锁内容
  NewInteraction, // 新交互
  StatModifier // 状态修改
}
```

- **效果示例**：
  - "熔炉冶炼速度+25%"
  - "木材收集效率+30%"
  - "发电效率+15%"
  - "解锁高级制作站"
  - "解锁自动采集机"
  - "移动速度+10%"

### 4.3 解锁条件系统

```typescript
interface UnlockRequirement {
  type: RequirementType;
  value: any;
  description: string;
  isSecret: boolean; // 是否在解锁前隐藏
}

enum RequirementType {
  TechResearched, // 科技已研究
  PlayerAttribute, // 玩家属性
  ItemDiscovered, // 物品发现
  EventTriggered, // 事件触发
  AreaExplored, // 区域探索
  SanityState, // 理智状态
  GameCycle, // 游戏周期
  MultiCondition // 复合条件
}
```

- **条件设计原则**：
  - 简单技术有明确直接的解锁条件
  - 高级技术可能有多重或复杂条件
  - 异常技术可能有隐藏条件或特殊发现方式
  - 部分技术可能需要特定理智状态才能研究

### 4.4 理智影响

```typescript
interface SanityImpact {
  researchRisk: number; // 研究过程理智风险，0-100
  knowledgeImpact: number; // 知识获取后的持续影响，正负值
  insightGain: number; // 获得的洞察值
  visionEffect: VisionEffectType; // 视觉效果类型
  discoveryThreshold: number; // 发现所需的理智阈值（高或低）
}
```

- **理智与研究关系**：
  - 奥术研究通常会降低理智
  - 异常知识提供独特能力但有持续影响
  - 某些研究需要特定理智状态才能进行
  - 理智状态会影响某些技术的效果
  - 研究失败可能导致理智危机

## 5. 进度保存系统

### 5.1 技术保留机制

```typescript
interface TechPersistenceSystem {
  permanentUnlocks: Set<string>; // 永久解锁的技术IDs
  carryOverTechs: Map<string, number>; // 技术ID -> 保留进度百分比
  forgettingRate: number; // 遗忘速率
  memoryTriggers: MemoryTrigger[]; // 触发记忆恢复的条件
  
  calculatePersistence(techId: string): number;
  triggerMemory(trigger: MemoryTriggerType, data: any): void;
  applyPersistentKnowledge(newGameState: GameState): void;
}
```

- **保留类型**：
  - 永久记忆：完全保留，不需要重新研究
  - 部分记忆：研究速度大幅提升
  - 指引：解锁方向可见，但需要重新研究
  - 记忆触发：发现特定物品或访问区域时恢复记忆

### 5.2 命运点系统

```typescript
interface FatePointSystem {
  currentPoints: number;
  lifetime: number; // 累计获取的命运点
  earnRates: Record<FateSourceType, number>; // 来源类型 -> 获取率
  spentRecords: FateSpendRecord[]; // 消费记录
  
  earn(amount: number, source: FateSourceType): void;
  spend(amount: number, purpose: FatePurposeType): boolean;
  getUpgradeLevel(upgradeId: string): number;
}

enum FatePurposeType {
  TechPersistence, // 技术持久化
  StartingGear, // 起始装备
  CharacterAttribute, // 角色属性
  WorldFeature, // 世界特性
  SpecialAbility // 特殊能力
}
```

- **命运点用途**：
  - 技术记忆持久化
  - 起始装备和资源解锁
  - 角色属性提升
  - 世界生成特性影响
  - 特殊能力解锁

### 5.3 研究档案

```typescript
interface ResearchArchive {
  completedResearch: CompletedResearchRecord[];
  partialResearch: PartialResearchRecord[];
  discoveredTechs: Set<string>; // 发现但未研究的技术
  researchNotes: Map<string, ResearchNote[]>; // 技术ID -> 研究笔记
  
  recordCompletion(techId: string, gameTime: number): void;
  savePartialProgress(techId: string, progress: number): void;
  retrieveProgress(techId: string): number;
  addResearchNote(techId: string, note: ResearchNote): void;
}
```

- **档案功能**：
  - 跟踪已完成的研究
  - 保存部分研究进度
  - 记录研究历史和时间线
  - 存储发现的研究笔记
  - 提供研究统计和成就

## 6. 科技树结构

### 6.1 实用科技路线

```typescript
const PRACTICAL_TECH_PATH = {
  id: "practical",
  name: "实用科技",
  description: "专注于生存、资源利用和基础建设的技术",
  tiers: {
    0: ["基础工具", "简易庇护所", "火源控制"],
    1: ["木工加工", "基础农业", "资源存储", "简易医疗"],
    2: ["金属冶炼", "中级建筑", "食物保存", "基础医药"],
    3: ["高级材料", "预制结构", "环境控制", "高级医疗"],
    4: ["复合材料", "模块化建筑", "生态系统", "生物技术"],
    5: ["纳米材料", "自适应结构", "环境转化", "再生医学"]
  }
};
```

- **实用科技特点**：
  - 提高生存效率和舒适度
  - 增强资源获取和加工能力
  - 改善建筑质量和功能
  - 提供医疗和防护能力
  - 环境适应和改造
  - 理智影响最小

### 6.2 工业科技路线

```typescript
const INDUSTRIAL_TECH_PATH = {
  id: "industrial",
  name: "工业科技",
  description: "专注于自动化、大规模生产和能源系统的技术",
  tiers: {
    0: ["简易机械", "基础能源", "手工制造"],
    1: ["基础电力", "简单自动化", "初级加工", "蒸汽动力"],
    2: ["高效电网", "装配线", "中级制造", "燃油能源"],
    3: ["高压电力", "智能物流", "精密制造", "高级能源"],
    4: ["量子电网", "全自动工厂", "纳米制造", "聚变能源"],
    5: ["能量转换", "自我复制系统", "物质合成", "维度能源"]
  }
};
```

- **工业科技特点**：
  - 提供自动化生产和资源处理
  - 增强能源生产和效率
  - 支持大规模建设和运作
  - 提供高级制造和材料处理
  - 减少手动操作需求
  - 中等理智影响（某些高级技术）

### 6.3 奥术科技路线

```typescript
const ARCANE_TECH_PATH = {
  id: "arcane",
  name: "奥术科技",
  description: "研究异常现象和超自然力量的技术路线",
  tiers: {
    0: ["异常感知", "符文基础", "灵能唤醒"],
    1: ["能量感应", "符文工艺", "心灵训练", "异常采集"],
    2: ["位面感知", "奥术设备", "意识扩展", "异常提取"],
    3: ["超感官", "奥术构造", "灵能塑形", "异常合成"],
    4: ["维度视界", "禁忌构造", "灵能操控", "现实扭曲"],
    5: ["宇宙共鸣", "现实塑形", "意识超越", "神性干涉"]
  }
};
```

- **奥术科技特点**：
  - 提供独特而强大的能力
  - 操纵现实和物理规则
  - 开启新的游戏机制
  - 提供强大但风险高的选择
  - 大幅影响理智状态
  - 可能导致不可预见的后果

### 6.4 融合科技示例

```typescript
const FUSION_TECHS = [
  {
    id: "bioengineering",
    name: "生物工程",
    description: "结合实用科技和奥术研究的生物改造技术",
    branches: ["practical", "arcane"],
    tier: 3,
    unlocks: ["基因改造站", "生物反应堆", "有机计算机"]
  },
  {
    id: "techno_mysticism",
    name: "科技神秘学",
    description: "结合工业科技和奥术研究的高级能量利用技术",
    branches: ["industrial", "arcane"],
    tier: 4,
    unlocks: ["灵能发电站", "现实锚定装置", "维度存储器"]
  },
  {
    id: "adaptive_architecture",
    name: "自适应建筑学",
    description: "结合实用科技和工业科技的智能建筑系统",
    branches: ["practical", "industrial"],
    tier: 3,
    unlocks: ["自适应建筑模块", "智能材料构造器", "环境响应系统"]
  }
];
```

- **融合科技特点**：
  - 需要多条路线的前置研究
  - 提供独特的跨领域能力
  - 通常有强大且创新的效果
  - 解锁特殊建筑和功能
  - 创造新的游戏机制组合
  - 提供独特的解决方案

## 7. 界面设计

### 7.1 科技树界面

```
+-------------------------------------------+
| [分支选择] [搜索框] [筛选器] [命运点: 15] |
+-------------------------------------------+
|                                           |
|  [T0]---[T1]---[T2]                      |
|           |                              |
|           +-----[T2]---[T3]---[T4]       |
|                   |       |              |
|                   |       +----[T4]      |
|                   |                      |
|                   +------[T3]            |
|                                          |
+-------------------------------------------+
| 当前研究: 高级材料 (68%)                  |
| 研究需求: 研究点x50, 金属样本x5           |
| 解锁内容: 高级制作站, 复合材料配方x3      |
+-------------------------------------------+
```

- **界面功能**：
  - 可视化科技关系和依赖
  - 显示研究状态和进度
  - 明确展示解锁内容和需求
  - 提供分支和类别筛选
  - 显示理智影响和风险

### 7.2 研究界面

```
+-------------------------------------------+
| 研究站 - 高级材料                        |
+-------------------------------------------+
| 进度: [===========------] 68%             |
| 估计完成时间: 5:32                       |
+-------------------------------------------+
| 资源消耗:                                |
| 研究点: 2.5/s    金属样本: 0/5           |
+-------------------------------------------+
| 加速选项:                                |
| [分配助手] [使用研究笔记] [消耗灵感点]    |
+-------------------------------------------+
| 研究效果预览:                            |
| - 解锁高级制作站                         |
| - 新增复合材料配方x3                     |
| - 建筑耐久度+15%                         |
+-------------------------------------------+
```

- **研究界面特性**：
  - 研究进度可视化
  - 资源消耗监控
  - 研究加速选项
  - 效果预览
  - 风险警告（如适用）

### 7.3 命运界面

```
+-------------------------------------------+
| 命运点: 15        累计: 47               |
+-------------------------------------------+
| 已解锁永久科技:                          |
| - 基础工具 (Tier 0)                      |
| - 木工加工 (Tier 1)                      |
| - 简易机械 (Tier 0)                      |
+-------------------------------------------+
| 可解锁选项:                              |
| [金属冶炼] 需要: 10点  [解锁]            |
| [基础电力] 需要: 12点  [解锁]            |
| [异常感知] 需要: 15点  [解锁]            |
+-------------------------------------------+
| 其他命运购买:                            |
| [起始装备] [角色特性] [世界特性]         |
+-------------------------------------------+
```

- **命运系统界面**：
  - 当前和累计命运点显示
  - 已永久解锁项目列表
  - 可解锁选项和成本
  - 其他命运点消费选项
  - 解锁效果预览

## 8. MVP实现计划

### 8.1 MVP范围

最小可行产品阶段将实现：

1. **基础科技结构**
   - 简化的线性科技树
   - 两个主要分支（实用和工业）
   - 3个科技层级（Tier 0-2）

2. **核心研究机制**
   - 基础研究点系统
   - 简单研究设施
   - 基础解锁效果

3. **简单进度保存**
   - 基础命运点获取
   - 有限的技术持久化
   - 简单的研究记录

### 8.2 后期扩展计划

MVP之后将按优先级实现：

1. **完整科技分支**
   - 奥术科技路线
   - 防御和探索分支
   - 全部科技层级开放

2. **高级研究系统**
   - 多种研究点类型
   - 复杂研究需求
   - 特殊研究条件

3. **完整命运系统**
   - 扩展命运点用途
   - 完整技术持久化
   - 记忆触发系统

4. **理智影响整合**
   - 研究对理智的影响
   - 理智状态对研究的影响
   - 异常知识系统

## 9. 与其他系统的集成

### 9.1 与生存系统

- 科技解锁生存需求解决方案
- 研究设施影响特定状态恢复
- 异常研究影响理智状态

### 9.2 与建造系统

- 科技解锁新建筑和升级
- 建筑质量影响研究效率
- 研究设施要求特定建筑环境

### 9.3 与自动化系统

- 科技是自动化的核心解锁机制
- 自动化可以辅助研究过程
- 高级科技支持高级自动化

### 9.4 与Roguelike元素

- 命运点系统连接游戏周期
- 科技记忆是主要进度保留方式
- 随机科技发现增加变化性

## 10. 平衡考虑

### 10.1 研究时间与价值

- **研究时间梯度**：
  - Tier 0: 1-5分钟
  - Tier 1: 5-15分钟
  - Tier 2: 15-30分钟
  - Tier 3: 30-60分钟
  - Tier 4: 1-3小时
  - Tier 5: 3-6小时

- **价值平衡原则**：
  - 研究时间与解锁能力成正比
  - 高风险研究应有高回报
  - 分支间解锁价值应大致平等
  - 融合科技有最高价值但要求最高

### 10.2 命运点经济

- **获取来源平衡**：
  - 首次研究: 1-5点
  - 探索发现: 1-3点
  - 特殊成就: 3-10点
  - 挑战完成: 5-15点
  - Boss击败: 10-25点

- **消费平衡**：
  - 低级科技永久解锁: 5-10点
  - 中级科技永久解锁: 10-20点
  - 高级科技永久解锁: 20-40点
  - 起始装备: 5-15点
  - 角色特性: 10-30点

### 10.3 理智风险与奖励

- **研究理智成本**：
  - 实用科技: 0-5% 理智损失
  - 工业科技: 5-15% 理智损失 (高级)
  - 奥术科技: 10-40% 理智损失
  - 融合科技: 取决于组合，最高50%

- **风险奖励平衡**：
  - 低理智风险研究提供稳定可预测的收益
  - 高理智风险研究提供强大但可能不稳定的能力
  - 极高风险研究可能有随机或双刃剑效果

## 附录：数据表

### A. 实用科技示例详情

| 科技名称 | 层级 | 研究需求 | 主要解锁 | 理智影响 |
|---------|------|---------|----------|----------|
| 基础工具 | 0 | 研究点×10 | 简易工具制作 | 0% |
| 简易庇护所 | 0 | 研究点×15, 木材×10 | 基础墙和屋顶 | 0% |
| 木工加工 | 1 | 研究点×25, 木材样本×3 | 木工站, 高级木制品 | 0% |
| 基础农业 | 1 | 研究点×30, 种子×5 | 农田, 作物种植 | 0% |
| 金属冶炼 | 2 | 研究点×60, 矿石样本×5 | 熔炉, 金属制品 | 5% |
| 环境控制 | 3 | 研究点×120, 电路×10 | 温控系统, 空气过滤器 | 10% |

### B. 研究设施比较

| 设施名称 | 支持层级 | 研究效率 | 资源消耗 | 特殊能力 |
|---------|----------|---------|----------|----------|
| 研究桌 | 0-1 | 1.0× | 少量电力 | 无 |
| 基础实验室 | 0-2 | 1.5× | 中量电力 | 基础样本分析 |
| 高级实验室 | 1-4 | 2.0× | 大量电力, 冷却液 | 自动实验, 样本复制 |
| 奥术研究站 | 0-5 (奥术) | 3.0× (奥术) | 大量电力, 异常精华 | 异常分析, 理智屏障 |
| 量子研究中心 | 3-5 | 4.0× | 超大量电力, 量子材料 | 研究加速, 平行研究 |
``` 