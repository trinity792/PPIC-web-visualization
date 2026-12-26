/**
 * sidebarSections.js — the graph-editor sidebar's groups, in order.
 *
 * Single source of truth for which setting groups exist, which tab each one is
 * on, and when each one applies. Both editor shells render this list through
 * `EditorSidebar`. Each group's component supplies its own heading, so a name is
 * written once, beside the controls it covers.
 *
 * A group is gated by any of:
 *   - `key`    — the chart type's descriptor must list this key in
 *                `sidebarSections` (chartRegistry.js).
 *   - `charts` — the chart types the group is for.
 *   - `when`   — (config, schema) => boolean, for groups that depend on the data
 *                or on another setting.
 *   - `advanced: true` — shows only in Advanced Mode.
 * A group with none of these always shows.
 *
 * This module is CLIENT-SAFE: it must never import `node:fs` or any server-only
 * module.
 *
 * Exports:
 *   SIDEBAR_TABS       — ordered tabs { value, label, emptyText }
 *   SIDEBAR_SECTIONS   — ordered group descriptors { value, tab, Component }
 *   visibleSectionsFor — which of them apply, in registry order
 *
 * Data sources:
 *   - lib/visualization/chartRegistry.js (per-chart-type `sidebarSections`)
 */

import { XAxisSection, YAxisSection } from "@/components/chart-builder/sections/AxisSection";
import BarSection, { DivergingBarSection } from "@/components/chart-builder/sections/BarSection";
import CategoriesSection, {
  hasCategories,
} from "@/components/chart-builder/sections/CategoriesSection";
import ChartTypeSection from "@/components/chart-builder/sections/ChartTypeSection";
import ColorSection from "@/components/chart-builder/sections/ColorSection";
import ComparisonsSection from "@/components/chart-builder/sections/ComparisonsSection";
import DatasetsSection, {
  hasDatasetControls,
} from "@/components/chart-builder/sections/DatasetsSection";
import GeographySection, {
  hasGeographicSubsets,
  hasPlaceRows,
} from "@/components/chart-builder/sections/GeographySection";
import LabelsSection, { SourceSection } from "@/components/chart-builder/sections/LabelsSection";
import LegendSection from "@/components/chart-builder/sections/LegendSection";
import {
  CellSection,
  DonutHoleSection,
  DotSection,
  IntervalSection,
  LineSection,
  PointSection,
  RangeSection,
  RowLabelSection,
  hasRowLabels,
} from "@/components/chart-builder/sections/MarkSections";
import OutcomeSection from "@/components/chart-builder/sections/OutcomeSection";
import TimeSection from "@/components/chart-builder/sections/TimeSection";
import { hasTransformControls } from "@/components/chart-builder/sections/TransformSection";
import TypographySection, {
  NumberSection,
} from "@/components/chart-builder/sections/TypographySection";
import { getChartType } from "@/lib/visualization/chartRegistry";
import { hasComparisonDimensions } from "@/lib/visualization/comparisons";

// ── Rules ────────────────────────────────────────────────────────────

const chartTypeOf = (config) => config.presentation?.chartType || config.chartType;

/**
 * Measure owns both encoding choices and the transformation. Keep it available
 * when either kind of control has something to show. The second branch matters
 * for stratified data tables in an older view: they have no chart encodings, but
 * their row filters still belong here.
 */
function hasOutcomeControls(config, schema) {
  if (config.version === 3) return true;
  const chartSections = getChartType(config.chartType)?.sidebarSections || [];
  return chartSections.includes("encodings") || hasTransformControls(config, schema);
}

/**
 * Categories covers what Locations does not: a chart whose rows are not places,
 * and pasted data, which has no geography at all. A current view offers it once
 * the preview has named the categories to list.
 */
function needsCategories(config, schema) {
  if (config.version === 3 && !hasCategories(config)) return false;
  if (!hasGeographicSubsets(config, schema)) return true;
  const level =
    config.version === 3 ? config.question?.geography?.subset : config.filters?.subset;
  return Boolean(level) && !hasPlaceRows(chartTypeOf(config));
}

function isDiverging(config) {
  const appearance =
    config.version === 3 ? config.presentation?.appearance : config.appearance;
  return Boolean(appearance?.diverging);
}

/** A data table draws no marks, so it has nothing to color or size. */
const drawsMarks = (config) => getChartType(chartTypeOf(config))?.colorEncoding !== "none";

const CHARTS_WITH_AXES = ["line", "bar", "dumbbell", "dotPlot", "forest", "scatter", "bubble", "heatmap"];

// ── Registry ─────────────────────────────────────────────────────────

export const SIDEBAR_TABS = Object.freeze([
  { value: "data", label: "Data" },
  {
    value: "style",
    label: "Style",
    emptyText:
      "Tables have no style settings. Use the Text tab for the title, notes, and decimals.",
  },
  { value: "text", label: "Text" },
]);

/** Every group, top to bottom. The `top` tab is the part above the tabs. */
export const SIDEBAR_SECTIONS = Object.freeze([
  { value: "chart-type", tab: "top", Component: ChartTypeSection },

  { value: "datasets", tab: "data", Component: DatasetsSection, when: hasDatasetControls },
  { value: "axis", tab: "data", Component: OutcomeSection, when: hasOutcomeControls },
  {
    value: "comparisons",
    tab: "data",
    Component: ComparisonsSection,
    when: (config, schema) => config.version === 3 && hasComparisonDimensions(schema),
  },
  { value: "geography", tab: "data", Component: GeographySection, when: hasGeographicSubsets },
  { value: "categories", tab: "data", Component: CategoriesSection, when: needsCategories },
  {
    value: "time",
    tab: "data",
    Component: TimeSection,
    // A chart with no time axis (a forest plot; pasted data with no time
    // column) has nothing to ask, so the heading goes too.
    when: (config) => config.version === 3 && config.question?.time?.contract !== "none",
  },

  { value: "colors", tab: "style", Component: ColorSection, when: drawsMarks },
  { value: "legend", tab: "style", Component: LegendSection, when: drawsMarks },
  { value: "lines", tab: "style", Component: LineSection, charts: ["line"] },
  { value: "bars", tab: "style", Component: BarSection, charts: ["bar"] },
  {
    value: "diverging-bars",
    tab: "style",
    Component: DivergingBarSection,
    charts: ["bar"],
    when: isDiverging,
  },
  { value: "range", tab: "style", Component: RangeSection, charts: ["dumbbell"] },
  { value: "intervals", tab: "style", Component: IntervalSection, charts: ["forest"] },
  { value: "points", tab: "style", Component: PointSection, charts: ["scatter", "bubble"] },
  { value: "dots", tab: "style", Component: DotSection, charts: ["dotPlot"] },
  { value: "donut-hole", tab: "style", Component: DonutHoleSection, charts: ["pie"] },
  { value: "cells", tab: "style", Component: CellSection, charts: ["heatmap"] },
  { value: "row-labels", tab: "style", Component: RowLabelSection, when: hasRowLabels },
  { value: "x-axis", tab: "style", Component: XAxisSection, charts: CHARTS_WITH_AXES },
  { value: "y-axis", tab: "style", Component: YAxisSection, charts: CHARTS_WITH_AXES },

  { value: "labels", tab: "text", Component: LabelsSection, key: "labels" },
  { value: "source", tab: "text", Component: SourceSection, key: "labels" },
  { value: "typography", tab: "text", Component: TypographySection, when: drawsMarks },
  { value: "numbers", tab: "text", Component: NumberSection, key: "labels" },
]);

/**
 * Which groups apply to the current chart type and schema, in registry order.
 *
 * @param {object} config  the declarative chart configuration
 * @param {object} schema  the module (or byod) schema
 * @param {{only?: string[], exclude?: string[], advanced?: boolean}} [options]
 *   restrict the result to specific group values, or drop specific ones;
 *   registry order is preserved either way, so callers never control ordering
 *   by argument order. `advanced: false` drops Advanced-Mode-only groups.
 */
export function visibleSectionsFor(config, schema, { only, exclude, advanced = true } = {}) {
  const chartType = chartTypeOf(config);
  const chartSections = getChartType(chartType)?.sidebarSections || [];
  return SIDEBAR_SECTIONS.filter((section) => {
    if (only && !only.includes(section.value)) return false;
    if (exclude && exclude.includes(section.value)) return false;
    if (section.advanced && !advanced) return false;
    if (section.key && !chartSections.includes(section.key)) return false;
    if (section.charts && !section.charts.includes(chartType)) return false;
    if (section.when && !section.when(config, schema)) return false;
    return true;
  });
}
