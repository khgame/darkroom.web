import type { GameState, Quest } from "./model.ts";
import { QUESTS } from "./rpg-content.ts";

export const RETURN_STORIES: Quest[] = [
  {
    id: "bridge-watch",
    name: "桥头的轮值",
    zone: "river",
    text: "河岸的人没有离开。他们想把这条曾经只能逃命的路，变成可以来往的路。",
    choices: [
      {
        id: "keepers",
        label: "留下轮值的守桥人",
        description: "河岸远征生命损失减少25%；集水器产水增加20%。",
        cost: { wood: 18, fiber: 6, food: 6 },
        rewards: { water: 8, knowledge: 6 },
        outcome:
          "两岸把守桥的名字排在同一块木板上。桥头有热水，也有愿意等到最后一个人过河的人。",
      },
      {
        id: "ferry",
        label: "让渡口运送旧物",
        description: "在河岸搜索旧物时额外寻找一件，仍受背包负重限制。",
        cost: { wood: 12, metal: 4, gear: 2 },
        rewards: { scrap: 4, knowledge: 6 },
        outcome:
          "守闸人把旧船修成平底货艇。漂走的工具重新上了岸，河流第一次带回东西，而不是带走它们。",
      },
    ],
  },
  {
    id: "town-table",
    name: "旧镇的空桌",
    zone: "ruins",
    text: "苇带来了一张空桌。铃把从雪路记下的名字放在上面，还有一个位置，留给尚未回来的人。",
    choices: [
      {
        id: "archive",
        label: "把空桌留给记忆",
        description: "档案室知识产量增加25%，与原有记忆和营地加成共同生效。",
        cost: { wood: 12, fiber: 8, knowledge: 12 },
        rewards: { knowledge: 8 },
        outcome:
          "每一个名字下面都留下了空白。后来的人可以写下自己的话，不必再从别人的缺席中猜测真相。",
      },
      {
        id: "repair",
        label: "把空桌变成修理台",
        description: "苇整理发电机的接点：相同电力产量，木材消耗减少25%。",
        cost: { metal: 6, circuit: 3, scrap: 8 },
        rewards: { gear: 2, knowledge: 8 },
        outcome:
          "苇不再把旧钥匙攥在手心。他教铃辨认每一处接点，让会修东西的人能够教会下一个人。",
      },
    ],
  },
  {
    id: "night-path",
    name: "观星台的夜路",
    zone: "observatory",
    text: "守灯人重新爬上了观星台。今晚没有人需要逃跑，他们终于可以决定，明天该怎样走。",
    choices: [
      {
        id: "lamps",
        label: "沿旧路留下灯",
        description:
          "所有地点远征的理智损失减少25%，与守夜符文和传承共同生效。",
        cost: { charge: 8, circuit: 3, wood: 12 },
        rewards: { knowledge: 10 },
        outcome:
          "每盏灯只照亮下一盏灯。路没有因此变短，但夜里走路的人，终于不用假装自己不害怕。",
      },
      {
        id: "chart",
        label: "把近路画给后来的人",
        description:
          "所有地点远征耗时减少15%；搜索、主线旅途和仪式保持原耗时。",
        cost: { knowledge: 16, fiber: 8, crystal: 3 },
        rewards: { knowledge: 10 },
        outcome:
          "铃把地图的边角压平。上面没有英雄的名字，只有可以避开的陡坡、能取水的地方与回来的方向。",
      },
    ],
  },
];
export const ALL_QUESTS = [...QUESTS, ...RETURN_STORIES];

export function returnStoryText(s: GameState, id: string): string {
  if (id === "bridge-watch")
    return (
      (s.campaign.choices.bridge === "shared"
        ? "你搭的木桥还在。守闸人把门板磨平，铃发现桥头已经有人留下了第一壶热水。"
        : "索道仍只能让一个人通过。守闸人没有责怪你，他把一条旧船拖到岸边，问能否让下一次过河不再像逃命。") +
      "两岸都愿意出力，但这批物资只能先做一件事。"
    );
  if (id === "town-table")
    return (
      (s.campaign.choices.ledger === "truth"
        ? "苇在旧镇读过了那一页账。有人仍不愿坐在他身边，但这一次，没有人需要猜发生过什么。"
        : "那一页账没有被拿到众人面前。苇带来的名单却留下了每个值班人的位置，他愿意从修好一件东西开始。") +
      "铃搬来一张空桌：是让它留下名字，还是重新放上工具？"
    );
  if (id === "night-path")
    return (
      (s.campaign.choices.power === "share"
        ? "两条旧线都亮着微弱的灯。守灯人说，昨夜下游也有人按约定回应。"
        : "雪脊的灯很亮，下游仍要在天黑之前赶路。守灯人把自己的备用灯放在桌上，没有替你作决定。") +
      "新的电力和纸张，只够先做一张夜路图：留灯，还是指明近路？"
    );
  return ALL_QUESTS.find((q) => q.id === id)?.text || "";
}

export function returnEffects(s: GameState, zone = "") {
  return {
    water: s.quests["bridge-watch"] === "keepers" ? 1.2 : 1,
    damage:
      zone === "river" && s.quests["bridge-watch"] === "keepers" ? 0.75 : 1,
    loot: zone === "river" && s.quests["bridge-watch"] === "ferry" ? 1 : 0,
    knowledge: s.quests["town-table"] === "archive" ? 1.25 : 1,
    fuel: s.quests["town-table"] === "repair" ? 0.75 : 1,
    sanity: s.quests["night-path"] === "lamps" ? 0.75 : 1,
    travel: s.quests["night-path"] === "chart" ? 0.85 : 1,
  };
}
