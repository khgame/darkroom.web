# 小黑屋资源系统设计

本文档详细描述"小黑屋"纯文字游戏的资源系统设计，包括资源类型、属性、获取方式、管理机制和与其他系统的交互。作为游戏的核心系统之一，资源系统直接驱动生存、建造和发展循环。

## 1. 系统概述

### 1.1 设计目标

- **资源稀缺性**：创造有意义的资源管理决策
- **多样化来源**：提供多种获取资源的途径
- **明确反馈**：通过文本明确传达资源变化
- **深度结构**：设计多级资源转化和精炼系统
- **平衡风险**：高风险区域提供更多或更稀有资源
- **文本代入感**：通过详细的文本描述增强资源收集过程的代入感

### 1.2 资源系统架构

资源系统包含以下核心子系统：

1. **资源定义系统**：资源类型、属性和特性
2. **资源获取系统**：收集、开采和获取机制
3. **资源存储系统**：库存管理和容量限制
4. **资源转化系统**：制作、精炼和转换
5. **资源消耗系统**：使用、维护和自然衰减

## 2. 资源类型与属性

### 2.1 资源分类

#### 2.1.1 基础资源

最基本的原材料，直接从环境中获取：

- **自然资源**：木材、石头、植物纤维、野果
- **矿物资源**：铁矿石、铜矿石、煤炭、晶体
- **生物资源**：肉类、皮革、骨头、毛皮
- **水资源**：清水、污水、雨水

#### 2.1.2 加工资源

通过基础资源加工获得的二级资源：

- **材料**：木板、石砖、布料、绳索
- **金属**：铁块、铜块、钢材、合金
- **燃料**：木炭、焦煤、油脂
- **食品**：熟肉、干粮、清洁水

#### 2.1.3 高级资源

多种资源综合处理获得的复杂资源：

- **组件**：机械零件、电子元件、管道、齿轮
- **化学品**：药物、毒素、肥料、防腐剂
- **特殊物品**：工具、武器、防具、装置

#### 2.1.4 异常资源

来源神秘或具有超自然属性的资源：

- **异常物质**：不稳定粒子、现实碎片、扭曲结晶
- **古代遗物**：神秘文字、未知装置、古代符文
- **非常规能源**：暗能量、精神残留、时间碎片

### 2.2 资源属性

每种资源可能具有以下属性：

```typescript
interface Resource {
  id: string;              // 唯一标识符
  name: string;            // 显示名称
  category: ResourceCategory; // 资源类别
  tier: ResourceTier;      // 资源等级
  baseValue: number;       // 基础价值
  weight: number;          // 重量
  stackLimit: number;      // 堆叠上限
  decayRate?: number;      // 衰减速率
  qualities: QualityLevel[]; // 可能的品质等级
  states?: ResourceState[]; // 可能的状态
  tags: string[];          // 资源标签
  descriptions: ResourceDescriptions; // 不同情境的描述
  usages: ResourceUsage[]; // 资源用途
  sources: ResourceSource[]; // 资源来源
}

enum QualityLevel {
  Poor = 0,
  Common = 1,
  Good = 2,
  Excellent = 3,
  Perfect = 4
}

interface ResourceDescriptions {
  basic: string;           // 基本描述
  detailed: string;        // 详细描述
  firstDiscovery: string;  // 首次发现描述
  gathering: string[];     // 收集过程描述
  lowQuality: string;      // 低品质描述
  highQuality: string;     // 高品质描述
}
```

### 2.3 资源实例

多数资源是可堆叠的通用物品，但某些特殊资源可能是唯一实例：

```typescript
interface ResourceInstance {
  resourceId: string;      // 资源类型ID
  quantity: number;        // 数量
  quality: QualityLevel;   // 品质
  state?: ResourceState;   // 当前状态
  durability?: number;     // 耐久度(适用于工具)
  properties?: Record<string, any>; // 特殊属性
  discoveredAt?: number;   // 发现时间
}
```

## 3. 资源获取机制

### 3.1 手动收集

玩家可通过特定指令直接从环境中收集资源：

```
> 收集木材
你仔细搜寻周围可用的树枝。经过一番努力，你收集到了3单位普通木材。
这些树枝大小合适，适合做简单工具或生火。

> 挖掘石头
你用简易工具敲打露出地面的岩石。碎石逐渐累积，你获得了2单位石料。
这些粗糙的石块可用于基础建筑或进一步加工。
```

### 3.2 工具辅助收集

使用工具可提高资源收集效率和质量：

```typescript
function calculateResourceGathering(
  resourceId: string,
  location: Location,
  tool: Tool | null,
  playerSkills: Record<string, number>
): GatheringResult {
  
  const baseAmount = location.resourceDensity[resourceId] || 0;
  if (baseAmount <= 0) return { success: false, message: "这里没有这种资源可供收集。" };
  
  // 基础收集量
  let amount = baseAmount * (0.5 + Math.random());
  
  // 工具效率加成
  if (tool) {
    if (isToolEffectiveFor(tool, resourceId)) {
      amount *= tool.efficiencyMultiplier;
      // 工具可能提高品质
      qualityBonus = tool.qualityBonus;
    }
    // 工具耐久度减少
    reduceDurability(tool, getToolWearAmount(resourceId));
  }
  
  // 技能加成
  const relevantSkill = getRelevantSkillFor(resourceId);
  if (playerSkills[relevantSkill]) {
    amount *= (1 + playerSkills[relevantSkill] * 0.05);
  }
  
  // 随机波动
  amount = Math.round(amount * (0.8 + Math.random() * 0.4));
  
  // 确定品质
  const quality = determineResourceQuality(resourceId, qualityBonus, playerSkills);
  
  // 生成描述文本
  const description = generateGatheringDescription(resourceId, amount, quality, tool);
  
  return {
    success: true,
    resource: { resourceId, amount, quality },
    message: description,
    energyCost: calculateEnergyCost(resourceId, tool)
  };
}
```

### 3.3 环境影响

环境条件会影响资源获取：

- **时间影响**：白天/夜晚影响视野和某些资源的可见性
- **天气影响**：雨天可能增加水资源但减少某些收集效率
- **地形影响**：不同地形区域有不同资源分布

```typescript
function applyEnvironmentalFactors(
  baseGatheringResult: GatheringResult,
  environmentalConditions: EnvironmentalConditions
): GatheringResult {
  let result = {...baseGatheringResult};
  
  // 时间影响
  if (environmentalConditions.time === "night") {
    // 夜间收集惩罚
    result.resource.amount = Math.ceil(result.resource.amount * 0.7);
    result.message += " 在黑暗中收集资源相当困难，你的效率受到了影响。";
  }
  
  // 天气影响
  if (environmentalConditions.weather === "rain") {
    if (result.resource.resourceId === "wood") {
      // 雨天木材品质下降
      result.resource.quality = Math.max(0, result.resource.quality - 1);
      result.message += " 雨水浸湿了木材，降低了它的品质。";
    } else if (result.resource.resourceId === "water") {
      // 雨天水资源增加
      result.resource.amount = Math.ceil(result.resource.amount * 1.5);
      result.message += " 雨水让你能更轻松地收集到水资源。";
    }
  }
  
  return result;
}
```

### 3.4 自动收集设施

建造特定设施后，可自动收集某些资源：

```typescript
interface AutoGatherer {
  id: string;              // 设施ID
  name: string;            // 设施名称
  targetResource: string;  // 目标资源
  baseEfficiency: number;  // 基础效率
  energyConsumption: number; // 能源消耗
  storageCapacity: number; // 存储容量
  currentStorage: number;  // 当前存储量
  operationalStatus: "idle" | "working" | "full" | "no_resource" | "no_energy";
  
  update(deltaTime: number, location: Location, energyAvailable: number): {
    resourceCollected: number;
    energyUsed: number;
    statusUpdate: string;
  }
}
```

自动收集设施示例：

- **简易陷阱**：低效率被动收集小型动物
- **雨水收集器**：在雨天收集水资源
- **原木收集架**：缓慢积累木材
- **矿石提取器**：从矿脉中自动提取矿石

## 4. 基础资源列表

### 4.1 生存关键资源

| 资源ID | 名称 | 分类 | 基础获取方式 | 主要用途 | 存储特性 |
|--------|------|------|------------|---------|---------|
| water  | 水 | 基础/水资源 | 溪流、雨水收集 | 饮用、制作、清洁 | 需容器存储，会蒸发 |
| wood   | 木材 | 基础/自然 | 森林收集 | 建造、燃料、工具 | 长期存储稳定 |
| stone  | 石块 | 基础/矿物 | 地表采集 | 建造、工具、防御 | 长期存储稳定 |
| fiber  | 植物纤维 | 基础/自然 | 草地收集 | 绳索、布料、医疗 | 会缓慢腐烂 |
| meat   | 生肉 | 基础/生物 | 狩猎 | 食物 | 快速腐烂，需冷藏或处理 |
| fruit  | 浆果 | 基础/自然 | 灌木采集 | 食物 | 中速腐烂，可干燥保存 |

### 4.2 资源描述示例

```json
{
  "id": "wood",
  "name": "木材",
  "category": "basic_natural",
  "tier": 0,
  "baseValue": 1,
  "weight": 1.5,
  "stackLimit": 50,
  "qualities": [0, 1, 2, 3],
  "tags": ["burnable", "craftable", "natural"],
  "descriptions": {
    "basic": "各种大小的木块和树枝，是最基础的建造和燃料材料。",
    "detailed": "来自周围树木的木质材料，大小和形状各异。质量好的木材纹理均匀，没有腐烂或虫蛀的痕迹。可用于建造、生火或制作简单工具。",
    "firstDiscovery": "你第一次仔细检视手中的木材。摸起来有些粗糙，但散发着自然的清香。你意识到这将是你生存的基础材料之一。",
    "gathering": [
      "你在地上捡起几根断裂的树枝。",
      "你仔细搜寻，从低矮的灌木丛中拉出几根长木条。",
      "你用手扳断了一些干枯的树枝，木材碎裂的声音在安静的环境中显得格外响亮。",
      "你花了些时间收集周围地面上散落的木块和树枝。"
    ],
    "lowQuality": "这些木材看起来潮湿且部分腐烂，使用时需要格外小心。",
    "highQuality": "这些木材质地优良，纹理均匀，几乎没有节疤，非常适合精细加工。"
  },
  "usages": [
    { "type": "crafting", "resultIds": ["wooden_plank", "simple_tool", "torch"] },
    { "type": "building", "resultIds": ["crude_shelter", "storage_box", "workbench"] },
    { "type": "fuel", "burnTime": 60, "heatValue": 1 }
  ],
  "sources": [
    { "type": "gathering", "locations": ["forest", "woods_edge"], "tools": ["hand", "axe"] },
    { "type": "deconstruction", "sourceIds": ["wooden_structure", "tree_trunk"] }
  ]
}
``` 

## 5. 资源存储系统

### 5.1 背包系统

玩家的背包是最基本的资源存储方式：

```typescript
interface Inventory {
  id: string;              // 库存ID
  name: string;            // 库存名称
  capacity: WeightCapacity | SlotCapacity; // 容量限制
  items: ResourceInstance[]; // 存储的物品
  accessRestrictions?: AccessRestriction[]; // 访问限制
  
  // 方法
  addItem(item: ResourceInstance): AddItemResult;
  removeItem(itemId: string, quantity: number): RemoveItemResult;
  hasItem(itemId: string, quantity: number): boolean;
  getItemCount(itemId: string): number;
  sortItems(sortType: InventorySortType): void;
}

type WeightCapacity = {
  type: "weight";
  maxWeight: number;
  currentWeight: number;
};

type SlotCapacity = {
  type: "slot";
  maxSlots: number;
  usedSlots: number;
  slotsPerItem: Record<string, number>;
};
```

背包系统特性：

- **重量限制**：基于玩家力量和装备
- **分类管理**：按资源类型和用途排序
- **快速访问**：常用资源可被标记为优先
- **状态更新**：特定资源会随时间变化

背包命令示例：
```
> 查看背包
你的背包(7/20kg):
- 木材(普通) x8
- 石块(普通) x5
- 浆果(优质) x3 [腐烂中: 剩余5小时]
- 水(污染) x2 [容器: 简易水壶]
- 植物纤维(粗糙) x10

> 整理背包 按类型
已将背包物品按类型整理完毕。
类别: 材料
- 木材(普通) x8
- 石块(普通) x5
- 植物纤维(粗糙) x10
类别: 食物
- 浆果(优质) x3 [腐烂中: 剩余5小时]
类别: 水资源
- 水(污染) x2 [容器: 简易水壶]
```

### 5.2 存储建筑

提供比背包更大容量的资源存储方式：

```typescript
interface StorageBuilding extends Building {
  storageType: StorageType;
  capacity: number;
  preservationEffect?: PreservationEffect;
  contents: ResourceInstance[];
  accessRadius: number;
}

enum StorageType {
  General,    // 通用存储
  Specialized, // 特定资源类型
  Refrigerated, // 冷藏存储
  Sealed,     // 密封存储
  Liquid      // 液体存储
}

interface PreservationEffect {
  resourceTypes: string[];
  decayMultiplier: number; // <1为延缓腐烂
}
```

存储建筑示例：

- **木箱**：基础通用存储
- **石材仓库**：大容量无保护存储
- **冷窖**：延缓食物腐烂
- **水箱**：存储液体资源
- **保险箱**：小容量高安全性存储

### 5.3 资源衰变和保存

定义资源随时间变化的机制：

```typescript
interface ResourceDecayProperties {
  decayable: boolean;
  baseDecayRate: number; // 单位：%/小时
  decayStages: DecayStage[];
  preservationMethods: PreservationMethod[];
}

interface DecayStage {
  thresholdPct: number; // 触发阈值
  resultResource?: string; // 转化结果
  qualityChange: number; // 品质变化
  description: string; // 状态描述
}

interface PreservationMethod {
  methodId: string;
  effectivenessMultiplier: number; // 衰变速率乘数
  requiresContainer: boolean;
  energyCost?: number;
  description: string;
}
```

衰变系统示例：

```typescript
// 应用衰变效果
function applyDecay(
  resources: ResourceInstance[],
  deltaTime: number,
  environmentalConditions: EnvironmentalConditions,
  preservationEffects: PreservationEffect[]
): DecayResult[] {
  const results: DecayResult[] = [];
  
  resources.forEach(resource => {
    const resourceDef = getResourceDefinition(resource.resourceId);
    if (!resourceDef.decayProperties?.decayable) return;
    
    // 计算基础衰变率
    let decayRate = resourceDef.decayProperties.baseDecayRate;
    
    // 应用环境修正
    decayRate = applyEnvironmentalDecayModifiers(decayRate, environmentalConditions);
    
    // 应用保存效果
    const applicableEffects = preservationEffects.filter(effect => 
      effect.resourceTypes.includes(resource.resourceId)
    );
    
    if (applicableEffects.length > 0) {
      // 选择最有效的保存方法
      const bestEffect = applicableEffects.reduce((best, current) => 
        current.decayMultiplier < best.decayMultiplier ? current : best
      , { decayMultiplier: 1 });
      
      decayRate *= bestEffect.decayMultiplier;
    }
    
    // 计算实际衰变
    const decayAmount = decayRate * deltaTime;
    if (decayAmount <= 0) return;
    
    // 更新资源状态
    resource.freshness = Math.max(0, resource.freshness - decayAmount);
    
    // 检查衰变阶段
    const currentStage = getCurrentDecayStage(resource, resourceDef);
    
    // 记录结果
    results.push({
      resourceId: resource.resourceId,
      freshness: resource.freshness,
      decayStage: currentStage,
      transformed: resource.freshness <= 0
    });
    
    // 彻底衰变的转化
    if (resource.freshness <= 0) {
      const finalStage = resourceDef.decayProperties.decayStages.find(s => s.thresholdPct === 0);
      if (finalStage?.resultResource) {
        resource.resourceId = finalStage.resultResource;
        resource.freshness = 100;
        resource.quality = Math.max(0, resource.quality + finalStage.qualityChange);
      }
    }
  });
  
  return results;
}
```

## 6. 资源制作系统

### 6.1 制作配方

定义将资源转化为其他资源的配方：

```typescript
interface Recipe {
  id: string;              // 配方ID
  name: string;            // 配方名称
  description: string;     // 配方描述
  category: RecipeCategory; // 配方类别
  inputs: RecipeInput[];   // 输入资源
  outputs: RecipeOutput[]; // 输出资源
  tools?: RecipeTool[];    // 所需工具
  workstation?: string;    // 所需工作台
  craftTime: number;       // 制作时间(秒)
  energyCost: number;      // 体力消耗
  difficultyLevel: number; // 难度等级
  unlockCondition?: UnlockCondition; // 解锁条件
  tags: string[];          // 配方标签
}

interface RecipeInput {
  resourceId: string;      // 资源ID
  quantity: number;        // 数量
  qualityMin?: number;     // 最低品质要求
  consumptionType: "consume" | "damage" | "return"; // 消耗类型
}

interface RecipeOutput {
  resourceId: string;      // 资源ID
  baseQuantity: [number, number]; // 基础数量范围
  qualityFactors: QualityFactors; // 品质影响因素
  chance: number;          // 产出几率
}

interface QualityFactors {
  inputQualityWeight: number; // 输入资源品质权重
  toolQualityWeight: number;  // 工具品质权重
  skillWeight: number;        // 技能权重
  randomWeight: number;       // 随机因素权重
}
```

配方示例：

```json
{
  "id": "wooden_plank",
  "name": "木板制作",
  "description": "将原木加工成更有用的木板。",
  "category": "construction",
  "inputs": [
    {
      "resourceId": "wood",
      "quantity": 2,
      "qualityMin": 1,
      "consumptionType": "consume"
    }
  ],
  "outputs": [
    {
      "resourceId": "wooden_plank",
      "baseQuantity": [3, 4],
      "qualityFactors": {
        "inputQualityWeight": 0.7,
        "toolQualityWeight": 0.2,
        "skillWeight": 0.1,
        "randomWeight": 0
      },
      "chance": 1.0
    },
    {
      "resourceId": "sawdust",
      "baseQuantity": [1, 2],
      "qualityFactors": {
        "inputQualityWeight": 0,
        "toolQualityWeight": 0,
        "skillWeight": 0,
        "randomWeight": 0
      },
      "chance": 0.7
    }
  ],
  "tools": [
    {
      "toolType": "cutting",
      "qualityMin": 0
    }
  ],
  "workstation": "workbench",
  "craftTime": 30,
  "energyCost": 5,
  "difficultyLevel": 1,
  "tags": ["basic", "construction"]
}
```

### 6.2 制作过程

制作系统的核心逻辑：

```typescript
function attemptCrafting(
  recipeId: string,
  player: Player,
  inventory: Inventory,
  selectedTools: Tool[],
  workstation: Building | null
): CraftingResult {
  const recipe = getRecipe(recipeId);
  if (!recipe) return { success: false, message: "未知的配方。" };
  
  // 检查解锁条件
  if (recipe.unlockCondition && !checkUnlockCondition(recipe.unlockCondition, player)) {
    return { success: false, message: "你还没有掌握这个配方。" };
  }
  
  // 检查工作台
  if (recipe.workstation && (!workstation || workstation.type !== recipe.workstation)) {
    return { success: false, message: `需要${getWorkstationName(recipe.workstation)}才能制作。` };
  }
  
  // 检查工具
  if (recipe.tools && !checkTools(recipe.tools, selectedTools)) {
    return { success: false, message: "你没有所需的工具。" };
  }
  
  // 检查原料
  const missingInputs = checkInputs(recipe.inputs, inventory);
  if (missingInputs.length > 0) {
    return { 
      success: false, 
      message: `缺少材料: ${missingInputs.map(m => `${m.name} x${m.missing}`).join(', ')}` 
    };
  }
  
  // 检查能量
  if (player.energy < recipe.energyCost) {
    return { success: false, message: "你太疲惫了，无法完成这项工作。" };
  }
  
  // 消耗原料
  const consumedInputs = consumeInputs(recipe.inputs, inventory);
  
  // 消耗工具耐久
  const toolResults = useCraftingTools(recipe, selectedTools);
  
  // 消耗能量
  player.energy -= recipe.energyCost;
  
  // 计算产出
  const craftOutputs = calculateOutputs(
    recipe, 
    consumedInputs,
    selectedTools,
    player.skills
  );
  
  // 添加到库存
  const addResults = addOutputsToInventory(craftOutputs, inventory);
  
  // 增加技能经验
  const skillGain = addCraftingExperience(player, recipe);
  
  // 生成结果描述
  const description = generateCraftingDescription(
    recipe,
    craftOutputs,
    toolResults,
    skillGain
  );
  
  return {
    success: true,
    message: description,
    outputs: craftOutputs,
    toolResults,
    skillGain
  };
}
```

### 6.3 工作台

定义专用于资源加工的建筑：

```typescript
interface Workstation extends Building {
  allowedRecipeCategories: RecipeCategory[];
  qualityBonus: number;
  speedMultiplier: number;
  energyEfficiency: number;
  specialEffects?: WorkstationEffect[];
}

interface WorkstationEffect {
  type: WorkstationEffectType;
  resourceTypes?: string[];
  recipeTypes?: RecipeCategory[];
  value: number;
  description: string;
}

enum WorkstationEffectType {
  OutputQuantityBonus,
  OutputQualityBonus,
  ChanceBonus,
  ResourceConservation,
  ByproductBonus
}
```

工作台示例：

- **工作台**：基础制作站，适合简单加工
- **熔炉**：金属冶炼和玻璃制造
- **酿造站**：药水、饮料和化学品制作
- **纺织机**：布料和服装制作
- **高级工作台**：复杂机械和电子组件制作

### 6.4 自动化制作

使用自动化设备减少手动制作需求：

```typescript
interface AutoCrafter extends Building {
  recipe: string;          // 配方ID
  efficiency: number;      // 效率(与手动相比)
  qualityModifier: number; // 品质修正
  energySource: "manual" | "powered"; // 能源来源
  inputInventory: Inventory; // 输入仓库
  outputInventory: Inventory; // 输出仓库
  status: AutoCrafterStatus; // 当前状态
  
  update(deltaTime: number, energyAvailable: number): {
    energyUsed: number;
    craftingProgress: number;
    completedItems?: ResourceInstance[];
    statusUpdate: string;
  }
}

enum AutoCrafterStatus {
  Idle = "idle",
  Working = "working",
  MissingResource = "missing_resource",
  NoEnergy = "no_energy",
  OutputFull = "output_full",
  Error = "error"
}
```

自动化制作描述示例：

```
> 检查自动木板制作机
[自动木板制作机]
状态: 工作中
进度: 78%
输入: 木材 x27 (普通)
输出: 木板 x43 (普通), 锯末 x12 (普通)
能量消耗: 2单位/分钟
预计完成下一批次: 3分钟20秒
```

## 7. 与其他系统的集成

### 7.1 与生存系统集成

资源系统与生存需求的关联：

- **食物资源**：直接影响饥饿状态
- **水资源**：影响口渴状态
- **医疗资源**：影响健康恢复
- **建筑材料**：提供庇护和温度调节
- **燃料资源**：产生热量和光源

示例关联：

```typescript
function consumeFood(
  resourceId: string,
  player: Player
): ConsumptionResult {
  const resource = getResourceDefinition(resourceId);
  if (!resource.consumableProperties) {
    return { success: false, message: "这个物品不能食用。" };
  }
  
  const props = resource.consumableProperties;
  
  // 饥饿值变化
  if (props.hungerRestoration) {
    player.hunger = Math.min(100, player.hunger + props.hungerRestoration);
  }
  
  // 口渴值变化
  if (props.thirstRestoration) {
    player.thirst = Math.min(100, player.thirst + props.thirstRestoration);
  }
  
  // 能量变化
  if (props.energyEffect) {
    player.energy = Math.min(100, player.energy + props.energyEffect);
  }
  
  // 状态效果
  if (props.statusEffects) {
    props.statusEffects.forEach(effect => {
      applyStatusEffect(player, effect);
    });
  }
  
  // 生成描述
  const description = generateConsumptionDescription(resourceId, props);
  
  return {
    success: true,
    message: description,
    hungerRestored: props.hungerRestoration || 0,
    thirstRestored: props.thirstRestoration || 0,
    energyRestored: props.energyEffect || 0,
    statusEffects: props.statusEffects || []
  };
}
```

### 7.2 与建造系统集成

资源作为建造的基础材料：

```typescript
interface BuildingMaterial {
  resourceId: string;
  quantity: number;
  qualityMin: number;
  substitutions?: string[]; // 可替代材料
}

interface BuildingRecipe {
  id: string;
  name: string;
  description: string;
  category: BuildingCategory;
  materials: BuildingMaterial[];
  tools: RecipeTool[];
  buildTime: number;
  energyCost: number;
  unlockCondition?: UnlockCondition;
  placementConstraints: PlacementConstraint[];
  sizeRequirement: Size;
  results: BuildingResult;
}
```

建造过程示例：

```typescript
function attemptBuilding(
  buildingRecipeId: string,
  player: Player,
  inventory: Inventory,
  selectedTools: Tool[],
  location: Location,
  position: Position
): BuildingResult {
  const recipe = getBuildingRecipe(buildingRecipeId);
  
  // 检查材料
  const missingMaterials = checkBuildingMaterials(recipe.materials, inventory);
  if (missingMaterials.length > 0) {
    return { 
      success: false, 
      message: `缺少建造材料: ${missingMaterials.map(m => `${m.name} x${m.missing}`).join(', ')}` 
    };
  }
  
  // 检查工具
  // 检查位置约束
  // 检查能量
  
  // 消耗材料
  consumeBuildingMaterials(recipe.materials, inventory);
  
  // 开始建造过程(可能是即时或分阶段)
  const building = createBuilding(recipe, position, player.id);
  
  return {
    success: true,
    message: `你开始建造${recipe.name}。`,
    building: building
  };
}
```

### 7.3 与科技系统集成

资源在科技研究中的作用：

- **研究消耗**：特定资源用于解锁科技
- **科技解锁**：新科技解锁新资源获取和加工方法
- **效率提升**：科技提高资源获取和使用效率
- **稀有资源**：高级科技可能发现异常资源

```typescript
interface TechnologyResource {
  resourceId: string;
  quantity: number;
  consumed: boolean; // 是否消耗
}

interface TechnologyRecipe {
  id: string;
  name: string;
  description: string;
  resources: TechnologyResource[];
  researchPoints: number;
  researchTime: number;
  prerequisites: string[];
  unlocks: TechnologyUnlock[];
}

interface TechnologyUnlock {
  type: "resource" | "recipe" | "building" | "efficiency" | "special";
  targetId: string;
  description: string;
}
```

科技研究示例：

```
> 研究"高级金属冶炼"
研究"高级金属冶炼"需要:
- 铁块 x5
- 铜块 x5
- 研究点 30
- 时间: 4小时

解锁:
- 新资源: 钢材
- 新配方: 钢铁冶炼, 合金制造
- 效率提升: 金属工具耐久度+50%

是否开始研究? (Y/N) Y

你开始研究高级金属冶炼技术。将铁块和铜块样本放入研究台，开始进行一系列实验。
预计完成时间: 4小时。
```

### 7.4 与自动化系统集成

资源在自动化系统中的流动：

```typescript
interface ResourceFlow {
  sourceId: string;        // 来源建筑ID
  targetId: string;        // 目标建筑ID
  resourceId: string;      // 资源类型
  transferRate: number;    // 传输速率
  maxBuffer: number;       // 缓冲区大小
  currentBuffer: number;   // 当前缓冲区
  priority: number;        // 优先级
  condition?: FlowCondition; // 流动条件
}

interface FlowCondition {
  type: "amount" | "proportion" | "quality" | "signal";
  targetId: string;
  comparison: "lt" | "le" | "eq" | "ge" | "gt";
  value: number;
}
```

自动化资源流示例：

```
> 检查资源流网络
[资源流网络状态]
1. 自动伐木机 -> 木材存储箱
   资源: 木材
   传输率: 5/分钟
   状态: 正常传输中
   
2. 木材存储箱 -> 自动木板加工机
   资源: 木材
   传输率: 4/分钟
   状态: 正常传输中
   
3. 自动木板加工机 -> 木板存储箱
   资源: 木板
   传输率: 6/分钟
   状态: 正常传输中
   
4. 自动木板加工机 -> 锯末收集器
   资源: 锯末
   传输率: 2/分钟
   状态: 接收方接近满载
```

## 8. MVP实现计划

### 8.1 资源系统MVP范围

初始版本将包含：

- **基础资源类型**：10-15种关键资源
- **简单资源属性**：基础属性和品质系统
- **手动收集机制**：基础收集指令和反馈
- **基础背包系统**：有限容量，简单分类
- **简单衰变系统**：食物和有机物腐烂
- **基础制作系统**：手动制作和简单工作台
- **基础文本描述**：资源描述和收集反馈

### 8.2 后续扩展计划

MVP后的扩展重点：

- **自动化收集设施**
- **高级存储系统**
- **复杂资源加工链**
- **异常资源及效果**
- **资源交易系统**
- **完整衰变和保存系统**
- **丰富的文本反馈**

## 9. 平衡考量

### 9.1 资源稀缺度

设计原则：

- 基础生存资源应相对容易获取
- 建造资源需要适当的时间投入
- 高级资源应有明显的获取挑战
- 异常资源应稀有且获取有风险

```typescript
enum ResourceScarcity {
  Abundant,    // 极易获取
  Common,      // 常见
  Uncommon,    // 不常见
  Rare,        // 稀有
  VeryRare,    // 非常稀有
  Exceptional, // 异常稀有
  Unique       // 唯一
}

const resourceBaseGenerationRate: Record<ResourceScarcity, number> = {
  [ResourceScarcity.Abundant]: 10.0,    // 每分钟最多10单位
  [ResourceScarcity.Common]: 5.0,       // 每分钟最多5单位
  [ResourceScarcity.Uncommon]: 2.0,     // 每分钟最多2单位
  [ResourceScarcity.Rare]: 0.5,         // 每分钟最多0.5单位
  [ResourceScarcity.VeryRare]: 0.1,     // 每分钟最多0.1单位
  [ResourceScarcity.Exceptional]: 0.01, // 每分钟最多0.01单位
  [ResourceScarcity.Unique]: 0          // 无法自然生成
};
```

### 9.2 资源转化效率

资源转化的设计原则：

- 基础资源到高级资源的转化应有明确价值增长
- 高效率转化通常需要更多能源和更高技术
- 资源链越长，最终产物价值越高
- 自动化应比手动略低效但省时
- 部分转化可产生有用的副产物

示例转化率：

```
原材料 -> 基础加工品: 1:1 至 1:1.5 转化率
基础加工品 -> 组件: 2:1 至 3:1 转化率
组件 -> 高级制品: 3:1 至 5:1 转化率
多组件 -> 特殊物品: 可能有显著价值提升
```

### 9.3 平衡测试指标

衡量资源系统平衡性的关键指标：

- **收集时间**：获取不同资源所需时间
- **存储压力**：存储容量与资源生成量比
- **转化价值**：投入产出比
- **稀缺感**：玩家对资源稀缺的感知
- **自动化投资回报**：自动化设备投资回收期
- **消耗速率**：各类资源消耗与获取速率比

## 10. 参考与灵感来源

- **像素生存游戏**的资源分层与制作系统
- **工厂建设游戏**的自动化资源处理链
- **模拟经营游戏**的资源经济平衡
- **文字MUD游戏**的资源描述系统
- **Roguelike游戏**的资源随机性与风险管理 