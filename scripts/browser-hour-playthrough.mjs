const { pathToFileURL } = await import("node:url");
const { resolve } = await import("node:path");
const config = globalThis.DARKROOM_PLAYTEST || {
  projectDir: process.env.DARKROOM_PROJECT_DIR,
  taskSpaceId: Number(process.env.DARKROOM_PLAYTEST_SPACE),
  pageId: process.env.DARKROOM_PLAYTEST_PAGE,
};
if (!config.projectDir)
  throw new Error("Set DARKROOM_PROJECT_DIR to the project directory");
const { decideHour: decide, HOUR_ATTRIBUTES: RPG_ATTRIBUTES } = await import(
  pathToFileURL(resolve(config.projectDir, "scripts/hour-playthrough.mjs")).href
);
const fs = await import("node:fs/promises");
const outputDir = resolve(config.projectDir, ".local", "playtest");
await fs.mkdir(outputDir, { recursive: true });
if (!config.taskSpaceId)
  throw new Error("Set DARKROOM_PLAYTEST_SPACE to the existing task space ID");
const task = await taskSpace(config.taskSpaceId);
const page = task.page(config.pageId || "p1");
await page.waitForFunction(() => !!window.__darkroom);
const began = config.startedAt ? Date.parse(config.startedAt) : Date.now();
if (!Number.isFinite(began)) throw new Error("Invalid playtest start time");
let clicks = 0;
const initial = await page.evaluate(() => window.__darkroom.getState());
if (initial.status === "ready" && initial.character.points === 7) {
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) => b.textContent.includes("人物档案"))
      .click(),
  );
  await page.waitForSelector("dialog[open]");
  for (const id of RPG_ATTRIBUTES)
    await page.evaluate(
      (id) => document.querySelector(`[data-action="upgrade:${id}"]`).click(),
      id,
    );
  await page.evaluate(() =>
    document.querySelector('button[aria-label="关闭人物档案"]').click(),
  );
}
let lastReport = -1;
let lastStep = "";
let progressedAt = Date.now();
let previousSeconds = -1;
const evidence = config.startedAt
  ? JSON.parse(
      await fs.readFile(resolve(outputDir, "darkroom-hour-real-playtest.json"), "utf8"),
    )
  : [];
await page.evaluate(() => {
  window.__playtestErrors = [];
  window.addEventListener("error", (e) =>
    window.__playtestErrors.push(e.message),
  );
  window.addEventListener("unhandledrejection", (e) =>
    window.__playtestErrors.push(String(e.reason)),
  );
});
console.log(
  JSON.stringify({
    startedAt: new Date(began).toISOString(),
    mode: "real clock, UI clicks only; no advance or resource injection",
    durationSeconds: 3600,
    resumed: !!config.startedAt,
  }),
);
let secondEnding = false;
while (
  Date.now() - began < 3600000 ||
  previousSeconds < 3600 ||
  !secondEnding
) {
  if (Date.now() - began > 5400000)
    throw new Error("Hour playtest exceeded 90 minutes");
  await page.waitForFunction(() => !!window.__darkroom);
  const s = await page.evaluate(async () => {
    if (!window.__playtestErrors) {
      window.__playtestErrors = [];
      window.addEventListener("error", (e) =>
        window.__playtestErrors.push(e.message),
      );
      window.addEventListener("unhandledrejection", (e) =>
        window.__playtestErrors.push(String(e.reason)),
      );
    }
    const { logs, ...state } = window.__darkroom.getState();
    return {
      ...state,
      recent: logs.slice(-2),
      errors: window.__playtestErrors || [],
      clock: document.querySelector("[data-testid=clock]")?.textContent,
    };
  });
  if (s.clock) {
    const [minutes, seconds] = s.clock.split(":").map(Number);
    if (minutes * 60 + seconds !== Math.floor(s.seconds))
      throw new Error("Observer and visible clock disagree");
  }
  if (s.errors.length)
    throw new Error("Browser errors: " + s.errors.join("; "));
  if (s.status === "dead") throw new Error("Died: " + JSON.stringify(s.recent));
  const elapsed = Math.floor((Date.now() - began) / 1000);
  if (s.seconds !== previousSeconds || s.status === "won") {
    progressedAt = Date.now();
    previousSeconds = s.seconds;
  }
  if (Date.now() - progressedAt > 60000)
    throw new Error(
      "No gameplay progress for 60 seconds: " +
        JSON.stringify({
          status: s.status,
          event: s.event,
          task: s.task,
          clock: s.clock,
        }),
    );
  if (Math.floor(elapsed / 60) !== lastReport) {
    lastReport = Math.floor(elapsed / 60);
    const row = {
      wall: elapsed,
      game: s.seconds,
      status: s.status,
      tech: s.technologies.length,
      buildings: s.buildings,
      task: s.task,
      campaignStep: s.campaign.step,
      health: Math.round(s.health),
      hunger: Math.round(s.hunger),
      thirst: Math.round(s.thirst),
      sanity: Math.round(s.sanity),
    };
    console.log(JSON.stringify(row));
    evidence.push(row);
    await fs.writeFile(
      resolve(outputDir, "darkroom-hour-real-playtest.json"),
      JSON.stringify(evidence, null, 2),
    );
    if ([5, 15, 25].includes(lastReport))
      await page.screenshot({
        path: resolve(outputDir, `darkroom-hour-minute-${lastReport}.png`),
      });
  }
  if (s.campaign.completedAt !== null) secondEnding = true;
  if (secondEnding && elapsed >= 3600 && s.seconds >= 3600) break;
  let action = s.status === "paused" ? { type: "resume" } : decide(s);
  if (s.status === "won") {
    await page.evaluate(() =>
      document.querySelector('[data-action="continue"]')?.click(),
    );
    console.log(JSON.stringify({ wall: elapsed, endingReachedAt: s.seconds }));
  } else {
    if (action?.type === "quest") {
      await page.evaluate(() =>
        document.querySelector('[data-tab="explore"]').click(),
      );
      await page.evaluate(
        (id) => document.querySelector(`[data-quest="${id}"]`)?.click(),
        action.id,
      );
      await page.waitForSelector("dialog[open]");
      await page.evaluate(
        ({ id, choice }) =>
          document
            .querySelector(
              `[data-action="quest:${id}"][data-choice="${choice}"]`,
            )
            ?.click(),
        action,
      );
      clicks++;
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }
    if (
      s.campaign.completedAt !== null &&
      s.status === "playing" &&
      !s.event &&
      !s.task
    ) {
      // Visit each location three times to exercise all narrative variants after the ending.
      const zones = [
        "forest",
        "river",
        "quarry",
        "ruins",
        "marsh",
        "observatory",
        "rift",
      ];
      const next = zones.find((id) => (s.discoveries[id] || 0) < 3);
      if (
        next &&
        s.health > 75 &&
        s.sanity > 70 &&
        s.hunger > 55 &&
        s.thirst > 55
      )
        action = { type: "explore", id: next };
    }
    if (action) {
      const actionKey = action.type + ("id" in action ? ":" + action.id : "");
      const requiredTab = [
        "gather",
        "dismantle",
        "fire",
        "build",
        "craft",
        "ritual",
      ].includes(action.type)
        ? "camp"
        : action.type === "trail"
          ? "trail"
          : action.type === "research"
            ? "research"
            : ["explore", "scavenge"].includes(action.type)
              ? "explore"
              : null;
      if (requiredTab) {
        const current = await page.evaluate(() =>
          document
            .querySelector(".game-tabs [aria-current]")
            ?.getAttribute("data-tab"),
        );
        if (current !== requiredTab)
          await page.evaluate(
            (tab) => document.querySelector(`[data-tab="${tab}"]`)?.click(),
            requiredTab,
          );
      }
      if (["explore", "scavenge"].includes(action.type))
        await page.evaluate(
          (id) => document.querySelector(`[data-region="${id}"]`)?.click(),
          action.id,
        );
      const buttons = await page.evaluate(
        (key) =>
          [...document.querySelectorAll("button[data-action]")]
            .filter((b) => b.getAttribute("data-action") === key)
            .map((b) => ({ disabled: b.disabled, text: b.innerText })),
        actionKey,
      );
      const index = action.type === "choose" ? action.index : 0;
      if (buttons[index] && !buttons[index].disabled) {
        await page.evaluate(
          ({ key, index }) => {
            const buttons = [
              ...document.querySelectorAll("button[data-action]"),
            ].filter((b) => b.getAttribute("data-action") === key);
            if (buttons[index] && !buttons[index].disabled)
              buttons[index].click();
          },
          { key: actionKey, index },
        );
        clicks++;
        if (
          ["build", "research", "explore", "ritual", "trail"].includes(
            action.type,
          ) &&
          actionKey !== lastStep
        ) {
          console.log(JSON.stringify({ wall: elapsed, action: actionKey }));
          lastStep = actionKey;
        }
      }
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 1800));
}
const final = await page.evaluate(async () => {
  return {
    state: window.__darkroom.getState(),
    errors: window.__playtestErrors || [],
  };
});
if (
  final.state.campaign.completedAt === null ||
  final.state.campaign.step !== 28
)
  throw new Error("Second chapter ending not reached");
await page.evaluate(() =>
  document.querySelector('[data-action="pause"]')?.click(),
);
await page.evaluate(() =>
  document.querySelector('[data-tab="journal"]')?.click(),
);
await page.screenshot({ path: resolve(outputDir, "darkroom-hour-complete.png") });
await fs.writeFile(
  resolve(outputDir, "darkroom-hour-playtest-final.json"),
  JSON.stringify(
    {
      wallSeconds: (Date.now() - began) / 1000,
      clicksInThisSegment: clicks,
      resumed: !!config.startedAt,
      ...final,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    complete: true,
    wallSeconds: (Date.now() - began) / 1000,
    gameSeconds: final.state.seconds,
    clicks,
    ending: final.state.ending,
    journal: final.state.meta.journal.length,
    errors: final.errors,
  }),
);
console.log(await page.snapshot());
