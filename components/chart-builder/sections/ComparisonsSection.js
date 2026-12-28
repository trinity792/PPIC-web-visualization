"use client";

/**
 * ComparisonsSection.js — the Data tab's Comparisons group: which groups of
 * people or homes the chart compares.
 *
 * Each comparison is a card. Closed, it shows its color, name, and what it
 * counts, with a switch to hide it from the chart. Open, it also has the name,
 * one dropdown per dimension, and its own locations and years for a comparison
 * that should not follow the chart's. Its color is an Advanced Mode setting.
 *
 * A new comparison is a dashed draft card, which adds one comparison for each
 * combination of the values picked. Nothing enters the question until the reader
 * adds it. A module with starter drafts (Projections: women and men) shows those
 * with a Create Chart button instead, until the first chart is made.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The module schema's `comparisonDimensions` and `comparisonStarters`
 *   - components/chart-builder/useLocationOptions.js for a comparison's own places
 *   - The drawn series colors, from the loaded preview
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group, comparison card, segmented
 *     control, and searchable list patterns
 */

import React, { useEffect, useMemo, useRef, useState } from "react";

import { ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import ChoiceList from "@/components/chart-builder/sections/ChoiceList";
import {
  FieldNote,
  FieldRow,
  INPUT_CLASS,
  MENU_CLASS,
  SearchField,
  SegmentedField,
  SelectField,
  Swatch,
  TRIGGER_CLASS,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { PeriodFields, periodSummary } from "@/components/chart-builder/sections/TimeSection";
import {
  useColorByPlan,
  useDrawnSeries,
} from "@/components/chart-builder/sections/useStyleSettings";
import useLocationOptions from "@/components/chart-builder/useLocationOptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/components/ui/utils";
import { getChartCapabilities } from "@/lib/visualization/chartRegistry";
import {
  COMPARISON_LIMIT_MESSAGE,
  MAX_COMPARISONS,
  addComparison,
  availableDimensionValues,
  createComparison,
  expandCrossProduct,
  overlapMetadata,
  resolveLabels,
  updateComparison,
} from "@/lib/visualization/comparisons";
import { buildBarModel } from "@/lib/visualization/models/barModel";
import { buildLineModel } from "@/lib/visualization/models/lineModel";
import {
  OFFICIAL_COMPARISON_COLOR_NAMES,
  comparisonColors,
  officialComparisonColor,
} from "@/lib/visualization/palettes";

// Labels inside a card are narrower than the sidebar's, to make up for its edges.
const CARD_ROW = "grid-cols-[6rem_minmax(0,1fr)]";
const PICKER_ROW =
  "flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-ppic-orange-50/30";
// A menu this long gets a search box.
const SEARCHABLE_COUNT = 7;
const SAME_AS_CHART = "Same as chart";
const AUTOMATIC = "automatic";

// ── Searchable value menu ────────────────────────────────────────────

/** The values themselves: checkboxes when several may be picked, else radios. */
function ValueList({ label, values, selected, multiple, onChange, onDone }) {
  const [query, setQuery] = useState("");
  const filtered = values.filter((value) =>
    String(value).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      {values.length > SEARCHABLE_COUNT ? (
        <SearchField label={`Search ${label.toLowerCase()}`} value={query} onChange={setQuery} />
      ) : null}
      <ChoiceList
        label={label}
        options={filtered}
        selected={selected}
        multiple={multiple}
        onToggle={(value, checked) =>
          onChange(
            checked
              ? [...new Set([...selected, value])]
              : selected.filter((entry) => entry !== value),
          )
        }
        onChoose={(value) => {
          onChange(value);
          onDone?.();
        }}
        className="grid max-h-56 overflow-y-auto"
        rowClassName={PICKER_ROW}
      />
      {!filtered.length ? <FieldNote className="px-2 py-2">No matches.</FieldNote> : null}
    </>
  );
}

/** A labelled dropdown that opens `children(close)`. */
function PickerField({ label, summary, muted = false, children }) {
  const [open, setOpen] = useState(false);
  return (
    <FieldRow label={label} className={CARD_ROW}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            className={cn(TRIGGER_CLASS, muted && "text-muted-foreground")}
          >
            <span className="min-w-0 truncate" title={summary}>
              {summary}
            </span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className={cn(MENU_CLASS, "grid min-w-(--radix-popover-trigger-width) gap-1 p-1.5")}
        >
          {children(() => setOpen(false))}
        </PopoverContent>
      </Popover>
    </FieldRow>
  );
}

function DimensionPicker({ label, values, selected, multiple = false, onChange }) {
  const chosen = asList(selected);
  return (
    <PickerField
      label={label}
      muted={!chosen.length}
      summary={chosen.length ? chosen.join(", ") : `Select ${label.toLowerCase()}`}
    >
      {(close) => (
        <ValueList
          label={label}
          values={values}
          selected={chosen}
          multiple={multiple}
          onChange={onChange}
          onDone={close}
        />
      )}
    </PickerField>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────

function labelMetaFor(schema) {
  return schema.labelMeta || {
    dimensionOrder: ["geography", "Race/Ethnicity", "Sex", "Age Group"],
    omitValues: { "Age Group": ["All Ages"], Sex: ["Both Sexes"], "Race/Ethnicity": ["All"] },
    valueLabels: {
      "Race/Ethnicity": { Hispanic: { default: "Latino", bySex: { Female: "Latina" } } },
      Sex: { Female: "Women", Male: "Men" },
    },
    disambiguateBy: ["geography", "Source", "time"],
  };
}

function aggregateFirst(values, aggregateValues = []) {
  const aggregates = new Set([
    ...aggregateValues,
    ...(values || []).filter((value) => /^(all\b|both\b)/i.test(String(value))),
  ]);
  return [...(values || [])].sort(
    (left, right) => Number(aggregates.has(right)) - Number(aggregates.has(left)),
  );
}

const asList = (value) =>
  Array.isArray(value) ? value : value == null || value === "" ? [] : [value];

/** How many comparisons a multi-select draft stands for: one per combination of its picks. */
function draftCombinations(draft, dimensions) {
  return dimensions.reduce((count, [name]) => count * asList(draft?.[name]).length, 1);
}

function draftIsComplete(draft, dimensions) {
  return dimensions.every(([name]) => {
    const value = draft?.[name];
    return value != null && value !== "" && (!Array.isArray(value) || value.length > 0);
  });
}

/**
 * What a comparison counts, in one line: "Female, all ages, all races". A value
 * that means everyone reads as such rather than as its bare name ("All").
 */
function dimensionSummary(comparison, dimensions, omitValues = {}) {
  const words = dimensions
    .map(([name, field]) => {
      const value = comparison.dimensions?.[name];
      if (value == null || value === "") return null;
      if (!(omitValues[name] || []).includes(value)) return String(value);
      return field.aggregateLabel || String(value).toLowerCase();
    })
    .filter(Boolean)
    .join(", ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Charts that give each comparison one color of its own.
const COLORED_BY_COMPARISON = new Set(["scatter", "bubble", "dotPlot", "pie", "symbolMap"]);

/**
 * The color each comparison has in the chart. A line or bar chart answers from
 * what it drew, where a comparison spread over several places has several colors
 * and so no single one to show, unless Color by gives each comparison a family.
 */
function useComparisonSwatches(config, comparisons, plan) {
  const chartType = config.presentation?.chartType;
  const build = { line: buildLineModel, bar: buildBarModel }[chartType] || null;
  const drawn = useDrawnSeries(chartType, build);
  const appearance = config.presentation?.appearance || {};
  if (COLORED_BY_COMPARISON.has(chartType)) return comparisonColors(comparisons, appearance);
  if (!build) return null;
  if (plan?.value === "comparison" && plan.colors) {
    return Object.fromEntries(plan.groups.map(({ id, family }) => [id, officialComparisonColor(family)]));
  }
  const swatches = {};
  for (const { id } of comparisons) {
    const own = new Set(
      drawn
        .filter((series) => series.comparisonId === id || series.id === id)
        .map(({ color }) => color),
    );
    if (own.size === 1) swatches[id] = [...own][0];
  }
  return Object.keys(swatches).length ? swatches : null;
}

// ── Draft card ───────────────────────────────────────────────────────

const MAP_CHART_TYPES = ["choroplethMap", "symbolMap"];

/**
 * What the shared geography still needs before Create Chart can draw anything,
 * as the short note shown under the disabled button, or null once it is ready.
 * Mirrors the geography rules in questionReadiness.js: map charts may draw
 * every feature at a level, everything else needs at least one location.
 */
function geographyPrompt(geography, chartType) {
  if (!geography?.subset) return "Choose a geographic level first.";
  if (MAP_CHART_TYPES.includes(chartType)) return null;
  return geography.locations?.length ? null : "Choose at least one location first.";
}

function comparisonGeographyLabel(geography) {
  if (typeof geography === "string") return geography;
  return geography?.locations?.length === 1 ? geography.locations[0] : undefined;
}

function ComparisonDraft({
  ariaLabel,
  title,
  dimensions,
  draft,
  multiple = false,
  onChange,
  onCancel,
  action,
  containerRef,
}) {
  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className="grid min-w-0 gap-2 rounded-[10px] border border-dashed border-muted-foreground/50 px-3 py-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-sm font-bold leading-5">{title}</p>
        {onCancel ? (
          <button
            type="button"
            aria-label="Cancel new comparison"
            onClick={onCancel}
            className="flex size-5 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      {dimensions.map(([name, field]) => (
        <DimensionPicker
          key={name}
          label={field.label}
          values={field.values || []}
          selected={draft?.[name]}
          multiple={multiple}
          onChange={(value) => onChange(name, value)}
        />
      ))}
      {action}
    </div>
  );
}

function AddButton({ children, ...props }) {
  return (
    <Button type="button" variant="outline" className="w-full rounded-lg font-normal" {...props}>
      <Plus aria-hidden="true" />
      {children}
    </Button>
  );
}

// ── Comparison card ──────────────────────────────────────────────────

/** The menu entry that drops a comparison's own setting and follows the chart. */
function SameAsChart({ active, onSelect }) {
  return (
    <ChoiceList
      label="Follow the chart"
      options={[SAME_AS_CHART]}
      selected={active ? [SAME_AS_CHART] : []}
      onChoose={onSelect}
      className="border-b pb-1"
      rowClassName={PICKER_ROW}
    />
  );
}

/** One comparison's own places. Mounted only while its menu is open. */
function OwnLocations({ comparison, sharedGeography, schema, onChange }) {
  const geography = comparison.geography || sharedGeography || {};
  const options = useLocationOptions(schema, { subset: geography.subset });
  const levels = Object.keys(schema.subsets || {});
  return (
    <div className="grid gap-2 p-1">
      <SelectField
        id={`comparison-${comparison.id}-geography`}
        label="Level"
        ariaLabel="Geographic level for this comparison"
        className={CARD_ROW}
        value={geography.subset || ""}
        placeholder="Choose a level"
        options={levels.map((subset) => ({ value: subset, label: subset }))}
        onChange={(subset) => {
          const source = schema.subsetSource?.[subset];
          onChange({ geography: { subset, locations: [] }, ...(source ? { source } : {}) });
        }}
      />
      {!geography.subset ? (
        <FieldNote>Select a geographic level to choose locations.</FieldNote>
      ) : options.status === "loading" || options.status === "idle" ? (
        <FieldNote role="status">Loading locations…</FieldNote>
      ) : options.status === "error" ? (
        <FieldNote tone="error">
          We could not load locations for this geographic level.
        </FieldNote>
      ) : (
        <ValueList
          key={geography.subset}
          label="Comparison locations"
          values={options.locations || []}
          selected={geography.locations || []}
          multiple
          onChange={(locations) =>
            onChange({ geography: { subset: geography.subset, locations } })
          }
        />
      )}
    </div>
  );
}

/** The name box shows what is typed while editing; blank returns the usual name. */
function NameField({ comparison, onChange }) {
  const [draft, setDraft] = useState(null);
  const id = `comparison-${comparison.id}-name`;
  return (
    <FieldRow label="Name" htmlFor={id} className={CARD_ROW}>
      <Input
        id={id}
        value={draft ?? comparison.label ?? ""}
        placeholder={comparison.derivedLabel}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          onChange(next && next !== comparison.derivedLabel ? next : null);
        }}
        onBlur={() => setDraft(null)}
        className={INPUT_CLASS}
      />
    </FieldRow>
  );
}

function ComparisonCard({
  comparison,
  index,
  dimensions,
  omitValues,
  swatches,
  automaticColor,
  visible,
  question,
  time,
  schema,
  showColor,
  onChange,
  onVisible,
  onRemove,
}) {
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;
  const bodyId = `comparison-${comparison.id}-settings`;
  const geography = comparison.geography;
  const periods = time?.availablePeriods || [];
  const hasOwnYears = ["range", "snapshot", "twoPeriods", "selectedSnapshots"].includes(time?.contract);

  return (
    <div
      role="group"
      aria-label={`Comparison ${index + 1}`}
      className="grid min-w-0 gap-2 rounded-[10px] border px-3 py-2.5"
    >
      <div className="relative flex min-w-0 items-center gap-2">
        {swatches ? (
          <Swatch color={visible ? swatches[comparison.id] : null} />
        ) : null}
        <div className={cn("min-w-0 flex-1", !visible && "opacity-50")}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((current) => !current)}
            // The ::after layer spreads the click target over the whole header.
            className="block w-full cursor-pointer truncate rounded-md text-left text-sm font-bold leading-5 outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
          >
            {comparison.label}
          </button>
          {!open ? (
            <p className="m-0 truncate text-xs leading-4 text-muted-foreground">
              {dimensionSummary(comparison, dimensions, omitValues)}
            </p>
          ) : null}
        </div>
        <Switch
          aria-label={`Show ${comparison.label}`}
          checked={visible}
          onCheckedChange={(next) => onVisible(next === true)}
          className="relative z-10"
        />
        <Chevron
          aria-hidden="true"
          className="pointer-events-none size-4 shrink-0 text-muted-foreground"
        />
      </div>

      {open ? (
        <div id={bodyId} className="grid min-w-0 gap-2">
          <NameField
            comparison={comparison}
            onChange={(customLabel) => onChange({ customLabel })}
          />
          {dimensions.map(([name, field]) => (
            <DimensionPicker
              key={name}
              label={field.label}
              values={field.values || []}
              selected={comparison.dimensions?.[name]}
              onChange={(value) =>
                onChange({ dimensions: { ...comparison.dimensions, [name]: value } })
              }
            />
          ))}
          {Object.keys(schema.subsets || {}).length ? (
            <PickerField
              label="Locations"
              muted={!geography}
              summary={
                geography ? geography.locations?.join(", ") || geography.subset || "" : SAME_AS_CHART
              }
            >
              {(close) => (
                <>
                  <SameAsChart
                    active={!geography}
                    onSelect={() => {
                      onChange({ geography: null, source: null });
                      close();
                    }}
                  />
                  <OwnLocations
                    comparison={comparison}
                    sharedGeography={question.geography}
                    schema={schema}
                    onChange={onChange}
                  />
                </>
              )}
            </PickerField>
          ) : null}
          {hasOwnYears && periods.length ? (
            <PickerField
              label="Years"
              muted={!comparison.time}
              summary={comparison.time ? periodSummary(comparison.time) : SAME_AS_CHART}
            >
              {(close) => (
                <>
                  <SameAsChart
                    active={!comparison.time}
                    onSelect={() => {
                      onChange({ time: null });
                      close();
                    }}
                  />
                  <div className="grid gap-2 p-1">
                    <PeriodFields
                      contract={time.contract}
                      current={{ ...(comparison.time || question.time), contract: time.contract }}
                      periods={periods}
                      defaultPeriod={time.defaultPeriod}
                      distinct={time.distinctRequired}
                      onChange={(next) => onChange({ time: next })}
                    />
                  </div>
                </>
              )}
            </PickerField>
          ) : null}
          {showColor ? (
            <SelectField
              id={`comparison-${comparison.id}-color`}
              label="Color"
              ariaLabel={`Color for ${comparison.label}`}
              className={CARD_ROW}
              value={comparison.color || AUTOMATIC}
              options={[
                { value: AUTOMATIC, label: "Automatic", color: automaticColor },
                ...OFFICIAL_COMPARISON_COLOR_NAMES.map((name) => ({
                  value: name,
                  label: name,
                  color: officialComparisonColor(name),
                })),
              ].map(({ color, ...option }) => ({
                ...option,
                content: (
                  <span className="flex items-center gap-2">
                    <Swatch color={color} />
                    {option.label}
                  </span>
                ),
              }))}
              onChange={(value) => onChange({ color: value === AUTOMATIC ? null : value })}
            />
          ) : null}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove comparison"
                className="size-7 justify-self-end text-destructive hover:text-destructive"
                onClick={onRemove}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Remove comparison</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
    </div>
  );
}

// ── Group ────────────────────────────────────────────────────────────

export default function ComparisonsSection() {
  const { config, dispatch, schema, editorModel } = useChartConfig();
  const { advanced } = useAdvancedMode();
  const comparisons = config.question?.comparisons || [];
  // Only offer values that carry the chosen outcome(s): a value without the
  // measure would draw an empty series (see `availableFor` on module fields).
  const outcomeKey = (config.question?.outcomes || []).map(({ measureId }) => measureId).join("|");
  const dimensions = useMemo(() => {
    const measureIds = outcomeKey ? outcomeKey.split("|") : [];
    if (schema.comparisonDimensions?.length) {
      return schema.comparisonDimensions.map((dimension) => [
        dimension.id,
        {
          ...schema.fields?.[dimension.id],
          ...dimension,
          values: availableDimensionValues(
            schema,
            dimension.id,
            aggregateFirst(
              dimension.values || schema.fields?.[dimension.id]?.values,
              schema.labelMeta?.omitValues?.[dimension.id],
            ),
            measureIds,
          ),
        },
      ]);
    }
    return Object.entries(schema.fields || {})
      .filter(([, field]) => field.comparisonDimension)
      .map(([name, field]) => [
        name,
        {
          ...field,
          values: aggregateFirst(field.values, schema.labelMeta?.omitValues?.[name]),
        },
      ]);
  }, [schema, outcomeKey]);
  // A module's starter drafts (Projections: Women vs Men) stand in for
  // Add comparison until the reader clicks Create Chart. After that, an emptied
  // list offers Add comparison rather than refilling the starters.
  const [starterDrafts, setStarterDrafts] = useState(() =>
    (schema.comparisonStarters || []).map((starter) => ({ ...starter })),
  );
  const [startersUsed, setStartersUsed] = useState(false);
  const [newDraft, setNewDraft] = useState(null);
  const newDraftRef = useRef(null);
  const draftingNewComparison = newDraft !== null;
  const presentationChoices =
    getChartCapabilities(config.presentation?.chartType)?.comparison?.presentations || [];
  const atLimit = comparisons.length >= MAX_COMPARISONS;
  const resolvedLabels = resolveLabels(
    comparisons.map((entry) => ({
      ...entry,
      geography: comparisonGeographyLabel(entry.geography),
      source: entry.source || config.question.source,
    })),
    { labelMeta: labelMetaFor(schema) },
  );
  const resolved = comparisons.map((entry, index) => ({
    ...entry,
    derivedLabel: resolvedLabels[index].derivedLabel,
    label: resolvedLabels[index].label,
  }));
  const overlap = overlapMetadata(comparisons, {
    dimensionRoles: {
      "Race/Ethnicity": { All: "aggregate", Hispanic: "component", White: "component", Black: "component" },
      Sex: { "Both Sexes": "aggregate", Female: "component", Male: "component" },
      "Age Group": { "All Ages": "aggregate", "0-4": "component", "5-9": "component" },
    },
  });

  const setComparisons = (next) => dispatch({ type: "SET_COMPARISONS", comparisons: next });

  const patchComparison = (id, patch) =>
    setComparisons(updateComparison(comparisons, id, patch).comparisons);
  const colorByPlan = useColorByPlan();
  const swatches = useComparisonSwatches(config, comparisons, colorByPlan);

  useEffect(() => {
    if (!draftingNewComparison) return;
    newDraftRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [draftingNewComparison]);

  // Location-series modules have no comparison editor. The section registry
  // normally keeps this component out of the sidebar; returning nothing here
  // also makes direct/embedded use safe.
  if (!dimensions.length) return null;

  // A draft may hold several values per dimension; it adds
  // one comparison per combination, skipping any the chart already has.
  const draftFits = (draft) =>
    comparisons.length + draftCombinations(draft, dimensions) <= MAX_COMPARISONS;
  const commitDraft = (draft) => {
    if (!draftIsComplete(draft, dimensions) || !draftFits(draft)) return false;
    const selections = Object.fromEntries(dimensions.map(([name]) => [name, asList(draft[name])]));
    const expanded = expandCrossProduct(selections, { existing: comparisons });
    if (expanded.issues.length) return false;
    const added = expanded.comparisons.filter((entry) => !comparisons.includes(entry));
    if (added.length) setComparisons([...comparisons, ...added]);
    return true;
  };
  const addButtonLabel = (draft) => {
    const count = draftCombinations(draft, dimensions);
    return count > 1 ? `Add ${count} comparisons` : "Add comparison";
  };

  const showStarters = !comparisons.length && !startersUsed && starterDrafts.length > 0;
  const geographyNote = geographyPrompt(
    config.question.geography,
    config.presentation?.chartType,
  );
  const startersComplete = starterDrafts.every((draft) => draftIsComplete(draft, dimensions));

  const updateStarterDraft = (index, name, value) =>
    setStarterDrafts((current) =>
      current.map((draft, at) => (at === index ? { ...draft, [name]: value } : draft)),
    );

  const createChart = () => {
    if (!startersComplete || geographyNote) return;
    let next = comparisons;
    for (const draft of starterDrafts) {
      const result = addComparison(next, createComparison({ dimensions: draft }));
      if (result.issues.length) return;
      next = result.comparisons;
    }
    setComparisons(next);
    setStartersUsed(true);
  };

  const updateNewDraft = (name, value) => setNewDraft({ ...(newDraft || {}), [name]: value });
  const addNewDraft = () => {
    if (commitDraft(newDraft)) setNewDraft(null);
  };

  const omitValues = labelMetaFor(schema).omitValues;
  const automaticColors = comparisonColors(
    resolved.map((entry) => ({ ...entry, color: null })),
    config.presentation?.appearance,
  );
  const isVisible = (id) => config.presentation?.comparisonVisibility?.[id] !== false;

  return (
    <SettingGroup label="Comparisons" summary={resolved.map(({ label }) => label).join(", ")}>
      {comparisons.length > 1 && presentationChoices.length > 1 ? (
        <SegmentedField
          label="Show"
          value={config.presentation?.comparisonPresentation || presentationChoices[0]}
          options={presentationChoices.map((value) => ({
            value,
            label: value === "tabs" ? "In tabs" : "Together",
          }))}
          onChange={(value) => dispatch({ type: "SET_COMPARISON_PRESENTATION", value })}
        />
      ) : null}
      {comparisons.length > 1 &&
      presentationChoices.length === 1 &&
      presentationChoices[0] === "tabs" ? (
        <FieldNote>Maps and heatmaps show one comparison per tab.</FieldNote>
      ) : null}

      {showStarters ? (
        <>
          {starterDrafts.map((draft, index) => (
            <ComparisonDraft
              key={index}
              ariaLabel={`Comparison ${index + 1} draft`}
              title={`Comparison ${index + 1}`}
              dimensions={dimensions}
              draft={draft}
              onChange={(name, value) => updateStarterDraft(index, name, value)}
            />
          ))}
          <Button
            type="button"
            className="rounded-lg"
            disabled={!startersComplete || Boolean(geographyNote)}
            aria-describedby={geographyNote ? "comparison-create-chart-note" : undefined}
            onClick={createChart}
          >
            Create Chart
          </Button>
          {geographyNote ? (
            <FieldNote id="comparison-create-chart-note">{geographyNote}</FieldNote>
          ) : null}
        </>
      ) : null}

      {!comparisons.length && !showStarters && !draftingNewComparison ? (
        <FieldNote>Compare groups in one chart. The fields depend on the dataset.</FieldNote>
      ) : null}

      {resolved.map((comparison, index) => (
        <ComparisonCard
          key={comparison.id}
          comparison={comparison}
          index={index}
          dimensions={dimensions}
          omitValues={omitValues}
          swatches={swatches}
          automaticColor={automaticColors[comparison.id]}
          visible={isVisible(comparison.id)}
          question={config.question}
          time={editorModel?.time}
          schema={schema}
          // With Color by, the Colors group picks the families.
          showColor={advanced && !colorByPlan?.colors}
          onChange={(patch) => patchComparison(comparison.id, patch)}
          onVisible={(visible) =>
            dispatch({ type: "SET_COMPARISON_VISIBILITY", comparisonId: comparison.id, visible })
          }
          onRemove={() =>
            setComparisons(comparisons.filter((entry) => entry.id !== comparison.id))
          }
        />
      ))}

      {draftingNewComparison ? (
        <ComparisonDraft
          ariaLabel="New comparison draft"
          title="New comparison"
          dimensions={dimensions}
          draft={newDraft}
          multiple
          onChange={updateNewDraft}
          onCancel={() => setNewDraft(null)}
          containerRef={newDraftRef}
          action={
            <>
              <FieldNote>
                Pick several values to add one comparison for each combination.
              </FieldNote>
              <AddButton
                disabled={!draftIsComplete(newDraft, dimensions) || !draftFits(newDraft)}
                onClick={addNewDraft}
              >
                {addButtonLabel(newDraft)}
              </AddButton>
              {!draftFits(newDraft) ? <FieldNote>{COMPARISON_LIMIT_MESSAGE}</FieldNote> : null}
            </>
          }
        />
      ) : !showStarters ? (
        <AddButton disabled={atLimit} onClick={() => setNewDraft({})}>
          Add comparison
        </AddButton>
      ) : null}

      {atLimit ? <FieldNote>{COMPARISON_LIMIT_MESSAGE}</FieldNote> : null}
      {overlap.length ? (
        <FieldNote>This subgroup is included in the aggregate comparison.</FieldNote>
      ) : null}
    </SettingGroup>
  );
}
