/**
 * csv.js — reads a topic's cleaned CSV into row objects, once per server process.
 *
 * Exports:
 *   parseCsvLine(line)            — one line → array of cells
 *   parseCsvTable(text, options) — CSV text → array of row objects
 *   createCsvLoader(options)     — an async function returning the parsed, cached rows
 *   readOrExplain, cacheOnSuccess — the loader's two parts, for a topic that needs its own
 *   formatCsvCell(value)         — one value → a cell, quoted when it needs to be
 *   csvChunks(rows, columns)     — row objects → pieces of CSV text
 *
 * Each topic reader passes its own `read` function instead of a path. The path
 * has to stay a literal in the reader, or Next.js cannot tell which CSV to
 * bundle with the deployed route.
 */

/** Split one CSV line into cells, honoring quoted commas. */
export function parseCsvLine(line) {
  if (!line.includes('"')) return line.split(",");
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

/**
 * Parse CSV text into row objects. Columns not named in an option stay strings.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {string[]} [options.numericColumns] a blank cell becomes null, never 0
 * @param {string[]} [options.integerColumns] whole-number keys, `Year` by default
 * @param {string[]} [options.booleanColumns] "True", "true", or "1" becomes true
 * @param {(row: object) => void} [options.extendRow] adds derived columns to a row
 */
export function parseCsvTable(
  text,
  { numericColumns = [], integerColumns = ["Year"], booleanColumns = [], extendRow } = {},
) {
  const numeric = new Set(numericColumns);
  const integer = new Set(integerColumns);
  const boolean = new Set(booleanColumns);
  const convert = (column, raw) => {
    if (integer.has(column)) return Number.parseInt(raw, 10);
    if (numeric.has(column)) return raw === "" || raw === undefined ? null : Number.parseFloat(raw);
    if (boolean.has(column)) return raw === "True" || raw === "true" || raw === "1";
    return raw;
  };

  const [headerLine, ...lines] = text.trim().split(/\r?\n/);
  const headers = parseCsvLine(headerLine);
  return lines.map((line) => {
    const cells = parseCsvLine(line);
    const row = {};
    headers.forEach((column, index) => {
      row[column] = convert(column, cells[index]);
    });
    extendRow?.(row);
    return row;
  });
}

/**
 * @param {object} options parseCsvTable options, plus:
 * @param {() => Promise<string>} options.read reads the CSV text
 * @param {string} options.missingMessage error shown when the file does not exist
 */
export function createCsvLoader({ read, missingMessage, ...parseOptions }) {
  return cacheOnSuccess(async () =>
    parseCsvTable(await readOrExplain(read, missingMessage), parseOptions),
  );
}

/** Read the file, or say which pipeline to run when it does not exist. */
export async function readOrExplain(read, missingMessage) {
  try {
    return await read();
  } catch (error) {
    if (error.code === "ENOENT") throw new Error(missingMessage);
    throw error;
  }
}

/** Run `load` once and share its result; after a failure the next call tries again. */
export function cacheOnSuccess(load) {
  let pending = null;
  return function cached() {
    pending ||= load().catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
}

/** RFC-4180 cell: quoted when it contains a comma, quote, CR, or LF. */
export function formatCsvCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const ROWS_PER_CHUNK = 2000;

/** CSV text with CRLF line endings, a few thousand rows at a time. */
export function* csvChunks(rows, columns) {
  yield `${columns.map(formatCsvCell).join(",")}\r\n`;
  for (let start = 0; start < rows.length; start += ROWS_PER_CHUNK) {
    yield rows
      .slice(start, start + ROWS_PER_CHUNK)
      .map((row) => `${columns.map((column) => formatCsvCell(row[column])).join(",")}\r\n`)
      .join("");
  }
}
