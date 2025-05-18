import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { setViewport } from "./browser-viewport.mjs";
// Rendered controls only. Caller owns one Ego TaskSpace and supplies a paused
// fixture with no dialog. These checks do not change inventory or game clocks.
export async function inspectConstruction(page, directory) {
  const rows = [];
  await fs.mkdir(directory, { recursive: true });
  for (const [width, height, mobile] of [
    [1229, 691, false],
    [390, 844, true],
    [390, 667, true],
    [360, 640, true],
    [320, 568, true],
    [844, 390, true],
  ]) {
    await setViewport(page, { width, height, mobile });
    await page.evaluate(() =>
      document.querySelector('[data-tab="camp"]').click(),
    );
    await page.evaluate(() =>
      document.querySelector('[aria-label="收起解锁提示"]')?.click(),
    );
    for (const view of ["map", "blueprint", "strategy"]) {
      if (view !== "map") {
        await page.evaluate(() =>
          document.querySelector('[data-camp-view="build"]').click(),
        );
        const ids = await page.evaluate(() =>
          [...document.querySelector(".camp-book select").options].map(
            (o) => o.value,
          ),
        );
        const selected = ids.includes("collector") ? "collector" : "workbench";
        await page.evaluate((selected) => {
          const select = document.querySelector(".camp-book select");
          select.value = selected;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }, selected);
        await page.waitForFunction(
          (selected) =>
            document.querySelector(`[data-definition="build:${selected}"]`),
          selected,
        );
        if (view === "strategy") {
          if (
            !(await page.evaluate(
              () => !!document.querySelector(".blueprint-modes"),
            ))
          ) {
            await page.keyboard.press("Escape");
            continue;
          }
          await page.evaluate(() =>
            document
              .querySelector(".blueprint-modes button:nth-child(2)")
              .click(),
          );
        }
      }
      const row = await page.evaluate((view) => {
        const selectors =
          view === "map"
            ? ".scene-hotspot,.camp-arrangements button,.gather-dock .gather-option > button"
            : ".camp-book > .dialog-heading button,.camp-book .folio-actions button,.camp-book .page-turn button,.camp-book .page-turn select";
        const clipped = [...document.querySelectorAll(selectors)]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            if (!r.width) return false;
            if (
              r.left < -1 ||
              r.right > innerWidth + 1 ||
              r.top < -1 ||
              r.bottom > innerHeight + 1
            )
              return true;
            for (
              let p = e.parentElement;
              p && p !== document.body;
              p = p.parentElement
            ) {
              // Native modal dialogs are in the top layer: ancestors outside
              // the dialog do not clip them, even inside the game's viewport.
              if (p instanceof HTMLDialogElement && p.open) {
                const pr = p.getBoundingClientRect();
                if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1) return true;
                break;
              }
              if (
                !["hidden", "auto", "scroll"].includes(
                  getComputedStyle(p).overflowY,
                )
              )
                continue;
              const pr = p.getBoundingClientRect();
              if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1) return true;
            }
            return false;
          })
          .map((e) => e.textContent);
        const costs = [
          ...document.querySelectorAll(
            view === "map" ? ".map-materials" : ".blueprint-material",
          ),
        ].map((e) => e.textContent);
        return {
          view,
          size: [innerWidth, innerHeight],
          document: [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
          ],
          scroll: [scrollX, scrollY],
          clipped,
          costs,
        };
      }, view);
      assert.deepEqual(row.size, row.document, `${view}: document overflow`);
      assert.deepEqual(row.scroll, [0, 0]);
      assert.deepEqual(row.clipped, [], `${view} ${row.size}: clipped control`);
      if (view === "blueprint") assert(row.costs.length >= 2);
      rows.push(row);
      const shot = await page.cdp("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false,
      });
      await fs.writeFile(
        `${directory}/${view}-${width}x${height}.png`,
        Buffer.from(shot.data, "base64"),
      );
      if (view !== "map")
        await page.evaluate(() =>
          document.querySelector(".camp-book > .dialog-heading button").click(),
        );
    }
  }
  await fs.writeFile(
    `${directory}/construction-matrix.json`,
    JSON.stringify(rows, null, 2),
  );
  return rows;
}
