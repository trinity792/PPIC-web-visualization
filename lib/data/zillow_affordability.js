/**
 * Reads the cleaned Zillow Housing Affordability dataset. Server-only.
 *
 * `Date` stays a "YYYY-MM" string. Blank measures (a scenario that lacks one, early
 * renter months, the hand-blanked 2013 Zillow error) read as null and chart as gaps.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { ZILLOW_AFFORDABILITY_SCHEMA } from "@/lib/visualization/moduleSchemas/zillowAffordability";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "zillow-affordability",
  "ZillowAffordability_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);

export const SUBSET_TO_LEVELS = ZILLOW_AFFORDABILITY_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

export const loadZillowAffordabilityData = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `Zillow Housing Affordability dataset not found at ${DATA_RELATIVE_PATH}. Run the zillow affordability pipeline to generate it.`,
  numericColumns: ZILLOW_AFFORDABILITY_SCHEMA.numericColumns,
  integerColumns: [],
});

export const topicQueries = createTopicQueries({
  loadRows: loadZillowAffordabilityData,
  subsets: SUBSET_TO_LEVELS,
  yearOf: (row) => Number.parseInt(row.Date, 10),
});
