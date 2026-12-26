/**
 * styleTestUtils.js — shared pieces for the tests of the sidebar's Style and
 * Text groups.
 *
 * Each test file still mocks `chartConfigStore` and `PreviewContext` itself,
 * because `vi.mock` applies to the file that calls it.
 */

import React from "react";

import { render } from "@testing-library/react";

import { AdvancedModeProvider, useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { visibleSectionsFor } from "@/lib/visualization/sidebarSections";

/** One tab's groups for the mocked configuration, chosen as the editor does. */
export function SidebarTab({ tab = "style" }) {
  const { config, schema } = useChartConfig();
  const { advanced } = useAdvancedMode();
  return visibleSectionsFor(config, schema, { advanced })
    .filter((section) => section.tab === tab)
    .map(({ value, Component }) => <Component key={value} />);
}

/**
 * Renders with Advanced Mode set either way. Without a provider the mode reads
 * as on, so both sides of a gated control need this.
 */
export function renderInMode(ui, advanced) {
  return render(<AdvancedModeProvider defaultAdvanced={advanced}>{ui}</AdvancedModeProvider>);
}

/** A chart configuration saved before version 3, with its settings at the top level. */
export function olderConfig(chartType = "line", appearance = {}) {
  return {
    chartType,
    data: { source: "module" },
    bindings: {},
    labels: {},
    appearance,
    seriesNames: [],
  };
}

/** The action that saves one style setting. */
export const styleAction = (key, value) => ({ type: "SET_APPEARANCE", key, value });

/** The accessible name of every control inside `container`, sorted. */
export function controlNames(container) {
  const byId = (id) => container.ownerDocument.getElementById(id)?.textContent.trim();
  const labelFor = (id) =>
    [...container.querySelectorAll("label")].find((label) => label.htmlFor === id)?.textContent.trim();
  return [
    ...container.querySelectorAll(
      'input:not([type="hidden"]), textarea, [role="switch"], [role="combobox"], [role="slider"], [role="checkbox"], [role="radiogroup"]',
    ),
  ]
    // Radix puts a hidden native input beside switches; it is not a second control.
    .filter((el) => !(el.tagName === "INPUT" && el.getAttribute("aria-hidden") === "true"))
    .map(
      (el) =>
        el.getAttribute("aria-label") ||
        byId(el.getAttribute("aria-labelledby")) ||
        (el.id && labelFor(el.id)) ||
        el.closest("label")?.textContent.trim() ||
        "UNLABELLED CONTROL",
    )
    .sort();
}
