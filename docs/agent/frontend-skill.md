---
name: frontend-skill
description: >
  Conventions for this repository's React and Next.js files: component reuse, headers,
  styling tokens, charts, and accessibility. Use when creating or changing a .js file
  under app/, components/, or lib/.
Topic: Skill Guide
Content Type: agent instructions
pinned: false
Date Published: June 30, 2026
Last Updated: 12/23/2026 - 03:00 PM
Status: Finalized
---

# Frontend Skill

Conventions for writing well-structured, self-documenting React/Next.js components. Every component should be understandable by someone who has never seen the codebase, just by reading the file header and prop definitions.

---

## Guiding Principle

**Reuse what exists before building something new.** The first step for any frontend task is to check the UI Kit page and the existing `components/` tree. If an existing component can serve the need (with or without minor extension), use it. If you add one, say why nothing existing fit.

---

## Component Reuse Policy

Before creating a component:

1. **Check the UI Kit page** for an existing pattern that fits (see [UI Kit Reference](#ui-kit-reference))
2. **Search `components/`** for one that does the same or a similar thing
3. **Consider extending it** with a new prop or variant

If none of these work, create the component and say in your summary why nothing existing fit.

### When Reuse Applies

- A button with different text is not a new component — it is a prop
- A card with a slightly different layout is a variant, not a new component — add a `variant` prop
- A chart wrapper that filters differently is a configuration change — parameterize the existing wrapper
- A completely new interaction pattern with no existing analog is a legitimate new component

### Anti-patterns

- Creating `SpecialButton.js` when `Button.js` exists and accepts `variant`/`size` props
- Copying an existing component, tweaking two lines, and saving it as a new file
- Building a one-off layout wrapper when the UI Kit already defines that pattern
- Bypassing the UI Kit because "it's faster to just write it from scratch"

---

## UI Kit Reference

The project maintains a **UI Kit as a page on the main website** (not a standalone app or separate design system site). This page is the canonical visual reference for every reusable element: buttons, cards, form controls, typography specimens, color swatches, chart containers, and layout patterns.

### How to Use It

- **Before building any UI element**, check the UI Kit page to see if the pattern already exists
- **Match the UI Kit's implementation** — use the same component, the same props, the same class names. Do not approximate it with fresh markup
- **When the UI Kit lacks a pattern you need**, add it to the Kit along with the feature and mention it in your summary, instead of leaving a one-off
- **When the UI Kit and `constants.js` conflict**, `constants.js` is the source of truth for token values (colors, spacing, fonts), and the UI Kit is the source of truth for how those tokens are composed into components

---

## Component File Header (Required)

Every component file begins with a JSDoc block containing these sections in order:

1. **Filename and purpose** — one line: `ComponentName.js — what it renders`
2. **Props** — every prop with its type and a brief description
3. **Data sources** — what data the component expects and where it originates
4. **UI Kit reference** — whether this component implements a UI Kit pattern (or is unique)

```js
/**
 * GraphTabs.js — single-select "visualize by group" control (pill buttons).
 *
 * Props:
 *   options       {Array<string | {value, label?, disabled?}>} — the selectable groups
 *   value         {string}   — controlled active value (omit for uncontrolled)
 *   onValueChange {Function} — called with the newly selected value
 *   label         {string}   — optional leading label (also the group's accessible name)
 *
 * Data sources:
 *   - Via props from parent
 *
 * UI Kit reference:
 *   - Segmented pill selector
 */
```

### Rules

- The **first line** is always `ComponentName.js — short description`
- **Props** lists every prop the component accepts, with its type in braces and a brief annotation
- **Data sources** names where the data originates — an API route, a static JSON file, a parent component's fetch, or props drilled from a page orchestrator
- Keep the header to what a reader needs to use the file. Leave out dates, plan names, and what the file used to do
- **UI Kit reference** states which UI Kit pattern this component implements, or `None — unique to this page` if it has no Kit analog
- Server components that load data directly should list those sources under **Data sources**; client components that receive data via props should say `Via props from parent`

---

## Internal Structure

### Section Headers

Use the same two-level visual header system as the Python conventions, adapted for JS files.

**Level 1 — Major sections** (top-level logical blocks within large components or utility files):

```js
/**
 * ======================================================================
 * Section Name
 * ======================================================================
 */
```

**Level 2 — Subsections** (helper groups, related hooks, logical groupings):

```js
// ── Helpers ──────────────────────────────────────────────────────────
```

Most components are short enough that only Level 2 headers are needed (or none at all). Reserve Level 1 for files over ~200 lines, such as complex page orchestrators or large utility files.

### Standard Section Order

Component files follow this top-to-bottom order:

```
1. "use client" directive (if needed — omit for server components)
2. JSDoc file header (the block described above)
3. Imports (React/Next → third-party → local components → lib/utils → constants)
4. Constants / static config local to this file
5. Helper functions (pure functions used only by this component)
6. Component definition (export default function)
7. Sub-components (if tightly coupled and not reused elsewhere)
```

For a complete example, read `components/charts/GraphTabs.js`.

---

## Styling Conventions

### Tailwind CSS First

All styling uses Tailwind CSS utility classes. No inline `style` objects except for truly dynamic values that Tailwind cannot express (e.g., a width computed from data).

```jsx
// Correct — Tailwind utilities
<div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">

// Correct — dynamic value that must be computed
<div style={{ width: `${percentage}%` }}>

// Wrong — static values in style objects
<div style={{ borderRadius: "8px", padding: "16px", backgroundColor: "#FFFFFF" }}>
```

### Design Tokens from `constants.js`

Colors, fonts, spacing values, and brand tokens come from `lib/constants.js`. Never hard-code a hex color, font family, or layout dimension inside a component.

```js
// Correct
import { COLORS } from "@/lib/constants";

// Wrong
const HIGHLIGHT_COLOR = "#CA4F1A"; // defined inside the component file
```

If a token does not yet exist in `constants.js`, add it there first, then import it.

### Class Organization

When a Tailwind `className` string gets long, group utilities in this order for readability: **layout → sizing → spacing → typography → colors → borders → effects → responsive**.

```jsx
<h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 border-b pb-2 md:text-xl">
```

---

## Prop Conventions

### Destructure in the Signature

Always destructure props in the function signature, not inside the body. This makes the component's interface visible at a glance.

```js
// Correct
export default function Panel({ title, children, className = "" }) {

// Wrong
export default function Panel(props) {
  const { title, children, className } = props;
```

### Default Values

Provide defaults for optional props directly in the destructuring. Do not use `defaultProps` (deprecated in React 19).

```js
export default function MetricDisplay({
  value,
  label,
  format = "number",     // "number" | "percent" | "currency"
  trend = null,          // { direction: "up"|"down", magnitude: number } or null
  size = "md",           // "sm" | "md" | "lg"
}) {
```

### Prop Naming

- Boolean props use `is`/`has`/`show` prefixes: `isLoading`, `hasError`, `showLegend`
- Callback props use `on` prefix: `onSelect`, `onYearChange`, `onLocationChange`
- Data props use descriptive nouns: `locations`, `yearRange`, `chartData`
- Avoid generic names like `data` or `items` when a more specific name exists

---

## Data & State Conventions

### Where Data Comes From

Each topic has one API route, `app/api/<topic>/route.js`:

- Charts `POST` a question to it. The editor's preview does this through `components/chart-builder/chartData.js`.
- `GET ?view=locations` fills the location picker, `GET ?view=preview` fills View Data, and `GET ?view=csv` downloads the whole cleaned table.

Server files in `lib/data/` read the cleaned CSVs. They use `node:fs`, so a `"use client"` file must never import them. A client component requests data from the route or receives it through props.

### State Ownership

State lives in the lowest common ancestor of the components that need it. Avoid lifting state higher than necessary.

- **Page-level state:** active tab, selected geographic level, year range — lives in the page's top-level client component
- **Component-level state:** dropdown open/closed, search input text, hover highlight — lives in the component itself
- **Derived values:** filtered data, computed aggregations — use `useMemo`, not separate state

### Fetching in a Client Component

- Abort the previous request when its inputs change, and ignore a response that arrives late. `components/chart-builder/useLocationOptions.js` is the pattern to follow
- Fetch once and filter in the browser when the data is already loaded

---

## Chart Component Conventions

Every chart except the two maps draws with visx (`components/charts/visx/`): line, bar, range, dot plot, scatter, bubble, forest, heatmap, and pie. Plotly.js (via `react-plotly.js`) draws only the choropleth and symbol maps, and is loaded on demand through `next/dynamic` inside `components/charts/PlotlyChart.js`. Each chart type's renderer is declared in `lib/visualization/chartRegistry.js`. Chart components follow these conventions.

### Model and Drawing Pattern

A chart is built in two steps, so the drawing stays testable without a browser:

1. **A model builder** in `lib/visualization/models/` turns prepared observations into a plain description of what to draw (series, points, axis ranges, key entries). It is a pure function with no React.
2. **A visx drawing** in `components/charts/visx/` takes `{ model, width, height }` and draws it. It never measures itself: `ChartFrame` measures the space and hands it an exact size, and draws the title, key, and source box around it.

`components/charts/ChartRenderer.js` is the one place that maps a chart type to its drawing, and the only file that mounts `PlotlyChart`. Nothing else imports `react-plotly.js` or `PlotlyChart`; a guard test in `tests/js/architecture/visualizationV3Cutover.test.js` enforces this. A new chart type registers in three places in one change: `VISX_CHART_TYPES` (chartRegistry.js), `MODEL_BUILDERS` (`lib/visualization/models/index.js`), and `VISX_CHARTS` (ChartRenderer.js).

To show a chart outside the editor (the UI Kit, a fixture page), build the same tagged result the editor builds and draw it through `ChartFrame` and `ChartRenderer`, as `components/ui-kit/SpecimenChart.js` does. Never hand-build a Plotly figure or a one-off chart.

### Configuration Defaults

Chart style values (type sizes, line weights, spacing, export widths, the grid rule, the source box, and the hover label) live in one frozen object, `CHART_STYLE` in `lib/visualization/chartStyle.js`, built from `lib/constants.js` tokens. Every chart reads it:

- visx charts and `ChartFrame` read it directly;
- the map adapters in `lib/visualization/adapters/index.js` take the Plotly map's font from it; and
- the settings every chart shares (labels, typography, key placement, number formats) are read once, by `lib/visualization/models/sharedSettings.js`.

Do not repeat style values per chart. Add a missing value to `constants.js` or `chartStyle.js`, then import it.

### Chart Pictures

`tests/visual/__screenshots__/` holds an approved picture of each chart layout, drawn from sample data. `npm run test:visual` redraws the charts and fails when one no longer matches. The pictures catch side effects that other tests miss, such as a label that disappears or moves.

Run it after changing `components/charts/`, `lib/visualization/`, `lib/constants.js`, `app/globals.css`, fonts, or the visx, Plotly, or Next.js version. When a picture does not match:

1. Open `tests/visual/review.html`. Every `npm run test:visual` run rebuilds it, with changed charts first: approved, new, and difference pictures together.
2. If the task was not meant to change that chart's look, fix the code. Never re-record to make a test pass.
3. If it was, look at the new picture yourself, then ask the user to review it. Once they approve, run `npm run test:visual:update`, which re-records only the pictures that no longer match, and commit them with the code change.

Pictures are compared only on macOS, where they were recorded. On other systems, such as GitHub's Linux runners, the rest of the browser checks still run.

#### Reviewing charts

`tests/visual/review.html` is where the user reviews charts. Give them its full path, and name the filter (All, Line, Bar, Range, Scatter, Forest, Heatmap, Pie, or Maps) and the pictures to look at. Do not paste screenshots into the chat or build a separate page. It is generated and not committed; `npm run review:charts` rebuilds it without running the tests.

A new chart type or layout needs a new picture:

1. Add it to `tests/visual/chartPictures.js`, with its sample data in `tests/fixtures/visualization-v3/rendererVisual.js`.
2. Run `npm run test:visual`. The first run fails because there is no approved picture, and records one. The review page marks it "New picture".
3. Run `npm run review:charts`, check the picture yourself for overlapping, cut-off, or missing parts, and ask the user to review it before it is committed.

### Brand Colors in Charts

Chart colors reference the brand palette from `constants.js`. The highlight color for California / statewide aggregates is the PPIC orange. Do not hard-code hex values inside chart component files.

---

## Documentation Standards

### Inline Comments

The same rules as the Python conventions:

- Comment **why**, not **what**. `// Filter to counties` above `.filter(d => d.geoLevel === "County")` is noise. `// Counties only — cities dwarf the bar chart scale` is useful
- Comment non-obvious business logic, threshold values, and workarounds
- Describe the code as it is now. Dates, plan names, and what the code used to do belong in the commit message
- Never comment out code and leave it — delete it (git has the history)

### TODO Format

Use a consistent format so TODOs are greppable:

```js
// TODO(trinity): add mobile breakpoint for chart height — currently overflows on small screens
```

Format: `TODO(author): description`. No bare `// TODO` without attribution.

---

## Error & Loading State Handling

### Every Async Boundary Needs Three States

Any component that depends on fetched data must handle: **loading**, **error**, and **success**. Do not render a chart with `undefined` data and let it crash silently.

`useLocationOptions.js` returns one `{ status, locations, error }` object, and the component renders each `status` explicitly. API errors arrive as `{ error, source }`; show both, as `components/chart-builder/wizard/PreviewPane.js` does.

### Error Messages Are Actionable

Error states tell the user what went wrong and what they can do. "Failed to load data" is insufficient. "Population data unavailable — try refreshing, or select a different year range" is useful.

### Fail Gracefully on Missing Data

If a location has no data for a selected year range, omit it from the chart with a note — do not crash the entire page. This mirrors the Python convention of skipping with a warning rather than halting.

---

## Accessibility Baseline

These are non-negotiable minimums, not aspirational goals:

- Every interactive element is reachable and operable by keyboard
- Every `<img>` has a descriptive `alt` (or `alt=""` if purely decorative)
- Form controls have associated `<label>` elements
- Color is never the sole means of conveying information — pair it with text, pattern, or icon
- Chart components include a visually hidden summary or data table for screen readers when feasible

---

## Import Order

Imports are grouped with a blank line between each group, in this order:

```js
// 1. React / Next.js
import { useState, useMemo } from "react";
import Link from "next/link";

// 2. Third-party libraries
import dynamic from "next/dynamic";
import Papa from "papaparse";

// 3. Local components
import ChartFrame from "@/components/charts/ChartFrame";
import { Button } from "@/components/ui/button";

// 4. Utilities and data helpers
import { getModuleSchema } from "@/lib/visualization/moduleRegistry";

// 5. Constants and config
import { COLORS } from "@/lib/constants";
```

Always use the `@/` path alias. Never use relative paths like `../../lib/constants`.
