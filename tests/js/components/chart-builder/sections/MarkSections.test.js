/** The groups for one chart type's own marks: lines, ranges, intervals, points, dots, pies, and cells. */
import React from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config, comparisons, observations, schema, lineRows } from "@/tests/fixtures/visualization-v3/renderer";
import { SidebarTab, olderConfig, renderInMode, styleAction } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
import { getSetting } from "@/lib/visualization/settingsRegistry";

beforeEach(() => {
  state.schema = schema;
  state.dispatch.mockClear();
  preview.result = { observations: lineRows, periods: [2020, 2025, 2030] };
});
function show(type, appearance = {}) {
  state.config = config(type, appearance);
  return renderInMode(<SidebarTab />, false);
}

// Each group belongs to one chart, apart from Points.
it.each([
  ["line", "Lines"], ["bar", "Bars"], ["dumbbell", "Range"], ["forest", "Intervals"],
  ["scatter", "Points"], ["bubble", "Points"], ["dotPlot", "Dots"], ["pie", "Donut hole"],
  ["heatmap", "Cells"], ["choroplethMap", null], ["symbolMap", null],
])("a %s shows only its own group: %s", (type, own) => {
  show(type);
  const all = ["Lines", "Bars", "Range", "Intervals", "Points", "Dots", "Donut hole", "Cells"];
  // Names the group's header button, so a Range field inside an axis does not count.
  const shown = all.filter((name) => screen.queryByRole("button", { name, expanded: true }));
  expect(shown).toEqual(own ? [own] : []);
});

describe("Lines", () => {
  const range = { from: 2025, to: 2030, label: "Projected" };
  const DASHED = "Dashed lines for a range of years";

  // The style guide avoids markers on lines, so only a saved "on" shows them.
  it.each([[undefined, false], ["auto", false], ["on", true]])("reads Markers from %s", (markerMode, on) => {
    show("line", markerMode ? { markerMode } : {});
    const markers = screen.getByRole("switch", { name: "Markers" });
    expect(markers).toHaveAttribute("aria-checked", String(on));
    fireEvent.click(markers);
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("markerMode", on ? "off" : "on"));
  });

  it("starts the dashed range from the projected years", () => {
    show("line");
    const toggle = screen.getByRole("switch", { name: DASHED });
    expect(toggle).not.toBeChecked();
    expect(screen.queryByLabelText("Range label")).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(state.dispatch).toHaveBeenCalledWith(
      styleAction("dashedRange", { from: 2030, to: 2030, label: "Projected" }),
    );
  });

  it("offers only years that are in the data", async () => {
    const user = userEvent.setup();
    show("line", { dashedRange: range });
    for (const name of ["First dashed year", "Last dashed year"]) {
      await user.click(screen.getByLabelText(name));
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["2020", "2025", "2030"]);
      await user.keyboard("{Escape}");
    }
    await user.click(screen.getByLabelText("First dashed year"));
    await user.click(screen.getByRole("option", { name: "2020" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("dashedRange", { ...range, from: 2020 }));
  });

  it("returns to the projected years, saves the label, and clears when switched off", () => {
    show("line", { dashedRange: { ...range, from: 2020, to: 2025 } });
    fireEvent.click(screen.getByRole("button", { name: "Use projected years" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(
      styleAction("dashedRange", { from: 2030, to: 2030, label: "Projected" }),
    );
    fireEvent.change(screen.getByLabelText("Range label"), { target: { value: "Forecast" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(
      styleAction("dashedRange", { from: 2020, to: 2025, label: "Forecast" }),
    );
    fireEvent.click(screen.getByRole("switch", { name: DASHED }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("dashedRange", undefined));
  });

  it("registers the dashed range as a line-only presentation setting", () => {
    expect(getSetting("dashedRange")).toMatchObject({
      charts: ["line"], classification: "presentation", configPath: "presentation.appearance.dashedRange",
    });
  });
});

describe("Range", () => {
  it("offers which ends to label once point values are on", () => {
    const off = show("dumbbell");
    expect(screen.getByLabelText("Show point values")).not.toBeChecked();
    expect(screen.queryByLabelText("First line only")).not.toBeInTheDocument();
    off.unmount();
    show("dumbbell", { showPointLabels: true });
    fireEvent.click(screen.getByLabelText("First line only"));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("pointLabelsFirstLineOnly", true));
    fireEvent.click(screen.getByRole("radio", { name: "End" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("pointLabelEnds", "end"));
  });

  it("saves the arrow style", () => {
    show("dumbbell");
    expect(screen.getByRole("radio", { name: "Dots" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Arrow" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("rangeStyle", "arrow"));
  });
});

describe("Row labels", () => {
  const rowLabels = () => within(screen.getByRole("group", { name: "Row labels" }));

  it("aligns rows on a range chart, and groups once the chart draws them", () => {
    state.config = config("dumbbell");
    state.config.presentation.bindings = {};
    preview.result = { observations: observations.filter((row) => row.comparisonId === "latina"), periods: [2020, 2030] };
    const one = renderInMode(<SidebarTab />, false);
    expect(rowLabels().getByLabelText("Rows")).toBeInTheDocument();
    expect(rowLabels().queryByLabelText("Groups")).not.toBeInTheDocument();
    one.unmount();

    state.config.question.comparisons.push({ id: "white", dimensions: {}, customLabel: "White Women", color: "Navy" });
    preview.result = {
      observations: observations.filter((row) => row.comparisonId !== "black"),
      periods: [2020, 2030],
      comparisons: comparisons.slice(0, 2),
    };
    renderInMode(<SidebarTab />, false);
    for (const name of ["Groups", "Rows"]) {
      const choices = within(rowLabels().getByLabelText(name));
      expect(choices.getByRole("radio", { name: "Left" })).toBeChecked();
    }
    fireEvent.click(within(rowLabels().getByLabelText("Groups")).getByRole("radio", { name: "Center" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("groupLabelAlignment", "center"));
    fireEvent.click(within(rowLabels().getByLabelText("Rows")).getByRole("radio", { name: "Right" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("variableLabelAlignment", "right"));
  });

  it("covers an older view's grouped bars only when they are horizontal", () => {
    for (const [orientation, shown] of [["vertical", false], ["horizontal", true]]) {
      state.config = { ...olderConfig("bar", { orientation }), bindings: { group: "Location" } };
      const { unmount } = renderInMode(<SidebarTab />, false);
      expect(Boolean(screen.queryByRole("group", { name: "Row labels" }))).toBe(shown);
      unmount();
    }
  });
});

describe("Intervals", () => {
  it("sets and clears the axis center", () => {
    const first = show("forest");
    expect(screen.getByLabelText("Axis center")).toHaveValue(null);
    fireEvent.change(screen.getByLabelText("Axis center"), { target: { value: "1" } });
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("center", 1));
    first.unmount();
    show("forest", { center: 1 });
    fireEvent.change(screen.getByLabelText("Axis center"), { target: { value: "" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("center", null));
  });

  it("saves the ends and the estimate's marker", async () => {
    const user = userEvent.setup();
    show("forest");
    await user.click(screen.getByLabelText("Interval ends"));
    await user.click(screen.getByRole("option", { name: "Dots" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("endpointStyle", "dots"));
    await user.click(screen.getByLabelText("Estimate"));
    await user.click(screen.getByRole("option", { name: "Diamond" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("pointStyle", "diamond"));
  });
});

describe("Points, Dots, Donut hole, and Cells", () => {
  it("saves a scatter's labels and fitted axes", () => {
    show("scatter");
    fireEvent.click(within(screen.getByLabelText("Point labels")).getByRole("radio", { name: "Off" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("pointLabels", "off"));
    fireEvent.click(screen.getByLabelText("Fit both axes to the data"));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("fitAxes", true));
  });

  it.each([
    ["dotPlot", "Marker size", "markerSize", 9],
    ["pie", "Size", "hole", 0],
  ])("saves the %s slider %s", (type, name, key, start) => {
    show(type);
    const slider = screen.getByRole("slider", { name });
    expect(slider).toHaveAttribute("aria-valuenow", String(start));
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction(key, expect.any(Number)));
    expect(state.dispatch.mock.calls.at(-1)[0].value).toBeGreaterThan(start);
  });

  it("chooses which dots carry a value", () => {
    show("dotPlot", { showPointLabels: true });
    const list = within(screen.getByRole("group", { name: "Show values for" }));
    expect(list.getAllByRole("checkbox")).toHaveLength(3);
    fireEvent.click(list.getByRole("checkbox", { name: "2025" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("pointLabelSeries", { 2025: false }));
  });

  it("starts a heatmap with cell values off and saves the switch", () => {
    show("heatmap");
    const toggle = screen.getByRole("switch", { name: "Show cell values" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("showCellValues", true));
  });
});
