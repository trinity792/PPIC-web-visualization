"use client";

/**
 * editorCapabilities.js — what an editor shell can support.
 *
 * A capability says whether a surface can support a tool at all. Advanced Mode
 * (advancedMode.js) says whether this reader wants to see it. The section that
 * owns the tool checks both.
 *
 * Exports:
 *   EditorCapabilitiesProvider  — supplies a set to one editor shell
 *   EditorCapabilitiesBoundary  — supplies one only when no ancestor has
 *   useEditorCapabilities()     — the active set (all false outside a provider)
 *   NO_CAPABILITIES, WORKBENCH_CAPABILITIES, STANDALONE_CAPABILITIES
 *
 * Data sources:
 *   - None (component state / props only)
 */

import React, { createContext, useContext } from "react";

const EditorCapabilitiesContext = createContext(null);

/** Every capability off. The default outside any provider. */
export const NO_CAPABILITIES = Object.freeze({
  presets: false,
  savedViews: false,
  activityLog: false,
  multiChart: false,
});

/**
 * The module workbench. No presets, because this surface never chooses a setting
 * for the reader. No saved views, because a module chart is reproducible from its
 * URL. No activity log, because it records only wizard events.
 */
export const WORKBENCH_CAPABILITIES = Object.freeze({
  ...NO_CAPABILITIES,
  multiChart: true,
});

/**
 * The standalone Visualization Tool. Everything, because bring-your-own-data
 * has no server dataset to fall back on: a saved view is the only way a chart
 * survives a refresh.
 */
export const STANDALONE_CAPABILITIES = Object.freeze({
  presets: true,
  savedViews: true,
  activityLog: true,
  multiChart: true,
});

export function EditorCapabilitiesProvider({ capabilities, children }) {
  return (
    <EditorCapabilitiesContext.Provider value={capabilities}>
      {children}
    </EditorCapabilitiesContext.Provider>
  );
}

export function useEditorCapabilities() {
  return useContext(EditorCapabilitiesContext) || NO_CAPABILITIES;
}

/**
 * A provider that only provides when nothing already does — the capability
 * counterpart to `advancedMode.js`'s `AdvancedModeBoundary`, and for the same
 * reason. `ModuleSidebar` needs a working capability set when rendered on its
 * own; `ModuleWorkbench` needs `ChartContainer`, its sidebar's sibling, to
 * read the identical set so `multiChart` means the same thing in both. See
 * `AdvancedModeBoundary`'s doc comment for the full reasoning.
 */
export function EditorCapabilitiesBoundary({ capabilities, children }) {
  const existing = useContext(EditorCapabilitiesContext);
  if (existing) return children;
  return (
    <EditorCapabilitiesProvider capabilities={capabilities}>
      {children}
    </EditorCapabilitiesProvider>
  );
}

export default EditorCapabilitiesProvider;
