/**
 * comparabilityNotes.js — the notes a topic adds to a chart whose values should
 * not be compared, because what a group or place counts changed.
 *
 * A topic lists these in `comparabilityNotes` in its schema, as plain data:
 *   { dimension, values, firstPeriod, text }   — groups whose meaning changed
 *   { places, measures, firstPeriod, text }    — places whose values changed
 * `values` are groups in `dimension`, and `places` are location names.
 * `measures` is optional and limits the note to those measures. `firstPeriod`
 * is the first period with the new meaning.
 *
 * This module is CLIENT-SAFE: it must never import `node:fs` or any server-only
 * module.
 *
 * Exports:
 *   comparabilityNotesFor(schema, { observations, comparisons, presentation })
 *     — the text of each note that applies to the chart, in schema order
 *
 * Data sources:
 *   - adaptObservations input (observations, comparisons, presentation)
 *   - the topic schema's `comparabilityNotes`
 */

import { visibleComparisons } from "./lineSeries";
import { OBSERVATION_STATUS } from "./observationContract";

/** Every period a row's value comes from: a change uses more than its own. */
function periodsOf(row) {
  return row.includedPeriods?.length ? row.includedPeriods : [row.period];
}

/**
 * A note applies when the chart shows one of its groups or places, with values
 * from both sides of the change. Period tabs are ignored on
 * purpose: a reader who switches between two years is comparing them.
 */
export function comparabilityNotesFor(
  schema,
  { observations = [], comparisons = [], presentation = {} } = {},
) {
  const shown = visibleComparisons(comparisons, presentation);
  return (schema?.comparabilityNotes || [])
    .filter(({ dimension, values, places, measures, firstPeriod }) => {
      const affected = new Set(
        shown
          .filter((comparison) =>
            !dimension ||
            [comparison.dimensions?.[dimension]].flat().some((value) => values.includes(value)),
          )
          .map((comparison) => comparison.id),
      );
      const periods = observations
        .filter((row) =>
          affected.has(row.comparisonId) &&
          (!places || places.includes(row.geographyLabel)) &&
          (!measures || measures.includes(row.measureId)) &&
          row.status === OBSERVATION_STATUS.AVAILABLE,
        )
        .flatMap(periodsOf);
      return (
        periods.some((period) => period < firstPeriod) &&
        periods.some((period) => period >= firstPeriod)
      );
    })
    .map((note) => note.text);
}
