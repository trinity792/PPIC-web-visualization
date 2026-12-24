/**
 * Reads the cleaned Age, Sex, and Race Projections dataset. Server-only.
 *
 * One Population value per (Location, Year, Age Group, Sex, Race/Ethnicity, Source),
 * including the stored "All Ages", "Both Sexes", and "All" totals.
 *
 * The file has 1.7 million rows, too many to hold as objects. This reader keeps the
 * text, notes where each place's rows sit in it, and parses only the places a
 * request names.
 */

/* global process */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { cacheOnSuccess, parseCsvLine, parseCsvTable, readOrExplain } from "@/lib/data/csv";
import { buildLocationList } from "@/lib/data/query_shapes";
import { PREVIEW_ROWS } from "@/lib/data/topicQueries";
import { DEMOGRAPHIC_PROJECTIONS_SCHEMA } from "@/lib/visualization/moduleSchemas/demographicProjections";

const DATA_RELATIVE_PATH = path.join(
  "data",
  "data-cleaned",
  "demographic-projections",
  "DemographicProjections_Current.csv",
);
const DATA_PATH = path.join(process.cwd(), DATA_RELATIVE_PATH);
const PARSE_OPTIONS = { numericColumns: DEMOGRAPHIC_PROJECTIONS_SCHEMA.numericColumns };
const LINES_PER_CHUNK = 20000;

export const SUBSET_TO_LEVELS = DEMOGRAPHIC_PROJECTIONS_SCHEMA.subsets;
export const AVAILABLE_SUBSETS = Object.keys(SUBSET_TO_LEVELS);

// ── Index ────────────────────────────────────────────────────────────

/**
 * Walk the file once and record each run of consecutive rows for one place:
 * `{ level, location, start, end }`, as positions in the text. The columns start
 * with Geographic Level, Location, and Year.
 */
export function indexPlaces(text) {
  const headerEnd = text.indexOf("\n");
  const header = text.slice(0, headerEnd).trimEnd();
  const runs = [];
  const years = new Set();
  let rowCount = 0;
  let prefix = null; // "County,Alameda," — the text every row of a run starts with
  let start = headerEnd + 1;
  while (start < text.length) {
    const newline = text.indexOf("\n", start);
    const end = newline < 0 ? text.length : newline + 1;
    if (prefix === null || !text.startsWith(prefix, start)) {
      const [level, location] = parseCsvLine(text.slice(start, end));
      prefix = `${level},${location},`;
      runs.push({ level, location, start, end });
    }
    runs.at(-1).end = end;
    years.add(text.slice(start + prefix.length, start + prefix.length + 4));
    rowCount += 1;
    start = end;
  }
  return { text, header, runs, rowCount, years: [...years].map(Number).sort((a, b) => a - b) };
}

const loadIndex = cacheOnSuccess(async () =>
  indexPlaces(
    await readOrExplain(
      () => readFile(DATA_PATH, "utf8"),
      `Demographic Projections dataset not found at ${DATA_RELATIVE_PATH}. Run the projections pipeline to generate it.`,
    ),
  ),
);

/** The rows' lines, one place at a time. */
function* linesByPlace({ text, runs }) {
  for (const { start, end } of runs) yield text.slice(start, end).trimEnd().split(/\r?\n/);
}

// ── GET: location picker, preview, download ──────────────────────────

function* csvText(index, years) {
  yield `${index.header}\r\n`;
  const wanted = years && new Set(years.map(String));
  for (const lines of linesByPlace(index)) {
    const kept = wanted ? lines.filter((line) => wanted.has(parseCsvLine(line)[2])) : lines;
    for (let at = 0; at < kept.length; at += LINES_PER_CHUNK) {
      yield `${kept.slice(at, at + LINES_PER_CHUNK).join("\r\n")}\r\n`;
    }
  }
}

/** The same three functions `createTopicQueries` returns, read from the index. */
export const topicQueries = {
  async queryLocations({ subset }) {
    const levels = SUBSET_TO_LEVELS[subset];
    if (!levels) throw new Error(`Unknown subset: ${subset}`);
    const { runs } = await loadIndex();
    const places = runs.filter((run) => levels.includes(run.level));
    return { subset, locations: buildLocationList(places, { locationColumn: "location" }) };
  },

  async queryPreview() {
    const index = await loadIndex();
    const lines = [index.header];
    for (const placeLines of linesByPlace(index)) {
      lines.push(...placeLines.slice(0, PREVIEW_ROWS + 1 - lines.length));
      if (lines.length > PREVIEW_ROWS) break;
    }
    return {
      records: parseCsvTable(lines.join("\n"), PARSE_OPTIONS),
      rowCount: index.rowCount,
      years: index.years,
    };
  },

  async queryCsv({ years = null } = {}) {
    return csvText(await loadIndex(), years);
  },
};

// ── POST: chart rows ─────────────────────────────────────────────────

/** The rows one chart comparison uses. No `locations` means every place at those levels. */
export async function selectProjectionRows({
  levels,
  source,
  locations = [],
  periods = [],
  dimensions = {},
}) {
  const { text, header, runs } = await loadIndex();
  const columns = parseCsvLine(header);
  const wantedYears = new Set(periods.map(String));
  const wantedCells = Object.entries(dimensions).map(([name, value]) => [
    columns.indexOf(name),
    [value].flat(),
  ]);

  // A chart uses a small share of a place's rows, so test the text and the cells
  // first and build row objects only for the lines that remain.
  const isWanted = (line, yearAt) => {
    if (!line.endsWith(`,${source}`) || !wantedYears.has(line.slice(yearAt, yearAt + 4))) return false;
    const cells = parseCsvLine(line);
    return wantedCells.every(([column, values]) => values.includes(cells[column]));
  };

  const lines = [];
  for (const { level, location, start, end } of runs) {
    if (!levels.includes(level) || (locations.length && !locations.includes(location))) continue;
    const yearAt = `${level},${location},`.length;
    for (const line of text.slice(start, end).trimEnd().split(/\r?\n/)) {
      if (isWanted(line, yearAt)) lines.push(line);
    }
  }
  return lines.length ? parseCsvTable([header, ...lines].join("\n"), PARSE_OPTIONS) : [];
}
