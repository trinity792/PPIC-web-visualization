/** The Colors group: palettes, ramps, map classes, and hand-picked diverging colors. */
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { config, schema, lineRows } from "@/tests/fixtures/visualization-v3/renderer";
import { olderConfig, renderInMode, styleAction } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
vi.mock("@/lib/visualization/adapters", async (original) => ({
  ...(await original()),
  adaptObservations: () => ({ key: { breaks: [10, 20, 30, 40] } }),
}));

import ColorSection from "@/components/chart-builder/sections/ColorSection";
import { buildLineModel } from "@/lib/visualization/models/lineModel";
import { officialComparisonColor } from "@/lib/visualization/palettes";
import { previewInput } from "@/lib/visualization/previewInput";

const olderSchema = {
  inlineOnly: false,
  fields: {
    Region: { kind: "dimension", label: "Region" },
    Value: { kind: "measure", label: "Value", chartRoles: ["color"] },
  },
};

beforeEach(() => {
  state.dispatch.mockClear();
  state.schema = schema;
  preview.result = { observations: lineRows, periods: [2020, 2025, 2030] };
});
function show(type, appearance = {}, advanced = false) {
  state.config = config(type, appearance);
  return renderInMode(<ColorSection />, advanced);
}

describe("palette", () => {
  it("offers ramps on a choropleth and series palettes on a line", async () => {
    const user = userEvent.setup();
    const map = show("choroplethMap", {}, true);
    await user.click(screen.getByLabelText("Color palette"));
    expect(screen.getByRole("option", { name: "Green" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Colorblind-safe" })).not.toBeInTheDocument();
    map.unmount();

    show("line", {}, true);
    await user.click(screen.getByLabelText("Color palette"));
    expect(screen.getByRole("option", { name: "Automatic" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Colorblind-safe" })).toBeInTheDocument();
  });

  it("shows Automatic's swatches in the colors the chart draws", () => {
    show("line");
    const drawn = [...screen.getByLabelText("Color palette").querySelectorAll("[data-swatch]")];
    // The fixture's comparison asks for Orange, so its line is that orange.
    expect(drawn.map((swatch) => swatch.dataset.swatch)).toContain(officialComparisonColor("Orange"));
  });

  it("shows the ramp from low to high under the dropdown", () => {
    const map = show("choroplethMap", { bins: 4 });
    expect(screen.getByText("Low")).toBeInTheDocument();
    expect(map.container.querySelector("[data-ramp-preview]").children).toHaveLength(4);
    map.unmount();
    expect(show("line").container.querySelector("[data-ramp-preview]")).toBeNull();
  });
});

describe("scale", () => {
  it.each([["heatmap", true], ["choroplethMap", true], ["line", false], ["pie", false]])(
    "%s offers a color scale and its inversion: %s",
    (type, offered) => {
      show(type);
      for (const name of ["Scale", "Invert color scale"]) {
        if (offered) expect(screen.getByLabelText(name)).toBeInTheDocument();
        else expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
      }
    },
  );

  it("saves the scale and its inversion", () => {
    show("heatmap");
    fireEvent.click(screen.getByRole("radio", { name: "Diverging" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("colorScale", "diverging"));
    fireEvent.click(screen.getByLabelText("Invert color scale"));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("invertScale", true));
  });

  it("offers Color by value on a symbol map only, and its ramp once it is on", () => {
    for (const type of ["line", "choroplethMap", "heatmap"]) {
      const { unmount } = show(type);
      expect(screen.queryByLabelText("Color by value")).not.toBeInTheDocument();
      unmount();
    }
    const flat = show("symbolMap");
    expect(screen.getByLabelText("Color by value")).not.toBeChecked();
    expect(screen.queryByLabelText("Invert color scale")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Class breaks")).not.toBeInTheDocument();
    flat.unmount();
    show("symbolMap", { symbolGradient: true });
    expect(screen.getByLabelText("Invert color scale")).toBeInTheDocument();
    expect(screen.getByLabelText("Class breaks")).toBeInTheDocument();
  });
});

describe("hand-picked diverging colors", () => {
  const stops = ["#8F3811", "#ECE8E7", "#0F4880"];

  it("offers them on a diverging scale only", () => {
    const { unmount } = show("choroplethMap", { colorScale: "sequential" });
    expect(screen.queryByLabelText("Pick my own colors")).not.toBeInTheDocument();
    unmount();
    show("choroplethMap", { colorScale: "diverging" });
    expect(screen.getByLabelText("Pick my own colors")).not.toBeChecked();
  });

  it("starts with three published shades", () => {
    show("choroplethMap", { colorScale: "diverging" });
    fireEvent.click(screen.getByLabelText("Pick my own colors"));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("divergingStops", stops));
  });

  it("replaces the palette with one named row per color", async () => {
    show("choroplethMap", { colorScale: "diverging", divergingStops: stops });
    expect(screen.queryByLabelText("Color palette")).not.toBeInTheDocument();
    for (const position of ["bottom", "middle", "upper"]) {
      expect(screen.getByLabelText(`Choose the ${position} color`)).toBeInTheDocument();
    }
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Choose the middle color"));
    await user.click(screen.getByRole("button", { name: "#0F4880" }));
    expect(state.dispatch).toHaveBeenLastCalledWith(
      styleAction("divergingStops", ["#8F3811", "#0F4880", "#0F4880"]),
    );
  });
});

describe("map classes", () => {
  it("draws five quantile classes when nothing is saved", () => {
    show("choroplethMap");
    expect(screen.getByLabelText("Class breaks")).toHaveTextContent("Quantile");
    expect(screen.getByRole("radio", { name: "5" })).toBeChecked();
  });

  it("hides Classes when Class breaks is Continuous", () => {
    show("choroplethMap", { classification: "continuous" });
    expect(screen.getByLabelText("Class breaks")).toHaveTextContent("Continuous");
    expect(screen.queryByRole("radiogroup", { name: "Classes" })).not.toBeInTheDocument();
  });

  it.each(["line", "bar", "heatmap", "pie"])("shows no class controls on a %s chart", (type) => {
    show(type);
    expect(screen.queryByLabelText("Class breaks")).not.toBeInTheDocument();
  });

  it("starts Custom from the breaks the map draws now", () => {
    show("choroplethMap");
    fireEvent.click(screen.getByLabelText("Class breaks"));
    fireEvent.click(screen.getByRole("option", { name: "Custom" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("classBreaks", [10, 20, 30, 40]));
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("classification", "custom"));
  });

  it("shows one break per class after the first and saves an edit", () => {
    show("choroplethMap", { classification: "custom", bins: 3, classBreaks: [10, 20] });
    expect(screen.getByLabelText("Class 2 starts at")).toHaveValue(10);
    expect(screen.getByLabelText("Class 3 starts at")).toHaveValue(20);
    expect(screen.queryByLabelText("Class 4 starts at")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Class 3 starts at"), { target: { value: "25.5" } });
    expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("classBreaks", [10, 25.5]));
  });

  it("says when the breaks do not rise", () => {
    show("choroplethMap", { classification: "custom", bins: 3, classBreaks: [20, 10] });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Each class must start above the one before it",
    );
  });
});

describe("a view saved before version 3", () => {
  beforeEach(() => { state.schema = olderSchema; });

  it.each([["line", true], ["bar", true], ["scatter", true], ["bubble", true], ["pie", false]])(
    "%s asks which field colors the marks: %s",
    (type, asked) => {
      state.config = olderConfig(type);
      render(<ColorSection />);
      if (asked) expect(screen.getByLabelText("Color")).toBeInTheDocument();
      else expect(screen.queryByLabelText("Color")).not.toBeInTheDocument();
    },
  );

  it("lists only fields that can color the marks, and saves the choice", async () => {
    const user = userEvent.setup();
    state.config = olderConfig("line");
    render(<ColorSection />);
    await user.click(screen.getByLabelText("Color"));
    expect(screen.queryByRole("option", { name: "Value" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Region" }));
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_BINDING", role: "color", field: "Region" });
  });

  it("asks for no color field in version 3, where comparisons name the series", () => {
    state.schema = schema;
    show("line");
    expect(screen.queryByLabelText("Color")).not.toBeInTheDocument();
    expect(screen.queryByText("cmp_locations")).not.toBeInTheDocument();
  });
});

// ── Color by ─────────────────────────────────────────────────────────

describe("color by", () => {
  /** `count` comparisons, each in two places over two years. */
  function showSeries(type, appearance = {}, { comparisons = 2, places = 2, advanced = false } = {}) {
    state.config = config(type, appearance);
    state.config.question.comparisons = Array.from({ length: comparisons }, (_, i) => ({ id: `c${i}`, customLabel: `Group ${i + 1}` }));
    preview.result = {
      periods: [2020, 2025],
      observations: state.config.question.comparisons.flatMap(({ id, customLabel }) =>
        Array.from({ length: places }, (_, place) => [2020, 2025].map((period) => ({
          ...lineRows[0], comparisonId: id, comparisonLabel: customLabel, period,
          geographyId: `p${place}`, geographyLabel: `Place ${place + 1}`,
        }))).flat(),
      ),
    };
    return renderInMode(<ColorSection />, advanced);
  }
  const options = () => within(screen.getByRole("radiogroup", { name: "Color by" })).getAllByRole("radio").map((radio) => radio.textContent);
  const shadesOf = (container) => [...container.querySelectorAll("[data-shade]")].map((shade) => shade.dataset.shade);

  it.each([
    ["line", {}, "Location"],
    ["bar", {}, "Year"],
    ["bar", { categoryAxis: "period" }, "Location"],
  ])("offers %s %o the comparison or the other dimension", (type, appearance, other) => {
    showSeries(type, appearance);
    expect(options()).toEqual(["Each series", "Comparison", other]);
    expect(screen.getByRole("radio", { name: "Each series" })).toBeChecked();
    expect(screen.getByLabelText("Color palette")).toBeInTheDocument();
  });

  it("stays out of the way when only one dimension varies or the chart has no series colors", () => {
    for (const [type, size] of [["line", { comparisons: 1 }], ["line", { places: 1 }], ["scatter", {}], ["dotPlot", {}]]) {
      const { unmount } = showSeries(type, {}, size);
      expect(screen.queryByRole("radiogroup", { name: "Color by" })).not.toBeInTheDocument();
      unmount();
    }
    showSeries("bar", { diverging: true, colorBuckets: [{ at: null, color: "Navy" }] });
    expect(screen.queryByRole("radiogroup", { name: "Color by" })).not.toBeInTheDocument();
  });

  it("saves the choice", () => {
    showSeries("line");
    fireEvent.click(screen.getByRole("radio", { name: "Location" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("colorBy", "location"));
  });

  it("shows the colors the chart draws, in place of the palette", () => {
    const { container } = showSeries("line", { colorBy: "comparison" });
    expect(screen.getByText("Each comparison gets a color. Shades of it show the locations.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Color palette")).not.toBeInTheDocument();
    const drawn = buildLineModel(previewInput(state.config, schema, preview.result)).series.map(({ color }) => color);
    expect(shadesOf(container)).toEqual(drawn);
  });

  it("gives a picked family to one group only", async () => {
    const user = userEvent.setup();
    showSeries("line", { colorBy: "comparison", colorFamilies: { comparison: { c1: "Green" }, location: { p0: "Red" } } });
    const menu = screen.getByRole("combobox", { name: "Color for Group 1" });
    expect(menu).toHaveTextContent("Orange");
    await user.click(menu);
    expect(screen.getByText("Clear on lines and bars")).toBeInTheDocument();
    expect(screen.getByText("Better for bars")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Green" }));
    expect(state.dispatch).toHaveBeenCalledWith(
      styleAction("colorFamilies", { comparison: { c0: "Green" }, location: { p0: "Red" } }),
    );
  });

  it("explains too many shades and offers the other way round", () => {
    showSeries("line", { colorBy: "comparison" }, { places: 9 });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Nine locations would need nine shades. Lines stay clear up to three, and bars up to four.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Color by location instead" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("colorBy", "location"));
  });

  it("offers no way round when neither fits", () => {
    showSeries("line", { colorBy: "comparison" }, { comparisons: 5, places: 9 });
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /instead/ })).not.toBeInTheDocument();
  });

  it("says when a bar chart was saved with one flat color each", () => {
    showSeries("bar", { barColorBy: "period" });
    for (const radio of screen.getAllByRole("radio")) expect(radio).not.toBeChecked();
    expect(screen.getByText(/This chart has one color for each year, without shades/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Each series" }));
    expect(state.dispatch).toHaveBeenCalledWith(styleAction("colorBy", "series"));
  });

  it("names the choice when the group is closed", () => {
    showSeries("line", { colorBy: "location" });
    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    expect(screen.getByText("By location")).toBeInTheDocument();
  });
});
