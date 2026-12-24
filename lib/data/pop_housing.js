/**
 * Reads the cleaned Population and Housing dataset. Server-only.
 *
 * Unit-detail columns are blank before 2011 and read as null.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { POPHOUSING_SCHEMA } from "@/lib/visualization/moduleSchemas/pophousing";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "housing-population",
  "PopHousing_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);

export const SUBSET_TO_LEVELS = POPHOUSING_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

export const loadPopHousingData = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `Population and Housing dataset not found at ${DATA_RELATIVE_PATH}. Run the population and housing pipeline to generate it.`,
  numericColumns: POPHOUSING_SCHEMA.numericColumns,
});

export const topicQueries = createTopicQueries({
  loadRows: loadPopHousingData,
  subsets: SUBSET_TO_LEVELS,
});
