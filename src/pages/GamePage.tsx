import { useDispatchGame, useGame } from "../store/hooks.ts";
import { perform } from "../store/slices/gameSlice.ts";
import { RESOURCE_NAMES } from "../game/content.ts";
export default function GamePage() {
  const dispatch = useDispatchGame();
  const game = useGame(s => s);
  return <main><h1>小黑屋</h1><p>在荒野中留下一个家。</p>
    <p>生命 {Math.floor(game.health)} · 饱食 {Math.floor(game.hunger)} · 饮水 {Math.floor(game.thirst)}</p>
    <dl>{Object.entries(game.resources).map(([id,n]) => <div key={id}><dt>{RESOURCE_NAMES[id as keyof typeof RESOURCE_NAMES]}</dt><dd>{Math.floor(n)}</dd></div>)}</dl>
    {game.status === "ready" ? <button onClick={() => dispatch(perform({type:"start"}))}>走进荒野</button> : <>
      <button onClick={() => dispatch(perform({type:game.status === "paused" ? "resume" : "pause"}))}>{game.status === "paused" ? "继续" : "暂停"}</button>
      <button onClick={() => dispatch(perform({type:"fire"}))}>照料篝火</button>
      {(["wood","stone","food","water"] as const).map(id => <button key={id} onClick={() => dispatch(perform({type:"gather",id}))}>采集{RESOURCE_NAMES[id]}</button>)}
      <button onClick={() => dispatch(perform({type:"eat"}))}>进食</button><button onClick={() => dispatch(perform({type:"drink"}))}>饮水</button>
      {game.event && <section><h2>{game.event}</h2><button onClick={() => dispatch(perform({type:"choose",index:0}))}>回应来客</button></section>}
    </>}
    <p role="status">{game.logs[game.logs.length - 1]?.text}</p>
  </main>;
}
