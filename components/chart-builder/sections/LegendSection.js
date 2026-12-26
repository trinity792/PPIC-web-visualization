"use client";

/**
 * LegendSection.js — the Style tab's Legend group: where the key goes.
 *
 * "Auto" appears only on charts that can label their data directly (line and
 * bar): direct labels when they fit, otherwise a key.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration from ChartConfigProvider
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group and segmented control
 */

import React from "react";

import { SegmentedControl } from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { useStyleSettings } from "@/components/chart-builder/sections/useStyleSettings";

const POSITIONS = Object.freeze([
  { value: "automatic", label: "Auto" },
  { value: "top", label: "Top" },
  { value: "right", label: "Right" },
  { value: "bottom", label: "Bottom" },
  { value: "hidden", label: "Hidden" },
]);

export default function LegendSection() {
  const { chart, appearance, setAppearance } = useStyleSettings();
  const fallback = chart?.defaults?.legendPosition || "right";
  const automatic = chart?.directLabels || fallback === "automatic";
  const options = POSITIONS.filter(({ value }) => value !== "automatic" || automatic);
  const position = appearance.legendPosition || fallback;

  return (
    <SettingGroup
      label="Legend"
      summary={options.find(({ value }) => value === position)?.label}
    >
      <SegmentedControl
        ariaLabel="Legend position"
        value={position}
        options={options}
        onChange={(value) => setAppearance("legendPosition", value)}
      />
    </SettingGroup>
  );
}
