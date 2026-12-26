/** The X axis and Y axis groups: labels, ranges, ticks, number types, and grid lines. */
import React from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config as savedConfig, schema as savedSchema } from "@/tests/fixtures/visualization-v3/renderer";
import { SidebarTab, olderConfig, renderInMode, styleAction } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
const CHARTS = ["line", "bar", "dumbbell", "dotPlot", "forest", "heatmap", "scatter", "bubble", "pie", "choroplethMap", "symbolMap"];
const schema = {
  inlineOnly: false,
  fields: {
    Region: { kind: "dimension", label: "Region" },
    Year: { kind: "temporal", label: "Year" },
    Value: { kind: "measure", label: "Value" },
    Income: { kind: "measure", label: "Median income" },
  },
};
const axisGroup = (name) => screen.getByRole("group", { name });

beforeEach(() => { state.schema = schema; state.dispatch.mockClear(); });
/** The Style tab for a configuration with fields bound to its axes. */
function show(type, { appearance = {}, bindings = {}, axisRanges, advanced = false } = {}) {
  state.config = { ...olderConfig(type, appearance), bindings, axisRanges };
  return renderInMode(<SidebarTab />, advanced);
}

describe("labels", () => {
  it.each(CHARTS)("offers a label for each axis a %s draws", (type) => {
    show(type);
    const drawsAxes = !["pie", "choroplethMap", "symbolMap"].includes(type);
    for (const name of ["X axis label", "Y axis label"]) {
      if (drawsAxes) expect(screen.getByLabelText(name)).toBeInTheDocument();
      else expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
    }
  });

  it("saves the text and hides the box with its switch", () => {
    const first = show("line");
    fireEvent.change(screen.getByLabelText("Y axis label"), { target: { value: "People" } });
    expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_LABEL", key: "yAxis", value: "People" });
    fireEvent.click(screen.getByLabelText("Show X axis label"));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("showXAxisLabel", false));
    first.unmount();
    show("line", { appearance: { showXAxisLabel: false } });
    expect(screen.queryByLabelText("X axis label")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Y axis label")).toBeInTheDocument();
  });
});

describe("grid lines", () => {
  // The switch sits with the axis whose ticks draw the lines.
  it.each([
    ["line", "Y axis"], ["bar", "Y axis"], ["scatter", "Y axis"], ["bubble", "Y axis"],
    ["dumbbell", "X axis"], ["dotPlot", "X axis"], ["forest", "X axis"],
  ])("offers one switch on a %s, under %s, and saves it", (type, axis) => {
    state.schema = savedSchema;
    state.config = savedConfig(type);
    renderInMode(<SidebarTab />, false);
    expect(screen.getAllByLabelText("Grid lines")).toHaveLength(1);
    const toggle = within(axisGroup(axis)).getByLabelText("Grid lines");
    // Lines start without a grid, as the style guide asks.
    const shown = type !== "line";
    expect(toggle).toHaveAttribute("aria-checked", String(shown));
    fireEvent.click(toggle);
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("hideGridLines", shown));
  });

  it("moves to the X axis with horizontal bars", () => {
    show("bar", { appearance: { orientation: "horizontal" } });
    expect(within(axisGroup("X axis")).getByLabelText("Grid lines")).toBeInTheDocument();
    expect(within(axisGroup("Y axis")).queryByLabelText("Grid lines")).not.toBeInTheDocument();
  });

  it.each(["heatmap", "pie", "choroplethMap", "symbolMap"])("offers none on a %s", (type) => {
    show(type);
    expect(screen.queryByLabelText("Grid lines")).not.toBeInTheDocument();
  });
});

describe("showing the axis of a row chart", () => {
  it.each([
    [{ showValueAxis: false }, false],
    [{ showValueAxis: false, hideXAxis: false }, true],
    [{ hideXAxis: true }, false],
    [{}, true],
  ])("reads Show axis from %j", (appearance, shown) => {
    state.schema = savedSchema;
    state.config = savedConfig("dumbbell", appearance);
    renderInMode(<SidebarTab />, false);
    const toggle = screen.getByLabelText("Show axis");
    expect(toggle).toHaveAttribute("aria-checked", String(shown));
    fireEvent.click(toggle);
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("hideXAxis", shown));
  });

  it("offers a position for the range chart's axis only", () => {
    const range = show("dumbbell");
    fireEvent.click(within(axisGroup("X axis")).getByRole("radio", { name: "Top" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("valueAxisPosition", "top"));
    range.unmount();
    show("forest");
    expect(within(axisGroup("X axis")).queryByRole("radio", { name: "Top" })).not.toBeInTheDocument();
  });
});

describe("range", () => {
  it.each([
    ["line", {}, ["Y"]],
    ["bar", {}, ["Y"]],
    ["bar", { orientation: "horizontal" }, ["X"]],
    ["dumbbell", {}, ["X"]],
    ["dotPlot", {}, ["X"]],
    ["forest", {}, ["X"]],
    ["scatter", {}, ["X", "Y"]],
    ["bubble", {}, ["X", "Y"]],
    ["pie", {}, []],
    ["heatmap", {}, []],
  ])("offers one for each numeric axis a %s draws (%j)", (type, appearance, axes) => {
    show(type, { appearance });
    for (const axis of ["X", "Y"]) {
      for (const end of ["minimum", "maximum"]) {
        const name = `${axis} axis ${end}`;
        if (axes.includes(axis)) expect(screen.getByLabelText(name)).toBeInTheDocument();
        else expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
      }
    }
  });

  it("saves each end, and clears the setting once both are blank", () => {
    show("line", { appearance: { verticalAxisRange: [null, 100] } });
    expect(screen.getByLabelText("Y axis minimum")).toHaveValue(null);
    expect(screen.getByLabelText("Y axis maximum")).toHaveValue(100);
    fireEvent.change(screen.getByLabelText("Y axis minimum"), { target: { value: "-5" } });
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("verticalAxisRange", [-5, 100]));
    fireEvent.change(screen.getByLabelText("Y axis maximum"), { target: { value: "" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("verticalAxisRange", undefined));
  });

  it("explains a minimum at or above the maximum", () => {
    show("line", { appearance: { verticalAxisRange: [50, 10] } });
    expect(screen.getByText(/minimum below the maximum/i)).toBeInTheDocument();
  });

  it("warns that bars cut short of zero exaggerate differences", () => {
    const bar = show("bar", { appearance: { verticalAxisRange: [10, 100] } });
    expect(screen.getByText(/bars normally start at zero/i)).toBeInTheDocument();
    bar.unmount();
    show("line", { appearance: { verticalAxisRange: [10, 100] } });
    expect(screen.queryByText(/bars normally start at zero/i)).not.toBeInTheDocument();
  });

  it("shows a diverging bar's older value range, and moves it here when edited", () => {
    show("bar", { appearance: { diverging: true, valueRange: [0, 2] } });
    expect(screen.getByLabelText("X axis minimum")).toHaveValue(0);
    fireEvent.change(screen.getByLabelText("X axis maximum"), { target: { value: "3" } });
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("horizontalAxisRange", [0, 3]));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("valueRange", undefined));
  });
});

describe("ticks", () => {
  const line = {
    bindings: { x: "Year", y: "Value" },
    axisRanges: { horizontal: { min: 2020, max: 2025 }, vertical: { min: 10, max: 70 } },
  };

  it("sets years per tick in standard mode and the value step in Advanced Mode", () => {
    const standard = show("line", line);
    fireEvent.click(within(axisGroup("X axis")).getByRole("radio", { name: "2" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("horizontalTickIncrement", 2));
    expect(screen.queryByLabelText("Tick increment")).not.toBeInTheDocument();
    standard.unmount();

    show("line", { ...line, advanced: true });
    fireEvent.click(within(axisGroup("Y axis")).getByRole("radio", { name: "10" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("verticalTickIncrement", 10));
  });

  it("clears the setting when Auto is chosen", () => {
    show("line", { ...line, appearance: { horizontalTickIncrement: 5 } });
    fireEvent.click(within(axisGroup("X axis")).getByRole("radio", { name: "Auto" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("horizontalTickIncrement", undefined));
  });

  const step = () => within(screen.getByLabelText("Tick increment")).getByRole("radio", { name: "10" });
  it("turns the value step off on an axis of more than 75 units", () => {
    const wide = show("line", {
      ...line, advanced: true, axisRanges: { ...line.axisRanges, vertical: { min: 0, max: 1_000_000 } },
    });
    expect(step()).toBeDisabled();
    expect(screen.getByText("Unavailable when the axis covers more than 75 units.")).toBeInTheDocument();
    wide.unmount();
    // The reader's own range is what the axis covers.
    show("line", {
      ...line, advanced: true, appearance: { verticalAxisRange: [0, 50] },
      axisRanges: { vertical: { min: 0, max: 1_000_000 } },
    });
    expect(step()).toBeEnabled();
  });

  it("counts a bar's zero baseline in that check", () => {
    show("bar", {
      advanced: true, bindings: { category: "Region", y: "Value" },
      axisRanges: { vertical: { min: 1_000_000, max: 1_000_010 } },
    });
    expect(step()).toBeDisabled();
  });

  it("follows the bars' direction, and is absent for text axes", () => {
    const bar = { advanced: true, bindings: { category: "Region", y: "Value" } };
    const vertical = show("bar", bar);
    expect(within(axisGroup("Y axis")).getByLabelText("Tick increment")).toBeInTheDocument();
    expect(within(axisGroup("X axis")).queryByLabelText("Tick increment")).not.toBeInTheDocument();
    vertical.unmount();
    const horizontal = show("bar", { ...bar, appearance: { orientation: "horizontal" } });
    expect(within(axisGroup("X axis")).getByLabelText("Tick increment")).toBeInTheDocument();
    expect(within(axisGroup("Y axis")).queryByLabelText("Tick increment")).not.toBeInTheDocument();
    horizontal.unmount();
    show("heatmap", { advanced: true, bindings: { x: "Region", y: "Region", color: "Value" } });
    expect(screen.queryByLabelText("Tick increment")).not.toBeInTheDocument();
  });
});

describe("number type", () => {
  it("is set separately for each axis that holds numbers", async () => {
    const user = userEvent.setup();
    show("scatter", { bindings: { x: "Income", y: "Value" } });
    await user.click(within(axisGroup("X axis")).getByLabelText("Number type"));
    await user.click(screen.getByRole("option", { name: "USD ($)" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("horizontalNumberType", "usd"));
    await user.click(within(axisGroup("Y axis")).getByLabelText("Number type"));
    await user.click(screen.getByRole("option", { name: "Percentage / rate (%)" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("verticalNumberType", "percent"));
  });

  it("is absent for an axis of years", () => {
    show("line", { bindings: { x: "Year", y: "Value" } });
    expect(within(axisGroup("X axis")).queryByLabelText("Number type")).not.toBeInTheDocument();
    expect(within(axisGroup("Y axis")).getByLabelText("Number type")).toBeInTheDocument();
  });
});

describe("line spacing", () => {
  it("keeps the number between 0 and 100, and a blank box returns to automatic", () => {
    show("line", { appearance: { horizontalLinePadding: 20 } });
    const input = screen.getByLabelText("Space between grid lines (px)");
    fireEvent.change(input, { target: { value: "150" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("horizontalLinePadding", 100));
    fireEvent.change(input, { target: { value: "" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("horizontalLinePadding", undefined));
  });

  // Only the line chart reads these two settings.
  it.each(CHARTS.filter((type) => type !== "line"))("is absent on a %s", (type) => {
    show(type);
    expect(screen.queryByLabelText(/^Space between (years|grid lines)/)).not.toBeInTheDocument();
  });
});
