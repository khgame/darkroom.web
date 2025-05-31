import { useState } from "react";
import { LAKE_NOTE, TRAIL, signalTested, trailChoice } from "../game/campaign.ts";
import { ZONES } from "../game/content.ts";
import { clues, evidenceText, hasEvidence } from "../game/investigation.ts";
import { useGame } from "../store/hooks.ts";
import "./signal.css";

const call = TRAIL.find((t) => t.id === "call")!;
const sites = clues.map((clue) => ({
  ...clue,
  place: ZONES.find((zone) => zone.id === clue.id)!.name,
}));

const guesses: Record<string, string> = {
  "river-ruins": "水里捞出的纸是干的，旧纸上的墨却还湿着。两张纸在同一天吗？",
  "observatory-river": "把观星台的频率记在这张星图上，能找到送它来的人吗？",
  "rift-river": "会不会有另一条河，只有倒影，没有水？",
  "observatory-ruins": "有人用这个频率把我的名字送回了旧镇吗？",
  "rift-ruins": "写下我名字的那支笔，是在火熄灭之前，还是之后？",
  "observatory-rift": "如果这个频率接通的是另一座营地，报信的人还在吗？",
};

function Tape({ repeat }: { repeat: boolean }) {
  return (
    <figure className="signal-tape">
      <figcaption>{repeat ? "第二次 · 间隔加倍，断开发射线" : "第一次 · 停发第三声"}</figcaption>
      <div aria-hidden="true"><span>发出</span><b>●</b>{repeat && <b/>}<b>●</b>{repeat && <b/>}<b>—</b></div>
      <div aria-hidden="true"><span>收到</span><b>—</b>{repeat && <b/>}<b>—</b>{repeat && <b/>}<b>●</b></div>
      <p>{repeat ? "发出两声，间隔两格。又过两格，接收端记下一声。" : "发出两声，间隔一格。又过一格，接收端记下一声。"}</p>
    </figure>
  );
}

export function SignalNotes({ follow }: { follow: (tab: string, action?: string) => void }) {
  const choices = useGame((s) => s.campaign.choices);
  const step = useGame((s) => TRAIL[s.campaign.step]);
  const inFlight = useGame((s) => s.task?.kind === "trail" && s.task.id === "call");
  const discovered = useGame((s) => s.discoveries);
  const found = useGame((s) => sites.filter(({ id }) => hasEvidence(s, id)).map(({ id }) => id).join("|"));
  const ids = found ? found.split("|") : [];
  const [pinned, setPinned] = useState<string[]>([]);
  const pair = [...new Set([...pinned.filter((id) => ids.includes(id)), ...ids])].slice(0, 2);
  const guess = guesses[[...pair].sort().join("-")];
  const tested = signalTested(choices.call);
  const outcome = useGame((s) => choices.call && trailChoice(s, call, choices.call)?.outcome);
  const lake = useGame((s) => tested && !!choices.hearth && s.meta.journal.includes(LAKE_NOTE));
  const ready = ids.length >= 2;
  const atStation = step?.id === "call";
  return (
    <section className="signal-notes" data-definition="signal" tabIndex={-1}>
      {lake && <figure className="signal-lake">
        <img src={import.meta.env.BASE_URL + "art/echo.webp"} alt="湖水倒映着比岸上多得多的灯火" />
        <figcaption><h3>湖岸异闻 · 水面以下</h3><p>{LAKE_NOTE.slice(LAKE_NOTE.indexOf("。") + 1)}</p></figcaption>
      </figure>}
      {outcome && <section className="signal-result">
        <h3>{tested ? "电站 · 收发纸带" : "电站 · 如约发出三响"}</h3>
        <p>{outcome}</p>
        {tested && <>
          <div className="signal-strips">
            <Tape repeat={false} />
            {choices.call === "retest" && <Tape repeat />}
          </div>
          {choices.lightkeepers && <p>雪脊值班簿也把第三声记在了接收栏。</p>}
          <p className="signal-guess"><b>未证实的猜想</b>
            {choices.lightkeepers ? "会不会有第三座电台，听着我们，也听着雪脊？" : "是守灯人替我们补齐了第三声吗？"}
          </p>
        </>}
      </section>}
      <div className="signal-comparison">
        <article>
          <h3>谁先听见了谁？</h3>
          <p className="signal-kicker">本轮原始记录 {ids.length} / {sites.length}</p>
          {pair.map((id) => <blockquote key={id}>{evidenceText(id)}</blockquote>)}
          {guess && <p className="signal-guess" aria-live="polite"><b>未证实的猜想</b>{guess}</p>}
          {!pair.length && <p>有些纸页得走第二趟才能找到。探索途中也可以多留片刻，沿线索调查。</p>}
          {!choices.call && <>
            {choices.crossing && <p>渡口发出三响，林中只回了两声。</p>}
            {choices.crossing && <p className="signal-guess">如果有人在听，我少按一次电键，谁会补上第三声？</p>}
            <p>{inFlight ? "电站正在收听。等这轮结束再查看纸带。" : ready
              ? "记录已够。第二章到达电站、约定集合地点时，可以停发第三声。"
              : "在不同地点取得两份记录，就能在第二章的电站试一次。常规救援仍可照常进行。"}</p>
            {atStation && <button className="signal-return" onClick={() => follow("trail", "trail:call")}>回到电站 →</button>}
          </>}
        </article>
        <aside aria-label="选择两份调查记录">
          <h4>对照记录</h4>
          <p className="signal-kicker">点选另一份已核实的记录，替换较早的一份。</p>
          {sites.filter(({ id }) => discovered[id] || ids.includes(id)).map(({ id, place, title, lead, visit }) => {
            const known = ids.includes(id);
            const selected = pair.includes(id);
            return known ? (
              <button key={id} aria-pressed={selected}
                onClick={() => setPinned([id, ...pair.filter((old) => old !== id)].slice(0, 2))}>
                <b>{selected ? "◆ " : "◇ "}{place}</b><span>{title}</span>
              </button>
            ) : (
              <button key={id} onClick={() => follow("explore", "explore:" + id)}>
                <b>{place} · 去调查 →</b>
                <span>{lead}，或完成第 {visit} 次探索</span>
              </button>
            );
          })}
        </aside>
      </div>
    </section>
  );
}
