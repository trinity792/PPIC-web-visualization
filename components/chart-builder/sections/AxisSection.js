"use client";

/**
 * AxisSection.js — the Style tab's X axis and Y axis groups.
 *
 * X is always the horizontal axis and Y the vertical one, whatever they carry.
 * What an axis carries decides its controls: years get a tick step, values get
 * a range, a number type, and the grid lines, and names (places, categories)
 * get only a label. Grid lines are one setting for the whole chart, so the
 * switch shows once, on the axis whose ticks draw them.
 *
 * The px spacing fields show only on a line chart, the one drawing that reads
 * them.
 *
 * Exports:
 *   XAxisSection, YAxisSection — the two groups (no props)
 *   tickIncrementFields(config, schema) — the numeric or time field on each axis
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - lib/visualization/deriveLabels.js (the label a blank field falls back to)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the segmented control,
 *     toggle row, number field, and select patterns
 */

import React from "react";

import {
  FieldNote,
  INPUT_CLASS,
  NumberField,
  NumberInput,
  SegmentedField,
  SelectField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { useStyleSettings } from "@/components/chart-builder/sections/useStyleSettings";
import { Input } from "@/components/ui/input";
import { deriveLabels } from "@/lib/visualization/deriveLabels";
import { FIELD_KINDS } from "@/lib/visualization/fieldTypes";
import { impliedBindings } from "@/lib/visualization/impliedRoles";
import { bindableFields } from "@/lib/visualization/inlineMapping";
import { showsGridLines } from "@/lib/visualization/models/sharedSettings";

const AUTO = "automatic";
const ROW_CHARTS = Object.freeze(["dumbbell", "dotPlot", "forest"]);
const MAX_SPACING = 100;

const TICK_STEPS = Object.freeze([1, 2, 5, 10]);
const TICK_CHOICES = Object.freeze([
  { value: AUTO, label: "Auto" },
  ...TICK_STEPS.map((step) => ({ value: String(step), label: String(step) })),
]);
// A step of 1 to 10 crowds an axis that spans more units than this.
const MAX_TICK_STEP_SPAN = 75;

const NUMBER_TYPE_CHOICES = Object.freeze([
  { value: AUTO, label: "Automatic" },
  { value: "number", label: "Number" },
  { value: "usd", label: "USD ($)" },
  { value: "percent", label: "Percentage / rate (%)" },
]);

const AXIS_POSITION_CHOICES = Object.freeze([
  { value: "bottom", label: "Bottom" },
  { value: "top", label: "Top" },
]);

// ── What each axis carries ───────────────────────────────────────────

/** Whether a bar chart's bars run left to right (a diverging bar's default). */
function barsRunHorizontally(appearance) {
  return appearance.diverging
    ? appearance.orientation !== "vertical"
    : appearance.orientation === "horizontal";
}

/** "values", "years", or "names", for one physical axis of a chart type. */
function axisCarries(chartType, appearance, axis) {
  const horizontal = axis === "horizontal";
  if (chartType === "line") return horizontal ? "years" : "values";
  if (chartType === "bar") {
    if (horizontal === barsRunHorizontally(appearance)) return "values";
    return appearance.categoryAxis === "period" ? "years" : "names";
  }
  if (ROW_CHARTS.includes(chartType)) return horizontal ? "values" : "names";
  if (["scatter", "bubble"].includes(chartType)) return "values";
  return "names";
}

/** The axis whose ticks draw the grid: the vertical one when it holds values. */
function gridAxis(chartType, appearance) {
  return axisCarries(chartType, appearance, "vertical") === "values" ? "vertical" : "horizontal";
}

/**
 * Binding roles on the horizontal and vertical axes. Candidates are ordered: a
 * forest estimate uses `point` when bound and otherwise shares the interval's
 * `start` measure.
 */
function physicalAxisRoles({ chartType, appearance = {} }) {
  if (chartType === "line") return { horizontal: ["x"], vertical: ["y"] };
  if (chartType === "bar") {
    return barsRunHorizontally(appearance)
      ? { horizontal: ["y"], vertical: ["category"] }
      : { horizontal: ["category"], vertical: ["y"] };
  }
  if (["dumbbell", "forest"].includes(chartType)) {
    return { horizontal: ["point", "start", "end"], vertical: ["category"] };
  }
  if (chartType === "dotPlot") return { horizontal: ["color"], vertical: ["y"] };
  if (["scatter", "bubble", "heatmap"].includes(chartType)) {
    return { horizontal: ["x"], vertical: ["y"] };
  }
  return { horizontal: [], vertical: [] };
}

/** The bound field on each physical axis, limited to numeric and time values. */
export function tickIncrementFields(config, schema) {
  const catalog = bindableFields(schema, config);
  const bindings = {
    ...impliedBindings(config.chartType, schema),
    ...(config.bindings || {}),
  };
  const roles = physicalAxisRoles(config);
  const fieldFor = (candidates) => {
    for (const role of candidates) {
      const name = bindings[role];
      const field = name ? catalog[name] : null;
      if (field && [FIELD_KINDS.MEASURE, FIELD_KINDS.TEMPORAL].includes(field.kind)) {
        return { name, ...field };
      }
    }
    return null;
  };
  return { horizontal: fieldFor(roles.horizontal), vertical: fieldFor(roles.vertical) };
}

// ── Ranges ───────────────────────────────────────────────────────────

function finiteSetting(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * A saved axis range as [min|null, max|null]. A diverging bar saved before the
 * axis range existed keeps its own `valueRange` ([min, max] or { min, max }) on
 * its value axis until the reader edits the range.
 */
function savedAxisRange(chartType, appearance, axis) {
  const legacy =
    chartType === "bar" && appearance.diverging && axisCarries(chartType, appearance, axis) === "values"
      ? appearance.valueRange
      : null;
  const saved = appearance[`${axis}AxisRange`] ?? legacy;
  if (Array.isArray(saved)) return [finiteSetting(saved[0]), finiteSetting(saved[1])];
  if (saved && typeof saved === "object") return [finiteSetting(saved.min), finiteSetting(saved.max)];
  return [null, null];
}

/** How many units an axis spans once drawn, or null before the data loads. */
function axisSpan({ chartType, appearance, axis, range }) {
  // A reader's axis range is the plotted range, data or no data.
  const [fixedMin, fixedMax] = savedAxisRange(chartType, appearance, axis);
  if (fixedMin != null && fixedMax != null && fixedMin < fixedMax) return fixedMax - fixedMin;
  if (!Number.isFinite(range?.min) || !Number.isFinite(range?.max)) return null;
  let { min, max } = range;

  if (chartType === "bar") {
    const base = appearance.diverging ? finiteSetting(appearance.center) ?? 0 : 0;
    min = Math.min(min, base);
    max = Math.max(max, base);
    if (!appearance.diverging && appearance.mirror) {
      max = Math.max(Math.abs(min), Math.abs(max));
      min = -max;
    }
  }

  // One end set: that end replaces the data's, and a forest is not centered.
  if (fixedMin != null || fixedMax != null) return Math.abs((fixedMax ?? max) - (fixedMin ?? min));

  const center = finiteSetting(appearance.center);
  if (chartType === "forest" && axis === "horizontal" && center != null) {
    const noEffect = finiteSetting(appearance.noEffectValue);
    if (noEffect != null) {
      min = Math.min(min, noEffect);
      max = Math.max(max, noEffect);
    }
    const radius = Math.max(Math.abs(min - center), Math.abs(max - center));
    return (radius || Math.max(Math.abs(center) * 0.05, 0.05)) * 2.1;
  }
  return Math.abs(max - min);
}

function RangeFields({ axis, axisName, chartType, appearance, onChange }) {
  const key = `${axis}AxisRange`;
  const [min, max] = savedAxisRange(chartType, appearance, axis);
  const setEnd = (index, value) => {
    const next = [min, max];
    next[index] = value;
    onChange(key, next[0] == null && next[1] == null ? undefined : next);
    // The older value range is part of this one; once edited here, it would
    // only shadow it.
    if (appearance.valueRange != null) onChange("valueRange", undefined);
  };
  // Bars measure length from zero; a range that leaves zero out cuts every bar
  // short and exaggerates the differences between them.
  const cutsBars = chartType === "bar" && ((min != null && min > 0) || (max != null && max < 0));
  return (
    <>
      <div className="grid min-h-8 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
        <span className="text-sm leading-5">Range</span>
        <div className="flex items-center gap-2">
          <NumberInput
            id={`appearance-${key}-min`}
            ariaLabel={`${axisName} minimum`}
            value={min}
            className="w-auto min-w-0 flex-1"
            onChange={(value) => setEnd(0, value)}
          />
          <span className="text-xs text-muted-foreground">to</span>
          <NumberInput
            ariaLabel={`${axisName} maximum`}
            value={max}
            className="w-auto min-w-0 flex-1"
            onChange={(value) => setEnd(1, value)}
          />
        </div>
      </div>
      {min != null && max != null && min >= max ? (
        <FieldNote>Set the minimum below the maximum. Until then the axis fits the data.</FieldNote>
      ) : null}
      {cutsBars ? (
        <FieldNote>
          Bars normally start at zero. Cutting them short exaggerates the differences between them.
        </FieldNote>
      ) : null}
    </>
  );
}

// ── Ticks ────────────────────────────────────────────────────────────

function tickValue(saved) {
  return TICK_STEPS.includes(Number(saved)) ? String(Number(saved)) : AUTO;
}

/** The step between value ticks, for an axis whose span is short enough. */
function ValueTickField({ axis, chartType, appearance, range, onChange }) {
  const key = `${axis}TickIncrement`;
  const span = axisSpan({ chartType, appearance, axis, range });
  const unavailable = span == null || span > MAX_TICK_STEP_SPAN;
  return (
    <>
      <SegmentedField
        label="Tick increment"
        value={unavailable ? AUTO : tickValue(appearance[key])}
        options={TICK_CHOICES}
        disabled={unavailable}
        onChange={(value) => onChange(key, value === AUTO ? undefined : Number(value))}
      />
      {unavailable ? (
        <FieldNote>
          {span == null
            ? "Available after the chart data loads."
            : `Unavailable when the axis covers more than ${MAX_TICK_STEP_SPAN} units.`}
        </FieldNote>
      ) : null}
    </>
  );
}

// ── Group ────────────────────────────────────────────────────────────

const AXES = Object.freeze({
  horizontal: Object.freeze({
    name: "X axis",
    labelKey: "xAxis",
    showKey: "showXAxisLabel",
    spacingKey: "verticalLinePadding",
  }),
  vertical: Object.freeze({
    name: "Y axis",
    labelKey: "yAxis",
    showKey: "showYAxisLabel",
    spacingKey: "horizontalLinePadding",
  }),
});

function AxisSection({ axis }) {
  const { config, chart, chartType, appearance, setAppearance, setLabel, schema, advanced, v3 } =
    useStyleSettings();
  const { name, labelKey, showKey, spacingKey } = AXES[axis];
  const carries = axisCarries(chartType, appearance, axis);
  const fields = tickIncrementFields(config, schema);
  // A version 3 value axis always holds the outcome; an older view's holds
  // whatever was bound to it.
  const hasNumbers = v3 || fields[axis]?.kind === FIELD_KINDS.MEASURE;
  const automaticLabel = deriveLabels(config, schema)[labelKey];
  const labelShown = appearance[showKey] !== false;
  const rowValues = axis === "horizontal" && ROW_CHARTS.includes(chartType);
  // A view saved with the older showValueAxis: false opens with its axis hidden.
  const axisHidden =
    typeof appearance.hideXAxis === "boolean"
      ? appearance.hideXAxis
      : appearance.showValueAxis === false;

  return (
    <SettingGroup
      label={name}
      summary={
        rowValues && axisHidden
          ? "Hidden"
          : labelShown
            ? config.labels?.[labelKey] || automaticLabel
            : "No label"
      }
    >
      {rowValues ? (
        <ToggleField
          id="appearance-show-x-axis"
          label="Show axis"
          checked={!axisHidden}
          onChange={(shown) => setAppearance("hideXAxis", !shown)}
        />
      ) : null}
      {rowValues && chartType === "dumbbell" ? (
        <SegmentedField
          label="Position"
          value={appearance.valueAxisPosition === "top" ? "top" : "bottom"}
          options={AXIS_POSITION_CHOICES}
          onChange={(value) => setAppearance("valueAxisPosition", value)}
        />
      ) : null}

      <ToggleField
        id={`label-${labelKey}-visible`}
        label="Label"
        ariaLabel={`Show ${name} label`}
        checked={labelShown}
        onChange={(shown) => setAppearance(showKey, shown)}
      />
      {labelShown ? (
        <Input
          id={`label-${labelKey}`}
          aria-label={`${name} label`}
          value={config.labels?.[labelKey] || ""}
          placeholder={automaticLabel || "Optional"}
          onChange={(event) => setLabel(labelKey, event.target.value)}
          className={INPUT_CLASS}
        />
      ) : null}

      {carries === "years" ? (
        <SegmentedField
          label="Years per tick"
          value={tickValue(appearance[`${axis}TickIncrement`])}
          options={TICK_CHOICES}
          onChange={(value) =>
            setAppearance(`${axis}TickIncrement`, value === AUTO ? undefined : Number(value))
          }
        />
      ) : null}

      {carries === "values" ? (
        <>
          <RangeFields
            axis={axis}
            axisName={name}
            chartType={chartType}
            appearance={appearance}
            onChange={setAppearance}
          />
          {hasNumbers ? (
            <SelectField
              id={`appearance-${axis}NumberType`}
              label="Number type"
              value={appearance[`${axis}NumberType`] || AUTO}
              options={NUMBER_TYPE_CHOICES}
              onChange={(value) =>
                setAppearance(`${axis}NumberType`, value === AUTO ? undefined : value)
              }
            />
          ) : null}
          {advanced && fields[axis]?.kind === FIELD_KINDS.MEASURE ? (
            <ValueTickField
              axis={axis}
              chartType={chartType}
              appearance={appearance}
              range={config.axisRanges?.[axis]}
              onChange={setAppearance}
            />
          ) : null}
          {chart?.drawsGrid && gridAxis(chartType, appearance) === axis ? (
            <ToggleField
              id="appearance-grid-lines"
              label="Grid lines"
              checked={showsGridLines(appearance, chartType)}
              onChange={(shown) => setAppearance("hideGridLines", !shown)}
            />
          ) : null}
        </>
      ) : null}

      {chartType === "line" ? (
        <NumberField
          id={`appearance-${spacingKey}`}
          label={axis === "horizontal" ? "Space between years (px)" : "Space between grid lines (px)"}
          value={appearance[spacingKey]}
          integer
          min={0}
          max={MAX_SPACING}
          onChange={(value) => setAppearance(spacingKey, value ?? undefined)}
        />
      ) : null}
    </SettingGroup>
  );
}

export function XAxisSection() {
  return <AxisSection axis="horizontal" />;
}

export function YAxisSection() {
  return <AxisSection axis="vertical" />;
}
