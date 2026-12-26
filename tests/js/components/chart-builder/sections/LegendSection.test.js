/** The Legend group: one position per chart, with Auto only where the chart can label its series. */
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { config, schema } from "@/tests/fixtures/visualization-v3/renderer";
import { renderInMode, styleAction } from "./styleTestUtils";

const state = vi.hoisted(() => ({ config: null, schema: null, dispatch: vi.fn() }));
const preview = vi.hoisted(() => ({ result: null }));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({ useChartConfig: () => state }));
vi.mock("@/components/chart-builder/wizard/PreviewContext", () => ({ usePreview: () => preview }));
import LegendSection from "@/components/chart-builder/sections/LegendSection";

beforeEach(() => { state.schema = schema; state.dispatch.mockClear(); });
function show(type, appearance = {}) {
  state.config = config(type, appearance);
  return renderInMode(<LegendSection />, false);
}
const positions = () => screen.getAllByRole("radio").map((radio) => radio.textContent);

it.each([
  ["line", ["Auto", "Top", "Right", "Bottom", "Hidden"]],
  ["bar", ["Auto", "Top", "Right", "Bottom", "Hidden"]],
  ["dumbbell", ["Top", "Right", "Bottom", "Hidden"]],
])("offers the positions a %s can draw", (type, expected) => {
  show(type);
  expect(positions()).toEqual(expected);
});

it.each([["bar", "Top"], ["dumbbell", "Top"], ["pie", "Hidden"]])(
  "shows the position a %s uses when nothing is saved",
  (type, label) => {
    show(type);
    expect(screen.getByRole("radio", { name: label })).toBeChecked();
  },
);

it("saves a position and shows it in the collapsed header", () => {
  show("bar", { legendPosition: "right" });
  fireEvent.click(screen.getByRole("radio", { name: "Bottom" }));
  expect(state.dispatch).toHaveBeenCalledWith(styleAction("legendPosition", "bottom"));
  const header = screen.getByRole("button", { name: "Legend" });
  fireEvent.click(header);
  expect(header).toHaveAccessibleDescription("Right");
});
