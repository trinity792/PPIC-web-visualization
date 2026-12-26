/** The Text sizes and Numbers groups, and their limits. */

import React from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  dispatch: vi.fn(),
  config: { appearance: {} },
  schema: { fields: {} },
}));
vi.mock("@/components/chart-builder/chartConfigStore", () => ({
  useChartConfig: () => state,
}));

import TypographySection, {
  NumberSection,
} from "@/components/chart-builder/sections/TypographySection";

const fields = [
  ["Axis labels", "axisFontSize"],
  ["Legend", "legendFontSize"],
  ["Data labels", "dataLabelFontSize"],
  ["Decimal places", "decimalPlaces"],
];

describe("TypographySection", () => {
  beforeEach(() => {
    state.dispatch.mockClear();
    state.config = { appearance: {} };
  });

  it("renders every typography field and dispatches SET_APPEARANCE", () => {
    render(<><TypographySection /><NumberSection /></>);
    for (const [label, key] of fields) {
      const input = screen.getByRole("spinbutton", { name: label });
      expect(input).toHaveAttribute("type", "number");
      fireEvent.change(input, { target: { value: "16" } });
      expect(state.dispatch).toHaveBeenCalledWith({
        type: "SET_APPEARANCE",
        key,
        value: key === "decimalPlaces" ? 6 : 16,
      });
    }
  });

  it("clamps Decimal Places to the inclusive 0-6 range", () => {
    render(<NumberSection />);
    const decimals = screen.getByLabelText(/decimal places/i);
    expect(decimals).toHaveAttribute("min", "0");
    expect(decimals).toHaveAttribute("max", "6");
    fireEvent.change(decimals, { target: { value: "-2" } });
    expect(state.dispatch).toHaveBeenLastCalledWith({
      type: "SET_APPEARANCE",
      key: "decimalPlaces",
      value: 0,
    });
    fireEvent.change(decimals, { target: { value: "9" } });
    expect(state.dispatch).toHaveBeenLastCalledWith({
      type: "SET_APPEARANCE",
      key: "decimalPlaces",
      value: 6,
    });
  });

  it.each(["pie", "choroplethMap", "symbolMap"])("offers no axis size on a %s, which has no axes", (chartType) => {
    state.config = { chartType, appearance: {} };
    render(<TypographySection />);
    expect(screen.queryByRole("spinbutton", { name: "Axis labels" })).not.toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Legend" })).toBeInTheDocument();
  });

  it("returns a cleared size to its default", () => {
    state.config = { appearance: { legendFontSize: 20 } };
    render(<TypographySection />);
    fireEvent.change(screen.getByRole("spinbutton", { name: "Legend" }), { target: { value: "" } });
    expect(state.dispatch).toHaveBeenLastCalledWith({ type: "SET_APPEARANCE", key: "legendFontSize", value: undefined });
  });
});
