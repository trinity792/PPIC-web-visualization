/**
 * Reads the cleaned Components of Change dataset. Server-only.
 *
 * State-level rows mean two things: the single DoF California total and the Census
 * comparison set of states. `subsetSource` keeps the two apart.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { createCsvLoader } from "@/lib/data/csv";
import { createTopicQueries } from "@/lib/data/topicQueries";
import { COMPONENTS_OF_CHANGE_SCHEMA } from "@/lib/visualization/moduleSchemas/componentsOfChange";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "components-of-change",
  "ComponentsOfChange_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);

export const SUBSET_TO_LEVELS = COMPONENTS_OF_CHANGE_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

export const loadComponentsOfChangeData = createCsvLoader({
  read: () => readFile(DATA_PATH, "utf8"),
  missingMessage: `Components of Change dataset not found at ${DATA_RELATIVE_PATH}. Run the Components pipeline to generate it.`,
  numericColumns: COMPONENTS_OF_CHANGE_SCHEMA.numericColumns,
});

export const topicQueries = createTopicQueries({
  loadRows: loadComponentsOfChangeData,
  subsets: SUBSET_TO_LEVELS,
  subsetSource: COMPONENTS_OF_CHANGE_SCHEMA.subsetSource,
});
