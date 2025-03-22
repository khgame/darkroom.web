# 小黑屋文本内容库与模板系统设计

本文档详细描述"小黑屋"纯文字游戏的文本内容管理系统设计。作为一款以文本为主要表达和交互方式的游戏，精心设计的文本内容库和动态生成系统至关重要，直接影响游戏体验的沉浸感和可读性。

## 1. 文本系统设计目标

### 1.1 核心目标

- **高质量内容**：提供精炼、有氛围感的文本描述
- **多样性**：避免重复性文本，保持新鲜感
- **动态性**：根据游戏状态和玩家行为生成相关文本
- **一致性**：保持语调、风格和术语的一致
- **可扩展性**：便于添加新内容和修改现有内容
- **本地化支持**：设计支持多语言的文本系统架构

### 1.2 实现策略

- 基于模板的文本生成系统
- 分层文本内容库结构
- 上下文感知的文本选择算法
- 变量替换和条件文本机制
- 分类和标签系统便于内容管理

## 2. 文本内容库结构

### 2.1 内容库组织

```
text_content/
├── core/                 # 核心系统文本
│   ├── ui.json           # 界面元素文本
│   ├── tutorial.json     # 教程文本
│   └── system.json       # 系统消息
│
├── world/                # 世界描述文本
│   ├── locations.json    # 位置描述
│   ├── environment.json  # 环境描述
│   └── weather.json      # 天气和时间描述
│
├── entities/             # 实体相关文本
│   ├── player.json       # 玩家状态描述
│   ├── creatures.json    # 生物描述
│   └── objects.json      # 物体描述
│
├── gameplay/             # 游戏玩法文本
│   ├── resources.json    # 资源描述
│   ├── crafting.json     # 制作过程描述
│   ├── building.json     # 建筑描述
│   ├── technology.json   # 科技描述
│   └── automation.json   # 自动化描述
│
├── events/               # 事件文本
│   ├── discoveries.json  # 发现事件
│   ├── encounters.json   # 遭遇事件
│   ├── disasters.json    # 灾难事件
│   └── mysteries.json    # 神秘事件
│
└── flavor/               # 风味文本
    ├── lore.json         # 世界观背景
    ├── thoughts.json     # 角色思考
    └── ambient.json      # 环境氛围描述
```

### 2.2 内容条目结构

```typescript
interface TextEntry {
  id: string;              // 唯一标识符
  text: string | string[]; // 单条文本或文本变体数组
  tags: string[];          // 内容标签(用于过滤和选择)
  conditions?: Condition[]; // 显示条件
  weight?: number;         // 出现权重(默认1)
  cooldown?: number;       // 重复冷却时间
  context?: ContextType;   // 适用上下文
  createdAt: string;       // 创建时间戳
  updatedAt: string;       // 更新时间戳
}

// 示例文本条目
{
  "id": "location.forest.enter",
  "text": [
    "你步入一片幽暗的森林。高大的树木在头顶交织成一片绿色的穹顶，偶尔有阳光透过缝隙洒落。",
    "森林的气息扑面而来，潮湿的空气中混合着腐殖质和新鲜植物的气味。树枝间传来鸟类的鸣叫。",
    "你踏上松软的林间小径，周围的树木越发茂密。空气中弥漫着植物的清香，却也带着一丝神秘感。"
  ],
  "tags": ["forest", "exploration", "peaceful", "day"],
  "conditions": [
    { "type": "time", "value": "day" },
    { "type": "weather", "value": "clear" }
  ],
  "weight": 1.5,
  "cooldown": 50,
  "context": "location_enter",
  "createdAt": "2023-05-15T10:30:00Z",
  "updatedAt": "2023-05-15T10:30:00Z"
}
```

## 3. 模板系统

### 3.1 模板定义

模板是包含变量占位符的文本结构，可以根据游戏状态动态填充。

```typescript
interface TextTemplate {
  id: string;              // 模板ID
  template: string;        // 含占位符的模板字符串
  variables: Variable[];   // 变量定义
  fallback?: string;       // 无法解析时的备用文本
  tags: string[];          // 模板标签
  category: string;        // 模板类别
}

interface Variable {
  name: string;            // 变量名
  type: VariableType;      // 变量类型
  required: boolean;       // 是否必需
  default?: any;           // 默认值
  options?: any[];         // 可选值列表(枚举类型)
}

enum VariableType {
  String,
  Number,
  Boolean,
  Object,
  Array,
  EntityReference,
  ResourceCount,
  StatusValue
}
```

### 3.2 基础模板示例

```json
{
  "id": "resource.gather",
  "template": "你收集了{amount}{resource.name}。{if:amount>5}这是一次丰收！{endif}",
  "variables": [
    {
      "name": "amount",
      "type": "Number",
      "required": true
    },
    {
      "name": "resource",
      "type": "EntityReference",
      "required": true
    }
  ],
  "fallback": "你收集了一些资源。",
  "tags": ["resource", "gathering", "action_result"],
  "category": "gameplay"
}
```

### 3.3 模板语法规则

以下是模板中支持的语法特性：

#### 3.3.1 变量替换

使用花括号`{variable}`表示变量：

```
你的{stat.name}降低了{amount}点。
```

#### 3.3.2 条件文本

使用`{if:condition}...{else}...{endif}`结构表示条件文本：

```
你的健康状况{if:health<20}非常糟糕{else if:health<50}不太理想{else}相当稳定{endif}。
```

#### 3.3.3 循环文本

使用`{for:item:collection}...{endfor}`结构表示循环文本：

```
你的背包中有：{for:item:inventory}{item.name}({item.quantity}){if:!last}, {endif}{endfor}。
```

#### 3.3.4 子模板引用

使用`{template:template_id:params}`引用其他模板：

```
{template:weather.description:time=currentTime,location=playerLocation}
```

#### 3.3.5 变量格式化

使用`{variable:format}`应用格式化：

```
距离上次饮食已经过去了{timeSinceLastMeal:duration}。
```

## 4. 文本生成系统

### 4.1 文本选择算法

```typescript
interface TextSelectionParams {
  category: string;        // 文本类别
  tags?: string[];         // 所需标签
  excludeTags?: string[];  // 排除标签
  context?: object;        // 上下文数据
  recentlyUsed?: string[]; // 最近使用的文本ID
  priority?: string[];     // 优先考虑的文本ID
}

class TextSelector {
  // 核心方法
  selectText(params: TextSelectionParams): TextEntry;
  filterByTags(entries: TextEntry[], includeTags: string[], excludeTags: string[]): TextEntry[];
  evaluateConditions(entry: TextEntry, context: object): boolean;
  applyWeights(entries: TextEntry[], context: object): WeightedEntry[];
  selectWeighted(entries: WeightedEntry[]): TextEntry;
}
```

### 4.2 上下文感知选择

文本选择考虑多种上下文因素：

1. **玩家状态**：健康、饥饿、理智等级
2. **环境因素**：位置、时间、天气
3. **游戏进展**：已解锁科技、建造的结构
4. **最近事件**：遭遇、发现、灾难
5. **玩家行动历史**：最近执行的命令、访问的地点

算法示例：

```typescript
function selectContextualText(category: string, context: GameContext): string {
  // 1. 获取类别下所有文本
  const allTexts = textDatabase.getByCategory(category);
  
  // 2. 过滤符合当前上下文条件的文本
  const validTexts = allTexts.filter(text => 
    evaluateConditions(text.conditions, context)
  );
  
  // 3. 排除最近使用过的文本
  const freshTexts = validTexts.filter(text => 
    !context.recentlyUsedTexts.includes(text.id)
  );
  
  // 4. 应用权重调整
  const weightedTexts = applyContextualWeights(freshTexts, context);
  
  // 5. 加权随机选择
  const selectedText = weightedRandom(weightedTexts);
  
  // 6. 记录已使用
  context.recentlyUsedTexts.push(selectedText.id);
  if (context.recentlyUsedTexts.length > MAX_HISTORY) {
    context.recentlyUsedTexts.shift();
  }
  
  // 7. 如果是文本数组，随机选择一个变体
  return Array.isArray(selectedText.text) 
    ? selectedText.text[Math.floor(Math.random() * selectedText.text.length)]
    : selectedText.text;
}
```

### 4.3 模板解析和渲染

```typescript
class TemplateRenderer {
  // 核心方法
  render(templateId: string, variables: Record<string, any>, context: GameContext): string;
  parseTemplate(template: string): TemplateNode[];
  evaluateCondition(condition: string, variables: Record<string, any>): boolean;
  formatVariable(value: any, format: string): string;
  resolveSubTemplates(text: string, variables: Record<string, any>, context: GameContext): string;
}

// 使用示例
const renderer = new TemplateRenderer();
const text = renderer.render("resource.gather", {
  amount: 7,
  resource: {
    name: "木材",
    quality: "普通"
  }
}, gameContext);

// 输出: "你收集了7木材。这是一次丰收！"
```

## 5. 文本内容具体分类

### 5.1 核心UI文本

- **菜单和界面标签**
- **按钮和交互元素**
- **状态指示器**
- **提示和教程**
- **错误和警告信息**

### 5.2 位置和环境描述

- **区域概述**（首次进入某区域）
- **详细描述**（仔细查看环境）
- **环境变化**（天气或时间变化）
- **特殊地点**（异常区域、资源丰富地点）
- **环境氛围**（背景描述）

### 5.3 物品和资源描述

- **物品名称与基本描述**
- **物品状态**（品质、耐久度）
- **使用效果**（食用、装备、消耗）
- **资源特性**（稀有度、特殊属性）
- **收集过程**（采集、挖掘、狩猎）

### 5.4 建筑和自动化描述

- **建筑外观**
- **建筑功能**
- **建筑状态**（运行中、闲置、损坏）
- **自动化过程**
- **生产效果**

### 5.5 事件和遭遇

- **发现新区域**
- **遭遇生物**
- **意外发现**
- **自然灾害**
- **异常现象**

### 5.6 状态反馈

- **健康变化**
- **饥饿和口渴**
- **疲劳状态**
- **理智波动**
- **技能使用**

### 5.7 科技和研究

- **研究过程**
- **突破描述**
- **技术效果**
- **失败尝试**
- **异常科技**

## 6. 文本多样性策略

### 6.1 变体系统

为常见文本提供多个变体版本，避免重复：

```json
{
  "id": "hunger.increase.mild",
  "text": [
    "你感到有些饥饿。",
    "你的肚子开始咕咕叫。",
    "一阵饥饿感袭来，提醒你该进食了。",
    "你开始考虑下一顿饭吃什么。",
    "空荡荡的胃部让你想起你已经有一段时间没吃东西了。"
  ],
  "tags": ["hunger", "status", "mild"],
  "context": "status_update"
}
```

### 6.2 组合文本策略

将句子分解成可组合部分，动态组合出多样化描述：

```typescript
interface SentencePattern {
  opening: string[];       // 开头部分
  subject: string[];       // 主语部分
  action: string[];        // 动作部分
  object: string[];        // 宾语部分
  modifier: string[];      // 修饰部分
  closing: string[];       // 结尾部分
}

// 示例：天气描述组合
const weatherPatterns: Record<WeatherType, SentencePattern> = {
  rain: {
    opening: [
      "外面",
      "天空中",
      "周围环境里",
      "你的上方"
    ],
    subject: [
      "雨滴",
      "雨水",
      "细雨",
      "雨点"
    ],
    action: [
      "落下",
      "轻敲",
      "敲打着",
      "冲刷着"
    ],
    object: [
      "地面",
      "你的庇护所",
      "周围的环境",
      "树叶"
    ],
    modifier: [
      "轻柔地",
      "不停地",
      "有节奏地",
      "缓慢但持续地"
    ],
    closing: [
      "形成了舒缓的背景声。",
      "让人感到一丝凉意。",
      "增添了一份宁静的氛围。",
      "使空气变得湿润清新。"
    ]
  }
};

function generateWeatherDescription(weather: WeatherType): string {
  const pattern = weatherPatterns[weather];
  return [
    randomSelect(pattern.opening),
    randomSelect(pattern.subject),
    randomSelect(pattern.action),
    randomSelect(pattern.object),
    randomSelect(pattern.modifier),
    randomSelect(pattern.closing)
  ].join(" ");
}
```

### 6.3 上下文变化策略

根据不同上下文提供不同描述：

```typescript
function getResourceDescription(resourceId: string, context: GameContext): string {
  const resource = resources.get(resourceId);
  const baseDescription = resource.description;
  
  // 根据玩家知识调整描述详细程度
  if (context.playerKnowledge[resourceId] < 0.3) {
    return baseDescription.basic; // 基础描述
  } else if (context.playerKnowledge[resourceId] < 0.7) {
    return baseDescription.intermediate; // 中级描述
  } else {
    return baseDescription.advanced; // 高级描述
  }
}
```

### 6.4 渐进式揭示

随着游戏进度逐步揭示更多内容：

```typescript
function getLocationDescription(locationId: string, visitCount: number): string {
  const location = locations.get(locationId);
  
  if (visitCount === 0) {
    return location.description.firstVisit; // 首次访问
  } else if (visitCount < 3) {
    return location.description.earlyVisits; // 初期访问
  } else if (visitCount < 10) {
    return location.description.familiarVisits; // 熟悉阶段
  } else {
    return location.description.wellKnown; // 非常熟悉
  }
}
```

## 7. 文本内容管理工具

### 7.1 内容创作工具

为内容创作者提供专用工具：

- 模板编辑器
- 实时预览功能
- 变量引用检查
- 文本变体管理
- 条件测试模拟器

### 7.2 内容验证

- 模板语法检查
- 变量引用完整性验证
- 内容完整性检查
- 命名一致性检查
- 重复内容检测

### 7.3 本地化支持

- 翻译管理系统
- 变量位置适配
- 条件文本调整
- 文化适应性修改
- 长度约束处理

## 8. 与其他系统的集成

### 8.1 与游戏状态系统

从游戏状态获取动态内容并及时反映变化：

```typescript
// 状态变化反馈
function generateStatusChangeText(statusType: StatusType, oldValue: number, newValue: number): string {
  const delta = newValue - oldValue;
  const statusTexts = textContent.getCategory(`status.${statusType}`);
  
  let severityTag: string;
  if (Math.abs(delta) < 10) severityTag = "minor";
  else if (Math.abs(delta) < 30) severityTag = "moderate";
  else severityTag = "major";
  
  let directionTag = delta > 0 ? "increase" : "decrease";
  
  return textSelector.select({
    category: `status.${statusType}`,
    tags: [directionTag, severityTag],
    context: {
      oldValue,
      newValue,
      delta: Math.abs(delta)
    }
  });
}
```

### 8.2 与事件系统

为游戏事件提供丰富的文本描述：

```typescript
function handleEventDescription(event: GameEvent): string {
  // 基本事件描述
  let description = textSelector.select({
    category: `event.${event.type}`,
    tags: event.tags,
    context: event.data
  });
  
  // 添加结果描述
  if (event.results && event.results.length > 0) {
    const resultTexts = event.results.map(result => {
      return textSelector.select({
        category: `event.result.${result.type}`,
        tags: result.tags,
        context: result.data
      });
    });
    
    description += "\n\n" + resultTexts.join("\n");
  }
  
  return description;
}
```

### 8.3 与成就和进度系统

进度提示和成就解锁通知：

```typescript
function generateAchievementText(achievementId: string): string {
  const achievement = achievements.get(achievementId);
  
  return textTemplates.render("achievement.unlocked", {
    name: achievement.name,
    description: achievement.description,
    reward: achievement.reward ? achievement.reward.description : null
  });
}
```

## 9. 实现计划

### 9.1 MVP范围

- 基础文本内容库结构
- 核心模板系统
- 简单变量替换和条件文本
- 基础上下文选择算法
- 必要的UI和状态文本
- 主要位置和资源描述

### 9.2 后续扩展

- 高级模板功能（循环、子模板）
- 复杂的上下文感知选择
- 组合文本策略
- 内容创作工具
- 完整的内容验证
- 本地化支持基础架构

## 10. 参考示例

### 10.1 位置描述示例

```json
{
  "id": "location.forest.dense",
  "text": [
    "茂密的树冠几乎完全遮蔽了阳光，林间弥漫着一种古老而神秘的气息。地面上覆盖着厚厚的腐殖质和苔藓，偶尔能看到奇特形状的蘑菇从中钻出。四周寂静得出奇，只有你的脚步声和偶尔的树枝断裂声打破这份宁静。",
    "这片森林深处树木高大而古老，它们的树干粗壮，盘根错节，像是在无声地诉说着千年的故事。林间空气湿润而沉重，带着泥土和植物腐烂的气味。偶尔有不明生物的叫声从远处传来，又迅速消失在寂静中。",
    "你的脚步陷入柔软的地表，周围的树木密集得难以辨别方向。斑驳的阳光只能从极少的缝隙中穿透，在地面形成微弱的光斑。一种被注视的感觉悄然而生，仿佛林中古老的灵魂正在审视这位闯入者。"
  ],
  "tags": ["forest", "dense", "exploration", "mysterious"],
  "conditions": [
    { "type": "time", "value": "day" },
    { "type": "weather", "not": "storm" },
    { "type": "player.status.sanity", "above": 40 }
  ],
  "context": "location_enter"
}
```

### 10.2 资源收集反馈

```json
{
  "id": "resource.wood.collect",
  "template": "{if:amount=1}你设法收集了一根{wood.quality}木材。{else}经过一番努力，你收集了{amount}单位{wood.quality}木材。{endif}{if:wood.quality='优质' && amount>3} 这是一次不错的收获，这些高质量的木材将对建造更坚固的结构很有帮助。{endif}{if:player.status.energy<20} 持续的劳作让你感到疲惫不堪。{endif}",
  "variables": [
    {
      "name": "amount",
      "type": "Number",
      "required": true
    },
    {
      "name": "wood",
      "type": "Object",
      "required": true
    },
    {
      "name": "player",
      "type": "Object",
      "required": true
    }
  ],
  "tags": ["resource", "wood", "collection"],
  "category": "gameplay"
}
```

### 10.3 状态变化描述

```json
{
  "id": "status.hunger.severe",
  "text": [
    "你的胃部疼痛不已，饥饿感几乎让你无法思考其他事情。你需要尽快找到食物。",
    "强烈的饥饿感如同利刃般折磨着你，每一步都变得异常艰难。",
    "你已经饿得头晕眼花，视线开始模糊。如果再不进食，你可能会失去意识。"
  ],
  "tags": ["hunger", "status", "severe", "warning"],
  "conditions": [
    { "type": "player.stats.hunger", "below": 15 }
  ],
  "context": "status_update"
}
```

## 11. 附录：文本风格指南

### 11.1 语言风格

- **简洁明了**：传达必要信息，避免冗长
- **氛围感**：通过适当的描述营造游戏氛围
- **一致性**：保持术语和表达方式的一致
- **渐进揭示**：逐步展示世界观和神秘元素

### 11.2 标点和格式

- 正确使用标点符号，确保可读性
- 重要信息可使用特殊格式（如强调或颜色）
- 保持段落简短，易于阅读
- 使用列表呈现多项信息

### 11.3 命名规范

- 文本ID使用点分隔层级：`category.subcategory.name`
- 变量名使用驼峰命名法：`playerHealth`
- 标签使用小写和下划线：`resource_gathering`

### 11.4 示例校对清单

- 拼写和语法检查
- 术语一致性验证
- 风格连贯性确认
- 变量引用完整性
- 条件逻辑正确性
- 上下文适应性评估 