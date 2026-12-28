"use client";

/**
 * useStyleSettings.js — what every Style and Text group reads and writes.
 *
 * A version 3 view keeps its chart type, appearance, labels, and bindings under
 * `presentation`; an older one keeps them at the top level. This hook gives both
 * the same shape, so a group never has to ask which it was handed.
 *
 * Exports:
 *   useStyleSettings()  — { storedConfig, config, chart, chartType, appearance,
 *                           setAppearance(key, value), setLabel(key, value),
 *                           dispatch, schema, advanced, v3 }
 *   useLoadedResult()   — the preview's loaded answer, or null
 *   useDrawnSeries(chartType, build, fallback)
 *                       — [{ id, comparisonId, geographyId, label, color }] of
 *                         the series a model draws
 *   useColorByPlan()    — the loaded chart's Color by plan (colorBy.js), or null
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The loaded answer from PreviewContext
 */

import { useMemo } from "react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { usePreview } from "@/components/chart-builder/wizard/PreviewContext";
import { getChartType } from "@/lib/visualization/chartRegistry";
import { colorByPlanFor } from "@/lib/visualization/colorBy";
import { previewInput } from "@/lib/visualization/previewInput";

export function useStyleSettings() {
  const { config: storedConfig, dispatch, schema } = useChartConfig();
  const { advanced } = useAdvancedMode();
  const v3 = storedConfig.version === 3;
  const config = v3
    ? {
        ...storedConfig,
        chartType: storedConfig.presentation?.chartType,
        appearance: storedConfig.presentation?.appearance || {},
        labels: storedConfig.presentation?.labels || {},
        bindings: storedConfig.presentation?.bindings || {},
      }
    : storedConfig;

  return {
    storedConfig,
    config,
    chart: getChartType(config.chartType),
    chartType: config.chartType,
    appearance: config.appearance || {},
    setAppearance: (key, value) => dispatch({ type: "SET_APPEARANCE", key, value }),
    setLabel: (key, value) => dispatch({ type: "SET_LABEL", key, value }),
    dispatch,
    schema,
    advanced,
    v3,
  };
}

/**
 * The loaded answer. The groups also render outside a PreviewProvider
 * (standalone tests and previews), where `usePreview` throws; the context read
 * itself always runs, so hook order is the same either way.
 */
export function useLoadedResult() {
  try {
    return usePreview()?.result || null;
  } catch {
    return null;
  }
}

/**
 * The series a chart draws, by name and color, from the loaded answer and the
 * current settings, so a control keyed by series name offers exactly what the
 * chart shows. `build` is the chart's model builder,
 * or null when the group has no use for the series of this chart. Before anything has loaded
 * it returns the `fallback` names with no color and no ids.
 */
export function useDrawnSeries(chartType, build, fallback) {
  const { config: storedConfig, schema } = useChartConfig();
  const result = useLoadedResult();
  return useMemo(() => {
    const unloaded = (fallback || []).map((label) => ({ label, color: null }));
    if (!build || storedConfig.version !== 3 || !result?.observations?.length) return unloaded;
    try {
      return build(previewInput(storedConfig, schema, result, chartType)).series.map(
        ({ id, comparisonId, geographyId, label, color }) => ({
          id,
          comparisonId,
          geographyId,
          label,
          color: color || null,
        }),
      );
    } catch {
      return unloaded;
    }
  }, [storedConfig, schema, result, chartType, build, fallback]);
}

/** How the loaded chart splits its colors between two dimensions, or null. */
export function useColorByPlan() {
  const { config, schema } = useChartConfig();
  const result = useLoadedResult();
  return useMemo(() => {
    if (config.version !== 3 || !result?.observations?.length) return null;
    return colorByPlanFor(previewInput(config, schema, result));
  }, [config, schema, result]);
}
