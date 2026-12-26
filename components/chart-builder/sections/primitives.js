"use client";

/**
 * primitives.js — shared layout primitives for the graph-editor sidebar sections.
 *
 * The heading rule, card chrome, collapsible setting group, and boxed
 * single-select list. The controls inside a group are in `controls.js`.
 *
 * Props:
 *   SectionHeading  as {string} — element to render (default "h3"; pass "span"
 *                                 inside an accordion trigger, which already
 *                                 supplies its own heading element)
 *   SectionHeading  children, className
 *   SectionCard     children, className
 *   SettingGroup    label {string}, children
 *                   summary {string}      — current value, shown while collapsed
 *                   actions {ReactNode}   — controls in the header, shown while open
 *                   defaultOpen {boolean} — default true
 *                   divider {boolean}     — bottom border, default true
 *   OptionList      value, onChange, options [{value,label}], ariaLabel
 *
 * Data sources:
 *   - Via props from the section that renders them
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group, heading, card, and
 *     single-select list patterns
 */

import React, { useId, useState } from "react";

import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/components/ui/utils";

// ── Heading and card ─────────────────────────────────────────────────

export function SectionHeading({ children, className, as: Tag = "h3" }) {
  return (
    <Tag
      className={cn(
        "relative m-0 inline-block font-heading text-base font-semibold",
        className,
      )}
    >
      {children}
      {/* Short brand rule under the label; decorative, so it stays out of the
          accessible name. */}
      <span
        aria-hidden="true"
        className="absolute -bottom-1 left-0 h-0.5 w-8 rounded-full bg-ppic-brand"
      />
    </Tag>
  );
}

export function SectionCard({ children, className, ...props }) {
  return (
    <div
      className={cn("rounded-xl border bg-card p-3 shadow-xs", className)}
      {...props}
    >
      {children}
    </div>
  );
}

// ── Setting group ────────────────────────────────────────────────────

/**
 * One collapsible group of settings. The whole header row toggles it. While
 * collapsed, the header shows the group's current value instead of its
 * controls. The controls stay mounted, so a draft or a search typed into a
 * group is still there when it is opened again.
 */
export function SettingGroup({
  label,
  summary,
  actions,
  defaultOpen = true,
  divider = true,
  className,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const bodyId = `${id}-body`;
  const labelId = `${id}-label`;
  const summaryId = `${id}-summary`;
  const showSummary = !open && summary != null && summary !== "";
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <section className={cn("grid min-w-0 gap-2 px-4 py-3", divider && "border-b", className)}>
      <div className="relative -mx-2 flex h-6 min-w-0 items-center gap-2 rounded-md px-2 hover:bg-muted">
        <h3 className="m-0 min-w-0 shrink-0 text-sm font-bold leading-5">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            aria-describedby={showSummary ? summaryId : undefined}
            onClick={() => setOpen((current) => !current)}
            // The ::after layer spreads the click target over the whole row.
            className="cursor-pointer rounded-md text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
          >
            <span id={labelId}>{label}</span>
          </button>
        </h3>
        <span
          id={summaryId}
          title={showSummary && typeof summary === "string" ? summary : undefined}
          className="min-w-0 flex-1 truncate text-right text-sm leading-5 text-muted-foreground"
        >
          {showSummary ? summary : null}
        </span>
        {open && actions ? (
          <div className="relative z-10 flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
        <Chevron aria-hidden="true" className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      </div>
      <div
        id={bodyId}
        role="group"
        aria-labelledby={labelId}
        hidden={!open}
        className={cn("min-w-0 gap-2", open && "grid")}
      >
        {children}
      </div>
    </section>
  );
}

// ── Boxed single-select list ─────────────────────────────────────────

/**
 * An inline selectable list (the boxed "highlight the chosen row" look from the
 * editor mockups' Graph Type / Preset sections).
 */
export function OptionList({ value, onChange, options, ariaLabel }) {
  return (
    <SectionCard
      className="grid gap-1 p-1.5"
      role="listbox"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-lg px-3 py-2 text-left text-sm transition-colors",
              selected
                ? "bg-muted font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </SectionCard>
  );
}
