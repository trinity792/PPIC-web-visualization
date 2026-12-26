"use client";

/**
 * DatasetsSection.js — which dataset a chart reads.
 *
 * One control: a radio button per dataset, because a chart reads exactly one. In
 * this app a checkbox always means multi-select (see ChoiceList). The section
 * shows only where there is a choice, which today is Components of Change.
 *
 * Row filters (age group, sex, tenure) are in `TransformSection`. Population and
 * Housing's `provenanceFilter` has no control: the API reads an absent source
 * filter as every vintage.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - lib/visualization/datasetLabels.js (public names for raw source ids)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group and the "Radio Group"
 *     form-control pattern (via ChoiceList)
 */

import React from "react";

import ChoiceList from "@/components/chart-builder/sections/ChoiceList";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";

import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { datasetOptions } from "@/lib/visualization/datasetLabels";

// ── Helpers ──────────────────────────────────────────────────────────

/**
 * Whether this schema has anything for the section to render — a genuine choice
 * between two or more datasets. One dataset is not a choice, and a schema that
 * declares `datasets: []` has deliberately withdrawn the toggle (Age, Sex & Race
 * Projections does exactly that: its source is pinned by geographic level, so
 * offering it twice let a reader pick a contradiction the API rejects).
 */
export function hasDatasetControls(config, schema) {
  return datasetOptions(schema).length > 1;
}

// ── Section ──────────────────────────────────────────────────────────

export default function DatasetsSection() {
  const { config, dispatch, schema } = useChartConfig();
  const options = datasetOptions(schema);
  // The registry gates the header on the same predicate; this keeps the section
  // honest if it is ever mounted directly.
  if (!hasDatasetControls(config, schema)) return null;

  const v3 = config.version === 3;
  const active = v3
    ? config.question?.source ?? options[0]?.id
    : config.filters?.source ?? options[0]?.id;

  function selectDataset(source) {
    if (!v3) {
      dispatch({ type: "SET_FILTER", key: "source", value: source });
      return;
    }

    const geography = config.question?.geography || {};
    const compatibleSubsets = Object.entries(schema.subsetSource || {})
      .filter(([, subsetSource]) => subsetSource === source)
      .map(([subset]) => subset);
    const subset = compatibleSubsets.includes(geography.subset)
      ? geography.subset
      : compatibleSubsets[0] || geography.subset || "";
    dispatch({
      type: "SET_DATASET",
      source,
      geography: {
        subset,
        locations: subset === geography.subset ? geography.locations || [] : [],
      },
    });
  }

  return (
    <SettingGroup
      label="Dataset"
      summary={options.find((option) => option.id === active)?.label}
    >
      {/* One dataset at a time, so radio buttons (a checkbox would promise
          multi-select). Re-picking the active one is a no-op: a chart always
          reads from somewhere. */}
      <ChoiceList
        label="Dataset"
        options={options.map((option) => ({ value: option.id, label: option.label }))}
        selected={active == null ? [] : [active]}
        onChoose={(id) => {
          if (id !== active) selectDataset(id);
        }}
        className="grid"
        rowClassName="flex h-7 cursor-pointer items-center gap-2 text-sm"
      />
    </SettingGroup>
  );
}
