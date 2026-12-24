"use client";

/**
 * ModuleSidebar.js — the module workbench's persistent control rail.
 *
 * Owns only the panel's height. Its contents are `sections/EditorSidebar.js`,
 * which the Visualization Tool's Edit step mounts too.
 *
 * On desktop the panel is absolutely positioned inside a `lg:relative` grid cell,
 * so the chart beside it sets the row height and a long panel scrolls inside
 * itself. Below `lg` it takes its natural height. The parent grid must stretch its
 * items: `items-start` in `ModuleWorkbench` would collapse this cell to nothing.
 *
 * The `*Boundary` wrappers reuse the providers `ModuleWorkbench` supplies, and
 * create their own only when this component is mounted alone, as in its tests.
 *
 * Props:
 *   None (reads useChartConfig()).
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" pattern
 */

import React from "react";

import {
  AdvancedModeBoundary,
  AdvancedModeToggle,
} from "@/components/chart-builder/advancedMode";
import {
  EditorCapabilitiesBoundary,
  WORKBENCH_CAPABILITIES,
} from "@/components/chart-builder/editorCapabilities";
import EditorSidebar from "@/components/chart-builder/sections/EditorSidebar";

export default function ModuleSidebar() {
  return (
    <EditorCapabilitiesBoundary capabilities={WORKBENCH_CAPABILITIES}>
      <AdvancedModeBoundary>
        <SidebarPanel />
      </AdvancedModeBoundary>
    </EditorCapabilitiesBoundary>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/** The panel itself, split out only so the provider can wrap it. */
function SidebarPanel() {
  return (
    <div className="min-w-0 lg:relative lg:h-full">
      <aside
        aria-label="Chart controls"
        // `static` + `lg:absolute inset-0` is the height clamp described above.
        // The unprefixed utilities must stay off this element: an always-absolute
        // panel would collapse the stacked mobile layout.
        className="static min-w-0 rounded-xl border bg-background p-4 shadow-xs lg:absolute lg:inset-0 lg:overflow-y-auto"
      >
        <div className="grid gap-2">
          <AdvancedModeToggle id="module-advanced-mode" />
          <EditorSidebar />
        </div>
      </aside>
    </div>
  );
}
