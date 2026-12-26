---
Topic: Housing
Content Type: specification
pinned: false
description: "Specifies the Zillow Housing Affordability topic: its 17 source files, output columns, settings, checks, pipeline functions, metro map shapes, and the app code that reads the data."
Date Published: November 18, 2026
Last Updated: 12/26/2026 - 01:25 PM
Status: Updating
Footnote: Rewritten by Claude Opus 5.6 from the code and the saved dataset. An earlier version was drafted by Claude Opus 5.5. A programmer has not reviewed this version yet.
---

# Zillow Housing Affordability Topic Specification

This topic combines Zillow's monthly home values, rents, and affordability measures for California counties, metro areas, the state, and the United States.

| Item | Value |
|---|---|
| Topic ID | `zillow-affordability` |
| Pipeline script | `scripts/orchestrators/zillow_affordability_pipeline.py` |
| Pipeline code | `scripts/zillow_affordability/` |
| Finished dataset | `data/data-cleaned/zillow-affordability/ZillowAffordability_Current.csv` |
| Saved releases | `data/data-cleaned/zillow-affordability/snapshots/ZillowAffordability_Release_<YYYY-MM-DD>.csv` |
| App page | `/zillow-affordability`, served by `app/[module]` |
| API route | `app/api/zillow-affordability/route.js` |
| Public guide | [[zillow-affordability-topic-guide]] |

[[projectSpec]] describes the system the topics share.

---

## Data Sources and Releases

Zillow Research publishes every file on its [Housing Data page](https://www.zillow.com/research/data/). `scripts/zillow_affordability/config/sources.py` lists the 17 files.

| Dataset and publisher | How the pipeline finds it | When the data changes | What the pipeline reads |
|---|---|---|---|
| Affordability (Zillow), 12 files | Fixed links under `https://files.zillowstatic.com/research/public_csvs/` | Monthly, about two weeks after the month ends | US and California metro rows, one column per month |
| Zillow Home Value Index (ZHVI), 3 files | Same | Same | US, metro, county, and California rows |
| Zillow Observed Rent Index (ZORI), 2 files | Same | Same | US, metro, and county rows |

Each link always serves the newest release. The release date is the newest `Last-Modified` date among the 17 files. Zillow recalculates past months in every release, so the pipeline saves a separate file for each release that changes a value.

### Source files and columns

Buying files end in `uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv`. Renting files end in `uc_sfrcondomfr_sm_sa_month.csv`. All are smoothed and seasonally adjusted.

| Zillow folder | Series key | Output column | Housing scenario |
|---|---|---|---|
| `mortgage_payment` | `mortgage_payment_05`, `_10`, `_20` | `Mortgage Payment` | Buy with 5%, 10%, or 20% down |
| `total_monthly_payment` | `total_monthly_payment_05`, `_10`, `_20` | `Total Monthly Payment` | Buy with 5%, 10%, or 20% down |
| `new_homeowner_income_needed` | `new_homeowner_income_needed` | `Income Needed` | Buy (20% down) |
| `new_homeowner_affordability` | `new_homeowner_affordability` | `Share of Income` | Buy (20% down) |
| `affordable_price` | `affordable_price` | `Affordable Home Price` | Buy (20% down) |
| `years_to_save` | `years_to_save` | `Years to Save` | Buy (20% down) |
| `new_renter_income_needed` | `new_renter_income_needed` | `Income Needed` | Rent |
| `new_renter_affordability` | `new_renter_affordability` | `Share of Income` | Rent |
| `zhvi` | `home_value_metro`, `home_value_county`, `home_value_state` | `Typical Home Value` | All three Buy scenarios |
| `zori` | `rent_metro`, `rent_county` | `Typical Rent` | Rent |

### Supply files by hand

Save all 17 files, with Zillow's filenames, in `data/data-raw/zillow-affordability/manual/`. The pipeline reads the folder only when the live download fails.

- If one file is missing, the pipeline does not use the folder.
- The release date is the newest modification date among the files.
- The pipeline never combines live files with files supplied by hand.
- Remove the files after the run. If they stay and become older than the saved data, the next failed download stops the run, because saved months would be lost.

---

## Output Table

`ZillowAffordability_Current.csv` holds one row per place, month, and housing scenario, from the latest release only. `Geographic Level`, `Location`, `Date`, and `Housing Scenario` identify a row. `Geographic Level` is needed because a metro area and a county can share a name, such as Fresno.

Rows are sorted by `Geographic Level` (`Nation`, `State`, `Metro`, `County`), `Location`, `Housing Scenario` in the order below, and `Date`.

As of December 26, 2026, the file has 102,310 rows for March 2000 through October 2026, from the November 16, 2026 release: 1,102 nation, 960 state, 37,468 metro, and 62,780 county.

| Column name | Data type and unit | Meaning and valid values | Missing values |
|---|---|---|---|
| `Release Date` | Date, `YYYY-MM-DD` | Date of the Zillow release. The same on every row. | Required |
| `Geographic Level` | Text | `Nation`, `State`, `Metro`, or `County` | Required |
| `Location` | Text | Zillow's name without `, CA` or ` County` | Required |
| `Date` | Month, `YYYY-MM` | Month the value describes | Required |
| `Housing Scenario` | Text | `Buy (5% down)`, `Buy (10% down)`, `Buy (20% down)`, or `Rent` | Required |
| `Mortgage Payment` | Number, dollars per month | Payment on a newly bought typical home. Includes mortgage insurance below 20% down. | Blank for `Rent` |
| `Total Monthly Payment` | Number, dollars per month | Mortgage payment, insurance, property tax, and maintenance. Never less than `Mortgage Payment`. | Blank for `Rent` |
| `Income Needed` | Number, dollars per year | Household income at which the monthly cost is 30% of income | Blank for 5% and 10% down |
| `Share of Income` | Number, share | Share of the median household's income. `0.30` is 30%. | Blank for 5% and 10% down |
| `Affordable Home Price` | Number, dollars | Highest price at which the total monthly payment is 30% of the median household's income | Only for 20% down |
| `Years to Save` | Number, years | Years to save a 20% down payment | Only for 20% down |
| `Typical Home Value` | Number, dollars | ZHVI. The same value on all three Buy rows. | Blank for `Rent` |
| `Typical Rent` | Number, dollars per month | ZORI | Only for `Rent` |

A blank also means that Zillow has no value for the place and month. The pipeline does not round values or fill blanks.

### Places and months

| Level | Places | Home values | Rents | Other measures |
|---|---|---|---|---|
| `Nation` | United States | From 2000-03 | From 2015-01 | Buying from 2012-01, renting from 2015-01 |
| `State` | California | From 2000-03 | None | None |
| `Metro` | 34 | From 2000-03, later for some | From 2015-01, later for some | 26 metros. Buying from 2012-01, renting from 2015-01 or later. |
| `County` | 58 | From 2000-03, later for some | 50 counties | None |

- **Metros with home values and rents only:** Clearlake, Crescent City, Eureka, Red Bluff, Sonora, Susanville, Truckee, and Ukiah.
- **Counties with no rents:** Alpine, Colusa, Inyo, Mariposa, Modoc, Plumas, Sierra, and Trinity.

---

## Pipeline Steps and Calculations

`build_zillow_affordability_dataset()` runs five phases. An error in any phase becomes a `ZillowAffordabilityPipelinePhaseError` whose message names the phase. Paths in this table are relative to `scripts/zillow_affordability/`. Test paths here and in [How to Check a Change](#how-to-check-a-change) are relative to `scripts/unit_tests/zillow_affordability/`, unless they start with `scripts/` or `tests/`.

| Step | File and function | Input and output | What happens if the step fails | Test file |
|---|---|---|---|---|
| 1. Load saved data | `merging/historical_merge.py`: `load_current_dataset` | Reads the current file | A missing file is treated as a first run. | `merging/test_historical_merge.py` |
| 2. Download | `acquisition/source_fallback.py`: `acquire_with_fallback`; `acquisition/zillow_downloader.py`: `download_all_series` | Returns 17 files and the release date | Uses the files supplied by hand, then the saved dataset. Stops the run if there is neither. | `acquisition/` |
| 3. Reshape | `cleaning/reshape_series.py`: `build_cleaned_dataset` | Selects places, turns month columns into rows, and joins the series | A missing ID column or an expected place that is absent stops the run. | `cleaning/test_reshape_series.py` |
| 3. Remove known errors | `cleaning/known_source_errors.py`: `blank_known_source_errors` | Blanks the cells listed in `known_source_errors` | Logs a reminder on every run. | `cleaning/test_known_source_errors.py` |
| 3. Check | `validation/zillow_affordability_validators.py`: `validate_cleaned` | Checks columns, repeated keys, allowed text values, and expected places | Stops the run. The error names phase 3. | `validation/test_zillow_affordability_validators.py` |
| 4. Compare | `merging/historical_merge.py`: `detect_new_data`, `summarize_revisions` | Compares values with the saved file, without `Release Date` | If nothing changed, keeps the saved file and its release date. | `merging/test_historical_merge.py` |
| 5. Check | `validation/zillow_affordability_validators.py`: `validate_final`, `collect_warnings` | Applies the [checks](#checks) below | An error stops the run before saving. A warning is logged. | `validation/test_zillow_affordability_validators.py` |
| 5. Save | `output/finalize_dataset.py`: `write_release_snapshot`, `write_current_dataset` | Saves the release file, archives the prior current file, and saves the new one | An existing release file with different content stops the run with `SnapshotConflictError`. | `output/test_finalize_dataset.py` |

If the pipeline falls back to the saved dataset, it returns that data unchanged and does not clean it again. `source_failed` is `True` in that case, and `source_used_manual` is `True` when it used files supplied by hand.

The release file is saved before the current file. If the second save fails, the next run finishes it.

`execute_pipeline_run` records each run in `logs/pipeline-runs.jsonl`, which the `/logs` page reads.

### Settings

| Setting | File | Value | What it controls |
|---|---|---|---|
| `_BASE_URL` | `config/sources.py` | `https://files.zillowstatic.com/research/public_csvs` | Start of every download link |
| `_AFFORDABILITY_SERIES`, `_VALUE_AND_RENT_SERIES` | `config/sources.py` | 12 and 5 files | Each file's folder, name, output column, scenarios, and expected places. Change the filename here if Zillow renames a file. |
| `geography` | `config/sources.py` | `metro`, `county`, or `state` | Rows kept from a file. `metro` also keeps the US row. |
| `_PLACE_SETS` | `config/schemas.py` | `affordability`, `metros`, `counties`, `rent_counties`, `state` | Places a file must contain |
| `_COUNTIES_WITHOUT_RENT` | `config/schemas.py` | 8 counties | Counties left out of `rent_counties`. Remove a county when Zillow starts to publish its rent. |
| `applicable_measures` | `config/schemas.py` | One list per scenario | Columns that can have values. The others must be blank. |
| `earliest_month` | `config/schemas.py` | `2000-03` for Buy, `2015-01` for `Rent` | First month expected for each scenario |
| `income_rule_share`, `income_rule_tolerance` | `config/schemas.py` | `0.30` and `0.005` | The 30% check and its allowed difference |
| `known_source_errors` | `config/schemas.py` | One entry | Cells to blank, listed by level, place, month, scenario, and column |
| `LATEST_MONTH` | `lib/visualization/moduleSchemas/zillowAffordability.js` | `2026-10` | Last month the chart editor offers. Raise it by hand after each release. For the first month of a new year, also raise the last year in `yearRange`. |

### Calculations

Zillow calculates every measure. The pipeline copies the values. It uses this identity only as a check:

| Scenario | `Income Needed` equals |
|---|---|
| `Buy (20% down)` | `Total Monthly Payment` x 12 / 0.30 |
| `Rent` | `Typical Rent` x 12 / 0.30 |

### Checks

| Result | Checks |
|---|---|
| Stops the run | Required columns, at least one row, unique keys, allowed text values, expected places, one valid release date that is not in the future, months no later than the release month, each place's first month no later than `earliest_month`, no skipped months, blanks where a measure does not apply, no negative values, total payment at least the mortgage payment, and no saved rows lost |
| Logs a warning | The 30% identity, places not on the expected list, `Share of Income` above 1, and a place with no values at all in the latest month |

### Metro map shapes

Building Permits uses the same shapes. They are not part of this topic's pipeline.

| Step | File |
|---|---|
| Extract California from the national metro file | `scripts/shared/geography/extract_california_metros.py`, which writes `assets/ca_metros.geojson` |
| Simplify and check the shapes | `scripts/shared/geography/simplify_geometries.py`, which writes `data/data-cleaned/geography/california-metros.geojson` |
| Match shapes to rows | `lib/data/geography.js`, on `NAME` or `ALT_NAME` |

- The source is the 2023 federal metro boundary file. The extract script takes its path in `--source`.
- The output has 35 shapes: Zillow's 34 metros and Bishop. Zillow has no data for Bishop, so the map labels it "Not in dataset."
- The 2023 boundaries put Madera County in the Fresno metro, but Zillow reports the two separately. The extract script splits them along the county line.
- `ALT_NAME` holds the Building Permits name where it differs, such as `Inland Empire` for Riverside.

---

## Code That Uses the Data

One value travels from the CSV through `lib/data/zillow_affordability.js`, the topic adapter, and the API route to the chart.

| File and name in the code | What it reads or returns | What uses it | What must still work after a change |
|---|---|---|---|
| `lib/data/zillow_affordability.js` | Reads and caches the CSV | `zillowAffordabilityAdapter`, `topicQueries` | A missing file produces a message that names the pipeline to run. |
| `lib/visualization/moduleSchemas/zillowAffordability.js` | Measures, subsets, scenarios, and available months | Chart editor, reader, adapter | Field names match the CSV. |
| `lib/data/visualization/moduleAdapters.js`: `zillowAffordabilityAdapter` | Selected rows for a chart question | `POST /api/zillow-affordability` | Metro and county rows with the same name stay separate. |
| `app/api/zillow-affordability/route.js` | `POST` answers a chart question. `GET` accepts `view=locations`, `view=preview`, and `view=csv`. | Chart, location picker, View Data, download | A bad parameter returns 400. A server error returns 500 and names the source. |
| `lib/visualization/defaultQuestions.js`, `lib/visualization/topicRegistry.js` | Starting chart and the topic listing | Topic page and home page | The starting chart's places exist in the data. |

- **Subsets:** `Metros and US`, `Metros`, `Counties and California`, `Counties`, and `California and US`.
- **`availableFor`:** the schema limits each measure to the levels and scenarios that have it. If a reader changes to a measure that the selected level does not have, the editor clears the level.
- **Starting chart:** `Total Monthly Payment` with 10% down, for San Francisco, Los Angeles, Sacramento, and the United States from January 2015.
- **Maps:** metros and counties. [[visualization-specification]] describes map behavior.

---

## How to Check a Change

Run the pipeline from the project root:

```bash
web-viz-venv/bin/python -m scripts.orchestrators.zillow_affordability_pipeline
```

Run the topic's tests:

```bash
web-viz-venv/bin/python -m pytest scripts/unit_tests/zillow_affordability scripts/unit_tests/orchestrators/test_zillow_affordability_pipeline.py
npx vitest run tests/js/lib/data tests/js/lib/visualization
```

| Case | Expected result | Test file or command |
|---|---|---|
| Zillow renames a file | The error names the series. The run uses the files supplied by hand, then the saved dataset. | `acquisition/test_zillow_downloader.py`, `acquisition/test_source_fallback.py` |
| Zillow drops a place | Phase 3 stops and names the level and place. | `cleaning/test_reshape_series.py` |
| The pipeline runs twice on the same data | The second run does not change either file. | `scripts/unit_tests/orchestrators/test_zillow_affordability_pipeline.py` |
| The same release date has different values | The run stops with `SnapshotConflictError`. | `output/test_finalize_dataset.py` |
| A topic request has a bad parameter | The API returns 400. | `tests/js/lib/data/zillow_affordability_route.test.js` |

After each Zillow release:

1. Read the reminder for the 2013 values. If Zillow has corrected them, remove the entry from `known_source_errors` and run the pipeline again.
2. Raise `LATEST_MONTH` in the app schema. In January data, raise the last year in `yearRange` too.
3. Read the warnings for places that are not on the expected list.

If a change affects a measure or the places or months covered, update "Sources and Coverage" and "How to Read the Measures" in [[zillow-affordability-topic-guide]].

### Design decisions

- **`Rent` is a housing scenario:** renter and buyer values share columns, so one chart can compare the income needed for each.
- **Latest release in one file, older releases in their own files:** a single file with every release would grow by about 8 MB a month and slow the app.
- **Known errors are listed by hand:** a rule could remove a correct value in the future. A person confirms each cell first.
- **Forecasts are left out:** Zillow's forecasts give growth at three future points, which does not fit a table of monthly values.

### Known problems

- **Zillow's 2013 total monthly payment is wrong for Hanford, Santa Rosa, and Yuba City.** It is 13.5 to 23.9 times the mortgage payment. Other months are 1.15 to 1.80 times. The pipeline blanks `Total Monthly Payment`, `Income Needed`, `Share of Income`, and `Affordable Home Price` for these metros in all of 2013 (216 cells).
- **Permission to republish is not confirmed.** Zillow offers the files "for use in your own analyses." Confirm the terms before the topic is public.
- **Release files have no long-term storage plan.** Each one is about 8.3 MB.
- **`LATEST_MONTH` does not update itself.** The editor does not offer a new month until someone raises it.
- **Building Permits may count Madera in Fresno after 2023.** The Fresno map shape covers Fresno County only, so those maps may not match the data.
