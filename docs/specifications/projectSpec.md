---
Topic: Technical
Content Type: specification
pinned: true
description: "Describes how the PPIC Data Explorer works: its topics, data pipelines, app, API, logs, documents, and the rules for changing them."
Date Published: June 23, 2026
Last Updated: 12/26/2026 - 03:17 PM
Status: Updating
---

# Project Specification and Architecture Reference

The PPIC Data Explorer has two parts. Python pipelines download and clean public data. A Next.js app shows that data as charts and tables.

This document covers what all topics share. Each topic has its own specification, listed in [Topic references](#topic-references).

---

## Project Overview

```text
Public data sources
        |
        v
Python pipeline for one topic
        |
        +--> cleaned dataset (CSV)
        +--> copy of the previous dataset, in the archive
        +--> run record, shown on /logs
        |
        v
Server code and API
        |
        v
Chart, data table, or download
```

### Design requirements

- **One cleaned dataset per topic:** the app reads the finished file and never repeats the cleaning steps. Two topics add rows when the app reads the file. See [Geography](#geography).
- **Named errors:** a failed pipeline phase, API request, comparison, or chart says where it failed.
- **Visible fallbacks:** the app and logs show when saved data replaces a failed download, and when a value is missing or suppressed.
- **Separate question and presentation:** chart styling never changes which data is shown.
- **Shared code stays shared:** topics use the same code to archive, download, check, log, calculate, export, and draw charts.
- **Topic rules stay with the topic:** source addresses, columns, places, and formulas are in that topic's files.
- **Plain documentation:** documents define a term before they use it.

### Names in the code

The app calls each dataset and its page a **topic**. Some code names use `module` for the same thing, such as `/[module]`, `moduleId`, and `moduleRegistry.js`.

---

## App Pages

| Address | Purpose | Main code |
|---|---|---|
| `/` | List of the seven topics | `app/page.js`, `lib/visualization/topicRegistry.js` |
| `/[module]` | One topic's chart editor | `app/[module]/page.js`, `ModuleWorkbench` |
| `/visualization-tool` | Custom visualizations: import a table, make a chart, and export it | `VisualizationWizard` |
| `/documents` | List and reader for the documents in `docs/public/` | `lib/docs/documents.js` |
| `/logs` | Pipeline runs and the changelog | `lib/logs/*`, `lib/changelog/*` |
| `/ui-kit` | Examples of components and charts, for design review | `components/ui-kit/*` |

The home page and the navigation menu both read `topicRegistry.js`, so their topic lists always match.

---

## Topics and Data Products

Each topic has files in these places:

```text
scripts/<topic>/                     pipeline code for the topic
scripts/orchestrators/               the script that runs the pipeline
data/data-cleaned/<topic>/           cleaned dataset and saved history
lib/data/                            server code that reads the dataset
app/api/<topic>/                     API route
lib/visualization/moduleSchemas/     measures, places, and settings the app offers
lib/data/visualization/              adapter that answers chart questions
docs/specifications/topics/          topic specification for programmers
docs/public/topic-guides/            topic guide for site readers
```

### Current topic inventory

| Topic | Main sources | One row per | Coverage | Important limit |
|---|---|---|---|---|
| Population & Housing | California Department of Finance (DoF) E-5 and E-8 | Place and year | California state, regions, counties, cities, and towns from 1991 | The only topic with city population. E-8 history is a separate file. |
| Components of Change | DoF E-6 and Census population components | Place, source, and year | California state, regions, and counties from 1991. US states from 2011, without 2020. | DoF and Census measures are not interchangeable. |
| Age, Sex & Race Projections | DoF P-3 and Census `cc-est` | Place, year, age group, sex, race or ethnicity, and source | California projections through 2070, and recent US state estimates | Estimates and projections must stay distinguishable. |
| ACS Housing Stress | Census ACS 1-year table B25140 | Place, year, race or ethnicity, and tenure | States, California counties, and PPIC regions from 2012, without 2020 | County and region values are approximate. |
| Building Permits | Census Building Permits Survey | Place and month | States and California metros from 2010 | Census removes older months, so they come from a saved file. |
| RHNA Progress Report | California Department of Housing and Community Development | Place, cycle, income level, and snapshot | California cities and unincorporated county areas, cycles 5 and 6 | Charts show only the latest snapshot, which is cycle 6. |
| Zillow Housing Affordability | Zillow Research | Place, month, and housing scenario | California state, counties, metros, and the US from March 2000 | Affordability measures cover 26 metros and the US. |

### Topic references

| Topic | Specification for programmers | Public guide for site readers |
|---|---|---|
| Population & Housing | [[population-and-housing-topic-specification]] | [[population-and-housing-topic-guide]] |
| Components of Change | [[components-of-change-topic-specification]] | [[components-of-change-topic-guide]] |
| Age, Sex & Race Projections | [[age-sex-race-projections-topic-specification]] | [[age-sex-race-projections-topic-guide]] |
| ACS Housing Stress | [[acs-housing-stress-topic-specification]] | [[acs-housing-stress-topic-guide]] |
| Building Permits | [[building-permits-topic-specification]] | [[building-permits-topic-guide]] |
| RHNA Progress Report | [[rhna-progress-report-topic-specification]] | [[rhna-progress-topic-guide]] |
| Zillow Housing Affordability | [[zillow-affordability-topic-specification]] | [[zillow-affordability-topic-guide]] |

The topic specifications list exact columns, sources, cleaning steps, and known problems. The public guides explain what each measure means. If this document and a topic specification disagree, check the code and correct both.

---

## Technology and Commands

### Technology

| Area | Technology |
|---|---|
| App | Next.js 16 and React 19 |
| Styling and components | Tailwind CSS 4, Radix components, and PPIC design tokens |
| Charts | visx (`@visx/*`, version 4.0.0) for every chart except maps, which use Plotly.js. The data table is a React component. |
| Pipelines | Python 3.12, pandas, and NumPy |
| Downloads and file reading | Requests, Beautiful Soup, OpenPyXL, and xlrd |
| App tests | Vitest, Testing Library, jsdom, and Playwright |
| Pipeline tests | pytest and Ruff |
| Documents | Markdown, gray-matter, react-markdown, KaTeX, and custom plugins |

`pyproject.toml` lists the Python packages. `package.json` lists the JavaScript packages.

### Development commands

```bash
npm install
npm run dev

npm test
npm run build
npm run check:palette
npm run check:settings

web-viz-venv/bin/python -m pytest
web-viz-venv/bin/python -m ruff check .
```

Run the tests for the code you change while you work. Before you finish, run the checks in [Required checks by change type](#required-checks-by-change-type).

---

## Repository Layout

| Path | Contents |
|---|---|
| `app/` | Pages and API routes |
| `components/` | Chart editor, charts, documents, logs, home page, and shared interface components |
| `lib/visualization/` | Question format, topic schemas, chart list, adapters, palettes, and settings |
| `lib/data/` | Server code that reads datasets and map shapes |
| `lib/export/` | Image, table, spreadsheet, and embed exports |
| `lib/docs/`, `lib/logs/`, `lib/changelog/` | Code for the Documents and Logs pages |
| `scripts/<topic>/` | Pipeline code for one topic |
| `scripts/orchestrators/` | One pipeline script per topic |
| `scripts/shared/` | Pipeline code that topics share |
| `scripts/unit_tests/` | Pipeline tests |
| `tests/js/` | App tests |
| `tests/visual/` | Browser tests |
| `data/data-cleaned/` | Cleaned datasets and saved history |
| `data/data-raw/` | Downloads and files supplied by hand. Not in Git. |
| `data/archive/` | Previous datasets. Not in Git. |
| `logs/` | Text logs and run records. Only `sample-runs.jsonl` is in Git. |
| `docs/public/` | Documents on the website |
| `docs/specifications/` | Specifications, with one per topic in `topics/` |
| `docs/plans/` | Proposals and plans for unfinished work |
| `docs/explainers/`, `docs/references/`, `docs/agent/`, `docs/archive/` | Staff explainers, source material, agent instructions, and retired documents. `docs/references/style-guide/` is not in Git. |
| `.trash/` | Removed code kept for recovery. Live code must not import it. Not in Git. |

### Sources of truth

| For | Owner |
|---|---|
| Shared paths and download defaults | `lib/config.py` |
| Population and Housing places and columns | `lib/pophousing_config.py` |
| Each topic's Python paths, sources, and columns | `scripts/<topic>/config/` |
| Fields, measures, time, places, and citations in the app | `lib/visualization/moduleSchemas/` |
| Topic list | `lib/visualization/topicRegistry.js` |
| Chart types and how each is drawn | `lib/visualization/chartRegistry.js` |
| Chart text sizes, spacing, colors, and export widths | `lib/visualization/chartStyle.js` |
| Question format | `lib/visualization/questionSpec.js` |
| Editor settings | `lib/visualization/settingsRegistry.js` |

The Python settings and the app schemas are separate files. Their column names must match.

---

## Data Pipeline Architecture

### Standard phases

Most pipelines have five phases. Population and Housing has six.

| Phase | What it does |
|---|---|
| Setup | Reads the settings, the saved dataset, and any saved history |
| Download | Finds and downloads the source files, or uses a fallback |
| Clean | Corrects columns, types, names, and places, and calculates measures |
| Merge | Combines sources and history, and finds new or changed values |
| Check and save | Checks the table, archives the previous file, and saves the new one |

### Pipeline scripts and worker functions

- A **worker function** does one job, such as download a workbook, clean a column, or calculate a rate. It receives its inputs and returns a result.
- A **pipeline script** in `scripts/orchestrators/` runs the worker functions in order. It decides when to use a fallback, which checks stop the run, and what to record in the log.

### Downloads and fallbacks

A pipeline can use a live download, an earlier download, a file supplied by hand, or the saved dataset. Each topic sets its own order. These rules apply to all:

- The run summary says which fallback was used.
- Saved rows already have the output format, so the cleaning steps do not run on them again.
- The log marks a run that used a fallback as `recovered`.
- A search for a file accepts expected changes to its name but does not accept an unrelated file.
- Downloads use the shared timeout and headers unless a source needs different ones.

### Historical data

Some publishers remove older data. The project keeps it in these files:

| Topic | Where older data is kept |
|---|---|
| Population & Housing | `PopHousing_Historical_E8.csv` and its metadata file |
| Components of Change | `ComponentsOfChange_Historical.csv` |
| ACS Housing Stress | `HousingStress_Historical.csv` and `HousingStress_LegacyRaceRows.csv` |
| Building Permits | `BuildingPermits_Historical.csv` |
| RHNA Progress Report | Every snapshot stays in the cleaned dataset |
| Zillow Housing Affordability | One file per release in `snapshots/` |
| Age, Sex & Race Projections | No separate file |

A regular pipeline run never changes a history file of the first four topics. Scripts can rebuild `PopHousing_Historical_E8.csv` and `HousingStress_Historical.csv`. No script builds the other files, so do not delete them.

RHNA Progress and Zillow save a new snapshot during a regular run. Zillow never overwrites an earlier one.

### Checks before saving

Each topic checks its table for problems such as missing columns, repeated keys, skipped periods, missing places, and values outside the allowed range. An error stops the run before it saves. A warning goes to the log.

### Archive and save

`archive_and_save` in `scripts/shared/archives/dataset_archive.py` saves every dataset:

1. It compares the new table with the current file.
2. If they are the same, it changes nothing and returns `None`.
3. If they differ, it copies the current file to the topic's archive folder.
4. It writes the new table to a temporary file, then replaces the current file and returns its path.

An interrupted save cannot leave a partial dataset. RHNA Progress passes `already_compared=True` because it checks for new data before this step.

An archive file is named `{module_id}_{prefix}_{YYYY-MM-DD}.csv`. The prefix is the part of the dataset's filename before the first underscore, so `BuildingPermits_Current.csv` is archived as `building-permits_BuildingPermits_2026-08-07.csv`.

- **Give each script that saves a file its own `module_id`.** The Housing Stress pipeline uses `housing-stress`, and its backfill uses `housing-stress-backfill`. With the same ID, one could overwrite the other's archive.
- **A second change on the same day overwrites the first archive.** `build_archive_filename` accepts a `time_of_day` value that would keep both, but `archive_and_save` does not pass one.
- **A failed save can leave an extra archive file.** The current dataset does not change.

### Revision reporting

Publishers can change values they published before. Every pipeline except Population and Housing reports added, changed, and removed periods, the number of changed values, and a sample of the changes. The summary goes to the run log and to the change report.

---

## Required Format for Datasets

The app depends on the format of each cleaned dataset. Every dataset must have:

- a documented meaning for one row;
- a fixed column order and fixed column names;
- a time column and a place column;
- a source, or a way to identify it;
- a fixed sort order; and
- one row for each combination of its key columns.

Numbers are numeric or blank. A missing or suppressed value is never zero. The app can change how a name is displayed, but not the name in the file.

### Geography

The pipelines assign place names and geographic levels. Two readers in `lib/data/` add rows to them:

- **Building Permits** adds up the nine regions, "Rest of US", and `2+ Units`.
- **Housing Stress** fills gaps from `HousingStress_LegacyRaceRows.csv`.

Maps use four files in `data/data-cleaned/geography/`: `california-counties.geojson`, `california-metros.geojson`, `california-regions.geojson`, and `us-states.geojson`. `lib/data/geography.js` reads them. `GEOMETRY_LEVEL_BY_SUBSET` in `lib/visualization/chartAvailability.js` lists which groups of places have a map.

`scripts/shared/geography/simplify_geometries.py` creates these files from the detailed files in `assets/`.

- Each shape has a `GEOID` and a `NAME`. A region's `GEOID` is its name, because regions have no official code. States also have `STUSPS`, the two-letter code.
- Outer lines run clockwise, the reverse of the GeoJSON standard. Plotly fills everything outside a shape that follows the standard.
- `us-states.geojson` moves Alaska, Hawaii, and Puerto Rico near the other states. Use it only for display.

### Time

A topic uses years, months written as `YYYY-MM`, or snapshot dates. The app keeps the format that the dataset uses. The topic schema lists the periods that the editor offers. RHNA Progress has no list and always uses the latest snapshot.

---

## Frontend Architecture (UI Layer)

Topic pages and the Custom visualizations page use the same editor code. A topic page shows the editor on one screen. The Custom visualizations page has two steps, Import and Edit.

[[visualization-specification]] describes charts and settings. [[custom-visualizations-specification]] describes importing and editing a table.

### Main files

These files are in `lib/visualization/`.

| Job | File |
|---|---|
| Topic list and guide links | `topicRegistry.js` |
| Topic schemas | `moduleRegistry.js`, `moduleSchemas/*` |
| Starting question for each topic | `defaultQuestions.js` |
| Chart types | `chartRegistry.js` |
| Which charts a question can use | `chartAvailability.js` |
| Tabs and groups of the sidebar | `sidebarSections.js` |
| Which choices are still missing | `questionReadiness.js` |
| Options that the editor shows | `resolveEditorModel.js` |
| Settings list | `settingsRegistry.js` |

- **Topic page:** `ModuleWorkbench` shows `ModuleSidebar`, `ChartContainer`, and `ChartContainerFooter`.
- **Custom visualizations page:** `VisualizationWizard` shows the steps. `DataSourcePanel` reads the table, and `InputTableEditor` edits it. `EditPreview` switches between the chart and the table.
- **Exports:** both pages use `ExportMenu` and the code in `lib/export`.
- **Data table:** `DataTableView` shows exact values, as a chart type and in View Data.

### Reading an imported table

These files read a pasted or uploaded table in the browser. None uses server code. They are in `lib/tabular/` or `lib/visualization/`.

| File | What it does |
|---|---|
| `parseTable.js` | Reads pasted text and files, finds the header row, and applies Import settings |
| `cleanTable.js` | Moves titles, sources, and notes out of the table, and finds problems for the Check panel |
| `columnTypes.js` | Finds column types, units, missing and suppressed values, numbers, and dates |
| `formulas.js`, `tableEdits.js` | Calculates cell formulas and applies every table edit |
| `gridSelection.js`, `gridKeymap.js`, `gridClipboard.js`, `fillSeries.js` | Selection, shortcuts, clipboard, and fill. Adapted from Fortune-sheet (MIT license), with credit in each file. |
| `toObservations.js` | Turns the table into chart values |
| `inlineQuestion.js`, `inlineMapping.js` | Connects columns to chart roles |
| `inlineProfile.js` | Ranks the charts that suit the table |
| `deriveLabels.js` | Writes titles and axis labels from column names |

### The question format

A saved chart has three top-level fields:

| Field | Meaning |
|---|---|
| `version` | Format version, which is `3` |
| `question` | Dataset, source, measures (`outcomes`), places, time, calculation, and comparisons |
| `presentation` | Chart type, labels, `format`, appearance, and `annotations` |

A topic question stores `dataset.kind: "module"` and a `moduleId`. A question about an imported table stores the table and its column choices in `question.dataset`.

Loaded values, messages, preview state, and undo history are not saved.

### From a setting to a chart

```text
Reader changes a setting
        |
        v
ChartConfigProvider
        |
        +--> choices missing: show an outline of the chart, send no request
        +--> topic data: POST { version, question } to the topic API
        +--> imported table: calculate the answer in the browser
        |
        v
{ observations, comparisons, periods, issues }
        |
        +--> add map shapes, for maps
        |
        v
ChartRenderer or DataTableView
```

A change to `presentation` alone reuses the loaded answer when possible.

### API

Every topic API answers a chart question by `POST`, through `handleQuestionPost`.

```js
// Request
{
  version: 3,
  question: {
    dataset: { kind: "module", moduleId: "pophousing" },
    outcomes: [{ role: "y", measureId: "Total Population" }],
    geography: { subset: "Counties", locations: ["Alameda"] },
    time: { contract: "range", startYear: 2020, endYear: 2026 },
    calculation: { id: "actual", params: {} },
    comparisons: [{ id: "cmp_locations", dimensions: {} }]
  }
}
```

The response has `status`, `observations`, `comparisons`, `periods`, and `issues`. If the question cannot be answered, the response has an error status and an issue that gives the reason.

Scatter and bubble charts need two or three measures. The question lists each one in `outcomes` with its role, and all comparisons share them.

Topic APIs also accept three `GET` requests, through `lib/data/handleTopicGet.js`:

| Request | Use and response |
|---|---|
| `?view=locations&subset=Counties` | Place list: `{ locations: string[], subset: string }` |
| `?view=preview` | View Data: the first 1,000 rows as `{ records, rowCount, years }`. The count and years describe the whole dataset. |
| `?view=csv` | Download of the whole dataset, or of some years with `&years=2020,2021` |

| Other route | Purpose |
|---|---|
| `/api/geography` | Map shapes and points |
| `/api/module-status` | Time of a topic's latest successful pipeline run |
| `/api/doc-asset` | Images stored in `docs/public/` |
| `/api/search/documents` | Document results for the site search |

### Values and calculations

Topic data and imported tables both become **observations**. Each one has a comparison, measure, unit, period, value, source, status, and calculation. `observationContract.js` defines the format.

`calculationRegistry.js` has every formula. Both kinds of data use it.

### Drawing and exporting

- `components/charts/ChartRenderer.js` draws every chart except the data table. `DataTableView` draws that, without a frame. Each entry in `chartRegistry.js` names its `renderer`, `"visx"` or `"plotly"`. The data table's entry says `"plotly"`, but Plotly does not draw it.
- **visx charts:** `lib/visualization/models/` calculates the layout, and a visx component draws it.
- **Maps:** `lib/visualization/adapters/index.js` prepares the map, and Plotly draws it. `PlotlyChart.js` is the only file that loads Plotly.
- **Frame:** `components/charts/ChartFrame.js` adds the title, key, source, and notes around each chart.
- **Image export:** `lib/export/exportSvgChart.js` turns the chart and its frame into one picture. The forest plot has no image export.
- **Tests:** a finished chart has `data-chart-ready="true"`, which browser tests wait for.

### Saved views

A view stores the question and the presentation. The app rejects a view in another format version and shows a message.

Readers can save views in their browser on the Custom visualizations page. Topic pages do not offer this. Both pages can hold several charts and create embeds.

---

## Conventions & Standards

| For | Read |
|---|---|
| Python | [[python-skill]] |
| App code | [[frontend-skill]] |
| Documents | [[markdown-skill]] |

### Naming

| Item | Format |
|---|---|
| Python packages and variables | `snake_case` |
| JavaScript functions and variables | `camelCase` |
| React components | `PascalCase` |
| Markdown filenames, topic IDs, and addresses | `kebab-case` |
| Dataset columns | Title case, and unchanged after release |
| Tests | Same path as the code they test |

### Import rules

- Topic code in `scripts/<topic>/` can import `scripts/shared/`. Shared code cannot import topic code.
- Server code in `lib/data/` can import the topic schemas. Browser code cannot import server code that reads files.
- The browser gets data from the API or from page properties. It never reads a dataset file.

### Generated files

Do not edit these by hand. Change the source, then run the command.

| Generated content | Source | Command |
|---|---|---|
| Palette CSS in `app/globals.css` | `lib/constants.js` | `npm run build:palette` |
| Settings table in [[visualization-specification]] | `settingsRegistry.js` | `npm run generate:settings` |

---

## Error Handling

An error message must say what failed, where it failed, and what to do next.

| Where | What happens |
|---|---|
| Pipeline | The error names the phase. `execute_pipeline_run` records the error, file, line, and traceback, and then stops the run. |
| Pipeline fallback | The run is recorded as `recovered`, not `success`. |
| API | The response has an error status. A `GET` error names the source of the failure. A chart request returns `issues` that say what is wrong. A bad parameter fails before any data loads. |
| Chart | Unfinished questions, invalid questions, empty results, and failed requests each have their own message. |

Run records use paths relative to the repository, so they do not show anyone's folder names.

---

## Logs, Changelog, and Refresh Reporting

Every pipeline runs through `scripts/shared/logging/run_records.py`. One run writes a text log and adds one line to `logs/pipeline-runs.jsonl`. Its severity is `success`, `recovered`, or `error`.

The `/logs` page has two tabs:

- **Pipeline Logs** shows the run records, with filters, summaries, and technical details that a reader can open.
- **Changelog** shows changes to the app. [[changelog-updater-skill]] explains how to add an entry.

`scripts/shared/logging/change_report.py` writes a Markdown report about a topic's latest run, for a person to review before new data is accepted. [[github-actions-workflow-reference]] describes how scheduled updates would use it.

---

## Documents Library

The folder decides what the website shows. Files in `docs/public/` appear on `/documents`. Everything else in `docs/` stays in the repository. [[markdown-skill]] lists the folders, content types, and status values.

- **Which documents appear:** `lib/docs/documents.js` finds the Markdown files in `docs/public/`. It leaves out empty files, files without a content type, and files with `Status: Archive`. The search box in the navigation bar uses the same list.
- **Order:** `lib/docs/collections.js` groups documents by content type. Topic guides follow the home page's topic order. In other groups, pinned documents come first, then the newest.
- **Addresses:** a document's address comes from its filename. If you rename or remove a document that has links, add a redirect in `next.config.js`.
- **Formatting:** the reader supports tables, task lists, callouts, wikilinks, images, math, code blocks, and inline SVG.

---

## Testing

| Tests | Location | What they cover |
|---|---|---|
| pytest | `scripts/unit_tests/` | Pipeline steps, fallbacks, checks, archives, and logs |
| Vitest | `tests/js/` | Components, API routes, data readers, chart calculations, documents, and code structure |
| Playwright | `tests/visual/` | Browser steps, and charts compared with approved pictures. The pictures need a Mac. |

[[unit-tests]] describes the tests in detail.

### Required checks by change type

| Change | Minimum checks |
|---|---|
| Markdown only | Document tests and `npm run build` |
| App behavior | `npm test`, `npm run check:palette`, `npm run check:settings`, and `npm run build` |
| Pipeline | All pytest tests and Ruff |
| Chart drawing, style, setting, or palette | The app checks and `npm run test:visual` |
| Dataset format | Pipeline tests, app tests, and `npm run build` |
| Shared structure | All of the above |

---

## Extending the Project

### Add a new topic

The `add-topic-dataset` skill in `.claude/skills/` has the full process and templates.

1. Decide the source, columns, places, periods, missing-value rules, and what one row means.
2. Add the topic's settings in `scripts/<topic>/config/`.
3. Write the functions that download, clean, merge, check, and save the data.
4. Add a pipeline script that names each phase and uses `execute_pipeline_run`.
5. Save the dataset with `archive_and_save`, after the checks.
6. Add a server reader in `lib/data/`.
7. Add a schema in `lib/visualization/moduleSchemas/`, and register it in `lib/visualization/moduleRegistry.js`.
8. Add an adapter and an API route.
9. Add a starting question and an entry in `topicRegistry.js`.
10. Add pipeline and app tests.
11. Write the topic specification and the public topic guide.
12. Run the checks, then look at the finished page.

### Add a chart type

1. Add an entry to `chartRegistry.js` with its `renderer`, required roles, time choices, calculations, comparisons, colors, and limits. In the same file, add it to `VISX_CHART_TYPES` and `CAPABILITIES`.
2. Add a chart model in `lib/visualization/models/`, and list it in `MODEL_BUILDERS` in `index.js`.
3. Add a visx component, and list it in `VISX_CHARTS` in `ChartRenderer.js`.
4. Add only the settings that the chart uses.
5. Check which topics and imported tables can use it.
6. Add tests for the model, the settings, exports, and the picture.
7. After a person checks one exported file of each format, add the chart to `SVG_EXPORT_CHART_TYPES`.
8. Update [[visualization-specification]].

### Add a setting

A setting needs one saved location in `question` or `presentation`, a labeled control, code that uses it, tests, and an entry in `settingsRegistry.js` if more than one part of the app uses it. Decide which charts show it, whether it belongs in Advanced Mode, and what happens to it when the reader changes the chart type.

### Add a scheduled update

Use the topic's existing pipeline script and `change_report.py`. The scheduled job installs the packages, runs the pipeline and its tests, and opens a change for a person to review. It must not publish new data without a review.

---

## Known Limits

- Cities have no map shapes.
- Housing Stress county and region values are approximate, because Census areas cross county lines.
- Building Permits months before 2024 come only from a saved file.
- RHNA Progress saves every snapshot, but the editor shows only the latest.
- The forest plot has no image export. Data export and embeds work.
