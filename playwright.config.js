/**
 * Playwright configuration for the visual-regression suite.
 *
 * The Vitest suite runs in jsdom, which has no layout engine and no canvas, so
 * it can assert that a Plotly figure or a visx chart model is correct but not
 * that the picture is. The approved pictures (baselines) are in
 * `tests/visual/__screenshots__/`.
 *
 * The fixture page draws through the editor's ChartRenderer, which marks its
 * container `data-chart-ready="true"` once either library has finished drawing;
 * the spec waits for that mark and for fonts, never for a timeout.
 *
 * Playwright stays separate from Vitest because it owns a browser process and a
 * production Next.js server. Use `npm run test:visual`; install Chromium once
 * with `npx playwright install chromium` on a new machine. Vitest's include
 * glob is `tests/js/**`, so nothing here affects `npm test`.
 *
 * Every source of nondeterminism a screenshot can pick up is pinned below:
 * browser, viewport, device scale, colour scheme, locale, timezone, animation,
 * and caret. The fixture data is pinned by the page itself, which reads
 * `tests/fixtures/visualization-v3/` rather than a live API.
 *
 * Update a baseline only when a change was meant to alter how that chart is
 * drawn, and only after a person has looked at the difference. Any other
 * mismatch is a bug in the change. `npm run test:visual:update` re-records the
 * pictures that no longer match.
 */

/* global process */

import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PLAYWRIGHT_PORT || 3210);

export default defineConfig({
  testDir: "./tests/visual",
  snapshotDir: "./tests/visual/__screenshots__",
  // The pictures were recorded on macOS, and other systems draw text slightly
  // differently. Elsewhere (GitHub's Linux runners) every other check still runs.
  ignoreSnapshots: process.platform !== "darwin",
  // Rebuilds tests/visual/review.html, the page for looking at the pictures.
  globalTeardown: "./tools/build-chart-review.mjs",
  // One worker: parallel Next.js compilation makes the first screenshot of each
  // route race the font load, which is exactly the kind of flake that gets a
  // baseline "updated" instead of read.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? "github" : "list",

  expect: {
    toHaveScreenshot: {
      // An unchanged chart differs by 0 pixels; one missing or shifted label
      // differs by as few as 73. A share of the picture is too loose: 0.2% is
      // about 1,500 pixels.
      maxDiffPixels: 30,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },

  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    // Number and date formatting reach axis ticks and hover labels.
    trace: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],

  webServer: {
    // A production build, not the dev server: dev-only overlays, HMR sockets,
    // and unminified fonts all move pixels.
    command: `npm run build && npx next start --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
