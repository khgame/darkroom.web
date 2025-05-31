import { useGame } from "../store/hooks.ts";
import {
  guestRecord,
  readyForRescue,
  reservedBeds,
  PARTY,
  beds,
  population,
} from "../game/settlement.ts";
import { ActionButton } from "./primitives.tsx";
import "./fieldwork.css";

export function Rescue() {
  const ready = useGame(readyForRescue);
  const done = useGame((s) => s.campaign.completedAt !== null);
  const plan = useGame((s) => s.rescue.plan);
  const record = useGame(guestRecord);
  const held = useGame(reservedBeds);
  const space = useGame((s) => Math.min(PARTY, beds(s) - population(s)));
  const locked = useGame((s) => s.task?.kind === "trail" && s.task.id === "hearth");
  if (done) return <p className="guest-record">{record}</p>;
  if (!ready) return null;
  return (
    <section className="guest-plan" aria-label="安置七人">
      <strong>火边的七个位置</strong>
      <p>
        {plan === "beds"
          ? `已预留 ${held} 张床，${PARTY - held} 人暂住。扩建后优先入住。`
          : plan === "lodge"
            ? "最后一程另备 14 木材、7 石料。添 7 个床位，全员入住。"
            : "下游安置 7 人，最后一程少用 3 食物、3 清水。营地人口不变。"}
      </p>
      {!locked && (
        <div className="guest-options">
          <ActionButton action={{ type: "rescue", plan: "beds" }} pressed={plan === "beds"}>
            留床 {space}
          </ActionButton>
          <ActionButton action={{ type: "rescue", plan: "lodge" }} pressed={plan === "lodge"}>
            添通铺
          </ActionButton>
          <ActionButton action={{ type: "rescue", plan: "relay" }} pressed={plan === "relay"}>
            下游接应
          </ActionButton>
        </div>
      )}
    </section>
  );
}
