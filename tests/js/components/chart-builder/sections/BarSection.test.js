/** The Bars and Diverging bars groups. */
import React from "react";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { config, schema, lineRows } from "@/tests/fixtures/visualization-v3/renderer";
import { SidebarTab, renderInMode, styleAction } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
beforeEach(() => {
  state.schema = schema;
  state.dispatch.mockClear();
  preview.result = { observations: lineRows, periods: [2020, 2025, 2030] };
});
function show(type = "bar", appearance = {}, advanced = false) {
  state.config = config(type, appearance);
  return renderInMode(<SidebarTab />, advanced);
}

it.each(["bar", "line", "dumbbell", "pie"])("shows Bars only for bar charts: %s", (type) => {
  show(type);
  for (const name of ["Orientation", "Bars along", "Stacking", "Diverging bars"]) {
    if (type === "bar") expect(screen.getAllByLabelText(name).length).toBeGreaterThan(0);
    else expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
  }
});

it("saves the bar settings", async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole("radio", { name: "Horizontal" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("orientation", "horizontal"));
  await user.click(screen.getByRole("radio", { name: "Years" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("categoryAxis", "period"));
  await user.click(screen.getByLabelText("Stacking"));
  await user.click(screen.getByRole("option", { name: "Stacked to 100%" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("stackMode", "percent"));
  await user.click(screen.getByLabelText("Sort"));
  await user.click(screen.getByRole("option", { name: "Largest first" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("sort", "descending"));
  await user.click(screen.getByLabelText("Show values"));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("showValueLabels", true));
});

it("replaces a dragged order when a sort is chosen", async () => {
  const user = userEvent.setup();
  show("bar", { categoryOrder: ["Los Angeles", "San Francisco"] });
  expect(screen.getByLabelText("Sort")).toHaveTextContent("Custom");
  await user.click(screen.getByLabelText("Sort"));
  await user.click(screen.getByRole("option", { name: "Smallest first" }));
  expect(state.dispatch).toHaveBeenCalledWith(styleAction("categoryOrder", undefined));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("sort", "ascending"));
});

it("offers totals only for bars stacked by amount", () => {
  for (const [stackMode, offered] of [["none", false], ["percent", false], ["stacked", true]]) {
    const { unmount } = show("bar", { stackMode });
    if (offered) expect(screen.getByLabelText("Show total on each bar")).toBeInTheDocument();
    else expect(screen.queryByLabelText("Show total on each bar")).not.toBeInTheDocument();
    unmount();
  }
});

it("offers the value labels' series and position once Show values is on", () => {
  const off = show();
  expect(screen.queryByRole("radiogroup", { name: "Position" })).not.toBeInTheDocument();
  off.unmount();
  show("bar", { showValueLabels: true });
  expect(screen.getByRole("combobox", { name: "Label" })).toHaveTextContent("All series");
  fireEvent.click(screen.getByRole("radio", { name: "Outside" }));
  expect(state.dispatch).toHaveBeenCalledWith(styleAction("valueLabelPosition", "outside"));
});

it("keeps Track rail, Minimal axis, and Color bars by in Advanced Mode", () => {
  const names = ["Track rail", "Minimal axis", "Color bars by"];
  const standard = show();
  for (const name of names) expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
  standard.unmount();
  const advanced = show("bar", {}, true);
  for (const name of names) expect(screen.getByLabelText(name)).toBeInTheDocument();
  advanced.unmount();
  // One year: the bars' colors have nothing else to follow.
  preview.result = { observations: lineRows.filter((row) => row.period === 2025), periods: [2025] };
  show("bar", {}, true);
  expect(screen.queryByLabelText("Color bars by")).not.toBeInTheDocument();
});

// ── Order of the series ──────────────────────────────────────────────

it("reorders the series with the arrow keys", async () => {
  show();
  const list = screen.getByRole("group", { name: "Order within each group" });
  const handles = within(list).getAllByRole("button");
  expect(handles.length).toBeGreaterThan(1);
  const names = handles.map((button) =>
    button.getAttribute("aria-label").replace(/^Drag to reorder (.*)\. Use arrow keys to move it\.$/, "$1"),
  );
  handles[0].focus();
  await userEvent.setup().keyboard("{ArrowDown}");
  expect(state.dispatch).toHaveBeenCalledWith(
    styleAction("seriesOrder", [names[1], names[0], ...names.slice(2)]),
  );
});

it("says what the order means in a stack", () => {
  show("bar", { stackMode: "stacked" });
  expect(screen.getByRole("group", { name: "Order within each stack" })).toBeInTheDocument();
  expect(screen.getByText("Drag to reorder. The first sits at the base.")).toBeInTheDocument();
});

it("offers no order for a single series", () => {
  const [first] = lineRows;
  preview.result = {
    observations: lineRows.filter((row) => row.comparisonId === first.comparisonId && row.period === first.period),
    periods: [first.period],
  };
  show();
  expect(screen.queryByRole("group", { name: /^Order within/ })).not.toBeInTheDocument();
});

// ── Diverging bars ───────────────────────────────────────────────────

it.each([false, true])("shows the Diverging bars group only when it is on: %s", (diverging) => {
  show("bar", { diverging });
  expect(screen.getByRole("switch", { name: "Diverging bars" })).toHaveAttribute("aria-checked", String(diverging));
  for (const name of ["Center", "Reference line", "Line label", "Threshold colors"]) {
    if (diverging) expect(screen.getByLabelText(name)).toBeInTheDocument();
    else expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
  }
});

it("clears the reference line when its box is blank", () => {
  show("bar", { diverging: true, center: 1, referenceValue: 2 });
  fireEvent.change(screen.getByLabelText("Reference line"), { target: { value: "" } });
  expect(state.dispatch).toHaveBeenCalledWith(styleAction("referenceValue", null));
});

it("edits one threshold's color, start, and removal in its menu", async () => {
  const user = userEvent.setup();
  const colorBuckets = [{ at: 1, color: "Navy" }, { at: null, color: "Orange" }];
  show("bar", { diverging: true, colorBuckets });
  expect(screen.getByRole("button", { name: "Edit threshold 1, 1.0 and up" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Edit threshold 2, Everything else" }));

  // Only the style guide's official colors.
  const colors = within(screen.getByRole("group", { name: "Color" })).getAllByRole("button");
  expect(colors.map((button) => button.getAttribute("aria-label")).sort()).toEqual(
    ["Blue", "Dark Gray", "Gray", "Green", "Lime", "Navy", "Orange", "Red", "Seafoam", "Violet"],
  );
  await user.click(screen.getByRole("button", { name: "Violet" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(
    styleAction("colorBuckets", [colorBuckets[0], { at: null, color: "Violet" }]),
  );
  fireEvent.change(screen.getByLabelText("Starts at"), { target: { value: "0.5" } });
  expect(state.dispatch).toHaveBeenLastCalledWith(
    styleAction("colorBuckets", [colorBuckets[0], { at: 0.5, color: "Orange" }]),
  );
  await user.click(screen.getByRole("button", { name: "Remove threshold" }));
  expect(state.dispatch).toHaveBeenLastCalledWith(styleAction("colorBuckets", [colorBuckets[0]]));
});
