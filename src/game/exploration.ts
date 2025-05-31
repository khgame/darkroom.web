import { ZONES } from "./content.ts";
import type { Cost, GameState, Zone } from "./model.ts";
import { JOBS } from "./settlement.ts";

type Atlas = Pick<GameState, "technologies" | "discoveries">;
export const landmarks = ZONES.filter((z) => z.seal);
export const place = (id: string) => ZONES.find((z) => z.id === id)!;
export const leads = (z: Zone) => ZONES.filter((next) => next.via === z.id);
export const siteJob = (z: Zone) => JOBS.find((job) => job.site === z.id);
export const surveyed = (s: Atlas, z: Zone) =>
  (s.discoveries[z.id] || 0) >= z.stories.length;

// Work backwards to the nearest reachable lead. A previous visit proves a
// route is known, including saves from before paths had prerequisites.
export function routeStart(s: Atlas, z: Zone): Zone {
  while (z.via && !s.discoveries[z.via] && !s.discoveries[z.id])
    z = place(z.via);
  return z;
}
export function missingTech(s: Atlas, z: Zone) {
  return z.requires?.find((id) => !s.technologies.includes(id));
}
export function canReach(s: Atlas, z: Zone) {
  return routeStart(s, z) === z && !missingTech(s, z);
}

export function expeditionRewards(s: Atlas, z: Zone): Cost {
  const first = !s.discoveries[z.id];
  return {
    ...z.rewards,
    knowledge: surveyed(s, z)
      ? 1
      : (z.rewards.knowledge || 0) + (first ? 1 : 0),
    ...(first && z.seal ? { seal: 1 } : {}),
  };
}

// Prefer new ground or unread field notes over harvesting a familiar route.
export function knowledgeSource(s: Atlas): Zone {
  const options = ZONES.filter((z) => canReach(s, z));
  const score = (z: Zone) =>
    (!s.discoveries[z.id] ? 100 : surveyed(s, z) ? 0 : 50) +
    (expeditionRewards(s, z).knowledge || 0) / z.seconds;
  return options.reduce((best, z) => (score(z) > score(best) ? z : best));
}

export function routeHint(s: Atlas, z: Zone): string {
  const visits = s.discoveries[z.id] || 0;
  const job = siteJob(z);
  const paths = leads(z)
    .filter((next) => !s.discoveries[next.id])
    .map((next) => next.name);
  const effect = job ? `${job.name}每人每分钟 +1` : `${z.seal}印记`;
  if (!visits) return `首次探路 · ${effect}`;
  if (surveyed(s, z)) return "熟路 · 耗时缩短20%，风险降低25%";
  if (paths.length) return `发现通往${paths.join("、")}的路`;
  return `再走${z.stories.length - visits}次可走熟这条路`;
}
