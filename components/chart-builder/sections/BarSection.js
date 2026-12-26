"use client";

/**
 * BarSection.js — the Style tab's Bars and Diverging bars groups.
 *
 * Track rail, Minimal axis, and Color bars by are fine-tuning, so they show in
 * Advanced Mode only; saved values still apply in standard mode. Color bars by
 * appears only when the bars show several comparisons and several periods, the
 * one case it changes anything.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The loaded answer from PreviewContext (series names and colors)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the segmented control,
 *     select, slider, toggle row, and draggable list-row patterns
 */

import React from "react";

import { ChevronDown, Plus, Trash2 } from "lucide-react";

import { CategoryList, orderedCategories } from "@/components/chart-builder/sections/categoryControls";
import {
  FieldNote,
  MENU_CLASS,
  NumberField,
  NumberInput,
  FieldRow,
  SegmentedField,
  SelectField,
  SliderField,
  TextField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import {
  useDrawnSeries,
  useLoadedResult,
  useStyleSettings,
} from "@/components/chart-builder/sections/useStyleSettings";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildBarModel } from "@/lib/visualization/models/barModel";
import {
  OFFICIAL_COMPARISON_COLOR_NAMES,
  officialComparisonColor,
  resolveToken,
} from "@/lib/visualization/palettes";

const ALL_SERIES = "__all__";
const EMPTY_NAMES = Object.freeze([]);
const DEFAULT_GROUP_GAP = 0.75;

const ORIENTATION_CHOICES = Object.freeze([
  { value: "vertical", label: "Vertical" },
  { value: "horizontal", label: "Horizontal" },
]);
const BARS_ALONG_CHOICES = Object.freeze([
  { value: "location", label: "Locations" },
  { value: "period", label: "Years" },
]);
const STACKING_CHOICES = Object.freeze([
  { value: "none", label: "Side by side" },
  { value: "stacked", label: "Stacked" },
  { value: "percent", label: "Stacked to 100%" },
]);
const SORT_CHOICES = Object.freeze([
  { value: "data", label: "Data order" },
  { value: "descending", label: "Largest first" },
  { value: "ascending", label: "Smallest first" },
]);
const LABEL_POSITION_CHOICES = Object.freeze([
  { value: "automatic", label: "Auto" },
  { value: "inside", label: "Inside" },
  { value: "outside", label: "Outside" },
]);
const COLOR_BY_CHOICES = Object.freeze([
  { value: "series", label: "Each series" },
  { value: "comparison", label: "Comparison" },
  { value: "period", label: "Year" },
]);

/** The gap between groups of bars, shared with an older view's grouped rows. */
export function GroupGapField({ appearance, onChange }) {
  const value = Number(appearance.groupGap ?? DEFAULT_GROUP_GAP);
  return (
    <SliderField
      id="appearance-group-gap"
      label="Space between groups"
      min={0}
      max={3}
      step={0.25}
      value={value}
      display={value.toFixed(2)}
      onChange={(next) => onChange("groupGap", next)}
    />
  );
}

// ── Bars ─────────────────────────────────────────────────────────────

export default function BarSection() {
  const { config, appearance, setAppearance, advanced } = useStyleSettings();
  const observations = useLoadedResult()?.observations || [];
  const series = useDrawnSeries("bar", buildBarModel, config.seriesNames || EMPTY_NAMES);
  const names = series.map(({ label }) => label);

  const diverging = Boolean(appearance.diverging);
  const orientation = appearance.orientation || (diverging ? "horizontal" : "vertical");
  const stackMode = ["stacked", "percent"].includes(appearance.stackMode)
    ? appearance.stackMode
    : "none";
  const stacked = stackMode !== "none" && !diverging;
  const barsAlong = appearance.categoryAxis === "period" ? "period" : "location";
  // A dragged location order wins over the Sort choice, and reads as Custom.
  const custom = Array.isArray(appearance.categoryOrder) && appearance.categoryOrder.length > 0;
  const sort = custom
    ? "custom"
    : ["descending", "ascending"].includes(appearance.sort) ? appearance.sort : "data";
  const perSeries = appearance.valueLabelSeries || {};
  const onlySeries = names.find(
    (name) =>
      perSeries[name] !== false &&
      names.every((other) => other === name || perSeries[other] === false),
  );
  const severalComparisons = new Set(observations.map((row) => row.comparisonId)).size > 1;
  const severalPeriods = new Set(observations.map((row) => String(row.period))).size > 1;
  const nameOf = (choices, value) => choices.find((choice) => choice.value === value)?.label;

  return (
    <SettingGroup
      label="Bars"
      summary={`${nameOf(ORIENTATION_CHOICES, orientation)}, ${
        diverging ? "diverging" : nameOf(STACKING_CHOICES, stackMode).toLowerCase()
      }`}
    >
      <SegmentedField
        label="Orientation"
        value={orientation}
        options={ORIENTATION_CHOICES}
        onChange={(value) => setAppearance("orientation", value)}
      />
      <SegmentedField
        label="Bars along"
        value={barsAlong}
        options={BARS_ALONG_CHOICES}
        onChange={(value) => setAppearance("categoryAxis", value)}
      />
      <SelectField
        id="appearance-stacking"
        label="Stacking"
        value={stackMode}
        options={STACKING_CHOICES}
        onChange={(value) => setAppearance("stackMode", value)}
      />
      {diverging && stackMode !== "none" ? (
        <FieldNote>Diverging bars are drawn side by side.</FieldNote>
      ) : null}
      {stackMode === "stacked" ? (
        <ToggleField
          id="appearance-stack-totals"
          label="Show total on each bar"
          checked={appearance.showStackTotals === true}
          onChange={(value) => setAppearance("showStackTotals", value)}
        />
      ) : null}
      <SelectField
        id="appearance-sort"
        label="Sort"
        value={sort}
        options={custom ? [...SORT_CHOICES, { value: "custom", label: "Custom" }] : SORT_CHOICES}
        onChange={(value) => {
          if (value === "custom") return;
          // Choosing a sort replaces a dragged order, which would otherwise win.
          if (custom) setAppearance("categoryOrder", undefined);
          setAppearance("sort", value);
        }}
      />

      {names.length > 1 ? (
        <div className="grid gap-1">
          <p id="appearance-series-order" className="m-0 text-sm leading-6">
            {stacked ? "Order within each stack" : "Order within each group"}
          </p>
          <FieldNote>
            {stacked ? "Drag to reorder. The first sits at the base." : "Drag to reorder."}
          </FieldNote>
          <div role="group" aria-labelledby="appearance-series-order">
            <CategoryList
              names={orderedCategories(names, appearance.seriesOrder)}
              collapsed={names.length}
              reorderable
              visibilityControls={false}
              colors={Object.fromEntries(series.map(({ label, color }) => [label, color]))}
              onReorder={(value) => setAppearance("seriesOrder", value)}
            />
          </div>
        </div>
      ) : null}

      <GroupGapField appearance={appearance} onChange={setAppearance} />

      <ToggleField
        id="appearance-show-values"
        label="Show values"
        checked={appearance.showValueLabels === true}
        onChange={(value) => setAppearance("showValueLabels", value)}
      />
      {appearance.showValueLabels === true ? (
        <>
          <SelectField
            id="appearance-label-series"
            label="Label"
            value={names.length > 1 && onlySeries ? onlySeries : ALL_SERIES}
            options={[
              { value: ALL_SERIES, label: "All series" },
              ...(names.length > 1
                ? names.map((name) => ({ value: name, label: `Only ${name}` }))
                : []),
            ]}
            onChange={(value) =>
              setAppearance(
                "valueLabelSeries",
                value === ALL_SERIES
                  ? undefined
                  : Object.fromEntries(names.map((name) => [name, name === value])),
              )
            }
          />
          <SegmentedField
            label="Position"
            value={
              ["inside", "outside"].includes(appearance.valueLabelPosition)
                ? appearance.valueLabelPosition
                : "automatic"
            }
            options={LABEL_POSITION_CHOICES}
            onChange={(value) => setAppearance("valueLabelPosition", value)}
          />
        </>
      ) : null}

      <ToggleField
        id="appearance-diverging"
        label="Diverging bars"
        checked={diverging}
        onChange={(value) => setAppearance("diverging", value)}
      />

      {advanced ? (
        <>
          <ToggleField
            id="appearance-track-rail"
            label="Track rail"
            checked={Boolean(appearance.trackRail)}
            onChange={(value) => setAppearance("trackRail", value)}
          />
          <ToggleField
            id="appearance-minimal-axis"
            label="Minimal axis"
            checked={Boolean(appearance.minimalAxis)}
            onChange={(value) => setAppearance("minimalAxis", value)}
          />
          {severalComparisons && severalPeriods && barsAlong !== "period" ? (
            <>
              <SelectField
                id="appearance-color-bars-by"
                label="Color bars by"
                value={
                  ["comparison", "period"].includes(appearance.barColorBy)
                    ? appearance.barColorBy
                    : "series"
                }
                options={COLOR_BY_CHOICES}
                onChange={(value) => setAppearance("barColorBy", value)}
              />
              <FieldNote>The other one becomes a group inside each location.</FieldNote>
            </>
          ) : null}
        </>
      ) : null}
    </SettingGroup>
  );
}

// ── Diverging bars ───────────────────────────────────────────────────

// Cool when on track and warm when behind.
const DEFAULT_COLOR_BUCKETS = Object.freeze([
  { at: 1.0, color: "Navy" },
  { at: 0.7, color: "Blue" },
  { at: 0.5, color: "Orange" },
  { at: null, color: "Red" },
]);

/** A saved threshold color as hex: an official name, or an older brand token. */
function bucketHex(color) {
  return officialComparisonColor(color) ?? resolveToken(color);
}

function bucketName({ at }) {
  if (at == null) return "Everything else";
  return `${Number.isInteger(at) ? at.toFixed(1) : at} and up`;
}

/** One threshold: its name and color, and a menu to change or remove it. */
function ThresholdRow({ bucket, index, onChange, onRemove }) {
  const number = index + 1;
  return (
    <div className="flex min-h-7.5 items-center gap-2">
      <span className="min-w-0 flex-1 truncate text-sm">{bucketName(bucket)}</span>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Edit threshold ${number}, ${bucketName(bucket)}`}
            className="flex cursor-pointer items-center gap-1.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span
              className="h-6 w-16 rounded-md"
              style={{ backgroundColor: bucketHex(bucket.color) }}
            />
            <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className={`${MENU_CLASS} grid w-60 gap-3 p-3`}>
          <NumberField
            id={`appearance-threshold-${index}`}
            label="Starts at"
            value={bucket.at}
            step={0.1}
            placeholder="Rest"
            onChange={(at) => onChange({ at })}
          />
          <div role="group" aria-label="Color" className="grid grid-cols-5 gap-2">
            {OFFICIAL_COMPARISON_COLOR_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={bucket.color === name}
                onClick={() => onChange({ color: name })}
                className="h-6 cursor-pointer rounded-md border aria-pressed:ring-2 aria-pressed:ring-ring"
                style={{ backgroundColor: officialComparisonColor(name) }}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="justify-start text-destructive hover:text-destructive"
            onClick={onRemove}
          >
            <Trash2 aria-hidden="true" />
            Remove threshold
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Shown once Diverging bars is on: what the bars are measured from. */
export function DivergingBarSection() {
  const { appearance, setAppearance } = useStyleSettings();
  const buckets = Array.isArray(appearance.colorBuckets) ? appearance.colorBuckets : null;
  const setBuckets = (next) => setAppearance("colorBuckets", next.length ? next : undefined);
  const center = appearance.center ?? 0;

  return (
    <SettingGroup label="Diverging bars" summary={`Centered at ${center}`}>
      <NumberField
        id="appearance-center"
        label="Center"
        value={center}
        step={0.1}
        onChange={(value) => setAppearance("center", value ?? 0)}
      />
      <FieldRow label="Reference line" htmlFor="appearance-reference-value">
        <NumberInput
          id="appearance-reference-value"
          value={appearance.referenceValue}
          step={0.1}
          placeholder="Same as center"
          className="w-full"
          onChange={(value) => setAppearance("referenceValue", value)}
        />
      </FieldRow>
      <TextField
        id="appearance-reference-label"
        label="Line label"
        value={appearance.referenceLabel}
        placeholder="Optional"
        onChange={(value) => setAppearance("referenceLabel", value)}
      />
      <ToggleField
        id="appearance-threshold-colors"
        label="Threshold colors"
        checked={Boolean(buckets)}
        onChange={(value) => setBuckets(value ? [...DEFAULT_COLOR_BUCKETS] : [])}
      />
      {buckets ? (
        <>
          {buckets.map((bucket, index) => (
            <ThresholdRow
              key={index}
              bucket={bucket}
              index={index}
              onChange={(patch) =>
                setBuckets(buckets.map((entry, at) => (at === index ? { ...entry, ...patch } : entry)))
              }
              onRemove={() => setBuckets(buckets.filter((_, at) => at !== index))}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            className="w-full rounded-lg font-normal"
            onClick={() => setBuckets([...buckets, { at: 0, color: "gray5" }])}
          >
            <Plus aria-hidden="true" />
            Add threshold
          </Button>
        </>
      ) : null}
    </SettingGroup>
  );
}
