/**
 * Screenshot, embed, and keyboard checks for every chart type.
 *
 * The chart checks use a deterministic fixture route at
 * `/__visual/visualization-v3`, which renders one chart from
 * `tests/fixtures/visualization-v3/` with no network access, no random ids, and
 * no timestamps. It is a test-only route and must not ship in the public
 * navigation.
 *
 * When a picture does not match, look at the difference first. Re-record it
 * only if the change was meant to alter how that chart is drawn.
 */

import { expect, test } from "@playwright/test";

import { FIXTURE_PICTURES } from "./chartPictures.js";

const FIXTURE_ROUTE = "/__visual/visualization-v3";

/** Wait for the renderer-neutral ready signal and loaded fonts.
 * `scenario` selects tests/fixtures/visualization-v3/rendererVisual.js.
 */
async function openChart(page, chart, options = {}) {
  const query = new URLSearchParams({ chart, ...options });
  await page.goto(`${FIXTURE_ROUTE}?${query}`);
  await page.locator(`[data-chart="${chart}"] [data-chart-ready="true"], [data-chart="${chart}"][data-chart-ready="true"]`).first().waitFor();
  await page.waitForFunction(() => document.fonts.status === "loaded");
}

const plot = (page) => page.getByTestId("visual-fixture-plot");

test.describe("chart pictures", () => {
  test.beforeEach(async ({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));
  for(const { name, chart, scenario, file } of FIXTURE_PICTURES) test(name, async ({ page }) => {
    const renderer = ["choroplethMap", "symbolMap"].includes(chart) ? "plotly" : "visx";
    await openChart(page, chart, { scenario, width: scenario === "narrow" ? "330" : "950" });
    // Prove the route honored the requested scenario before comparing pixels.
    await expect(plot(page)).toHaveAttribute("data-scenario", scenario);
    await expect(plot(page).locator('[data-chart-ready="true"]')).toHaveAttribute("data-renderer", renderer);
    if(scenario === "two-lines") await expect(plot(page).locator('[data-mark="direct-label"]')).toHaveCount(2);
    if(scenario === "five-lines") {
      await expect(plot(page).locator('[data-mark="direct-label"]')).toHaveCount(0);
      await expect(plot(page).locator('[data-key-position="right"]')).toBeVisible();
    }
    if(scenario === "dashed") await expect(plot(page).locator('[data-mark="series-line"][stroke-dasharray]').first()).toBeVisible();
    if(scenario === "frame") {
      // The source line cites the topic's dataset, not the Source filter value.
      for(const text of ["Figure 2", "Population", "Selected counties", "California Department of Finance (DOF), P-3 Population Projections", "Estimates may be revised."]) await expect(plot(page).getByText(text, { exact: false }).first()).toBeVisible();
    }
    if(scenario === "narrow") expect(Math.round((await plot(page).boundingBox()).width)).toBe(330);
    if(scenario === "values-inside-outside") await expect(plot(page).locator('[data-mark="value-label"][data-placement="outside"]').first()).toBeVisible();
    if(scenario === "percent-nested") await expect(plot(page).locator('[data-mark="group-label"]')).toHaveCount(2);
    if(scenario === "fifty-categories") await expect(plot(page).locator('[data-mark="category-label"][transform]')).toHaveCount(50);
    if(scenario === "nine-regions") await expect(plot(page).locator('[data-mark="category-label"][transform*="rotate(-45"]')).toHaveCount(9);
    if(scenario === "stacked-direct") await expect(plot(page).locator('[data-mark="direct-label"]')).toHaveCount(2);
    if(scenario === "cell-values") {
      await expect(plot(page).locator('[data-mark="cell-value"]')).toHaveCount(29);
      await expect(plot(page).locator('[data-mark="cell"][data-missing="true"]')).toHaveCount(1);
    }
    if(scenario === "long-slice") await expect(plot(page).locator('[data-mark="leader-line"]').first()).toBeVisible();
    await expect(plot(page)).toHaveScreenshot(file);
  });
});

test.describe("embed and keyboard access", () => {
  for(const chart of ["line", "bar", "dumbbell", "dotPlot", "forest", "heatmap", "scatter", "bubble", "pie", "choroplethMap", "symbolMap"]) {
    test(`${chart} embed fits the frame without editor controls`, async ({ page }) => {
      await openChart(page, chart, { embed: "1", scenario: "frame" });
      await expect(page.getByLabel("Color Palette")).toHaveCount(0);
      await expect(page.getByRole("button", { name: /generate chart/i })).toHaveCount(0);
      // Scatter and Bubble describe both axes by title; the rest name the measure.
      const description = ["scatter", "bubble"].includes(chart) ? /People against Year/ : /Population/;
      await expect(plot(page).locator('figcaption')).toHaveText(description);
      const outer = await plot(page).boundingBox();
      const source = await plot(page).locator('[data-frame-part="source"]').boundingBox();
      expect(source).not.toBeNull();
      expect(source.y + source.height).toBeLessThanOrEqual(outer.y + outer.height);
    });
  }
  for(const chart of ["line", "bar", "dumbbell", "dotPlot", "forest", "heatmap", "scatter", "bubble", "pie"]) {
    test(`${chart} tooltip is keyboard reachable with visible focus`, async ({ page }) => {
      await openChart(page, chart, { scenario: "default" });
      const drawing = plot(page).getByRole("img");
      // Reach through the tab order, not element.focus(), which bypasses it.
      for(let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        if(await drawing.evaluate(el => el === document.activeElement)) break;
      }
      await expect(drawing).toBeFocused();
      const focusVisible = await drawing.evaluate(el => {
        const style = getComputedStyle(el);
        return (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none";
      });
      expect(focusVisible).toBe(true);
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tooltip")).toBeVisible();
      const bounds = await plot(page).boundingBox();
      const tip = await page.getByRole("tooltip").boundingBox();
      expect(tip.x).toBeGreaterThanOrEqual(bounds.x);
      expect(tip.y).toBeGreaterThanOrEqual(bounds.y);
      expect(tip.x + tip.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(tip.y + tip.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    });
  }
});
