import type {
  Building,
  Cost,
  JunkId,
  Quest,
  Recipe,
  SpecialId,
  Technology,
} from "./model.ts";

export const SPECIAL: {
  id: SpecialId;
  letter: string;
  name: string;
  effect: string;
}[] = [
  {
    id: "strength",
    letter: "S",
    name: "力量",
    effect: "每3点额外力量，采集 +1；每点额外力量，背包容量 +4。",
  },
  {
    id: "perception",
    letter: "P",
    name: "感知",
    effect: "每点额外感知，搜索多带回一件旧物的概率 +6%。",
  },
  {
    id: "endurance",
    letter: "E",
    name: "耐力",
    effect: "每点额外耐力，生存消耗 −2%，远征生命损失 −3%。",
  },
  {
    id: "charisma",
    letter: "C",
    name: "魅力",
    effect: "说服河岸居民需要3点；连接山下聚落需要4点。",
  },
  {
    id: "intelligence",
    letter: "I",
    name: "智力",
    effect: "每点额外智力，研究耗时 −3%，经验 +5%；3点可修复记忆匣。",
  },
  {
    id: "agility",
    letter: "A",
    name: "敏捷",
    effect: "每点额外敏捷，探索耗时 −3%，采集间隔 −4%。",
  },
  {
    id: "luck",
    letter: "L",
    name: "幸运",
    effect: "每点额外幸运，优先挑选含电子元件旧物的概率 +4%。",
  },
];
export const JUNK: {
  id: JunkId;
  name: string;
  description: string;
  weight: number;
  salvage: Cost;
  rare?: boolean;
}[] = [
  {
    id: "can",
    name: "压扁的铁盒",
    description: "背面的保质期，写着一个不再存在的年份。",
    weight: 1,
    salvage: { scrap: 2 },
  },
  {
    id: "radio",
    name: "失声的收音机",
    description: "指针停在一个没有台名的频率。",
    weight: 3,
    salvage: { scrap: 2, circuit: 2 },
    rare: true,
  },
  {
    id: "cell",
    name: "裂纹电池",
    description: "触点仍有微弱的温度。",
    weight: 2,
    salvage: { circuit: 2, scrap: 1 },
    rare: true,
  },
  {
    id: "coat",
    name: "褪色的工装",
    description: "口袋里缝着名字，雨水把它洗去了。",
    weight: 2,
    salvage: { fiber: 4, scrap: 1 },
  },
  {
    id: "wrench",
    name: "锈蚀扳手",
    description: "有人曾用它，把一座城市拧紧。",
    weight: 2,
    salvage: { scrap: 4, metal: 1 },
  },
  {
    id: "clock",
    name: "停摆的座钟",
    description: "玻璃裂开了，齿轮还完整。",
    weight: 3,
    salvage: { scrap: 2, gear: 1 },
    rare: true,
  },
];
export const LOOT: Record<string, JunkId[]> = {
  forest: ["can", "coat", "can", "wrench", "cell"],
  river: ["can", "wrench", "coat", "radio", "cell"],
  quarry: ["wrench", "can", "wrench", "cell", "clock"],
  ruins: ["radio", "can", "clock", "coat", "cell"],
  marsh: ["coat", "can", "cell", "radio", "wrench"],
  observatory: ["cell", "radio", "clock", "wrench", "cell"],
  rift: ["clock", "cell", "radio", "coat", "cell"],
};
export const RPG_TECHNOLOGIES: Technology[] = [
  {
    id: "agents",
    name: "营地代理",
    description: "旧信号里留着一份调度程序。给它目标，也给它衡量结果的办法。",
    unlock:
      "信号室开启策略推演：比较备料速度与补给余量，采用经过测试的调度策略",
    cost: { knowledge: 10, circuit: 2, gear: 1 },
    seconds: 25,
    requires: ["electronics", "automation"],
  },
  {
    id: "salvage",
    name: "旧物拆解",
    description: "有些东西还没坏，只是失去了原来的用途。",
    unlock: "开启废墟搜索、拆解与拆解台",
    cost: { knowledge: 3, wood: 5 },
    seconds: 15,
    requires: ["tools"],
  },
  {
    id: "electronics",
    name: "旧世电学",
    description: "把失声的电路接回去。光，曾经还有别的来源。",
    unlock: "开启发电机、信号室、电力与新配方",
    cost: { knowledge: 8, circuit: 3, scrap: 4 },
    seconds: 30,
    requires: ["gears", "salvage"],
  },
];
export const RPG_BUILDINGS: Building[] = [
  {
    id: "recycler",
    name: "拆解台",
    description: "把废弃物分门别类，让每一块残骸重新有用。",
    effect: "每30秒拆解一件普通旧物；保留收音机、电池和座钟",
    cost: { wood: 18, stone: 10, scrap: 6 },
    seconds: 20,
    requires: ["salvage"],
    max: 1,
  },
  {
    id: "generator",
    name: "手摇发电机",
    description: "你转动曲柄，黑暗里亮起一枚绿色指示灯。",
    effect: "每分钟 +3 电力，消耗1木材；储电上限30",
    cost: { wood: 20, metal: 4, scrap: 8, circuit: 2 },
    seconds: 25,
    requires: ["electronics"],
    max: 1,
  },
  {
    id: "radio",
    name: "信号室",
    description: "天线越过屋脊。沙沙声中，偶尔有人叫出地名。",
    effect: "每分钟 +2 知识，消耗1电力；开启山下聚落的故事",
    cost: { metal: 4, scrap: 10, circuit: 4 },
    seconds: 30,
    requires: ["electronics"],
    max: 1,
  },
];
export const RPG_RECIPES: Recipe[] = [
  {
    id: "salvage-gear",
    name: "翻修齿轮",
    description: "用拆解所得的零件，替代铁锭制作齿轮。",
    cost: { scrap: 5, wood: 2 },
    output: { gear: 1 },
    seconds: 7,
    requires: ["gears", "salvage"],
  },
  {
    id: "converter",
    name: "组装换能器",
    description: "消耗储电，把线圈稳定成两枚可用于信标的晶体。",
    cost: { circuit: 3, charge: 5, metal: 2 },
    output: { crystal: 2 },
    seconds: 12,
    requires: ["electronics"],
  },
];
export const QUESTS: Quest[] = [
  {
    id: "river-help",
    name: "河岸的求救",
    zone: "river",
    text: "水轮旁的布条写着：下游还有人。供水阀坏了，两个营地却各自守着一段管道。你可以修好它，也可以改变他们的关系。",
    choices: [
      {
        id: "repair",
        label: "修好共同的水阀",
        description: "集水器永久增产10%；居民送来补给。",
        cost: { scrap: 6, circuit: 1, water: 4 },
        rewards: { knowledge: 6, food: 8 },
        outcome: "清水重新流向两岸。他们在水轮旁挂起一盏灯，给你留着。",
      },
      {
        id: "unite",
        label: "让两岸共享泉眼",
        description: "需要魅力3；集水器永久增产20%。",
        cost: { water: 2 },
        rewards: { knowledge: 8 },
        check: { attribute: "charisma", value: 3 },
        outcome: "你让他们坐在同一张桌边。第二天，两岸开始轮流守护水轮。",
      },
      {
        id: "strip",
        label: "带走控制器",
        description: "获得元件；供水不会恢复。",
        cost: {},
        rewards: { circuit: 4, scrap: 3, knowledge: 4 },
        outcome: "你的背包沉了一些。布条还留在原地，水轮依旧没有转动。",
      },
    ],
  },
  {
    id: "memory",
    name: "旧镇的记忆匣",
    zone: "ruins",
    text: "地下档案里有一只仍在低声播放的匣子。它没有地图，却保存着居民出发前留下的声音。你能让谁听见它？",
    choices: [
      {
        id: "restore",
        label: "修复，留下所有名字",
        description: "需要智力3；档案室永久增产20%。",
        cost: { circuit: 2, scrap: 4 },
        rewards: { knowledge: 10, gear: 2 },
        check: { attribute: "intelligence", value: 3 },
        outcome: "你修好了播放头。失落的名字终于按原来的顺序，回到档案里。",
      },
      {
        id: "broadcast",
        label: "把声音送进夜空",
        description: "需要信号室；档案室增产10%，获得大量知识。",
        cost: { charge: 2 },
        rewards: { knowledge: 12, circuit: 2 },
        building: "radio",
        outcome: "你广播了那些名字。凌晨，山下传来回应：我们记得他们。",
      },
      {
        id: "trade",
        label: "用它交换生存物资",
        description: "记忆匣离开营地；获得铁锭和食物。",
        cost: {},
        rewards: { metal: 8, food: 5 },
        outcome: "来客带走了匣子。你留下了过冬的材料，和一句未能听完的话。",
      },
    ],
  },
  {
    id: "settlement",
    name: "山下的聚落",
    building: "radio",
    text: "信号室收到一串真实的坐标。山下的人问：信标亮起之后，你会带走光，还是把它留下？回答需要行动。",
    choices: [
      {
        id: "shelter",
        label: "建一处共同的避难所",
        description: "所有自动生产效率 +15%；结局留下共同营地。",
        cost: { wood: 25, stone: 20, metal: 4, scrap: 8 },
        rewards: { knowledge: 10, food: 10 },
        outcome:
          "山下的屋顶接在一起。归途不再只是一条离开的路，也成为可以留下的地方。",
      },
      {
        id: "network",
        label: "让每个营地都能回应",
        description: "需要魅力4；知识生产 +30%，收音机留下共同频道。",
        cost: { water: 8, charge: 3 },
        rewards: { circuit: 4, knowledge: 8 },
        check: { attribute: "charisma", value: 4 },
        outcome:
          "你为每一个营地调好频率。没人拥有这条频道，但每个人都能被听见。",
      },
      {
        id: "control",
        label: "保留信号的控制权",
        description: "需要智力3；立刻获得知识和零件，信号只通向你的营地。",
        cost: { charge: 4 },
        rewards: { knowledge: 18, scrap: 12 },
        check: { attribute: "intelligence", value: 3 },
        outcome: "你锁住了发射机。光变得更亮，回应却逐渐少了。",
      },
    ],
  },
];

export const PRESETS: {
  name: string;
  description: string;
  points: SpecialId[];
}[] = [
  {
    name: "拾荒者",
    description: "力量4 / 感知3 / 幸运3",
    points: [
      "strength",
      "strength",
      "strength",
      "perception",
      "perception",
      "luck",
      "luck",
    ],
  },
  {
    name: "工程师",
    description: "智力5 / 敏捷3 / 耐力2",
    points: [
      "intelligence",
      "intelligence",
      "intelligence",
      "intelligence",
      "agility",
      "agility",
      "endurance",
    ],
  },
  {
    name: "交涉者",
    description: "魅力4 / 智力3 / 耐力3",
    points: [
      "charisma",
      "charisma",
      "charisma",
      "intelligence",
      "intelligence",
      "endurance",
      "endurance",
    ],
  },
];
