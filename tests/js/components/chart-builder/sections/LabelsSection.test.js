/** The Text tab's title, subtitle, source, and notes. */

import React from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ dispatch: vi.fn(), config: null, schema: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({
  useChartConfig: () => state,
}));

import LabelsSection, { SourceSection } from "@/components/chart-builder/sections/LabelsSection";

describe("LabelsSection", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.config = {
      chartType: "line",
      bindings: { x: "Year", y: "Value", series: "Location" },
      period: { startYear: 2020, endYear: 2025 },
      filters: { subset: "Counties" },
      transform: "actual",
      labels: {},
    };
    state.schema = {
      label: "Widgets",
      fields: {
        Year: { kind: "temporal", label: "Year" },
        Location: { kind: "dimension", label: "Location" },
        Value: { kind: "measure", label: "Widget value" },
      },
    };
  });

  it("uses derived labels as placeholders and dispatches typed overrides", () => {
    render(<LabelsSection />);
    for (const name of ["Title", "Subtitle"]) {
      const input = screen.getByRole("textbox", { name });
      expect(input).toHaveAttribute("placeholder");
      expect(input.getAttribute("placeholder")).not.toBe("");
    }
    const title = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(title, { target: { value: "Custom title" } });
    expect(state.dispatch).toHaveBeenCalledWith({
      type: "SET_LABEL",
      key: "title",
      value: "Custom title",
    });
  });

  it("has one box each for the title and subtitle, and no legend or tooltip settings", () => {
    render(<LabelsSection />);
    expect(screen.queryByRole("switch", { name: "Legend" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Legend Title$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/tooltip template/i)).not.toBeInTheDocument();

    expect(screen.getAllByRole("textbox").map((input) => input.getAttribute("aria-label"))).toEqual([
      "Title",
      "Subtitle",
    ]);
  });

  it("hides one box and its size with its own switch", () => {
    const first = render(<LabelsSection />);
    for (const name of ["Show title", "Show subtitle"]) expect(screen.getByLabelText(name)).toBeChecked();
    fireEvent.click(screen.getByLabelText("Show subtitle"));
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_APPEARANCE", key: "showSubtitle", value: false });
    expect(state.dispatch).toHaveBeenCalledOnce();
    first.unmount();

    state.config.appearance = { showTitle: false };
    render(<LabelsSection />);
    expect(screen.queryByRole("textbox", { name: "Title" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Title size")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Subtitle" })).toBeEnabled();
  });

  it("sets each size beside its text, except on a data table, which has none", () => {
    const first = render(<LabelsSection />);
    fireEvent.change(screen.getByLabelText("Title size"), { target: { value: "24" } });
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_APPEARANCE", key: "titleFontSize", value: 24 });
    first.unmount();
    state.config.chartType = "dataTable";
    render(<LabelsSection />);
    expect(screen.getByRole("textbox", { name: "Title" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Title size")).not.toBeInTheDocument();
  });

  it("shows the notes box once the source box is on", () => {
    state.config.appearance = { showSource: false };
    const off = render(<SourceSection />);
    expect(screen.queryByLabelText("Notes")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Show source and notes"));
    expect(state.dispatch).toHaveBeenCalledWith({ type: "SET_APPEARANCE", key: "showSource", value: true });
    off.unmount();
    state.config.appearance = { showSource: true };
    render(<SourceSection />);
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Estimates may change." } });
    expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_LABEL", key: "footnote", value: "Estimates may change." });
  });

  it("ignores a legacy showLegend value without restoring a removed control", () => {
    state.config.appearance = { showLegend: false, legendPosition: "hidden" };
    render(<LabelsSection />);
    expect(screen.queryByLabelText("Legend")).not.toBeInTheDocument();
    expect(state.dispatch).not.toHaveBeenCalled();
  });
});

// Legend position on the Style tab already has Hidden.
it("does not show Show legend in a version 3 view", () => {
  state.config = { version: 3, question: { comparisons: [] }, presentation: { chartType: "line", appearance: {}, labels: {}, bindings: {} } };
  state.schema = { fields: {} };
  render(<LabelsSection />);
  expect(screen.queryByRole("switch", { name: /^(Legend|Show legend)$/i })).not.toBeInTheDocument();
});
