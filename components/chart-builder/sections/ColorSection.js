"use client";

/**
 * ColorSection.js — the Style tab's Colors group: the palette, Color by on line
 * and bar charts, and on charts that color by value, the scale, its classes, and
 * hand-picked colors.
 *
 * Props:
 *   None.
 *
 * Exports:
 *   ShadeRows — plan (colorBy.js: its `shades` and `groups`), onFamily(id, name)
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The map's automatic class breaks and the Color by plan (colorBy.js), from
 *     the loaded preview
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the select, segmented
 *     control, toggle row, swatch, and shade row patterns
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
  SelectControl,
  SelectField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import {
  useColorByPlan,
  useLoadedResult,
  useStyleSettings,
} from "@/components/chart-builder/sections/useStyleSettings";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/components/ui/utils";
import { adaptObservations } from "@/lib/visualization/adapters";
import { CATALOG_ROLE_FOR_BINDING } from "@/lib/visualization/chartRegistry";
import { MAX_SHADES } from "@/lib/visualization/colorBy";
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
import { RAMP_SHADE_GROUPS, SHADE_FAMILIES } from "@/lib/visualization/ppicRamps";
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

// ── Color by ─────────────────────────────────────────────────────────

const DIMENSION_WORDS = Object.freeze({
  comparison: { one: "comparison", many: "comparisons" },
  location: { one: "location", many: "locations" },
  period: { one: "year", many: "years" },
});
const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const countWord = (count) => COUNT_WORDS[count] || String(count);

const familyOption = ({ name, shades }) => ({
  value: name,
  label: name,
  content: (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
      {name}
      <span className="w-25 shrink-0">
        <ShadeStrip colors={shades[3]} className="h-4" />
      </span>
    </span>
  ),
});
const FAMILY_GROUPS = Object.freeze([
  { label: "Clear on lines and bars", options: SHADE_FAMILIES.filter((family) => family.clearOnLines).map(familyOption) },
  { label: "Better for bars", options: SHADE_FAMILIES.filter((family) => !family.clearOnLines).map(familyOption) },
]);

function ShadeStrip({ colors, className }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {colors.map((color) => (
        <span
          key={color}
          data-shade={color}
          className={cn("min-w-0 flex-1 rounded-md", className)}
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  );
}

/** Why the chart cannot show these shades, and the other way round when it can. */
function ColorByProblem({ problem, onChoose }) {
  const { one, many } = DIMENSION_WORDS[problem.dimension];
  const needed = countWord(problem.count);
  return (
    <div
      role="status"
      className="grid justify-items-start gap-1 rounded-lg bg-input-background px-3 py-2.5 text-xs leading-4"
    >
      <p className="m-0">
        {problem.kind === "shades"
          ? `${capitalize(needed)} ${many} would need ${needed} shades. Lines stay clear up to ${countWord(MAX_SHADES.line)}, and bars up to ${countWord(MAX_SHADES.bar)}.`
          : `${capitalize(needed)} ${many} would need ${needed} colors, one for each ${one}. There are ${countWord(problem.limit)}.`}
      </p>
      {problem.alternative ? (
        <button
          type="button"
          onClick={() => onChoose(problem.alternative)}
          className="cursor-pointer rounded-sm font-bold underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Color by {DIMENSION_WORDS[problem.alternative].one} instead
        </button>
      ) : null}
    </div>
  );
}

/** One row per color family: the group's name, its shades, and the family menu. */
export function ShadeRows({ plan, onFamily }) {
  return (
    <>
      <div
        aria-hidden="true"
        className="flex items-end gap-2 text-center text-xs leading-4 text-muted-foreground"
      >
        <span className="w-23 shrink-0" />
        <span className="flex min-w-0 flex-1 items-end gap-1">
          {plan.shades.map(({ id, label }) => (
            <span key={id} className="min-w-0 flex-1 wrap-break-word">
              {label}
            </span>
          ))}
        </span>
        <span className="w-7 shrink-0" />
      </div>
      {plan.groups.map(({ id, label, family, colors }) => (
        <div key={id} className="flex h-8 items-center gap-2">
          <span title={label} className="w-23 shrink-0 truncate text-sm">
            {label}
          </span>
          <span className="min-w-0 flex-1">
            <ShadeStrip colors={colors} className="h-6" />
          </span>
          <SelectControl
            iconOnly
            ariaLabel={`Color for ${label}`}
            value={family}
            groups={FAMILY_GROUPS}
            onChange={(next) => onFamily(id, next)}
          >
            {family}
          </SelectControl>
        </div>
      ))}
    </>
  );
}

/**
 * `unshaded` marks a bar chart saved with one flat color per comparison or per
 * year (`barColorBy`). It keeps that look until the reader picks an option here.
 */
function ColorByControls({ plan, unshaded, appearance, onChange, children }) {
  const [first, second] = plan.dimensions.map((dimension) => DIMENSION_WORDS[dimension]);
  const own = DIMENSION_WORDS[plan.value];
  const choose = (value) => onChange("colorBy", value);

  return (
    <>
      <SegmentedField
        label="Color by"
        wide
        value={unshaded ? "" : plan.value}
        options={[
          { value: "series", label: "Each series" },
          ...plan.dimensions.map((value) => ({ value, label: capitalize(DIMENSION_WORDS[value].one) })),
        ]}
        onChange={choose}
      />
      {plan.problem ? <ColorByProblem problem={plan.problem} onChoose={choose} /> : null}
      {plan.colors ? (
        <>
          <FieldNote>
            Each {own.one} gets a color. Shades of it show the {DIMENSION_WORDS[plan.shadedBy].many}.
          </FieldNote>
          <ShadeRows
            plan={plan}
            onFamily={(id, family) => {
              // Two groups never share a family, so the last pick wins it.
              const picked = Object.entries(appearance.colorFamilies?.[plan.value] || {}).filter(
                ([other, name]) => other !== id && name !== family,
              );
              onChange("colorFamilies", {
                ...appearance.colorFamilies,
                [plan.value]: { ...Object.fromEntries(picked), [id]: family },
              });
            }}
          />
        </>
      ) : null}
      {plan.value === "series" ? (
        <>
          <FieldNote>
            {unshaded
              ? `This chart has one color for each ${DIMENSION_WORDS[unshaded].one}, without shades. Pick an option to change it.`
              : `Every ${first.one} and ${second.one} pair gets its own color.`}
          </FieldNote>
          {children}
        </>
      ) : null}
    </>
  );
}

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

  const loadedPlan = useColorByPlan();
  // Threshold colors replace the series colors, so Color by would do nothing.
  const plan = byThreshold ? null : loadedPlan;
  const unshaded =
    chartType === "bar" &&
    appearance.colorBy == null &&
    appearance.categoryAxis !== "period" &&
    ["comparison", "period"].includes(appearance.barColorBy)
      ? appearance.barColorBy
      : null;
  let summary = paletteSummary(config, kind);
  if (stops) summary = "Custom";
  if (plan && plan.value !== "series") summary = `By ${DIMENSION_WORDS[plan.value].one}`;
  if (byThreshold) summary = "By threshold";

  // Hand-picked colors replace the palette, so its dropdown goes.
  const palette = stops ? null : (
    <PalettePicker
      seriesNames={config.legendNames || config.seriesNames || []}
      drawnColors={drawnColors}
      kind={kind}
    />
  );

  return (
    <SettingGroup label="Colors" summary={summary}>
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

      {plan ? (
        <ColorByControls
          plan={plan}
          unshaded={unshaded}
          appearance={appearance}
          onChange={setAppearance}
        >
          {palette}
        </ColorByControls>
      ) : (
        palette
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
