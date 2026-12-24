/**
 * chartPictures.js — every approved chart picture, and the filter it appears under
 * on the review page.
 *
 * The browser tests draw `scenario` of `chart` and compare it with `file`;
 * `tools/build-chart-review.mjs` puts the same pictures on one page. `group` is the
 * chart's tile in the editor's Chart Type section.
 */

/** Drawn from sample data by visualization-v3.spec.js. */
export const FIXTURE_PICTURES = [
  { group: "Line", chart: "line", scenario: "two-lines", file: "line-direct-labels.png", name: "labels two lines directly" },
  { group: "Line", chart: "line", scenario: "five-lines", file: "line-five-series-key.png", name: "falls back to the key with five lines" },
  { group: "Line", chart: "line", scenario: "dashed", file: "line-dashed-range.png", name: "draws the chosen range dashed" },
  { group: "Line", chart: "line", scenario: "frame", file: "line-ppic-frame.png", name: "shows the full PPIC frame" },
  { group: "Line", chart: "line", scenario: "narrow", file: "line-330.png", name: "fits the line chart at 330px" },
  { group: "Bar", chart: "bar", scenario: "eight-comparisons", file: "bar-eight-comparisons.png", name: "fits eight comparisons without overlapping labels" },
  { group: "Bar", chart: "bar", scenario: "horizontal", file: "bar-horizontal.png", name: "matches the approved horizontal Bar layout" },
  { group: "Bar", chart: "bar", scenario: "stacked", file: "bar-stacked.png", name: "matches the approved stacked Bar layout" },
  { group: "Bar", chart: "bar", scenario: "diverging", file: "bar-diverging.png", name: "matches the approved diverging Bar layout" },
  { group: "Bar", chart: "bar", scenario: "values-inside-outside", file: "bar-value-labels.png", name: "labels values inside and outside bars" },
  { group: "Bar", chart: "bar", scenario: "percent-nested", file: "bar-percent-nested.png", name: "stacks to 100 percent with nested row groups" },
  { group: "Bar", chart: "bar", scenario: "fifty-categories", file: "bar-fifty-categories.png", name: "turns labels for fifty categories" },
  { group: "Bar", chart: "bar", scenario: "negative-nested", file: "bar-negative-nested.png", name: "nests categories around negative values" },
  { group: "Bar", chart: "bar", scenario: "stacked-direct", file: "bar-stacked-direct.png", name: "names stacked series directly" },
  { group: "Bar", chart: "bar", scenario: "nine-regions", file: "bar-nine-regions.png", name: "angles labels for nine regions" },
  { group: "Range", chart: "dumbbell", scenario: "long-rows", file: "range-long-rows.png", name: "wraps long row labels" },
  { group: "Range", chart: "dumbbell", scenario: "grouped-rows", file: "range-grouped-rows.png", name: "groups range rows by location" },
  { group: "Range", chart: "dumbbell", scenario: "point-values", file: "range-point-values.png", name: "labels range values outside each row" },
  { group: "Range", chart: "dumbbell", scenario: "arrows", file: "range-arrows.png", name: "draws range arrows with the axis on top" },
  { group: "Scatter", chart: "dotPlot", scenario: "default", file: "dot-plot.png", name: "matches the approved Dot plot layout" },
  { group: "Forest", chart: "forest", scenario: "default", file: "forest.png", name: "matches the approved Forest layout" },
  { group: "Scatter", chart: "scatter", scenario: "default", file: "scatter.png", name: "matches the approved Scatter layout" },
  { group: "Scatter", chart: "bubble", scenario: "default", file: "bubble.png", name: "matches the approved Bubble layout" },
  { group: "Heatmap", chart: "heatmap", scenario: "cell-values", file: "heatmap-cell-values.png", name: "prints cell values and leaves a missing one empty" },
  { group: "Pie", chart: "pie", scenario: "default", file: "pie.png", name: "matches the approved Pie layout" },
  { group: "Pie", chart: "pie", scenario: "long-slice", file: "pie-leader-line.png", name: "labels a slice with a leader line" },
  { group: "Maps", chart: "choroplethMap", scenario: "default", file: "choropleth.png", name: "matches the approved Choropleth layout" },
  { group: "Maps", chart: "symbolMap", scenario: "default", file: "symbol-map.png", name: "matches the approved Symbol map layout" },
];

/** Drawn on the real tool page by visualization-tool-dataset-range.spec.js. */
export const PASTED_DATA_PICTURE = {
  group: "Line",
  file: "byod-wide-monthly-shares.png",
  name: "draws a pasted monthly table",
};

export const CHART_PICTURES = [...FIXTURE_PICTURES, PASTED_DATA_PICTURE];
