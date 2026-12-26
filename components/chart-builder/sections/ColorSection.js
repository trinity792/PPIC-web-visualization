"use client";

/**
 * ColorSection.js — the Style tab's Colors group: the palette, and on charts
 * that color by value, the scale, its classes, and hand-picked colors.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The map's automatic class breaks, from the loaded preview
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the select, segmented
 *     control, toggle row, and swatch patterns
 */

import React, { useCallback, useMemo } from "react";

import { ChevronDown } from "lucide-react";

import PalettePicker, { paletteSummary } from "@/components/chart-builder/PalettePicker";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import {
  FieldNote,
  MENU_CLASS,
  NumberField,
  SegmentedField,
  SelectField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import {
  useLoadedResult,
  useStyleSettings,
} from "@/components/chart-builder/sections/useStyleSettings";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { adaptObservations } from "@/lib/visualization/adapters";
import { CATALOG_ROLE_FOR_BINDING } from "@/lib/visualization/chartRegistry";
import {
  CLASS_COUNT_LIMITS,
  classCountFor,
  classificationFor,
  customBreaksFor,
} from "@/lib/visualization/colorScale";
import { isMeasure, supportsRole } from "@/lib/visualization/fieldTypes";
import { bindableFields } from "@/lib/visualization/inlineMapping";
import { buildChartModel } from "@/lib/visualization/models";
import { paletteKindFor } from "@/lib/visualization/palettes";
import { RAMP_SHADE_GROUPS } from "@/lib/visualization/ppicRamps";
import { previewInput } from "@/lib/visualization/previewInput";

const NONE = "__none__";

const SCALE_CHOICES = Object.freeze([
  { value: "sequential", label: "Sequential" },
  { value: "diverging", label: "Diverging" },
]);

// PPIC's published maps color places by class, five quantiles unless chosen
// otherwise.
const CLASSIFICATION_CHOICES = Object.freeze([
  { value: "quantile", label: "Quantile" },
  { value: "equalInterval", label: "Equal intervals" },
  { value: "custom", label: "Custom" },
  { value: "continuous", label: "Continuous" },
]);

const CLASS_COUNT_CHOICES = Object.freeze(
  Array.from({ length: CLASS_COUNT_LIMITS.max - CLASS_COUNT_LIMITS.min + 1 }, (_, index) => {
    const count = String(CLASS_COUNT_LIMITS.min + index);
    return { value: count, label: count };
  }),
);

const POINT_COUNT_CHOICES = Object.freeze([
  { value: "3", label: "3" },
  { value: "5", label: "5" },
]);

// ── Map color classes ────────────────────────────────────────────────

/**
 * The automatic (quantile) breaks the map draws for a class count, from the
 * loaded preview, so custom breaks start from what the reader sees.
 */
function useAutomaticBreaks() {
  const { config, schema } = useChartConfig();
  const result = useLoadedResult();
  return useCallback(
    (count) => {
      const chartType = config.presentation?.chartType;
      if (config.version !== 3 || !result?.observations?.length) return [];
      try {
        const input = previewInput(config, schema, result, chartType);
        const figure = adaptObservations({
          ...input,
          appearance: { ...input.appearance, symbolGradient: true, classification: "quantile", bins: count },
        });
        return figure.key?.breaks || [];
      } catch {
        return [];
      }
    },
    [config, schema, result],
  );
}

function MapClassControls({ appearance, onChange }) {
  const automaticBreaks = useAutomaticBreaks();
  const classification = classificationFor(appearance);
  const count = classCountFor(appearance);
  const custom = classification === "custom";
  const breaks = Array.isArray(appearance.classBreaks) ? appearance.classBreaks : [];

  return (
    <>
      <SelectField
        id="appearance-classification"
        label="Class breaks"
        value={classification}
        options={CLASSIFICATION_CHOICES}
        onChange={(value) => {
          // Custom starts from the breaks the map draws now.
          if (value === "custom" && !custom) onChange("classBreaks", automaticBreaks(count));
          onChange("classification", value);
        }}
      />
      {classification !== "continuous" ? (
        <SegmentedField
          label="Classes"
          value={String(count)}
          options={CLASS_COUNT_CHOICES}
          onChange={(value) => {
            const next = Number(value);
            // Custom breaks are one fewer than the classes; a new count
            // starts again from that count's quantiles.
            if (custom) onChange("classBreaks", automaticBreaks(next));
            onChange("bins", next);
          }}
        />
      ) : null}
      {custom ? (
        <>
          {Array.from({ length: count - 1 }, (_, index) => (
            <NumberField
              key={index}
              id={`appearance-class-break-${index}`}
              label={`Class ${index + 2} starts at`}
              value={breaks[index]}
              placeholder=""
              className="[&>div]:w-28"
              onChange={(value) => {
                const next = Array.from({ length: count - 1 }, (_, position) => breaks[position] ?? null);
                next[index] = value;
                onChange("classBreaks", next);
              }}
            />
          ))}
          {customBreaksFor(appearance, count) !== null ? null : (
            <FieldNote role="status">
              Each class must start above the one before it. Until then the map uses quantiles.
            </FieldNote>
          )}
        </>
      ) : null}
    </>
  );
}

// ── Hand-picked diverging colors ─────────────────────────────────────

// Seeded from the official colorway, so turning the switch on shows a working
// ramp to edit rather than a blank one.
const STOP_SEEDS = Object.freeze({
  3: ["#8F3811", "#ECE8E7", "#0F4880"],
  5: ["#8F3811", "#E9632A", "#ECE8E7", "#44AFD0", "#0F4880"],
});
const STOP_NAMES = Object.freeze({
  3: ["Bottom", "Middle", "Upper"],
  5: ["Bottom", "Lower middle", "Middle", "Upper middle", "Upper"],
});

/**
 * Three or five colors, each from the style guide's published shades. Not a
 * color wheel, and not the ten main colors: those are all saturated, and a
 * diverging ramp needs a light middle.
 */
function DivergingStopRows({ stops, onChange }) {
  return (
    <>
      <SegmentedField
        label="Points"
        value={String(stops.length)}
        options={POINT_COUNT_CHOICES}
        onChange={(value) => onChange([...STOP_SEEDS[value]])}
      />
      {stops.map((hex, index) => {
        const name = STOP_NAMES[stops.length]?.[index] || `Color ${index + 1}`;
        return (
          <div key={index} className="flex min-h-7.5 items-center gap-2">
            <span className="flex-1 text-sm">{name}</span>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Choose the ${name.toLowerCase()} color`}
                  className="flex cursor-pointer items-center gap-1.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="h-6 w-16 rounded-md border" style={{ backgroundColor: hex }} />
                  <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className={`${MENU_CLASS} w-64 p-3`}>
                <div className="grid gap-2">
                  {RAMP_SHADE_GROUPS.map((group) => (
                    <div key={group.name} className="grid gap-1">
                      <p className="m-0 text-xs text-muted-foreground">{group.name}</p>
                      <div className="flex flex-wrap gap-1">
                        {group.shades.map((shade) => (
                          <button
                            key={shade}
                            type="button"
                            aria-label={shade}
                            className="size-5 cursor-pointer rounded-md border"
                            style={{ backgroundColor: shade }}
                            onClick={() =>
                              onChange(stops.map((current, at) => (at === index ? shade : current)))
                            }
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        );
      })}
    </>
  );
}

// ── Older views' Color field ─────────────────────────────────────────

/**
 * Which field colors the marks. Version 3 comparisons already say what each
 * series is, so only an older view asks.
 */
function ColorBindingField({ config, chart, schema, dispatch }) {
  const fields = Object.entries(bindableFields(schema, config)).filter(
    ([, field]) =>
      (chart.roleConstraints.color || []).includes(field.kind) &&
      (!isMeasure(field) || supportsRole(field, CATALOG_ROLE_FOR_BINDING.color)),
  );
  return (
    <SelectField
      id="binding-color"
      label="Color"
      value={config.bindings?.color || NONE}
      options={[
        { value: NONE, label: "Not set" },
        ...fields.map(([name, field]) => ({ value: name, label: field.label })),
      ]}
      onChange={(field) =>
        dispatch({ type: "SET_BINDING", role: "color", field: field === NONE ? null : field })
      }
    />
  );
}

/**
 * The colors the loaded chart draws, in order, for the Automatic palette's
 * swatches: a range chart's two ends, a pie's slices, else its series.
 */
function useDrawnColors(enabled) {
  const { storedConfig, schema, chartType } = useStyleSettings();
  const result = useLoadedResult();
  return useMemo(() => {
    if (!enabled || !result?.observations?.length) return [];
    try {
      const model = buildChartModel(previewInput(storedConfig, schema, result, chartType));
      const marks = model.ends
        ? [model.ends.start, model.ends.end]
        : model.slices || model.series || [];
      return [...new Set(marks.map(({ color }) => color).filter(Boolean))];
    } catch {
      return [];
    }
  }, [enabled, storedConfig, schema, result, chartType]);
}

// ── Group ────────────────────────────────────────────────────────────

export default function ColorSection() {
  const { config, chart, chartType, appearance, setAppearance, dispatch, schema, v3 } =
    useStyleSettings();
  const isSymbolMap = chartType === "symbolMap";
  const isMap = isSymbolMap || chartType === "choroplethMap";
  // Read off the chart type's own `colorEncoding`, so a new type that colors by
  // value is offered ramps by declaring itself.
  const kind = paletteKindFor(chartType, appearance);
  const rampInPlay = kind !== "categorical";
  const stops =
    kind === "diverging" && Array.isArray(appearance.divergingStops)
      ? appearance.divergingStops
      : null;
  const drawnColors = useDrawnColors(v3 && !rampInPlay && !appearance.palette);
  const byThreshold =
    chartType === "bar" && Boolean(appearance.diverging) && Array.isArray(appearance.colorBuckets);

  return (
    <SettingGroup
      label="Colors"
      summary={byThreshold ? "By threshold" : stops ? "Custom" : paletteSummary(config, kind)}
    >
      {!v3 && chart?.colorBindingSection === "appearance" ? (
        <ColorBindingField config={config} chart={chart} schema={schema} dispatch={dispatch} />
      ) : null}

      {chart?.colorEncoding === "scale" ? (
        <SegmentedField
          label="Scale"
          value={appearance.colorScale === "diverging" ? "diverging" : "sequential"}
          options={SCALE_CHOICES}
          onChange={(value) => setAppearance("colorScale", value)}
        />
      ) : null}

      {/* Hand-picked colors replace the palette, so its dropdown goes. */}
      {stops ? null : (
        <PalettePicker
          seriesNames={config.legendNames || config.seriesNames || []}
          drawnColors={drawnColors}
          kind={kind}
        />
      )}

      {/* A second coloring of the value the symbol's size already shows. */}
      {isSymbolMap ? (
        <ToggleField
          id="appearance-symbol-gradient"
          label="Color by value"
          checked={Boolean(appearance.symbolGradient)}
          onChange={(value) => setAppearance("symbolGradient", value)}
        />
      ) : null}

      {isMap && rampInPlay ? (
        <MapClassControls appearance={appearance} onChange={setAppearance} />
      ) : null}

      {kind === "diverging" ? (
        <ToggleField
          id="appearance-custom-diverging"
          label="Pick my own colors"
          checked={Boolean(stops)}
          onChange={(value) => setAppearance("divergingStops", value ? [...STOP_SEEDS[3]] : undefined)}
        />
      ) : null}
      {stops ? (
        <DivergingStopRows
          stops={stops}
          onChange={(value) => setAppearance("divergingStops", value)}
        />
      ) : null}

      {rampInPlay ? (
        <ToggleField
          id="appearance-invert-scale"
          label="Invert color scale"
          checked={Boolean(appearance.invertScale)}
          onChange={(value) => setAppearance("invertScale", value)}
        />
      ) : null}
    </SettingGroup>
  );
}
