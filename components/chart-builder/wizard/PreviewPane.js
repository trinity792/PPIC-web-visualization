"use client";

/**
 * PreviewPane.js — the wizard's right-column chart preview.
 *
 * Renders the shared PreviewContext state (loading / invalid / empty / error /
 * ready) and draws the chart through ChartRenderer, which picks Plotly or visx
 * from the result's renderer tag. A visx chart sits inside ChartFrame and hands
 * an export handle (its frame, plus a way to draw it again at the export size)
 * up to the context. A map sits in the same frame and hands up its frame and
 * Plotly graph div together; any other Plotly chart hands up its graph div. Either way the
 * The editor footer drives image export off the same rendered figure.
 *
 * Props:
 *   embedded {boolean} — whether the pane is rendering inside an iframe
 *
 * Data sources:
 *   - components/chart-builder/wizard/PreviewContext.js
 *
 * UI Kit reference:
 *   - Reuses GraphTabs for the shared pill-tab filter row
 */

import React from "react";

import {
  AlertCircle,
  ChartBar,
  ChartBarIncreasing,
  ChartColumnBig,
  ChartGantt,
  ChartNoAxesGantt,
  ChartPie,
  ChartScatter,
  Grid3x3,
  LoaderCircle,
  Table,
} from "lucide-react";

import CaliforniaCountiesOutline from "@/components/charts/CaliforniaCountiesOutline";
import DataTableView from "@/components/charts/DataTableView";
import ChartFrame from "@/components/charts/ChartFrame";
import ChartRenderer from "@/components/charts/ChartRenderer";
import GraphTabs from "@/components/charts/GraphTabs";
import { renderOffscreen } from "@/components/charts/renderOffscreen";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/components/ui/utils";

import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { roleLabel } from "@/components/chart-builder/sections/OutcomeSection";
import { usePreview } from "@/components/chart-builder/wizard/PreviewContext";
import { useEditData } from "@/components/chart-builder/wizard/EditDataContext";
import { Button } from "@/components/ui/button";
import { CHART_HEIGHTS } from "@/lib/constants";
import { CHART_STYLE } from "@/lib/visualization/chartStyle";
import { applyFinding } from "@/lib/tabular/cleanTable";
import { tabValues } from "@/lib/tabular/toSeries";
import { getChartType } from "@/lib/visualization/chartRegistry";
import { inlineTableOf } from "@/lib/visualization/inlineQuestion";
import { doubleCountedTotals } from "@/lib/visualization/inlineTotals";
import { missingQuestionSelections } from "@/lib/visualization/questionReadiness";
import { unsetRoles } from "@/lib/visualization/validation";

/**
 * The skeleton a chart type draws while it waits. Bar is the
 * one type whose shape depends on config as well as descriptor: its declared
 * "bars" flips to "barsHorizontal" when the reader has set a horizontal
 * orientation, so a horizontal bar chart doesn't wait behind a vertical
 * placeholder. Falls back to "bars" for an unknown chart type rather than
 * throwing.
 */
function skeletonShapeFor(chartType, appearance = {}) {
  const declared = getChartType(chartType)?.skeletonShape || "bars";
  if (declared === "bars" && appearance.orientation === "horizontal") {
    return "barsHorizontal";
  }
  return declared;
}

/**
 * One oversized Lucide icon per shape. The icons carry the whole drawing, so
 * there is no hand-built geometry to keep in sync with the real renderers —
 * a skeleton only has to say "a chart of this kind is coming".
 *
 * `map` is deliberately absent: the two map types draw the California county
 * outline instead, which no icon set has.
 */
const SKELETON_SHAPE_ICONS = {
  bars: ChartColumnBig,
  barsHorizontal: ChartBar,
  line: ChartBarIncreasing,
  gantt: ChartGantt,
  ganttNoAxes: ChartNoAxesGantt,
  scatter: ChartScatter,
  grid: Grid3x3,
  pie: ChartPie,
  table: Table,
};

/**
 * The shape itself, scaled up and pulsing.
 *
 * Tinted with `text-muted-foreground/30` rather than the `bg-accent` the
 * `Skeleton` primitive uses: accent is tuned for large filled blocks and all
 * but disappears as a thin stroke, and every shape here is stroke art. The
 * stroke is thinned from Lucide's default 2 because these render ~10x their
 * design size, where an unscaled stroke reads as a heavy blob.
 */
function SkeletonShape({ shape }) {
  const Icon = SKELETON_SHAPE_ICONS[shape];
  return (
    <div
      data-skeleton-shape={shape}
      aria-hidden="true"
      className="flex min-h-0 flex-1 animate-pulse items-center justify-center text-muted-foreground/30"
    >
      {shape === "map" ? (
        <CaliforniaCountiesOutline className="h-60 w-60 max-h-full max-w-full" />
      ) : (
        <Icon className="h-52 w-52 max-h-full max-w-full" strokeWidth={1.25} />
      )}
    </div>
  );
}

/**
 * The pre-render placeholder: a shape naming the chart type waiting on
 * settings, so the container reads as *this* chart waiting rather than as a
 * failure or a stalled load. Shown where the provider defers its first fetch
 * and where the chart is not yet fully encoded (the module workbench); it is
 * decorative, hence aria-hidden with one status label.
 *
 * Props:
 *   shape   {string} — one of chartRegistry.js's SKELETON_SHAPES; defaults to
 *     "bars" so a fabricated/unknown chart type still renders something.
 *   message {string} — the caption under the frame; defaults to the generic
 *     prompt when nothing more specific is known.
 */
function ChartSkeleton({ shape = "bars", message }) {
  // An unregistered shape falls back to bars rather than rendering nothing —
  // the skeleton is the only thing on screen at this point.
  const resolved = shape === "map" || SKELETON_SHAPE_ICONS[shape] ? shape : "bars";
  return (
    <div
      role="status"
      aria-label="Chart preview — adjust a setting to build this chart"
      className="flex min-h-72 w-full flex-col justify-end gap-3 self-stretch p-4 sm:p-6"
    >
      <SkeletonShape shape={resolved} />
      <p className="text-center text-sm text-muted-foreground">
        {message || "Choose your settings to build this chart."}
      </p>
    </div>
  );
}

/** "X-Axis", "X-Axis and Y-Axis", "X-Axis, Y-Axis, and Series". */
function listLabels(labels) {
  if (labels.length <= 1) return labels[0] || "";
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

/**
 * Name the encodings the chart is still waiting on, so the skeleton tells the
 * reader what to do rather than only that something is missing. Falls back to
 * the generic caption when the findings carry no role (a preset-level
 * requirement with no named role, say).
 */
function unconfiguredMessage(config, schema) {
  if (config.version === 3) {
    const labels = missingQuestionSelections(config, schema);
    return labels.length
      ? `Select ${listLabels(labels)} to build this chart.`
      : null;
  }
  const labels = unsetRoles(config.validation).map((role) =>
    roleLabel(role, config.chartType),
  );
  return labels.length ? `Set ${listLabels(labels)} to build this chart.` : null;
}

function gridClass(layout, count) {
  // 2x1 is "Stacked": one column, two rows. Only 1x2 and 2x2 go two-wide. This
  // must own the column count outright — a later `lg:grid-cols-1` override loses
  // the tie to `lg:grid-cols-2` in Tailwind's stylesheet order.
  if (count <= 1 || layout === "1x1" || layout === "2x1") return "grid-cols-1";
  return "grid-cols-1 lg:grid-cols-2";
}

function slotHeight(layout, count) {
  if (count <= 1) return CHART_HEIGHTS.default;
  if (layout === "2x2" || count > 2) return 300;
  return 380;
}

/**
 * A visx chart in its frame. With `height` null the drawing fills whatever
 * height the frame is given (the export copy sets the frame's whole height).
 */
function VisxFrame({ result, height, className = "", frameRef = null }) {
  return (
    <ChartFrame
      ref={frameRef}
      labels={result.frame?.labels}
      appearance={result.frame?.appearance}
      observations={result.frame?.observations}
      sourceCitations={result.frame?.sourceCitations}
      topicNotes={result.frame?.topicNotes}
      summary={result.model?.summary ?? null}
      legend={result.model?.key ?? null}
      height={height}
      fitContent={Boolean(result.model?.fitContent)}
      className={className}
    >
      {({ width, height: drawingHeight }) => (
        <ChartRenderer result={result} width={width} height={drawingHeight} />
      )}
    </ChartFrame>
  );
}

/**
 * A map in the PPIC frame: Plotly draws the geography,
 * and ChartFrame draws the title, the key (classes or a scale bar), and the
 * source box around it, as for the visx charts. `onHandle` receives the
 * export handle once both the frame and Plotly's graph div exist.
 */
function MapFrame({ result, height, className = "", embedded = false, onHandle = null }) {
  const figureRef = React.useRef(null);
  const graphDivRef = React.useRef(null);
  const report = () => {
    if (!onHandle) return;
    onHandle(
      figureRef.current && graphDivRef.current
        ? mapExportHandle(result, figureRef.current, graphDivRef.current)
        : null,
    );
  };
  return (
    <ChartFrame
      ref={(figure) => {
        figureRef.current = figure;
        report();
      }}
      labels={result.frame?.labels}
      appearance={result.frame?.appearance}
      observations={result.frame?.observations}
      sourceCitations={result.frame?.sourceCitations}
      topicNotes={result.frame?.topicNotes}
      summary={result.summary ?? null}
      legend={result.key ?? null}
      height={height}
      aspectRatio={result.aspectRatio ?? null}
      className={className}
    >
      {({ height: drawingHeight }) => (
        <ChartRenderer
          result={result}
          height={drawingHeight}
          embedded={embedded}
          onGraphDiv={(graphDiv) => {
            graphDivRef.current = graphDiv;
            report();
          }}
        />
      )}
    </ChartFrame>
  );
}

/**
 * What image export needs from a framed map: the frame on screen, Plotly's
 * graph div for the map itself, and a way to draw both again off screen at
 * the export size (the copy's own graph div is the one exported then).
 */
function mapExportHandle(result, element, graphDiv) {
  return {
    renderer: "plotly",
    chartType: result.chartType,
    graphDiv,
    element,
    renderAtSize: async ({ width, height, padding }) => {
      const rendered = await renderOffscreen(
        <MapFrame result={result} height={null} className="h-full" embedded />,
        { width, height, padding },
      );
      return { ...rendered, graphDiv: rendered.element.querySelector(".js-plotly-plot") };
    },
  };
}

/**
 * What image export needs from a visx chart (lib/export/exportImage.js): the
 * frame on screen, and a way to draw the same chart off screen at an exact
 * export width and height.
 */
function visxExportHandle(result, element) {
  return {
    renderer: "visx",
    chartType: result.chartType,
    element,
    renderAtSize: ({ width, height, padding }) =>
      renderOffscreen(<VisxFrame result={result} height={null} className="h-full" />, {
        width,
        height,
        padding,
      }),
  };
}

// Pasted-data notices that the reader fixes in the table itself.
const DATA_ISSUE_CODES = new Set(["inlineRowsShareMapping", "inlineMixedUnits", "inlineManySeries"]);

function ChartSlot({ preview, layout, multi, embedded, fill, onGraphDiv }) {
  const { dispatch, schema } = useChartConfig();
  const { advanced } = useAdvancedMode();
  // Inside the Visualization Tool's Edit step, a pasted-data problem links to
  // the data grid; elsewhere there is no link.
  const editData = useEditData();
  const {
    id,
    name,
    active,
    config,
    renderChartType,
    status,
    error,
    notice,
    plotly,
    renderError,
  } = preview;
  const v3 = config.version === 3;
  const chartType = config.presentation?.chartType || config.chartType;
  const appearance = config.presentation?.appearance || config.appearance;
  const height = slotHeight(layout, multi ? 2 : 1);
  const tabColumn = config.filters?.tabColumn;
  const tabs = tabValues(
    config.data?.inline,
    tabColumn,
    config.filters?.tabOrder,
  );
  const resolvedTabs = tabs.length
    ? tabs
    : preview.result?.tabOptions || config.tabOptions || [];
  const tabValue =
    preview.result?.tabValue ?? config.filters?.tabValue ?? resolvedTabs[0];
  const comparisonOptions = v3 && config.presentation?.comparisonPresentation === "tabs"
    ? (config.question?.comparisons || [])
      .filter(
        (comparison) =>
          config.presentation?.comparisonVisibility?.[comparison.id] !== false,
      )
      .map((comparison) => ({
        value: comparison.id,
        label:
          preview.result?.comparisons?.find((entry) => entry.id === comparison.id)?.label ||
          comparison.customLabel ||
          comparison.label ||
          comparison.id,
        disabled:
          preview.result?.comparisons?.find((entry) => entry.id === comparison.id)?.status ===
          "invalid",
      }))
    : [];
  const periodOptions =
    v3 &&
    config.question?.time?.contract === "selectedSnapshots" &&
    ["choroplethMap", "pie", "symbolMap"].includes(chartType) &&
    (preview.result?.periods || []).length > 1
    ? preview.result.periods
    : [];
  // Shared rows are a mapping diagnostic for fine-tuning in Advanced Mode.
  const comparisonIssues = (preview.result?.issues || []).filter(
    (issue) => ["comparison", "information", "warning"].includes(issue.level) &&
      (issue.code !== "inlineRowsShareMapping" || advanced),
  );

  // Only where the reader can act on it: never in an embed or an export.
  const totals = editData ? doubleCountedTotals(config) : null;

  return (
    <div
      // No orange ring on the active chart: in a workspace
      // the slot header's "Editing" button already marks it. A lone chart has
      // no border of its own, since the workbench and wizard already set it in
      // a card; only a workspace's charts get one
      // each. A chart that fills its embed has none, as an exported image.
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden bg-background",
        fill ? "min-h-0 flex-1" : "min-h-72",
        multi && !fill && "rounded-lg border border-border",
      )}
    >
      {multi && !embedded ? (
        <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
          <span className="truncate text-xs font-medium text-muted-foreground">
            {name}
          </span>
          <button
            type="button"
            className={cn(
              "rounded-md px-2 py-1 text-xs transition-colors",
              active
                ? "bg-ppic-orange-100 text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => dispatch({ type: "SET_ACTIVE_CHART", chartId: id })}
          >
            {active ? "Editing" : "Edit"}
          </button>
        </div>
      ) : null}

      {tabColumn && resolvedTabs.length ? (
        <GraphTabs
          options={resolvedTabs}
          value={tabValue}
          onValueChange={(value) =>
            dispatch({
              type: "SET_FILTER",
              chartId: id,
              key: "tabValue",
              value,
            })
          }
          ariaLabel={`Filter chart by ${tabColumn}`}
          className={cn("px-3 pt-2", embedded && "px-2")}
        />
      ) : null}

      {/* One comparison has nothing to switch to, so no lone tab. */}
      {comparisonOptions.length > 1 ? (
        <GraphTabs
          options={comparisonOptions}
          value={
            comparisonOptions.some(
              (option) => option.value === config.presentation.activeTab,
            )
              ? config.presentation.activeTab
              : comparisonOptions[0]?.value
          }
          onValueChange={(value) =>
            dispatch({ type: "SET_ACTIVE_TAB", chartId: id, value })
          }
          ariaLabel="Comparison"
          className={cn("px-3 pt-2", embedded && "px-2")}
        />
      ) : null}

      {periodOptions.length ? (
        <label className="flex items-center gap-2 px-3 pt-2 text-xs text-muted-foreground">
          Period
          <select
            aria-label="Period"
            value={config.presentation?.activePeriod ?? periodOptions.at(-1)}
            onChange={(event) => {
              const value = periodOptions.find(
                (period) => String(period) === event.target.value,
              );
              dispatch({ type: "SET_ACTIVE_PERIOD", chartId: id, value });
            }}
          >
            {periodOptions.map((period) => (
              <option key={period} value={period}>{period}</option>
            ))}
          </select>
        </label>
      ) : null}

      {comparisonIssues.length ? (
        <div className="mx-3 mt-2 grid gap-1 text-xs text-muted-foreground" role="status">
          {comparisonIssues.map((issue, index) => (
            <p
              key={`${issue.code}-${issue.comparisonId || "chart"}-${index}`}
              className={issue.level === "warning" ? "font-medium text-foreground" : undefined}
            >
              {issue.message}
              {editData && DATA_ISSUE_CODES.has(issue.code) ? (
                <>
                  {" "}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs"
                    onClick={() => editData.openData(issue.columns?.length ? { column: issue.columns[0] } : {})}
                  >
                    Fix in data
                  </Button>
                </>
              ) : null}
            </p>
          ))}
        </div>
      ) : null}

      {totals ? (
        <p className="mx-3 mt-2 text-xs font-medium text-foreground" role="status">
          {totals.message}{" "}
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => dispatch({
              type: "SET_DATA_SOURCE",
              source: "inline",
              inline: applyFinding(inlineTableOf(config), totals),
            })}
          >
            {totals.action.label}
          </Button>
        </p>
      ) : null}

      {/* Bottom padding matches the sides, so the chart's gray source box
          does not sit flush against the container's bottom border. */}
      <div
        className={cn(
          "flex min-h-0 flex-1 justify-center overflow-hidden",
          fill ? "items-stretch" : "items-center px-2 pt-2 pb-2 sm:px-4 sm:pb-4",
        )}
      >
        {status === "idle" ? (
          <ChartSkeleton shape={skeletonShapeFor(chartType, appearance)} />
        ) : null}
        {status === "unconfigured" ? (
          <div className="grid w-full justify-items-center gap-2">
            <ChartSkeleton
              shape={skeletonShapeFor(chartType, appearance)}
              message={unconfiguredMessage(config, schema)}
            />
            {/* Often the table, not the mapping, is what needs fixing. */}
            {editData && config.question?.dataset?.kind === "inline" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => editData.openData()}>
                Fix in data
              </Button>
            ) : null}
          </div>
        ) : null}
        {status === "loading" ? (
          <div role="status" className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
            Loading visualization…
          </div>
        ) : null}
        {status === "invalid" && notice ? (
          notice.incompatible ? (
            <Alert variant="destructive" className="max-w-xl">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>This chart doesn’t fit your data</AlertTitle>
              <AlertDescription>
                <p>{notice.message}</p>
                {notice.suggestion ? <p>{notice.suggestion}</p> : null}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="max-w-md text-center text-muted-foreground">
              {notice.message}
            </div>
          )
        ) : null}
        {status === "invalid" && !notice ? (
          <div className="max-w-md text-center text-muted-foreground">
            Resolve the configuration errors in the editor to render this view.
          </div>
        ) : null}
        {status === "empty" ? (
          <div className="max-w-md text-center text-muted-foreground">
            No data is available for this combination of fields, geography, source,
            and period.
          </div>
        ) : null}
        {status === "error" || renderError ? (
          <Alert variant="destructive" className="max-w-xl">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Visualization could not be loaded</AlertTitle>
            <AlertDescription>
              <p>{error?.message || renderError?.message}</p>
              {error?.source ? <p>Source: {error.source}</p> : null}
              {renderError ? <p>Source: chart rendering adapter</p> : null}
              <p>Try refreshing or adjust the editor selections.</p>
            </AlertDescription>
          </Alert>
        ) : null}
        {status === "ready" && plotly?.table && !renderError ? (
          <div className="h-full min-h-72 w-full">
            <DataTableView
              table={plotly.table}
              appearance={config.presentation?.appearance || config.appearance}
            />
          </div>
        ) : null}
        {status === "ready" && plotly?.renderer === "visx" && !renderError ? (
          <VisxFrame
            key={renderChartType || chartType}
            result={plotly}
            // Filling an embed, the iframe's height sets the drawing's, exactly
            // as the export copy does, so an embed and an image of one size match.
            height={fill ? null : height}
            className={fill ? "h-full" : ""}
            frameRef={(figure) =>
              onGraphDiv(id, figure ? visxExportHandle(plotly, figure) : null)
            }
          />
        ) : null}
        {status === "ready" && plotly?.data && plotly.renderer !== "visx" && plotly.frame && !renderError ? (
          <MapFrame
            key={renderChartType || chartType}
            result={plotly}
            height={fill ? null : height}
            className={fill ? "h-full" : ""}
            embedded={embedded}
            onHandle={(handle) => onGraphDiv(id, handle)}
          />
        ) : null}
        {status === "ready" && plotly?.data && plotly.renderer !== "visx" && !plotly.frame && !renderError ? (
          <ChartRenderer
            key={renderChartType || chartType}
            result={plotly}
            height={height}
            embedded={embedded}
            onGraphDiv={(graphDiv) => onGraphDiv(id, graphDiv)}
          />
        ) : null}
      </div>
    </div>
  );
}

export default function PreviewPane({ embedded = false }) {
  const { workspace } = useChartConfig();
  const { previews, setGraphDiv } = usePreview();
  const charts = previews || [];
  const layout = workspace?.layout || "1x1";
  const multi = charts.length > 1;
  // One embedded chart fills the iframe, inset by the same white margin an
  // exported image has; a workspace grid keeps its own row heights.
  const fill = embedded && !multi;

  if (fill) {
    return (
      <div
        className="flex h-svh w-full flex-col overflow-hidden"
        style={{ padding: CHART_STYLE.imagePadding }}
      >
        {charts.map((preview) => (
          <ChartSlot
            key={preview.id}
            preview={preview}
            layout={layout}
            multi={false}
            embedded
            fill
            onGraphDiv={setGraphDiv}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid min-h-130 w-full gap-3 overflow-hidden",
        embedded && "p-3",
        gridClass(layout, charts.length),
      )}
    >
      {charts.map((preview) => (
        <ChartSlot
          key={preview.id}
          preview={preview}
          layout={layout}
          multi={multi}
          embedded={embedded}
          onGraphDiv={setGraphDiv}
        />
      ))}
    </div>
  );
}
