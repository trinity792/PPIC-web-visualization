/** Paste a table into the real tool and check the line chart it draws. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

import { PASTED_DATA_PICTURE } from "./chartPictures.js";

test("matches the approved monthly line layout", async ({ page }) => {
  const text = readFileSync(path.resolve("tests/fixtures/byod-shapes/wide-monthly-shares.txt"), "utf8");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  // The Vercel Analytics script exists only on Vercel, so a local server returns 404 for it.
  await page.route("**/_vercel/insights/script.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/visualization-tool");
  await page.getByRole("textbox", { name: /paste/i }).fill(text);
  await page.getByRole("button", { name: "Use pasted data", exact: true }).click();
  await page.getByRole("button", { name: "Proceed", exact: true }).click();
  const chart = page.locator('[data-chart-ready="true"]').first();
  await expect(chart).toBeVisible();
  await expect(chart.locator('[data-mark="series-line"]')).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  expect(errors).toEqual([]);
  // The floating Report and Back to top buttons overlap the chart's corner.
  await page.addStyleTag({ content: "body > .fixed { visibility: hidden; }" });
  await expect(chart).toHaveScreenshot(PASTED_DATA_PICTURE.file);
});
