import {
  BUILDINGS,
  RESOURCE_NAMES,
  ZONES,
  TECHNOLOGIES,
} from "../game/content.ts";
import { CAPS, production, residentWork } from "../game/engine.ts";
import type { Building, Job, Resource } from "../game/model.ts";
import {
  JOBS,
  PEOPLE,
  RATION,
  RESERVE,
  UPGRADES,
  WELCOME,
  beds,
  jobAvailable,
  nextHousing,
  population,
  townName,
  waiting,
} from "../game/settlement.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { InkIcon } from "./InkIcon.tsx";
import { ActionButton } from "./primitives.tsx";

type Follow = (tab: string, action: string) => void;
const facilityName = (id: string) => BUILDINGS.find((b) => b.id === id)!.name;

export function TownButton({ open }: { open: () => void }) {
  const count = useGame(population);
  const capacity = useGame(beds);
  const guest = useGame((s) => waiting(s)[0]?.name);
  const hungry = useGame((s) => residentWork(s).short.length > 0);
  const notice = hungry
    ? "缺饭水"
    : guest
      ? count === capacity
        ? "待扩建"
        : "有来客"
      : "分工";
  return (
    <button className="town-trigger" data-camp-view="town" onClick={open}>
      人口 {count}/{capacity} <small>{notice} ›</small>
    </button>
  );
}

function UpgradeLink({ plan, follow }: { plan: Building; follow: Follow }) {
  const spec = plan.upgrade!;
  const count = useGame(population);
  const missing = useGame((s) => spec.needs.find((id) => !s.buildings[id]));
  const needPeople = count < spec.population;
  const tech = useGame((s) =>
    BUILDINGS.find((b) => b.id === missing)?.requires?.find(
      (id) => !s.technologies.includes(id),
    ),
  );
  const action = missing
    ? tech
      ? `research:${tech}`
      : `build:${missing}`
    : needPeople
      ? "town"
      : `build:${plan.id}`;
  const label = missing
    ? `${tech ? "先研究解锁" : "先建"}${facilityName(missing)}`
    : needPeople
      ? `人口需达${spec.population}人`
      : "查看升级";
  return (
    <button
      className="town-upgrade"
      data-plan={plan.id}
      onClick={() => follow(tech ? "research" : "camp", action)}
    >
      <InkIcon id={spec.base} />
      <span>
        <strong>{plan.name}</strong>
        <small>{plan.effect}</small>
      </span>
      <b>{label} ›</b>
    </button>
  );
}

export function FacilityUpgrades({
  id,
  follow,
}: {
  id: string;
  follow: Follow;
}) {
  const buildings = useGame((s) => s.buildings);
  const plans = UPGRADES.filter((u) => u.upgrade?.base === id);
  const done = plans.filter((u) => buildings[u.id]);
  const next = plans.find((u) => !buildings[u.id]);
  if (!plans.length) return null;
  return (
    <div className="town-facility">
      {done.length > 0 && <p>已升级 · {done[done.length - 1].effect}</p>}
      {id === "shelter" && (
        <button className="town-link" onClick={() => follow("camp", "town")}>
          打开人口册 · 接待与分工 ›
        </button>
      )}
      {next && <UpgradeLink plan={next} follow={follow} />}
    </div>
  );
}

export function Town({ follow }: { follow: Follow }) {
  const dispatch = useDispatchGame();
  const s = useGame((state) => state);
  const count = population(s),
    capacity = beds(s);
  const guests = waiting(s);
  const work = residentWork(s);
  const rates = production(s);
  const housing = nextHousing(s);
  const routes = [
    ["forest", "林缘", "小桐"],
    ["river", "河岸", "安婆婆"],
    ["ruins", "失落旧镇", "老徐"],
    ["observatory", "荒废观星台", "星野"],
  ];
  const route = routes.find(
    ([id]) =>
      !s.discoveries[id] &&
      !(id === "observatory" && s.quests.settlement === "shelter"),
  );
  const need = ZONES.find((z) => z.id === route?.[0])?.requires?.find(
    (id) => !s.technologies.includes(id),
  );
  const low = work.short.length > 0;
  const stockup = (["food", "water"] as const).filter(
    (id) =>
      work.short.includes(id) ||
      (guests.length && count < capacity && s.resources[id] < WELCOME[id]!),
  );
  const supplies = stockup.length ? (
    <button
      className="town-link"
      onClick={() => follow("camp", `gather:${stockup[0]}`)}
    >
      回营采集{stockup.map((id) => RESOURCE_NAMES[id]).join("和")} ›
    </button>
  ) : null;
  return (
    <div className="town" data-definition="town" tabIndex={-1}>
      <div className="town-hero">
        <div>
          <small>人口含你在内</small>
          <h3>
            {townName(s)} · {count}/{capacity} 人
          </h3>
        </div>
        <div className="town-beds" aria-label={`还有${capacity - count}张空床`}>
          {Array.from({ length: capacity }, (_, i) => (
            <i key={i} data-filled={i < count} />
          ))}
        </div>
      </div>
      {guests.length > 0 && count < capacity && (
        <section>
          <h3>门前的来客</h3>
          {guests.map((p) => (
            <div className="town-row" key={p.id}>
              <div>
                <strong>
                  {p.name} · {p.from}
                </strong>
                <p>{p.story}</p>
              </div>
              <ActionButton action={{ type: "welcome", id: p.id }}>
                邀请入住
                <small>
                  食物 {WELCOME.food} · 清水 {WELCOME.water}
                </small>
              </ActionButton>
            </div>
          ))}
        </section>
      )}
      {!low && supplies}
      {guests.length > 0 && count >= capacity && (
        <p className="town-warning">
          {guests.map((p) => p.name).join("、")}
          在等空床。升级避难所就能接他们进来。
        </p>
      )}
      {housing && count >= capacity && (
        <UpgradeLink plan={housing} follow={follow} />
      )}
      {count > 1 && (
        <section>
          <h3>
            居民分工 <small>当班每人每分钟用食物、清水各 {RATION} 份</small>
          </h3>
          {PEOPLE.filter((p) => s.residents[p.id]).map((p) => (
            <div className="town-row" key={p.id}>
              <div>
                <strong>{p.name}</strong>{" "}
                <small>
                  {p.from} · {work.status[p.id]}
                </small>
              </div>
              <select
                aria-label={`安排${p.name}的岗位`}
                value={s.residents[p.id]}
                onChange={(e) =>
                  dispatch(
                    perform({
                      type: "assign",
                      id: p.id,
                      job: e.target.value as Job,
                    }),
                  )
                }
              >
                {JOBS.map((job) => {
                  const unlocked = jobAvailable(s, job.id);
                  return (
                    <option key={job.id} value={job.id} disabled={!unlocked}>
                      {job.name}
                      {job.id !== "rest"
                        ? ` · ${RESOURCE_NAMES[job.id]} +${job.rate}/分`
                        : " · 不消耗"}
                      {!unlocked && `（需${facilityName(job.facility!)}）`}
                    </option>
                  );
                })}
              </select>
            </div>
          ))}
          <p className={low ? "town-warning" : ""}>
            {low
              ? "口粮不足，居民已停工。把缺的补给采到至少3份就会自动复工。"
              : "新居民先去伐木，可随时换岗。"}
            库存保留 {RESERVE} 份饭水，休息、仓满或设施停产时不扣口粮。
          </p>
          {low && supplies}
        </section>
      )}
      <section>
        <h3>
          营地收支 <small>库存 / 每分钟净变化</small>
        </h3>
        <div className="town-stocks">
          {(["food", "water", "wood", "stone", "knowledge"] as Resource[]).map(
            (id) => {
              const rate = Math.min(
                rates[id] || 0,
                (CAPS[id] - s.resources[id]) * 60,
              );
              return (
                <div key={id}>
                  <span>{RESOURCE_NAMES[id]}</span>
                  <b>{Math.floor(s.resources[id])}</b>
                  <small data-loss={rate < 0}>
                    {rate > 0 ? "+" : ""}
                    {Number(rate.toFixed(1))}
                  </small>
                </div>
              );
            },
          )}
        </div>
      </section>
      <div className="town-links">
        {!s.buildings.workbench && (
          <button onClick={() => follow("camp", "build:workbench")}>
            建工作台 · 解锁研习与阁楼 ›
          </button>
        )}
        {route &&
          (need ? (
            <button onClick={() => follow("research", `research:${need}`)}>
              研究{TECHNOLOGIES.find((t) => t.id === need)?.name}，去{route[1]}
              寻找{route[2]} ›
            </button>
          ) : (
            <button onClick={() => follow("explore", `explore:${route[0]}`)}>
              去{route[1]}寻找{route[2]} ›
            </button>
          ))}
        {!route && s.campaign.completedAt === null && (
          <p>还有一张床，留给第二章归来的人。</p>
        )}
      </div>
      {housing && count < capacity && (
        <UpgradeLink plan={housing} follow={follow} />
      )}
      {UPGRADES.filter(
        (p) =>
          p.upgrade!.base !== "shelter" &&
          s.buildings[p.upgrade!.base] &&
          !s.buildings[p.id],
      ).map((p) => (
        <UpgradeLink key={p.id} plan={p} follow={follow} />
      ))}
    </div>
  );
}
