const base = (id, label, section, mode, classification, configPath, consumer, extras = {}) =>
  Object.freeze({
    id,
    label,
    section,
    mode,
    classification,
    charts: "all",
    datasets: "all",
    values: "See resolved chart and dataset capabilities",
    configPath,
    consumer,
    chartSwitchPolicy: classification === "question" ? "keep" : "remember",
    documentationId: id,
    approval: "approved",
    ...extras,
  });

const SETTINGS = Object.freeze([
  base("outcomes", "Outcome", "Measure", "standard", "question", "question.outcomes", "lib/data/visualization/executeQuestion.js"),
  base("calculation", "Transformation", "Measure", "standard", "question", "question.calculation.id", "lib/data/visualization/calculationRegistry.js"),
  base("time", "Years", "Years", "standard", "question", "question.time", "components/chart-builder/sections/TimeSection.js", { chartSwitchPolicy: "clear" }),
  base("comparisons", "Comparisons", "Comparisons", "standard", "question", "question.comparisons", "lib/data/visualization/executeQuestion.js"),
  base("comparisonPresentation", "Show", "Comparisons", "standard", "presentation", "presentation.comparisonPresentation", "lib/visualization/lineSeries.js"),
  base("rankBy", "Rank by", "Locations", "advanced", "question", "question.calculation.params.ranking.role", "lib/data/visualization/executeQuestion.js"),
  base("ranking", "Ranked values", "Locations", "standard", "question", "question.calculation.params.ranking", "lib/data/visualization/rankObservations.js"),
  base("benchmarkDifference", "Difference from benchmark", "Measure", "advanced", "question", "question.calculation.params.benchmark", "lib/data/visualization/calculationRegistry.js"),
  base("seriesBinding", "Series binding", "Measure", "advanced", "presentation", "presentation.bindings.series", "lib/tabular/toObservations.js"),
  base("comparisonLegendLabel", "Comparison name", "Comparisons", "standard", "question", "question.comparisons[].customLabel", "lib/visualization/comparisons.js"),
  base("comparisonColor", "Comparison color", "Comparisons", "advanced", "question", "question.comparisons[].color", "lib/visualization/palettes.js"),
  base("comparisonVisibility", "Comparison visibility", "Comparisons", "standard", "presentation", "presentation.comparisonVisibility", "lib/visualization/lineSeries.js"),
  base("customDivergingStops", "Pick my own colors", "Colors", "standard", "presentation", "presentation.appearance.divergingStops", "lib/visualization/palettes.js"),
  base("showSource", "Show source and notes", "Source and notes", "standard", "presentation", "presentation.appearance.showSource", "components/charts/ChartFrame.js"),
  base("dashedRange", "Dashed lines for a range of years", "Lines", "standard", "presentation", "presentation.appearance.dashedRange", "lib/visualization/models/lineModel.js", { charts: ["line"] }),
  base("showValueLabels", "Show values", "Bars", "standard", "presentation", "presentation.appearance.showValueLabels", "lib/visualization/models/barModel.js", { charts: ["bar"], values: "On or off (off by default)" }),
  base("valueLabelSeries", "Label", "Bars", "standard", "presentation", "presentation.appearance.valueLabelSeries", "lib/visualization/models/barModel.js", { charts: ["bar"], values: "All series, or one series by name" }),
  base("valueLabelPosition", "Position", "Bars", "standard", "presentation", "presentation.appearance.valueLabelPosition", "lib/visualization/models/barModel.js", { charts: ["bar"], values: ["automatic", "inside", "outside"] }),
  base("showStackTotals", "Show total on each bar", "Bars", "standard", "presentation", "presentation.appearance.showStackTotals", "lib/visualization/models/barModel.js", { charts: ["bar"], values: "On or off, for stacked bars (off by default)" }),
  base("barSort", "Sort", "Bars", "standard", "presentation", "presentation.appearance.sort", "lib/visualization/models/barModel.js", { charts: ["bar"], values: ["data", "descending", "ascending"] }),
  base("rangeStyle", "Style", "Range", "standard", "presentation", "presentation.appearance.rangeStyle", "lib/visualization/models/rangeModel.js", { charts: ["dumbbell"], values: ["dots", "arrow"] }),
  base("valueAxisPosition", "Position", "X axis", "standard", "presentation", "presentation.appearance.valueAxisPosition", "lib/visualization/models/rangeModel.js", { charts: ["dumbbell"], values: ["bottom", "top"] }),
  base("pointLabelEnds", "Label", "Range", "standard", "presentation", "presentation.appearance.pointLabelEnds", "lib/visualization/models/rangeModel.js", { charts: ["dumbbell"], values: ["both", "start", "end"] }),
  base("markerSize", "Marker size", "Dots", "standard", "presentation", "presentation.appearance.markerSize", "lib/visualization/models/dotPlotModel.js", { charts: ["dotPlot"], values: "Dot diameter in px, 6 to 20 (9 by default)" }),
  base("pointLabelSeries", "Show values for", "Dots", "standard", "presentation", "presentation.appearance.pointLabelSeries", "lib/visualization/models/dotPlotModel.js", { charts: ["dotPlot"], values: "Each drawn series on or off (all on by default)" }),
  base("pointLabels", "Point labels", "Points", "standard", "presentation", "presentation.appearance.pointLabels", "lib/visualization/models/pointModel.js", { charts: ["scatter", "bubble"], values: ["automatic", "off"] }),
  base("hole", "Size", "Donut hole", "standard", "presentation", "presentation.appearance.hole", "lib/visualization/models/pieModel.js", { charts: ["pie"], values: "Share of the radius, 0 to 0.6 (0, a full pie, by default)" }),
  base("fitAxes", "Fit both axes to the data", "Points", "standard", "presentation", "presentation.appearance.fitAxes", "lib/visualization/models/pointModel.js", { charts: ["scatter", "bubble"], values: "On or off (off: the vertical axis starts at zero)" }),
  base("seriesOrder", "Order within each group", "Bars", "standard", "presentation", "presentation.appearance.seriesOrder", "lib/visualization/models/barModel.js", { charts: ["bar"], values: "Series names in a dragged order (data order by default)" }),
  base("categoryAxis", "Bars along", "Bars", "standard", "presentation", "presentation.appearance.categoryAxis", "lib/visualization/models/barModel.js", { charts: ["bar"], values: ["location", "period"] }),
  base("colorBy", "Color by", "Colors", "standard", "presentation", "presentation.appearance.colorBy", "lib/visualization/colorBy.js", { charts: ["line", "bar"], values: ["series", "comparison", "location", "period"] }),
  base("colorFamilies", "Color for each group", "Colors", "standard", "presentation", "presentation.appearance.colorFamilies", "lib/visualization/colorBy.js", { charts: ["line", "bar"], values: "A color family for each comparison, location, or year (automatic by default)" }),
  base("showCellValues", "Show cell values", "Cells", "standard", "presentation", "presentation.appearance.showCellValues", "lib/visualization/models/heatmapModel.js", { charts: ["heatmap"], values: "On or off (off by default)" }),
  base("classification", "Class breaks", "Colors", "standard", "presentation", "presentation.appearance.classification", "lib/visualization/colorScale.js", { charts: ["choroplethMap", "symbolMap"], values: ["quantile", "equalInterval", "custom", "continuous"] }),
  base("classBreaks", "Where each class starts", "Colors", "standard", "presentation", "presentation.appearance.classBreaks", "lib/visualization/colorScale.js", { charts: ["choroplethMap", "symbolMap"], values: "One rising value per class after the first, with Class breaks set to Custom" }),
  base("bins", "Classes", "Colors", "standard", "presentation", "presentation.appearance.bins", "lib/visualization/colorScale.js", { charts: ["choroplethMap", "symbolMap"], values: "3 to 7 (5 by default)" }),
  base("hideGridLines", "Grid lines", "X axis or Y axis", "standard", "presentation", "presentation.appearance.hideGridLines", "lib/visualization/models/sharedSettings.js", { charts: ["line", "bar", "dumbbell", "dotPlot", "forest", "scatter", "bubble"], values: "On or off (off by default for line charts, on for other charts); the axes stay" }),
  base("hideXAxis", "Show axis", "X axis", "standard", "presentation", "presentation.appearance.hideXAxis", "lib/visualization/models/rangeModel.js", { charts: ["dumbbell", "dotPlot", "forest"], values: "On or off (on by default)" }),
  base("comparisonGeographyOverride", "Comparison locations", "Comparisons", "standard", "question", "question.comparisons[].geography", "lib/data/visualization/executeQuestion.js"),
  base("comparisonTimeOverride", "Comparison years", "Comparisons", "standard", "question", "question.comparisons[].time", "lib/data/visualization/executeQuestion.js"),
]);

const BY_ID = new Map(SETTINGS.map((setting) => [setting.id, setting]));

export function listSettings() {
  return [...SETTINGS];
}

export function getSetting(id) {
  return BY_ID.get(id);
}

export function resolveVisibleSettings(model = {}) {
  const moduleId = model.spec?.question?.dataset?.moduleId;
  return SETTINGS.filter((setting) => {
    if (setting.mode === "advanced" && model.mode !== "advanced") return false;
    if (setting.charts !== "all" && !setting.charts.includes(model.chartType)) return false;
    if (setting.datasets !== "all" && !setting.datasets.includes(moduleId)) return false;
    return true;
  }).map((setting) => ({ id: setting.id, label: setting.label }));
}

export function assertNoPendingVisibleSettings(model = {}) {
  const overrides = model.overrideApprovals || {};
  const pending = [
    ...resolveVisibleSettings(model).filter(
      (control) => (overrides[control.id] || getSetting(control.id).approval) === "pending",
    ),
    ...Object.entries(overrides)
      .filter(([, approval]) => approval === "pending")
      .map(([id]) => ({ id })),
  ];
  if (pending.length) throw new Error(`Visible setting ${pending[0].id} is pending approval.`);
}

export function unwiredSettings() {
  return [];
}
