"use client";

/**
 * controls.js — the labelled form controls the editor sidebar's groups use.
 *
 * Every row is a 104px label with its control filling the rest, so labels and
 * controls line up down the whole sidebar. The looks here belong to the sidebar
 * only; the shared controls in `components/ui/` keep their defaults.
 *
 * Exports and their props (all also take `id`; `label` is the visible label):
 *   FieldRow        label, htmlFor, wide {boolean} (label over the control), children
 *   FieldNote       children, tone {"muted"|"error"}, ...props
 *   SelectControl   value, options, groups, onChange, placeholder, disabled, ariaLabel,
 *                   iconOnly {boolean} (a small button with only the arrow)
 *   SelectField     FieldRow + SelectControl
 *   SegmentedControl value, options [{value,label,disabled}], onChange, ariaLabel
 *   SegmentedField  FieldRow + SegmentedControl
 *   ToggleField     label, checked, onChange, disabled
 *   NumberInput     value, onChange(number|null), min, max, step, integer,
 *                   placeholder, ariaLabel, className
 *   NumberField     label + NumberInput at the right edge
 *   TextField       label, value, onChange(string), placeholder
 *   SearchField     label (accessible name and placeholder), value, onChange(string)
 *   SliderField     label, value, display, min, max, step, onChange
 *   Swatch          color, className
 *   SwatchRow       colors
 *   SelectAllCheckbox checked {boolean|"indeterminate"}, onChange, ariaLabel, label
 *
 * Class names for popover-based pickers, so they match SelectControl:
 *   TRIGGER_CLASS, MENU_CLASS, INPUT_CLASS
 *
 * Data sources:
 *   - Via props from the group that renders them
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" field row, segmented control, toggle row,
 *     number field, and slider patterns
 */

import React, { useId, useState } from "react";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Check, ChevronDown, ChevronUp, Minus, Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/components/ui/utils";

// ── Shared looks ─────────────────────────────────────────────────────

export const INPUT_CLASS =
  "h-9 rounded-lg border-transparent bg-input-background px-3 text-sm shadow-none md:text-sm";

export const TRIGGER_CLASS = cn(
  "h-9 w-full min-w-0 justify-between gap-2 rounded-lg border border-transparent bg-input-background px-3 text-sm font-normal text-foreground shadow-none hover:bg-accent",
  "data-[state=open]:border-ppic-brand data-[state=open]:bg-background data-[state=open]:hover:bg-background",
  "data-[state=open]:[&>svg:last-child]:rotate-180",
);

export const MENU_CLASS = "rounded-lg border bg-popover shadow-lg";

const MENU_ITEM_CLASS = cn(
  "min-h-8 rounded-md focus:bg-ppic-orange-50/30 focus:text-foreground",
  "data-[state=checked]:bg-accent data-[state=checked]:font-bold",
  // Lets an item's own content (a name with swatches) fill the row.
  "[&>span:last-child]:min-w-0 [&>span:last-child]:flex-1",
);

const SLIDER_CLASS = cn(
  "py-1",
  "[&_[data-slot=slider-track]]:h-1.5!",
  "[&_[data-slot=slider-range]]:bg-ppic-orange-300",
  "[&_[data-slot=slider-thumb]]:size-3",
  "[&_[data-slot=slider-thumb]]:border-ppic-orange-300",
);

// ── Rows ─────────────────────────────────────────────────────────────

const LABEL_CLASS = "text-sm font-normal leading-5";

export function FieldRow({ label, htmlFor, wide = false, className, children }) {
  return (
    <div
      className={cn(
        wide ? "grid gap-2" : "grid min-h-9 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2",
        className,
      )}
    >
      <label htmlFor={htmlFor} className={LABEL_CLASS}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function FieldNote({ tone = "muted", className, children, ...props }) {
  return (
    <p
      className={cn(
        "m-0 text-xs leading-4",
        tone === "error" ? "text-destructive" : "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}

// ── Dropdown ─────────────────────────────────────────────────────────

/**
 * `options` are [{ value, label, content, disabled }]; `content` replaces the
 * label in the menu and trigger (palette swatches). `groups` are
 * [{ label, options }] and take the place of `options`.
 */
export function SelectControl({
  id,
  value,
  options = [],
  groups,
  onChange,
  placeholder,
  disabled,
  ariaLabel,
  muted = false,
  iconOnly = false,
  children,
}) {
  const sections = groups || [{ label: null, options }];
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          TRIGGER_CLASS,
          "*:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:flex-1 *:data-[slot=select-value]:text-left",
          muted && "text-muted-foreground",
          // The chosen name stays for screen readers.
          iconOnly &&
            "size-7 justify-center rounded-md px-0 data-[size=default]:h-7 *:data-[slot=select-value]:sr-only [&>svg]:opacity-100",
        )}
      >
        {children ? <SelectValue>{children}</SelectValue> : <SelectValue placeholder={placeholder} />}
      </SelectTrigger>
      <SelectContent className={cn(MENU_CLASS, iconOnly && "w-62")} align={iconOnly ? "end" : "start"}>
        {sections.map((section, index) => (
          <React.Fragment key={section.label || index}>
            {index > 0 ? <SelectSeparator /> : null}
            <SelectGroup>
              {section.label ? (
                <SelectLabel className="font-bold text-foreground">{section.label}</SelectLabel>
              ) : null}
              {section.options.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={MENU_ITEM_CLASS}
                >
                  {option.content || option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </React.Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SelectField({ id, label, wide, className, ...control }) {
  return (
    <FieldRow label={label} htmlFor={id} wide={wide} className={className}>
      <SelectControl id={id} {...control} />
    </FieldRow>
  );
}

// ── Segmented control ────────────────────────────────────────────────

/** A single choice among a few short options, so it is a radio group. */
export function SegmentedControl({ value, options, onChange, ariaLabel, ariaLabelledBy, disabled }) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      orientation="horizontal"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className="flex min-w-0 rounded-lg bg-input-background p-0.5"
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          title={option.label}
          className={cn(
            "h-7 min-w-0 flex-1 cursor-pointer truncate rounded-md border border-transparent px-1 text-xs leading-4 text-muted-foreground outline-none transition-colors hover:text-foreground",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
            "data-[state=checked]:border-border data-[state=checked]:bg-background data-[state=checked]:font-bold data-[state=checked]:text-foreground",
          )}
        >
          {option.label}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}

export function SegmentedField({ label, wide, className, ...control }) {
  const labelId = useId();
  return (
    <div
      className={cn(
        wide ? "grid gap-2" : "grid min-h-8 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2",
        className,
      )}
    >
      <span id={labelId} className={LABEL_CLASS}>
        {label}
      </span>
      <SegmentedControl ariaLabelledBy={labelId} {...control} />
    </div>
  );
}

// ── Switch ───────────────────────────────────────────────────────────

export function ToggleField({ id, label, checked, onChange, disabled, ariaLabel, className }) {
  const generated = useId();
  const switchId = id || generated;
  return (
    <div className={cn("flex min-h-7.5 items-center gap-2", className)}>
      <label htmlFor={switchId} className={cn(LABEL_CLASS, "min-w-0 flex-1")}>
        {label}
      </label>
      <Switch
        id={switchId}
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onChange(next === true)}
      />
    </div>
  );
}

// ── Number field ─────────────────────────────────────────────────────

const clamp = (value, min, max) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));

/** Adds a step without binary leftovers (0.1 + 0.2 reads 0.3). */
function stepped(value, step) {
  return Number((value + step).toFixed(10));
}

/**
 * A number box with up and down buttons. A blank box reports null, which each
 * caller reads as "automatic". A number outside `min` to `max` is kept at the
 * nearest end.
 *
 * While the box is being edited it shows exactly what was typed, so "1." and
 * "-" can be typed on the way to a number; leaving it shows the saved value.
 */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  integer = false,
  placeholder = "Auto",
  ariaLabel,
  className,
}) {
  const saved = value == null || value === "" ? null : Number(value);
  const [draft, setDraft] = useState(null);

  function commit(raw) {
    if (raw.trim() === "") {
      onChange(null);
      return;
    }
    const next = Number(raw);
    if (!Number.isFinite(next)) return;
    onChange(clamp(integer ? Math.round(next) : next, min, max));
  }

  function stepBy(direction) {
    const from = saved ?? clamp(0, min, max);
    const next = saved == null && direction > 0 && from > 0 ? from : stepped(from, direction * step);
    setDraft(null);
    commit(String(next));
  }

  return (
    <div className={cn("relative h-8 w-18", className)}>
      <Input
        id={id}
        aria-label={ariaLabel}
        type="number"
        inputMode={integer ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={integer ? step : "any"}
        value={draft ?? (saved == null ? "" : String(saved))}
        placeholder={placeholder}
        onChange={(event) => {
          setDraft(event.target.value);
          commit(event.target.value);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          stepBy(event.key === "ArrowUp" ? 1 : -1);
        }}
        className={cn(
          INPUT_CLASS,
          "h-8 px-2 pr-6 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        )}
      />
      {/* Mouse shortcuts for the arrow keys, which the box itself handles. */}
      <span aria-hidden="true" className="absolute inset-y-0 right-1 flex w-4 flex-col justify-center">
        {[
          [1, ChevronUp],
          [-1, ChevronDown],
        ].map(([direction, Icon]) => (
          <button
            key={direction}
            type="button"
            tabIndex={-1}
            onClick={() => stepBy(direction)}
            className="flex h-2.5 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <Icon className="size-3.5" />
          </button>
        ))}
      </span>
    </div>
  );
}

export function NumberField({ id, label, className, ...control }) {
  return (
    <div className={cn("flex min-h-8 items-center gap-2", className)}>
      <label htmlFor={id} className={cn(LABEL_CLASS, "min-w-0 flex-1")}>
        {label}
      </label>
      <NumberInput id={id} {...control} />
    </div>
  );
}

// ── Text field ───────────────────────────────────────────────────────

export function TextField({ id, label, value, onChange, placeholder }) {
  return (
    <FieldRow label={label} htmlFor={id}>
      <Input
        id={id}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={INPUT_CLASS}
      />
    </FieldRow>
  );
}

// ── Search field ─────────────────────────────────────────────────────

export function SearchField({ label, value, onChange }) {
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          INPUT_CLASS,
          "pl-9 [&::-webkit-search-cancel-button]:hidden",
          value && "border-ppic-brand bg-background pr-9 focus-visible:border-ppic-brand",
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

// ── Slider ───────────────────────────────────────────────────────────

export function SliderField({ id, label, value, display, min, max, step, onChange }) {
  return (
    <div className="grid gap-1">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <span className={LABEL_CLASS}>{label}</span>
        <span className="text-xs tabular-nums text-muted-foreground">{display}</span>
      </div>
      <Slider
        id={id}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        thumbLabels={[label]}
        className={SLIDER_CLASS}
      />
    </div>
  );
}

// ── Color swatches ───────────────────────────────────────────────────

export function Swatch({ color, className }) {
  return (
    <span
      aria-hidden="true"
      data-swatch={color || "none"}
      className={cn("inline-block size-3.5 shrink-0 rounded-[3px]", !color && "bg-switch-background", className)}
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}

export function SwatchRow({ colors }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 gap-0.5">
      {colors.map((color, index) => (
        <Swatch key={`${color}-${index}`} color={color} className="size-3" />
      ))}
    </span>
  );
}

// ── Select-all checkbox ──────────────────────────────────────────────

/** Checked, unchecked, or a dash when only some of a list is checked. */
export function SelectAllCheckbox({ checked, onChange, ariaLabel, label }) {
  const id = useId();
  return (
    <span className="flex items-center gap-2">
      <CheckboxPrimitive.Root
        id={id}
        aria-label={ariaLabel}
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
        className="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border bg-input-background outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground"
      >
        <CheckboxPrimitive.Indicator>
          {checked === "indeterminate" ? <Minus className="size-3.5" /> : <Check className="size-3.5" />}
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <label htmlFor={id} className="cursor-pointer text-xs">
        {label}
      </label>
    </span>
  );
}
