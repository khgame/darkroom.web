// Continue an actual exported completed game through ordinary UI controls.
const cfg = globalThis.DARKROOM_PLAYTEST;
if (!cfg?.projectDir || !cfg.taskSpaceId)
  throw new Error("Provide projectDir and taskSpaceId");
const fs = await import("node:fs/promises");
const task = await taskSpace(cfg.taskSpaceId),
  page = task.page("p1"),
  out = cfg.projectDir + "/docs/testing/return-evidence/";
const started = Date.now(),
  receipts = [];
const clock = () =>
  page.evaluate(
    () => document.querySelector('[data-testid="clock"]').textContent,
  );
async function events() {
  return page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-action="choose"]')].find(
      (b) => !b.disabled,
    );
    if (b) {
      const text = b.textContent;
      b.click();
      return text;
    }
    return null;
  });
}
async function shot(name, width = 1296, height = 900) {
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 700,
  });
  const s = await page.cdp("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false,
  });
  await fs.writeFile(out + name, Buffer.from(s.data, "base64"));
}
await events();
await page.evaluate(() =>
  document.querySelector(".return-board").scrollIntoView({ block: "start" }),
);
await shot("returns-before-desktop.png");
const before = await clock();
for (const [id, zone, choice] of [
  ["bridge-watch", "river", "keepers"],
  ["town-table", "ruins", "archive"],
  ["night-path", "observatory", "lamps"],
]) {
  await events();
  const start = await clock(),
    wallStart = Date.now();
  const clicked = await page.evaluate(
    ({ id, zone }) => {
      const b = document.querySelector(
        `[data-definition="quest:${id}"] [data-action="explore:${zone}"]`,
      );
      if (!b || b.disabled) return false;
      b.click();
      return true;
    },
    { id, zone },
  );
  if (!clicked) throw new Error("Cannot start normal return visit " + id);
  while (true) {
    if (Date.now() - wallStart > 150000)
      throw new Error("Return visit timed out " + id);
    const incident = await events();
    if (incident) receipts.push({ incident, clock: await clock() });
    const ready = await page.evaluate((id) => {
      const b = document.querySelector(`.return-card [data-quest="${id}"]`);
      return !!b && !b.disabled;
    }, id);
    if (ready) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const arrival = await clock();
  const opened = await page.evaluate((id) => {
    const b = document.querySelector(`.return-card [data-quest="${id}"]`);
    if (!b || b.disabled) return false;
    b.click();
    return true;
  }, id);
  if (!opened) throw new Error("Story became unavailable before opening");
  await page.waitForSelector("dialog.quest-dialog", { state: "visible" });
  const paused = await clock();
  const text = await page.evaluate(
    () => document.querySelector("dialog.quest-dialog").textContent,
  );
  if (id === "bridge-watch") {
    await shot("return-dialog-desktop.png");
    await shot("return-dialog-mobile.png", 390, 844);
  }
  await new Promise((r) => setTimeout(r, 10000));
  const afterReading = await clock();
  if (paused !== afterReading)
    throw new Error("Story dialog did not freeze clock");
  const mobile = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    dialogWidth: document.querySelector("dialog").getBoundingClientRect().width,
    dialogHeight: document.querySelector("dialog").getBoundingClientRect()
      .height,
    buttons: [
      ...document.querySelectorAll('dialog [data-action^="quest:"]'),
    ].map((b) => ({
      height: b.getBoundingClientRect().height,
      width: b.getBoundingClientRect().width,
      disabled: b.disabled,
    })),
  }));
  await page.evaluate(
    ({ id, choice }) => {
      const b = document.querySelector(
        `dialog [data-action="quest:${id}"][data-choice="${choice}"]`,
      );
      if (!b || b.disabled) throw new Error("Story option unavailable");
      b.click();
    },
    { id, choice },
  );
  receipts.push({
    id,
    zone,
    choice,
    start,
    arrival,
    paused,
    afterReading,
    wallSeconds: (Date.now() - wallStart) / 1000,
    text,
    mobile,
  });
  await fs.writeFile(
    out + "return-progress.json",
    JSON.stringify({ before, receipts }, null, 2),
  );
  console.log({ id, choice, start, arrival, paused, afterReading });
}
await page.evaluate(() =>
  document.querySelector('[data-action="pause"]').click(),
);
const after = await clock();
await page.evaluate(() =>
  document.querySelector(".return-board").scrollIntoView({ block: "start" }),
);
await shot("returns-after-desktop.png");
await shot("returns-after-mobile.png", 390, 844);
const result = await page.evaluate(() => ({
  clock: document.querySelector('[data-testid="clock"]').textContent,
  board: document.querySelector(".return-board").textContent,
  errors: window.__campQAErrors || [],
  width: innerWidth,
  scrollWidth: document.documentElement.scrollWidth,
  buttons: [...document.querySelectorAll(".return-card button")].map((b) => ({
    text: b.textContent,
    height: b.getBoundingClientRect().height,
  })),
  originalCount: document.querySelector(".story-board .section-top small")
    ?.textContent,
}));
const download = page.waitForEvent("download", { timeout: 10000 });
await page.evaluate(() =>
  [...document.querySelectorAll("button")]
    .find((b) => b.textContent === "设置与存档")
    .click(),
);
await page.evaluate(() =>
  [...document.querySelectorAll("dialog button")]
    .find((b) => b.textContent === "导出存档")
    .click(),
);
await (await download).saveAs(out + "return-save.json");
await page.evaluate(() =>
  document.querySelector('button[aria-label="关闭设置与存档"]').click(),
);
await fs.writeFile(
  out + "return-browser.json",
  JSON.stringify(
    {
      source: "docs/testing/hour-evidence/save.json",
      sourceClock: "66:14",
      before,
      after,
      wallSeconds: (Date.now() - started) / 1000,
      receipts,
      result,
    },
    null,
    2,
  ),
);
console.log({
  complete: true,
  before,
  after,
  wallSeconds: (Date.now() - started) / 1000,
  result,
});
