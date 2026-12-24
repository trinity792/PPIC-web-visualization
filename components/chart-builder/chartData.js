/**
 * chartData.js — the v3 request boundary on the client.
 *
 * One coordinated POST answers a whole question (every comparison, every
 * period) and comes back as status-aware observations; the renderer never
 * shapes the request. Pasted data answers the same question locally. Geometry
 * for map-shaped charts is fetched beside the answer, never mixed into it.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Module API routes (POST) selected through schema.apiPath
 *   - lib/tabular/toObservations.js for pasted data — no fetch
 *   - /api/geography for map polygons and representative points
 */

import { parseCsvTable } from "@/lib/data/csv";
import { executeInlineQuestion } from "@/lib/tabular/toObservations";
import { basemapFor, geometryLevelFor } from "@/lib/visualization/chartAvailability";
import { validateResponse } from "@/lib/visualization/observationContract";

function blockedResponse(code, message) {
  return {
    blocked: true,
    observations: [],
    comparisons: [],
    periods: [],
    issues: [{ code, level: "blocking", comparisonId: null, message }],
  };
}

/** Load one v3 question without leaking presentation state into the request. */
export async function loadObservations(spec, { apiPath, signal } = {}) {
  if (spec?.question?.dataset?.kind === "inline") {
    const response = executeInlineQuestion(spec);
    return { ...response, blocked: response.status === "blocked" };
  }
  const request = { version: spec.version, question: spec.question };
  let response;
  try {
    const result = await fetch(apiPath, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
    response = await result.json();
  } catch (error) {
    // Cancellation belongs to the caller's loading lifecycle, not the data
    // question's blocking issues. Preserve it so the preview can discard it.
    if (signal?.aborted || error?.name === "AbortError") throw error;
    return blockedResponse("requestFailed", error.message);
  }
  const validation = validateResponse(response);
  if (!validation.valid) {
    return blockedResponse("invalidResponse", validation.errors.join(" "));
  }
  return { ...response, blocked: response.status === "blocked" };
}

/**
 * A topic's cleaned table on its route: `view` is "preview" or "csv". Pasted data
 * has no route, and a module with no route has nothing to fetch.
 */
export function datasetUrl(config, schema, view, { years = null } = {}) {
  if (!schema?.apiPath || config?.question?.dataset?.kind === "inline") return null;
  const params = new URLSearchParams({ view });
  if (years) params.set("years", years.join(","));
  return `${schema.apiPath}?${params}`;
}

/** Throws with the route's `{ error, source }` message so callers can say where it failed. */
async function fetchDataset(url, signal) {
  const response = await fetch(url, { signal });
  if (response.ok) return response;
  const body = await response.json().catch(() => ({}));
  throw Object.assign(new Error(body.error || "The dataset could not be loaded."), {
    source: body.source,
  });
}

/** The table's first rows, with the row count and years of the whole: `{ records, rowCount, years }`. */
export async function loadDatasetPreview(config, schema, signal) {
  return (await fetchDataset(datasetUrl(config, schema, "preview"), signal)).json();
}

/** The whole cleaned table as a CSV Blob, or only the rows in `years`. */
export async function loadDatasetCsv(config, schema, { years = null } = {}) {
  return (await fetchDataset(datasetUrl(config, schema, "csv", { years }))).blob();
}

/** That CSV as row objects, typed as the topic's schema types them. */
export async function loadDatasetRecords(config, schema, options) {
  const blob = await loadDatasetCsv(config, schema, options);
  return parseCsvTable(await blob.text(), {
    numericColumns: schema.numericColumns,
    integerColumns: ["Year", ...(schema.integerColumns || [])],
    booleanColumns: schema.booleanColumns,
  });
}

// A subset with no shapes still goes to the server by name, so the reader gets
// the route's "Invalid level" error rather than a silently blank map.
function geometryLevelForSubset(subset) {
  return geometryLevelFor(subset) || subset.toLowerCase();
}

// Parsed geometry is static; cache per level so changing the measure/period on a
// choropleth doesn't re-fetch and re-parse the GeoJSON each time.
const geometryCache = new Map();

async function loadGeometry(level, signal) {
  if (geometryCache.has(level)) return geometryCache.get(level);
  const response = await fetch(`/api/geography?level=${level}`, { signal });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error || "Map geometry could not be loaded.");
    error.source = body.source;
    throw error;
  }
  geometryCache.set(level, body);
  return body;
}

// A symbol map's coordinates are derived and just as static as the polygons
// they come from; cache per level the same way loadGeometry does.
const pointsCache = new Map();

async function loadPoints(level, signal) {
  if (pointsCache.has(level)) return pointsCache.get(level);
  const response = await fetch(`/api/geography?level=${level}&type=points`, { signal });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error || "Map coordinates could not be loaded.");
    error.source = body.source;
    throw error;
  }
  pointsCache.set(level, body);
  return body;
}

/**
 * The base layer drawn under a level, or null. A level that is its own base
 * (counties) reuses the shapes already loaded rather than fetching them twice.
 */
async function loadBasemap(level, levelGeojson, signal) {
  const basemap = basemapFor(level);
  if (!basemap) return null;
  const geojson = basemap.level === level ? levelGeojson : await loadGeometry(basemap.level, signal);
  return { geojson, label: basemap.label };
}

/**
 * Load the geometry a v3 observation adapter needs without mixing it into the
 * question. A choropleth gets the level's GeoJSON, or `{ geojson, basemap }`
 * when the level draws over a base layer (metros over counties); a symbol map
 * gets `{ points, geojson }`, plus `basemap` the same way.
 */
export async function loadObservationGeometry(chartType, subset, signal) {
  if (!subset) return null;
  const level = geometryLevelForSubset(subset);
  if (chartType === "choroplethMap") {
    const geojson = await loadGeometry(level, signal);
    const basemap = await loadBasemap(level, geojson, signal);
    return basemap ? { geojson, basemap } : geojson;
  }
  if (chartType === "symbolMap") {
    const [points, geojson] = await Promise.all([
      loadPoints(level, signal),
      loadGeometry(level, signal),
    ]);
    // A symbol map already outlines every shape of its level, so a level that
    // is its own base (counties) needs nothing more beneath its symbols.
    const basemap = basemapFor(level)?.level === level ? null : await loadBasemap(level, geojson, signal);
    return basemap ? { points, geojson, basemap } : { points, geojson };
  }
  return null;
}
