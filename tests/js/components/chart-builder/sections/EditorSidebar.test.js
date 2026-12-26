/** One sidebar body serves both editor shells. */

import React from "react";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  config: { chartType: "line", validation: [], filters: {}, bindings: {}, layers: [] },
  schema: { id: "widgets", fields: {}, subsets: {} },
}));

vi.mock("@/components/chart-builder/chartConfigStore", () => ({
  useChartConfig: () => state,
}));
vi.mock("@/components/chart-builder/ValidationNotice", () => ({
  default: () => <div>Validation notice</div>,
}));
vi.mock("@/components/chart-builder/sections/PresetSection", () => ({
  default: () => <div data-testid="presets-tool">Preset tools</div>,
}));
vi.mock("@/components/chart-builder/ChartSidebar", () => ({
  FooterActions: () => <div data-testid="saved-views-tool">Saved views</div>,
}));
vi.mock("@/components/chart-builder/EditorActivityLog", () => ({
  default: () => <div data-testid="activity-tool">Activity log</div>,
}));
vi.mock("@/components/chart-builder/ConfigActions", () => ({
  ImportConfigButton: () => <button type="button">Import config</button>,
  ExportConfigButton: () => <button type="button">Export config</button>,
}));
const registry = vi.hoisted(() => ({ styleGroups: true }));
vi.mock("@/lib/visualization/sidebarSections", async () => {
  const { SettingGroup } = await import("@/components/chart-builder/sections/primitives");
  const group = (value, tab, label) => ({
    value,
    tab,
    Component: () => <SettingGroup label={label}><input aria-label={`${label} draft`} /></SettingGroup>,
  });
  const sections = [
    group("chart-type", "top", "Chart type"),
    group("datasets", "data", "Dataset"),
    group("axis", "data", "Measure"),
    group("colors", "style", "Colors"),
    group("labels", "text", "Title and subtitle"),
  ];
  return {
    SIDEBAR_TABS: [
      { value: "data", label: "Data" },
      { value: "style", label: "Style", emptyText: "No style settings." },
      { value: "text", label: "Text" },
    ],
    visibleSectionsFor: (_config, _schema, { only, exclude } = {}) =>
      sections.filter(
        (section) =>
          (registry.styleGroups || section.tab !== "style") &&
          (!only || only.includes(section.value)) &&
          (!exclude || !exclude.includes(section.value)),
      ),
  };
});

import { AdvancedModeProvider } from "@/components/chart-builder/advancedMode";
import {
  EditorCapabilitiesProvider,
} from "@/components/chart-builder/editorCapabilities";
import EditorSidebar from "@/components/chart-builder/sections/EditorSidebar";

const NONE = {
  presets: false,
  savedViews: false,
  activityLog: false,
  multiChart: false,
};

function mount({ capabilities = NONE, advanced = false, ...props } = {}) {
  return render(
    <EditorCapabilitiesProvider capabilities={capabilities}>
      <AdvancedModeProvider defaultAdvanced={advanced}>
        <EditorSidebar {...props} />
      </AdvancedModeProvider>
    </EditorCapabilitiesProvider>,
  );
}

/**
 * The open tab's panel. Every panel stays mounted and the others are hidden by
 * a stylesheet, which jsdom does not load.
 */
const openPanel = () =>
  screen.getAllByRole("tabpanel").find((panel) => panel.dataset.state === "active");

const toolCases = [
  ["presets", "presets-tool"],
  ["savedViews", "saved-views-tool"],
  ["activityLog", "activity-tool"],
];

describe("EditorSidebar", () => {
  beforeEach(() => {
    state.config = { chartType: "line", validation: [], filters: {}, bindings: {}, layers: [] };
    registry.styleGroups = true;
  });

  it("puts Advanced Mode, the note, and the chart type above the tabs", () => {
    mount({ note: <p>Chosen for your data</p> });
    const order = [
      screen.getByRole("switch", { name: /advanced mode/i }),
      screen.getByText("Validation notice"),
      screen.getByText("Chosen for your data"),
      screen.getByRole("button", { name: "Chart type" }),
      screen.getByRole("tablist", { name: "Chart settings" }),
    ];
    for (const [index, element] of order.slice(1).entries()) {
      expect(order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(screen.getByRole("tablist")).not.toContainElement(order[3]);
  });

  it("sorts the groups into their tabs and opens on Data", async () => {
    const user = userEvent.setup();
    mount();
    const groups = () =>
      within(openPanel()).getAllByRole("button").map((button) => button.textContent);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Data", "Style", "Text"]);
    expect(screen.getByRole("tab", { name: "Data" })).toHaveAttribute("aria-selected", "true");
    expect(groups()).toEqual(["Dataset", "Measure"]);
    await user.click(screen.getByRole("tab", { name: "Style" }));
    expect(groups()).toEqual(["Colors"]);
    await user.keyboard("{ArrowRight}");
    expect(groups()).toEqual(["Title and subtitle"]);
  });

  it("keeps what was typed in a tab while another is open", async () => {
    const user = userEvent.setup();
    mount();
    await user.type(screen.getByLabelText("Measure draft"), "Births");
    await user.click(screen.getByRole("tab", { name: "Text" }));
    expect(screen.getByLabelText("Measure draft")).toHaveValue("Births");
    await user.click(screen.getByRole("tab", { name: "Data" }));
    expect(within(openPanel()).getByLabelText("Measure draft")).toHaveValue("Births");
  });

  it("explains a tab that has no settings for this chart", () => {
    const { unmount } = mount();
    expect(screen.queryByText("No style settings.")).not.toBeInTheDocument();
    unmount();
    registry.styleGroups = false;
    mount();
    expect(screen.getByText("No style settings.")).toBeInTheDocument();
  });

  it("places the editor's tools after the Data tab's groups", () => {
    mount({ advanced: true, capabilities: { ...NONE, presets: true, savedViews: true, activityLog: true } });
    const panel = screen.getByRole("tabpanel", { name: "Data" });
    const measure = within(panel).getByRole("button", { name: "Measure" });
    for (const id of ["presets-tool", "saved-views-tool", "activity-tool"]) {
      const tool = within(panel).getByTestId(id);
      expect(measure.compareDocumentPosition(tool) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("renders no presets block without the capability, even in advanced mode", () => {
    mount({ advanced: true, capabilities: NONE });
    expect(screen.queryByTestId("presets-tool")).not.toBeInTheDocument();
  });

  it("renders no presets block with the capability but out of advanced mode", () => {
    mount({ capabilities: { ...NONE, presets: true } });
    expect(screen.queryByTestId("presets-tool")).not.toBeInTheDocument();
  });

  it("renders the presets block with the capability in advanced mode", () => {
    mount({ advanced: true, capabilities: { ...NONE, presets: true } });
    expect(screen.getByTestId("presets-tool")).toBeInTheDocument();
  });

  it.each(toolCases)(
    "applies capability and Advanced Mode gates to %s",
    (capability, testId) => {
      const unavailable = mount({ advanced: true, capabilities: NONE });
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
      unavailable.unmount();

      const basic = mount({ capabilities: { ...NONE, [capability]: true } });
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
      basic.unmount();

      mount({ advanced: true, capabilities: { ...NONE, [capability]: true } });
      expect(screen.getByTestId(testId)).toBeInTheDocument();
    },
  );

  it("honours an exclude filter", () => {
    mount({ exclude: ["chart-type", "datasets"] });
    expect(screen.queryByRole("button", { name: "Chart type" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dataset" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Measure" })).toBeInTheDocument();
  });
});
