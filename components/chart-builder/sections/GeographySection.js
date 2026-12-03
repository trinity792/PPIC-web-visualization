"use client";

/**
 * GeographySection.js — geographic level, which places to draw, and how they are
 * ranked and ordered.
 *
 * The mockup's "Geographic Level" block, which absorbs three controls that used
 * to live apart: the level selector (was in Encodings), the explicit place
 * selection (was a comma-separated "selected places" layer), and — for chart
 * types whose categories *are* places — the ordering and Top/Bottom N controls
 * (were in Comparisons). Decision 3: for every other chart type those belong to
 * `CategoriesSection` instead. A place row has one inclusion control: its
 * checkbox. It does not also carry a visibility switch.
 *
 * Selection writes the first-class `filters.locations` array. V3 line charts
 * treat an empty selection as unfinished authoring state; level-wide maps and
 * legacy ranked views retain their existing all-place behavior.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - components/chart-builder/useLocationOptions.js (GET ?view=locations)
 *
 * UI Kit reference:
 *   - Implements the select, checkbox-list, and draggable list-row patterns
 */

import { readOutcomes } from "@/lib/visualization/questionSpec";
import { getChartType } from "@/lib/visualization/chartRegistry";
import React, { useMemo, useState } from "react";

import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  geometrySubsetsFor,
  requiresGeometry,
} from "@/lib/visualization/chartAvailability";
import { availableSubsets } from "@/lib/visualization/comparisons";
import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import useLocationOptions from "@/components/chart-builder/useLocationOptions";
import CategoriesSection from "@/components/chart-builder/sections/CategoriesSection";
import {
  CategoryList,
  RankingControls,
  orderedCategories,
} from "@/components/chart-builder/sections/categoryControls";

// How many places show before "Show more".
const COLLAPSED_LOCATION_COUNT = 7;

/**
 * Chart types whose categories are the places themselves, so ordering and
 * ranking belong in this section rather than in Categories.
 *
 * A diverging bar needs no entry of its own (Workstream B): it retired to a
 * `bar` variant flag, so its `chartType` is "bar" and already matches here.
 */
// The range chart joined on 2026-10-01 (renderer plan F, owner): its rows are
// places, so dragging locations sets the row order. The dot plot joined on
// 2026-10-05 (renderer plan G) for the same reason, and the heatmap on
// 2026-10-12 (renderer plan I): a module heatmap's rows are its places.
const PLACE_CATEGORY_CHART_TYPES = new Set(["line", "bar", "dumbbell", "dotPlot", "heatmap"]);

// Charts whose marks are places but have no order to drag: Ranked values still
// applies (Advanced Mode), and the Categories panel would only repeat the
// place list. Maps joined on 2026-10-12 (owner: the panel did nothing there).
const PLACE_RANKING_ONLY_CHART_TYPES = new Set(["scatter", "bubble", "choroplethMap", "symbolMap"]);

/** Whether a schema offers any geography at all (bring-your-own-data does not). */
export function hasGeographicSubsets(config, schema) {
  return Object.keys(schema?.subsets || {}).length > 0;
}

export default function GeographySection() {
  const { config: storedConfig, dispatch, schema } = useChartConfig();
  const v3 = storedConfig.version === 3;
  const ranking = storedConfig.question?.calculation?.params?.ranking;
  const outcomes = readOutcomes(storedConfig.question);
  const roleLabels = { y: "Outcome (vertical axis)", ...Object.fromEntries((getChartType(storedConfig.presentation?.chartType)?.additionalOutcomeRoles || []).map(({ role, label }) => [role, label])) };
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
  // county series). The store clears a level the outcome no longer has.
  const outcomeIds = outcomes.map(({ measureId }) => measureId).filter(Boolean);
  const geometrySubsets = geometrySubsetsFor(schema, outcomeIds);
  const allSubsets = availableSubsets(schema, outcomeIds);
  const subsets =
    requiresGeometry(config.chartType) && geometrySubsets.length
      ? allSubsets.filter((subset) => geometrySubsets.includes(subset))
      : allSubsets;

  const reorderable = PLACE_CATEGORY_CHART_TYPES.has(config.chartType);
  // A map with no places picked draws every place of its level, so the list
  // shows every place checked (owner, 2026-11-25). Checking them all again is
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
    // The implied `category` binding (Workstream A) is not touched here: a level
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

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="geography-level">Geographic level</Label>
        <Select value={config.filters?.subset || ""} onValueChange={setSubset}>
          <SelectTrigger id="geography-level">
            <SelectValue placeholder="Choose a level" />
          </SelectTrigger>
          <SelectContent>
            {subsets.map((subset) => (
              <SelectItem key={subset} value={subset}>
                {subset}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {config.filters?.subset ? (
        <LocationPicker
          // Keyed on the level so a search typed against counties does not carry
          // over to regions, where it would silently filter a fresh list.
          key={config.filters.subset}
          status={options.status}
          names={names}
          selected={selected}
          reorderable={reorderable}
          visibilityControls={false}
          onSelect={toggleLocation}
          onSelectMany={selectMany}
          onReorder={(value) =>
            dispatch({ type: "SET_APPEARANCE", key: "categoryOrder", value })
          }
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Select a geographic level to choose locations.
        </p>
      )}

      {config.filters?.subset && clearedHere ? (
        <p className="text-sm text-muted-foreground">
          Until you check places, the map shows every place.
        </p>
      ) : null}

      {config.filters?.subset && (reorderable || PLACE_RANKING_ONLY_CHART_TYPES.has(config.chartType)) ? (
        // Ranked values sits behind Advanced Mode; the place list above still
        // carries ordering and checkbox selection, so hiding it costs no reach.
        advanced ? (
          <>
          <RankingControls
            idPrefix="geography-ranking"
            enabled={v3 ? Boolean(ranking) : config.filters?.topN != null}
            topN={config.filters?.topN ?? 20}
            sort={config.appearance?.sort || "value"}
            onChange={({ topN, sort }) => dispatch({ type: "SET_RANKING", topN, sort, ...(ranking?.role ? { role: ranking.role } : {}) })}
          />
          {ranking && outcomes.length > 1 ? (
            <div className="grid gap-2">
              <Label htmlFor="geography-rank-by">Rank by</Label>
              <Select value={ranking.role || "y"} onValueChange={(role) => dispatch({ type: "SET_RANKING", role, topN: ranking.n, sort: config.appearance.sort })}>
                <SelectTrigger id="geography-rank-by" aria-label="Rank by"><SelectValue /></SelectTrigger>
                <SelectContent>{outcomes.map(({ role }) => <SelectItem key={role} value={role}>{roleLabels[role] || role}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          ) : null}
          </>
        ) : null
      ) : config.filters?.subset ? (
        // This chart's categories are something other than places (a pie of
        // housing types, a heatmap of age groups), so ordering, visibility, and
        // ranking belong to those values rather than to the place list above.
        <CategoriesSection />
      ) : null}
    </div>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/**
 * The place list: a search box, a select-all control, and the rows themselves.
 *
 * Every async state is named rather than collapsed into an empty list, because a
 * blank list and a failed request must not look alike.
 */
function LocationPicker({
  status,
  names,
  selected,
  reorderable,
  onSelect,
  onSelectMany,
  onReorder,
  visibilityControls,
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return names;
    return names.filter((name) => name.toLowerCase().includes(needle));
  }, [names, query]);

  const selectedSet = new Set(selected);
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((name) => selectedSet.has(name));
  // Search only earns its space once the list is long enough to collapse. Five
  // regions do not need a filter; five hundred cities are unusable without one.
  const searchable = names.length > COLLAPSED_LOCATION_COUNT;
  const searching = query.trim() !== "";

  if (status === "loading" || status === "idle") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading locations…
      </p>
    );
  }
  if (status === "error") {
    return (
      <p className="text-sm text-destructive">
        We could not load locations for this geographic level. Try refreshing, or
        pick a different level.
      </p>
    );
  }
  if (!names.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No locations available for this geographic level.
      </p>
    );
  }

  return (
    <div className="grid gap-2">
      {searchable ? (
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search locations"
            placeholder="Search locations"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-8"
          />
        </div>
      ) : null}

      {filtered.length ? (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              aria-label={
                searching
                  ? `Select all ${filtered.length} matching locations`
                  : `Select all ${filtered.length} locations`
              }
              checked={allFilteredSelected}
              onCheckedChange={(checked) =>
                onSelectMany?.(filtered, checked === true)
              }
            />
            <span>
              Select all
              <span className="ml-1 text-muted-foreground">
                ({filtered.length}
                {searching ? " matching" : ""})
              </span>
            </span>
          </label>
          {selected.length ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              // Clears the whole selection, not just the matches — otherwise a
              // filtered "Clear" would leave places selected that the reader
              // cannot see to unselect.
              onClick={() => onSelectMany?.(selected, false)}
            >
              Clear ({selected.length})
            </Button>
          ) : null}
        </div>
      ) : null}

      {filtered.length ? (
        <CategoryList
          // Keyed on the query so collapsing resets between searches: leaving a
          // list expanded from a previous filter would hide the new match count.
          key={query}
          names={filtered}
          collapsed={COLLAPSED_LOCATION_COUNT}
          selectable
          selected={selected}
          onSelect={onSelect}
          // Reordering a filtered list would write an order covering only the
          // matches, silently dropping every place the filter hid.
          reorderable={reorderable && !searching}
          visibilityControls={visibilityControls}
          onReorder={onReorder}
        />
      ) : (
        <p className="px-0.5 text-sm text-muted-foreground">
          No locations match “{query.trim()}”.
        </p>
      )}
    </div>
  );
}
