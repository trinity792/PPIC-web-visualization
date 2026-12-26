"use client";

/**
 * MarkSections.js — the Style tab's groups for how one chart type draws its
 * marks. Bars have their own file (BarSection.js); every other type's group is
 * short enough to sit here.
 *
 * Exports (one group each, no props):
 *   LineSection       Lines       — line
 *   RangeSection      Range       — dumbbell
 *   IntervalSection   Intervals   — forest
 *   PointSection      Points      — scatter, bubble
 *   DotSection        Dots        — dotPlot
 *   DonutHoleSection  Donut hole  — pie
 *   CellSection       Cells       — heatmap
 *   RowLabelSection   Row labels  — dumbbell, dotPlot; bar and forest once
 *                                   their rows are grouped
 *   hasRowLabels(config)          — whether Row labels applies
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The loaded answer from PreviewContext (periods, series names and colors)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the segmented control,
 *     select, slider, toggle row, and number field patterns
 */

import React, { useMemo } from "react";

import { GroupGapField } from "@/components/chart-builder/sections/BarSection";
import {
  FieldNote,
  FieldRow,
  NumberInput,
  SegmentedField,
  SelectControl,
  SelectField,
  SliderField,
  Swatch,
  TextField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import ChoiceList from "@/components/chart-builder/sections/ChoiceList";
import {
  useDrawnSeries,
  useLoadedResult,
  useStyleSettings,
} from "@/components/chart-builder/sections/useStyleSettings";
import { Button } from "@/components/ui/button";
import { CHART_STYLE } from "@/lib/visualization/chartStyle";
import { buildDotPlotModel } from "@/lib/visualization/models/dotPlotModel";
import { buildRangeModel } from "@/lib/visualization/models/rangeModel";
import { previewInput } from "@/lib/visualization/previewInput";

const EMPTY_NAMES = Object.freeze([]);
const labelOf = (choices, value) => choices.find((choice) => choice.value === value)?.label;
/** The saved choice, or the first one, which is each list's default. */
const chosen = (choices, value) => (labelOf(choices, value) ? value : choices[0].value);

// ── Lines ────────────────────────────────────────────────────────────

const DEFAULT_DASHED_LABEL = "Projected";

function useLoadedPeriods() {
  const result = useLoadedResult();
  const observations = result?.observations || [];
  const periods = Array.isArray(result?.periods) && result.periods.length
    ? result.periods
    : [...new Set(observations.map((row) => row.period))];
  const projected = periods.filter((period) =>
    observations.some(
      (row) => String(row.period) === String(period) && row.valueKind === "projected",
    ),
  );
  return { periods, projected };
}

/**
 * Lines are solid by default (the style guide). This dashes the segments
 * between two chosen years, saved as `appearance.dashedRange = { from, to,
 * label }`; switching it off removes it.
 */
function DashedRangeFields({ dashedRange, onChange }) {
  const { periods, projected } = useLoadedPeriods();
  const projectedRange = projected.length ? { from: projected[0], to: projected.at(-1) } : null;
  const options = periods.map((period) => ({ value: String(period), label: String(period) }));

  return (
    <>
      <ToggleField
        id="appearance-dashed-range"
        label="Dashed lines for a range of years"
        checked={Boolean(dashedRange)}
        onChange={(on) =>
          onChange(
            on
              ? {
                ...(projectedRange || { from: periods[0], to: periods.at(-1) }),
                label: DEFAULT_DASHED_LABEL,
              }
              : undefined,
          )
        }
      />
      {dashedRange ? (
        <>
          <div className="flex items-center gap-2">
            {[
              ["from", "First dashed year"],
              ["to", "Last dashed year"],
            ].map(([key, name], index) => (
              <React.Fragment key={key}>
                {index ? <span className="text-xs text-muted-foreground">to</span> : null}
                <SelectControl
                  id={`appearance-dashed-${key}`}
                  ariaLabel={name}
                  value={dashedRange[key] == null ? undefined : String(dashedRange[key])}
                  placeholder="Year"
                  options={options}
                  onChange={(value) =>
                    onChange({
                      ...dashedRange,
                      [key]: periods.find((period) => String(period) === value),
                    })
                  }
                />
              </React.Fragment>
            ))}
          </div>
          <TextField
            id="appearance-dashed-label"
            label="Range label"
            value={dashedRange.label ?? DEFAULT_DASHED_LABEL}
            onChange={(label) => onChange({ ...dashedRange, label })}
          />
          {projectedRange ? (
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-lg font-normal"
              onClick={() => onChange({ ...dashedRange, ...projectedRange })}
            >
              Use projected years
            </Button>
          ) : null}
        </>
      ) : null}
    </>
  );
}

export function LineSection() {
  const { appearance, setAppearance } = useStyleSettings();
  // Off unless saved on: the style guide avoids markers on lines.
  const markers = appearance.markerMode === "on";
  return (
    <SettingGroup
      label="Lines"
      summary={`${appearance.dashedRange ? "Dashed range" : "Solid"}, ${markers ? "markers" : "no markers"}`}
    >
      <ToggleField
        id="appearance-markers"
        label="Markers"
        checked={markers}
        onChange={(on) => setAppearance("markerMode", on ? "on" : "off")}
      />
      <DashedRangeFields
        dashedRange={appearance.dashedRange}
        onChange={(value) => setAppearance("dashedRange", value)}
      />
    </SettingGroup>
  );
}

// ── Point values, shared by the row charts ───────────────────────────

function PointValuesToggle({ appearance, onChange }) {
  return (
    <ToggleField
      id="appearance-point-labels"
      label="Show point values"
      checked={Boolean(appearance.showPointLabels)}
      onChange={(on) => onChange("showPointLabels", on)}
    />
  );
}

// ── Range ────────────────────────────────────────────────────────────

const RANGE_STYLES = Object.freeze([
  { value: "dots", label: "Dots" },
  { value: "arrow", label: "Arrow" },
]);
const POINT_LABEL_ENDS = Object.freeze([
  { value: "both", label: "Both ends" },
  { value: "start", label: "Start" },
  { value: "end", label: "End" },
]);

export function RangeSection() {
  const { appearance, setAppearance } = useStyleSettings();
  const style = chosen(RANGE_STYLES, appearance.rangeStyle);
  return (
    <SettingGroup label="Range" summary={labelOf(RANGE_STYLES, style)}>
      <SegmentedField
        label="Style"
        value={style}
        options={RANGE_STYLES}
        onChange={(value) => setAppearance("rangeStyle", value)}
      />
      <PointValuesToggle appearance={appearance} onChange={setAppearance} />
      {appearance.showPointLabels ? (
        <>
          <SegmentedField
            label="Label"
            value={chosen(POINT_LABEL_ENDS, appearance.pointLabelEnds)}
            options={POINT_LABEL_ENDS}
            onChange={(value) => setAppearance("pointLabelEnds", value)}
          />
          <ToggleField
            id="appearance-point-labels-first-line"
            label="First line only"
            checked={Boolean(appearance.pointLabelsFirstLineOnly)}
            onChange={(on) => setAppearance("pointLabelsFirstLineOnly", on)}
          />
        </>
      ) : null}
    </SettingGroup>
  );
}

// ── Intervals ────────────────────────────────────────────────────────

const INTERVAL_ENDS = Object.freeze([
  { value: "caps", label: "Vertical bars" },
  { value: "dots", label: "Dots" },
  { value: "diamonds", label: "Diamonds" },
  { value: "none", label: "None" },
]);
const ESTIMATE_MARKERS = Object.freeze([
  { value: "square", label: "Square" },
  { value: "diamond", label: "Diamond" },
  { value: "dot", label: "Dot" },
  { value: "none", label: "None" },
]);

export function IntervalSection() {
  const { appearance, setAppearance } = useStyleSettings();
  const ends = chosen(INTERVAL_ENDS, appearance.endpointStyle);
  const marker = chosen(ESTIMATE_MARKERS, appearance.pointStyle);
  return (
    <SettingGroup
      label="Intervals"
      summary={`${labelOf(INTERVAL_ENDS, ends)}, ${labelOf(ESTIMATE_MARKERS, marker).toLowerCase()}`}
    >
      <SelectField
        id="appearance-endpoint-style"
        label="Interval ends"
        value={ends}
        options={INTERVAL_ENDS}
        onChange={(value) => setAppearance("endpointStyle", value)}
      />
      <SelectField
        id="appearance-point-style"
        label="Estimate"
        value={marker}
        options={ESTIMATE_MARKERS}
        onChange={(value) => setAppearance("pointStyle", value)}
      />
      {[
        ["appearance-no-effect", "No-effect line", "noEffectValue", "Blank to hide"],
        ["appearance-forest-center", "Axis center", "center", "Auto"],
      ].map(([id, label, key, placeholder]) => (
        <FieldRow key={key} label={label} htmlFor={id}>
          <NumberInput
            id={id}
            value={appearance[key]}
            step={0.1}
            placeholder={placeholder}
            className="w-full"
            onChange={(value) => setAppearance(key, value)}
          />
        </FieldRow>
      ))}
      <PointValuesToggle appearance={appearance} onChange={setAppearance} />
    </SettingGroup>
  );
}

// ── Points ───────────────────────────────────────────────────────────

const POINT_LABELS = Object.freeze([
  { value: "automatic", label: "Auto" },
  { value: "off", label: "Off" },
]);

export function PointSection() {
  const { appearance, setAppearance } = useStyleSettings();
  const labels = chosen(POINT_LABELS, appearance.pointLabels);
  return (
    <SettingGroup label="Points" summary={labels === "off" ? "Labels off" : "Labels on"}>
      <SegmentedField
        label="Point labels"
        value={labels}
        options={POINT_LABELS}
        onChange={(value) => setAppearance("pointLabels", value)}
      />
      <ToggleField
        id="appearance-fit-axes"
        label="Fit both axes to the data"
        checked={appearance.fitAxes === true}
        onChange={(on) => setAppearance("fitAxes", on)}
      />
      <FieldNote>When off, the vertical axis starts at zero.</FieldNote>
    </SettingGroup>
  );
}

// ── Dots ─────────────────────────────────────────────────────────────

export function DotSection() {
  const { config, appearance, setAppearance } = useStyleSettings();
  // Named from the dot plot's own model: comparisons, or years when it shows
  // one comparison over several.
  const series = useDrawnSeries("dotPlot", buildDotPlotModel, config.seriesNames || EMPTY_NAMES);
  const perSeries = appearance.pointLabelSeries || {};
  const size = Number(appearance.markerSize ?? CHART_STYLE.dot.markerSize);
  const colors = new Map(series.map(({ label, color }) => [label, color]));

  return (
    <SettingGroup label="Dots" summary={`${size} px`}>
      <SliderField
        id="appearance-marker-size"
        label="Marker size"
        min={CHART_STYLE.dot.minMarkerSize}
        max={CHART_STYLE.dot.maxMarkerSize}
        step={1}
        value={size}
        display={`${size} px`}
        onChange={(value) => setAppearance("markerSize", value)}
      />
      <PointValuesToggle appearance={appearance} onChange={setAppearance} />
      {appearance.showPointLabels && series.length ? (
        <div className="grid gap-1 rounded-lg border p-3">
          <span className="text-sm">Show values for</span>
          <ChoiceList
            label="Show values for"
            options={series.map(({ label }) => label)}
            selected={series.map(({ label }) => label).filter((name) => perSeries[name] !== false)}
            multiple
            onToggle={(name, on) => setAppearance("pointLabelSeries", { ...perSeries, [name]: on })}
            rowClassName="flex h-7 cursor-pointer items-center gap-2 rounded-md text-sm hover:bg-muted"
            renderTrailing={(name) => <Swatch color={colors.get(name)} />}
          />
        </div>
      ) : null}
    </SettingGroup>
  );
}

// ── Donut hole ───────────────────────────────────────────────────────

export function DonutHoleSection() {
  const { appearance, setAppearance } = useStyleSettings();
  // A share of the pie's radius; 0 is a full pie.
  const hole = Number(appearance.hole ?? 0);
  const percent = `${Math.round(hole * 100)}%`;
  return (
    <SettingGroup label="Donut hole" summary={hole > 0 ? percent : "None"}>
      <SliderField
        id="appearance-donut-hole"
        label="Size"
        min={0}
        max={CHART_STYLE.pie.maxHole}
        step={0.05}
        value={hole}
        display={percent}
        onChange={(value) => setAppearance("hole", value)}
      />
    </SettingGroup>
  );
}

// ── Cells ────────────────────────────────────────────────────────────

export function CellSection() {
  const { appearance, setAppearance } = useStyleSettings();
  const shown = appearance.showCellValues === true;
  return (
    <SettingGroup label="Cells" summary={shown ? "Values shown" : "Values hidden"}>
      <ToggleField
        id="appearance-show-cell-values"
        label="Show cell values"
        checked={shown}
        onChange={(on) => setAppearance("showCellValues", on)}
      />
    </SettingGroup>
  );
}

// ── Row labels ───────────────────────────────────────────────────────

const ALIGNMENTS = Object.freeze([
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
]);

const ROW_MODEL_BUILDERS = Object.freeze({ dumbbell: buildRangeModel, dotPlot: buildDotPlotModel });

/** Whether a bound Group field gives this chart grouped rows. */
function groupsRows({ chartType, bindings, appearance = {} }) {
  if (!bindings?.group) return false;
  if (["dumbbell", "dotPlot", "forest"].includes(chartType)) return true;
  if (chartType !== "bar") return false;
  return appearance.diverging
    ? appearance.orientation !== "vertical"
    : appearance.orientation === "horizontal";
}

/**
 * A version 3 range chart or dot plot always labels its rows. Every other chart
 * does so only for grouped rows.
 */
export function hasRowLabels(config) {
  const presentation = config.version === 3 ? config.presentation || {} : config;
  return (
    (config.version === 3 && Object.hasOwn(ROW_MODEL_BUILDERS, presentation.chartType ?? "")) ||
    groupsRows(presentation)
  );
}

/**
 * Whether the loaded range chart or dot plot draws group headers, so Groups
 * shows only when there is something to align.
 */
function useDrawsGroupHeaders() {
  const { storedConfig, schema, chartType, v3 } = useStyleSettings();
  const result = useLoadedResult();
  return useMemo(() => {
    if (!v3 || !Object.hasOwn(ROW_MODEL_BUILDERS, chartType ?? "") || !result?.observations?.length) {
      return false;
    }
    try {
      const input = previewInput(storedConfig, schema, result, chartType);
      return ROW_MODEL_BUILDERS[chartType](input).groups.length > 0;
    } catch {
      return false;
    }
  }, [storedConfig, schema, result, chartType, v3]);
}

export function RowLabelSection() {
  const { config, appearance, setAppearance, v3 } = useStyleSettings();
  const drawsHeaders = useDrawsGroupHeaders();
  // Both default to left, as PPIC's published charts align row labels.
  const groups = chosen(ALIGNMENTS, appearance.groupLabelAlignment);
  const rows = chosen(ALIGNMENTS, appearance.variableLabelAlignment);
  return (
    <SettingGroup label="Row labels" summary={labelOf(ALIGNMENTS, rows)}>
      {drawsHeaders || groupsRows(config) ? (
        <SegmentedField
          label="Groups"
          value={groups}
          options={ALIGNMENTS}
          onChange={(value) => setAppearance("groupLabelAlignment", value)}
        />
      ) : null}
      <SegmentedField
        label="Rows"
        value={rows}
        options={ALIGNMENTS}
        onChange={(value) => setAppearance("variableLabelAlignment", value)}
      />
      {/* An older view's grouped rows; a version 3 bar sets this under Bars. */}
      {!v3 && config.bindings?.group ? (
        <GroupGapField appearance={appearance} onChange={setAppearance} />
      ) : null}
    </SettingGroup>
  );
}
