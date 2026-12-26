"use client";

/**
 * PalettePicker.js — the color palette dropdown, with each palette's colors
 * beside its name.
 * Official PPIC palettes are always listed first; other choices require Advanced Mode.
 *
 * The comparison cards own per-comparison labels, visibility, and colors. Saved
 * `legendLabels`, `hiddenSeries`, and `seriesColors` are ignored.
 *
 * Props:
 *   seriesNames {string[]} — last-loaded discrete legend names; their count
 *                            sets the colors shown for the automatic palette
 *                            until the chart has loaded
 *   drawnColors {string[]} — the colors the loaded chart draws, for the
 *                            automatic palette
 *   kind {"categorical"|"sequential"|"diverging"} — which palettes to offer,
 *     from `paletteKindFor`. "categorical" (the default) lists the named
 *     categorical palettes; a scale-driven chart type lists the ramps of the
 *     matching kind, with a low-to-high strip under the dropdown. The lists are
 *     disjoint on purpose: a ramp has no cycle to color series from, and a
 *     categorical palette has no stops to interpolate.
 *
 * Exports:
 *   paletteSummary(config, kind) — the chosen palette's name, for the group header
 *
 * Data sources:
 *   - Chart configuration from ChartConfigProvider
 *   - Named palettes and brand color tokens from lib/visualization/palettes.js
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" select and swatch patterns
 */

import React from "react";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import {
  FieldRow,
  SelectControl,
  SwatchRow,
} from "@/components/chart-builder/sections/controls";
import {
  classCountFor,
  classificationFor,
  sampleColors,
  scaleStops,
} from "@/lib/visualization/colorScale";
import {
  DEFAULT_PALETTE,
  defaultRampPalette,
  officialComparisonScheme,
  PALETTES,
  palettesOfKind,
  resolveToken,
} from "@/lib/visualization/palettes";

// Where `rampFor` lands when the active palette declares no stops of its own
// and the chart type has no default ramp (`defaultRampPalette`: maps use the
// guide's). Mirrors its `legacyRampScale`, so the dropdown never names a palette
// the renderer is not using.
const FALLBACK_RAMP = Object.freeze({
  sequential: "sequential-blues",
  diverging: "diverging-redblue",
});

const AUTOMATIC_PPIC = "__automatic_ppic__";
const RAMP_SWATCHES = 5;
const GROUP_WORDS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const RAMP_NAMES = Object.freeze({
  "ppic-map-orange": "Orange",
  "ppic-ramp-orange": "Orange, full range",
  "ppic-diverging-choropleth": "Orange to blue",
});

// ── Names and colors ─────────────────────────────────────────────────

/** A palette's name in the dropdown: official ones by size or by color. */
function paletteName(id) {
  if (id === AUTOMATIC_PPIC) return "Automatic";
  const palette = PALETTES[id];
  if (RAMP_NAMES[id]) return RAMP_NAMES[id];
  if (!palette?.official) return palette?.label;
  if (palette.kind === "categorical") return `${GROUP_WORDS[palette.tokens.length - 1]} groups`;
  return palette.label.replace(/ · .*$/, "");
}

/** Up to ten series colors, or five steps along a ramp. */
function paletteColors(id, { seriesCount, drawnColors }) {
  if (id === AUTOMATIC_PPIC) {
    return drawnColors.length
      ? drawnColors.slice(0, 10)
      : officialComparisonScheme(Math.min(10, seriesCount));
  }
  const palette = PALETTES[id];
  if (palette?.tokens) return palette.tokens.map(resolveToken);
  return sampleColors(scaleStops({ palette: id }, { kind: palette?.kind }), RAMP_SWATCHES);
}

/**
 * The palette the chart draws. `appearance.palette` is one key shared by every
 * chart type, so a view that set a categorical palette on a line and then
 * became a map holds an id the map's list does not contain. Then this is the
 * default the renderer falls back to.
 */
function activePalette(config, kind) {
  const v3 = config.version === 3;
  const appearance = (v3 ? config.presentation?.appearance : config.appearance) || {};
  const chartType = config.presentation?.chartType || config.chartType;
  const automatic = v3 && kind === "categorical";
  if (PALETTES[appearance.palette]?.kind === kind) return appearance.palette;
  if (!appearance.palette && automatic) return AUTOMATIC_PPIC;
  return kind === "categorical"
    ? DEFAULT_PALETTE
    : defaultRampPalette(chartType, kind) || FALLBACK_RAMP[kind];
}

export function paletteSummary(config, kind = "categorical") {
  return paletteName(activePalette(config, kind));
}

// ── Low-to-high strip ────────────────────────────────────────────────

function RampPreview({ appearance, chartType, kind }) {
  const stops = scaleStops(appearance, {
    kind,
    invert: Boolean(appearance.invertScale),
    fallback: defaultRampPalette(chartType, kind),
  });
  const classed = chartType !== "heatmap" && classificationFor(appearance) !== "continuous";
  const colors = sampleColors(stops, classed ? classCountFor(appearance) : RAMP_SWATCHES);
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Low</span>
      <span aria-hidden="true" data-ramp-preview className="flex h-4 flex-1 gap-0.5">
        {colors.map((color, index) => (
          <span key={index} className="flex-1" style={{ backgroundColor: color }} />
        ))}
      </span>
      <span>High</span>
    </div>
  );
}

// ── Component ────────────────────────────────────────────────────────

export default function PalettePicker({
  seriesNames = [],
  drawnColors = [],
  kind = "categorical",
}) {
  const { config, dispatch } = useChartConfig();
  const { advanced } = useAdvancedMode();
  const v3 = config.version === 3;
  const ramp = kind !== "categorical";
  const appearance = (v3 ? config.presentation?.appearance : config.appearance) || {};
  const seriesCount = seriesNames.length || config.seriesCount || 0;
  const selected = activePalette(config, kind);

  const optionFor = (id) => ({
    value: id,
    label: paletteName(id),
    content: (
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
        <span className="truncate">{paletteName(id)}</span>
        <SwatchRow colors={paletteColors(id, { seriesCount, drawnColors })} />
      </span>
    ),
  });
  const ids = palettesOfKind(kind);
  const official = ids.filter((id) => PALETTES[id].official);
  const groups = [
    {
      label: "Official PPIC palettes",
      options: [...(v3 && !ramp ? [AUTOMATIC_PPIC] : []), ...official].map(optionFor),
    },
    ...(advanced
      ? [{
          label: "Other palettes",
          options: ids.filter((id) => !PALETTES[id].official).map(optionFor),
        }]
      : []),
  ];

  const dropdown = (
    <SelectControl
      id="appearance-palette"
      ariaLabel="Color palette"
      value={selected}
      groups={groups}
      onChange={(palette) =>
        dispatch({ type: "SET_PALETTE", palette: palette === AUTOMATIC_PPIC ? null : palette })
      }
    >
      {/* Named here rather than by its menu item, so a saved Advanced Mode
          choice keeps its name after the mode is switched off. A ramp shows its
          colors in the Low to High strip instead. */}
      {ramp ? paletteName(selected) : optionFor(selected).content}
    </SelectControl>
  );

  if (!ramp) return dropdown;
  return (
    <>
      <FieldRow label="Color" htmlFor="appearance-palette">
        {dropdown}
      </FieldRow>
      <RampPreview
        appearance={appearance}
        chartType={config.presentation?.chartType || config.chartType}
        kind={kind}
      />
    </>
  );
}
