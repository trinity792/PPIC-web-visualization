"use client";

/**
 * InputTableEditor.js — the editable view of an inline table: the spreadsheet
 * data grid (components/chart-builder/data-grid/DataGrid.js).
 *
 * A thin adapter shared by the Import step, the Edit step's Edit Data view, and
 * DataSourcePanel. The pure editing helpers are in lib/tabular/tableEdits.js.
 *
 * Props:
 *   onUndo/onRedo {Function} — undo and redo the store’s last edit
 *   table     {Object}   — the inline table (columns, rows, formulas, rowMarks, issues)
 *   onChange  {function} — next-table callback (immutably produced)
 *   onRevert  {function} — restore the original upload
 *   focus     {Object}   — passed to the grid: a cell to select and scroll to
 *   usage     {Object}   — passed to the grid: what the chart uses each column for
 */

import React from "react";

import DataGrid from "@/components/chart-builder/data-grid/DataGrid";

export default function InputTableEditor({ table, onChange, onRevert, focus = null, usage = null, onUndo, onRedo }) {
  return <DataGrid table={table} onChange={onChange} onRevert={onRevert} focus={focus} usage={usage} onUndo={onUndo} onRedo={onRedo} />;
}
