export const SETTINGS_COPY = Object.freeze({
  outcomes: Object.freeze({
    purpose: "Select the measure that every comparison uses.",
  }),
  calculation: Object.freeze({
    purpose: "Select how the service expresses the outcome, such as an actual value or a change.",
  }),
  time: Object.freeze({
    purpose: "Select the reporting periods that answer the question.",
  }),
  comparisons: Object.freeze({
    purpose: "Define up to 10 populations that use the same outcome.",
  }),
  comparisonPresentation: Object.freeze({
    purpose: "Show loaded comparisons together or in tabs without changing the question.",
  }),
  rankBy: Object.freeze({ purpose: "Choose the chart measure used to rank places; other measures follow the retained places." }),
  ranking: Object.freeze({
    purpose: "Limit the display to the highest or lowest calculated values.",
  }),
  benchmarkDifference: Object.freeze({
    purpose: "Subtract an aligned benchmark value from each observation.",
  }),
  seriesBinding: Object.freeze({
    purpose: "Assign an imported dimension to a renderer's series role.",
  }),
  comparisonLegendLabel: Object.freeze({
    purpose: "Replace a comparison's derived legend label with approved display text.",
  }),
  comparisonColor: Object.freeze({
    purpose: "Keep an official PPIC color attached to one stable comparison id.",
  }),
  comparisonVisibility: Object.freeze({
    purpose: "Hide a comparison from the chart without removing its data.",
  }),
  customDivergingStops: Object.freeze({
    purpose: "Select approved shades for a diverging value scale.",
  }),
  showSource: Object.freeze({
    purpose: "Show or hide the gray box under the chart that cites the data source and any footnote.",
  }),
  dashedRange: Object.freeze({
    purpose: "Draw a line chart's lines dashed between two chosen periods, such as projected years.",
  }),
  showValueLabels: Object.freeze({
    purpose: "Write each bar's value on or just past the bar.",
  }),
  valueLabelSeries: Object.freeze({
    purpose: "Label every series, or only one, for example only the latest year.",
  }),
  valueLabelPosition: Object.freeze({
    purpose: "Put value labels inside or outside the bars; Auto chooses, and moves a label that does not fit.",
  }),
  showStackTotals: Object.freeze({
    purpose: "Write each stacked bar's total just past the end of the stack.",
  }),
  barSort: Object.freeze({
    purpose: "Order bars as the data arrives, largest first, or smallest first. Dragging locations sets a custom order instead.",
  }),
  rangeStyle: Object.freeze({
    purpose: "Draw each range as two dots joined by a light bar, or as an arrow from the first period to the second.",
  }),
  valueAxisPosition: Object.freeze({
    purpose: "Put the range chart's value axis below the rows or above them.",
  }),
  pointLabelEnds: Object.freeze({
    purpose: "Write the values at both ends of each range, or only at the start or the end.",
  }),
  markerSize: Object.freeze({
    purpose: "Make the dot plot's dots larger or smaller.",
  }),
  pointLabelSeries: Object.freeze({
    purpose: "With point values on, choose which of the dot plot's series show their values.",
  }),
  pointLabels: Object.freeze({
    purpose: "Name each point beside it wherever the name fits, or show names only on hover.",
  }),
  hole: Object.freeze({
    purpose: "Cut a hole in the middle of the pie to make it a donut. At 0 the pie is full.",
  }),
  fitAxes: Object.freeze({
    purpose: "Fit both axes to the data. Off, the vertical axis starts at zero and only the horizontal axis fits the data.",
  }),
  seriesOrder: Object.freeze({
    purpose: "Drag the series (such as years) into the order their bars take within each group, and up a stack.",
  }),
  categoryAxis: Object.freeze({
    purpose: "Draw one bar per location, or one bar per period along the axis.",
  }),
  colorBy: Object.freeze({
    purpose: "Give each comparison, location, or year a color, and show the other one with shades of it.",
  }),
  colorFamilies: Object.freeze({
    purpose: "Choose the color whose shades one comparison, location, or year uses.",
  }),
  showCellValues: Object.freeze({
    purpose: "Print each heatmap cell's value inside it, in white or dark gray, whichever reads better.",
  }),
  classification: Object.freeze({
    purpose: "Color places by class: quantiles put the same number of places in each color, equal intervals split the value range evenly, custom uses breaks you type, and continuous shades along the ramp.",
  }),
  classBreaks: Object.freeze({
    purpose: "Type the value where each class starts, one per class after the first, to match a published map's key.",
  }),
  bins: Object.freeze({
    purpose: "How many colors the map's classes use, from 3 to 7.",
  }),
  hideGridLines: Object.freeze({
    purpose: "Show or remove the light grid lines inside the plot. The axes and their labels stay.",
  }),
  hideXAxis: Object.freeze({
    purpose: "Show the horizontal axis, or remove it when its labels are not needed.",
  }),
  comparisonGeographyOverride: Object.freeze({
    purpose: "Use other places for one comparison instead of the chart's.",
  }),
  comparisonTimeOverride: Object.freeze({
    purpose: "Use other years for one comparison instead of the chart's.",
  }),
});
