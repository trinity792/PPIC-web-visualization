/**
 * topicQueries.js — the location list, table preview, and CSV download every topic shares.
 *
 * A topic reader supplies its row loader and subsets; anything unusual about the
 * topic (a derived subset, a date column that is not `Year`) is one option here.
 * Projections is too large to load as rows, so its reader builds the same three
 * functions itself.
 */

import { csvChunks } from "@/lib/data/csv";
import { buildLocationList, filterRows } from "@/lib/data/query_shapes";

/** Rows View Data shows before pointing to the download. */
export const PREVIEW_ROWS = 1000;

/**
 * @param {object} topic
 * @param {() => Promise<object[]>} topic.loadRows
 * @param {Record<string, string[]>} topic.subsets subset name → Geographic Level values
 * @param {Record<string, string>} [topic.subsetSource] the one source a subset may use
 * @param {string} [topic.locationColumn]
 * @param {(row: object) => number} [topic.yearOf] a row's calendar year
 * @param {(rows: object[], subset: string) => object[]} [topic.selectSubset] replaces
 *   the Geographic Level filter when a subset includes derived rows
 */
export function createTopicQueries({
  loadRows,
  subsets,
  subsetSource = {},
  locationColumn,
  yearOf = (row) => row.Year,
  selectSubset = null,
}) {
  return {
    /** Distinct location names in one subset, for the location picker. */
    async queryLocations({ subset }) {
      if (!subsets[subset]) throw new Error(`Unknown subset: ${subset}`);
      const allRows = await loadRows();
      const rows = filterRows(selectSubset ? selectSubset(allRows, subset) : allRows, {
        levels: selectSubset ? null : subsets[subset],
        source: subsetSource[subset],
      });
      return { subset, locations: buildLocationList(rows, { locationColumn }) };
    },

    /** The first rows of the cleaned table, with the size and years of the whole. */
    async queryPreview() {
      const rows = await loadRows();
      return {
        records: rows.slice(0, PREVIEW_ROWS),
        rowCount: rows.length,
        years: [...new Set(rows.map(yearOf))].filter(Number.isInteger).sort((a, b) => a - b),
      };
    },

    /** The whole cleaned table as pieces of CSV text, or only the rows in `years`. */
    async queryCsv({ years = null } = {}) {
      const rows = await loadRows();
      const wanted = years && new Set(years);
      return csvChunks(wanted ? rows.filter((row) => wanted.has(yearOf(row))) : rows, Object.keys(rows[0] ?? {}));
    },
  };
}
