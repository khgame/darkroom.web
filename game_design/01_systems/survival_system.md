# 小黑屋生存系统设计

本文档详细描述"小黑屋"游戏的生存系统设计，包括玩家需求、状态效果和环境交互机制。作为游戏核心玩法支柱之一，生存系统为玩家提供短期目标和压力，推动资源收集和发展循环。

## 1. 系统概述

### 1.1 设计目标

- 为玩家提供多层次的生存挑战
- 创造短期紧迫感和长期规划需求
- 通过生存需求推动游戏探索和发展
- 确保生存挑战随游戏进展合理扩展
- 保持生存压力与玩家能力的平衡

### 1.2 生存系统架构

生存系统包含四个核心子系统：

1. **需求系统**：管理饥饿、口渴等基础需求
2. **健康系统**：处理生命值、伤害和恢复
3. **状态效果系统**：应用临时状态和效果
4. **理智系统**：处理心理健康和异常感知

这些系统相互连接，共同创造复杂而连贯的生存体验。

## 2. 需求系统

### 2.1 基础需求

玩家需要管理以下基础需求：

| 需求类型 | 描述 | 消耗速率 | 严重后果 |
|---------|------|----------|----------|
| 饥饿度 | 食物需求 | 每5分钟-10% | 生命值损失，移动速度降低 |
| 口渴度 | 水分需求 | 每3分钟-10% | 生命值损失，精确度降低 |
| 体温 | 身体温度 | 环境依赖 | 生命值损失，行动迟缓 |
| 疲劳度 | 精力消耗 | 活动依赖 | 工作效率降低，判断力下降 |
| 理智度 | 心理健康 | 事件触发 | 幻觉，失控行为，异常感知 |

#### 2.1.1 饥饿度

```typescript
interface HungerComponent extends Component {
  currentValue: number; // 0-100
  maxValue: number;
  depletionRate: number; // 单位时间消耗
  lastUpdateTime: number;
}

class HungerSystem extends System {
  update(entities: Entity[], deltaTime: number): void {
    // 减少饥饿值
    // 检查临界值触发效果
    // 应用状态修改
  }
}
```

- **饥饿阈值效果**：
  - 75%+：健康状态，无负面效果
  - 50-75%：轻微饥饿，轻微体力消耗增加
  - 25-50%：中度饥饿，移动速度-15%
  - 10-25%：严重饥饿，移动速度-30%，每分钟生命值-1%
  - 0-10%：饥饿濒死，移动速度-50%，每分钟生命值-3%

#### 2.1.2 口渴度

- 与饥饿度类似机制，但消耗更快
- 口渴对精确度和专注力影响更大
- 极度口渴会导致幻觉和判断力下降

#### 2.1.3 体温系统

```typescript
interface TemperatureComponent extends Component {
  currentTemp: number; // 体温值
  envResistance: number; // 环境抵抗力
  clothing: ClothingEffect[]; // 穿戴装备提供的保护
}

interface EnvironmentTempProvider {
  getTemperatureAt(x: number, y: number, time: GameTime): number;
}
```

- **温度影响因素**：
  - 环境基础温度（生物群系和时间）
  - 临近热源（火堆、炉子）
  - 天气条件（雨、雪）
  - 穿戴装备
  - 建筑物内外

- **温度状态**：
  - 极寒：严重生命损失，行动极度迟缓
  - 寒冷：轻微生命损失，行动迟缓
  - 凉爽：轻微疲劳增加
  - 适宜：无效果
  - 温暖：轻微疲劳减少
  - 炎热：口渴加速，轻微生命损失
  - 酷热：严重口渴加速，中度生命损失

#### 2.1.4 疲劳系统

```typescript
interface FatigueComponent extends Component {
  currentFatigue: number; // 0-100
  restingRate: number; // 休息恢复速率
  activeRate: number; // 活动消耗速率
}
```

- **疲劳影响**：
  - 活动类型对疲劳增长的影响
  - 睡眠和休息对疲劳恢复的影响
  - 舒适度对休息效率的修正
  - 食物和药物对疲劳的临时影响

- **疲劳效果**：
  - 轻度疲劳：工作效率-10%
  - 中度疲劳：工作效率-25%，移动速度-10%
  - 重度疲劳：工作效率-50%，移动速度-25%，理智恢复-50%
  - 极度疲劳：随机失控行为，工作效率-75%，幻觉几率增加

### 2.2 高级需求

随着游戏进展，将解锁以下高级需求：

| 需求类型 | 解锁条件 | 作用 |
|---------|----------|------|
| 舒适度 | 基础家具研究 | 影响疲劳恢复和理智维持 |
| 卫生度 | 基础医疗研究 | 影响疾病抵抗和社交互动 |
| 满足感 | 进阶烹饪研究 | 影响心情和效率加成 |
| 娱乐需求 | 娱乐设施研究 | 影响理智恢复和倦怠度 |

#### 2.2.1 舒适度系统

```typescript
interface ComfortComponent extends Component {
  baseValue: number;
  environmentModifiers: ComfortModifier[];
  
  calculateTotal(): number;
}

interface ComfortProvider extends Component {
  radius: number; // 影响范围
  comfortValue: number; // 提供的舒适度
  stackingType: StackingType; // 如何与其他提供者叠加
}
```

- **舒适来源**：
  - 家具质量和类型
  - 环境装饰物
  - 建筑材质和尺寸
  - 光照水平和声音

## 3. 健康系统

### 3.1 生命值机制

```typescript
interface HealthComponent extends Component {
  currentHealth: number;
  maxHealth: number;
  regenerationRate: number;
  resistances: Record<DamageType, number>; // 伤害抗性
}
```

- **生命值特性**：
  - 默认最大值100
  - 根据需求状态自然恢复或损失
  - 可被装备和状态效果修改

### 3.2 伤害系统

```typescript
interface DamageEvent {
  source: DamageSource;
  target: Entity;
  amount: number;
  type: DamageType;
  resistReduction: number; // 抗性穿透
}

enum DamageType {
  Physical,
  Cold,
  Heat,
  Poison,
  Psychic,
  Eldritch // 克苏鲁元素的伤害类型
}
```

- **伤害计算流程**：
  1. 确定基础伤害
  2. 应用源增益修正
  3. 计算目标抗性
  4. 应用状态效果修正
  5. 应用抗性穿透
  6. 计算最终伤害

### 3.3 医疗与恢复

```typescript
interface HealingEffect {
  instantAmount: number; // 立即恢复
  overTimeAmount: number; // 持续恢复总量
  duration: number; // 持续时间
  tickRate: number; // 恢复间隔
}
```

- **恢复来源**：
  - 食物和饮料
  - 医疗物品
  - 休息和睡眠
  - 特殊建筑效果
  - 科技解锁能力

### 3.4 状态条件和疾病

```typescript
interface ConditionComponent extends Component {
  activeConditions: Map<ConditionType, Condition>;
  immunity: Map<ConditionType, number>; // 免疫力水平
}

interface Condition {
  type: ConditionType;
  severity: number; // 0-1严重程度
  duration: number; // 持续时间
  effects: StatusEffect[]; // 效果列表
  progression: ConditionProgression; // 恶化或改善规则
}
```

- **常见状态条件**：
  - 感染：增加疲劳，降低最大生命值
  - 中毒：持续伤害，降低工作效率
  - 骨折：移动速度减慢，增加疲劳
  - 失温：持续体温下降，增加饥饿消耗
  - 中暑：持续口渴增加，降低理智恢复

## 4. 状态效果系统

### 4.1 状态效果架构

```typescript
interface StatusEffectComponent extends Component {
  activeEffects: StatusEffect[]; // 当前活动效果
}

interface StatusEffect {
  id: string;
  name: string;
  duration: number; // -1表示永久
  intensity: number; // 效果强度
  modifiers: StatModifier[]; // 属性修改
  periodic?: PeriodicEffect; // 周期性效果
  visualEffect?: VisualEffectData; // 视觉反馈
}
```

### 4.2 状态效果类型

#### 4.2.1 属性修改效果

```typescript
interface StatModifier {
  stat: StatType; // 目标属性
  operation: ModOperation; // 加减乘除
  value: number; // 修改值
}

enum ModOperation {
  Add,
  Subtract,
  Multiply,
  Divide,
  Set
}
```

#### 4.2.2 周期性效果

```typescript
interface PeriodicEffect {
  interval: number; // 触发间隔
  effect: EffectCallback; // 效果函数
  data: any; // 效果数据
}
```

#### 4.2.3 触发效果

```typescript
interface TriggerEffect {
  triggerCondition: TriggerCondition;
  effect: EffectCallback;
  cooldown: number; // 触发冷却
}
```

### 4.3 常见状态效果

- **正面效果**：
  - 饱食：饥饿度降低速度减少50%
  - 温暖：体温恢复加速，抵抗寒冷
  - 专注：工作效率+20%
  - 精力充沛：移动速度+15%，疲劳积累-30%
  - 灵感：科研速度+25%

- **负面效果**：
  - 中毒：每30秒损失2生命值，持续5分钟
  - 眩晕：移动速度-50%，精确度-70%
  - 虚弱：携带重量-30%，攻击力-20%
  - 失明：视野范围减少70%
  - 恐惧：理智损失速度+100%，随机逃跑行为

- **中性/复合效果**：
  - 肾上腺素：移动速度+30%，攻击+20%，但精确度-15%
  - 疯狂洞察：理智-30%，但发现隐藏物品概率+100%
  - 异常感知：理智持续下降，但能看见隐藏实体

## 5. 理智系统

### 5.1 理智基础机制

```typescript
interface SanityComponent extends Component {
  currentSanity: number; // 0-100
  maxSanity: number;
  recoveryRate: number;
  trauma: number; // 0-100，影响恢复速度和最大值
  insightLevel: number; // 克苏鲁知识水平
}
```

- **理智值特征**：
  - 默认最大值为100
  - 基础恢复速度：安全环境中每分钟+1
  - 受环境、事件和状态影响

### 5.2 理智影响因素

- **降低理智的因素**：
  - 黑暗环境
  - 遭遇超自然实体
  - 使用奥术物品
  - 接触异常区域
  - 剧烈疼痛和恐惧
  - 饥饿和疲劳
  - 社交孤立

- **恢复理智的因素**：
  - 光亮环境
  - 舒适区域
  - 艺术和娱乐
  - 成功完成任务
  - 社交互动
  - 安全感
  - 特殊食物和药剂

### 5.3 理智阈值效果

根据理智值，玩家会体验不同等级的效果：

| 理智水平 | 状态 | 效果 |
|---------|------|------|
| 81-100% | 清醒 | 正常游戏体验，完全清晰视野 |
| 61-80% | 焦虑 | 轻微视觉扭曲，偶尔听到声音 |
| 41-60% | 不安 | 中等视觉畸变，NPC对话变化，梦魇增加 |
| 21-40% | 妄想 | 严重视觉和听觉幻觉，伪生物出现，难以区分真实 |
| 1-20% | 疯狂 | 完全扭曲的感知，随机行为，真实怪物变形 |
| 0% | 崩溃 | 临时失控，可能导致自我伤害或触发特殊事件 |

### 5.4 洞察机制

```typescript
interface InsightComponent extends Component {
  insightPoints: number;
  discoveredEntities: Set<string>;
  unlockedKnowledge: Set<string>;
}
```

- **洞察与理智的关系**：
  - 洞察增加会临时降低理智
  - 洞察打开新的互动和研究选项
  - 高洞察降低某些事件的理智伤害
  - 洞察解锁特殊科技和物品

## 6. 环境互动系统

### 6.1 环境类型

```typescript
interface EnvironmentData {
  type: EnvironmentType;
  baseTemperature: number;
  temperatureVariation: number; // 温度波动
  hazards: EnvironmentHazard[];
  comfortModifier: number;
  lightLevel: number; // 0-100
  resourceModifiers: Map<ResourceType, number>; // 资源丰度修正
}
```

- **主要环境类型**：
  - 安全区域
  - 探索区域
  - 危险区域
  - 异常区域（克苏鲁影响）

### 6.2 环境危害

```typescript
interface EnvironmentHazard {
  type: HazardType;
  intensity: number; // 0-100
  radius: number;
  effect: StatusEffect;
  visualCue: VisualCueType;
}
```

- **危害类型示例**：
  - 辐射区域
  - 极端温度区
  - 有毒气体
  - 异常重力
  - 现实扭曲
  - 时间异常

### 6.3 天气系统

```typescript
interface WeatherState {
  type: WeatherType;
  intensity: number; // 0-100
  duration: number;
  effects: StatusEffect[];
  visualEffects: VisualEffect[];
}
```

- **天气对生存的影响**：
  - 雨天：降低体温，增加湿度
  - 雪天：严重降低体温，减慢移动
  - 雾天：视野减少，方向感降低
  - 风暴：伤害风险，建筑损坏
  - 异常天气：特殊效果，高理智伤害

### 6.4 昼夜系统

```typescript
interface DayNightCycle {
  totalDayLength: number; // 秒
  timeOfDay: number; // 0-1，0=午夜，0.5=正午
  moonPhase: MoonPhase;
  
  getAmbientLight(): number; // 环境光强度
  getDaylightFactor(): number; // 日照因子
  isBetween(startTime: number, endTime: number): boolean; // 时间检查
}
```

- **昼夜对生存的影响**：
  - 黑暗降低视野和理智
  - 夜间温度降低
  - 夜间敌对生物增加
  - 特定资源在特定时间出现
  - 月相对异常事件的影响

## 7. MVP实现计划

### 7.1 MVP范围

最小可行产品阶段将实现：

1. **核心需求系统**
   - 饥饿和健康状态
   - 基础温度影响
   - 简化的理智系统

2. **简化的状态效果**
   - 基本正面和负面效果
   - 简单视觉反馈

3. **基础环境交互**
   - 昼夜循环
   - 简单天气效果
   - 基础环境类型

### 7.2 后期扩展计划

MVP之后将按优先级实现：

1. **完整需求系统**
   - 口渴和疲劳系统
   - 舒适度和卫生系统

2. **高级健康系统**
   - 疾病和状态条件
   - 复杂伤害类型

3. **完整理智系统**
   - 幻觉和感知变化
   - 洞察与知识机制

4. **复杂环境系统**
   - 完整天气和灾害
   - 区域特性和异常

## 8. 界面设计

### 8.1 需求指示器

```
+-----------------------------------+
|  [♥] 85/100  [🍖] 73%  [💧] 65%   |
|  [☀️] +2°C    [Zzz] 22%  [🧠] 90%  |
+-----------------------------------+
```

- 生命值：数字数值+图形条
- 饥饿度：百分比+颜色变化
- 温度：相对值+趋势指示
- 额外指示器根据游戏进展解锁

### 8.2 状态效果显示

```
+-----------------------------------+
| 状态: [发烧↓] [温暖↑] [专注↑]     |
+-----------------------------------+
```

- 图标+持续时间指示
- 上下箭头表示正面/负面
- 鼠标悬停显示详细信息
- 重要状态有屏幕视觉效果

### 8.3 环境信息

- 天气图标和效果
- 时间和日期显示
- 环境温度指示
- 危险警告标识

## 9. 平衡考虑

### 9.1 难度平衡

- **生存压力曲线**：
  - 早期：高压力，基础需求主导
  - 中期：中等压力，自动化开始分担
  - 后期：特定挑战，环境危害主导

- **资源消耗与获取平衡**：
  - 食物和水的消耗速率与获取难度
  - 环境温度与防护能力
  - 危害频率与防御能力

### 9.2 进度与自动化关系

- 自动化应减少但不消除生存压力
- 新区域提供新的生存挑战
- 高级需求随科技进步解锁
- 异常事件和现象保持挑战性

## 10. 与其他系统的集成

### 10.1 与建造系统

- 建筑提供环境保护和需求恢复
- 建筑质量影响舒适度和效率
- 特殊建筑解锁特殊生存能力

### 10.2 与科技系统

- 科技解锁改进的生存设备
- 研究提供更有效的资源利用
- 特殊科技改变生存机制

### 10.3 与自动化系统

- 自动化食物生产和处理
- 环境控制系统
- 自动医疗和维护系统

### 10.4 与Roguelike元素

- 每次死亡重置基础生存状态
- 命运点数解锁永久生存能力
- 随机世界生成不同生存挑战

## 附录：数据表

### A. 食物参考表

| 食物 | 饥饿恢复 | 特殊效果 | 保质期 |
|------|----------|----------|--------|
| 生肉 | 20% | 10%食物中毒几率 | 2天 |
| 烤肉 | 35% | 5%力量提升 | 5天 |
| 蔬菜 | 15% | 加速健康恢复 | 7天 |
| 浆果 | 10% | 轻微理智恢复 | 3天 |
| 罐头 | 25% | 无 | 永久 |
| 高级料理 | 50% | 综合正面效果 | 10天 |

### B. 温度参考表

| 温度范围 | 效果 | 保护方法 |
|---------|------|----------|
| 极寒(<-20°C) | 每分钟-3生命值，移动-50% | 特殊防寒服，热源 |
| 寒冷(-20°C至0°C) | 每分钟-1生命值，移动-20% | 防寒服，火堆 |
| 凉爽(0°C至15°C) | 疲劳增长+10% | 基础衣物 |
| 适宜(15°C至25°C) | 无效果 | 不需要 |
| 温暖(25°C至35°C) | 口渴增长+10% | 阴凉处，轻便衣物 |
| 炎热(35°C至45°C) | 每分钟-1生命值，口渴+30% | 冷却系统，特殊服装 |
| 酷热(>45°C) | 每分钟-3生命值，口渴+50% | 高级冷却系统，避难所 | 