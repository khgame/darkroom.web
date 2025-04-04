import type { Character, GameState, SpecialId } from "./model.ts";
import { JUNK, SPECIAL } from "./rpg-content.ts";
export function createCharacter(): Character {
  return {
    attributes: Object.fromEntries(
      SPECIAL.map((a) => [a.id, 1]),
    ) as Character["attributes"],
    points: 7,
    xp: 0,
    level: 1,
  };
}
export const rank = (s: GameState, id: SpecialId) =>
  s.character.attributes[id] - 1;
export const packCapacity = (s: GameState) => 24 + rank(s, "strength") * 4;
export const packWeight = (s: GameState) =>
  JUNK.reduce((sum, j) => sum + (s.junk[j.id] || 0) * j.weight, 0);
export function gainExperience(s: GameState, amount: number): number {
  s.character.xp += Math.round(amount * (1 + rank(s, "intelligence") * 0.05));
  let levels = 0;
  while (s.character.level < 20 && s.character.xp >= s.character.level * 50) {
    s.character.xp -= s.character.level * 50;
    s.character.level++;
    s.character.points += 2;
    levels++;
  }
  if (s.character.level === 20) s.character.xp = Math.min(s.character.xp, 1000);
  return levels;
}
