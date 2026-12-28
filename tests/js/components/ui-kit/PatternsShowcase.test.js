/** The UI Kit's sidebar example is built from the editor's own controls, and works. */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PatternsShowcase } from "@/components/ui-kit/PatternsShowcase";

it("shows each sidebar pattern with the editor's controls", () => {
  render(<PatternsShowcase />);
  for (const name of ["Chart type", "Measure", "Comparisons", "Locations", "Colors", "Years"]) {
    expect(screen.getByRole("button", { name })).toHaveAttribute("aria-expanded", String(name !== "Years"));
  }
  expect(screen.getByRole("radiogroup", { name: "Example geographic level" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "Search regions" })).toBeInTheDocument();
  expect(screen.getByRole("spinbutton", { name: "Title size" })).toHaveValue(20);
  expect(screen.getByRole("slider", { name: "Marker size" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Color for Women" })).toHaveTextContent("Orange");
  expect(screen.getByRole("separator", { name: "Resize panel" })).toBeInTheDocument();
});

it("responds to its own controls", () => {
  render(<PatternsShowcase />);
  fireEvent.click(screen.getByRole("radio", { name: "Counties" }));
  expect(screen.getByRole("radio", { name: "Counties" })).toBeChecked();
  const handle = screen.getByRole("separator", { name: "Resize panel" });
  fireEvent.keyDown(handle, { key: "ArrowRight" });
  expect(handle).toHaveAttribute("aria-valuenow", "376");
});
