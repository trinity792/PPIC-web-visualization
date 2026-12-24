/**
 * Reads the cleaned RHNA Progress Report dataset. Server-only.
 *
 * One row per (Jurisdiction, Cycle, Snapshot Date, Income Level). Snapshots are the
 * biweekly HCD refreshes, so the time column is `Snapshot Date`, not `Year`.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { RHNA_PROGRESS_SCHEMA } from "@/lib/visualization/moduleSchemas/rhnaProgress";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "RHNA-progress-report",
  "RHNAProgress_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);

export const SUBSET_TO_LEVELS = RHNA_PROGRESS_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

export const loadRhnaProgressData = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `RHNA Progress dataset not found at ${DATA_RELATIVE_PATH}. Run the RHNA progress pipeline to generate it.`,
  numericColumns: RHNA_PROGRESS_SCHEMA.numericColumns,
  integerColumns: RHNA_PROGRESS_SCHEMA.integerColumns,
  booleanColumns: RHNA_PROGRESS_SCHEMA.booleanColumns,
  // Charts look places up by `Location`; HCD names the column `Jurisdiction`.
  extendRow: (row) => {
    row.Location = row.Jurisdiction;
  },
});

export const topicQueries = createTopicQueries({
  loadRows: loadRhnaProgressData,
  subsets: SUBSET_TO_LEVELS,
  yearOf: (row) => Number.parseInt(row["Snapshot Date"], 10),
});
