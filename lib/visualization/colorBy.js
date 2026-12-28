/**
 * colorBy.js — the Color by setting of line and bar charts: one dimension gets
 * a color family each, and shades of that family show the other dimension.
 *
 * This module is CLIENT-SAFE: it must never import `node:fs` or any
 * server-only module.
 *
 * The chart models and the sidebar read the same plan, so the shades in the
 * Colors group are the colors on the chart.
 *
 * Settings (`appearance`):
 *   colorBy       — "series" (each series has its own color), "comparison",
 *                   "location" (line charts, and bars along years), or
 *                   "period" (bars along locations)
 *   colorFamilies — { [dimension]: { [groupId]: family name } }, the families
 *                   the reader picked; the rest are automatic
 *
 * Exports:
 *   MAX_SHADES                 — the most shades each chart type can show
 *   colorByPlan(series, input) — null when only one dimension varies, else {
 *     dimensions: [first, second], value, shadedBy,
 *     groups: [{ id, label, family, colors: [hex] }], shades: [{ id, label }],
 *     colors: { seriesId: hex } | null,
 *     problem: { dimension, count, limit, kind: "shades"|"families",
 *                alternative: dimension | null } | null
 *   }
 *   colorByPlanFor(input)      — the same, from the series the chart draws
 *
 * Data sources:
 *   - adaptObservations input (observations, comparisons, presentation, appearance)
 *   - ppicRamps.js (the style guide's shades)
 */

import { barSeries } from "./barSeries";
import { lineSeries } from "./lineSeries";
import { OFFICIAL_COMPARISON_COLOR_NAMES, officialComparisonColor } from "./palettes";
import { SHADE_FAMILIES } from "./ppicRamps";

export const MAX_SHADES = Object.freeze({ line: 3, bar: 4 });

const FAMILY_NAMES = SHADE_FAMILIES.map(({ name }) => name);

// ── Dimensions ───────────────────────────────────────────────────────

/** What one series stands for in a dimension, as { id, label }. */
function groupOf(entry, dimension) {
  if (dimension === "comparison") {
    const { comparison = {} } = entry;
    return {
      id: String(entry.comparisonId),
      label: entry.comparisonLabel || comparison.customLabel || comparison.label || String(entry.comparisonId),
    };
  }
  if (dimension === "period") return { id: String(entry.period), label: String(entry.period) };
  return { id: String(entry.geographyId), label: entry.geographyLabel || String(entry.geographyId) };
}

function groupsOf(series, dimension) {
  const groups = new Map();
  for (const entry of series) {
    const group = groupOf(entry, dimension);
    if (!groups.has(group.id)) groups.set(group.id, group);
  }
  const found = [...groups.values()];
  return dimension === "period"
    ? found.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
    : found;
}

// ── Families ─────────────────────────────────────────────────────────

/** The family of a comparison's own color, saved as an official name or its hex. */
function familyOfColor(color) {
  if (!color) return null;
  const wanted = String(color).toLowerCase();
  const name = OFFICIAL_COMPARISON_COLOR_NAMES.find(
    (entry) => entry.toLowerCase() === wanted || officialComparisonColor(entry).toLowerCase() === wanted,
  );
  return name === "Dark Gray" ? "Gray" : name || null;
}

/**
 * One family per group, never the same one twice. A family picked in the Colors
 * group comes first, then a comparison's own color, then the list's order. A
 * comparison keeps its place in the list while others are hidden.
 */
function assignFamilies(groups, dimension, { picked = {}, comparisons = [] }) {
  const assigned = {};
  const used = new Set();
  const give = (id, family) => {
    if (assigned[id] || !FAMILY_NAMES.includes(family) || used.has(family)) return;
    assigned[id] = family;
    used.add(family);
  };
  const byComparison = dimension === "comparison";
  const place = (id) => comparisons.findIndex((entry) => String(entry.id) === id);

  for (const { id } of groups) give(id, picked?.[id]);
  if (byComparison) {
    for (const { id } of groups) give(id, familyOfColor(comparisons[place(id)]?.color));
  }
  groups.forEach(({ id }, index) => {
    const position = byComparison ? place(id) : index;
    give(id, FAMILY_NAMES[position < 0 ? index : position]);
  });
  for (const { id } of groups) give(id, FAMILY_NAMES.find((name) => !used.has(name)));
  return assigned;
}

// ── Plan ─────────────────────────────────────────────────────────────

export function colorByPlan(series, { chartType, comparisons = [], appearance = {} }) {
  const limit = MAX_SHADES[chartType];
  if (!limit) return null;
  const second = series.some((entry) => entry.period !== undefined) ? "period" : "location";
  const groupsBy = { comparison: groupsOf(series, "comparison"), [second]: groupsOf(series, second) };
  const counts = [groupsBy.comparison.length, groupsBy[second].length];
  // The dimensions must cross. Two comparisons, each with its own place, are
  // two series, and one color each already tells them apart.
  if (Math.min(...counts) < 2 || series.length <= Math.max(...counts)) return null;

  const plan = { dimensions: ["comparison", second], value: "series", shadedBy: null, groups: [], shades: [], colors: null, problem: null };
  const value = plan.dimensions.includes(appearance.colorBy) ? appearance.colorBy : "series";
  if (value === "series") return plan;

  const shadedBy = plan.dimensions.find((dimension) => dimension !== value);
  const groups = groupsBy[value];
  const shades = groupsBy[shadedBy];
  const chosen = { ...plan, value, shadedBy };
  const fits = (colored, shaded) => colored.length <= FAMILY_NAMES.length && shaded.length <= limit;
  if (!fits(groups, shades)) {
    const tooManyShades = shades.length > limit;
    return {
      ...chosen,
      problem: {
        kind: tooManyShades ? "shades" : "families",
        dimension: tooManyShades ? shadedBy : value,
        count: tooManyShades ? shades.length : groups.length,
        limit: tooManyShades ? limit : FAMILY_NAMES.length,
        alternative: fits(shades, groups) ? shadedBy : null,
      },
    };
  }

  const families = assignFamilies(groups, value, { picked: appearance.colorFamilies?.[value], comparisons });
  const colored = groups.map((group) => ({
    ...group,
    family: families[group.id],
    colors: SHADE_FAMILIES.find(({ name }) => name === families[group.id]).shades[shades.length],
  }));
  const colors = Object.fromEntries(
    series.map((entry) => {
      const group = colored.find(({ id }) => id === groupOf(entry, value).id);
      const shade = shades.findIndex(({ id }) => id === groupOf(entry, shadedBy).id);
      return [entry.id, group.colors[shade]];
    }),
  );
  return { ...chosen, groups: colored, shades, colors };
}

export function colorByPlanFor(input) {
  const { chartType, observations = [], comparisons = [], presentation = {}, appearance = {} } = input;
  if (!MAX_SHADES[chartType]) return null;
  const alongLocations = chartType === "bar" && appearance.categoryAxis !== "period";
  const series = (alongLocations ? barSeries : lineSeries)(observations, comparisons, presentation);
  return colorByPlan(series, input);
}
