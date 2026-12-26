"use client";

/**
 * TypographySection.js — the Text tab's Text sizes and Numbers groups. The
 * title and subtitle sizes sit beside their text, in LabelsSection.js.
 *
 * Exports:
 *   default        — Text sizes (no props)
 *   NumberSection  — Numbers: decimal places (no props)
 *   TextSizeInput  — settingKey {string}, ariaLabel {string}, id {string}
 *
 * Data sources:
 *   - Chart configuration from ChartConfigProvider
 *   - lib/visualization/models/sharedSettings.js (TYPOGRAPHY_LIMITS), which also
 *     holds saved values to the same limits when a chart is drawn
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group and number field
 */

import React from "react";

import { NumberInput } from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { useStyleSettings } from "@/components/chart-builder/sections/useStyleSettings";
import { TYPOGRAPHY_LIMITS } from "@/lib/visualization/models/sharedSettings";

const SIZE_FIELDS = [
  ["axisFontSize", "Axis labels"],
  ["legendFontSize", "Legend"],
  ["dataLabelFontSize", "Data labels"],
];
const CHARTS_WITHOUT_AXES = new Set(["choroplethMap", "symbolMap", "pie"]);

/** One number from TYPOGRAPHY_LIMITS. A cleared box returns to the default. */
export function TextSizeInput({ settingKey, ariaLabel, id }) {
  const { appearance, setAppearance } = useStyleSettings();
  const { min, max, fallback } = TYPOGRAPHY_LIMITS[settingKey];
  return (
    <NumberInput
      id={id}
      ariaLabel={ariaLabel}
      value={appearance[settingKey] ?? fallback}
      min={min}
      max={max}
      integer
      onChange={(value) => setAppearance(settingKey, value ?? undefined)}
    />
  );
}

function SizeRow({ settingKey, label }) {
  const id = `typography-${settingKey}`;
  return (
    <div className="flex min-h-8 items-center gap-2">
      <label htmlFor={id} className="flex-1 text-sm leading-5">
        {label}
      </label>
      <TextSizeInput id={id} settingKey={settingKey} />
    </div>
  );
}

export default function TypographySection() {
  const { appearance, chartType } = useStyleSettings();
  const fields = SIZE_FIELDS.filter(
    ([key]) => !(key === "axisFontSize" && CHARTS_WITHOUT_AXES.has(chartType)),
  );
  return (
    <SettingGroup
      label="Text sizes"
      summary={fields.map(([key]) => appearance[key] ?? TYPOGRAPHY_LIMITS[key].fallback).join(", ")}
    >
      {fields.map(([key, label]) => (
        <SizeRow key={key} settingKey={key} label={label} />
      ))}
    </SettingGroup>
  );
}

export function NumberSection() {
  const { appearance } = useStyleSettings();
  const places = appearance.decimalPlaces ?? TYPOGRAPHY_LIMITS.decimalPlaces.fallback;
  return (
    <SettingGroup label="Numbers" summary={`${places} ${places === 1 ? "decimal" : "decimals"}`}>
      <SizeRow settingKey="decimalPlaces" label="Decimal places" />
    </SettingGroup>
  );
}
