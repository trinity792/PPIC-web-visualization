/** The sidebar's setting group, heading, card, and single-select list. */

import React from "react";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  OptionList,
  SectionCard,
  SectionHeading,
  SettingGroup,
} from "@/components/chart-builder/sections/primitives";

describe("sidebar section primitives", () => {
  it("renders headings and cards without changing their semantic content", () => {
    render(
      <SectionCard>
        <SectionHeading>Datasets</SectionHeading>
        <p>Choose one</p>
      </SectionCard>,
    );

    expect(screen.getByRole("heading", { name: "Datasets" })).toBeInTheDocument();
    expect(screen.getByText("Choose one")).toBeInTheDocument();
  });

  it("exposes listbox/option state and reports the selected value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <OptionList
        ariaLabel="Dataset"
        value="DoF"
        onChange={onChange}
        options={[
          { value: "DoF", label: "CA Department of Finance" },
          { value: "Census", label: "US Census" },
        ]}
      />,
    );

    expect(screen.getByRole("listbox", { name: "Dataset" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "CA Department of Finance" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "US Census" })).toHaveAttribute(
      "aria-selected",
      "false",
    );

    await user.click(screen.getByRole("option", { name: "US Census" }));
    expect(onChange).toHaveBeenCalledWith("Census");
  });

  describe("SettingGroup", () => {
    const header = () => screen.getByRole("button", { name: "Years" });

    it("collapses to its summary and keeps what was typed inside", async () => {
      const user = userEvent.setup();
      render(
        <SettingGroup label="Years" summary="2020 to 2030">
          <input aria-label="First year" />
        </SettingGroup>,
      );
      expect(header()).toHaveAttribute("aria-expanded", "true");
      expect(screen.queryByText("2020 to 2030")).not.toBeInTheDocument();
      await user.type(screen.getByLabelText("First year"), "19");

      await user.click(header());
      expect(header()).toHaveAttribute("aria-expanded", "false");
      expect(header()).toHaveAccessibleDescription("2020 to 2030");
      expect(screen.getByLabelText("First year")).not.toBeVisible();

      await user.click(header());
      expect(screen.getByLabelText("First year")).toHaveValue("19");
      expect(header()).not.toHaveAccessibleDescription();
    });

    it("names its controls as a group and is a heading", () => {
      render(<SettingGroup label="Years"><p>Controls</p></SettingGroup>);
      expect(screen.getByRole("group", { name: "Years" })).toHaveTextContent("Controls");
      expect(screen.getByRole("heading", { name: "Years", level: 3 })).toBeInTheDocument();
    });

    it("opens from the keyboard and can start closed", async () => {
      const user = userEvent.setup();
      render(<SettingGroup label="Years" defaultOpen={false}><p>Controls</p></SettingGroup>);
      expect(screen.getByText("Controls")).not.toBeVisible();
      await user.tab();
      expect(header()).toHaveFocus();
      await user.keyboard("{Enter}");
      expect(screen.getByText("Controls")).toBeVisible();
    });

    it("shows header actions only while open, and using one leaves the group open", async () => {
      const user = userEvent.setup();
      const onClear = vi.fn();
      render(
        <SettingGroup label="Years" actions={<button type="button" onClick={onClear}>Clear</button>}>
          <p>Controls</p>
        </SettingGroup>,
      );
      await user.click(screen.getByRole("button", { name: "Clear" }));
      expect(onClear).toHaveBeenCalledOnce();
      expect(header()).toHaveAttribute("aria-expanded", "true");
      await user.click(header());
      expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    });
  });
});
