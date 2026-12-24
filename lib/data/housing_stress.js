/**
 * Reads the cleaned ACS Housing Stress dataset. Server-only.
 *
 * Two files make up the dataset. The table-based ACS release has no race detail for
 * 2022, so an older extract fills the rows the current file lacks. The current file
 * wins wherever both have a row.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { HOUSING_STRESS_SCHEMA } from "@/lib/visualization/moduleSchemas/housingStress";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "housing-stress",
  "HousingStress_Current.csv",
);
const LEGACY_DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "housing-stress",
  "HousingStress_LegacyRaceRows.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);
const LEGACY_DATA_PATH = path.join(process.cwd(), LEGACY_DATA_RELATIVE_PATH);
const CONTRACT_KEY_COLUMNS = Object.freeze([
  "Year",
  "Geographic Level",
  "Location",
  "Race/Ethnicity",
  "Tenure",
]);

export const SUBSET_TO_LEVELS = HOUSING_STRESS_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

const loadCurrentRows = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `ACS Housing Stress dataset not found at ${DATA_RELATIVE_PATH}. Run the housing stress pipeline to generate it.`,
  numericColumns: HOUSING_STRESS_SCHEMA.numericColumns,
});

const loadLegacyRows = createCsvLoader({
  read: () => readFile(LEGACY_DATA_PATH, "utf8"),
  missingMessage: `ACS Housing Stress legacy rows not found at ${LEGACY_DATA_RELATIVE_PATH}.`,
  numericColumns: HOUSING_STRESS_SCHEMA.numericColumns,
});

function normalizeLegacyRows(rows) {
  const availablePeriods = new Set(HOUSING_STRESS_SCHEMA.time.availablePeriods);
  return rows
    .filter((row) => availablePeriods.has(row.Year))
    .map((row) => {
      const legacyRace = row["Race/ethnicity"];
      const values = {
        ...row,
        "Race/Ethnicity":
          legacyRace === "American Indian/Alaskan Native" ? "AIAN" : legacyRace,
        Tenure: row.Label,
      };
      return Object.fromEntries(
        HOUSING_STRESS_SCHEMA.canonicalColumns.map((column) => [column, values[column]]),
      );
    });
}

function contractKey(row) {
  return CONTRACT_KEY_COLUMNS.map((column) => row[column]).join("\u001f");
}

function mergeLegacyGaps(legacyRows, currentRows) {
  const byKey = new Map(legacyRows.map((row) => [contractKey(row), row]));
  for (const row of currentRows) byKey.set(contractKey(row), row);
  return [...byKey.values()];
}

let mergedRows = null;

export async function loadHousingStressData() {
  mergedRows ||= mergeLegacyGaps(
    normalizeLegacyRows(await loadLegacyRows()),
    await loadCurrentRows(),
  );
  return mergedRows;
}

export const topicQueries = createTopicQueries({
  loadRows: loadHousingStressData,
  subsets: SUBSET_TO_LEVELS,
});
