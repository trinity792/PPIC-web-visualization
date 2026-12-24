/**
 * Reads the cleaned Building Permits dataset. Server-only.
 *
 * The time column is a monthly `Date` ("YYYY-MM"), not `Year`. The CSV stores the
 * five structure-size counts for states and metros; this file derives the rest:
 * `2+ Units`, the "Rest of US" location, and the nine region totals.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { METRO_TO_REGION } from "@/lib/geography/californiaGeography";
import {
  BUILDING_PERMITS_SCHEMA,
  BUILDING_PERMITS_DERIVED_MEASURE,
} from "@/lib/visualization/moduleSchemas/buildingPermits";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "building-permits",
  "BuildingPermits_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);

const RAW_MEASURES = BUILDING_PERMITS_SCHEMA.rawMeasures;
const MULTIFAMILY_PARTS = ["2 Units", "3 and 4 Units", "5 Units or More"];
const REST_OF_US = BUILDING_PERMITS_SCHEMA.restOfUsLocation;

export const SUBSET_TO_LEVELS = BUILDING_PERMITS_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

/** Add `2+ Units` to a row; a missing part leaves the total missing. */
function addMultifamilyTotal(row) {
  row[BUILDING_PERMITS_DERIVED_MEASURE] = MULTIFAMILY_PARTS.every((part) => row[part] != null)
    ? MULTIFAMILY_PARTS.reduce((sum, part) => sum + row[part], 0)
    : null;
  return row;
}

export const loadBuildingPermitsData = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `Building Permits dataset not found at ${DATA_RELATIVE_PATH}. Run the building permits pipeline to generate it.`,
  numericColumns: BUILDING_PERMITS_SCHEMA.numericColumns,
  integerColumns: [],
  extendRow: addMultifamilyTotal,
});

function zeroMeasures() {
  const measures = {};
  for (const measure of RAW_MEASURES) measures[measure] = 0;
  return measures;
}

function addMeasure(accumulator, row, measure) {
  accumulator[measure] =
    accumulator[measure] == null || row[measure] == null
      ? null
      : accumulator[measure] + row[measure];
}

/** Sum all non-California state rows into a single "Rest of US" row per month. */
function buildRestOfUs(stateRows) {
  const byDate = new Map();
  for (const row of stateRows) {
    if (row.Location === "California") continue;
    let accumulator = byDate.get(row.Date);
    if (!accumulator) {
      accumulator = { "Geographic Level": "State", Location: REST_OF_US, Date: row.Date, ...zeroMeasures() };
      byDate.set(row.Date, accumulator);
    }
    for (const measure of RAW_MEASURES) addMeasure(accumulator, row, measure);
  }
  return [...byDate.values()].map(addMultifamilyTotal);
}

/**
 * Sum the 26 metros into the nine shared regions per month. Region totals cover
 * metropolitan counties only.
 */
export function aggregateToRegions(metroRows) {
  const byKey = new Map();
  for (const row of metroRows) {
    const region = METRO_TO_REGION[row.Location];
    if (!region) continue;
    const key = `${region}|${row.Date}`;
    let accumulator = byKey.get(key);
    if (!accumulator) {
      accumulator = { "Geographic Level": "Region", Location: region, Date: row.Date, ...zeroMeasures() };
      byKey.set(key, accumulator);
    }
    for (const measure of RAW_MEASURES) addMeasure(accumulator, row, measure);
  }
  return [...byKey.values()].map(addMultifamilyTotal);
}

/** Resolve the full row set backing a subset (before location/month filtering). */
function subsetRows(allRows, subset) {
  if (subset === "States") {
    const states = allRows.filter((row) => row["Geographic Level"] === "State");
    return states.concat(buildRestOfUs(states));
  }
  if (subset === "Metros") {
    return allRows.filter((row) => row["Geographic Level"] === "Metro");
  }
  if (subset === BUILDING_PERMITS_SCHEMA.regionSubset) {
    return aggregateToRegions(allRows.filter((row) => row["Geographic Level"] === "Metro"));
  }
  throw new Error(`Unknown subset: ${subset}`);
}

export const topicQueries = createTopicQueries({
  loadRows: loadBuildingPermitsData,
  subsets: SUBSET_TO_LEVELS,
  yearOf: (row) => Number.parseInt(row.Date, 10),
  selectSubset: subsetRows,
});

/**
 * Every row a chart may select from: the stored states and metros plus the derived
 * "Rest of US" and region rows, which the location picker also offers. View Data
 * and the download hold only what the CSV stores.
 */
export async function loadChartRows() {
  const rows = await loadBuildingPermitsData();
  return AVAILABLE_SUBSETS.flatMap((subset) => subsetRows(rows, subset));
}
