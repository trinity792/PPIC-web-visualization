/**
 * The Comparisons group.
 *
 * A draft does not enter the data question until it is complete and the reader
 * presses its Add button (or, for a module with starter drafts, Create Chart).
 *
 * The rules pinned here are the ones a reader would notice if they broke: an
 * edit that renames someone else's series, an eleventh comparison that appears
 * and is then rejected, and an outcome override that would quietly turn one
 * chart into two.
 */

import React from "react";

import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  dispatch: vi.fn(),
  config: null,
  schema: null,
  options: null,
  editorModel: null,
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

import {
  AdvancedModeProvider,
  AdvancedModeToggle,
} from "@/components/chart-builder/advancedMode";
import ComparisonsSection from "@/components/chart-builder/sections/ComparisonsSection";
import { COMPARISON_LIMIT_MESSAGE } from "@/lib/visualization/comparisons";
import { officialComparisonColor } from "@/lib/visualization/palettes";
import { observations } from "@/tests/fixtures/visualization-v3/renderer";

function render(ui, { advanced = false } = {}) {
  return rtlRender(
    <AdvancedModeProvider defaultAdvanced={advanced}>
      <AdvancedModeToggle id="test-advanced-mode" />
      {ui}
    </AdvancedModeProvider>,
  );
}

const schema = {
  id: "projections",
  apiPath: "/api/projections",
  sources: ["DoF P-3", "Census cc-est"],
  subsets: {
    Counties: ["County"],
    Regions: ["Region"],
    "US States": ["US State"],
  },
  subsetSource: {
    Counties: "DoF P-3",
    Regions: "DoF P-3",
    "US States": "Census cc-est",
  },
  fields: {
    Location: { kind: "dimension", label: "Location", cardinality: "high" },
    "Age Group": {
      kind: "dimension",
      label: "Age group",
      values: ["0-4", "5-9", "All Ages"],
      comparisonDimension: true,
    },
    Sex: {
      kind: "dimension",
      label: "Sex",
      values: ["Female", "Male", "Both Sexes"],
      comparisonDimension: true,
    },
    "Race/Ethnicity": {
      kind: "dimension",
      label: "Race/ethnicity",
      values: ["Hispanic", "White", "Black", "All"],
      comparisonDimension: true,
    },
    Population: { kind: "measure", label: "Population", unit: "people" },
  },
};

const comparison = (id, dimensions, extra = {}) => ({
  id,
  dimensions: { "Age Group": "All Ages", ...dimensions },
  customLabel: null,
  color: null,
  ...extra,
});

function config(overrides = {}) {
  return {
    version: 3,
    question: {
      dataset: { kind: "module", moduleId: "projections" },
      source: "DoF P-3",
      outcome: { measureId: "Population" },
      geography: { subset: "Counties", locations: ["San Francisco"] },
      time: { contract: "range", startYear: 2020, endYear: 2030 },
      calculation: { id: "actual", params: {} },
      comparisons: [comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" })],
      ...overrides,
    },
    presentation: { chartType: "line", comparisonPresentation: "combined" },
  };
}

const cards = () => screen.getAllByRole("group", { name: /^comparison \d+$/i });

/** Opens a card by its name; its settings are hidden until then. */
async function openCard(user, card = cards()[0]) {
  await user.click(within(card).getAllByRole("button", { expanded: false })[0]);
  return card;
}

/** Opens an empty draft from the Add comparison button. */
async function openDraft(user) {
  await user.click(screen.getByRole("button", { name: "Add comparison" }));
  return screen.getByRole("group", { name: "New comparison draft" });
}

// Drafts that add comparisons are multi-select (checkboxes); starter drafts and
// existing cards hold one value (radio buttons).
async function chooseDraftValue(user, draft, label, value) {
  await user.click(within(draft).getByRole("combobox", { name: label }));
  await user.click(screen.queryByRole("radio", { name: value }) || screen.getByRole("checkbox", { name: value }));
}

beforeEach(() => {
  state.dispatch.mockClear();
  state.config = config();
  state.schema = schema;
  state.options = { status: "ready", locations: ["San Francisco", "Los Angeles"], error: null };
  Element.prototype.scrollIntoView = vi.fn();
});

describe("draft authoring", () => {
  it("adds the first complete comparison only after the reader clicks Add comparison", async () => {
    const user = userEvent.setup();
    state.config = config({ comparisons: [] });
    render(<ComparisonsSection />);

    const draft = await openDraft(user);
    const add = within(draft).getByRole("button", { name: "Add comparison" });
    expect(add).toBeDisabled();
    expect(screen.queryByRole("button", { name: /generate comparisons/i })).not.toBeInTheDocument();

    await chooseDraftValue(user, draft, "Race/ethnicity", "Hispanic");
    await chooseDraftValue(user, draft, "Sex", "Female");
    await chooseDraftValue(user, draft, "Age group", "All Ages");

    expect(state.dispatch).not.toHaveBeenCalled();
    expect(add).toBeEnabled();
    await user.click(add);

    const [action] = state.dispatch.mock.calls.at(-1);
    expect(action.type).toBe("SET_COMPARISONS");
    expect(action.comparisons).toHaveLength(1);
    expect(action.comparisons[0].dimensions).toEqual({
      "Race/Ethnicity": "Hispanic",
      Sex: "Female",
      "Age Group": "All Ages",
    });
  });

  it("opens and scrolls to a later draft, then commits it with its Add button", async () => {
    const user = userEvent.setup();
    render(<ComparisonsSection />);

    expect(screen.queryByRole("group", { name: "New comparison draft" })).not.toBeInTheDocument();
    const draft = await openDraft(user);
    expect(
      cards()[0].compareDocumentPosition(draft) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "nearest",
    });
    expect(state.dispatch).not.toHaveBeenCalled();

    await chooseDraftValue(user, draft, "Race/ethnicity", "White");
    await chooseDraftValue(user, draft, "Sex", "Male");
    await chooseDraftValue(user, draft, "Age group", "5-9");
    // A multi-select can't know the reader is done, so nothing commits until Add.
    expect(state.dispatch).not.toHaveBeenCalled();
    await user.click(within(draft).getByRole("button", { name: "Add comparison" }));

    const [action] = state.dispatch.mock.calls.at(-1);
    expect(action.type).toBe("SET_COMPARISONS");
    expect(action.comparisons[0].id).toBe("cmp_latina");
    expect(action.comparisons).toHaveLength(2);
    expect(action.comparisons[1].dimensions).toEqual({
      "Race/Ethnicity": "White",
      Sex: "Male",
      "Age Group": "5-9",
    });
    expect(screen.queryByRole("group", { name: "New comparison draft" })).not.toBeInTheDocument();
  });

  it("adds one comparison per combination when a draft picks several values", async () => {
    const user = userEvent.setup();
    state.config = config({ comparisons: [] });
    render(<ComparisonsSection />);

    const draft = await openDraft(user);
    await chooseDraftValue(user, draft, "Race/ethnicity", "Hispanic");
    await user.click(screen.getByRole("checkbox", { name: "White" }));
    await chooseDraftValue(user, draft, "Sex", "Female");
    await user.click(screen.getByRole("checkbox", { name: "Male" }));
    await chooseDraftValue(user, draft, "Age group", "All Ages");

    await user.click(within(draft).getByRole("button", { name: "Add 4 comparisons" }));

    const [action] = state.dispatch.mock.calls.at(-1);
    // Order follows the schema's dimension order; the set is what matters.
    expect(action.comparisons.map((entry) => entry.dimensions)).toHaveLength(4);
    expect(action.comparisons.map((entry) => entry.dimensions)).toEqual(
      expect.arrayContaining([
        { "Race/Ethnicity": "Hispanic", Sex: "Female", "Age Group": "All Ages" },
        { "Race/Ethnicity": "Hispanic", Sex: "Male", "Age Group": "All Ages" },
        { "Race/Ethnicity": "White", Sex: "Female", "Age Group": "All Ages" },
        { "Race/Ethnicity": "White", Sex: "Male", "Age Group": "All Ages" },
      ]),
    );
  });

  it("skips combinations the chart already has", async () => {
    const user = userEvent.setup();
    state.config = config({
      comparisons: [comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female", "Age Group": "All Ages" })],
    });
    render(<ComparisonsSection />);

    await user.click(screen.getByRole("button", { name: "Add comparison" }));
    const draft = screen.getByRole("group", { name: "New comparison draft" });
    await chooseDraftValue(user, draft, "Race/ethnicity", "Hispanic");
    await chooseDraftValue(user, draft, "Sex", "Female");
    await user.click(screen.getByRole("checkbox", { name: "Male" }));
    await chooseDraftValue(user, draft, "Age group", "All Ages");
    await user.click(within(draft).getByRole("button", { name: "Add 2 comparisons" }));

    const [action] = state.dispatch.mock.calls.at(-1);
    expect(action.comparisons.map((entry) => entry.id)[0]).toBe("cmp_latina");
    expect(action.comparisons).toHaveLength(2);
    expect(action.comparisons[1].dimensions.Sex).toBe("Male");
  });

  it("can cancel a later draft without changing the question", async () => {
    const user = userEvent.setup();
    render(<ComparisonsSection />);

    await user.click(screen.getByRole("button", { name: "Add comparison" }));
    await user.click(screen.getByRole("button", { name: "Cancel new comparison" }));

    expect(state.dispatch).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "New comparison draft" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add comparison" })).toBeInTheDocument();
  });

  it("puts aggregate choices first", async () => {
    const user = userEvent.setup();
    state.config = config({ comparisons: [] });
    render(<ComparisonsSection />);

    const draft = await openDraft(user);
    const race = within(draft).getByRole("combobox", { name: "Race/ethnicity" });
    await user.click(race);
    expect(
      screen.getAllByRole("checkbox").map((checkbox) => checkbox.closest("label")?.textContent),
    ).toEqual(["All", "Hispanic", "White", "Black"]);
  });
});

describe("starter drafts", () => {
  // Projections opens with Women vs Men already filled in.
  // They stay drafts until Create Chart, so no chart appears unasked.
  const starters = [
    { "Race/Ethnicity": "All", Sex: "Female", "Age Group": "All Ages" },
    { "Race/Ethnicity": "All", Sex: "Male", "Age Group": "All Ages" },
  ];

  beforeEach(() => {
    state.schema = { ...schema, comparisonStarters: starters };
    state.config = config({ comparisons: [] });
  });

  it("opens with two filled drafts and a Create Chart button instead of Add comparison", () => {
    render(<ComparisonsSection />);

    const first = screen.getByRole("group", { name: "Comparison 1 draft" });
    const second = screen.getByRole("group", { name: "Comparison 2 draft" });
    expect(within(first).getByRole("combobox", { name: "Sex" })).toHaveTextContent("Female");
    expect(within(second).getByRole("combobox", { name: "Sex" })).toHaveTextContent("Male");
    expect(within(second).getByRole("combobox", { name: "Race/ethnicity" })).toHaveTextContent("All");
    expect(screen.getByRole("button", { name: "Create Chart" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Add comparison" })).not.toBeInTheDocument();
    expect(state.dispatch).not.toHaveBeenCalled();
  });

  it("commits both drafts, including the reader's edits, on Create Chart", async () => {
    const user = userEvent.setup();
    render(<ComparisonsSection />);

    const second = screen.getByRole("group", { name: "Comparison 2 draft" });
    await chooseDraftValue(user, second, "Race/ethnicity", "Hispanic");
    expect(state.dispatch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Create Chart" }));

    const [action] = state.dispatch.mock.calls.at(-1);
    expect(action.type).toBe("SET_COMPARISONS");
    expect(action.comparisons.map((entry) => entry.dimensions)).toEqual([
      starters[0],
      { ...starters[1], "Race/Ethnicity": "Hispanic" },
    ]);
    expect(new Set(action.comparisons.map((entry) => entry.id)).size).toBe(2);
  });

  it("returns to Add comparison once the chart is created", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ComparisonsSection />);
    await user.click(screen.getByRole("button", { name: "Create Chart" }));

    state.config = config({ comparisons: state.dispatch.mock.calls.at(-1)[0].comparisons });
    rerender(
      <AdvancedModeProvider defaultAdvanced={false}>
        <AdvancedModeToggle id="test-advanced-mode" />
        <ComparisonsSection />
      </AdvancedModeProvider>,
    );

    expect(cards()).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Create Chart" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add comparison" })).toBeInTheDocument();
  });

  it("stays greyed out with a note until a geographic level is chosen", () => {
    state.config = config({ comparisons: [], geography: { subset: "", locations: [] } });
    render(<ComparisonsSection />);

    const create = screen.getByRole("button", { name: "Create Chart" });
    expect(create).toBeDisabled();
    expect(create).toHaveAccessibleDescription("Choose a geographic level first.");
  });

  it("asks for a location when a level is chosen but no place is", () => {
    state.config = config({ comparisons: [], geography: { subset: "Counties", locations: [] } });
    render(<ComparisonsSection />);

    expect(screen.getByRole("button", { name: "Create Chart" })).toBeDisabled();
    expect(screen.getByText("Choose at least one location first.")).toBeInTheDocument();
  });

  it("does not refill the starters after the reader removes every comparison", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ComparisonsSection />);
    await user.click(screen.getByRole("button", { name: "Create Chart" }));

    state.config = config({ comparisons: [] });
    rerender(
      <AdvancedModeProvider defaultAdvanced={false}>
        <AdvancedModeToggle id="test-advanced-mode" />
        <ComparisonsSection />
      </AdvancedModeProvider>,
    );

    expect(screen.getByText(/^Compare groups in one chart/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add comparison" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create Chart" })).not.toBeInTheDocument();
  });

  it("offers modules without starters an Add comparison button", () => {
    state.schema = schema;
    render(<ComparisonsSection />);

    expect(screen.getByText(/^Compare groups in one chart/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add comparison" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create Chart" })).not.toBeInTheDocument();
  });
});

describe("irregular cards", () => {
  it("edits a card without changing its identity", async () => {
    const user = userEvent.setup();
    state.config = config({
      comparisons: [
        comparison(
          "cmp_latina",
          { "Race/Ethnicity": "Hispanic", Sex: "Female" },
          { customLabel: "SF Latinas", color: "Violet" },
        ),
      ],
    });
    render(<ComparisonsSection />);

    const card = await openCard(user);
    await user.click(within(card).getByRole("combobox", { name: "Sex" }));
    // A card is one series, so its choices are radio buttons, never checkboxes.
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    await user.click(screen.getByRole("radio", { name: "Male" }));

    const [action] = state.dispatch.mock.calls.at(-1);
    const edited = action.comparisons[0];

    // The id is what the colour, the legend entry, the saved view, and the
    // returned observations are keyed by. An edit that regenerates it moves
    // another series' colour onto this one.
    expect(edited.id).toBe("cmp_latina");
    expect(edited.customLabel).toBe("SF Latinas");
    expect(edited.color).toBe("Violet");
    expect(edited.dimensions.Sex).toBe("Male");
  });

  it("shows each comparison's name and what it counts while closed", async () => {
    render(<ComparisonsSection />);
    const [card] = cards();
    const header = within(card).getByRole("button", { name: "Latina Women" });
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(within(card).getByText(/hispanic.*female|female.*hispanic/i)).toBeInTheDocument();
    // The place is the chart's, not this comparison's, so it stays out of the name.
    expect(screen.queryByText("San Francisco Latina Women")).not.toBeInTheDocument();
    expect(within(card).queryByLabelText("Name")).not.toBeInTheDocument();
    await userEvent.setup().click(header);
    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(within(card).getByLabelText("Name")).toHaveValue("Latina Women");
  });

  it("renames a comparison, and a blank name returns to the usual one", async () => {
    render(<ComparisonsSection />);
    const card = await openCard(userEvent.setup());
    const name = within(card).getByLabelText("Name");
    const saved = () => state.dispatch.mock.calls.at(-1)[0].comparisons[0].customLabel;
    fireEvent.change(name, { target: { value: "SF Latinas" } });
    expect(saved()).toBe("SF Latinas");
    fireEvent.change(name, { target: { value: "" } });
    expect(saved()).toBeNull();
    expect(name).toHaveAttribute("placeholder", "Latina Women");
  });

  it("hides a comparison with the switch on its closed card", async () => {
    render(<ComparisonsSection />);
    const toggle = screen.getByRole("switch", { name: "Show Latina Women" });
    expect(toggle).toBeChecked();
    await userEvent.setup().click(toggle);
    expect(state.dispatch).toHaveBeenLastCalledWith({
      type: "SET_COMPARISON_VISIBILITY", comparisonId: "cmp_latina", visible: false,
    });
    // The switch sits on the header, which opens the card; it must not do both.
    expect(within(cards()[0]).getByRole("button", { name: "Latina Women" })).toHaveAttribute("aria-expanded", "false");
  });

  it("removes one card without disturbing the others", async () => {
    const user = userEvent.setup();
    state.config = config({
      comparisons: [
        comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" }),
        comparison("cmp_white_men", { "Race/Ethnicity": "White", Sex: "Male" }),
      ],
    });
    render(<ComparisonsSection />);

    await user.click(within(await openCard(user)).getByRole("button", { name: "Remove comparison" }));
    const [action] = state.dispatch.mock.calls.at(-1);
    expect(action.comparisons.map((entry) => entry.id)).toEqual(["cmp_white_men"]);
  });
});

describe("the ten-comparison limit", () => {
  const ten = Array.from({ length: 10 }, (_, index) =>
    comparison(`cmp_${index}`, { "Race/Ethnicity": "Hispanic", Sex: "Female" }),
  );

  it("prevents an eleventh comparison before mutation", async () => {
    const user = userEvent.setup();
    state.config = config({ comparisons: ten });
    render(<ComparisonsSection />);

    const next = screen.getByRole("button", { name: "Add comparison" });
    expect(next).toBeDisabled();
    expect(screen.getByText(COMPARISON_LIMIT_MESSAGE)).toBeInTheDocument();

    await user.click(next);
    // Creating eleven and then complaining is the behaviour being replaced:
    // the reader never sees a draft that cannot become a card.
    expect(state.dispatch).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(10);
    expect(screen.queryByRole("group", { name: "New comparison draft" })).not.toBeInTheDocument();
  });
});

describe("a comparison's own places and years", () => {
  const own = (extra) =>
    config({ comparisons: [comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" }, extra)] });
  const regions = { geography: { subset: "Regions", locations: ["Bay Area"] }, source: "DoF P-3" };
  const saved = () => state.dispatch.mock.calls.at(-1)[0].comparisons[0];
  async function openMenu(user, name) {
    const card = await openCard(user);
    const trigger = within(card).getByRole("combobox", { name });
    await user.click(trigger);
    return trigger;
  }

  beforeEach(() => {
    state.editorModel = {
      time: { contract: "range", availablePeriods: [2020, 2021, 2022, 2023, 2024, 2025, 2030] },
    };
  });

  it("follow the chart unless the reader sets them", async () => {
    render(<ComparisonsSection />);
    const card = await openCard(userEvent.setup());
    for (const name of ["Locations", "Years"]) {
      expect(within(card).getByRole("combobox", { name })).toHaveTextContent("Same as chart");
    }
  });

  it("picks this comparison's places", async () => {
    const user = userEvent.setup();
    state.config = own(regions);
    state.options = { status: "ready", locations: ["Bay Area", "Central Coast"], error: null };
    render(<ComparisonsSection />);

    expect(await openMenu(user, "Locations")).toHaveTextContent("Bay Area");
    expect(screen.getByRole("combobox", { name: /geographic level for this comparison/i })).toHaveTextContent("Regions");
    await user.click(screen.getByRole("checkbox", { name: "Central Coast" }));
    expect(saved()).toMatchObject({
      id: "cmp_latina",
      source: "DoF P-3",
      geography: { subset: "Regions", locations: ["Bay Area", "Central Coast"] },
    });
  });

  it("changes the source and clears the places with the level", async () => {
    const user = userEvent.setup();
    render(<ComparisonsSection />);
    await openMenu(user, "Locations");
    await user.click(screen.getByRole("combobox", { name: /geographic level for this comparison/i }));
    await user.click(screen.getByRole("option", { name: "US States" }));
    expect(saved()).toMatchObject({
      id: "cmp_latina", source: "Census cc-est", geography: { subset: "US States", locations: [] },
    });
  });

  it("returns to the chart's places and years", async () => {
    const user = userEvent.setup();
    state.config = own({ ...regions, time: { contract: "range", startYear: 2020, endYear: 2025 } });
    render(<ComparisonsSection />);
    await openMenu(user, "Locations");
    await user.click(screen.getByRole("radio", { name: "Same as chart" }));
    expect(saved()).toMatchObject({ geography: null, source: null });

    const years = within(cards()[0]).getByRole("combobox", { name: "Years" });
    expect(years).toHaveTextContent("2020–2025");
    await user.click(years);
    await user.click(screen.getByRole("radio", { name: "Same as chart" }));
    expect(saved().time).toBeNull();
  });
});

describe("standard and Advanced Mode", () => {
  it("sets a comparison's color in Advanced Mode only", async () => {
    const user = userEvent.setup();
    const standard = render(<ComparisonsSection />);
    await openCard(user);
    expect(screen.queryByRole("combobox", { name: "Color for Latina Women" })).not.toBeInTheDocument();
    standard.unmount();

    render(<ComparisonsSection />, { advanced: true });
    await openCard(user);
    await user.click(screen.getByRole("combobox", { name: "Color for Latina Women" }));
    await user.click(screen.getByRole("option", { name: "Violet" }));
    expect(state.dispatch.mock.calls.at(-1)[0].comparisons[0]).toMatchObject({ id: "cmp_latina", color: "Violet" });
  });

  it("never shows an outcome override", async () => {
    const user = userEvent.setup();
    render(<ComparisonsSection />, { advanced: true });
    await openCard(user);

    // Multiple outcomes are deferred in both modes. One shared outcome is what
    // makes a comparison a comparison: two measures on one chart is a different
    // product decision, not a hidden setting.
    expect(within(cards()[0]).queryByLabelText(/outcome/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: /advanced mode/i }));
    expect(within(cards()[0]).queryByLabelText(/outcome/i)).not.toBeInTheDocument();
  });

  it("explains an overlapping aggregate rather than blocking it", () => {
    state.config = config({
      comparisons: [
        comparison("cmp_total", { "Race/Ethnicity": "All", Sex: "Both Sexes" }),
        comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" }),
      ],
    });
    render(<ComparisonsSection />);

    // Comparing a subgroup with its own total is intentional and valid. The
    // overlap is stated so a reader does not read the two marks as peers.
    expect(screen.getByText(/included in/i)).toBeInTheDocument();
    expect(cards()).toHaveLength(2);
  });
});

describe("modules without demographic comparison dimensions", () => {
  it("renders no comparison editor because place series belong to Geography", () => {
    state.schema = { ...schema, comparisonDimensions: [], fields: {} };
    state.config = config({
      comparisons: [{ id: "cmp_places", dimensions: {}, customLabel: null, color: null }],
    });
    render(<ComparisonsSection />);

    expect(
      screen.queryByText(/select one or more locations in Geographic Level/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add comparison/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /new comparison/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /generate comparisons/i })).not.toBeInTheDocument();
  });
});

describe("showing several comparisons", () => {
  const two = [
    comparison("cmp_latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" }),
    comparison("cmp_white", { "Race/Ethnicity": "White", Sex: "Male" }),
  ];

  it("draws them together or in tabs", async () => {
    state.config = config({ comparisons: two });
    render(<ComparisonsSection />);
    expect(screen.getByRole("radio", { name: "Together" })).toBeChecked();
    await userEvent.setup().click(screen.getByRole("radio", { name: "In tabs" }));
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_COMPARISON_PRESENTATION", value: "tabs" });
  });

  it("explains a chart that can only use tabs, and asks nothing for one comparison", () => {
    const single = render(<ComparisonsSection />);
    expect(screen.queryByRole("radio", { name: "Together" })).not.toBeInTheDocument();
    single.unmount();
    state.config = config({ comparisons: two });
    state.config.presentation = { chartType: "heatmap", comparisonPresentation: "tabs" };
    render(<ComparisonsSection />);
    expect(screen.queryByRole("radio", { name: "Together" })).not.toBeInTheDocument();
    expect(screen.getByText("Maps and heatmaps show one comparison per tab.")).toBeInTheDocument();
  });
});

describe("with Color by", () => {
  afterEach(() => { preview.result = null; });

  function show(appearance) {
    state.config = config({
      comparisons: [
        comparison("latina", { "Race/Ethnicity": "Hispanic", Sex: "Female" }),
        comparison("white", { "Race/Ethnicity": "White", Sex: "Female" }),
      ],
    });
    state.config.presentation = { ...state.config.presentation, chartType: "line", appearance };
    preview.result = { observations: observations.filter((row) => row.comparisonId !== "black"), periods: [2020, 2025, 2030] };
    return render(<ComparisonsSection />, { advanced: true });
  }
  const swatches = (container) => [...container.querySelectorAll("[data-swatch]")].map((swatch) => swatch.dataset.swatch);

  it("shows each comparison's color family on its card", () => {
    const own = show({});
    expect(swatches(own.container)).toEqual([]);
    own.unmount();
    expect(swatches(show({ colorBy: "comparison" }).container)).toEqual(["Orange", "Navy"].map(officialComparisonColor));
  });

  it("leaves the color choice to the Colors group", async () => {
    const user = userEvent.setup();
    const openFirst = () => user.click(within(screen.getByRole("group", { name: "Comparison 1" })).getAllByRole("button")[0]);
    const own = show({});
    await openFirst();
    expect(screen.getByRole("combobox", { name: /^Color for/ })).toBeInTheDocument();
    own.unmount();
    show({ colorBy: "location" });
    await openFirst();
    expect(screen.queryByRole("combobox", { name: /^Color for/ })).not.toBeInTheDocument();
  });
});
