"use client";

/**
 * ChartTypeSection.js — the sidebar's chart type grid.
 *
 * Icon tiles, a small chart drawing over the label (`chartTypeIcons.js`), in a
 * fixed order: four columns for a module, three for a pasted table, which can
 * also draw a forest plot. The order is declared here rather than read from the
 * registry because it is a design decision, not a data one; any registered type
 * missing from the list still appears, appended, so a new chart type is never
 * silently unreachable.
 *
 * A chart family (`CHART_FAMILIES` in the registry) is ONE tile: Scatter
 * stands for the scatter, bubble, and dot plot charts, and Maps for the
 * choropleth and symbol maps. Choosing it opens the first variant this surface
 * can draw, and a control under the grid switches between them. Each variant
 * stays its own chart type, so choosing one dispatches SET_CHART_TYPE exactly as
 * a tile does.
 *
 * A type the schema can never draw has no tile. A type that only this question
 * or table cannot draw has a faded tile, with the reason under the grid.
 *
 * Both editor shells render this one grid, so the tile set, its order, and its
 * availability filtering have a single answer.
 *
 * Props:
 *   None (reads useChartConfig()).
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - lib/visualization/chartRegistry.js (labels, families, and the registered id set)
 *   - The editor model's chartChoices (which types this question can draw, and why not)
 *
 * UI Kit reference:
 *   - Implements the "Chart Type tile" pattern in the Editor Sidebar showcase
 */

import React from "react";

import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { ChartTypeIcon, hasChartTypeIcon } from "@/components/chart-builder/sections/chartTypeIcons";
import { FieldNote, SegmentedControl } from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { cn } from "@/components/ui/utils";
import { isChartTypeAvailable } from "@/lib/visualization/chartAvailability";
import {
  CHART_FAMILIES,
  CHART_TYPE_IDS,
  chartFamilyOf,
  getChartType,
} from "@/lib/visualization/chartRegistry";

// Reading order across the grid. "dumbbell" is Range; "map" is the Maps family's
// tile (choropleth, symbols); "scatter" is the Scatter family's tile (scatter,
// bubble, dot plot).
const TILE_ORDER = [
  "line",
  "bar",
  "dumbbell",
  "map",
  "forest",
  "scatter",
  "pie",
  "heatmap",
  "dataTable",
];

// A tile is too narrow for these registry labels.
const SHORT_LABELS = { forest: "Forest", heatmap: "Heatmap" };
// With nine tiles the labels are shorter still.
const PASTED_TABLE_LABELS = { pie: "Pie", dataTable: "Table" };

/**
 * One tile per chart type, or per family: a family's id stands for all of its
 * variants. A tile is offered when any chart it stands for is available.
 */
function tileFor(id) {
  const family = Object.hasOwn(CHART_FAMILIES, id) ? CHART_FAMILIES[id] : chartFamilyOf(id);
  if (family) {
    return { id: family.id, label: family.label, purpose: family.purpose, ids: family.variants.map((variant) => variant.id), family };
  }
  const chart = getChartType(id);
  return { id, label: chart.label, purpose: chart.purpose, ids: [id], family: null };
}

/**
 * Declared order first, then any registered type the list forgot, filtered by
 * what this schema can actually draw (`isChartTypeAvailable`: registration,
 * the module's `supportedChartTypes`, and whether a map type has any
 * geometry to join to). Without the availability
 * check, a descriptor dropped from `TILE_ORDER` alone would reappear here as a
 * stray appended tile, and a map type would be offered on a module that holds
 * no geometry for it. A family's variants are never appended on their own.
 */
function orderedTiles(schema) {
  const known = new Set(TILE_ORDER);
  const inFamily = (id) => Boolean(chartFamilyOf(id));
  const ids = [...TILE_ORDER, ...CHART_TYPE_IDS.filter((id) => !known.has(id) && !inFamily(id))];
  return ids
    .map((id) => {
      const tile = tileFor(id);
      return { ...tile, ids: tile.ids.filter((chartId) => isChartTypeAvailable(chartId, schema)) };
    })
    .filter((tile) => tile.ids.length > 0);
}

/**
 * The drawing a tile shows: the selected variant's own drawing when the tile
 * is a family standing for it (Maps follows Choropleth / Symbols), else the
 * family's opening variant, else the chart's own.
 */
function iconIdFor(tile, selectedId) {
  if (!tile.family) return tile.id;
  if (tile.ids.includes(selectedId) && hasChartTypeIcon(selectedId)) return selectedId;
  return tile.family.variants[0].id;
}

function ChartTypeTile({ tile, label, iconId, selected, disabled = false, onSelect }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      title={tile.purpose}
      className={cn(
        "flex h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border px-0.5 text-center text-xs leading-4 text-foreground outline-none transition-colors",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
        selected
          ? "border-ppic-brand bg-ppic-orange-50/30 font-bold"
          : "border-border bg-background enabled:hover:border-ppic-brand/50 enabled:hover:bg-muted/60",
      )}
    >
      <ChartTypeIcon id={iconId} className="h-6.75 w-9" />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

// ── Group ────────────────────────────────────────────────────────────

export default function ChartTypeSection() {
  const { config, dispatch, schema, editorModel } = useChartConfig();
  const pasted = Boolean(schema?.inlineOnly);
  const tiles = orderedTiles(schema);
  const choices = new Map((editorModel?.chartChoices || []).map((choice) => [choice.id, choice]));
  // A type the editor model says nothing about is available.
  const choiceOf = (id) => choices.get(id) || { available: true };
  const selectedId = config.presentation?.chartType || config.chartType;
  const selectedTile = tiles.find((tile) => tile.ids.includes(selectedId));
  const select = (id) => dispatch({ type: "SET_CHART_TYPE", chartType: id });
  const isOff = (tile) => tile.ids.every((id) => !choiceOf(id).available);
  const labelOf = (tile) =>
    SHORT_LABELS[tile.id] || (pasted && PASTED_TABLE_LABELS[tile.id]) || tile.label;
  // One line per reason, however many tiles or variants share it.
  const reasonsFor = (ids) => [
    ...new Set(
      ids.filter((id) => !choiceOf(id).available).map((id) => choiceOf(id).reason).filter(Boolean),
    ),
  ];
  const variants = selectedTile?.family
    ? selectedTile.family.variants.filter((variant) => selectedTile.ids.includes(variant.id))
    : [];
  const reasons = reasonsFor([
    ...tiles.filter(isOff).flatMap((tile) => tile.ids),
    ...variants.map((variant) => variant.id),
  ]);

  /** A family tile keeps its current variant, else opens the first one available. */
  const selectTile = (tile) => {
    if (tile.ids.includes(selectedId)) return;
    select(tile.ids.find((id) => choiceOf(id).available) ?? tile.ids[0]);
  };

  return (
    <SettingGroup
      label="Chart type"
      summary={getChartType(selectedId)?.label}
      divider={false}
      className="py-2"
    >
      <div className={cn("grid gap-2", pasted ? "grid-cols-3" : "grid-cols-4")}>
        {tiles.map((tile) => (
          <ChartTypeTile
            key={tile.id}
            tile={tile}
            label={labelOf(tile)}
            iconId={iconIdFor(tile, selectedId)}
            selected={tile.ids.includes(selectedId)}
            disabled={isOff(tile)}
            onSelect={() => selectTile(tile)}
          />
        ))}
      </div>
      {variants.length ? (
        <SegmentedControl
          ariaLabel="Variant"
          value={selectedId}
          options={variants.map((variant) => ({
            value: variant.id,
            label: variant.label,
            disabled: !choiceOf(variant.id).available && variant.id !== selectedId,
          }))}
          onChange={select}
        />
      ) : null}
      {reasons.map((reason) => (
        <FieldNote key={reason}>{reason}</FieldNote>
      ))}
    </SettingGroup>
  );
}
