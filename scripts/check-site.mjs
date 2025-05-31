import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { act, createGame, tick } from "../src/game/engine.ts";
import { serializeSave } from "../src/game/persistence.ts";

// Play up to the first population increase, then exercise the old save format through
// the same import control a returning player uses. Never grant inventory.
function shelterSave() {
  const state = createGame(undefined, 42);
  act(state, { type: "start" });
  act(state, { type: "fire" });
  act(state, { type: "prepare-build", id: "shelter" });
  tick(state, 40);
  act(state, { type: "build", id: "shelter" });
  tick(state, 10);
  assert.equal(state.buildings.shelter, 1);
  tick(state, 20);
  assert.equal(state.town.population, 2);
  act(state, { type: "pause" });
  delete state.town;
  state.residents = { first: "rest" };
  return Buffer.from(serializeSave(state));
}

// Pass a deployment path for the local build, or the full URL of a live site.
const target = process.argv[2] ?? "/";
const server = target.startsWith("/")
  ? await preview({ base: target, preview: { host: "127.0.0.1", port: 0, open: false } })
  : null;

async function checkGame(browser, url, width, height) {
  const touch = width < 700;
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(url.href))
      errors.push(`Outside game directory: ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", (request) => errors.push(`Failed: ${request.url()} ${request.failure()?.errorText}`));
  page.setDefaultTimeout(12000);

  async function activate(selector) {
    const control = typeof selector === "string" ? page.locator(selector) : selector;
    if (touch) await control.tap();
    else await control.click();
    assert.deepEqual(await page.evaluate(() => [scrollX, scrollY]), [0, 0]);
  }
  async function checkArt(selector) {
    await page.locator(selector).evaluate((image) => image.decode());
  }

  async function openTown() {
    await activate("[data-camp-view=town]");
    // Closing or reloading while the CSS background is still downloading
    // cancels the request on slower connections. Verify the rendered asset.
    await page.locator(".town-hero").evaluate(async (hero) => {
      const background = getComputedStyle(hero).backgroundImage;
      const src = background.match(/url\("([^"]+)"\)/)?.[1];
      if (!src) throw new Error("Missing population panel background");
      const image = new Image();
      image.src = src;
      await image.decode();
    });
  }

  try {
    await page.goto(url.href);
    await checkArt(".intro-visual img");
    await activate("[data-action=start]");
    await checkArt(".camp-picture img");
    await activate("[data-action=fire]");
    const wood = page.locator('[data-action="gather:wood"] .gather-stock');
    const before = Number(await wood.textContent());
    await activate('[data-action="gather:wood"]');
    const after = Number(await wood.textContent());
    assert.ok(after > before, "Gathering should increase the wood supply");
    await activate("[data-action=pause]");
    await page.reload();
    await page.locator("[data-action=resume]").waitFor();
    await page.locator(".camp-stage.fire-lit").waitFor();
    assert.equal(Number(await wood.textContent()), after, "Saved wood supply");
    await activate("[data-tab=explore]");
    await checkArt(".map-art");
    await activate("[data-region=ruins]");
    await activate("[data-route-next=river]");
    assert.match(await page.locator(".region-benefit").innerText(), /汲水/);
    assert.equal(await page.locator('[data-action="explore:river"]').count(), 1);
    assert.equal(await page.locator('[data-action="scavenge:river"]').count(), 0);
    await activate("[data-tab=character]");
    await checkArt(".attribute-portrait img");
    await activate("[data-tab=camp]");
    await activate("[data-action=resume]");
    await page.locator("[data-action=pause]").waitFor();
    await activate(page.getByRole("button", { name: "设置与存档" }));
    await page.locator('input[type="file"]').setInputFiles({
      name: "shelter.json", mimeType: "application/json", buffer: shelterSave(),
    });
    await page.getByText("存档已导入。关闭设置后可继续。").waitFor();
    await activate("dialog .dialog-heading button");
    await openTown();
    const job = page.getByRole("textbox", { name: "采石人数" });
    assert.equal(await job.inputValue(), "0");
    await activate(page.getByRole("button", { name: "增加采石人数" }));
    await activate("dialog .dialog-heading button");
    await page.reload();
    await openTown();
    assert.equal(await job.inputValue(), "1");
    await activate('[data-plan="loft"]');
    await page.locator('[data-action="build:workbench"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(`Passed ${width}x${height} ${url.href}`);
  } finally {
    await page.close();
  }
}

try {
  const url = new URL(server ? server.resolvedUrls.local[0] : target);
  assert.ok(url.pathname.endsWith("/"), "Use a site URL ending with /");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await checkGame(browser, url, 1280, 800);
    await checkGame(browser, url, 390, 844);
    await checkGame(browser, url, 320, 568);
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
}
