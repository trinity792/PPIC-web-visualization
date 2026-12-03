import { nanoid } from "nanoid";

export const MAX_COMPARISONS = 10;
export const COMPARISON_LIMIT_MESSAGE = "This chart has the maximum of 10 comparisons.";

/**
 * Whether this module exposes population dimensions that create independent
 * comparison questions. Modules such as Components of Change use the shared
 * geography selection as their rendered series instead, so their internal
 * execution comparison must not become an editor control.
 */
export function hasComparisonDimensions(schema = {}) {
  return Boolean(
    schema.comparisonDimensions?.length ||
      Object.values(schema.fields || {}).some((field) => field.comparisonDimension),
  );
}

const limitIssue = () => ({
  code: "comparisonLimit",
  level: "comparison",
  message: COMPARISON_LIMIT_MESSAGE,
});

export function createComparison(input = {}) {
  return {
    id: input.id || `cmp_${nanoid(10)}`,
    dimensions: { ...(input.dimensions || {}) },
    ...Object.fromEntries(
      Object.entries(input).filter(([key]) => !["id", "dimensions"].includes(key)),
    ),
  };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonical(value[key])]),
  );
}

export function canonicalSignature(comparison) {
  const signature = {
    dimensions: comparison?.dimensions || {},
    geography: comparison?.geography ?? null,
    time: comparison?.time ?? null,
    source: comparison?.source ?? null,
  };
  return JSON.stringify(canonical(signature));
}

export function addComparison(comparisons, comparison) {
  if (comparisons.length >= MAX_COMPARISONS) {
    return { comparisons, issues: [limitIssue()] };
  }
  return { comparisons: [...comparisons, createComparison(comparison)], issues: [] };
}

export function updateComparison(comparisons, id, patch) {
  return {
    comparisons: comparisons.map((comparison) =>
      comparison.id === id
        ? createComparison({ ...comparison, ...patch, id: comparison.id })
        : comparison,
    ),
    issues: [],
  };
}

function product(entries, index = 0, values = {}, output = []) {
  if (index === entries.length) {
    output.push(values);
    return output;
  }
  const [dimension, choices] = entries[index];
  for (const value of choices) {
    product(entries, index + 1, { ...values, [dimension]: value }, output);
  }
  return output;
}

export function expandCrossProduct(selections, { existing = [], fixed = {} } = {}) {
  const combinations = product(Object.entries(selections || {})).map((dimensions) => ({
    ...fixed,
    ...dimensions,
  }));
  if (combinations.length > MAX_COMPARISONS) {
    return { comparisons: [], issues: [limitIssue()] };
  }
  const bySignature = new Map(existing.map((entry) => [canonicalSignature(entry), entry]));
  return {
    comparisons: combinations.map((dimensions) => {
      const candidate = { dimensions };
      return bySignature.get(canonicalSignature(candidate)) || createComparison(candidate);
    }),
    issues: [],
  };
}

function containsComparison(container, child, dimensionRoles) {
  let broader = false;
  for (const [dimension, childValue] of Object.entries(child.dimensions || {})) {
    const containerValue = container.dimensions?.[dimension];
    if (containerValue === childValue) continue;
    const roles = dimensionRoles?.[dimension] || {};
    if (roles[containerValue] === "aggregate" && roles[childValue] === "component") {
      broader = true;
      continue;
    }
    return false;
  }
  return broader;
}

export function overlapMetadata(comparisons, { dimensionRoles = {} } = {}) {
  const result = [];
  for (const comparison of comparisons) {
    const containedBy = comparisons
      .filter((candidate) => candidate.id !== comparison.id)
      .filter((candidate) => containsComparison(candidate, comparison, dimensionRoles))
      .map((candidate) => candidate.id);
    if (containedBy.length) result.push({ comparisonId: comparison.id, containedBy });
  }
  return result;
}

function labelForValue(dimension, value, comparison, labelMeta) {
  const mapped = labelMeta.valueLabels?.[dimension]?.[value];
  if (mapped && typeof mapped === "object") {
    const sex = comparison.dimensions?.Sex;
    return mapped.bySex?.[sex] || mapped.default || value;
  }
  if (typeof mapped === "string") return mapped;
  if (dimension === "Age Group") return `Ages ${value}`;
  return String(value);
}

function deriveLabel(comparison, labelMeta) {
  const parts = [];
  const omitted = [];
  for (const dimension of labelMeta.dimensionOrder || Object.keys(comparison.dimensions || {})) {
    const value = dimension === "geography" ? comparison.geography : comparison.dimensions?.[dimension];
    if (value === undefined || value === null || value === "") continue;
    if (labelMeta.omitValues?.[dimension]?.includes(value)) {
      omitted.push(String(value));
      continue;
    }
    parts.push(labelForValue(dimension, value, comparison, labelMeta));
  }
  // Aggregate values are dropped because they add nothing next to a real
  // stratum, but a comparison made only of aggregates ("Total"; "All Both
  // Sexes All Ages") must still read as what the reader picked, never as the
  // opaque id.
  return parts.join(" ") || omitted.join(" ") || comparison.id;
}

export function resolveLabels(comparisons, { labelMeta = {} } = {}) {
  const derived = comparisons.map((comparison) => deriveLabel(comparison, labelMeta));
  const counts = derived.reduce((map, label) => map.set(label, (map.get(label) || 0) + 1), new Map());
  return comparisons.map((comparison, index) => {
    const derivedLabel = derived[index];
    let resolved = derivedLabel;
    if (counts.get(derivedLabel) > 1) {
      const colliding = comparisons.filter((_, otherIndex) => derived[otherIndex] === derivedLabel);
      for (const key of labelMeta.disambiguateBy || []) {
        const valueOf = (entry) =>
          key === "geography"
            ? entry.geography
            : key === "time"
              ? entry.time
              : key === "Source"
                ? entry.source || entry.dimensions?.Source
                : entry.dimensions?.[key];
        const value = valueOf(comparison);
        const distinct = new Set(colliding.map(valueOf).map((entry) => JSON.stringify(entry)));
        if (distinct.size < 2) continue;
        if (value !== undefined && value !== null && value !== "") {
          resolved = `${derivedLabel} (${Array.isArray(value) ? value.join("–") : value})`;
          break;
        }
      }
    }
    return { ...comparison, derivedLabel, label: comparison.customLabel || resolved };
  });
}

/**
 * The values of a comparison dimension that carry every one of the given
 * measures. A measure field may declare `availableFor: { [dimension]: values }`
 * when its source publishes it for only some values (Zillow: Income Needed
 * exists for "Buy (20% down)" and "Rent" only). A dimension no outcome restricts
 * keeps its full list, so modules without `availableFor` are unaffected.
 *
 * @param {object} schema module schema
 * @param {string} dimensionId e.g. "Housing Scenario"
 * @param {string[]} values the dimension's full value list, in display order
 * @param {string[]} measureIds the question's outcome measures
 * @returns {string[]} the subset of `values`, order kept
 */
export function availableDimensionValues(schema, dimensionId, values, measureIds = []) {
  let kept = [...(values || [])];
  for (const measureId of measureIds) {
    const allowed = schema?.fields?.[measureId]?.availableFor?.[dimensionId];
    if (allowed) kept = kept.filter((value) => allowed.includes(value));
  }
  return kept;
}

/**
 * The schema's geographic subsets that carry every one of the given measures, in
 * schema order. A measure may declare `availableFor: { "Geographic Level": levels }`
 * when its source publishes it for only some levels (Zillow: payments exist for
 * metros and the US, not counties). A subset is kept only when every level it
 * draws carries the measure, so a chart never mixes drawn and empty places.
 * Modules without that declaration keep every subset.
 *
 * @param {object} schema module schema (needs `subsets`)
 * @param {string[]} measureIds the question's outcome measures
 * @returns {string[]} subset names
 */
export function availableSubsets(schema, measureIds = []) {
  const subsets = Object.entries(schema?.subsets || {});
  return subsets
    .filter(([, levels]) =>
      measureIds.every((measureId) => {
        const allowed = schema?.fields?.[measureId]?.availableFor?.["Geographic Level"];
        return !allowed || levels.every((level) => allowed.includes(level));
      }),
    )
    .map(([subset]) => subset);
}

/**
 * Move comparisons off dimension values that no longer carry the outcome.
 *
 * Switching the outcome used to leave a comparison pinned to a value with no
 * data for the new measure, which drew an empty series or an empty chart. Each
 * stranded comparison moves to the first available value not already used by
 * another comparison (same id, so its color stays); one that has nowhere to go
 * is dropped. If every comparison would be dropped, the first is kept on the
 * first available value, so a chart never loses all its comparisons.
 *
 * @param {object} schema module schema (needs `comparisonDimensions`)
 * @param {object[]} comparisons the question's comparisons
 * @param {string[]} measureIds the question's outcome measures
 * @returns {object[]} reconciled comparisons; the same array when nothing moved
 */
export function reconcileComparisonsWithOutcomes(schema, comparisons = [], measureIds = []) {
  const dimensions = (schema?.comparisonDimensions || []).map((dimension) => ({
    id: dimension.id,
    available: availableDimensionValues(
      schema,
      dimension.id,
      dimension.values || schema.fields?.[dimension.id]?.values,
      measureIds,
    ),
  }));
  const restricted = dimensions.filter(({ id, available }) =>
    available.length < (schema.comparisonDimensions.find((d) => d.id === id).values?.length ?? 0),
  );
  if (!restricted.length || !comparisons.length) return comparisons;

  let changed = false;
  const used = new Set();
  const signatureOf = (comparison) => canonicalSignature(comparison);
  const kept = [];
  for (const comparison of comparisons) {
    let next = comparison;
    for (const { id, available } of restricted) {
      const value = next.dimensions?.[id];
      if (value == null || available.includes(value)) continue;
      const free = available.find(
        (candidate) =>
          !used.has(signatureOf({ ...next, dimensions: { ...next.dimensions, [id]: candidate } })),
      );
      changed = true;
      next = free === undefined ? null : { ...next, dimensions: { ...next.dimensions, [id]: free } };
      if (!next) break;
    }
    if (next && !used.has(signatureOf(next))) {
      used.add(signatureOf(next));
      kept.push(next);
    } else {
      changed = true;
    }
  }
  if (!kept.length) {
    const first = comparisons[0];
    const fallback = Object.fromEntries(restricted.map(({ id, available }) => [id, available[0]]));
    if (restricted.every(({ available }) => available.length)) {
      kept.push({ ...first, dimensions: { ...first.dimensions, ...fallback } });
    }
  }
  return changed ? kept : comparisons;
}
