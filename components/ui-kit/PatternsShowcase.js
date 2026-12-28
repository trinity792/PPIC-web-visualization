"use client";

/**
 * PatternsShowcase.js — chart-editor sidebar, tag, and status-chip patterns.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Static UI Kit examples. The controls are the editor's own, from
 *     components/chart-builder/sections/, so they look and work as they do there.
 *
 * UI Kit reference:
 *   - Documents the "Editor Sidebar" (tabs, setting group, field row, segmented
 *     control, toggle row, number field, slider, search, select all, comparison
 *     card, chart type tile, shade rows, single-select list, and resize handle),
 *     "Tag", and "Status Chip" patterns
 */

import React, { useState } from "react";

import { ChevronDown } from "lucide-react";

import { SidebarResizeHandle } from "@/components/chart-builder/resizableSidebar";
import { ChartTypeIcon } from "@/components/chart-builder/sections/chartTypeIcons";
import { ShadeRows } from "@/components/chart-builder/sections/ColorSection";
import {
  FieldNote,
  NumberField,
  SearchField,
  SegmentedControl,
  SegmentedField,
  SelectAllCheckbox,
  SelectField,
  SliderField,
  Swatch,
  TextField,
  ToggleField,
} from "@/components/chart-builder/sections/controls";
import {
  OptionList,
  SectionHeading,
  SettingGroup,
} from "@/components/chart-builder/sections/primitives";
import { Section } from "@/components/ui-kit/Section";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/components/ui/utils";

import { COLORS } from "@/lib/constants";
import { officialComparisonColor } from "@/lib/visualization/palettes";
import { SHADE_FAMILIES } from "@/lib/visualization/ppicRamps";

const EXAMPLE_WIDTH = 360;

const CHART_TILES = [
  { id: "line", label: "Line", selected: true },
  { id: "bar", label: "Bar" },
  { id: "dumbbell", label: "Range" },
  { id: "choroplethMap", label: "Maps" },
];

const TABS = ["Data", "Style", "Text"];

const LEVELS = ["Regions", "Counties", "State"].map((level) => ({ value: level, label: level }));

const ALIGNMENTS = ["Left", "Center", "Right"].map((side) => ({ value: side, label: side }));

const MEASURES = [
  { label: "Housing units", options: [{ value: "total", label: "Total housing units" }] },
  { label: "Shares", options: [{ value: "vacancy", label: "Vacancy rate" }] },
];

const SHADED_LOCATIONS = ["Bay Area", "Central Coast", "Far North"].map((place) => ({ id: place, label: place }));

const SAVED_VIEWS = [
  { value: "trend", label: "Trends over time" },
  { value: "regions", label: "Compare regions" },
];

const STATUS_CHIPS = [
  { label: "Published", color: COLORS.blue5 },
  { label: "Draft", color: COLORS.gray3 },
  { label: "Updated", color: COLORS.orange3 },
];

/**
 * ======================================================================
 * Showcase Component
 * ======================================================================
 */

export function PatternsShowcase() {
  return (
    <Section
      id="patterns"
      eyebrow="Patterns"
      title="Editor Sidebar & Tags"
      description="The graph editor puts its settings in groups under three tabs. Every row has its label on the left and its control on the right. Tags and status chips reuse the brand and data palettes for at-a-glance categorization."
    >
      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <SidebarExample />

        <div className="rounded-2xl border border-ppic-border bg-white p-6 shadow-[0_4px_4px_rgba(0,0,0,0.08)]">
          <p className="mb-3 font-sans text-[13px] uppercase tracking-[0.16em] text-neutral-700">
            Tags
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-ppic-brand text-white">Housing</Badge>
            <Badge className="bg-ppic-blue-400 text-white">Population</Badge>
            <Badge className="bg-ppic-blue-50 text-ppic-neutral-600">Bay Area</Badge>
            <Badge variant="outline" className="border-ppic-brand text-ppic-brand">
              2013–2026
            </Badge>
            <Badge className="bg-ppic-neutral-100 text-ppic-neutral-600">Statewide</Badge>
          </div>

          <p className="mb-3 mt-7 font-sans text-[13px] uppercase tracking-[0.16em] text-neutral-700">
            Status chips
          </p>
          <div className="flex flex-wrap gap-2">
            {STATUS_CHIPS.map(({ label, color }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full bg-ppic-neutral-50 px-3 py-1 font-sans text-[13px]"
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

/**
 * ======================================================================
 * Sidebar Pattern Sub-components
 * ======================================================================
 */

/** A working sample: its choices change here and nowhere else. */
function SidebarExample() {
  const [values, setValues] = useState({
    width: EXAMPLE_WIDTH,
    level: "Regions",
    query: "",
    measure: "total",
    view: "trend",
    alignment: "Left",
    gridLines: true,
    titleSize: 20,
    markerSize: 9,
    families: { Women: "Orange", Men: "Navy" },
  });
  const set = (key) => (value) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <div className="relative w-full lg:mr-4 lg:w-(--example-width)" style={{ "--example-width": `${values.width}px` }}>
      <div className="overflow-hidden rounded-xl border bg-background shadow-xs">
        <div className="px-4 pt-4">
          <SectionHeading>Editor sidebar</SectionHeading>
        </div>
        <SettingGroup label="Chart type" summary="Line" divider={false}>
          <div className="grid grid-cols-4 gap-2">
            {CHART_TILES.map((tile) => (
              <ChartTypeTile key={tile.id} {...tile} />
            ))}
          </div>
        </SettingGroup>

        {/* The selected tab carries the brand rule. */}
        <div className="flex border-b px-4 text-center text-sm">
          {TABS.map((tab, index) => (
            <span
              key={tab}
              className={cn(
                "-mb-px flex-1 border-b-2 py-2",
                index === 0
                  ? "border-ppic-brand font-bold"
                  : "border-transparent text-muted-foreground",
              )}
            >
              {tab}
            </span>
          ))}
        </div>

        <SettingGroup label="Measure" summary="Total housing units">
          <SelectField
            id="ui-kit-measure"
            label="Outcome"
            value={values.measure}
            groups={MEASURES}
            onChange={set("measure")}
          />
        </SettingGroup>

        <SettingGroup label="Comparisons" summary="Women">
          <ComparisonCard color={officialComparisonColor("Orange")} name="Women" detail="Female, all ages, all races" />
        </SettingGroup>

        <SettingGroup
          label="Locations"
          summary="4 regions"
          actions={
            <SelectAllCheckbox
              checked="indeterminate"
              onChange={() => {}}
              ariaLabel="Select all 9 example locations"
              label="4 of 9"
            />
          }
        >
          <SegmentedControl
            ariaLabel="Example geographic level"
            value={values.level}
            options={LEVELS}
            onChange={set("level")}
          />
          <SearchField label="Search regions" value={values.query} onChange={set("query")} />
        </SettingGroup>

        <SettingGroup label="Style rows" summary="Left">
          <SegmentedField
            label="Alignment"
            value={values.alignment}
            options={ALIGNMENTS}
            onChange={set("alignment")}
          />
          <ToggleField label="Grid lines" checked={values.gridLines} onChange={set("gridLines")} />
          <NumberField
            id="ui-kit-title-size"
            label="Title size"
            value={values.titleSize}
            min={8}
            max={40}
            integer
            onChange={set("titleSize")}
          />
          <SliderField
            label="Marker size"
            min={6}
            max={20}
            step={1}
            value={values.markerSize}
            display={`${values.markerSize} px`}
            onChange={set("markerSize")}
          />
          <TextField
            id="ui-kit-line-label"
            label="Line label"
            value={values.lineLabel}
            placeholder="Optional"
            onChange={set("lineLabel")}
          />
          <FieldNote>A note explains a choice or says why a control is off.</FieldNote>
        </SettingGroup>

        <SettingGroup label="Colors" summary="By comparison">
          <FieldNote>Each comparison gets a color. Shades of it show the locations.</FieldNote>
          <ShadeRows
            plan={{
              shades: SHADED_LOCATIONS,
              groups: Object.entries(values.families).map(([name, family]) => ({
                id: name,
                label: name,
                family,
                colors: SHADE_FAMILIES.find((entry) => entry.name === family).shades[SHADED_LOCATIONS.length],
              })),
            }}
            onFamily={(name, family) => set("families")({ ...values.families, [name]: family })}
          />
        </SettingGroup>

        {/* A closed group shows its current value beside its name. */}
        <SettingGroup label="Years" summary="2014–2024" defaultOpen={false}>
          <FieldNote>The settings appear here.</FieldNote>
        </SettingGroup>

        <SettingGroup label="Presets" divider={false}>
          <OptionList
            ariaLabel="Example presets"
            value={values.view}
            options={SAVED_VIEWS}
            onChange={set("view")}
          />
        </SettingGroup>
      </div>
      {/* Drag it, or focus it and press the left and right arrow keys. */}
      <SidebarResizeHandle
        width={values.width}
        onWidth={(next) => set("width")(Math.min(440, Math.max(300, next)))}
      />
    </div>
  );
}

/** Mirrors the tile in components/chart-builder/sections/ChartTypeSection.js. */
function ChartTypeTile({ id, label, selected }) {
  return (
    <span
      className={cn(
        "flex h-16 min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border px-0.5 text-center text-xs leading-4",
        selected ? "border-ppic-brand bg-ppic-orange-50/30 font-bold" : "border-border bg-background",
      )}
    >
      <ChartTypeIcon id={id} className="h-6.75 w-9" />
      <span className="max-w-full truncate">{label}</span>
    </span>
  );
}

/** Mirrors a closed card in components/chart-builder/sections/ComparisonsSection.js. */
function ComparisonCard({ color, name, detail }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-[10px] border px-3 py-2.5">
      <Swatch color={color} />
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-bold leading-5">{name}</p>
        <p className="m-0 truncate text-xs leading-4 text-muted-foreground">{detail}</p>
      </div>
      <Switch aria-label={`Show ${name}`} defaultChecked />
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </div>
  );
}
