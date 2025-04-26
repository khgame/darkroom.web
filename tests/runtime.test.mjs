import test from "node:test";
import assert from "node:assert/strict";
import { configureStore } from "@reduxjs/toolkit";
import reducer, { perform } from "../src/store/slices/gameSlice.ts";
import { createGame } from "../src/game/engine.ts";
import { startRuntime } from "../src/game/runtime.ts";
function environment(t, state = createGame()) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 0 });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    performance: globalThis.performance,
  };
  const window = new EventTarget();
  Object.assign(window, {
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });
  globalThis.window = window;
  globalThis.document = new EventTarget();
  globalThis.performance = { now: () => Date.now() };
  let writes = 0;
  globalThis.localStorage = { setItem: () => writes++, getItem: () => null };
  const store = configureStore({
    reducer: { game: reducer },
    preloadedState: { game: state },
  });
  const stop = startRuntime(store);
  t.after(() => {
    stop();
    for (const [id, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[id];
      else globalThis[id] = value;
    }
  });
  return { store, writes: () => writes };
}
test("runtime has no advancing timer before start and while paused, including long pauses and resume", (t) => {
  const { store, writes } = environment(t);
  t.mock.timers.tick(60000);
  assert.equal(store.getState().game.seconds, 0);
  assert.equal(writes(), 0);
  store.dispatch(perform({ type: "start" }));
  t.mock.timers.tick(3000);
  assert.equal(store.getState().game.seconds, 3);
  store.dispatch(perform({ type: "pause" }));
  const saves = writes();
  t.mock.timers.tick(120000);
  assert.equal(store.getState().game.seconds, 3);
  assert.equal(writes(), saves);
  store.dispatch(perform({ type: "resume" }));
  t.mock.timers.tick(1000);
  assert.equal(store.getState().game.seconds, 4);
});
test("incident stops timers and unchanged inactive states never trigger repeated saves", (t) => {
  const s = createGame();
  s.status = "playing";
  s.lit = true;
  s.fire = 100;
  s.nextEvent = 2;
  const { store, writes } = environment(t, s);
  t.mock.timers.tick(2000);
  assert.equal(store.getState().game.seconds, 2);
  assert(store.getState().game.event);
  const saves = writes();
  t.mock.timers.tick(60000);
  assert.equal(store.getState().game.seconds, 2);
  assert.equal(writes(), saves);
  store.dispatch(perform({ type: "choose", index: 1 }));
  t.mock.timers.tick(1000);
  assert.equal(store.getState().game.seconds, 3);
});
test("visibility and page exit flush changes once, while saves during activity are throttled", (t) => {
  const { store, writes } = environment(t);
  store.dispatch(perform({ type: "start" }));
  store.dispatch(perform({ type: "fire" }));
  t.mock.timers.tick(3000);
  assert.equal(writes(), 0);
  Object.defineProperty(document, "visibilityState", { value: "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(writes(), 1);
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(writes(), 1);
  t.mock.timers.tick(1000);
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(writes(), 2);
});
