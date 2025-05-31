import {
  RESOURCE_NAMES,
  RESOURCE_SOURCES,
  TECHNOLOGIES,
} from "../game/content.ts";
import { resourceDestination } from "./material-route.ts";
import { blueprintReady, materialNeeds, policyName } from "../game/planning.ts";
import { useGame } from "../store/hooks.ts";
import type { Building, Intelligence } from "../game/model.ts";
import { ActionButton } from "./primitives.tsx";
import { InkIcon } from "./InkIcon.tsx";

type Follow = (tab: string, action?: string) => void;
export function MapMaterials({ building }: { building: Building }) {
  const encoded = useGame((s) => JSON.stringify(materialNeeds(s, building.id)));
  const needs: ReturnType<typeof materialNeeds> = JSON.parse(encoded);
  const committed = useGame((s) => s.task?.kind === "build" && s.task.id === building.id);
  if (committed) return <small className="map-paid">材料已投入 ✓</small>;
  return (
    <span className="map-materials" aria-label={`${building.name}材料需求`}>
      {needs.map((m) => (
        <span key={m.resource} className={m.missing ? "short" : "enough"}>
          {m.resource === "circuit"
            ? "元件"
            : m.resource === "seal"
              ? "印记"
              : RESOURCE_NAMES[m.resource]}
          {m.required}
          <i>{m.missing ? `缺${m.missing}` : "✓"}</i>
        </span>
      ))}
    </span>
  );
}
export function BlueprintMaterials({
  building,
  follow,
}: {
  building: Building;
  follow: Follow;
}) {
  const encoded = useGame((s) => JSON.stringify(materialNeeds(s, building.id)));
  const needs: ReturnType<typeof materialNeeds> = JSON.parse(encoded);
  const tech = useGame((s) => s.technologies);
  const junk = useGame((s) => s.junk);
  const discoveries = useGame((s) => s.discoveries);
  const remaining = useGame((s) => s.task?.kind === "build" && s.task.id === building.id ? s.task.remaining : 0);
  if (remaining) return <div className="blueprint-paid"><InkIcon id={building.id} /><div><strong>正在把蓝图变成家</strong><p>材料已投入 · 剩余{remaining}秒</p></div></div>;
  return (
    <section className="blueprint-materials" aria-label="建设材料">
      <div className="blueprint-caption">
        <strong>材料清单</strong>
        <span>
          {needs.filter((m) => !m.missing).length}/{needs.length}种已齐 ·
          点击材料查看来源
        </span>
      </div>
      <div className="blueprint-grid">
        {needs.map((m) => (
          <button
            key={m.resource}
            className={`blueprint-material ${m.missing ? "short" : "enough"}`}
            data-material={m.resource}
            onClick={() =>
              follow(...resourceDestination({ technologies: tech, junk, discoveries }, m.resource))
            }
            title={RESOURCE_SOURCES[m.resource] || "在营地采集"}
          >
            <InkIcon id={m.resource} />
            <span>
              <b>{RESOURCE_NAMES[m.resource]}</b>
              <span>
                库存 {m.stock} / 需要 {m.required}
              </span>
            </span>
            <em>{m.missing ? `缺 ${m.missing}` : "已齐 ✓"}</em>
          </button>
        ))}
      </div>
      <p className="blueprint-note">
        {needs.some((m) => m.missing && !m.gatherable)
          ? "电子元件、铁锭等由拆解、制作或设施生产获得；备料只处理已解锁的可采集材料。"
          : "按蓝图备料沿用采集的间隔和消耗，到量停止。齐料后仍由你确认开工。"}
      </p>
    </section>
  );
}
export function ConstructionActions({ building, after }: { building: Building; after?: () => void }) {
  const active = useGame(
    (s) => s.construction?.id === building.id && s.construction.active,
  );
  const replacing = useGame((s) => !!s.gathering || !!s.construction?.active);
  const ready = useGame((s) => blueprintReady(s, building.id));
  const committed = useGame((s) => s.task?.kind === "build" && s.task.id === building.id);
  if (ready || committed) return null;
  return (
    <ActionButton
      className="prepare-blueprint"
      action={
        active
          ? { type: "stop-construction" }
          : { type: "prepare-build", id: building.id }
      }
      pressed={active}
      after={after}
    >
      {active ? "停止备料" : "按蓝图备料"}
      <small>{active ? "已取得的材料保留" : replacing ? "替换当前自动采集或备料" : "材料齐后手动开工"}</small>
    </ActionButton>
  );
}
export function PlannerLab({
  building,
  follow,
}: {
  building: Building;
  follow: Follow;
}) {
  const available = useGame(
    (s) => s.technologies.includes("agents") && !!s.buildings.radio,
  );
  const electronics = useGame((s) => s.technologies.includes("electronics"));
  const encoded = useGame((s) => JSON.stringify(s.intelligence));
  const intel = JSON.parse(encoded) as Intelligence;
  const running = useGame((s) => s.task?.kind === "experiment");
  if (!electronics) return null;
  if (!available)
    return (
      <div className="planner-invitation">
        <InkIcon id="circuit" />
        <p>信号里藏着一种新的手艺：让营地先测试策略，再学会更好地安排工作。</p>
        <button onClick={() => follow("research", "research:agents")}>
          {TECHNOLOGIES.find((t) => t.id === "agents")!.name}
        </button>
      </div>
    );
  const r =
    intel.report?.building === building.id && !running ? intel.report : null;
  return (
    <section className="planner-lab" aria-label="营地代理推演">
      <p className="eyebrow">信号室 / 第{intel.generation}代调度</p>
      <p>
        当前：{policyName(intel.policy)}
        。从已采用的策略继续寻找改进。
      </p>
      {!r && (
        <p className="planner-steps">
          提出策略 → 模拟测试 → 比较结果 → 采用改进
        </p>
      )}
      {r && (
        <div className="planner-report" role="status">
          <div className="report-heading">
            <strong>
              {r.improved
                ? r.deployed
                  ? "已写入调度"
                  : "找到更好的策略"
                : "保留当前策略"}
            </strong>
            <span>晴朗 / 浓雾 · 模拟结果</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>比较项</th>
                <th>原策略</th>
                <th>候选策略</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>备齐耗时</th>
                <td>
                  {r.before.seconds === null ? "未齐" : `${r.before.seconds}秒`}
                </td>
                <td>
                  {r.after.seconds === null ? "未齐" : `${r.after.seconds}秒`}
                </td>
              </tr>
              <tr>
                <th>最少饭水</th>
                <td>{r.before.supplies}份</td>
                <td>{r.after.supplies}份</td>
              </tr>
              <tr>
                <th>生命</th>
                <td>{Math.floor(r.before.health)}</td>
                <td>{Math.floor(r.after.health)}</td>
              </tr>
            </tbody>
          </table>
          <p>候选：{policyName(r.candidate)}</p>
          <details className="planner-method">
            <summary>怎样评估这份结果</summary>
            <p>
              每种情境最多模拟240秒，排除来客事件。耗时每秒计1分，不足八份的饭水每份计6分，生命损失每点计12分；分数越低越好，且候选生命不能更低。实际天气、来客与手动操作仍会影响结果。
            </p>
          </details>
        </div>
      )}
    </section>
  );
}
