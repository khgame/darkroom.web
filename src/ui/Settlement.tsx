import { useState } from "react";
import {
  BUILDINGS,
  RESOURCE_NAMES,
  TECHNOLOGIES,
  ZONES,
} from "../game/content.ts";
import { CAPS, residentWork } from "../game/engine.ts";
import type { Building, Job, Resource } from "../game/model.ts";
import {
  JOBS,
  INTERVAL,
  RATION,
  RESERVE,
  UPGRADES,
  available,
  beds,
  jobAvailable,
  jobRate,
  nextHousing,
  population,
  townName,
} from "../game/settlement.ts";
import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { InkIcon } from "./InkIcon.tsx";
const numbers = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });
const fmt = (n: number) => numbers.format(n);
const compact = (n: number) =>
  n < 10000 ? String(n) : n < 1e8 ? fmt(n / 10000) + "万" : fmt(n / 1e8) + "亿";

type Follow = (tab: string, action: string) => void;
const facilityName = (id: string) => BUILDINGS.find((b) => b.id === id)!.name;

export function JobButton({
  job,
  open,
}: {
  job: (typeof JOBS)[number];
  open: () => void;
}) {
  const count = useGame((s) => s.town.jobs[job.id]);
  const ready = useGame((s) => jobAvailable(s, job.id));
  const detail = ready
    ? `${fmt(count)} 人`
    : `需${facilityName(job.facility!)}`;
  return (
    <button
      className="job-button"
      data-assign={job.id}
      onClick={open}
      aria-label={`${job.name} · 分配人力，${detail}`}
      aria-haspopup="dialog"
    >
      <span>{ready ? "分配人力" : job.name} ›</span>
      <small>{ready ? `${job.name} ${compact(count)}人` : detail}</small>
    </button>
  );
}

export function TownButton({ open }: { open: () => void }) {
  const count = useGame(population);
  const capacity = useGame(beds);
  const free = useGame(available);
  const blocked = useGame((s) => residentWork(s).blocked);
  const notice =
    blocked === "篝火熄灭"
      ? "缺火"
      : blocked === "补给不足"
        ? "缺饭水"
        : free
          ? "待分工"
          : count === capacity
            ? "满员"
            : "分工";
  return (
    <button
      className="town-trigger"
      data-camp-view="town"
      onClick={open}
      title={`人口 ${fmt(count)} / ${fmt(capacity)}，待分配 ${fmt(free)}`}
    >
      人口 {compact(count)}
      {capacity < 1000 ? "/" + capacity : ""} <small>{notice} ›</small>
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
          打开人口册 · 住房与分工 ›
        </button>
      )}
      {next && <UpgradeLink plan={next} follow={follow} />}
    </div>
  );
}

function UnlockJob({ facility, follow }: { facility: string; follow: Follow }) {
  const workbench = useGame((s) => !!s.buildings.workbench);
  const tech = useGame((s) =>
    BUILDINGS.find((b) => b.id === facility)?.requires?.find(
      (id) => !s.technologies.includes(id),
    ),
  );
  const research = workbench && tech;
  const building = tech && !workbench ? "workbench" : facility;
  return (
    <button
      className="town-link"
      onClick={() =>
        research
          ? follow("research", `research:${research}`)
          : follow("camp", `build:${building}`)
      }
    >
      {research
        ? "先研究" + TECHNOLOGIES.find((t) => t.id === research)!.name
        : "先建" + facilityName(building)}{" "}
      ›
    </button>
  );
}

function JobCount({
  job,
  step,
  focus,
  follow,
}: {
  job: Job;
  step: number;
  focus: boolean;
  follow: Follow;
}) {
  const info = JOBS.find((j) => j.id === job)!;
  const count = useGame((s) => s.town.jobs[job]);
  const rate = useGame((s) => jobRate(s, info));
  const open = useGame((s) => jobAvailable(s, job));
  const free = useGame(available);
  const stopped = useGame(
    (s) => !!info.facility && s.disabled.includes(info.facility),
  );
  const dispatch = useDispatchGame();
  const [draft, setDraft] = useState<string | null>(null);
  const limit = free + count;
  function set(value: number) {
    const next = Math.min(limit, Math.max(0, value));
    if (Number.isSafeInteger(value) && next !== count)
      dispatch(perform({ type: "assign", job, count: next }));
    setDraft(null);
  }
  const unit = job === "housing" ? "住房" : RESOURCE_NAMES[job];
  return (
    <div className="job-row" data-job={job} data-priority={focus || undefined}>
      <span>
        <InkIcon id={job === "housing" ? "shelter" : job} />
        {info.name}
      </span>
      {open ? (
        <>
          <small>
            {stopped
              ? "设施停产"
              : `${unit} +${rate}/人·分${rate > info.rate ? " ↑" : ""}`}
          </small>
          <div className="job-adjust">
            <button
              aria-label={`减少${info.name}人数`}
              disabled={!count}
              onClick={() => set(count - step)}
            >
              −
            </button>
            <input
              aria-label={`${info.name}人数`}
              type="text"
              inputMode="numeric"
              value={draft ?? String(count)}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                if (/^\d{0,16}$/.test(e.target.value)) setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  e.preventDefault();
                  setDraft(null);
                }
              }}
              onBlur={() => (draft ? set(Number(draft)) : setDraft(null))}
            />
            <button
              aria-label={`增加${info.name}人数`}
              disabled={!free}
              onClick={() => set(count + step)}
            >
              +
            </button>
          </div>
        </>
      ) : (
        <small className="job-locked">
          建成{facilityName(info.facility!)}后开放
          {focus && <UnlockJob facility={info.facility!} follow={follow} />}
        </small>
      )}
    </div>
  );
}

export function Town({
  follow,
  priority,
}: {
  follow: Follow;
  priority: string;
}) {
  const dispatch = useDispatchGame();
  const s = useGame((state) => state);
  const count = population(s),
    capacity = beds(s),
    free = available(s);
  const housing = nextHousing(s);
  const { rates, demand, short, need, batch, blocked, construction } =
    residentWork(s);
  const [step, setStep] = useState(1);
  const { automatic, growthSeconds, jobs } = s.town;
  const shortages = (short.length ? short : need)
    .map((id) => RESOURCE_NAMES[id])
    .join("、");
  const growth =
    blocked || `${INTERVAL - growthSeconds} 秒后 +${fmt(batch)} 人`;
  const first = JOBS.find((j) => j.id === priority);
  const ordered = first ? [first, ...JOBS.filter((j) => j !== first)] : JOBS;
  const overview = (
    <>
      <div className="town-hero">
        <div>
          <small>{townName(s)} · 总人口</small>
          <h3>{fmt(count)} 人</h3>
        </div>
        <div className="population-space">
          <span>
            住房 {fmt(count)} / {fmt(capacity)}
          </span>
          <meter aria-label="住房使用率" min={0} max={capacity} value={count} />
          <strong>{growth}</strong>
        </div>
      </div>
      <div className="growth-hint">
        {short.length || blocked === "补给不足" ? (
          <button
            className="town-link"
            onClick={() => follow("camp", `gather:${short[0] || need[0]}`)}
          >
            补充{shortages}，恢复{short.length ? "生产" : "增长"} ›
          </button>
        ) : blocked === "篝火熄灭" ? (
          <button className="town-link" onClick={() => follow("camp", "fire")}>
            添柴后恢复增长 ›
          </button>
        ) : blocked === "住房已满" ? (
          housing ? (
            "升级住宅可继续增加人口。"
          ) : !jobs.housing ? (
            "给营造岗位分配人手，继续扩建住宅。"
          ) : construction === "缺木石" ? (
            "营造缺材料。安排伐木和采石，备足 18 木材和 9 石料。"
          ) : (
            "营造队正在扩建住宅。"
          )
        ) : (
          `篝火燃着、有空房且粮水够用一分钟时，每 ${INTERVAL} 秒增加一批人口。`
        )}
      </div>
      {housing && count >= capacity && (
        <UpgradeLink plan={housing} follow={follow} />
      )}
    </>
  );
  return (
    <div className="town" data-definition="town" tabIndex={-1}>
      {!first && overview}
      <section>
        <div className="town-tools">
          <h3>
            {first ? first.name : "分配人力"}{" "}
            <small>待分配 {fmt(free)} 人</small>
          </h3>
          <button
            data-town-auto
            aria-pressed={automatic}
            onClick={() =>
              dispatch(perform({ type: "auto-jobs", enabled: !automatic }))
            }
          >
            自动分工 {automatic ? "开" : "关"}
          </button>
        </div>
        <div className="town-steps">
          <small>调整人数</small>
          {[1, 10, 100, 1000].map((n) => (
            <button
              key={n}
              aria-pressed={step === n}
              onClick={() => setStep(n)}
            >
              {n}
            </button>
          ))}
        </div>
        {first && jobAvailable(s, first.id) && (
          <p className="job-hint">
            {count === 1
              ? `目前只有你，等居民搬来后就能分工。人口增长 · ${growth}`
              : free
                ? "点 + 派人工作，点 − 调回人手。也可以直接输入人数。"
                : "人手已分完。先在原岗位点 −，再到新岗位点 +。"}
            {automatic && "手动调人会关闭自动分工。"}
          </p>
        )}
        {ordered.map(({ id }) => (
          <JobCount
            key={id}
            job={id}
            step={step}
            focus={id === priority}
            follow={follow}
          />
        ))}
        <p>首次探明下列地点，对应岗位每人每分钟多产 1 份。</p>
        <p className="work-routes">
          {JOBS.filter((j) => j.site).map((j) => (
            <button
              key={j.id}
              className="town-link"
              onClick={() => follow("explore", "explore:" + j.site)}
            >
              {ZONES.find((z) => z.id === j.site)!.name} · {j.name}
              {s.discoveries[j.site!] ? " +1 ✓" : " +1 ›"}
            </button>
          ))}
        </p>
        <p>
          你计入总人口，不参与分工。自动分工在增员或建成设施时重新分配人手，手动调整后关闭。
        </p>
        {s.buildings.cottages > 0 && (
          <p>
            <b>营造{construction ? " · " + construction : ""}</b> 每多住 1 人需
            2 木材和 1 石料。预留 16 木材和 8 石料，空房充足时停建。
          </p>
        )}
      </section>
      {first && overview}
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
                  <b>{Math.floor(s.resources[id] + 1e-6)}</b>
                  <small data-loss={rate < 0}>
                    {rate > 0 ? "+" : ""}
                    {fmt(rate)}
                  </small>
                </div>
              );
            },
          )}
        </div>
        <p>
          每位居民每分钟消耗食物、清水各 {RATION} 份，合计各 {fmt(demand)}{" "}
          份。为你预留各 {RESERVE} 份。
        </p>
        {short.length > 0 && (
          <p className="town-warning">
            {shortages}不足。汲水和务农照常进行，其他岗位等补给后复工。
          </p>
        )}
      </section>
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
