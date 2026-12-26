"use client";

/**
 * CategoriesSection.js — the Data tab's Categories group: order, visibility, and
 * ranking for values that are not places.
 *
 * When a chart's categories *are* places, the Locations group owns these
 * controls (`GeographySection`). When they are not (a pie of housing types, any
 * bring-your-own-data table), they live here instead, collapsed to keep the
 * sidebar short.
 *
 * Categories come from `config.categoryNames`, which the preview writes back
 * after each load, so the list always names what the chart actually drew.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration from ChartConfigProvider
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group and list row patterns
 */

import React from "react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import {
  CategoryList,
  RankingControls,
  orderedCategories,
} from "@/components/chart-builder/sections/categoryControls";
import { FieldNote } from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";

// How many values show before "Show more".
const COLLAPSED_CATEGORY_COUNT = 5;

/** Only worth rendering once a load has reported what the chart drew. */
export function hasCategories(config) {
  return (config?.categoryNames || []).length > 0;
}

export default function CategoriesSection() {
  const { config, dispatch } = useChartConfig();
  // Version 3 keeps the ranking on the question; version 2 on filters/appearance.
  const v3Ranking = config.version === 3 ? config.question?.calculation?.params?.ranking : undefined;
  const ranking = config.version === 3
    ? {
        enabled: Boolean(v3Ranking),
        topN: v3Ranking?.n ?? 20,
        sort: v3Ranking?.direction === "bottom" ? "ascending" : "value",
      }
    : {
        enabled: config.filters?.topN != null,
        topN: config.filters?.topN ?? 20,
        sort: config.appearance?.sort || "value",
      };
  const { advanced } = useAdvancedMode();
  // Version 3 keeps appearance under presentation; reading `config.appearance`
  // there found nothing, so the panel's order and switches never showed.
  const appearance =
    (config.version === 3 ? config.presentation?.appearance : config.appearance) || {};

  const names = orderedCategories(
    config.categoryNames || [],
    appearance.categoryOrder,
  );

  const hidden = appearance.hiddenCategories || [];

  return (
    <SettingGroup
      label="Categories"
      defaultOpen={false}
      summary={
        hidden.length ? `${names.filter((name) => !hidden.includes(name)).length} of ${names.length}` : names.join(", ")
      }
    >
      <FieldNote>Drag rows to reorder them, and use each switch to show or hide a value.</FieldNote>
      <CategoryList
        names={names}
        collapsed={COLLAPSED_CATEGORY_COUNT}
        reorderable
        hidden={hidden}
        onReorder={(value) => dispatch({ type: "SET_APPEARANCE", key: "categoryOrder", value })}
        onVisibility={(value) =>
          dispatch({ type: "SET_APPEARANCE", key: "hiddenCategories", value })
        }
      />
      {/* Ordering and visibility answer "which values, in what order"; Top/Bottom
          N re-issues that whole arrangement from the data, so it waits for
          Advanced Mode. */}
      {advanced ? (
        <RankingControls
          idPrefix="categories-ranking"
          enabled={ranking.enabled}
          topN={ranking.topN}
          sort={ranking.sort}
          onChange={({ topN, sort }) => dispatch({ type: "SET_RANKING", topN, sort })}
        />
      ) : null}
    </SettingGroup>
  );
}
