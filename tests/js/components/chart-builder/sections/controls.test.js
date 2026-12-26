/** The labelled controls every sidebar group is built from. */
import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  NumberField,
  SearchField,
  SegmentedField,
  SelectAllCheckbox,
  SelectField,
  SliderField,
  TextField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";

/** Holds the saved value, as the chart configuration does in the editor. */
function Saved({ as: Control, initial, onChange, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <Control
      {...props}
      value={value}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
    />
  );
}

describe("SegmentedField", () => {
  const options = [
    { value: "left", label: "Left" },
    { value: "center", label: "Center", disabled: true },
    { value: "right", label: "Right" },
  ];

  it("is a labelled single choice", async () => {
    const onChange = vi.fn();
    render(<Saved as={SegmentedField} label="Rows" initial="left" options={options} onChange={onChange} />);
    expect(screen.getByRole("radiogroup", { name: "Rows" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Left" })).toBeChecked();
    await userEvent.setup().click(screen.getByRole("radio", { name: "Right" }));
    expect(onChange).toHaveBeenCalledWith("right");
    expect(screen.getByRole("radio", { name: "Right" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Left" })).not.toBeChecked();
  });

  it("turns off one choice or all of them", () => {
    const { rerender } = render(<SegmentedField label="Rows" value="left" options={options} onChange={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "Center" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Right" })).toBeEnabled();
    rerender(<SegmentedField label="Rows" value="left" options={options} onChange={vi.fn()} disabled />);
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
  });
});

describe("NumberField", () => {
  const field = () => screen.getByRole("spinbutton", { name: "Size" });
  const type = (value) => fireEvent.change(field(), { target: { value } });

  it("keeps a number inside its limits and shows it once the box is left", () => {
    const onChange = vi.fn();
    render(<Saved as={NumberField} id="size" label="Size" initial={12} min={8} max={40} onChange={onChange} />);
    type("99");
    expect(onChange).toHaveBeenLastCalledWith(40);
    // What was typed stays while editing, so a number can be typed digit by digit.
    expect(field()).toHaveValue(99);
    fireEvent.blur(field());
    expect(field()).toHaveValue(40);
    type("2");
    expect(onChange).toHaveBeenLastCalledWith(8);
  });

  it("rounds only when it asks for whole numbers", () => {
    const onChange = vi.fn();
    const { rerender } = render(<NumberField id="size" label="Size" value={1} integer onChange={onChange} />);
    type("2.6");
    expect(onChange).toHaveBeenLastCalledWith(3);
    rerender(<NumberField id="size" label="Size" value={1} onChange={onChange} />);
    type("2.7");
    expect(onChange).toHaveBeenLastCalledWith(2.7);
  });

  it("reads a blank box as automatic", () => {
    const onChange = vi.fn();
    render(<Saved as={NumberField} id="size" label="Size" initial={12} onChange={onChange} />);
    type("");
    expect(onChange).toHaveBeenLastCalledWith(null);
    fireEvent.blur(field());
    expect(field()).toHaveValue(null);
    expect(field()).toHaveAttribute("placeholder", "Auto");
  });

  it("steps with the arrow keys and the buttons, without decimal leftovers", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <Saved as={NumberField} id="size" label="Size" initial={0.1} step={0.1} max={0.4} onChange={onChange} />,
    );
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(0.2);
    const [up, down] = container.querySelectorAll("button");
    const user = userEvent.setup();
    await user.click(up);
    expect(onChange).toHaveBeenLastCalledWith(0.3);
    await user.click(up);
    await user.click(up);
    expect(onChange).toHaveBeenLastCalledWith(0.4);
    await user.click(down);
    expect(onChange).toHaveBeenLastCalledWith(0.3);
  });

  it("starts an automatic number from its lowest value", () => {
    const onChange = vi.fn();
    render(<NumberField id="size" label="Size" value={null} min={8} max={40} onChange={onChange} />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith(8);
  });
});

describe("SelectField", () => {
  it("lists its choices in named groups", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SelectField
        id="measure"
        label="Outcome"
        placeholder="Choose one"
        groups={[
          { label: "Housing units", options: [{ value: "total", label: "Total" }] },
          { label: "Shares", options: [{ value: "vacant", label: "Vacant" }, { value: "x", label: "Closed", disabled: true }] },
        ]}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByLabelText("Outcome");
    expect(trigger).toHaveTextContent("Choose one");
    await user.click(trigger);
    expect(screen.getByRole("group", { name: "Shares" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Closed" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: "Vacant" }));
    expect(onChange).toHaveBeenCalledWith("vacant");
  });
});

describe("the other fields", () => {
  it("reports a switch and a text box by their labels", () => {
    const onToggle = vi.fn();
    const onText = vi.fn();
    render(
      <>
        <ToggleField label="Markers" checked={false} onChange={onToggle} />
        <TextField id="name" label="Name" value={undefined} onChange={onText} />
      </>,
    );
    fireEvent.click(screen.getByRole("switch", { name: "Markers" }));
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(screen.getByLabelText("Name")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Bay Area" } });
    expect(onText).toHaveBeenCalledWith("Bay Area");
  });

  it("offers Clear search only while something is typed", async () => {
    const user = userEvent.setup();
    render(<Saved as={SearchField} label="Search counties" initial="" />);
    const box = screen.getByRole("searchbox", { name: "Search counties" });
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
    await user.type(box, "Fre");
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box).toHaveValue("");
  });

  it("names a slider and shows its value in words", () => {
    render(<SliderField label="Size" value={0.3} display="30%" min={0} max={0.6} step={0.05} onChange={vi.fn()} />);
    expect(screen.getByRole("slider", { name: "Size" })).toHaveAttribute("aria-valuenow", "0.3");
    expect(screen.getByText("30%")).toBeInTheDocument();
  });

  it("checks everything from a partly checked list", async () => {
    const onChange = vi.fn();
    render(<SelectAllCheckbox checked="indeterminate" ariaLabel="Select all 9 locations" label="4 of 9" onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "Select all 9 locations" });
    expect(box).toHaveAttribute("aria-checked", "mixed");
    await userEvent.setup().click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
