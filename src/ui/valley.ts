import type { townName } from "../game/settlement.ts";

export const valley: Record<ReturnType<typeof townName>, string> = {
  "篝火营地": "empty",
  "林间村落": "village",
  "河谷小镇": "town",
  "山间城市": "city",
  "万家灯火": "lights",
};
