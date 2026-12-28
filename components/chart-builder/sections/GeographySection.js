"use client";

/**
 * GeographySection.js — the Data tab's Locations group: the geographic level,
 * which places to draw, and how they are ordered and ranked.
 *
 * Ordering is here only for chart types whose categories *are* places; for the
 * others, the Categories group owns the arrangement (`CategoriesSection`). A
 * place row has one inclusion control: its checkbox. On a line chart the row
 * also shows the color its line has.
 *
 * Selection writes the first-class `filters.locations` array. V3 line charts
 * treat an empty selection as unfinished authoring state; level-wide maps and
 * ranked views treat it as every place.
 *
 * Exports:
 *   default                       — the group
 *   hasGeographicSubsets(config, schema) — whether the schema offers any level
 *   hasPlaceRows(chartType)       — whether this group owns the chart's rows
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - components/chart-builder/useLocationOptions.js (GET ?view=locations)
 *   - The line colors, from the loaded preview
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the segmented control,
 *     select, search, and list row patterns
 */

import React, { useMemo, useState } from "react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import {
  CategoryList,
  RankingControls,
  orderedCategories,
} from "@/components/chart-builder/sections/categoryControls";
import {
  FieldNote,
  SearchField,
  SegmentedControl,
  SelectAllCheckbox,
  SelectField,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import {
  useColorByPlan,
  useDrawnSeries,
  useLoadedResult,
} from "@/components/chart-builder/sections/useStyleSettings";
import useLocationOptions from "@/components/chart-builder/useLocationOptions";
import {
  geometrySubsetsFor,
  requiresGeometry,
} from "@/lib/visualization/chartAvailability";
import { getChartType } from "@/lib/visualization/chartRegistry";
import { availableSubsets } from "@/lib/visualization/comparisons";
import { buildLineModel } from "@/lib/visualization/models/lineModel";
import { officialComparisonColor } from "@/lib/visualization/palettes";
import { readOutcomes } from "@/lib/visualization/questionSpec";

// A list this short shows in full; a longer one shows this many rows, then
// "Show more".
const FULL_LIST_COUNT = 9;
const COLLAPSED_LOCATION_COUNT = 7;

// Levels fit in one row of segments up to this many, each this short; more or
// longer ones get a dropdown.
const MAX_LEVEL_SEGMENTS = 4;
const MAX_LEVEL_SEGMENT_LENGTH = 13;

/**
 * Chart types whose categories are the places themselves, so ordering and
 * ranking belong in this section rather than in Categories. A
 * range chart, dot plot, or module heatmap has places as its rows, so dragging
 * locations sets the row order. A diverging bar is a `bar` variant and needs no
 * entry of its own.
 */
const PLACE_CATEGORY_CHART_TYPES = new Set(["line", "bar", "dumbbell", "dotPlot", "heatmap"]);

// Charts whose marks are places but have no order to drag: Ranked values still
// applies, and the Categories group would only repeat the place list.
const PLACE_RANKING_ONLY_CHART_TYPES = new Set([
  "scatter",
  "bubble",
  "choroplethMap",
  "symbolMap",
  "dataTable",
]);

/** Whether the Locations group owns this chart's rows (else Categories does). */
export function hasPlaceRows(chartType) {
  return (
    PLACE_CATEGORY_CHART_TYPES.has(chartType) || PLACE_RANKING_ONLY_CHART_TYPES.has(chartType)
  );
}

/** Whether a schema offers any geography at all (bring-your-own-data does not). */
export function hasGeographicSubsets(config, schema) {
  return Object.keys(schema?.subsets || {}).length > 0;
}

/** The selected places in a few words, for the collapsed header. */
function locationSummary({ level, selected, total }) {
  if (!level || !selected.length) return "";
  if (selected.length === 1) return selected[0];
  // "Regions" reads as "3 regions"; a combined level has no such noun.
  const noun = /^\w+$/.test(level) ? level.toLowerCase() : "places";
  return selected.length === total ? `All ${total} ${noun}` : `${selected.length} ${noun}`;
}

/** The color of each place's line, when every place has exactly one line or color family. */
function useLineColors(enabled) {
  const series = useDrawnSeries("line", enabled ? buildLineModel : null);
  const observations = useLoadedResult()?.observations;
  const plan = useColorByPlan();
  return useMemo(() => {
    if (!enabled) return undefined;
    if (plan?.value === "location" && plan.colors) {
      return Object.fromEntries(plan.groups.map(({ label, family }) => [label, officialComparisonColor(family)]));
    }
    const names = new Map(
      (observations || []).map((row) => [String(row.geographyId ?? row.geographyLabel), row.geographyLabel]),
    );
    const colors = {};
    for (const { geographyId, color } of series) {
      const name = names.get(String(geographyId));
      // Several comparisons give one place several lines, so no single color.
      if (!name || name in colors) return undefined;
      colors[name] = color;
    }
    return Object.keys(colors).length ? colors : undefined;
  }, [enabled, series, observations, plan]);
}

export default function GeographySection() {
  const { config: storedConfig, dispatch, schema } = useChartConfig();
  const v3 = storedConfig.version === 3;
  const ranking = storedConfig.question?.calculation?.params?.ranking;
  const outcomes = readOutcomes(storedConfig.question);
  const roleLabels = { y: "Vertical axis", ...Object.fromEntries((getChartType(storedConfig.presentation?.chartType)?.additionalOutcomeRoles || []).map(({ role, label }) => [role, label])) };
  const config = v3
    ? {
        ...storedConfig,
        chartType: storedConfig.presentation?.chartType,
        filters: {
          subset: storedConfig.question?.geography?.subset,
          locations: storedConfig.question?.geography?.locations || [],
          source: storedConfig.question?.source,
          topN: ranking?.n,
        },
        appearance: {
          ...(storedConfig.presentation?.appearance || {}),
          sort: ranking?.direction === "bottom" ? "ascending" : "value",
        },
      }
    : storedConfig;
  const options = useLocationOptions(schema, config.filters);
  // Read before the early return: hook order cannot depend on the schema.
  const { advanced } = useAdvancedMode();
  // The level a reader pressed Clear on while a map showed every place: the
  // list shows nothing checked until they check a place (see `selected`).
  const [clearedLevel, setClearedLevel] = useState(null);
  const [search, setSearch] = useState({ level: null, query: "" });
  const lineColors = useLineColors(v3 && config.chartType === "line");

  if (!hasGeographicSubsets(config, schema)) return null;

  // A map-shaped chart can only draw the geometry we hold (a symbol map's
  // points are derived from the same polygons a choropleth draws), so it is
  // limited to the levels that have one rather than offered levels that would
  // render blank. The store moves the chart onto one of them on the chart-type
  // switch itself (`withGeometrySubset`); this only keeps the select from
  // offering the rest.
  //
  // Levels that don't carry the chosen outcome are not offered either (a module
  // measure's `availableFor["Geographic Level"]`; Zillow payments have no
  // county series). The store clears a level the outcome does not have.
  const outcomeIds = outcomes.map(({ measureId }) => measureId).filter(Boolean);
  const geometrySubsets = geometrySubsetsFor(schema, outcomeIds);
  const allSubsets = availableSubsets(schema, outcomeIds);
  const subsets =
    requiresGeometry(config.chartType) && geometrySubsets.length
      ? allSubsets.filter((subset) => geometrySubsets.includes(subset))
      : allSubsets;

  const reorderable = PLACE_CATEGORY_CHART_TYPES.has(config.chartType);
  // A map with no places picked draws every place of its level, so the list
  // shows every place checked. Checking them all again is
  // stored as the empty list, so the map goes back to the whole level (the
  // whole state, with "Not in dataset" hovers) rather than a list that merely
  // names every place. Clear can't be stored as "no places" on a map (the empty
  // list already means "all"), so it unchecks the list until the next check.
  const isMap = requiresGeometry(config.chartType);
  const stored = config.filters?.locations || [];
  const level = config.filters?.subset || null;
  const clearedHere = isMap && !stored.length && clearedLevel === level;
  const wholeLevel = isMap && !stored.length && !clearedHere;
  const selected = wholeLevel ? options.locations : stored;
  const names = reorderable
    ? orderedCategories(options.locations, config.appearance?.categoryOrder)
    : options.locations;

  // The search belongs to the level it was typed against: "Fresno" searched in
  // counties must not silently filter a fresh list of regions.
  const query = search.level === level ? search.query : "";
  const needle = query.trim().toLowerCase();
  const filtered = needle ? names.filter((name) => name.toLowerCase().includes(needle)) : names;
  const ready = options.status === "ready" && Boolean(level) && names.length > 0;

  function setSubset(value) {
    if (v3) {
      dispatch({
        type: "SET_GEOGRAPHY",
        geography: { ...storedConfig.question.geography, subset: value, locations: [] },
      });
    } else {
      dispatch({ type: "SET_FILTER", key: "subset", value });
    }
    // Place names do not survive a level change (a county is not a region), so
    // an explicit selection is cleared rather than silently filtering nothing.
    // The implied `category` binding is not touched here: a level
    // change alters which rows a chart draws, not which column names them.
    if (!v3) dispatch({ type: "SET_FILTER", key: "locations", value: [] });
    const forcedSource = schema.subsetSource?.[value];
    if (forcedSource && schema.sources?.includes(forcedSource)) {
      dispatch(v3
        ? { type: "SET_SOURCE", source: forcedSource }
        : { type: "SET_FILTER", key: "source", value: forcedSource });
    } else if (value === "States" && schema.sources?.includes("Census")) {
      dispatch(v3
        ? { type: "SET_SOURCE", source: "Census" }
        : { type: "SET_FILTER", key: "source", value: "Census" });
    }
  }

  /** Store a place selection; on a map, every place stores as the whole level. */
  function commitLocations(next) {
    const all = options.locations || [];
    const everyPlace = isMap && all.length > 0 && all.every((name) => next.includes(name));
    const value = everyPlace ? [] : next;
    setClearedLevel(isMap && !next.length ? level : null);
    dispatch(v3
      ? {
          type: "SET_GEOGRAPHY",
          geography: { ...storedConfig.question.geography, locations: value },
        }
      : { type: "SET_FILTER", key: "locations", value });
  }

  function toggleLocation(name, checked) {
    commitLocations(
      checked ? [...selected, name] : selected.filter((item) => item !== name),
    );
  }

  /**
   * Add or remove a whole batch at once (Select all / Clear). Works on the
   * batch it is given rather than on every location, so with a search active it
   * means "all of these matches" — which is what a control sitting directly
   * above a filtered list has to mean.
   */
  function selectMany(batch, checked) {
    const next = new Set(selected);
    for (const name of batch) {
      if (checked) next.add(name);
      else next.delete(name);
    }
    commitLocations([...next]);
  }

  const segmented =
    subsets.length <= MAX_LEVEL_SEGMENTS &&
    subsets.every((subset) => subset.length <= MAX_LEVEL_SEGMENT_LENGTH);
  const levelOptions = subsets.map((subset) => ({ value: subset, label: subset }));

  return (
    <SettingGroup
      label="Locations"
      summary={locationSummary({ level, selected, total: options.locations?.length })}
      actions={
        ready ? (
          <SelectionActions
            batch={filtered}
            searching={needle !== ""}
            selected={selected}
            onSelectMany={selectMany}
          />
        ) : null
      }
    >
      {segmented ? (
        <SegmentedControl
          ariaLabel="Geographic level"
          value={level || ""}
          options={levelOptions}
          onChange={setSubset}
        />
      ) : (
        <SelectField
          id="geography-level"
          label="Level"
          ariaLabel="Geographic level"
          value={level || ""}
          placeholder="Choose a level"
          options={levelOptions}
          onChange={setSubset}
        />
      )}

      {level ? (
        <LocationPicker
          status={options.status}
          level={level}
          otherLevels={subsets.filter((subset) => subset !== level)}
          names={names}
          filtered={filtered}
          query={query}
          onQuery={(next) => setSearch({ level, query: next })}
          selected={selected}
          reorderable={reorderable}
          colors={lineColors}
          onSelect={toggleLocation}
          onReorder={(value) =>
            dispatch({ type: "SET_APPEARANCE", key: "categoryOrder", value })
          }
        />
      ) : (
        <FieldNote>Select a geographic level to choose locations.</FieldNote>
      )}

      {level && clearedHere ? (
        <FieldNote>Until you check places, the map shows every place.</FieldNote>
      ) : null}

      {level && hasPlaceRows(config.chartType) ? (
        <>
          <RankingControls
            idPrefix="geography-ranking"
            enabled={v3 ? Boolean(ranking) : config.filters?.topN != null}
            topN={config.filters?.topN ?? 20}
            sort={config.appearance?.sort || "value"}
            onChange={({ topN, sort }) =>
              dispatch({
                type: "SET_RANKING",
                topN,
                sort,
                ...(ranking?.role ? { role: ranking.role } : {}),
              })
            }
          />
          {advanced && ranking && outcomes.length > 1 ? (
            <SelectField
              id="geography-rank-by"
              label="Rank by"
              value={ranking.role || "y"}
              options={outcomes.map(({ role }) => ({ value: role, label: roleLabels[role] || role }))}
              onChange={(role) =>
                dispatch({ type: "SET_RANKING", role, topN: ranking.n, sort: config.appearance.sort })
              }
            />
          ) : null}
        </>
      ) : null}
    </SettingGroup>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/**
 * Select all and Clear, in the group's header. Select all works on `batch`, the
 * places a search leaves in the list, and its label says so. Clear removes the
 * whole selection, not just the matches; otherwise places would stay selected
 * that the reader cannot see to uncheck.
 */
function SelectionActions({ batch, searching, selected, onSelectMany }) {
  const chosen = new Set(selected);
  const count = batch.filter((name) => chosen.has(name)).length;
  const every = batch.length > 0 && count === batch.length;
  const label = searching
    ? `All matching (${batch.length})`
    : count > 0 && !every
      ? `${count} of ${batch.length}`
      : `All (${batch.length})`;
  return (
    <>
      {batch.length ? (
        <SelectAllCheckbox
          ariaLabel={
            searching
              ? `Select all ${batch.length} matching locations`
              : `Select all ${batch.length} locations`
          }
          label={label}
          checked={every ? true : count > 0 ? "indeterminate" : false}
          onChange={(checked) => onSelectMany(batch, checked)}
        />
      ) : null}
      {selected.length ? (
        <button
          type="button"
          aria-label="Clear locations"
          onClick={() => onSelectMany(selected, false)}
          className="cursor-pointer rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Clear
        </button>
      ) : null}
    </>
  );
}

/** "Try Counties, Cities, or State.", or nothing when there is no other level. */
function levelHint(levels) {
  if (!levels.length) return "";
  const names =
    levels.length > 2
      ? `${levels.slice(0, -1).join(", ")}, or ${levels.at(-1)}`
      : levels.join(" or ");
  return ` Try ${names}.`;
}

/**
 * The place list: a search box and the rows themselves.
 *
 * Every async state is named rather than collapsed into an empty list, because a
 * blank list and a failed request must not look alike.
 */
function LocationPicker({
  status,
  level,
  otherLevels,
  names,
  filtered,
  query,
  onQuery,
  selected,
  reorderable,
  colors,
  onSelect,
  onReorder,
}) {
  const searching = query.trim() !== "";
  const noun = /^\w+$/.test(level) ? level.toLowerCase() : "locations";

  if (status === "loading" || status === "idle") {
    return <FieldNote role="status">Loading locations…</FieldNote>;
  }
  if (status === "error") {
    return (
      <FieldNote tone="error">
        We could not load locations for this geographic level. Try refreshing, or
        pick a different level.
      </FieldNote>
    );
  }
  if (!names.length) {
    return <FieldNote>No locations available for this geographic level.</FieldNote>;
  }

  return (
    <>
      {/* Search only earns its space once the list is long enough to need it. */}
      {names.length > COLLAPSED_LOCATION_COUNT ? (
        <SearchField label="Search locations" value={query} onChange={onQuery} />
      ) : null}
      {filtered.length ? (
        <CategoryList
          // Keyed on the level and query so an expanded list collapses again:
          // staying open from an earlier search would hide the new match count.
          key={`${level}|${query}`}
          names={filtered}
          collapsed={
            filtered.length <= FULL_LIST_COUNT ? filtered.length : COLLAPSED_LOCATION_COUNT
          }
          selectable
          selected={selected}
          onSelect={onSelect}
          // Reordering a filtered list would write an order covering only the
          // matches, silently dropping every place the filter hid.
          reorderable={reorderable && !searching}
          visibilityControls={false}
          colors={colors}
          onReorder={onReorder}
        />
      ) : (
        <FieldNote>
          No {noun} match “{query.trim()}”.{levelHint(otherLevels)}
        </FieldNote>
      )}
    </>
  );
}
