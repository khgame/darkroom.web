import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createGame } from "../src/game/engine.ts";
import { possibilities } from "../src/game/experience.ts";
import { setViewport } from "./browser-viewport.mjs";
// Caller owns one Ego TaskSpace. Read DOM and exercise actual controls only.
export async function inspectGrowth(page, directory) {
  const views = [
    { width: 1229, height: 691, mobile: false },
    { width: 390, height: 844, mobile: true },
    { width: 390, height: 667, mobile: true },
    { width: 360, height: 640, mobile: true },
    { width: 320, height: 568, mobile: true },
    { width: 844, height: 390, mobile: true },
  ];
  const results = [];
  for (const view of views) {
    await setViewport(page, view);
    await page.evaluate(() =>
      document.querySelector(".growth-trigger").click(),
    );
    await page.waitForSelector(".growth-book", { state: "visible" });
    for (const mode of ["footsteps", "catalog"]) {
      if (mode === "catalog")
        await page.evaluate(() =>
          document
            .querySelector(".growth-book .folio-heading .text-button")
            .click(),
        );
      const row = await page.evaluate(
        (mode) => ({
          mode,
          size: [innerWidth, innerHeight],
          document: [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
          ],
          scroll: [scrollX, scrollY],
          count: document.querySelector(".growth-book .page-turn select")
            .options.length,
          leaf: document.querySelector("[data-unlock]").dataset.unlock,
          clipped: [
            ...document.querySelectorAll(
              ".growth-book > .dialog-heading button,.growth-book .folio-heading button,.growth-book .folio-actions button,.growth-book .page-turn button,.growth-book .page-turn select",
            ),
          ]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return (
                r.width &&
                (r.left < 0 ||
                  r.right > innerWidth ||
                  r.top < 0 ||
                  r.bottom > innerHeight)
              );
            })
            .map((e) => e.textContent),
        }),
        mode,
      );
      assert.deepEqual(row.size, row.document);
      assert.deepEqual(row.scroll, [0, 0]);
      assert.deepEqual(row.clipped, []);
      assert.equal(
        row.count,
        mode === "footsteps" ? 9 : possibilities(createGame()).length,
      );
      results.push(row);
      if (mode === "footsteps" || view.width === 320) {
        const shot = await page.cdp("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        await fs.writeFile(
          `${directory}/growth-${view.width}x${view.height}-${mode}.png`,
          Buffer.from(shot.data, "base64"),
        );
      }
    }
    await page.keyboard.press("Escape");
  }
  await setViewport(page, {
    width: 390,
    height: 667,
    mobile: true,
  });
  await page.evaluate(() => document.querySelector(".growth-trigger").click());
  await page.waitForSelector(".growth-book", { state: "visible" });
  await page.evaluate(() =>
    document.querySelector(".growth-book .folio-heading .text-button").click(),
  );
  const ids = await page.evaluate(() =>
    [...document.querySelector(".growth-book .page-turn select").options].map(
      (o) => o.value,
    ),
  );
  for (const id of ids) {
    await page.evaluate((id) => {
      const s = document.querySelector(".growth-book .page-turn select");
      s.value = id;
      s.dispatchEvent(new Event("change", { bubbles: true }));
    }, id);
    await page.waitForFunction(
      (id) => document.querySelector("[data-unlock]")?.dataset.unlock === id,
      id,
    );
  }
  await page.keyboard.press("Escape");
  await fs.writeFile(
    `${directory}/growth-matrix.json`,
    JSON.stringify({ layouts: results, catalogRead: ids }, null, 2),
  );
  return results;
}

export async function inspectActiveTask(page, directory) {
  const expected = await page.evaluate(
    () => document.querySelector(".trail-tools [data-wait]").dataset.remaining,
  );
  const rows = [];
  for (const [width, height, mobile] of [
    [1229, 691, false],
    [1296, 900, false],
    [390, 844, true],
    [390, 667, true],
    [360, 640, true],
    [320, 568, true],
    [844, 390, true],
  ]) {
    await setViewport(page, { width, height, mobile });
    const row = await page.evaluate(() => ({
      size: [innerWidth, innerHeight],
      document: [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ],
      scroll: [scrollX, scrollY],
      remaining: document.querySelector(".trail-tools [data-wait]").dataset
        .remaining,
      frozen: document.querySelector(".trail-tools [data-wait]").dataset.frozen,
      buttons: [
        ...document.querySelectorAll(
          ".trail-tools button,.task-panel button,.site-header button",
        ),
      ]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.width &&
            (r.top < 0 ||
              r.bottom > innerHeight ||
              r.left < 0 ||
              r.right > innerWidth)
          );
        })
        .map((b) => b.textContent),
    }));
    assert.deepEqual(row.size, row.document);
    assert.deepEqual(row.scroll, [0, 0]);
    assert.deepEqual(row.buttons, []);
    assert.equal(row.remaining, expected);
    assert.equal(row.frozen, "已暂停");
    rows.push(row);
    if ((width === 390 && height === 667) || width === 1229) {
      const shot = await page.cdp("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      await fs.writeFile(
        `${directory}/active-trail-${width}x${height}.png`,
        Buffer.from(shot.data, "base64"),
      );
    }
  }
  await fs.writeFile(
    `${directory}/active-task-matrix.json`,
    JSON.stringify(
      {
        fixture:
          "naturally simulated resources, paused bridge task imported through Settings",
        layouts: rows,
      },
      null,
      2,
    ),
  );
  return rows;
}
