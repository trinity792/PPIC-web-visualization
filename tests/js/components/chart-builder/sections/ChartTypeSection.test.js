/** The Chart type group: one icon tile per chart or family, and its variants. */

import React from "react";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  dispatch: vi.fn(),
  editorModel: null,
  config: { chartType: "line" },
  // A module that holds county geometry, so the two map tiles are offerable.
  schema: { id: "widgets", fields: { Y: { kind: "measure" }, X: { kind: "measure" }, Size: { kind: "measure" } }, subsets: { Counties: ["County"], Regions: ["Region"] } },
}));
// The real store passes through for the byod-shapes helpers (createChartConfig,
// reduceChartConfig); only the hook the component reads is replaced.
vi.mock("@/components/chart-builder/chartConfigStore", async (importOriginal) => ({
  ...(await importOriginal()),
  useChartConfig: () => state,
}));
vi.mock("@/lib/visualization/chartRegistry", async (importOriginal) => {
  const actual = await importOriginal();
  const experimental = {
    id: "experimental",
    label: "Experimental",
    purpose: "A registered chart omitted from the curated design order.",
    requiredRoles: [],
    optionalRoles: [],
    roleConstraints: {},
    defaults: {},
  };
  return {
    ...actual,
    CHART_TYPE_IDS: [...actual.CHART_TYPE_IDS, experimental.id],
    getChartType: (id) => (id === experimental.id ? experimental : actual.getChartType(id)),
  };
});

import { DEMOGRAPHIC_PROJECTIONS_SCHEMA } from "@/lib/visualization/moduleSchemas/demographicProjections";
import { RHNA_PROGRESS_SCHEMA } from "@/lib/visualization/moduleSchemas/rhnaProgress";
import ChartTypeSection from "@/components/chart-builder/sections/ChartTypeSection";

const orderedLabels = [
  "Line",
  "Bar",
  "Range",
  "Maps",
  // No Forest tile: a module question never returns interval bounds, so the
  // forest plot is offered only on pasted data.
  // One tile for the scatter, bubble, and dot plot charts.
  "Scatter",
  "Pie / Donut",
  "Heatmap",
  "Data Table",
  "Experimental",
];

/** The chart-type tiles alone, without the Variant control. */
function tiles() {
  return [...screen.getByRole("group", { name: "Chart type" }).querySelectorAll("button[aria-pressed]")];
}
const tile = (name) => tiles().find((button) => button.textContent.trim() === name);
const variantLabels = () =>
  within(screen.getByRole("radiogroup", { name: "Variant" })).getAllByRole("radio").map((radio) => radio.textContent);

function tileLabels() {
  return tiles().map((button) => button.textContent.trim());
}

describe("ChartTypeSection", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.config = { chartType: "line" };
    state.editorModel = null;
    state.schema = { id: "widgets", fields: { Y: { kind: "measure" }, X: { kind: "measure" }, Size: { kind: "measure" } }, subsets: { Counties: ["County"], Regions: ["Region"] } };
  });

  it("shows every chart the module can draw, four to a row", () => {
    render(<ChartTypeSection />);
    expect(tileLabels()).toEqual(orderedLabels);
    expect(tiles()[0].parentElement).toHaveClass("grid-cols-4");
    expect(screen.queryByRole("button", { name: /^Show (more|less)/ })).not.toBeInTheDocument();
  });

  it("names the selected chart once collapsed", async () => {
    state.config = { chartType: "symbolMap" };
    render(<ChartTypeSection />);
    const header = screen.getByRole("button", { name: "Chart type" });
    await userEvent.setup().click(header);
    expect(header).toHaveAccessibleDescription(getChartType("symbolMap").label);
  });

  it("offers RHNA's snapshot charts with Maps selected on arrival", () => {
    state.schema = RHNA_PROGRESS_SCHEMA;
    state.config = { chartType: "choroplethMap" };
    render(<ChartTypeSection />);
    expect(tile("Maps")).toHaveAttribute("aria-pressed", "true");
    expect(tileLabels()).toEqual(["Bar", "Maps", "Scatter", "Pie / Donut", "Data Table"]);
  });

  describe("tile icons", () => {
    it("draws a decorative icon on every tile, outside the accessible name", () => {
      render(<ChartTypeSection />);
      for (const button of tiles()) {
        const icon = button.querySelector("svg[data-chart-icon]");
        expect(icon).not.toBeNull();
        expect(icon).toHaveAttribute("aria-hidden", "true");
      }
      expect(screen.getByRole("button", { name: "Range" })).toBeInTheDocument();
    });

    it("gives a registered type with no drawing of its own the fallback icon", () => {
      render(<ChartTypeSection />);
      expect(tile("Experimental").querySelector("svg")).toHaveAttribute("data-chart-icon", "fallback");
    });

    // The Maps drawing follows the chosen variant.
    it("draws the Maps tile as the selected map variant", () => {
      const mapsIcon = () => screen.getByRole("button", { name: "Maps" }).querySelector("svg");
      const { unmount } = render(<ChartTypeSection />);
      expect(mapsIcon()).toHaveAttribute("data-chart-icon", "choroplethMap");
      unmount();
      state.config = { chartType: "symbolMap" };
      render(<ChartTypeSection />);
      expect(mapsIcon()).toHaveAttribute("data-chart-icon", "symbolMap");
    });
  });

  it("appends a registered type missing from the design order", () => {
    render(<ChartTypeSection />);
    expect(screen.getByRole("button", { name: "Experimental" })).toBeInTheDocument();
  });

  it("offers no tile for Diverging Bar, which is a bar setting", () => {
    render(<ChartTypeSection />);
    expect(
      screen.queryByRole("button", { name: "Diverging Bar" }),
    ).not.toBeInTheDocument();
  });

  it("marks and dispatches the selected chart type", async () => {
    const user = userEvent.setup();
    render(<ChartTypeSection />);
    expect(screen.getByRole("button", { name: "Line" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Bar" }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_CHART_TYPE",
      chartType: "bar",
    });
  });

  it("honors a module's supportedChartTypes allowlist", () => {
    state.schema = { id: "widgets", supportedChartTypes: ["line", "pie", "dataTable"] };
    render(<ChartTypeSection />);
    expect(tileLabels()).toEqual(["Line", "Pie / Donut", "Data Table"]);
  });

  // A map tile on a module with no level we hold shapes for could
  // only ever fail at the data layer.
  it("drops the Maps tile on a module with no level we hold geometry for", () => {
    state.schema = { id: "no-shapes", subsets: { Jurisdictions: ["City"], Cities: ["City"] } };
    render(<ChartTypeSection />);
    expect(tileLabels()).not.toContain("Maps");
    expect(tileLabels()).toContain("Line");
  });

  it("keeps the Maps tile on a module with Regions or States but no Counties", () => {
    state.schema = { id: "permits", subsets: { Cities: ["City"], States: ["State"] } };
    render(<ChartTypeSection />);
    expect(tileLabels()).toContain("Maps");
  });

  it("keeps the Maps tile on a module that has a Counties level", () => {
    render(<ChartTypeSection />);
    expect(tileLabels()).toContain("Maps");
  });

  // One Maps tile, opening on the choropleth, with a
  // Variant choice to draw symbols instead.
  describe("the Maps family tile", () => {
    it("opens on the choropleth", async () => {
      const user = userEvent.setup();
      render(<ChartTypeSection />);
      await user.click(screen.getByRole("button", { name: "Maps" }));
      expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_CHART_TYPE", chartType: "choroplethMap" });
    });

    it("switches between Choropleth and Symbols as chart types", async () => {
      const user = userEvent.setup();
      state.config = { chartType: "choroplethMap" };
      render(<ChartTypeSection />);
      expect(screen.getByRole("button", { name: "Maps" })).toHaveAttribute("aria-pressed", "true");
      expect(variantLabels()).toEqual(["Choropleth", "Symbols"]);
      await user.click(screen.getByRole("radio", { name: "Symbols" }));
      expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_CHART_TYPE", chartType: "symbolMap" });
    });
  });

  // Dot plot, Scatter, and Bubble are one tile with a
  // Variant control; each variant stays its own chart type.
  describe("the Scatter family tile", () => {
    const moduleChoices = [
      { id: "scatter", available: false, reason: "Scatter and bubble charts need two measures." },
      { id: "bubble", available: false, reason: "Scatter and bubble charts need two measures." },
      { id: "dotPlot", available: true },
    ];

    it("shows no Variant control for a chart that is its own tile", () => {
      render(<ChartTypeSection />);
      expect(screen.queryByRole("radiogroup", { name: "Variant" })).not.toBeInTheDocument();
    });

    it("marks the Scatter tile selected for each of its variants", () => {
      for (const chartType of ["scatter", "bubble", "dotPlot"]) {
        state.config = { chartType };
        const { unmount } = render(<ChartTypeSection />);
        expect(tile("Scatter")).toHaveAttribute("aria-pressed", "true");
        unmount();
      }
    });

    it("opens on the first variant the surface can draw", async () => {
      const user = userEvent.setup();
      const { unmount } = render(<ChartTypeSection />);
      await user.click(screen.getByRole("button", { name: "Scatter" }));
      expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_CHART_TYPE", chartType: "scatter" });
      unmount();

      state.dispatch.mockClear();
      state.editorModel = { chartChoices: moduleChoices };
      render(<ChartTypeSection />);
      await user.click(screen.getByRole("button", { name: "Scatter" }));
      expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_CHART_TYPE", chartType: "dotPlot" });
    });

    it("switches variants as chart types", async () => {
      const user = userEvent.setup();
      state.config = { chartType: "scatter" };
      render(<ChartTypeSection />);
      expect(variantLabels()).toEqual(["Scatter", "Bubble", "Dot plot"]);
      await user.click(screen.getByRole("radio", { name: "Bubble" }));
      expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_CHART_TYPE", chartType: "bubble" });
      // Choosing the family tile again keeps the current variant.
      state.dispatch.mockClear();
      await user.click(tile("Scatter"));
      expect(state.dispatch).not.toHaveBeenCalled();
    });

    // Demographic Projections holds one measure, so Scatter and
    // Bubble are hidden and the tile draws a dot plot. The control stays so the
    // reader can see what the Scatter tile is drawing.
    it("shows the Variant control even when Dot plot is the only variant", () => {
      state.schema = DEMOGRAPHIC_PROJECTIONS_SCHEMA;
      state.config = { chartType: "dotPlot" };
      render(<ChartTypeSection />);
      expect(variantLabels()).toEqual(["Dot plot"]);
      expect(screen.getByRole("radio", { name: "Dot plot", checked: true })).toBeEnabled();
    });

    it("disables a variant this question cannot draw and says why", () => {
      state.config = { chartType: "dotPlot" };
      state.editorModel = { chartChoices: moduleChoices };
      render(<ChartTypeSection />);
      expect(screen.getByRole("radio", { name: "Bubble" })).toBeDisabled();
      expect(screen.getByRole("radio", { name: "Dot plot", checked: true })).toBeEnabled();
      // Once, though two variants share the reason.
      expect(screen.getAllByText("Scatter and bubble charts need two measures.")).toHaveLength(1);
    });
  });
});

import { fixtureTable as datasetFixture, importInline as datasetImport } from "@/tests/fixtures/byod-shapes/helpers";
import { getChartType } from "@/lib/visualization/chartRegistry";

it("lists the charts for pasted data three to a row, with short names", async () => {
  state.schema = { id: "byod", inlineOnly: true, fields: {}, subsets: {} };
  state.editorModel = null;
  state.config = datasetImport(await datasetFixture("two-labels-grid"));
  render(<ChartTypeSection />);
  expect(tiles()[0].parentElement).toHaveClass("grid-cols-3");
  expect(tileLabels()).toEqual(expect.arrayContaining(["Forest", "Pie", "Heatmap", "Table"]));
  // The import opens on the chart that suits a complete grid.
  expect(tile("Heatmap")).toHaveAttribute("aria-pressed", "true");
});

it("disables a chart this data cannot draw and says why", () => {
  state.schema = { id: "byod", inlineOnly: true, fields: {}, subsets: {} };
  state.config = { chartType: "line" };
  const reason = "A heatmap needs two columns of labels.";
  state.editorModel = { chartChoices: [{ id: "heatmap", available: false, reason }] };
  render(<ChartTypeSection />);
  expect(tile("Heatmap")).toBeDisabled();
  expect(tile("Line")).toBeEnabled();
  expect(screen.getByText(reason)).toBeInTheDocument();
});
