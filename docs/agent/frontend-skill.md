---
name: frontend-skill
description: "Use this skill when changing frontend code in app/, components/, or lib/. It covers component reuse, styling, data requests, charts, and accessibility."
Topic: Skill Guide
Content Type: Skill
pinned: false
Date Published: June 30, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Finalized
---

# Frontend Skill

Check the UI Kit at `/ui-kit` and search `components/` before creating a component. Reuse the component, props, and classes that implement the pattern. Extend an existing variant when it fits. If the interaction needs a new reusable pattern, add it to the UI Kit and explain the choice in the handoff.

---

## Write the Component

Use `components/charts/GraphTabs.js` as a header example. Place the client directive first when needed. Then add the file header, imports, local constants, pure helpers, the main component, and any private subcomponents, in that order.

```js
/**
 * ComponentName.js — what the component renders.
 *
 * Props:
 *   propName {Type} — purpose and default, if any
 *
 * Data sources:
 *   - Via props from parent
 *
 * UI Kit reference:
 *   - Name of the pattern
 */
```

List every prop. For a server component, name each source it reads. For a page-specific pattern, use `None — unique to this page`. Keep the header focused on the current interface.

- Group imports in this order with blank lines between groups: React and Next.js, third-party packages, local components, helpers, then constants. Use the `@/` alias for project paths.
- Destructure props and set defaults in the function signature. Use `is`, `has`, or `show` for Boolean props, `on` for callbacks, and specific nouns for data.
- In large files (about 200 lines or more), put major section names between lines of equals signs in a JSDoc block. Use short comment headings such as `// ── Helpers ──` for smaller groups.
- Explain source rules, thresholds, and workarounds in comments. Remove obsolete code. Write tasks as `TODO(author): description`.

---

## Apply Styles and Accessibility Rules

Use Tailwind utilities for static styles. Use an inline style for a computed value such as a width based on data. Group classes by layout, size, spacing, typography, color, border, effect, and responsive rule.

Use `lib/constants.js` for colors, fonts, spacing, and other design tokens. Add a missing token there before using it. The UI Kit shows how to combine tokens in components.

Make controls operable by keyboard and associate form labels with controls. Give images descriptive alt text or empty alt text for a decorative image. Pair color with text, a pattern, or an icon. Give charts a screen-reader summary or data table when feasible.

---

## Load Data and Handle State

Read cleaned CSVs in server modules under `lib/data/`. These modules use `node:fs`. Client components receive props or call the topic route at `app/api/<topic>/route.js`.

| Request | Purpose |
|---|---|
| `POST` | Submit a chart question. See `components/chart-builder/chartData.js`. |
| `GET ?view=locations` | Fill the location picker. |
| `GET ?view=preview` | Fill View Data. |
| `GET ?view=csv` | Download the cleaned table. |

Keep shared state in the nearest common parent. Keep local controls and hover state in the component. Derive filtered data from existing state and use `useMemo` for computed results. Filter loaded data in the browser when possible.

When inputs change, abort the old request and ignore late responses. Follow `components/chart-builder/useLocationOptions.js`. Render loading, error, and success states. Display both `error` and `source` from an API error and give the reader a recovery action, as in `components/chart-builder/wizard/PreviewPane.js`. If one location lacks data for the selected period, omit it with a note.

---

## Change a Chart

Use visx for charts other than the choropleth and symbol maps. Only `components/charts/ChartRenderer.js` mounts `PlotlyChart`. Keep the dynamic Plotly import in `components/charts/PlotlyChart.js`.

1. Build a pure model in `lib/visualization/models/`. It converts prepared observations into series, points, axis ranges, and key entries.
2. Draw from `{ model, width, height }` in `components/charts/visx/`. Let `ChartFrame` measure the space and draw the title, key, and source box. For a chart outside the editor, follow `components/ui-kit/SpecimenChart.js` and use the same tagged result, frame, and renderer.
3. For a new visx chart type, update `VISX_CHART_TYPES` in `lib/visualization/chartRegistry.js`, `MODEL_BUILDERS` in `lib/visualization/models/index.js`, and `VISX_CHARTS` in `ChartRenderer.js` together.
4. Read chart style values from `CHART_STYLE` in `lib/visualization/chartStyle.js`. The map adapters also take their font from it. Read common chart settings through `lib/visualization/models/sharedSettings.js`. Use the brand palette and the PPIC orange token for statewide highlights.

---

## Check the Result

Run the affected frontend tests and `npm run lint`. Run `npm run test:visual` after changes that can affect a chart, including chart code, visualization models, shared styles, fonts, or rendering dependencies. Browser checks run across platforms. Screenshot comparisons require macOS.

- **Changed picture:** Open `tests/visual/review.html` to compare the approved, new, and difference images. Fix any unintended change. For an intended change, inspect the picture and give the user the full review-page path, filter, and picture name. After approval, run `npm run test:visual:update` and check the results.
- **New layout:** Add the case to `tests/visual/chartPictures.js` and its sample data to `tests/fixtures/visualization-v3/rendererVisual.js`. Run the visual tests to create the first picture. Run `npm run review:charts`, inspect it for clipped or missing elements, and request review on the page.
- Keep approved pictures with the code change when a commit is authorized. The generated review page stays local. Report failed or skipped checks.
