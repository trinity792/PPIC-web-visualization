/**
 * inlineTotals.js — whether a pasted table's total rows are counted twice by the
 * chart that draws it.
 *
 * A pie and a stacked bar add their parts up, so a "Total" row drawn as a part
 * counts everything again. Elsewhere a total is one more bar or line, which a
 * reader may want.
 *
 * This module is CLIENT-SAFE: it must never import `node:fs` or any server-only
 * module.
 *
 * Exports:
 *   doubleCountedTotals(config) — the finding for those rows
 *     (lib/tabular/cleanTable.js, ready for `applyFinding`), or null
 *
 * Data sources:
 *   - the version 3 view config and the pasted table it carries
 */

import { totalRowsFinding } from "@/lib/tabular/cleanTable";

import { inlineTableOf, isInlineQuestion, resolveInlineRoles } from "./inlineQuestion";

const STACKED = new Set(["stacked", "percent"]);

/** The column whose values the chart adds up into a whole, or undefined. */
function partsColumn(config) {
  const { chartType, appearance = {} } = config.presentation || {};
  const roles = resolveInlineRoles(chartType, config.question.dataset.bindings);
  if (chartType === "pie") return roles.category;
  if (chartType === "bar" && STACKED.has(appearance.stackMode) && !appearance.diverging) return roles.comparison;
  return undefined;
}

export function doubleCountedTotals(config) {
  const table = isInlineQuestion(config) ? inlineTableOf(config) : null;
  const name = table ? partsColumn(config) : null;
  const index = name ? table.columns.findIndex((column) => column.name === name) : -1;
  return index >= 0 ? totalRowsFinding(table, index) : null;
}
