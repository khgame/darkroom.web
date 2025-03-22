# 小黑屋环境系统设计

本文档详细描述"小黑屋"纯文字游戏的环境系统设计，包括环境类型、气候天气、时间变化、地形特性以及这些因素如何影响游戏玩法。作为一款纯文字游戏，环境描述对于创造沉浸式体验至关重要。

## 1. 系统概述

### 1.1 设计目标

- **文本沉浸感**：通过丰富的文本描述创造身临其境的环境体验
- **动态变化**：环境会随时间和玩家行为而改变
- **生存影响**：环境直接影响玩家的生存条件和资源可得性
- **探索动机**：多样化的环境鼓励玩家探索
- **风险与机遇**：危险环境通常伴随着稀有资源和特殊发现
- **循环变化**：日夜更替和季节变化形成游戏长期循环

### 1.2 环境系统架构

环境系统包含以下核心子系统：

1. **位置系统**：定义不同区域和位置
2. **地形系统**：描述地形特征和通行性
3. **天气系统**：模拟天气状况及其影响
4. **时间系统**：管理游戏内时间流逝和周期变化
5. **环境效果系统**：处理环境对玩家和资源的影响
6. **环境描述生成器**：根据当前环境状态生成描述文本

## 2. 位置与地形系统

### 2.1 位置结构

游戏世界采用区域-位置的两级结构：

```typescript
interface Region {
  id: string;              // 区域唯一标识符
  name: string;            // 区域名称
  description: string;     // 区域整体描述
  dangerLevel: number;     // 危险等级(0-10)
  discoveryStatus: DiscoveryStatus; // 发现状态
  locations: Location[];   // 包含的位置
  connections: RegionConnection[]; // 与其他区域的连接
  environmentalFactors: EnvironmentalFactor[]; // 环境特性
  availableResources: RegionResource[]; // 可获取资源
  specialEvents?: SpecialEvent[]; // 特殊事件
}

interface Location {
  id: string;              // 位置唯一标识符
  name: string;            // 位置名称
  description: string;     // 位置描述
  regionId: string;        // 所属区域
  locationType: LocationType; // 位置类型
  terrain: TerrainType;    // 地形类型
  discoveryStatus: DiscoveryStatus; // 发现状态
  connections: LocationConnection[]; // 与其他位置的连接
  resourceDensity: Record<string, number>; // 资源密度
  buildingConstraints: BuildingConstraint[]; // 建造限制
  environmentalEffects: EnvironmentalEffect[]; // 环境效果
  harvestableResources: HarvestableResource[]; // 可收获资源
  events?: LocationEvent[]; // 位置特定事件
}
```

### 2.2 位置类型

游戏中包含多种类型的位置：

#### 2.2.1 自然位置

- **森林**：木材和植物资源丰富，容易迷路
- **草原**：视野开阔，植物纤维资源丰富
- **山地**：矿物资源丰富，但移动消耗较大
- **湖泊**：水资源和鱼类资源丰富
- **洞穴**：矿物资源丰富，但黑暗且危险
- **荒地**：资源稀少，但有特殊发现机会
- **沼泽**：特殊植物和生物，但移动困难且危险

#### 2.2.2 人工位置

- **废墟**：可发现特殊物品和技术碎片
- **神秘遗迹**：包含异常能量和奇特现象
- **废弃实验室**：高科技物品和异常资源
- **避难所遗址**：基础生存物资和建筑材料

### 2.3 地形特性

每种地形具有独特特性：

```typescript
interface TerrainType {
  id: string;              // 地形ID
  name: string;            // 地形名称
  description: string;     // 地形描述
  movementCost: number;    // 移动消耗倍率
  visibility: number;      // 视野范围修正
  resourceModifiers: Record<string, number>; // 资源生成修正
  buildingModifiers: Record<string, number>; // 建筑效率修正
  weatherEffects: Record<string, number>;    // 天气影响修正
  hazards: TerrainHazard[]; // 地形危险
  tags: string[];          // 地形标签
}

interface TerrainHazard {
  type: HazardType;        // 危险类型
  probability: number;     // 触发概率
  severity: number;        // 严重程度
  description: string;     // 危险描述
  effects: HazardEffect[]; // 危险效果
}
```

地形示例：

```json
{
  "id": "dense_forest",
  "name": "茂密森林",
  "description": "高大的树木密集地生长着，枝叶遮蔽了大部分阳光。地面覆盖着厚厚的腐殖质和各种蘑菇。",
  "movementCost": 1.5,
  "visibility": 0.7,
  "resourceModifiers": {
    "wood": 1.5,
    "fruit": 1.2,
    "herb": 1.3,
    "stone": 0.5,
    "metal_ore": 0.3
  },
  "buildingModifiers": {
    "shelter": 1.2,
    "storage": 1.0,
    "workshop": 0.8
  },
  "weatherEffects": {
    "rain": 0.7,
    "wind": 0.6,
    "heat": 0.8,
    "cold": 0.9
  },
  "hazards": [
    {
      "type": "fall",
      "probability": 0.05,
      "severity": 1,
      "description": "你被一根隐藏的树根绊倒，摔了一跤。",
      "effects": [
        {
          "type": "damage",
          "target": "player.health",
          "value": 2
        },
        {
          "type": "status",
          "status": "minor_injury",
          "duration": 30
        }
      ]
    },
    {
      "type": "wildlife",
      "probability": 0.03,
      "severity": 2,
      "description": "一只野兽从灌木丛中冲出，向你扑来！",
      "effects": []
    }
  ],
  "tags": ["forest", "lush", "shelter", "resources", "wood", "herbs"]
}
```

### 2.4 位置连接与探索

位置之间通过连接形成网络：

```typescript
interface LocationConnection {
  sourceId: string;        // 起始位置
  targetId: string;        // 目标位置
  distance: number;        // 距离
  difficulty: number;      // 难度
  travelTime: number;      // 基础移动时间(分钟)
  requiredItems?: RequiredItem[]; // 所需物品
  discoveryStatus: DiscoveryStatus; // 发现状态
  hazards?: ConnectionHazard[]; // 路径危险
  description: string;     // 路径描述
}

enum DiscoveryStatus {
  Unknown,       // 未知
  Rumored,       // 听说过
  Discovered,    // 已发现
  Explored,      // 已探索
  WellKnown      // 熟知
}
```

探索机制示例：

```typescript
function exploreLocation(
  locationId: string,
  player: Player,
  gameState: GameState
): ExplorationResult {
  const location = gameState.locations.get(locationId);
  if (!location) return { success: false, message: "位置不存在。" };
  
  // 检查位置当前探索状态
  if (location.discoveryStatus === DiscoveryStatus.Unknown) {
    return { success: false, message: "你不知道这个地方在哪里。" };
  }
  
  // 计算探索时间和能量消耗
  const baseTime = 30; // 基础30分钟
  const timeModifier = getTimeModifier(location, gameState.currentTime, gameState.weather);
  const exploreTime = baseTime * timeModifier;
  
  const energyCost = 10 * location.terrain.movementCost;
  
  // 检查玩家能量
  if (player.energy < energyCost) {
    return { success: false, message: "你太疲惫了，无法探索这个区域。" };
  }
  
  // 消耗能量
  player.energy -= energyCost;
  
  // 生成探索结果
  const discoveries = generateDiscoveries(location, player.skills);
  
  // 更新位置状态
  updateLocationDiscoveryStatus(location, discoveries);
  
  // 触发可能的事件
  const events = triggerExplorationEvents(location, player);
  
  // 生成探索描述
  const description = generateExplorationDescription(location, discoveries, events);
  
  return {
    success: true,
    timeElapsed: exploreTime,
    energyUsed: energyCost,
    discoveries,
    events,
    message: description
  };
}
```

探索命令示例：

```
> 探索 茂密森林
你花了45分钟仔细探索茂密森林。

在探索过程中，你在厚厚的腐殖质下发现了几处蘑菇丛，可以采集食用。你
还注意到几棵树上有野蜂筑巢，如果有合适的工具，你可以收集蜂蜜。

探索中你发现了一条向东北方向延伸的小径，似乎通往山脉的方向。

能量消耗: -15
新发现: 蘑菇采集点, 蜂巢, 东北方向小径
```

## 3. 天气与时间系统

### 3.1 天气类型

游戏世界具有多种天气状态：

```typescript
interface WeatherType {
  id: string;              // 天气ID
  name: string;            // 天气名称
  description: string;     // 天气描述
  probability: number;     // 基础出现概率
  duration: [number, number]; // 持续时间范围(小时)
  seasonModifiers: Record<Season, number>; // 季节影响
  regionModifiers: Record<string, number>; // 区域特定影响
  resourceModifiers: Record<string, number>; // 资源收集修正
  movementModifier: number; // 移动速度修正
  visibilityModifier: number; // 视野修正
  temperatureOffset: number; // 温度影响
  playerEffects: WeatherPlayerEffect[]; // 对玩家的影响
  progressionConditions?: ProgressionCondition[]; // 天气变化条件
  tags: string[];          // 天气标签
}

interface WeatherPlayerEffect {
  target: string;          // 影响目标属性
  type: "constant" | "rate"; // 影响类型
  value: number;           // 影响值
  condition?: string;      // 触发条件
}
```

基础天气类型：

- **晴朗**：基础状态，无特殊效果
- **多云**：轻微降低温度和光照
- **雨**：影响移动、提高水资源获取、降低某些工作效率
- **大雨**：显著阻碍移动和视野，增加危险概率
- **雷暴**：危险天气，增加遭雷击风险，但可收集特殊资源
- **大雾**：严重限制视野，增加迷路概率
- **酷热**：增加口渴速率，某些区域可能引发火灾
- **严寒**：增加体温流失，冻结水源
- **雪**：覆盖资源点，减缓移动，但留下痕迹

天气描述示例：

```json
{
  "id": "heavy_rain",
  "name": "大雨",
  "description": "倾盆大雨从天而降，地面形成了一个个小水洼。雨声震耳欲聋，几乎难以听清其他声音。",
  "probability": 0.15,
  "duration": [2, 6],
  "seasonModifiers": {
    "spring": 1.5,
    "summer": 1.2,
    "autumn": 1.0,
    "winter": 0.3
  },
  "regionModifiers": {
    "forest": 1.2,
    "mountain": 0.8,
    "plain": 1.0,
    "desert": 0.1
  },
  "resourceModifiers": {
    "wood": 0.7,
    "stone": 0.8,
    "water": 2.0,
    "herb": 0.5,
    "fruit": 0.3
  },
  "movementModifier": 0.6,
  "visibilityModifier": 0.5,
  "temperatureOffset": -5,
  "playerEffects": [
    {
      "target": "wetness",
      "type": "constant",
      "value": 100,
      "condition": "outdoors"
    },
    {
      "target": "body_temp",
      "type": "rate",
      "value": -0.5,
      "condition": "wetness > 50 && no_shelter"
    }
  ],
  "progressionConditions": [
    {
      "nextWeather": "cloudy",
      "probability": 0.7,
      "conditions": []
    },
    {
      "nextWeather": "storm",
      "probability": 0.2,
      "conditions": ["temperature > 25"]
    }
  ],
  "tags": ["rain", "wet", "water", "loud", "poor_visibility"]
}
```

### 3.2 天气转变系统

天气会随时间动态变化：

```typescript
function updateWeather(
  gameState: GameState,
  deltaTime: number
): WeatherChangeResult | null {
  const currentWeather = gameState.currentWeather;
  const region = gameState.regions.get(gameState.player.currentRegion);
  
  // 检查当前天气已持续时间
  gameState.weatherDuration += deltaTime;
  
  // 未达到最小持续时间，不变化
  if (gameState.weatherDuration < currentWeather.duration[0] * 60) {
    return null;
  }
  
  // 计算天气变化概率
  const baseChangeProbability = calculateWeatherChangeProbability(
    gameState.weatherDuration,
    currentWeather.duration
  );
  
  // 考虑季节、区域、时间等因素
  const adjustedProbability = applyWeatherChangeModifiers(
    baseChangeProbability,
    gameState.currentSeason,
    region,
    gameState.currentTime
  );
  
  // 随机决定是否改变天气
  if (Math.random() > adjustedProbability) {
    return null;
  }
  
  // 选择下一个天气
  const nextWeather = selectNextWeather(
    currentWeather,
    gameState.currentSeason,
    region,
    gameState.temperature
  );
  
  // 生成天气变化描述
  const description = generateWeatherChangeDescription(
    currentWeather,
    nextWeather,
    gameState.currentTime,
    region
  );
  
  // 更新游戏状态
  gameState.currentWeather = nextWeather;
  gameState.weatherDuration = 0;
  
  return {
    oldWeather: currentWeather,
    newWeather: nextWeather,
    message: description,
    effects: calculateWeatherChangeEffects(currentWeather, nextWeather)
  };
}
```

天气变化描述示例：

```
> [时间流逝]
天空中的云越来越厚，太阳的光线渐渐被遮蔽。空气中的湿度明显增加，你
感觉到即将有雨水降临。

天气变化: 晴朗 -> 多云
```

### 3.3 时间系统

游戏内时间流动与现实不同步：

```typescript
interface GameTime {
  year: number;            // 年
  season: Season;          // 季节
  day: number;             // 天数
  hour: number;            // 小时
  minute: number;          // 分钟
  totalMinutes: number;    // 总分钟数(用于计算)
  dayPhase: DayPhase;      // 日间阶段
  
  // 方法
  advance(minutes: number): TimeChangeResult;
  formatTime(): string;    // 格式化时间显示
  isBetween(startHour: number, endHour: number): boolean;
}

enum Season {
  Spring,
  Summer,
  Autumn,
  Winter
}

enum DayPhase {
  Dawn,       // 黎明
  Morning,    // 早晨
  Noon,       // 正午
  Afternoon,  // 下午
  Evening,    // 傍晚
  Dusk,       // 黄昏
  Night,      // 夜晚
  DeepNight   // 深夜
}
```

时间系统特性：

- **可变时间流速**：不同活动有不同时间流速
- **日夜循环**：影响视野、温度和生物活动
- **季节变化**：影响温度、资源生成和天气概率
- **时间依赖事件**：特定时间触发特定事件
- **时间感知系统**：玩家可能会失去时间感知

时间描述示例：

```
> 检查时间
现在是春季第7天的下午，大约14:30左右。阳光仍然强烈，预计还有约4小时
会变黑。

> [时间流逝]
天色渐渐变暗，太阳开始西沉。光线变得柔和，周围的环境披上了一层金色。
傍晚已经来临，你需要考虑夜间安排。

时间变化: 下午 -> 傍晚
```

## 4. 环境影响系统

### 4.1 环境对玩家的影响

环境直接影响玩家状态：

```typescript
interface EnvironmentalEffect {
  id: string;              // 效果ID
  name: string;            // 效果名称
  description: string;     // 效果描述
  targetAttributes: AttributeEffect[]; // 影响的属性
  conditions: EffectCondition[]; // 触发条件
  duration: number;        // 持续时间(-1表示持续生效)
  intensity: number;       // 强度(1-10)
  resistances: Resistance[]; // 可减轻效果的方式
}

interface AttributeEffect {
  attribute: string;       // 目标属性
  type: "value" | "rate";  // 影响类型(直接值或变化率)
  value: number;           // 影响值
  maxCap?: number;         // 影响上限
}
```

环境影响示例：

- **温度影响**：环境温度影响玩家体温
  ```typescript
  function updateBodyTemperature(
    player: Player,
    environment: Environment,
    deltaTime: number
  ): void {
    // 基础环境温度
    let environmentTemp = environment.baseTemperature;
    
    // 应用天气修正
    environmentTemp += environment.currentWeather.temperatureOffset;
    
    // 应用时间修正
    environmentTemp += getTimeTemperatureOffset(environment.currentTime);
    
    // 应用区域修正
    environmentTemp += getRegionTemperatureOffset(environment.currentRegion);
    
    // 计算温差
    const tempDifference = environmentTemp - player.bodyTemperature;
    
    // 基础体温变化率
    let tempChangeRate = tempDifference * 0.02;
    
    // 应用衣物保温效果
    tempChangeRate *= getClothingTemperatureModifier(player.equipment);
    
    // 应用庇护所效果
    tempChangeRate *= getShelterTemperatureModifier(player.currentShelter);
    
    // 应用状态效果
    tempChangeRate *= getStatusTemperatureModifier(player.statuses);
    
    // 计算实际体温变化
    const actualChange = tempChangeRate * deltaTime;
    
    // 更新玩家体温
    player.bodyTemperature = clamp(
      player.bodyTemperature + actualChange,
      MIN_BODY_TEMPERATURE,
      MAX_BODY_TEMPERATURE
    );
    
    // 检查危险体温
    checkTemperatureEffects(player);
  }
  ```

- **光照影响**：影响视野和心理状态
  ```typescript
  function calculateVisibility(
    baseVisibility: number,
    environment: Environment,
    playerEquipment: Equipment
  ): number {
    // 基础视野
    let visibility = baseVisibility;
    
    // 应用时间修正
    visibility *= getDayPhaseVisibilityModifier(environment.currentTime.dayPhase);
    
    // 应用天气修正
    visibility *= environment.currentWeather.visibilityModifier;
    
    // 应用地形修正
    visibility *= environment.currentTerrain.visibility;
    
    // 应用光源修正
    visibility *= getLightSourceVisibilityBonus(playerEquipment, environment);
    
    // 应用状态修正
    visibility *= getStatusVisibilityModifier(player.statuses);
    
    return clamp(visibility, MIN_VISIBILITY, MAX_VISIBILITY);
  }
  ```

- **地形危险**：某些地形具有特殊危险
  ```typescript
  function checkTerrainHazards(
    player: Player,
    terrain: TerrainType,
    deltaTime: number
  ): HazardEvent[] {
    const results: HazardEvent[] = [];
    
    terrain.hazards.forEach(hazard => {
      // 计算触发概率
      const triggerChance = hazard.probability * (deltaTime / 60); // 转换为每分钟概率
      
      // 随机检查是否触发
      if (Math.random() < triggerChance) {
        // 生成危险事件
        const event = generateHazardEvent(hazard, player);
        
        // 应用效果
        applyHazardEffects(hazard.effects, player);
        
        // 记录结果
        results.push(event);
      }
    });
    
    return results;
  }
  ```

### 4.2 环境对资源的影响

环境因素影响资源生成和可获取性：

```typescript
function calculateResourceAvailability(
  resourceId: string,
  location: Location,
  environmentalConditions: EnvironmentalConditions
): number {
  const baseAvailability = location.resourceDensity[resourceId] || 0;
  if (baseAvailability <= 0) return 0;
  
  let availability = baseAvailability;
  
  // 应用季节修正
  const seasonMod = getSeasonResourceModifier(
    resourceId,
    environmentalConditions.season
  );
  availability *= seasonMod;
  
  // 应用天气修正
  const weatherMod = environmentalConditions.currentWeather.resourceModifiers[resourceId] || 1.0;
  availability *= weatherMod;
  
  // 应用时间修正
  const timeMod = getTimeResourceModifier(
    resourceId,
    environmentalConditions.currentTime.dayPhase
  );
  availability *= timeMod;
  
  // 应用资源枯竭修正
  const depletionMod = getResourceDepletionModifier(
    resourceId,
    location.harvestHistory
  );
  availability *= depletionMod;
  
  return Math.max(0, availability);
}
```

资源再生系统：

```typescript
function updateResourceRegeneration(
  location: Location,
  environmentalConditions: EnvironmentalConditions,
  deltaTime: number
): void {
  // 遍历位置所有资源
  Object.keys(location.resourceDensity).forEach(resourceId => {
    const resourceDef = getResourceDefinition(resourceId);
    
    // 检查资源是否可再生
    if (!resourceDef.regeneration) return;
    
    // 获取当前采集历史
    const harvestHistory = location.harvestHistory[resourceId] || {
      lastHarvestTime: 0,
      totalHarvested: 0,
      currentLevel: location.resourceDensity[resourceId]
    };
    
    // 已达最大值，不需要再生
    if (harvestHistory.currentLevel >= location.resourceDensity[resourceId]) {
      return;
    }
    
    // 计算再生速率
    let regenRate = resourceDef.regeneration.baseRate;
    
    // 应用环境修正
    regenRate *= getEnvironmentalRegenModifier(
      resourceId,
      environmentalConditions
    );
    
    // 计算实际再生量
    const actualRegen = regenRate * (deltaTime / (60 * 24)); // 转换为天为单位
    
    // 更新资源等级
    harvestHistory.currentLevel = Math.min(
      harvestHistory.currentLevel + actualRegen,
      location.resourceDensity[resourceId]
    );
    
    // 保存回历史记录
    location.harvestHistory[resourceId] = harvestHistory;
  });
}
```

## 5. 环境描述生成器

纯文字游戏中，环境描述至关重要：

```typescript
function generateEnvironmentDescription(
  location: Location,
  environmentalConditions: EnvironmentalConditions,
  player: Player
): string {
  // 基础位置描述
  let description = getLocationBaseDescription(location, player.discoveryLevel[location.id]);
  
  // 添加时间描述
  description += ' ' + getTimeDescription(environmentalConditions.currentTime);
  
  // 添加天气描述
  description += ' ' + getWeatherDescription(environmentalConditions.currentWeather);
  
  // 添加环境特效描述
  const effectsDescription = getEnvironmentalEffectsDescription(
    location,
    environmentalConditions
  );
  if (effectsDescription) {
    description += ' ' + effectsDescription;
  }
  
  // 添加可见资源描述
  const visibleResources = getVisibleResources(
    location,
    player.perception,
    environmentalConditions
  );
  
  if (visibleResources.length > 0) {
    description += '\n\n' + generateResourcesDescription(visibleResources);
  }
  
  // 添加可见连接描述
  const visibleConnections = getVisibleConnections(
    location,
    player.exploration[location.id] || 0,
    environmentalConditions
  );
  
  if (visibleConnections.length > 0) {
    description += '\n\n' + generateConnectionsDescription(visibleConnections);
  }
  
  return description;
}
```

环境描述示例：

```
> 查看周围
你身处茂密森林的深处。高大的树木形成了一片浓密的树冠，阳光只能从缝隙
中零星地洒落下来。脚下是松软的腐殖质，点缀着各色小蘑菇和地衣。

现在是下午时分，阳光以一种倾斜的角度穿过枝叶，在地面形成斑驳的光影。
天气晴朗，微风轻拂，树叶发出沙沙的声响。

向西大约能看到一条小溪，水声潺潺。北边树木稀疏，似乎那里的地势更高。
东南方向有动物踩出的小径，可能通往更深的森林区域。

明显可见的资源:
- 几丛可采集的野生浆果
- 散落的干燥树枝
- 一片可收集的药用蘑菇

你注意到不远处有几株结实的树木，适合砍伐获取木材。
``` 