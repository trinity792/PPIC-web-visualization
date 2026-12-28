/** The Locations group: level, places, order, and ranking. */

import React from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const locations = Array.from({ length: 10 }, (_, index) => `Place ${index + 1}`);
const state = vi.hoisted(() => ({
  dispatch: vi.fn(),
  config: null,
  schema: null,
  options: null,
}));

vi.mock("@/components/chart-builder/chartConfigStore", () => ({
  useChartConfig: () => state,
}));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
vi.mock("@/components/chart-builder/useLocationOptions", () => ({
  default: () => state.options,
  useLocationOptions: () => state.options,
}));

import CategoriesSection from "@/components/chart-builder/sections/CategoriesSection";
import GeographySection from "@/components/chart-builder/sections/GeographySection";
import { officialComparisonColor } from "@/lib/visualization/palettes";
import { COMPONENTS_OF_CHANGE_SCHEMA } from "@/lib/visualization/moduleSchemas/componentsOfChange";
import {
  config as fixtureConfig,
  observations,
  schema as fixtureSchema,
} from "@/tests/fixtures/visualization-v3/renderer";

function baseConfig(overrides = {}) {
  return {
    chartType: "line",
    filters: { subset: "Counties", locations: [], topN: 6 },
    appearance: {
      sort: "value",
      categoryOrder: [],
      hiddenCategories: [],
    },
    categoryNames: locations,
    ...overrides,
  };
}

const baseSchema = {
  id: "widgets",
  apiPath: "/api/widgets",
  sources: ["DoF", "Census"],
  subsets: { Regions: ["Region"], Counties: ["County"], States: ["State"] },
  subsetSource: { Regions: "DoF" },
  fields: { Location: { kind: "dimension", cardinality: "high" } },
};

describe("GeographySection", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.config = baseConfig();
    state.schema = baseSchema;
    state.options = { status: "ready", locations, error: null };
  });

  // Short level names fit in one row of segments, so the reader sees them all.
  const levels = () =>
    [...screen.getByRole("radiogroup", { name: "Geographic level" }).querySelectorAll('[role="radio"]')].map(
      (level) => level.textContent,
    );

  it("lists the module's levels, and only those with shapes on a map", () => {
    state.schema = { ...baseSchema, subsets: { Cities: ["City"], ...baseSchema.subsets } };
    const line = render(<GeographySection />);
    expect(levels()).toEqual(["Cities", "Regions", "Counties", "States"]);
    line.unmount();

    // A symbol map's points come from the shapes a choropleth draws, so it has
    // the same limit. The levels keep the order the module lists them in.
    for (const chartType of ["choroplethMap", "symbolMap"]) {
      state.config = baseConfig({ chartType });
      const { unmount } = render(<GeographySection />);
      expect(levels()).toEqual(["Regions", "Counties", "States"]);
      unmount();
    }
  });

  it.each([
    ["more than four levels", { A: ["A"], B: ["B"], C: ["C"], D: ["D"], E: ["E"] }],
    ["a name too long for a segment", { Regions: ["Region"], "Cities and Counties": ["City", "County"] }],
  ])("uses a dropdown for %s", async (_, subsets) => {
    const user = userEvent.setup();
    state.schema = { ...baseSchema, subsets };
    state.config = baseConfig({ filters: { subset: Object.keys(subsets)[0], locations: [], topN: 6 } });
    render(<GeographySection />);
    expect(screen.queryByRole("radiogroup", { name: "Geographic level" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "Geographic level" }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(Object.keys(subsets));
  });

  it("keeps subset source side effects and the States/Census rule", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    await user.click(screen.getByRole("radio", { name: "Regions" }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_FILTER",
      key: "source",
      value: "DoF",
    });

    state.dispatch.mockClear();
    await user.click(screen.getByRole("radio", { name: "States" }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_FILTER",
      key: "source",
      value: "Census",
    });
  });

  it("shows exactly seven locations before Show more", () => {
    render(<GeographySection />);
    for (const name of locations.slice(0, 7)) expect(screen.getByText(name)).toBeInTheDocument();
    for (const name of locations.slice(7)) expect(screen.queryByText(name)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show more (3)" })).toBeInTheDocument();
  });

  it("shows a list of nine or fewer in full", () => {
    state.options = { status: "ready", locations: locations.slice(0, 9), error: null };
    render(<GeographySection />);
    for (const name of locations.slice(0, 9)) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show more/i })).not.toBeInTheDocument();
  });

  it("reveals every remaining location and reports the remaining count", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    await user.click(screen.getByRole("button", { name: "Show more (3)" }));
    for (const name of locations) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();
  });

  it("accumulates explicit location selection in filters.locations", async () => {
    const user = userEvent.setup();
    state.config = baseConfig({
      filters: { subset: "Counties", locations: ["Place 1"], topN: 6 },
    });
    render(<GeographySection />);
    await user.click(screen.getByRole("checkbox", { name: /select Place 2/i }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_FILTER",
      key: "locations",
      value: ["Place 1", "Place 2"],
    });
  });

  it("clears explicit locations when geographic level changes", async () => {
    const user = userEvent.setup();
    state.config = baseConfig({
      filters: { subset: "Counties", locations: ["Place 1"], topN: 6 },
    });
    render(<GeographySection />);
    await user.click(screen.getByRole("radio", { name: "Regions" }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_FILTER",
      key: "locations",
      value: [],
    });
  });

  it("writes v3 geography and its required source together", async () => {
    const user = userEvent.setup();
    state.config = {
      version: 3,
      question: {
        source: "Census",
        geography: { subset: "States", locations: ["California"] },
        calculation: { id: "actual", params: {} },
      },
      presentation: { chartType: "line", appearance: {} },
    };
    state.schema = {
      ...baseSchema,
      subsetSource: { Regions: "DoF", Counties: "DoF", States: "Census" },
    };
    render(<GeographySection />);

    await user.click(screen.getByRole("radio", { name: "Regions" }));

    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_GEOGRAPHY",
      geography: { subset: "Regions", locations: [] },
    });
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_SOURCE", source: "DoF" });
  });

  it("offers the DoF California statewide level and pins its source", async () => {
    const user = userEvent.setup();
    state.config = {
      version: 3,
      question: {
        source: "Census",
        geography: { subset: "States", locations: ["CA"] },
        calculation: { id: "actual", params: {} },
      },
      presentation: { chartType: "line", appearance: {} },
    };
    state.schema = COMPONENTS_OF_CHANGE_SCHEMA;
    render(<GeographySection />);

    await user.click(screen.getByRole("radio", { name: "California" }));

    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_GEOGRAPHY",
      geography: { subset: "California", locations: [] },
    });
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_SOURCE", source: "DoF" });
  });

  it("starts v3 geography without a level or preselected jurisdiction", () => {
    state.config = {
      version: 3,
      question: {
        source: "DoF",
        geography: { subset: "", locations: [] },
        calculation: { id: "actual", params: {} },
      },
      presentation: { chartType: "line", appearance: {} },
    };
    state.options = { status: "idle", locations: [], error: null };
    render(<GeographySection />);

    for (const level of screen.getByRole("radiogroup", { name: "Geographic level" }).querySelectorAll('[role="radio"]')) {
      expect(level).not.toBeChecked();
    }
    expect(
      screen.getByText("Select a geographic level to choose locations."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/loading locations/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it.each([
    ["loading", /loading locations/i],
    ["error", /could not load locations/i],
    ["ready", /no locations available/i],
  ])("renders the %s async state explicitly", (status, message) => {
    state.options = {
      status,
      locations: [],
      error: status === "error" ? new Error("boom") : null,
    };
    render(<GeographySection />);
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it("supports keyboard and pointer category reordering for place charts", () => {
    render(<GeographySection />);
    const handle = screen.getByRole("button", {
      name: /drag to reorder Place 2.*arrow keys/i,
    });
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_APPEARANCE",
      key: "categoryOrder",
      value: ["Place 2", "Place 1", ...locations.slice(2)],
    });

    state.dispatch.mockClear();
    const source = handle.closest('[draggable="true"]');
    const target = screen
      .getByRole("button", { name: /drag to reorder Place 1.*arrow keys/i })
      .closest('[draggable="true"]');
    const dataTransfer = {
      effectAllowed: "none",
      setData: vi.fn(),
      getData: vi.fn(() => "Place 2"),
    };
    fireEvent.dragStart(source, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_APPEARANCE",
      key: "categoryOrder",
      value: ["Place 2", "Place 1", ...locations.slice(2)],
    });
  });

  it("uses only selection checkboxes for places, without visibility switches", () => {
    render(<GeographySection />);
    expect(
      screen.getByRole("checkbox", { name: "Select Place 2" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Show Place 2" })).not.toBeInTheDocument();
  });

  it.each(["line", "bar"])(
    "dispatches Top/Bottom N through SET_RANKING for %s place charts",
    async (chartType) => {
    const user = userEvent.setup();
    state.config = baseConfig({ chartType });
    render(<GeographySection />);
    await user.click(screen.getByRole("radio", { name: /bottom/i }));
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_RANKING",
      topN: 6,
      sort: "ascending",
    });
    fireEvent.change(screen.getByLabelText(/number of values/i), {
      target: { value: "3" },
    });
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_RANKING",
      topN: 3,
      sort: "value",
    });
    },
  );

  it("leaves ordering to Categories for a non-place chart type", () => {
    state.config = baseConfig({ chartType: "pie" });
    const { unmount } = render(<GeographySection />);
    expect(screen.queryByRole("button", { name: /drag to reorder/i })).not.toBeInTheDocument();
    unmount();

    render(<CategoriesSection />);
    expect(screen.getByRole("button", { name: /categories/i })).toBeInTheDocument();
  });

  // A range chart's rows are places.
  it("lets the location list order a range chart's rows", () => {
    state.config = baseConfig({ chartType: "dumbbell", filters: { subset: "Counties", locations: ["Place 1", "Place 2"], topN: 6 } });
    render(<GeographySection />);
    expect(screen.getAllByRole("button", { name: /drag to reorder/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^categories$/i })).not.toBeInTheDocument();
  });

  // A map's places have no order to drag, and the
  // Categories panel only repeated the place list, so maps show neither.
  it.each(["choroplethMap", "symbolMap"])("shows no Categories panel or drag order on a %s", (chartType) => {
    state.config = baseConfig({ chartType, filters: { subset: "Counties", locations: ["Place 1", "Place 2"], topN: 6 } });
    render(<GeographySection />);
    expect(screen.queryByRole("button", { name: /^categories$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /drag to reorder/i })).not.toBeInTheDocument();
  });

  it("hides entirely for bring-your-own-data with no geographic subsets", () => {
    state.schema = { id: "byod", apiPath: null, subsets: {}, fields: {} };
    const { container } = render(<GeographySection />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("Ranked values Off", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.schema = baseSchema;
    state.options = { status: "ready", locations, error: null };
  });
  const v3 = (ranking) => ({
    version: 3,
    question: {
      dataset: { kind: "module", moduleId: "pophousing" },
      geography: { subset: "Counties", locations: ["Place 1"] },
      calculation: { id: "actual", params: ranking ? { ranking } : {} },
      comparisons: [],
    },
    presentation: { chartType: "line", appearance: {} },
  });
  it("shows Off when no ranking is saved, with no count to edit", () => {
    state.config = v3(null);
    render(<GeographySection />);
    expect(screen.getByRole("radio", { name: "Off" })).toBeChecked();
    expect(screen.queryByLabelText(/number of values/i)).not.toBeInTheDocument();
  });
  it("switches a saved ranking off", async () => {
    const user = userEvent.setup();
    state.config = v3({ n: 5, direction: "top" });
    render(<GeographySection />);
    expect(screen.getByRole("radio", { name: "Top" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Off" }));
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_RANKING", topN: null, sort: "value" });
  });
});

// Rank by lists the chart's measures, so it only matters (and
// only appears) when the chart has more than one. Unset ranks by y.
describe("Rank by", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.schema = baseSchema;
    state.options = { status: "ready", locations, error: null };
  });
  const v3 = (chartType, outcomes, ranking = { n: 5, direction: "top" }) => ({
    version: 3,
    question: {
      dataset: { kind: "module", moduleId: "pophousing" },
      outcomes,
      geography: { subset: "Counties", locations: ["Place 1"] },
      calculation: { id: "actual", params: ranking ? { ranking } : {} },
      comparisons: [],
    },
    presentation: { chartType, appearance: {} },
  });
  const yOnly = [{ role: "y", measureId: "Population" }];
  const yAndX = [...yOnly, { role: "x", measureId: "Households" }];

  it("offers Rank by only when the chart has more than one measure", () => {
    state.config = v3("scatter", yAndX);
    const { unmount } = render(<GeographySection />);
    expect(screen.getByRole("radio", { name: "Top" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Rank by" })).toBeInTheDocument();
    unmount();

    // One measure: nothing to choose between, so no control.
    state.config = v3("scatter", yOnly);
    const single = render(<GeographySection />);
    expect(screen.queryByRole("combobox", { name: "Rank by" })).not.toBeInTheDocument();
    single.unmount();

    state.config = v3("line", yOnly);
    render(<GeographySection />);
    expect(screen.queryByRole("combobox", { name: "Rank by" })).not.toBeInTheDocument();
  });

  it("lists the chart's measures by their control names and defaults to the vertical one", async () => {
    const user = userEvent.setup();
    state.config = v3("scatter", yAndX);
    render(<GeographySection />);

    const select = screen.getByRole("combobox", { name: "Rank by" });
    expect(select).toHaveTextContent("Vertical axis");
    await user.click(select);
    expect(screen.getByRole("option", { name: "Vertical axis" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Horizontal axis" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Bubble size" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Horizontal axis" }));
    expect(state.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "SET_RANKING", role: "x" }),
    );
  });

  it("shows no Rank by while Ranked values is off", () => {
    state.config = v3("scatter", yAndX, null);
    render(<GeographySection />);
    expect(screen.queryByRole("combobox", { name: "Rank by" })).not.toBeInTheDocument();
  });
});

// A map with no places picked already draws every place of
// its level, so the list says so: every place is checked. Unchecking one keeps
// the rest; checking them all again returns to the whole level (stored as the
// empty list, which the map draws as the whole state).
describe("GeographySection on a map", () => {
  const SELECT_ALL = /select all 10 locations/i;
  beforeEach(() => {
    state.dispatch.mockClear();
    state.schema = baseSchema;
    state.options = { status: "ready", locations, error: null };
    state.config = baseConfig({ chartType: "choroplethMap" });
  });
  const lastLocations = () => state.dispatch.mock.calls.filter(([action]) => action.key === "locations").at(-1)?.[0].value;

  it("checks every place once the level is chosen", () => {
    render(<GeographySection />);
    for (const name of locations.slice(0, 7)) expect(screen.getByRole("checkbox", { name: `Select ${name}` })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: SELECT_ALL })).toBeChecked();
  });

  it("unchecking a place keeps every other place", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    await user.click(screen.getByRole("checkbox", { name: "Select Place 3" }));
    expect(lastLocations()).toEqual(locations.filter((name) => name !== "Place 3"));
  });

  it("checking the last missing place returns to the whole level", async () => {
    const user = userEvent.setup();
    state.config = baseConfig({ chartType: "choroplethMap", filters: { subset: "Counties", locations: locations.slice(1), topN: 6 } });
    render(<GeographySection />);
    await user.click(screen.getByRole("checkbox", { name: "Select Place 1" }));
    expect(lastLocations()).toEqual([]);
  });

  it("Clear unchecks everything and the next check picks just that place", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    await user.click(screen.getByRole("button", { name: /clear/i }));
    for (const name of locations.slice(0, 7)) expect(screen.getByRole("checkbox", { name: `Select ${name}` })).not.toBeChecked();
    expect(screen.getByText(/until you check places, the map shows every place/i)).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Select Place 4" }));
    expect(lastLocations()).toEqual(["Place 4"]);
  });

  it("leaves non-map charts' empty selection unchecked", () => {
    state.config = baseConfig({ chartType: "line" });
    render(<GeographySection />);
    for (const name of locations.slice(0, 7)) expect(screen.getByRole("checkbox", { name: `Select ${name}` })).not.toBeChecked();
  });
});

describe("search, select all, and the collapsed summary", () => {
  const chosen = (names) => baseConfig({ filters: { subset: "Counties", locations: names, topN: 6 } });
  const lastLocations = () =>
    state.dispatch.mock.calls.filter(([action]) => action.key === "locations").at(-1)?.[0].value;
  beforeEach(() => {
    state.dispatch.mockClear();
    state.schema = baseSchema;
    state.options = { status: "ready", locations, error: null };
    state.config = chosen(["Place 1", "Place 2"]);
  });

  it("shows how many are checked, and selects or clears them all", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    const all = screen.getByRole("checkbox", { name: "Select all 10 locations" });
    expect(all).toHaveAttribute("aria-checked", "mixed");
    expect(screen.getByText("2 of 10")).toBeInTheDocument();
    await user.click(all);
    expect(lastLocations()).toEqual(locations);
    await user.click(screen.getByRole("button", { name: "Clear locations" }));
    expect(lastLocations()).toEqual([]);
  });

  it("selects only the matches while a search is on", async () => {
    const user = userEvent.setup();
    render(<GeographySection />);
    await user.type(screen.getByRole("searchbox"), "place 1");
    expect(screen.getByText("All matching (2)")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Select all 2 matching locations" }));
    expect(lastLocations()).toEqual(["Place 1", "Place 2", "Place 10"]);
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("points to the other levels when nothing matches", async () => {
    render(<GeographySection />);
    await userEvent.setup().type(screen.getByRole("searchbox"), "Fresno");
    expect(screen.getByText("No counties match “Fresno”. Try Regions or States.")).toBeInTheDocument();
  });

  it.each([
    [["Place 1"], "Place 1"],
    [["Place 1", "Place 2"], "2 counties"],
    [locations, "All 10 counties"],
  ])("says what is selected once collapsed: %#", async (names, summary) => {
    state.config = chosen(names);
    render(<GeographySection />);
    const header = screen.getByRole("button", { name: "Locations" });
    await userEvent.setup().click(header);
    expect(header).toHaveAccessibleDescription(summary);
  });
});

describe("line colors beside the places", () => {
  const ids = { "San Francisco": "06075", "Los Angeles": "06037" };
  function show(rows, comparisons = ["latina"], appearance = {}) {
    state.schema = fixtureSchema;
    state.config = fixtureConfig("line", appearance);
    state.config.question.comparisons = comparisons.map((id) => ({ id, dimensions: {}, customLabel: id, color: null }));
    state.options = { status: "ready", locations: Object.keys(ids), error: null };
    preview.result = { observations: rows, periods: [2020, 2025, 2030] };
    const { container } = render(<GeographySection />);
    return [...container.querySelectorAll("[data-swatch]")].map((swatch) => swatch.dataset.swatch);
  }
  afterEach(() => { preview.result = null; });

  it("shows each place in the color of its line", () => {
    const swatches = show(observations.filter((row) => row.comparisonId === "latina"));
    expect(swatches).toHaveLength(2);
    expect(new Set(swatches).size).toBe(2);
    expect(swatches).not.toContain("none");
  });

  it("shows none when a place has a line for each comparison", () => {
    const rows = observations.filter((row) => row.comparisonId !== "black");
    expect(show(rows, ["latina", "white"])).toEqual([]);
    expect(show(rows, ["latina", "white"], { colorBy: "comparison" })).toEqual([]);
  });

  it("shows each place's color family when the chart colors by location", () => {
    const rows = observations.filter((row) => row.comparisonId !== "black");
    expect(show(rows, ["latina", "white"], { colorBy: "location" }).sort()).toEqual(
      ["Orange", "Navy"].map(officialComparisonColor).sort(),
    );
  });
});
