import type { GameState, SpecialId } from "./model.ts";
import { packCapacity, rank } from "./character.ts";
import { gatherYield, gatherInterval, exploreSeconds, exploreRisk } from "./engine.ts";
import { TECHNOLOGIES } from "./content.ts";
import { QUESTS } from "./rpg-content.ts";

// Preview the very same character and world used by the action calculators.
export function attributePreview(s: GameState, id: SpecialId) {
  const next = { ...s, character: { ...s.character, attributes: {
    ...s.character.attributes, [id]: Math.min(10, s.character.attributes[id] + 1),
  } } };
  const measures = (state: GameState): [string, string][] => {
    const r = rank(state, id);
    switch (id) {
      case "strength": return [["拾取木材", `${gatherYield(state, "wood")}份`], ["旧物背包", `${packCapacity(state)}重量`]];
      case "perception": return [["搜索额外旧物", `${15 + r * 6}%概率`]];
      case "endurance": return [["生存消耗", `${100 - r * 2}%`], ["林缘最坏伤害", `${exploreRisk(state, "forest").damage.toFixed(1)}生命`]];
      case "charisma": return QUESTS.flatMap((q) => q.choices.filter((c) => c.check?.attribute === id)
        .map((c): [string, string] => [c.label, state.character.attributes[id] >= c.check!.value ? "可说服" : `需${c.check!.value}点`])).slice(0, 2);
      case "intelligence": return [["石制工具研究", `${Math.ceil(TECHNOLOGIES.find((t) => t.id === "tools")!.seconds * (1 - r * .03))}秒`], ["经验获取", `${100 + r * 5}%`]];
      case "agility": return [["木材采集间隔", `${gatherInterval(state, "wood")}秒`], ["林缘远征", `${exploreSeconds(state, "forest")}秒`]];
      case "luck": return [["优先挑选元件旧物", `${15 + r * 4}%概率`]];
    }
  };
  return measures(s).map(([label, before], i) => ({ label, before, after: measures(next)[i][1] }));
}
