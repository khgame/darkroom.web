import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { setViewport } from "./browser-viewport.mjs";

// Run against an owned Ego Page with a lit, paused camp and no open dialog.
// This inspects and clicks rendered controls; it never accesses the game store.
export async function inspectStage(page, directory) {
  const views = [
    { width: 1229, height: 691, mobile: false },
    { width: 1296, height: 900, mobile: false },
    { width: 390, height: 844, mobile: true },
    { width: 390, height: 667, mobile: true },
    { width: 360, height: 640, mobile: true },
    { width: 320, height: 568, mobile: true },
    { width: 844, height: 390, mobile: true },
  ];
  assert.equal(
    await page.evaluate(() => !!document.querySelector("dialog[open]")),
    false,
  );
  const results = [];
  await fs.mkdir(directory, { recursive: true });
  for (const view of views) {
    await setViewport(page, view);
    for (const tab of [
      "camp",
      "explore",
      "research",
      "character",
      "trail",
      "journal",
    ]) {
      await page.evaluate(
        (id) => document.querySelector(`[data-tab="${id}"]`).click(),
        tab,
      );
      await page.waitForFunction(
        (id) =>
          document
            .querySelector(`[data-tab="${id}"]`)
            ?.hasAttribute("aria-current"),
        tab,
      );
      await page.evaluate(() =>
        document.querySelector('[aria-label="收起发现"]')?.click(),
      );
      const result = await page.evaluate(
        (tab) => ({
          tab,
          size: [innerWidth, innerHeight],
          document: [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
          ],
          scroll: [scrollX, scrollY],
          readers: [
            ...document.querySelectorAll(".folio-body,.trail-content"),
          ].map((e) => ({
            class: e.className,
            height: e.clientHeight,
            content: e.scrollHeight,
          })),
          clippedButtons: [
            ...document.querySelectorAll(
              ".game-stage button,.hud-supplies button,.game-tabs button,.world-bar button,.site-header button",
            ),
          ]
            .filter((button) => {
              const r = button.getBoundingClientRect();
              if (!r.width) return false;
              if (
                r.left < -1 ||
                r.right > innerWidth + 1 ||
                r.top < -1 ||
                r.bottom > innerHeight + 1
              )
                return true;
              for (
                let parent = button.parentElement;
                parent && parent !== document.body;
                parent = parent.parentElement
              ) {
                if (
                  !["auto", "hidden", "scroll"].includes(
                    getComputedStyle(parent).overflowY,
                  )
                )
                  continue;
                const clip = parent.getBoundingClientRect();
                if (r.top < clip.top - 1 || r.bottom > clip.bottom + 1)
                  return true;
              }
              return false;
            })
            .map((button) => button.textContent),
        }),
        tab,
      );
      results.push(result);
      assert.deepEqual(result.scroll, [0, 0], `${tab}: document moved`);
      assert.deepEqual(
        result.document,
        result.size,
        `${tab}: document overflow`,
      );
      assert.deepEqual(
        result.clippedButtons,
        [],
        `${tab} ${result.size.join("x")}: hidden operation`,
      );
      if (
        tab === "camp" ||
        tab === "trail" ||
        (!view.mobile && tab === "explore")
      ) {
        const shot = await page.cdp("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        await fs.writeFile(
          `${directory}/layout-${view.width}x${view.height}-${tab}.png`,
          Buffer.from(shot.data, "base64"),
        );
      }
    }
  }
  await fs.writeFile(
    `${directory}/viewport-matrix.json`,
    JSON.stringify(results, null, 2),
  );
  return results;
}
