"use client";

/**
 * categoryControls.js — the row list and ranking controls shared by the
 * Locations, Categories, and Bars groups.
 *
 * Each group manages the same things about the values a chart draws: which are
 * selected, what order they appear in, and which are hidden. The only
 * differences are what the values *are* (places, categories, or series), how
 * many rows show before "Show more", and whether rows carry a selection
 * checkbox or a visibility switch. Everything else lives here so the groups
 * cannot drift.
 *
 * Exports:
 *   orderedCategories(names, savedOrder) — saved order first, then new arrivals
 *   CategoryList  — the collapsible row list
 *   RankingControls — Off, Top, or Bottom N
 *
 * Data sources:
 *   - Via props from the group that renders them
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" list row, segmented control, and number
 *     field patterns
 */

import React, { useState } from "react";

import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";

import {
  NumberField,
  SegmentedField,
  Swatch,
} from "@/components/chart-builder/sections/controls";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

// ── Helpers ──────────────────────────────────────────────────────────

/**
 * The saved arrangement first (dropping values that no longer exist), then any
 * value the saved order has not seen yet, in source order. A reordering that
 * predates a data refresh therefore still applies to the values it named.
 */
export function orderedCategories(names, savedOrder) {
  const available = new Set(names);
  const ordered = (savedOrder || []).filter((name) => available.has(name));
  const seen = new Set(ordered);
  return [...ordered, ...names.filter((name) => !seen.has(name))];
}

// ── Row list ─────────────────────────────────────────────────────────

/**
 * A collapsible list of value rows.
 *
 * Props:
 *   names        {Array<string>}  — every value, already in display order
 *   collapsed    {number}         — how many rows show before "Show more"
 *   selectable   {boolean}        — render a selection checkbox per row
 *   selected     {Array<string>}  — currently selected values (selectable only)
 *   onSelect     {Function}       — (name, checked) => void
 *   reorderable  {boolean}        — render a drag handle
 *   visibilityControls {boolean}  — render a visibility switch per row
 *   hidden       {Array<string>}  — values currently hidden from the chart
 *   colors       {Object}         — color by value; adds a swatch to every row,
 *                                   gray for a value with no color
 *   onReorder    {Function}       — (nextOrder) => void
 *   onVisibility {Function}       — (nextHiddenList) => void
 */
export function CategoryList({
  names,
  collapsed = 7,
  selectable = false,
  selected = [],
  onSelect,
  reorderable = false,
  visibilityControls = reorderable,
  hidden = [],
  colors,
  onReorder,
  onVisibility,
}) {
  const [expanded, setExpanded] = useState(false);
  const [dragged, setDragged] = useState(null);
  const visible = expanded ? names : names.slice(0, collapsed);
  const hiddenSet = new Set(hidden);
  const selectedSet = new Set(selected);
  const remaining = names.length - collapsed;

  // Reordering always works on the whole list, never the visible slice, so
  // collapsing the list cannot silently change what a drag means.
  function move(source, targetIndex) {
    const sourceIndex = names.indexOf(source);
    if (sourceIndex === -1 || sourceIndex === targetIndex) return;
    const next = [...names];
    next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, source);
    onReorder?.(next);
  }

  function drop(event, target) {
    event.preventDefault();
    const source = dragged || event.dataTransfer?.getData("text/plain");
    if (source) move(source, names.indexOf(target));
    setDragged(null);
  }

  function toggleVisibility(name, shown) {
    const next = new Set(hiddenSet);
    if (shown) next.delete(name);
    else next.add(name);
    onVisibility?.([...next]);
  }

  return (
    <div className="grid gap-1">
      <div className="grid">
        {visible.map((name) => {
          const index = names.indexOf(name);
          return (
            <div
              key={name}
              draggable={reorderable}
              onDragStart={(event) => {
                if (!reorderable) return;
                setDragged(name);
                event.dataTransfer?.setData("text/plain", name);
                if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragged(null)}
              onDragOver={(event) => reorderable && event.preventDefault()}
              onDrop={(event) => reorderable && drop(event, name)}
              className="-mx-1 flex h-7 items-center gap-2 rounded-md px-1 hover:bg-muted"
            >
              {reorderable ? (
                <button
                  type="button"
                  aria-label={`Drag to reorder ${name}. Use arrow keys to move it.`}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" && index > 0) {
                      event.preventDefault();
                      move(name, index - 1);
                    }
                    if (event.key === "ArrowDown" && index < names.length - 1) {
                      event.preventDefault();
                      move(name, index + 1);
                    }
                  }}
                  className="cursor-grab rounded-sm text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="size-4" />
                </button>
              ) : null}

              {selectable ? (
                <Checkbox
                  aria-label={`Select ${name}`}
                  checked={selectedSet.has(name)}
                  onCheckedChange={(checked) => onSelect?.(name, checked === true)}
                />
              ) : null}

              <span title={name} className="min-w-0 flex-1 truncate text-sm">{name}</span>

              {colors ? (
                <Swatch color={selectable && !selectedSet.has(name) ? null : colors[name]} />
              ) : null}

              {visibilityControls ? (
                <Switch
                  aria-label={`Show ${name}`}
                  checked={!hiddenSet.has(name)}
                  onCheckedChange={(checked) => toggleVisibility(name, checked)}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      {remaining > 0 ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
          className="flex h-7 cursor-pointer items-center gap-1 justify-self-start rounded-md text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {expanded ? "Show less" : `Show more (${remaining})`}
          {expanded ? (
            <ChevronUp aria-hidden="true" className="size-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="size-3.5" />
          )}
        </button>
      ) : null}
    </div>
  );
}

// ── Ranking ──────────────────────────────────────────────────────────

const RANKING_CHOICES = Object.freeze([
  { value: "off", label: "Off" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
]);

/**
 * Off, Top N, or Bottom N. Changing either control re-issues the whole ranking,
 * because SET_RANKING also discards a manual arrangement that referred to a
 * different candidate set. "Off" reports `topN: null`, which removes the
 * ranking so every selected value shows again.
 *
 * Props:
 *   enabled  {boolean}  — whether a ranking is saved; when false "Off" is selected
 *   topN     {number}
 *   sort     {string}   — "ascending" means Bottom N; anything else is Top N
 *   idPrefix {string}   — keeps ids unique when two sections mount at once
 *   onChange {Function} — ({ topN, sort }) => void; topN is null for Off
 */
export function RankingControls({
  enabled = true,
  topN = 20,
  sort = "value",
  idPrefix = "ranking",
  onChange,
}) {
  const direction = !enabled ? "off" : sort === "ascending" ? "bottom" : "top";
  const count = Number.isFinite(topN) && topN > 0 ? topN : 20;

  return (
    <>
      <SegmentedField
        label="Ranked values"
        value={direction}
        options={RANKING_CHOICES}
        onChange={(value) =>
          onChange?.(
            value === "off"
              ? { topN: null, sort }
              : { topN: count, sort: value === "bottom" ? "ascending" : "value" },
          )
        }
      />
      {enabled ? (
        <NumberField
          id={`${idPrefix}-count`}
          label="Number of values"
          value={count}
          min={1}
          integer
          onChange={(next) => {
            // A blank box keeps the last count; there is no automatic one.
            if (next != null) onChange?.({ topN: next, sort });
          }}
        />
      ) : null}
    </>
  );
}
