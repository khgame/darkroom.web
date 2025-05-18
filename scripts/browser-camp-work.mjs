// Run inside Ego Browser Node.js with an existing space and production page.
const cfg = globalThis.DARKROOM_PLAYTEST;
if (!cfg?.projectDir || !cfg?.taskSpaceId)
  throw new Error("Provide DARKROOM_PLAYTEST projectDir and taskSpaceId");
const fs = await import("node:fs/promises");
const task = await taskSpace(cfg.taskSpaceId),
  page = task.page("p1");
const out = cfg.projectDir + "/docs/testing/return-evidence/";
const started = Date.now(),
  timeline = [],
  actions = [];
await page.evaluate(() => {
  window.__campQAErrors = [];
  window.addEventListener("error", (e) =>
    window.__campQAErrors.push(e.message),
  );
  window.addEventListener("unhandledrejection", (e) =>
    window.__campQAErrors.push(String(e.reason)),
  );
});
async function click(key) {
  const did = await page.evaluate((key) => {
    const button = [...document.querySelectorAll("button[data-action]")].find(
      (b) => b.dataset.action === key && !b.disabled,
    );
    if (!button) return false;
    button.click();
    return true;
  }, key);
  if (did) actions.push({ wallSeconds: (Date.now() - started) / 1000, key });
  return did;
}
const batches = [
  "food",
  "water",
  "stone",
  "wood",
  "food",
  "water",
  "stone",
  "food",
  "wood",
];
let cycle = 0,
  wasGathering = false,
  report = -1;
while (cycle < batches.length) {
  if (Date.now() - started > 600000)
    throw new Error("Camp UI route exceeded ten minutes");
  const v = await page.evaluate(() => {
    const parse = (text) => {
      const [m, s] = text.split(":").map(Number);
      return m * 60 + s;
    };
    const resource = (id) =>
      Number.parseInt(
        document.querySelector(`[data-resource="${id}"] strong`)?.textContent ||
          "0",
      );
    const fire = document
      .querySelector(".hearth-scene .section-top:last-child > small")
      ?.textContent.match(/\d+:\d+/)?.[0];
    return {
      clock: parse(document.querySelector("[data-testid=clock]").textContent),
      wood: resource("wood"),
      stone: resource("stone"),
      food: resource("food"),
      water: resource("water"),
      shelter: !!document.querySelector(
        '[data-definition="build:shelter"].built',
      ),
      workbench: !!document.querySelector(
        '[data-definition="build:workbench"].built',
      ),
      lit:
        document.querySelector(".hearth-scene h2").textContent !==
        "未点燃的篝火",
      fire: fire ? parse(fire) : 0,
      care:
        document.querySelector(".care-toggle")?.getAttribute("aria-pressed") ===
        "true",
      gathering: !!document.querySelector(".gathering-note"),
      choices: [...document.querySelectorAll('[data-action="choose"]')].map(
        (b, i) => ({ i, disabled: b.disabled }),
      ),
      task: !!document.querySelector('[data-action="cancel"]'),
      errors: window.__campQAErrors || [],
    };
  });
  if (v.errors.length) throw new Error(JSON.stringify(v.errors));
  const minute = Math.floor(v.clock / 30);
  if (minute !== report) {
    report = minute;
    timeline.push({ ...v, cycle, wallSeconds: (Date.now() - started) / 1000 });
    await fs.writeFile(
      out + "camp-timeline.json",
      JSON.stringify(timeline, null, 2),
    );
    console.log(
      JSON.stringify({
        clock: v.clock,
        cycle,
        care: v.care,
        food: v.food,
        water: v.water,
      }),
    );
  }
  if (v.choices.length) {
    const choice =
      v.choices.find((c) => c.i === 1 && !c.disabled) ||
      v.choices.find((c) => !c.disabled);
    if (!choice) throw new Error("No affordable incident choice");
    await page.evaluate(
      (i) => document.querySelectorAll('[data-action="choose"]')[i].click(),
      choice.i,
    );
  } else if (!v.lit || v.fire < 40) await click("fire");
  else if (!v.shelter || !v.workbench) {
    const id = v.shelter ? "workbench" : "shelter",
      wood = v.shelter ? 16 : 12,
      stone = v.shelter ? 8 : 6;
    if (!v.task && !(await click("build:" + id))) {
      if (v.wood < wood) await click("gather:wood");
      else if (v.stone < stone) await click("gather:stone");
    }
  } else if (!v.care) await click("care");
  else if (!v.gathering) {
    if (wasGathering) {
      cycle++;
      wasGathering = false;
    }
    if (cycle < batches.length)
      wasGathering = await click("gather-plan:" + batches[cycle]);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
await click("pause");
const before = await page.evaluate(() => ({
  clock: document.querySelector("[data-testid=clock]").textContent,
  work: document.querySelector(".camp-work").textContent,
  errors: window.__campQAErrors,
}));
const download = page.waitForEvent("download", { timeout: 10000 });
await page.evaluate(() =>
  [...document.querySelectorAll("button")]
    .find((b) => b.textContent.includes("设置与存档"))
    .click(),
);
await page.evaluate(() =>
  [...document.querySelectorAll("dialog button")]
    .find((b) => b.textContent === "导出存档")
    .click(),
);
await (await download).saveAs(out + "fresh-camp-save.json");
await page.evaluate(() =>
  document.querySelector('button[aria-label="关闭设置与存档"]').click(),
);
await fs.writeFile(
  out + "camp-browser.json",
  JSON.stringify(
    {
      wallSeconds: (Date.now() - started) / 1000,
      batches: cycle,
      actions,
      timeline,
      before,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    completed: true,
    batches: cycle,
    wallSeconds: (Date.now() - started) / 1000,
    clock: before.clock,
    errors: before.errors,
  }),
);
