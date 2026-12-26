"use client";

/**
 * TimeSection.js — the Data tab's Years group: which period or periods the
 * chart shows, asked the way its chart type needs them.
 *
 * Exports:
 *   default               — the group
 *   PeriodFields          — the controls alone, reused for one comparison's years
 *   periodSummary(time)   — the chosen period in a few words
 *
 * PeriodFields props:
 *   contract      {string}   — "range" | "snapshot" | "twoPeriods" | "selectedSnapshots"
 *   current       {Object}   — the saved time
 *   periods       {Array}    — every period the data has
 *   defaultPeriod            — the period a snapshot opens on
 *   minimumPeriod            — earliest period a range may start at
 *   distinct      {boolean}  — the two periods must differ
 *   onChange      {(time) => void}
 *
 * Data sources:
 *   - Chart configuration and the editor model's `time` from ChartConfigProvider
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the range slider, select,
 *     and searchable list patterns
 */

import React, { useEffect, useState } from "react";

import { ChevronDown } from "lucide-react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import ChoiceList from "@/components/chart-builder/sections/ChoiceList";
import {
  FieldNote,
  FieldRow,
  MENU_CLASS,
  SearchField,
  SelectField,
  TRIGGER_CLASS,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/components/ui/utils";

// ── Helpers ──────────────────────────────────────────────────────────

function joinYears(years) {
  if (years.length < 2) return String(years[0] ?? "");
  if (years.length === 2) return `${years[0]} and ${years[1]}`;
  return `${years.slice(0, -1).join(", ")}, and ${years.at(-1)}`;
}

function closestPeriod(periods, value) {
  return periods.reduce(
    (closest, period) =>
      Math.abs(Number(period) - value) < Math.abs(Number(closest) - value)
        ? period
        : closest,
    periods[0],
  );
}

/** The chosen period in a few words, for a collapsed header or a menu. */
export function periodSummary(time, defaultPeriod) {
  if (time?.contract === "range" || time?.contract === "twoPeriods") {
    if (time.startYear == null || time.endYear == null) return "";
    if (time.contract === "twoPeriods") return `${time.startYear} and ${time.endYear}`;
    return time.startYear === time.endYear
      ? String(time.startYear)
      : `${time.startYear}–${time.endYear}`;
  }
  if (time?.contract === "selectedSnapshots") return (time.years || []).join(", ");
  const year = time?.year ?? defaultPeriod;
  return year == null ? "" : String(year);
}

// ── One year ─────────────────────────────────────────────────────────

/**
 * One year from a list. Periods keep their own type: a numeric year is saved as
 * a number, not as the dropdown's string value.
 */
function YearSelect({ label, value, periods, disabledPeriod, onChange }) {
  return (
    <SelectField
      id={`time-${label.toLowerCase().replace(/\s+/g, "-")}`}
      label={label}
      value={value == null ? "" : String(value)}
      placeholder="Select a year"
      options={periods.map((period) => ({
        value: String(period),
        label: String(period),
        disabled: period === disabledPeriod,
      }))}
      onChange={(next) => onChange(periods.find((period) => String(period) === next) ?? next)}
    />
  );
}

// ── Range slider ─────────────────────────────────────────────────────

// Half the 12px dot. A slider keeps its dots inside the track, so each one sits
// this far in at either end and centered in the middle.
const DOT_RADIUS = 6;

// Two year labels closer than this share of the track would touch, so they join
// into one ("2019–2021").
const JOINED_LABEL_SHARE = 0.2;

/** A year under its dot, kept inside the ends of the track. */
function YearMark({ percent, active, children }) {
  const center = `calc(${percent}% + ${DOT_RADIUS * (1 - percent / 50)}px)`;
  return (
    <span
      className={cn(
        "absolute top-0 -translate-x-1/2 whitespace-nowrap",
        active && "font-bold",
      )}
      style={{ left: center }}
    >
      {children}
    </span>
  );
}

function RangePeriodSlider({ current, periods, minimumPeriod, onChange }) {
  const minimumIndex = periods.findIndex(
    (period) => String(period) === String(minimumPeriod),
  );
  const rangePeriods = minimumIndex >= 0 ? periods.slice(minimumIndex) : periods;
  const numeric = periods.length > 1 && periods.every((period) => Number.isFinite(Number(period)));
  const min = numeric ? Number(rangePeriods[0]) : null;
  const max = numeric ? Number(periods.at(-1)) : null;
  const start = numeric ? Number(current.startYear ?? min) : null;
  const end = numeric ? Number(current.endYear ?? max) : null;
  const [value, setValue] = useState([start, end]);
  // Which dot is being dragged, so its year can be bold; null at rest.
  const [dragged, setDragged] = useState(null);

  useEffect(() => {
    setValue([start, end]);
  }, [start, end]);

  if (!numeric) {
    return (
      <>
        <YearSelect
          label="Start year"
          value={current.startYear}
          periods={rangePeriods}
          onChange={(startYear) => onChange({ ...current, contract: "range", startYear })}
        />
        <YearSelect
          label="End year"
          value={current.endYear}
          periods={rangePeriods}
          onChange={(endYear) => onChange({ ...current, contract: "range", endYear })}
        />
      </>
    );
  }

  const years = value.map((year) => closestPeriod(rangePeriods, year));
  const share = (year) => (max > min ? (year - min) / (max - min) : 0);
  const [from, to] = value.map(share);
  const joined = to - from < JOINED_LABEL_SHARE;

  return (
    <div className="grid gap-1 px-3.5 pt-1">
      <Slider
        min={min}
        max={max}
        step={1}
        value={value}
        onValueChange={(next) => {
          setDragged(next[0] !== value[0] ? 0 : 1);
          setValue(next);
        }}
        onValueCommit={(next) => {
          setDragged(null);
          const [startYear, endYear] = next.map((year) => closestPeriod(rangePeriods, year));
          onChange({ ...current, contract: "range", startYear, endYear });
        }}
        thumbLabels={["Start year", "End year"]}
        className={cn(
          "py-1",
          "[&_[data-slot=slider-track]]:h-2.5!",
          "[&_[data-slot=slider-range]]:bg-ppic-orange-300",
          "[&_[data-slot=slider-thumb]]:size-3",
          "[&_[data-slot=slider-thumb]]:border-ppic-orange-300",
        )}
      />
      <div className="relative h-4 text-xs leading-4">
        {joined ? (
          // Held in from the ends so the longer label stays on the panel.
          <YearMark
            percent={Math.min(92, Math.max(8, ((from + to) / 2) * 100))}
            active={dragged != null}
          >
            {years[0] === years[1] ? years[0] : `${years[0]}–${years[1]}`}
          </YearMark>
        ) : (
          <>
            <YearMark percent={from * 100} active={dragged === 0}>{years[0]}</YearMark>
            <YearMark percent={to * 100} active={dragged === 1}>{years[1]}</YearMark>
          </>
        )}
      </div>
    </div>
  );
}

// ── Searchable year menu ─────────────────────────────────────────────

function PeriodMenu({ periods, selected, multiple = false, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const label = multiple ? "Years" : "Year";
  const filtered = periods.filter((period) => String(period).includes(query.trim()));
  // The chosen years themselves, truncated when long.
  const summary = selected.join(", ");

  function select(period, checked) {
    if (!multiple) {
      if (checked) onChange([period]);
      setOpen(false);
      setQuery("");
      return;
    }
    const next = checked
      ? [...new Set([...selected, period])]
      : selected.filter((entry) => entry !== period);
    onChange(next.sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })));
  }

  return (
    <FieldRow label={label}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            className={TRIGGER_CLASS}
          >
            <span className="min-w-0 truncate" title={multiple && summary ? summary : undefined}>
              {summary || (multiple ? "Select years" : "Select a year")}
            </span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className={cn(MENU_CLASS, "grid w-(--radix-popover-trigger-width) gap-1 p-1.5")}
        >
          <SearchField label="Find a year" value={query} onChange={setQuery} />
          {/* Checkboxes only when several years may be picked; one year is a radio list. */}
          <ChoiceList
            label={label}
            options={filtered}
            selected={selected}
            multiple={multiple}
            onToggle={select}
            onChoose={(period) => select(period, true)}
            itemLabel={(choice) => `Select ${choice.label}`}
            className="grid max-h-64 overflow-y-auto"
            rowClassName="flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-ppic-orange-50/30"
          />
          {!filtered.length ? (
            <FieldNote className="px-2 py-2">No years match “{query.trim()}”.</FieldNote>
          ) : null}
          {multiple && selected.length ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full font-normal"
              onClick={() => onChange([])}
            >
              Clear years
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>
    </FieldRow>
  );
}

// ── The controls for one time setting ────────────────────────────────

export function PeriodFields({
  contract,
  current,
  periods,
  defaultPeriod,
  minimumPeriod,
  distinct = false,
  onChange,
}) {
  if (contract === "range") {
    return (
      <RangePeriodSlider
        current={current}
        periods={periods}
        minimumPeriod={minimumPeriod}
        onChange={onChange}
      />
    );
  }
  if (contract === "snapshot") {
    // With no list to pick from (RHNA Progress), the service resolves the
    // snapshot to the latest row itself, so say so rather than offer an empty
    // picker.
    if (!periods.length) return <FieldNote>Shows the latest available snapshot.</FieldNote>;
    return (
      <PeriodMenu
        periods={periods}
        selected={[current.year ?? defaultPeriod].filter((period) => period != null)}
        onChange={([year]) => onChange({ contract: "snapshot", year })}
      />
    );
  }
  if (contract === "twoPeriods") {
    return (
      <>
        <YearSelect
          label="First year"
          value={current.startYear}
          periods={periods}
          disabledPeriod={distinct ? current.endYear : undefined}
          onChange={(startYear) => onChange({ ...current, startYear })}
        />
        <YearSelect
          label="Second year"
          value={current.endYear}
          periods={periods}
          disabledPeriod={distinct ? current.startYear : undefined}
          onChange={(endYear) => onChange({ ...current, endYear })}
        />
      </>
    );
  }
  if (contract === "selectedSnapshots") {
    return (
      <PeriodMenu
        periods={periods}
        selected={current.years || []}
        multiple
        onChange={(years) => onChange({ ...current, years })}
      />
    );
  }
  return null;
}

// ── Group ────────────────────────────────────────────────────────────

const YEAR_DISPLAY_CHOICES = Object.freeze([
  { value: "tabs", label: "Show each year in tabs" },
  { value: "average", label: "Show the average of selected years" },
]);

export default function TimeSection() {
  const { config, dispatch, editorModel } = useChartConfig();
  const { advanced } = useAdvancedMode();
  const capability = editorModel?.time || {};
  const { contract } = capability;
  const current = config.question?.time || {};
  const periods = capability.availablePeriods || [];
  const calculation = config.question?.calculation;

  if (contract === "none") return null;
  const empty =
    (contract === "selectedSnapshots" && !(current.years || []).length) ||
    (["range", "twoPeriods"].includes(contract) &&
      (current.startYear == null || current.endYear == null));
  const year = current.year ?? capability.defaultPeriod;
  const averaged = calculation?.id === "averageSelectedYears";
  const displayChoices = YEAR_DISPLAY_CHOICES.filter(({ value }) =>
    (capability.displayModes || []).includes(value),
  );

  return (
    <SettingGroup
      label="Years"
      summary={periodSummary({ ...current, contract }, capability.defaultPeriod)}
    >
      {empty ? <FieldNote>Select years to show this chart.</FieldNote> : null}

      <PeriodFields
        contract={contract}
        current={current}
        periods={periods}
        defaultPeriod={capability.defaultPeriod}
        minimumPeriod={calculation?.id === "indexed" ? calculation.params?.baseYear : null}
        distinct={capability.distinctRequired}
        onChange={(time) => dispatch({ type: "SET_TIME", time })}
      />

      {advanced &&
      contract === "snapshot" &&
      periods.length &&
      (capability.reportingPeriods || []).includes(year) ? (
        <FieldNote>Reporting year</FieldNote>
      ) : null}

      {contract === "selectedSnapshots" && (current.years || []).length > 1 && displayChoices.length ? (
        <ChoiceList
          label="Year display"
          options={displayChoices}
          selected={[averaged ? "average" : "tabs"]}
          rowClassName="flex h-7 cursor-pointer items-center gap-2 text-sm"
          onChoose={(value) =>
            dispatch({
              type: "SET_CALCULATION",
              calculation:
                value === "average"
                  ? { id: "averageSelectedYears", params: { years: current.years } }
                  : { id: "actual", params: {} },
            })
          }
        />
      ) : null}
      {advanced && averaged ? (
        <FieldNote>
          Average of {joinYears(calculation.params?.years || current.years || [])}.
        </FieldNote>
      ) : null}
    </SettingGroup>
  );
}
