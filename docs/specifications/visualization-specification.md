---
Topic: Technical
Content Type: specification
pinned: true
description: "Describes how charts work in the PPIC Data Explorer: how a reader builds one, what each chart type does, how questions and settings are stored, and which code does each job."
Date Published: July 27, 2026
Last Updated: 12/26/2026 - 04:33 PM
Status: Updating
---

# Visualization Specification

This document describes how readers build, view, and export charts on the topic pages and the Custom visualizations page. [Questions and saved charts](#questions-and-saved-charts) and the sections after it are for programmers.

A chart has three parts:

1. **Question:** which data to show.
2. **Answer:** the values, periods, and messages that come back.
3. **Presentation:** how the chart looks.

A change to a title or color does not change the question. A change to an outcome, place, period, comparison, or calculation does. A change of chart type can also change the time choice or the geographic level, because some charts need a specific one.

---

## Key Terms

| Term | Meaning |
|---|---|
| Topic | A PPIC dataset and its page, such as Population & Housing |
| Outcome | The measure that a chart shows |
| Comparison | One group in the chart, such as women ages 25-29. A comparison can have its own places or periods. |
| Observation | One value, with its period, place, source, status, and calculation |
| Imported table | A table that a reader pastes or uploads on the Custom visualizations page. The code calls it inline data. |
| Workspace | One to four charts that are edited and exported together |

Some code names use `module` for a topic, such as `/[module]`, `moduleId`, and `ModuleWorkbench`.

---

## Two Places to Build a Chart

| | Topic page | Custom visualizations |
|---|---|---|
| Address | `/[module]`, such as `/pophousing` | `/visualization-tool` |
| Data | A PPIC dataset | A table that the reader supplies |
| Layout | One screen: settings on the left, chart on the right | Two steps: Import and Edit |
| When the page opens | The topic's starting chart | An empty table |
| How data fits the chart | The topic schema lists outcomes, comparisons, periods, and places | The app finds column types and suggests how to use them |
| Views saved in the browser | No | Yes. The view includes the table. |

Everything else is the same: chart types, calculations, settings, layouts, and exports. [[custom-visualizations-specification]] describes importing and editing a table.

### What a topic page shows first

A topic page opens with a finished chart, from the topic's question in `lib/visualization/defaultQuestions.js`. The reader changes it from there. A link to a ready-made view opens that view instead.

The editor does not fill in a choice that the reader clears, or a new choice that another chart type needs. It shows an outline of the chart and lists what is missing.

If the reader removes every comparison, a topic can suggest some with `comparisonStarters` in its schema. Age, Sex & Race Projections suggests women and men. The reader selects **Create Chart** to use them, after choosing a geographic level and a place. Map charts need only the level.

---

## Build a Chart

The sidebar has the **Advanced mode** switch and the chart type at the top, then three tabs. Each tab has groups of settings. The reader can close a group, and its header then shows the current choice. The switch, the chart type, and the tabs stay in view while the groups scroll. `lib/visualization/sidebarSections.js` sets the tab and the order of each group.

The reader can drag the edge of the sidebar to change its width, or focus the edge and press the left or right arrow key.

### Data tab

| Group | What the reader chooses | When it appears |
|---|---|---|
| Dataset | The dataset or source | The reader can choose between datasets. Only Components of Change has this. |
| Measure | The measure and its calculation | Always |
| Comparisons | The groups to compare, and how to show them | The topic has groups to compare |
| Locations | The level, the places, their order, and ranking | The topic has geographic levels |
| Categories | The order and visibility of categories that are not places | The chart's rows are not places |
| Years | A range, one period, several periods, or two periods | The data has periods |

Each comparison is a card with a switch that hides it from the chart. An open card has the name, the group's values, and the locations and years. These two follow the chart until the reader sets them for that comparison.

On the Custom visualizations page, presets, saved views, and the activity log are at the end of this tab in Advanced Mode.

### Style tab

| Group | What the reader chooses | When it appears |
|---|---|---|
| Colors | The palette, **Color by**, the scale, and map classes | Every chart except the data table |
| Legend | The position of the key | Every chart except the data table |
| Lines, Bars, Range, Intervals, Points, Dots, Donut hole, or Cells | How the chart draws its values | The chart type that has them |
| Diverging bars | The center, a reference line, and threshold colors | **Diverging bars** is on |
| Row labels | The alignment of row labels | Range charts, dot plots, and charts with grouped rows |
| X axis and Y axis | The label, range, number type, ticks, and grid lines | Charts with axes |

The data table has no style settings, and the tab says so.

#### Color by

**Color by** is for line and bar charts that show several comparisons and also several locations or years. It appears in the **Colors** group.

| Option | Result |
|---|---|
| Each series | Every line or bar has its own color from the palette. This is the default. |
| Comparison | Each comparison has a color. Shades of it show the locations or years. |
| Location | Each location has a color. Shades of it show the comparisons. For line charts, and for bars along years. |
| Year | Each year has a color. Shades of it show the comparisons. For bars along locations. |

- **Colors:** there are nine, in this order: Orange, Navy, Violet, Blue, Green, Seafoam, Red, Lime, and Gray. The reader can pick another color for each row. Two rows never have the same color. A comparison with a color of its own keeps the matching one.
- **Shades:** they come from page 13 of the style guide and go from light to dark. The three shades of Orange, Navy, and Violet all have at least 3:1 contrast on white, so the menu lists them first.
- **Limits:** a line chart has up to three shades, and a bar chart up to four. Past the limit, each series keeps its own color. A message explains why and offers the other option if it fits.
- **When it does nothing:** in tabs, where one comparison shows at a time, and on bars with threshold colors.

`lib/visualization/colorBy.js` assigns the colors for the chart and the sidebar. It reads two settings under `presentation.appearance`: `colorBy`, and `colorFamilies` for the colors that the reader picked.

A bar chart can also have a `barColorBy` setting. It gives each comparison or year one color without shades. It applies only when the chart has no `colorBy` setting, and the sidebar does not offer it.

### Text tab

| Group | What the reader chooses | When it appears |
|---|---|---|
| Title and subtitle | The text and its size | Always |
| Source and notes | The source box and a note | Always |
| Text sizes | Axis labels, the key, and data labels | Every chart except the data table |
| Numbers | Decimal places | Always |

### Changing the chart type

When the reader changes the chart type, the editor keeps the choices that still apply. It saves settings that belong to the old chart and restores them if the reader returns. It never fills in a missing choice.

Scatter and bubble charts need more than one measure. **Vertical axis**, **Horizontal axis**, and **Bubble size** each select one. A measure can be used only once. A topic with one measure, such as Age, Sex & Race Projections, offers only the dot plot in the Scatter tile.

### Advanced Mode

Advanced Mode shows more settings. Turning it off hides them but keeps their values. The settings are:

- the measure that ranks the places, when a chart has several;
- ranking of categories that are not places;
- difference from a benchmark;
- a color for each comparison;
- palettes that are not official PPIC palettes;
- **Track rail** and **Minimal axis** for bar charts;
- the steps between values on an axis;
- a choice of the series column, and columns that are periods, for imported tables; and
- notes on how a measure is combined and which years are averaged.

A ranking of a chart over time uses each place's latest value and keeps all periods for the places that remain.

---

## Chart Types

| Chart | Use it to show | What it needs |
|---|---|---|
| Line | Change over time | Periods and one measure |
| Bar | Differences between places, groups, or periods | One measure. Bars can be vertical or horizontal, and side by side, stacked, stacked to 100%, or diverging. |
| Range | The gap between two values for each place or group | Two periods of one measure |
| Scatter | How two measures relate | Two measures |
| Bubble | A scatter chart with a third measure as bubble size | Three measures. Sizes cannot be negative. |
| Dot plot | Several values in one row | One measure and more than one comparison or period |
| Heatmap | Patterns across many rows and periods | One measure, shown by color |
| Forest plot | Estimates with their uncertainty | A lower and an upper bound. Imported tables only. |
| Pie or donut | Parts of a whole at one time | A few groups that add up to a total |
| Choropleth map | Differences between places, by color | Places with map shapes |
| Symbol map | Amounts by place, by symbol size | Places with map shapes |
| Data table | Exact values | One measure |

`lib/visualization/chartRegistry.js` lists what each chart needs and which settings it has. The editor reads that list.

### Tiles with variants

Two tiles each hold several chart types. A **Variant** control below the tiles switches between them.

- **Scatter:** Scatter, Bubble, and Dot plot.
- **Maps:** Choropleth and Symbols.

Each variant is a separate chart type in the code, because each needs different data. `CHART_FAMILIES` in `chartRegistry.js` lists them.

### When a chart is available

A chart type is available when the topic allows it, the calculation works with it, the data has the fields it needs, and, for maps, the places have shapes. If a chart cannot show the current question, the editor explains why when it can.

### Rules for all charts

- Missing and suppressed values are gaps. They are never drawn as zero.
- The key starts above most charts. It starts on the right for maps and heatmaps, and hidden for pie charts. Line charts name each line at its end when the names fit. The reader can move or hide the key, and a chart with one series often has none.
- Every chart except the maps works from the keyboard. Arrow keys move between values, Home and End go to the first and last, and Escape closes the label.
- Labels do not overlap. A label that does not fit is left out, and its value stays in the hover label and View Data.
- Two or more comparisons appear in different ways:
  - **Line, bar, dot plot, scatter, and bubble:** together or as tabs.
  - **Pie:** as slices or tabs.
  - **Maps and heatmap:** as tabs.
  - **Range, forest plot, and data table:** as rows.

### Line chart

- **Lines:** 2 px and solid. A line breaks at a missing value.
- **Grid lines:** off by default. If the reader turns on **Grid lines**, the horizontal ones appear.
- **Markers:** off by default. A value with no neighbor always has a marker, so it stays visible.
- **Dashed range:** the reader can make a range of periods dashed, such as projected years.
- **Key:** with **Auto**, each line has its name at its end, if there are no more than four lines and the names fit. Otherwise the key is on the right.
- **Period labels:** the latest period always has a label. The others step back evenly by 1, 2, 5, 10, or more years.
- **Hover:** labels the nearest value only.

### Bar chart

- **Axis:** the value axis starts at zero, unless the reader sets an axis range or uses diverging bars. A bar is at least 10 px wide. If the bars do not fit, the chart asks for fewer categories.
- **Diverging bars:** bars start from a center value. The reader can add a reference line, and colors for values above and below a limit.
- **Order:** **Sort** uses the data order, the largest first, or the smallest first. An order that the reader sets by dragging replaces it. **Order within each group** sets the order of the series.
- **Stacks:** colors go from dark at the bottom to light at the top. With **Color by**, each part keeps its own shade. **Show total on each bar** adds the total.
- **Values:** **Show values** writes each value inside its bar or just past the end.
- **Long labels:** category labels wrap to two lines, then turn 45 degrees, then 90 degrees.
- **Bars along:** puts periods on the axis instead of places.
- **Hover:** the selected series keeps its color and shows its values. The other series fade.

### Range chart

- **Rows:** one row per place or group. With several places and comparisons, each place has a heading and one row per comparison.
- **Style:** dots with a bar between them, or an arrow from the start to the end. The start is navy and the end is orange, unless the reader picks another palette.
- **Axis:** fits the data. A darker line marks zero.
- **Values:** **Show point values** writes the value beside each end. **Label** limits this to one end.
- **Missing values:** a row with one value shows that value without a bar.

### Dot plot

- **Dots:** with several comparisons, each comparison is a dot. With one comparison and several periods, each period is a dot.
- **Rows:** places, or periods below a heading for each place. A light band joins the lowest and highest dots.
- **Marker size:** 6 to 20 px. The default is 9 px.
- **Values:** **Show values for** selects which dots have a value.

### Scatter and bubble charts

- **Points:** one per place or group. A point is left out if it lacks a value for either axis or for its size.
- **Axes:** the vertical axis starts at zero, and the horizontal axis fits the data. **Fit both axes to the data** changes both.
- **Names:** with **Auto**, each point has its name where it fits. **Off** shows names on hover only.
- **Bubble size:** the area shows the third measure. The chart has no key for size. The hover label gives the value.

### Maps

- **Classes:** a choropleth map puts values into color groups. **Quantile** (the default) puts about the same number of places in each. **Equal intervals** divides the range evenly. **Continuous** uses a smooth scale. **Custom** lets the reader enter where each class starts. A map has 3 to 7 classes, 5 by default.
- **Symbol maps:** symbol size shows the value. With **Color by value** on, color shows it too.
- **Places:** a map with no selected places shows the whole level, so the place list starts with every place checked. If the reader selects some places, the map zooms to them.
- **Background:** metro and county maps draw the counties in light gray behind the data. On a choropleth map, the key calls these areas "Outside metro areas," "Not selected," or "Not in dataset."
- **Colors:** five oranges by default. A diverging scale goes from orange to blue.
- **Level:** a map offers only the levels that have the outcome.

---

## Calculations and Comparisons

`lib/data/visualization/calculationRegistry.js` has every formula, for topic data and imported tables.

| Calculation | Result |
|---|---|
| Actual value | The published value |
| Sum | A total, for measures that can be added. The editor does not offer it. |
| Weighted mean | An average that uses the measure's weights. The editor does not offer it. |
| Average selected years | The average of the chosen periods. For pie charts, in the **Years** group. |
| Numeric change | End value minus start value |
| Year over Year (Percentage) | Percent change from the period before |
| Percentage-point change | Difference between two rates |
| Index to Base Year | Percent change from a chosen period. The value for that period is 0. |
| Difference from benchmark | Value minus the benchmark for the same period |
| Ranking | The top or bottom places |

The editor offers only calculations that suit the measure. For example, rates use percentage-point change instead of percent change. A scatter or bubble chart needs a calculation that suits every selected measure.

A question can have up to ten comparisons. Depending on the chart, they appear together, as tabs, as rows, or as slices.

---

## Missing Values and Messages

Each observation has a status:

| Status | Meaning |
|---|---|
| `available` | The value can be shown |
| `missing` | There is no value |
| `suppressed` | The publisher withheld the value |

It also has a kind: `observed`, `projected`, or `derived` (calculated by the app). A calculated value lists the periods it used.

Messages, called issues in the code, have four levels:

| Level | Effect |
|---|---|
| Blocking | The question has no answer |
| Comparison | One comparison has no answer |
| Information | The reader should know something, but the chart is complete |
| Warning | An imported table may not draw as the reader intended. Custom visualizations only. |

### Preview states

| State | What the reader sees |
|---|---|
| `idle` | An outline of the chart, if a page delays its first request. No page does this now. |
| `unconfigured` | The outline and the choices still needed |
| `loading` | A loading message |
| `invalid` | Why the question cannot be answered |
| `empty` | A message that no rows match |
| `error` | What failed |
| `ready` | The chart or table |

---

## Map Shapes

Map shapes load separately from the data and stay loaded. A change of measure or period does not load them again.

Counties, metro areas, regions, and US states have shapes. Cities do not. Imported tables cannot use maps, because the page does not accept shapes or coordinates.

Symbol maps place each symbol inside its shape, even when the shape's center is outside it. "Geography" in [[projectSpec]] lists the shape files.

---

## Labels, Style, and Accessibility

The editor writes the title and axis labels from the question. The reader can replace or hide them. Clearing a replacement restores the automatic label.

`lib/visualization/chartStyle.js` holds the style values. They come from the PPIC style guide and PPIC's published Datawrapper charts. `lib/visualization/models/sharedSettings.js` reads the settings that all charts share.

- **Text:** Proxima Nova, loaded from the site's Adobe Fonts kit.
- **Source box:** 11 px text in `#6C7075` on `#EFF0F2`, with bold **SOURCE:** and **NOTES:** labels. **Show source and notes** hides it. It starts hidden on the Custom visualizations page.
- **Citations:** the box gives the full name of each dataset, from `sourceCitations` in the topic schema.
- **Topic notes:** a topic schema can list `comparabilityNotes` for groups or places whose values change meaning in a certain year. An entry names either a `dimension` and its `values`, or `places`. The optional `measures` limits the note to certain measures. `lib/visualization/comparabilityNotes.js` adds the note to **NOTES:**, before the reader's own footnote, when the chart shows one of those groups or places on both sides of that year. Data tables have no source box, so they show no note.
- **Spacing:** 20 px below the title and above the source box, 12 px between the chart and a key above or below it, and 24 px beside a key on the right.

Accessibility rules:

- Every control has one visible label and works from the keyboard.
- Text explains each unavailable choice, invalid question, and empty result.
- Screen readers get the series, category, and value.
- Check that color is not the only way to read a new chart, and that its text has enough contrast.

---

## Workspaces, Views, and Exports

A workspace holds up to four charts: one, two side by side, two stacked, or four in a grid. Each chart has its own question and presentation.

- **Ready-made views** open with `?view=` in the address of a topic page.
- **Embeds** include every chart in the workspace and its layout.
- **A view in an older format** does not open. The reader sees `UNSUPPORTED_VERSION_MESSAGE`.

### View Data

On a topic page, View Data shows the cleaned dataset with all its columns, not only the rows in the chart. If there are more than 1,000 rows, it shows the first 1,000 and links to a CSV file with all of them. Search and sort apply to the rows shown.

A chart with several measures has one row per measure in its data table and export, with **Measure** and **Value** columns.

### Exports

| Export | Formats | Limits |
|---|---|---|
| Image | PNG, SVG, or JPG | Not for the forest plot. PDF is turned off until the site has a font license that allows it. |
| Data in the chart | CSV or Excel | The chart must be finished. |
| Complete dataset | CSV or Excel | Excel holds 1,048,576 rows. The Projections dataset is larger, so Excel exports only chosen years. |
| Embed | HTML code | The link must be 16,000 characters or fewer. A chart with a large imported table is often too long to embed. |

---

## Questions and Saved Charts

This example shows one county's population as a line chart:

```json
{
  "version": 3,
  "question": {
    "dataset": {
      "kind": "module",
      "moduleId": "demographic-projections"
    },
    "source": "DoF P-3",
    "outcomes": [{ "role": "y", "measureId": "Population" }],
    "geography": {
      "subset": "Counties",
      "locations": ["Alameda"]
    },
    "time": {
      "contract": "range",
      "startYear": 2020,
      "endYear": 2030
    },
    "calculation": {
      "id": "actual",
      "params": {}
    },
    "comparisons": [
      {
        "id": "cmp_example",
        "dimensions": {
          "Race/Ethnicity": "All",
          "Sex": "Both Sexes",
          "Age Group": "All Ages"
        },
        "customLabel": null,
        "color": null
      }
    ]
  },
  "presentation": {
    "chartType": "line",
    "comparisonPresentation": "combined",
    "labels": {},
    "format": {},
    "appearance": {},
    "annotations": []
  }
}
```

| Field | Contents |
|---|---|
| `version` | `3`. The app rejects other versions. |
| `question` | The data to get. Sent to the topic API, or used in the browser for an imported table. |
| `presentation` | How the chart looks. Never sent to the topic API. |

`normalizeQuestion` in `lib/visualization/questionSpec.js` keeps only these fields:

- **`question`:** `dataset`, `source`, `outcomes`, `geography`, `time`, `calculation`, and `comparisons`.
- **`presentation`:** `chartType`, `comparisonPresentation`, `activeTab`, `activePeriod`, `primaryTabAxis`, `bindings`, `comparisonVisibility`, `labels`, `format`, `appearance`, `annotations`, and `charts`.

`outcomes` has one entry per measure. `y` is first. Scatter and bubble charts add `x` and `size`. For an imported table, `question.dataset` has `kind: "inline"`, the table in `inline`, and its column choices in `bindings`. `charts` holds the saved settings of other chart types.

Loaded values, messages, and drawn charts are not saved.

---

## Code for Each Job

```text
Reader changes the question
    |
    v
ChartConfigProvider
    |
    +--> choices missing: show an outline, send no request
    +--> topic data: POST the question to the topic API, which runs executeQuestion
    +--> imported table: run executeInlineQuestion in the browser
    |
    v
Answer, and map shapes for maps
    |
    v
ChartRenderer
    |
    +--> visx charts: buildChartModel, then a chart inside ChartFrame
    +--> maps: adaptObservations, then Plotly inside ChartFrame
    +--> data table: DataTableView
```

| Job | File |
|---|---|
| Question format, and changes of chart type | `lib/visualization/questionSpec.js` |
| Starting questions | `lib/visualization/defaultQuestions.js` |
| Missing choices | `lib/visualization/questionReadiness.js` |
| Chart types and the library that draws each | `lib/visualization/chartRegistry.js` |
| Which options the editor shows | `lib/visualization/resolveEditorModel.js`, `chartAvailability.js` |
| Sidebar tabs and groups | `lib/visualization/sidebarSections.js` |
| Settings list | `lib/visualization/settingsRegistry.js` |
| Comparisons | `lib/visualization/comparisons.js` |
| Series names and colors | `lib/visualization/seriesNames.js`, `lineSeries.js`, `palettes.js`, `colorBy.js` |
| Map classes and colors | `lib/visualization/colorScale.js` |
| Answers for topic data | `lib/data/visualization/executeQuestion.js` |
| Answers for imported tables | `lib/tabular/toObservations.js` |
| Formulas and ranking | `lib/data/visualization/calculationRegistry.js`, `rankObservations.js` |
| Format of an answer | `lib/visualization/observationContract.js` |
| Requests for data and shapes | `components/chart-builder/chartData.js` |
| Layout of visx charts | `lib/visualization/models/` |
| Maps and data table rows | `lib/visualization/adapters/index.js` |
| Drawing a chart | `components/charts/ChartRenderer.js` |
| Title, key, and source box | `components/charts/ChartFrame.js` |
| Workspace, undo, and redo | `components/chart-builder/chartConfigStore.js` |
| Saved views | `components/chart-builder/savedViews.js` |
| Exports | `components/chart-builder/ExportMenu.js`, `lib/export/*` |

`components/charts/PlotlyChart.js` is the only file that loads Plotly.

### Editor components

| Component | What it does |
|---|---|
| `ModuleWorkbench` | The whole topic page |
| `EditorSidebar` | The sidebar on both pages: its tabs and groups |
| `ModuleSidebar` | The panel that holds the sidebar on a topic page |
| `ChartContainer` | The chart and its View Data table |
| `ChartContainerFooter` | The view switch, guide link, and exports |
| `DatasetsSection` | Dataset or source. Names come from `datasetLabels.js`. |
| `ChartTypeSection` | Chart tiles and variants |
| `OutcomeSection` | Measure and calculation. `TransformSection` supplies the calculation controls. |
| `GeographySection` | Level, places, and ranking. `useLocationOptions` loads the place list. |
| `ComparisonsSection` | Groups to compare |
| `TimeSection` | Periods |
| `CategoriesSection` | Order and visibility of categories that are not places |
| `ColorSection` | Palettes, **Color by**, color scales, and map classes. `PalettePicker` supplies the palette list. |
| `LegendSection` | Position of the key |
| `BarSection` | Bars and diverging bars |
| `MarkSections` | The groups for the other charts' values, and row labels |
| `AxisSection` | X axis and Y axis |
| `LabelsSection` | Title, subtitle, source, and notes |
| `TypographySection` | Text sizes and decimal places |
| `controls`, `primitives` | The rows, buttons, and groups that every section uses |

---

## Settings Reference

`npm run generate:settings` writes this table from `lib/visualization/settingsRegistry.js`. Do not edit it by hand.

<!-- settings-reference:start -->
| ID | Setting | Section | Mode | Applies to | Values or limits | Config key | Consumer |
|---|---|---|---|---|---|---|---|
| barSort | Sort | Bars | standard | Charts: bar; datasets: All | data, descending, ascending | presentation.appearance.sort | lib/visualization/models/barModel.js |
| benchmarkDifference | Difference from benchmark | Measure | advanced | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.calculation.params.benchmark | lib/data/visualization/calculationRegistry.js |
| bins | Classes | Colors | standard | Charts: choroplethMap, symbolMap; datasets: All | 3 to 7 (5 by default) | presentation.appearance.bins | lib/visualization/colorScale.js |
| calculation | Transformation | Measure | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.calculation.id | lib/data/visualization/calculationRegistry.js |
| categoryAxis | Bars along | Bars | standard | Charts: bar; datasets: All | location, period | presentation.appearance.categoryAxis | lib/visualization/models/barModel.js |
| classBreaks | Where each class starts | Colors | standard | Charts: choroplethMap, symbolMap; datasets: All | One rising value per class after the first, with Class breaks set to Custom | presentation.appearance.classBreaks | lib/visualization/colorScale.js |
| classification | Class breaks | Colors | standard | Charts: choroplethMap, symbolMap; datasets: All | quantile, equalInterval, custom, continuous | presentation.appearance.classification | lib/visualization/colorScale.js |
| colorBy | Color by | Colors | standard | Charts: line, bar; datasets: All | series, comparison, location, period | presentation.appearance.colorBy | lib/visualization/colorBy.js |
| colorFamilies | Color for each group | Colors | standard | Charts: line, bar; datasets: All | A color family for each comparison, location, or year (automatic by default) | presentation.appearance.colorFamilies | lib/visualization/colorBy.js |
| comparisonColor | Comparison color | Comparisons | advanced | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.comparisons[].color | lib/visualization/palettes.js |
| comparisonGeographyOverride | Comparison locations | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.comparisons[].geography | lib/data/visualization/executeQuestion.js |
| comparisonLegendLabel | Comparison name | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.comparisons[].customLabel | lib/visualization/comparisons.js |
| comparisonPresentation | Show | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | presentation.comparisonPresentation | lib/visualization/lineSeries.js |
| comparisons | Comparisons | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.comparisons | lib/data/visualization/executeQuestion.js |
| comparisonTimeOverride | Comparison years | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.comparisons[].time | lib/data/visualization/executeQuestion.js |
| comparisonVisibility | Comparison visibility | Comparisons | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | presentation.comparisonVisibility | lib/visualization/lineSeries.js |
| customDivergingStops | Pick my own colors | Colors | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | presentation.appearance.divergingStops | lib/visualization/palettes.js |
| dashedRange | Dashed lines for a range of years | Lines | standard | Charts: line; datasets: All | See resolved chart and dataset capabilities | presentation.appearance.dashedRange | lib/visualization/models/lineModel.js |
| fitAxes | Fit both axes to the data | Points | standard | Charts: scatter, bubble; datasets: All | On or off (off: the vertical axis starts at zero) | presentation.appearance.fitAxes | lib/visualization/models/pointModel.js |
| hideGridLines | Grid lines | X axis or Y axis | standard | Charts: line, bar, dumbbell, dotPlot, forest, scatter, bubble; datasets: All | On or off (off by default for line charts, on for other charts); the axes stay | presentation.appearance.hideGridLines | lib/visualization/models/sharedSettings.js |
| hideXAxis | Show axis | X axis | standard | Charts: dumbbell, dotPlot, forest; datasets: All | On or off (on by default) | presentation.appearance.hideXAxis | lib/visualization/models/rangeModel.js |
| hole | Size | Donut hole | standard | Charts: pie; datasets: All | Share of the radius, 0 to 0.6 (0, a full pie, by default) | presentation.appearance.hole | lib/visualization/models/pieModel.js |
| markerSize | Marker size | Dots | standard | Charts: dotPlot; datasets: All | Dot diameter in px, 6 to 20 (9 by default) | presentation.appearance.markerSize | lib/visualization/models/dotPlotModel.js |
| outcomes | Outcome | Measure | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.outcomes | lib/data/visualization/executeQuestion.js |
| pointLabelEnds | Label | Range | standard | Charts: dumbbell; datasets: All | both, start, end | presentation.appearance.pointLabelEnds | lib/visualization/models/rangeModel.js |
| pointLabels | Point labels | Points | standard | Charts: scatter, bubble; datasets: All | automatic, off | presentation.appearance.pointLabels | lib/visualization/models/pointModel.js |
| pointLabelSeries | Show values for | Dots | standard | Charts: dotPlot; datasets: All | Each drawn series on or off (all on by default) | presentation.appearance.pointLabelSeries | lib/visualization/models/dotPlotModel.js |
| rangeStyle | Style | Range | standard | Charts: dumbbell; datasets: All | dots, arrow | presentation.appearance.rangeStyle | lib/visualization/models/rangeModel.js |
| rankBy | Rank by | Locations | advanced | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.calculation.params.ranking.role | lib/data/visualization/executeQuestion.js |
| ranking | Ranked values | Locations | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.calculation.params.ranking | lib/data/visualization/rankObservations.js |
| seriesBinding | Series binding | Measure | advanced | Charts: All; datasets: All | See resolved chart and dataset capabilities | presentation.bindings.series | lib/tabular/toObservations.js |
| seriesOrder | Order within each group | Bars | standard | Charts: bar; datasets: All | Series names in a dragged order (data order by default) | presentation.appearance.seriesOrder | lib/visualization/models/barModel.js |
| showCellValues | Show cell values | Cells | standard | Charts: heatmap; datasets: All | On or off (off by default) | presentation.appearance.showCellValues | lib/visualization/models/heatmapModel.js |
| showSource | Show source and notes | Source and notes | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | presentation.appearance.showSource | components/charts/ChartFrame.js |
| showStackTotals | Show total on each bar | Bars | standard | Charts: bar; datasets: All | On or off, for stacked bars (off by default) | presentation.appearance.showStackTotals | lib/visualization/models/barModel.js |
| showValueLabels | Show values | Bars | standard | Charts: bar; datasets: All | On or off (off by default) | presentation.appearance.showValueLabels | lib/visualization/models/barModel.js |
| time | Years | Years | standard | Charts: All; datasets: All | See resolved chart and dataset capabilities | question.time | components/chart-builder/sections/TimeSection.js |
| valueAxisPosition | Position | X axis | standard | Charts: dumbbell; datasets: All | bottom, top | presentation.appearance.valueAxisPosition | lib/visualization/models/rangeModel.js |
| valueLabelPosition | Position | Bars | standard | Charts: bar; datasets: All | automatic, inside, outside | presentation.appearance.valueLabelPosition | lib/visualization/models/barModel.js |
| valueLabelSeries | Label | Bars | standard | Charts: bar; datasets: All | All series, or one series by name | presentation.appearance.valueLabelSeries | lib/visualization/models/barModel.js |
<!-- settings-reference:end -->

---

## How to Check a Change

```bash
npm run check:settings
npm test
npm run test:visual
npm run build
```

Run `npm run test:visual` after any change that can affect how a chart looks.

| Case | Expected result | Test files |
|---|---|---|
| A question is not finished | No request is sent. | `tests/js/lib/visualization/questionReadiness.test.js` |
| A value is missing or suppressed | It is not shown as zero. | `tests/js/lib/visualization/adapters/` |
| Only the presentation changes | The question stays the same. | `tests/js/lib/visualization/questionSpec.v3.test.js` |
| A topic page and an imported table use the same calculation | The results match. | `tests/js/lib/data/visualization/` |
| A setting is added or renamed | The settings table matches the code. | `tests/js/tools/generateSettingsReference.test.js` |

---

## Related Documents

- [[projectSpec]]: how the whole project fits together.
- [[custom-visualizations-specification]]: importing and editing a table.
- [[unit-tests]]: how the tests are organized.
