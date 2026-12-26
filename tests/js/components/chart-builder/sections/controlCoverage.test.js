/**
 * The full list of controls each chart type shows on the Style and Text tabs, in
 * standard and Advanced Mode. The Data tab's groups have their own suites; the
 * measure selects are listed at the end.
 */
import React from "react";
import { cleanup, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { config, schema, lineRows } from "@/tests/fixtures/visualization-v3/renderer";
import { SidebarTab, controlNames, renderInMode } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
import GeographySection from "@/components/chart-builder/sections/GeographySection";
import OutcomeSection from "@/components/chart-builder/sections/OutcomeSection";

beforeEach(() => {
  state.config = config();
  state.schema = schema;
  state.dispatch.mockClear();
  preview.result = { observations: lineRows, periods: [2020, 2025, 2030] };
});

const TITLES = ["Show title", "Title", "Title size", "Show subtitle", "Subtitle", "Subtitle size"];
const TEXT_WITHOUT_AXES = [...TITLES, "Show source and notes", "Notes", "Legend", "Data labels", "Decimal places"];
const TEXT = [...TEXT_WITHOUT_AXES, "Axis labels"];
const COLORS = ["Color palette", "Legend position"];
const AXIS_LABELS = ["Show X axis label", "X axis label", "Show Y axis label", "Y axis label"];
const valueAxis = (axis) => [`${axis} axis minimum`, `${axis} axis maximum`, "Number type"];
const X_VALUES = [...AXIS_LABELS, ...valueAxis("X"), "Grid lines"];
const ROW_LABELS = ["Groups", "Rows"];
const RAMP = ["Color palette", "Legend position", "Invert color scale", "Pick my own colors"];
const MAP_CLASSES = ["Class breaks", "Classes"];

const EXPECTED = {
  line: [
    ...TEXT, ...COLORS, ...AXIS_LABELS, ...valueAxis("Y"), "Grid lines", "Years per tick",
    "Markers", "Dashed lines for a range of years", "First dashed year", "Last dashed year", "Range label",
    "Space between years (px)", "Space between grid lines (px)",
  ],
  // Diverging bars run left to right, so the X axis holds the values.
  bar: [
    ...TEXT, ...COLORS, ...X_VALUES,
    "Orientation", "Bars along", "Stacking", "Show total on each bar", "Sort", "Space between groups",
    "Show values", "Label", "Position", "Diverging bars",
    "Center", "Reference line", "Line label", "Threshold colors",
  ],
  dumbbell: [
    ...TEXT, ...COLORS, ...X_VALUES, ...ROW_LABELS, "Show axis", "Position",
    "Style", "Show point values", "Label", "First line only",
  ],
  // Show values for names the dots the chart draws. The fixture's question holds
  // one comparison over three years, so the dots are the years.
  dotPlot: [
    ...TEXT, ...COLORS, ...X_VALUES, ...ROW_LABELS, "Show axis",
    "Marker size", "Show point values", "2020", "2025", "2030",
  ],
  forest: [
    ...TEXT, ...COLORS, ...X_VALUES, ...ROW_LABELS, "Show axis",
    "Interval ends", "Estimate", "No-effect line", "Axis center", "Show point values",
  ],
  heatmap: [...TEXT, ...RAMP, ...AXIS_LABELS, "Scale", "Show cell values"],
  scatter: [...TEXT, ...COLORS, ...X_VALUES, ...valueAxis("Y"), "Point labels", "Fit both axes to the data"],
  bubble: [...TEXT, ...COLORS, ...X_VALUES, ...valueAxis("Y"), "Point labels", "Fit both axes to the data"],
  pie: [...TEXT_WITHOUT_AXES, ...COLORS, "Size"],
  choroplethMap: [...TEXT_WITHOUT_AXES, ...RAMP, ...MAP_CLASSES, "Scale"],
  symbolMap: [...TEXT_WITHOUT_AXES, ...RAMP, ...MAP_CLASSES, "Color by value"],
};

// The value axis's tick increment needs a numeric field on that axis, so only
// the charts bound below show it.
const ADVANCED_ONLY = {
  line: ["Tick increment"],
  bar: ["Track rail", "Minimal axis", "Color bars by", "Tick increment"],
  scatter: ["Tick increment", "Tick increment"],
  bubble: ["Tick increment", "Tick increment"],
};

/** Every switch that reveals more controls, turned on. */
function openConfig(type) {
  const next = config(type, {
    diverging: type === "bar",
    showPointLabels: true,
    symbolGradient: true,
    colorScale: "diverging",
    dashedRange: { from: 2025, to: 2030, label: "Projected" },
    ...(type === "bar" ? { showValueLabels: true, stackMode: "stacked" } : {}),
  });
  next.presentation.bindings = {
    line: { x: "Year", y: "Population" },
    bar: { category: "Location", y: "Population" },
    scatter: { x: "Horizontal", y: "Population" },
    bubble: { x: "Horizontal", y: "Population" },
    dumbbell: { group: "Location" },
    dotPlot: { group: "Location" },
    forest: { group: "Location" },
  }[type] || {};
  return next;
}

for (const type of Object.keys(EXPECTED)) {
  it.each([["standard", false], ["advanced", true]])(
    `${type} shows exactly its Style and Text controls in %s mode`,
    (_, advanced) => {
      state.config = openConfig(type);
      const { container } = renderInMode(<><SidebarTab tab="style" /><SidebarTab tab="text" /></>, advanced);
      expect(controlNames(container)).toEqual(
        [...EXPECTED[type], ...(advanced ? ADVANCED_ONLY[type] || [] : [])].sort(),
      );
      for (const name of [/tooltip template/i, /indentation/i, /legend label for/i, /watermark/i]) {
        expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
      }
    },
  );
}

it("shows Legend position on the Style tab only", () => {
  renderInMode(<SidebarTab tab="text" />, true);
  expect(screen.queryByLabelText("Legend position")).not.toBeInTheDocument();
  cleanup();
  renderInMode(<SidebarTab tab="style" />, true);
  expect(screen.getAllByLabelText("Legend position")).toHaveLength(1);
});

// ── Measure selects and Rank by ──────────────────────────────────────

const qSchema = {
  id: "housing", inlineOnly: false, subsets: { Counties: ["County"] },
  time: { availablePeriods: [2025], reportingPeriods: [2025], defaultReportingPeriod: 2025 },
  filterDimensions: [],
  fields: {
    Year: { kind: "temporal", label: "Year" },
    M0: { kind: "measure", label: "Measure 0", unit: "number", calculations: ["actual"] },
    M1: { kind: "measure", label: "Measure 1", unit: "number", calculations: ["actual"] },
    M2: { kind: "measure", label: "Measure 2", unit: "number", calculations: ["actual"] },
  },
};
function moduleQuestion(chartType, outcomes, ranking) {
  return {
    version: 3,
    question: {
      dataset: { kind: "module", moduleId: "housing" }, source: "ACS", outcomes,
      geography: { subset: "Counties", locations: ["Alameda"] },
      time: { contract: "snapshot", year: 2025 },
      calculation: { id: "actual", params: ranking ? { ranking } : {} },
      comparisons: [{ id: "cmp_1", dimensions: {} }],
    },
    presentation: { chartType, comparisonPresentation: "combined" },
    editorModel: { chartType, calculations: ["actual", "ranking"] },
  };
}
const y = { role: "y", measureId: "M0" };
const x = { role: "x", measureId: "M1" };
const size = { role: "size", measureId: "M2" };
const ranking = { n: 5, direction: "top" };
function measureControls(chartType, outcomes, ranked, advanced = true) {
  state.schema = qSchema;
  state.config = moduleQuestion(chartType, outcomes, ranked);
  const { container } = renderInMode(<><OutcomeSection /><GeographySection /></>, advanced);
  return controlNames(container).filter((name) =>
    /^(Outcome|Vertical axis|Horizontal axis|Bubble size|Rank by)/.test(name),
  );
}

it.each([
  ["scatter", [y, x], ["Horizontal axis", "Vertical axis"]],
  ["bubble", [y, x, size], ["Bubble size", "Horizontal axis", "Vertical axis"]],
  ["line", [y], ["Outcome"]],
])("%s shows only its own measure selects", (type, outcomes, names) => {
  expect(measureControls(type, outcomes)).toEqual(names);
});
it("shows Rank by in Advanced Mode, with Ranked values on a chart of several measures", () => {
  expect(measureControls("scatter", [y, x], ranking)).toContain("Rank by");
  cleanup();
  expect(measureControls("scatter", [y, x], ranking, false)).not.toContain("Rank by");
  cleanup();
  // One measure: nothing to rank by but the outcome itself.
  expect(measureControls("scatter", [y], ranking)).not.toContain("Rank by");
  cleanup();
  expect(measureControls("line", [y], ranking)).not.toContain("Rank by");
  cleanup();
  expect(measureControls("scatter", [y, x])).not.toContain("Rank by");
});
