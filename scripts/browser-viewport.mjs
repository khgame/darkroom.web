// Preserve the browser's existing zoom while testing the intended CSS size.
export async function setViewport(page, view) {
  await page.cdp("Emulation.setDeviceMetricsOverride", {
    ...view,
    deviceScaleFactor: 1,
  });
  const actual = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
  }));
  if (
    Math.abs(actual.width - view.width) > 1 ||
    Math.abs(actual.height - view.height) > 1
  )
    await page.cdp("Emulation.setDeviceMetricsOverride", {
      ...view,
      width: Math.round((view.width * view.width) / actual.width),
      height: Math.round((view.height * view.height) / actual.height),
      deviceScaleFactor: 1,
    });
}
