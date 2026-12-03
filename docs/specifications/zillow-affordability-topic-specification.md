---
Topic: Technical
Content Type: topic specification
pinned: false
description: "Topic specification for Zillow Housing Affordability: typical home values and rents, the monthly cost of buying or renting, and the income needed, across California's counties, metro areas, the state, and the US"
Date Published: November 18, 2026
Last Updated: 12/02/2026 - 05:10 PM
Status: Draft
Footnote: Drafted by Claude Opus 5.5 through the add-topic-dataset skill; dataset plan approved by the researcher 2026-11-18, home value and rent expansion approved 2026-11-25.
---

# Zillow Housing Affordability Topic Specification

> [!info] What this document is
> This is the **specification** for the Zillow Housing Affordability topic, a **new** topic with no legacy predecessor. The **first half is non-technical**: what the table holds, what each column means, where the data comes from and how it updates. The **second half is a programmer reference**: the data contract, the pipeline phases, every function and its test file, the validation rules, and the decisions behind them.

---

## Topic Summary

The topic answers one question across California: **what does a typical home cost to buy or rent, and how much income does a household need to afford it?** Home values and rents cover all 58 California counties, 34 metro areas, the state and the United States. The affordability measures (payments, income needed, share of income, affordable price, years to save) cover the 26 metro areas Zillow publishes them for, plus the US. Data are monthly, from March 2000 (home values), January 2012 (affordability) and January 2015 (rents) to the latest month Zillow has published.

- **Publisher:** Zillow Research, [Housing Data](https://www.zillow.com/research/data/) page, "Affordability", "Home values" and "Rentals" sections.
- **Inputs:** 17 CSV files (12 affordability, 3 home value, 2 rent), each one wide table with one row per place and one column per month.
- **Output:** one table, `ZillowAffordability_Current.csv`, holding the **latest release**, plus one permanent snapshot file per release in `snapshots/`.

---

## Zillow's Definitions

These are Zillow's own definitions, quoted word for word from the [Zillow Research Housing Data page](https://www.zillow.com/research/data/) (copied from the page by the researcher on 2026-12-02). The [column table](#what-the-table-holds) below paraphrases them; where the two differ, Zillow's wording is the authority.

> [!quote] Source
> Zillow Research, Housing Data: [https://www.zillow.com/research/data/](https://www.zillow.com/research/data/). Zillow's page links further methodology pages for ZHVI and ZORI.

### Series used in this topic

| Outcome | Zillow series | Zillow's definition |
|---|---|---|
| `Typical Home Value` | Zillow Home Value Index (ZHVI) | "A measure of the typical home value and market changes across a given region and housing type. It reflects the typical value for homes in the 35th to 65th percentile range. Available as a smoothed, seasonally adjusted measure and as a raw measure." |
| `Typical Rent` | Zillow Observed Rent Index (ZORI) | "A smoothed measure of the typical observed market rate rent across a given region. ZORI is a repeat-rent index that is weighted to the rental housing stock to ensure representativeness across the entire market, not just those homes currently listed for-rent. The index is dollar-denominated by computing the mean of listed rents that fall into the 35th to 65th percentile range for all homes and apartments in a given region, which is weighted to reflect the rental housing stock." |
| `Mortgage Payment` | Mortgage Payment | "An estimate of the monthly mortgage payment on a new home purchase with the average interest rate of that month. The home value is estimated using smoothed and seasonally adjusted ZHVI. If the down payment is less than 20%, the monthly mortgage payment includes 1% mortgage insurance." |
| `Total Monthly Payment` | Total Monthly Payment | "An estimate of the total monthly payment on a new home purchase with current interest rates. The total monthly payment includes the mortgage payment, homeowner's insurance, property taxes, and maintenance costs worth 0.5% of the home's value. The home value is estimated using smoothed and seasonally adjusted ZHVI. If the down payment is less than 20%, the monthly mortgage payment includes 1% mortgage insurance. Homeowners insurance rates and property tax rate estimates vary by region." |
| `Income Needed` (Buy) | New Homeowner Income Needed | "An estimate of the annual household income required to spend less than 30% of monthly income on the total monthly payment after newly purchasing the typical home with a 20% down payment." |
| `Income Needed` (Rent) | New Renter Income Needed | "An estimate of the household income required to spend less than 30% of monthly income to newly lease the typical rental." |
| `Share of Income` (Buy) | New Homeowner Affordability | "A measure of the share of income the median household would spend on a newly purchased home, including its mortgage payment, homeowner's insurance, property taxes, and maintenance costs. Typically, spending more than 30% of income on housing is considered unaffordable." |
| `Share of Income` (Rent) | New Renter Affordability | "A measure of the share of income the median household would spend to newly lease the typical rental. Typically, spending more than 30% of income on housing is considered unaffordable." |
| `Affordable Home Price` | Affordable Home Price | "An estimate of the home price such that the total monthly payment on such a home would not exceed 30% of the median household's monthly income with a 20% down payment." |
| `Years to Save` | Years to Save | "A measure of the number of years it would take the median household to save for a 20% down payment on a home, assuming they are able to save 10% of their income into a simple savings account accruing no interest. This is equivalent to the number of years it would take the median household to save for a 10% down payment, assuming a 5% savings rate." |

This topic uses the smoothed, seasonally adjusted cut of every series: mid-tier ZHVI (35th to 65th percentile) for all homes, and ZORI for all homes plus multifamily. Zillow also publishes top-tier and bottom-tier ZHVI, ZHVI by home type and bedroom count, and ZORI for single-family and multifamily homes separately; none of those are used here.

> [!note] ZHVI history was recalculated in 2023
> Zillow's note: "Starting with the January 2023 data release, and for all subsequent releases, the full ZHVI time series has been upgraded to harness the power of the neural Zestimate." Every month in this topic, back to 2000, comes from the upgraded series, so its home values can differ from ZHVI figures published before 2023.

### Home types

| Zillow term | Zillow's definition | Used for |
|---|---|---|
| All Homes | "Zillow defines all homes as single-family, condominium and co-operative homes with a county record. Unless specified, all series cover this segment of the housing stock." | Home values and every buying measure (`uc_sfrcondo` in the file names) |
| All Homes Plus Multifamily | "In addition to single-family, condominium and co-operative homes, this group includes units in buildings with 5 or more residential units." | Rents and the renter measures (`uc_sfrcondomfr` in the file names) |
| Multi-Family Residence (MFR) | "A residential building with 5 or more individual rental units." | Part of "All Homes Plus Multifamily" |

### Series not used

| Zillow series | Zillow's definition | Why it is left out |
|---|---|---|
| Zillow Home Value Forecast (ZHVF) | "A month-ahead, quarter-ahead and year-ahead forecast of the Zillow Home Value Index (ZHVI). ZHVF is created using the all homes, mid-tier cut of ZHVI and is available both raw and smoothed, seasonally adjusted." | Three future points from one base month, a different shape from the monthly history (researcher, 2026-11-25). See [Open Items](#open-items). |
| Zillow Observed Rent Forecast (ZORF) | "A month-ahead, quarter-ahead and year-ahead forecast of the Zillow Observed Rent Index (ZORI)." | Same reason; Zillow publishes it for the US only. |

---

## What the Table Holds

**One row** = one place × one month × one housing scenario, from one Zillow release.

| Column | What it means | Units | Example |
|---|---|---|---|
| `Release Date` | The date Zillow published the release the numbers came from | date (`YYYY-MM-DD`) | 2026-11-16 |
| `Geographic Level` | `Nation`, `State`, `Metro` or `County` | | Metro |
| `Location` | Zillow's metro name without the state suffix, the county name without "County" (as in the project's other topics), `California`, or `United States`. The county and the metro called "Los Angeles" are told apart by `Geographic Level` | | Fresno |
| `Date` | The month the value describes | month (`YYYY-MM`) | 2026-10 |
| `Housing Scenario` | `Buy (5% down)`, `Buy (10% down)`, `Buy (20% down)`, or `Rent` | | Buy (20% down) |
| `Mortgage Payment` | Monthly mortgage payment on a newly bought typical home, at that month's average interest rate. Below 20% down it includes 1% mortgage insurance | $ / month | 2,223 |
| `Total Monthly Payment` | Mortgage payment plus homeowner's insurance, property taxes, and maintenance worth 0.5% of the home's value | $ / month | 2,820 |
| `Income Needed` | Yearly household income at which the monthly cost is 30% of income. Buying: total monthly payment at 20% down. Renting: the typical new lease | $ / year | 112,784 |
| `Share of Income` | Share of the **median household's** income spent on the monthly cost. Above 0.30 is generally considered unaffordable | share (0-1) | 0.442 |
| `Affordable Home Price` | Highest home price whose total monthly payment stays within 30% of the median household's income, with 20% down | $ | 274,441 |
| `Years to Save` | Years for the median household to save a 20% down payment, saving 10% of income with no interest | years | 10.6 |
| `Typical Home Value` | Zillow Home Value Index: the typical value of homes in the 35th-65th percentile, all single-family homes, condos and co-ops, smoothed and seasonally adjusted. The home every "Buy" payment is based on, so the same value appears on all three Buy rows | $ | 404,281 |
| `Typical Rent` | Zillow Observed Rent Index: the typical asking rent for a new lease, all homes including multifamily, smoothed and seasonally adjusted. The rent the renter Income Needed and Share of Income are based on | $ / month | 1,977 |

### Which columns apply to which scenario

| Scenario | Mortgage Payment | Total Monthly Payment | Income Needed | Share of Income | Affordable Home Price | Years to Save | Typical Home Value | Typical Rent |
|---|---|---|---|---|---|---|---|---|
| Buy (5% down) | ✓ | ✓ | blank | blank | blank | blank | ✓ | blank |
| Buy (10% down) | ✓ | ✓ | blank | blank | blank | blank | ✓ | blank |
| Buy (20% down) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | blank |
| Rent | blank | blank | ✓ | ✓ | blank | blank | blank | ✓ |

The ✓ columns other than Typical Home Value and Typical Rent are filled only for the 26 affordability metros and the US. Counties, California and the 8 smaller metros carry home values and rents only. Blank means Zillow does not publish that combination. Blanks are never filled with zero. The `Rent` scenario puts renter income and share on the same columns as buying, so one chart can compare "income to buy" with "income to rent" directly.

### Coverage

| Level | Places | Typical Home Value | Typical Rent | Affordability measures |
|---|---|---|---|---|
| Nation | United States | from 2000-03 | from 2015-01 | ✓ |
| State | California | from 2000-03 | not published by Zillow | blank |
| Metro | 34: the 26 affordability metros (Bakersfield, Chico, El Centro, Fresno, Hanford, Los Angeles, Madera, Merced, Modesto, Napa, Oxnard, Redding, Riverside, Sacramento, Salinas, San Diego, San Francisco, San Jose, San Luis Obispo, Santa Cruz, Santa Maria, Santa Rosa, Stockton, Vallejo, Visalia, Yuba City) plus 8 smaller areas (Clearlake, Crescent City, Eureka, Red Bluff, Sonora, Susanville, Truckee, Ukiah) | from 2000-03 (some later) | from 2015-01 (some from 2022-2026) | the 26 only |
| County | all 58 | from 2000-03 (some later) | 50 counties; none for Alpine, Colusa, Inyo, Mariposa, Modoc, Plumas, Sierra, Trinity | blank |

- **Time:** to the latest published month (October 2026 in the 2026-11-16 release). Zillow publishes monthly, about two weeks after a month ends.
- **Gaps:** smaller places start late, so their early months are blank, never zero (in the 2026-11-16 release: 8,454 blank home value cells on Buy rows and 3,268 blank rent cells). Affordability months before 2012 are blank on every row. Some early renter affordability months are blank for some metros.

---

## Sources and How the Topic Updates

| Source | How the pipeline finds it | Class | Cadence | Researcher action each release |
|---|---|---|---|---|
| Zillow Research, 12 affordability CSVs, 3 home value CSVs (metro, county, state), 2 rent CSVs (metro, county) | One permanent link per file under `https://files.zillowstatic.com/research/public_csvs/`; each always serves the newest release | **Fixed** | Monthly | None |

The 12 affordability links were checked on 2026-11-18, and the 5 home value and rent links on 2026-11-25. All carried `Last-Modified` 2026-11-16 and were byte-identical to the researcher's downloads. The release date is read from each file's `Last-Modified` header, so a re-run of the same release is recognized as nothing new.

**Snapshots.** Zillow recalculates past months in every release, because the series are smoothed and seasonally adjusted. Each release that changes anything is kept as its own permanent file. Snapshots start with the **2026-11-16** release; Zillow does not publish its older releases.

The topic needs nothing from the researcher between releases. If Zillow renames a file, the run log says which link failed, and the pipeline keeps the last saved table until a developer or programmer updates the link.

---

## Caveats

- **Terms of use not confirmed.** The Housing Data page offers the files "for use in your own analyses" and carries a "© Zillow Group, Inc. All rights reserved" footer. It has no explicit license or redistribution wording. A developer or programmer should confirm that publishing these numbers on the PPIC site is allowed before the topic goes live.
- **Metros and counties are different places.** Metro areas follow federal metro definitions and don't line up with counties or PPIC regions. The San Francisco metro, for example, covers five counties. A metro and a county can share a name ("Los Angeles", "Fresno"), so charts never mix the two levels.
- **Affordability is metro-only.** Zillow publishes payments, income needed and the other affordability measures for the 26 larger metros and the US only. Counties, California and the 8 smaller metros have home values and rents only.
- **The 8 smaller metros are micropolitan areas.** Clearlake, Crescent City, Eureka, Red Bluff, Sonora, Susanville, Truckee and Ukiah are each a single county. Their map shapes come from the same federal file as the larger metros (added 2026-11-25), so all 34 metros map. All 58 counties map too.
- **Eight counties have no rent.** Zillow publishes no rent index for Alpine, Colusa, Inyo, Mariposa, Modoc, Plumas, Sierra or Trinity.
- **Older metro definitions.** Zillow still reports Madera as its own metro. The 2023 federal update merged Madera County into the Fresno metro, so the 2023 boundary file's Fresno shape includes Madera. The map splits that shape along the Madera County line, so Fresno and Madera each draw as their own county (decision 2026-11-18; see [Metro Map Geometry](#metro-map-geometry)).
- **Some 2013 values are blank on purpose.** For Hanford, Santa Rosa and Yuba City, Zillow's 2013 total monthly payment is wrong in its own files, so that column and the three computed from it (Income Needed, Share of Income, Affordable Home Price) are blank for 2013. Their mortgage payment and years to save are kept. Charts show a gap for those months.
- **Values are revised every release.** Comparing two releases can show different numbers for the same past month. That is expected, and both are kept.
- **Interest rate is the month's average,** so payments move with rates even when prices don't.

---

# Programmer Reference

> [!warning] Draft: built on a review branch, not yet reviewed
> The dataset plan was approved by the researcher on 2026-11-18, and the home value and rent expansion (two new columns, 8 more metros, the state and all 58 counties) on 2026-11-25. Map changes made alongside the expansion (base land, default map colors, the place list) are shared code that affects **every** topic's maps; see [Maps](#maps). Everything is waiting on review by a developer or programmer, including the **terms-of-use question** in [Caveats](#caveats).

> [!danger] Bring up at the next Zillow refresh: 2013 values blanked by hand
> Zillow's 2026-11-16 release has a broken **Total Monthly Payment** for **Hanford, Santa Rosa and Yuba City in every month of 2013**. It runs 13.5 to 23.9 times the mortgage payment, against 1.15 to 1.80 times in every other month. The four columns computed from it are blanked for those 36 place-months (216 cells), by an explicit list rather than a rule (owner decision 2026-11-18). Every pipeline run logs a reminder with the current raw ratio. **At each refresh, check whether Zillow has corrected these values, and remove the entry from `known_source_errors` in `config/schemas.py` once it has.** See [Known Source Errors](#known-source-errors).

## Data Contract

| Item | Value |
|---|---|
| Topic slug / module id | `zillow-affordability` |
| Python package | `scripts/zillow_affordability/` |
| Orchestrator | `scripts/orchestrators/zillow_affordability_pipeline.py` |
| Finished table | `data/data-cleaned/zillow-affordability/ZillowAffordability_Current.csv` |
| Snapshots | `data/data-cleaned/zillow-affordability/snapshots/ZillowAffordability_Release_<YYYY-MM-DD>.csv` |
| Raw downloads | `data/data-raw/zillow-affordability/` (gitignored) |
| Manual fallback | `data/data-raw/zillow-affordability/manual/`, all 17 files under Zillow's own filenames |
| Archive | `data/archive/zillow-affordability/` |

**Columns, in order:** `Release Date`, `Geographic Level`, `Location`, `Date`, `Housing Scenario`, `Mortgage Payment`, `Total Monthly Payment`, `Income Needed`, `Share of Income`, `Affordable Home Price`, `Years to Save`, `Typical Home Value`, `Typical Rent`.

**Dtypes:** the first five are strings; the eight measures are `float64` and stored at the source's full precision (no rounding, so values round-trip exactly and match the source cell).

**Grain:** `(Geographic Level, Location, Date, Housing Scenario)` within the current table. Every row of `ZillowAffordability_Current.csv` carries the same `Release Date`; across snapshot files the grain extends to `(Release Date, Geographic Level, Location, Date, Housing Scenario)`. `Geographic Level` joined the key on 2026-11-25, because "Los Angeles", "Fresno" and other names are both a metro and a county.

**Sort order:** `Geographic Level` (`Nation`, `State`, `Metro`, `County`), `Location`, `Housing Scenario` in the order listed above, `Date`.

### Source-to-column map

| Series key | Zillow file (under `public_csvs/`) | Column | Scenario |
|---|---|---|---|
| `mortgage_payment_05` | `mortgage_payment/Metro_mortgage_payment_downpayment_0.05_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv` | Mortgage Payment | Buy (5% down) |
| `mortgage_payment_10` | `mortgage_payment/…downpayment_0.10…` | Mortgage Payment | Buy (10% down) |
| `mortgage_payment_20` | `mortgage_payment/…downpayment_0.20…` | Mortgage Payment | Buy (20% down) |
| `total_monthly_payment_05` / `_10` / `_20` | `total_monthly_payment/Metro_total_monthly_payment_downpayment_0.0X…` | Total Monthly Payment | Buy (5/10/20% down) |
| `new_homeowner_income_needed` | `new_homeowner_income_needed/…downpayment_0.20…` | Income Needed | Buy (20% down) |
| `new_homeowner_affordability` | `new_homeowner_affordability/…downpayment_0.20…` | Share of Income | Buy (20% down) |
| `affordable_price` | `affordable_price/…downpayment_0.20…` | Affordable Home Price | Buy (20% down) |
| `years_to_save` | `years_to_save/…downpayment_0.20…` | Years to Save | Buy (20% down) |
| `new_renter_income_needed` | `new_renter_income_needed/Metro_new_renter_income_needed_uc_sfrcondomfr_sm_sa_month.csv` | Income Needed | Rent |
| `new_renter_affordability` | `new_renter_affordability/Metro_new_renter_affordability_uc_sfrcondomfr_sm_sa_month.csv` | Share of Income | Rent |
| `home_value_metro` | `zhvi/Metro_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv` | Typical Home Value | all three Buy |
| `home_value_county` | `zhvi/County_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv` | Typical Home Value | all three Buy |
| `home_value_state` | `zhvi/State_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv` | Typical Home Value | all three Buy |
| `rent_metro` | `zori/Metro_zori_uc_sfrcondomfr_sm_sa_month.csv` | Typical Rent | Rent |
| `rent_county` | `zori/County_zori_uc_sfrcondomfr_sm_sa_month.csv` | Typical Rent | Rent |

The full filenames live in `config/sources.py`; this table abbreviates the repeated middle.

**Row selection** is set per series by its `geography`:

| `geography` | Rows kept | Series |
|---|---|---|
| `metro` | `RegionType == "msa"` with `StateName == "CA"`, plus the single `RegionType == "country"` row | the 12 affordability series, `home_value_metro`, `rent_metro` |
| `county` | `RegionType == "county"` with `StateName == "CA"` | `home_value_county`, `rent_county` |
| `state` | `RegionType == "state"` with `RegionName == "California"` | `home_value_state` |

`Location` strips the trailing `", CA"` (metros) or `" County"` (counties). `Geographic Level` maps `country → Nation`, `state → State`, `msa → Metro`, `county → County`. County files carry extra ID columns (`State`, `Metro`, FIPS codes), which are dropped.

**Place sets.** Each series names the set of places its file must contain (`places` in `sources.py`, defined in `schemas.py`): `affordability` (US + 26 metros), `metros` (US + 34 metros), `counties` (58), `rent_counties` (the 50 with a Zillow rent index), `state` (California). Each scenario's expected places are the union of the sets that feed it: Buy = US, California, 34 metros, 58 counties; Rent = US, 34 metros, 50 counties.

**Row coverage:** a scenario has a row for every place and every month column present in that scenario's files. Buy rows start at the home value files' first month (2000-03), and Rent rows at the rent files' first month (2015-01). No rows are invented before those months. A row stays even when its values are blank (a small place's early months, or affordability before 2012), so the grain is complete. In the 2026-11-16 release the table has 102,310 rows: 1,102 Nation, 960 State, 37,468 Metro and 62,780 County.

---

## Pipeline Phases

`build_zillow_affordability_dataset(config=None, logger=None)` runs five phases. Each wraps failures as `ZillowAffordabilityPipelinePhaseError("Phase N - <Name> failed: …")`. `config` may carry a `"paths"` override (used by tests).

| Phase | Does |
|---|---|
| 1 - Setup & Load | Paths, source config, schema config; load the saved current table (or `None`). |
| 2 - Acquisition | `acquire_with_fallback()` → `(payload, source_failed, source_used_manual)`. |
| 3 - Cleaning | Read each file, select its geography's rows, melt months (once per scenario the series applies to), stack series that share a measure column, outer-join the measure columns onto the grain, stamp `Release Date`; blank the hand-listed [known source errors](#known-source-errors) and build their reminders; `validate_cleaned()` is a hard gate. |
| 4 - Merge | `detect_new_data()` compares measures (ignoring `Release Date`) with the saved table, and treats a saved table with different columns (an older contract) as new; on new data, `summarize_revisions()` logs what changed. When nothing changed the saved table is kept as-is, including its original `Release Date`. |
| 5 - Validation & Finalize | `finalize_dataset()`, `validate_final()` (hard), `collect_warnings()` (soft, logged), then, only on new data, `write_release_snapshot()` followed by `write_current_dataset()`. |

**Fallback ladder.** Live (all 17 files) → manual folder (all 17 files present) → saved current table. Flags: live `(False, False)`, manual `(False, True)`, saved `(True, False)`. The saved table is returned unchanged with `new_data=False` and is not re-cleaned. If all three rungs fail, the error names each rung's failure. The ladder is all-or-nothing per rung: a release is never stitched together from live and manual files.

**Release date on the manual rung** is the newest modification date among the manual files, since a hand-copied file has no `Last-Modified` header. The run log says so.

**Write order.** The snapshot is written before the current table. If the current-table write then fails, the next run sees the same release as new again, finds an identical snapshot already saved, and finishes the write.

**Summary dict:** `dataframe`, `new_data`, `source_failed`, `source_used_manual`, `release_date`, `output_path`, `snapshot_path`, `row_count`, `revisions`, `warnings` (known-error reminders first, then soft checks), `known_source_errors` (per-error report).

---

## Functions

### `config/`

- `paths.get_paths()`: every path above, built from `lib.config.get_project_paths()`. Test file: `scripts/unit_tests/zillow_affordability/config/test_paths.py`
- `sources.get_source_config()`: base URL, the 17 series (key, folder, filename, url, column, scenarios, geography, place set), HTTP headers and timeout from `lib.config.get_default_http_settings()`. Test file: `scripts/unit_tests/zillow_affordability/config/test_sources.py`
- `schemas.get_schema_config()`: output columns, measure columns, grain keys, scenario order, geographic-level map and order, location suffixes, place sets and per-scenario expected places, per-scenario applicable measures, earliest months, soft-check tolerances, and known source errors. Test file: `scripts/unit_tests/zillow_affordability/config/test_schemas.py`

### `acquisition/`

- `zillow_downloader.download_all_series(source_config, download_directory)`: fetches all 17 files through the shared `fetch_response()`, writes each atomically, and returns `{"files": {key: path}, "release_date": "YYYY-MM-DD"}`. The release date is the newest `Last-Modified` date across the files. A 404 raises `ZillowLinkNotFoundError` naming the series, so the log says a link moved rather than that the code broke. Test file: `scripts/unit_tests/zillow_affordability/acquisition/test_zillow_downloader.py`
- `source_fallback.find_manual_files(source_config, manual_directory)`: returns the same payload shape from the manual folder, or raises naming the missing files. Test file: `scripts/unit_tests/zillow_affordability/acquisition/test_source_fallback.py`
- `source_fallback.acquire_with_fallback(source_config, paths, logger=None)`: the three-rung ladder. Test file: `scripts/unit_tests/zillow_affordability/acquisition/test_source_fallback.py`

### `cleaning/`

- `reshape_series.read_series_file(path)`: reads one Zillow CSV, keeping the five shared ID columns and the month columns, failing loudly if the ID columns are missing or no month columns are found. Test file: `scripts/unit_tests/zillow_affordability/cleaning/test_reshape_series.py`
- `reshape_series.select_places(raw, geography, schema_config)`: keeps the rows of a series' geography (see Row selection); raises on an unknown geography. Test file: same.
- `reshape_series.melt_series(selected, column, scenarios, schema_config)`: wide months → long rows on the grain, repeated for each scenario the series applies to. Test file: same.
- `reshape_series.build_cleaned_dataset(files, release_date, source_config, schema_config)`: runs the three steps for every series, stacks series that feed the same measure column, outer-joins the measure columns on the grain, adds blank columns for measures no series fills, stamps `Release Date`. Fails if any series lacks a place from its place set, naming the level and place. Test file: same.
- `known_source_errors.blank_known_source_errors(df, known_errors)`: blanks exactly the listed cells (levels × places × months × scenarios × columns) on a copy. Returns a report per error: rows matched, cells blanked, and the raw total/mortgage ratio range before blanking. Never infers cells by rule. Test file: `scripts/unit_tests/zillow_affordability/cleaning/test_known_source_errors.py`

### `merging/`

- `historical_merge.load_current_dataset(paths)`: the saved table with string-typed key columns, or `None`. Test file: `scripts/unit_tests/zillow_affordability/merging/test_historical_merge.py`
- `historical_merge.detect_new_data(existing, new, schema_config)`: `True` when there is no saved table, its columns differ from the contract, or any grain key or measure differs; ignores `Release Date`. Test file: same.
- `historical_merge.summarize_revisions(existing, new, schema_config)`: delegates to the shared `diff_revisions()` with `Date` as the period, comparing only the measures both tables carry. Test file: same.

### `validation/`

- `zillow_affordability_validators.validate_cleaned(df, schema_config)`: hard checks 1-5 below. Test file: `scripts/unit_tests/zillow_affordability/validation/test_zillow_affordability_validators.py`
- `zillow_affordability_validators.validate_final(df, schema_config, existing=None)`: all hard checks. Test file: same.
- `zillow_affordability_validators.collect_warnings(df, schema_config)`: soft checks, returned as messages. Test file: same.

### `output/`

- `finalize_dataset.finalize_dataset(df, schema_config)`: column order, dtypes, sort. Test file: `scripts/unit_tests/zillow_affordability/output/test_finalize_dataset.py`
- `finalize_dataset.write_current_dataset(df, paths)`: shared `archive_and_save()`; returns the path or `None` when bytes are identical. Test file: same.
- `finalize_dataset.write_release_snapshot(df, paths)`: writes the release's snapshot once. An identical existing snapshot is left alone; a **different** one with the same release date raises, because a snapshot is never overwritten. Test file: same.

---

## Validation

### Hard checks (block the save)

| # | Check | Why |
|---|---|---|
| 1 | Columns exactly match the contract, in order | The app reads columns by name |
| 2 | Not empty | An empty table means the source changed shape |
| 3 | No duplicate `(Geographic Level, Location, Date, Housing Scenario)` | Duplicates double-count in charts |
| 4 | `Geographic Level` and `Housing Scenario` values are in the allowed lists | Catches mislabelled rows |
| 5 | Every expected place, at its level, is present in each scenario that should carry it (Buy: 94 places; Rent: 85) | A missing place means Zillow renamed or dropped it; a human should look |
| 6 | One `Release Date`, a real date, not in the future | The current table holds one release |
| 7 | `Date` is `YYYY-MM`, contiguous per level, place and scenario, starts no later than the configured first month, and ends no later than the release month | Catches dropped or future months |
| 8 | Measures that don't apply to a scenario are blank | Keeps the scenario table above true |
| 9 | All measures ≥ 0 | Values, rents, costs, incomes, shares and years can't be negative |
| 10 | `Total Monthly Payment` ≥ `Mortgage Payment` where both are present | The total includes the mortgage |
| 11 | No `(Geographic Level, Location, Date, Housing Scenario)` in the saved table disappears | Zillow doesn't drop history; a lost month signals a truncated file |

### Soft checks (logged, never block)

| Check | Why soft |
|---|---|
| `Total Monthly Payment × 12 ÷ Income Needed` at 20% down is within 0.30 ± 0.005 | Zillow's own identity; a drift is worth reading about, but the source is the authority |
| `Typical Rent × 12 ÷ Income Needed` on Rent rows is within 0.30 ± 0.005 | The same identity for renting. It held exactly in all 3,522 metro-months of the 2026-11-16 release, so it ties the rent file to the renter affordability files |
| A place outside a scenario's expected list (e.g. Zillow adds rent for Alpine County) | New coverage is good news, but the expected lists should be updated on purpose |
| `Share of Income` above 1.0 | Possible in extreme markets, but worth a look |
| A place has no value in the latest month for a scenario | Zillow sometimes lags a series by a month |

---

## Frontend

| Piece | File |
|---|---|
| Client schema (fields, subsets, comparison dimension, monthly periods) | `lib/visualization/moduleSchemas/zillowAffordability.js` |
| Server reader (CSV parse, `queryLocations`, `queryFullTable`) | `lib/data/zillow_affordability.js` |
| Adapter | `zillowAffordabilityAdapter` in `lib/data/visualization/moduleAdapters.js` (generic adapter, no custom code) |
| API route (POST charts; GET `locations` and `table` only) | `app/api/zillow-affordability/route.js` |
| Default question | `lib/visualization/defaultQuestions.js`: Total Monthly Payment, Buy (10% down), San Francisco / Los Angeles / Sacramento / US, 2015-01 to latest (owner's chosen view, 2026-11-20, unchanged by the 2026-11-25 expansion); title reads "Total monthly payment over time by metro" via `labelMeta.subsetScopes` |
| Landing card, icon, freshness date | `lib/visualization/topicRegistry.js`, `components/landing/topicIcons.js`, `app/api/module-status/route.js` |
| Tests | `tests/js/lib/data/zillow_affordability_route.test.js`, `tests/js/lib/visualization/measureAvailability.test.js` (scenario and level availability, map levels, `SET_OUTCOME`), plus the topic lists in the default-question, registry, generic-route, locations-view and Navbar tests. Map behavior: `tests/js/lib/visualization/adapters/maps.test.js`, `tests/js/components/chart-builder/chartData.test.js`, `tests/js/components/charts/visx/ChartKey.test.js`, `tests/js/components/chart-builder/sections/GeographySection.test.js`, `tests/js/lib/visualization/colorScale.test.js`, `tests/js/lib/data/geography.test.js`, and the map-join cases in `tests/js/lib/data/generic_modules_v3_route.test.js` |

- **Subsets:** `Metros and US` (Metro + Nation, the default, so metros can sit against the benchmark), `Metros`, `Counties and California` (County + State), `Counties`, and `California and US` (State + Nation). Maps draw on `Counties` and `Metros`; California and the US have no shape here. Metros and counties never share a subset, because names like "Los Angeles" are both.
- **Comparison dimension:** `Housing Scenario`. Every comparison pins one scenario, because the scenarios carry different measures and never add up.
- **Which scenarios and levels carry which measure:** each measure field declares `availableFor: { "Housing Scenario": [...], "Geographic Level": [...] }`, mirroring the scenario table and the coverage table above. The comparison picker offers only those scenarios, and changing the outcome moves a comparison off a scenario that lacks the new measure (`reconcileComparisonsWithOutcomes` in `lib/visualization/comparisons.js`). Before this, Buy (5%/10% down) drew no line for Income Needed, and switching to Years to Save with a Rent comparison emptied the chart (found in the first preview, 2026-11-18). A test checks every `availableFor` list against where the committed CSV actually has values.
- **Levels follow the outcome too (owner decision 2026-11-25).** `availableSubsets(schema, measureIds)` in `lib/visualization/comparisons.js` keeps a subset only when every level it draws carries every outcome measure (`availableFor["Geographic Level"]`). The level menu offers only those subsets (`GeographySection`), and a map-shaped chart picks its level among them (`geometrySubsetsFor` / `geometrySubsetFor` in `chartAvailability.js` take the outcome ids). So a payment map sits on metros, not counties. Changing the outcome to one the chosen level lacks **clears** the level and its places (`SET_OUTCOME` in `chartConfigStore.js`) rather than choosing another one for the reader. Modules without a geographic `availableFor` are unaffected.
- **Axes shared by measures:** the two payments (`zillowMonthlyCost`), and Typical Home Value with Affordable Home Price (`zillowHomePrice`, so the price of a typical home can sit against what the median household can afford). Typical Rent has its own group, because no scenario carries both rent and a payment.
- **Units:** dollar measures (including Typical Home Value and Typical Rent) use `usd`, Share of Income uses `share` (stored 0-1, shown as a percent) and Years to Save uses `years`. These are new self-formatting units in `lib/visualization/fieldTypes.js`. When a chart shows a measure's actual values and the reader has picked no number type, the axis and tooltips read `$2,820`, `44.2%` or `10.6`, so the labels carry no unit suffix. Other topics' units are unaffected.
- **Map levels:** `Metros` draws from `data/data-cleaned/geography/california-metros.geojson` (35 shapes: the 34 Zillow metros and Bishop; see [Metro Map Geometry](#metro-map-geometry)), and `Counties` from the shared county outlines, joined on county name. How the maps behave is described in [Maps](#maps) below.
- **Time:** `yearRange` starts at 2000 and the period list at 2000-03, the first home value month.
- **Latest month is hard-coded** (`LATEST_MONTH` in the schema), the same convention as Building Permits. It must be bumped when new months land, or the editor's period list stops at the old month.

### Maps

The Zillow expansion was the first topic with a partial map level (metros don't cover the state) and with places a measure doesn't reach (8 counties have no rent), and the first metro map looked like scattered pieces with its cheapest metros reading as "no data". The fixes below are **shared map code**, so they apply to every topic's metro and county maps (owner decisions 2026-11-25).

| Behavior | What the reader sees | Where it lives |
|---|---|---|
| Base land | Metro and county maps draw the county shapes underneath in light gray (`#F2F2F2`, one step darker than the editor's white) with light county lines. The base is drawn first and is silent on hover, so land outside the metros, or around the picked counties, stays visible. County symbol maps already outline every county and get no extra base. | `CHART_STYLE.mapBasemap` in `lib/visualization/chartStyle.js`; `BASEMAP_BY_LEVEL` in `lib/visualization/chartAvailability.js`; `loadObservationGeometry` in `components/chart-builder/chartData.js`; `basemapTrace` in `lib/visualization/adapters/index.js` |
| Key entry | The key ends with an outlined light-gray swatch naming the base: "Outside metro areas" on metro maps. On county maps it reads "Not selected" (places picked) or "Not in dataset" (whole level), and appears only when some county is blank. | `basemapLabel` and `withBasemapEntry` in `lib/visualization/adapters/index.js`; the outlined swatch in `components/charts/visx/ChartKey.js` |
| Not in dataset | With the whole level shown, a shape with no data row (Bishop on a Zillow metro map; Alpine and the other counties with no Zillow rent) shows its name and "Not in dataset" on hover. With places picked, unpicked shapes stay silent, because they are not missing from the data. | `notInDatasetTrace` in `lib/visualization/adapters/index.js`; the question's geography reaches the map through `lib/visualization/previewInput.js` |
| Framing | A map of the whole level fits the state. With places picked, the frame zooms to them and the base shows the land around them. | `mapFigure` and `symbolMapFigure` in `lib/visualization/adapters/index.js` |
| Default colors | Five oranges from the palest published orange: `#F9E1D9`, `#FFCEBD`, `#E9632A`, `#CA4F1A`, `#8F3811`. The guide example's first step, the near-white `#ECE8E7`, read as "no data" beside the gray land, so it was dropped. Maps on a diverging scale keep the neutral midpoint, where it marks the middle value. | `PPIC_MAP_SEQUENTIAL` in `lib/visualization/ppicRamps.js`, used by `ppic-map-orange` in `lib/visualization/palettes.js` |
| Place list | Once a level is chosen on a map, every place is checked, because an empty selection already draws the whole level. Unchecking a place stores the rest; checking every place again stores the empty list (the whole level). Clear unchecks the list and notes that the map keeps showing every place until a place is checked, since a map can't store "no places". Line and bar charts still start with nothing checked. | `GeographySection` in `components/chart-builder/sections/GeographySection.js` |
| Level choice | A map picks its level among the levels that carry the outcome, so a payment map sits on metros, not counties. | `geometrySubsetsFor` and `geometrySubsetFor` in `lib/visualization/chartAvailability.js` |

The visualization specification ([[visualization-specification]]) carries the same rules in its map section.

---

## Metro Map Geometry

The 35 metro shapes (26 metropolitan, 9 micropolitan) are shared app geometry, not part of this topic's pipeline. Building Permits' `Metros` subset uses them too; its maps show the micropolitan areas and Bishop as "Not in dataset".

| Step | File |
|---|---|
| Cut California out of the national CBSA file, split Fresno/Madera, rebuild shared borders | `scripts/shared/geography/extract_california_metros.py` → `assets/ca_metros.geojson` |
| Simplify, round, wind for drawing, check coverage | `scripts/shared/geography/simplify_geometries.py` (`metros` layer) → `data/data-cleaned/geography/california-metros.geojson` (35 features, 1,940 points, 43 KB) |
| Serve and join | `lib/data/geography.js` (`metros` level; joins on `NAME` or `ALT_NAME`), `GEOMETRY_LEVEL_BY_SUBSET.Metros` in `lib/visualization/chartAvailability.js` |

- **Source:** the 2023 OMB CBSA boundaries (NTAD), saved by the researcher at `data/data-raw/zillow/NTAD_Core_Based_Statistical_Areas_*.geojson` (935 areas, 135 MB, gitignored). The 25 California metropolitan areas and 9 micropolitan areas are kept (out-of-state areas are dropped). The micropolitan areas are Zillow's 8 plus Bishop (Inyo County), which Zillow doesn't publish; it is drawn so a hover can say so rather than leave a hole (owner, 2026-11-25). Zillow's "Eureka" and "Truckee" are the federal "Eureka-Arcata" and "Truckee-Grass Valley".
- **Fresno and Madera:** the 2023 delineation merged Madera County into the Fresno metro, but Zillow still reports them separately. Madera is the 2023 Fresno shape clipped to Madera County, and Fresno is the rest, so both keep the metro file's outer edge. Their areas match the counties within 1 km².
- **Join keys:** `GEOID` is the CBSA code (Madera keeps its pre-2023 code, 31460). `NAME` is Zillow's short label. `ALT_NAME` holds Building Permits' label where the two differ: Inland Empire (Riverside), Santa Barbara (Santa Maria) and Ventura (Oxnard).
- **Shared borders:** splitting Fresno adds a corner on Merced's border that Merced's ring lacks, and a sliver under the 11 m grid collapsed into a spike when rounded. Both failed the simplifier's coverage check. The extractor rounds to the simplifier's grid first, then rebuilds every shape from one noded set of border lines (`as_valid_coverage`), so neighbors share identical edges.
- **Water:** CBSA shapes include water, so San Francisco Bay and other bays fill in, where the county outlines show the shoreline.
- **Building Permits caveat:** the Census permit survey stopped reporting Madera after 2023-12, so recent Building Permits maps show 25 metros. Its post-2023 Fresno figures likely cover Fresno and Madera together, while the Fresno shape is Fresno County only. A developer should confirm this before publishing Building Permits metro maps.
- **Rebuild:** run the extractor with `--source <national CBSA file>`, then `simplify_geometries`. Both refuse to write when a check fails.

---

## Known Source Errors

Cells confirmed wrong in Zillow's own files are listed in `known_source_errors` in `config/schemas.py` and blanked in Phase 3. Each entry names its levels, places, months, scenarios and columns explicitly, plus when it was recorded, the release it was found in, and why.

| Id | Level | Places | Months | Scenarios | Columns blanked | Found in release |
|---|---|---|---|---|---|---|
| `zillow-2013-tax-insurance-spike` | Metro | Hanford, Santa Rosa, Yuba City | 2013-01 to 2013-12 | Buy (5%, 10%, 20% down) | Total Monthly Payment, Income Needed, Share of Income, Affordable Home Price | 2026-11-16 |

**Evidence.** Santa Rosa's total monthly payment at 20% down reads $1,788 in December 2012, $26,412 in January 2013, $31,950 in December 2013 and $2,319 in January 2014. The mortgage payment moves smoothly through the same months ($1,245 → $1,277 → $1,742 → $1,758), so the fault is in the tax, insurance or maintenance component. Hanford and Yuba City show the same pattern. Income Needed, Share of Income and Affordable Home Price are computed from the total, so they carry the error (for example, Hanford's 2013 affordable price reads about $15,000 against $226,000 a month earlier).

**Why a list, not a rule (owner decision 2026-11-18).** A ratio rule ("blank wherever total exceeds 3× mortgage") would separate these rows cleanly today: normal months run 1.15-1.80×. But it would also silently blank any future value that trips it, with nobody deciding. For now only cells a person has confirmed are blanked.

**Recheck at every refresh.** Each run adds a `known source error …` reminder to the run's warnings and log, with the matched rows' raw total/mortgage ratio for that release. If the ratio is back in the normal range, Zillow has fixed the data: remove the entry, re-run, and the corrected values flow in as a revision. If the entry matches no rows, Zillow has changed the series and the entry needs review.

---

## Source Facts and Design Decisions

- **Housing Scenario column (researcher, 2026-11-18).** The researcher asked for a down-payment breakdown for mortgage and total payments. Adding `Rent` as a fourth value puts renter income and share in the same columns as buying, which serves the topic's headline question better than separate renter columns.
- **Latest table plus per-release snapshots (researcher, 2026-11-18).** Keeping every release in one table would add about 2 MB a month (about 8.3 MB since the 2026-11-25 expansion) and slow the app. Where the snapshot files are stored long term is a developer decision (see Open Items).
- **Fresno and Madera drawn from county outlines (researcher, 2026-11-18).** See [Caveats](#caveats).
- **Fixed links verified (2026-11-18).** All 12 links returned 200, and three were byte-identical in size to the researcher's downloads, with `Last-Modified` 2026-11-16.
- **Definitions** come from the Zillow Housing Data page, saved by the researcher as a PDF on 2026-11-18 and copied as text on 2026-12-02; they are quoted in [Zillow's Definitions](#zillows-definitions). The 30% identity was also checked against the data: `Total Monthly Payment × 12 ÷ Income Needed = 0.300` for Fresno, Los Angeles and the US in October 2026.
- **`Nation` is a new `Geographic Level` value.** The existing vocabulary has no country level.
- **2013 values blanked by explicit list (owner decision 2026-11-18).** See [Known Source Errors](#known-source-errors).
- **No rounding.** Values keep the source's full precision so cross-checks match exactly. The app formats them for display.
- **Home values and rents added to this topic, not a sibling (researcher, 2026-11-25).** One topic lets a chart set the price of a home beside the cost of buying it. Typical Home Value repeats on all three Buy rows (the same home whatever the down payment), and Typical Rent goes on the Rent row.
- **Seasonally adjusted rents only (researcher, 2026-11-25).** Matches every other series in the topic. Zillow's unadjusted rent files are not used.
- **8 smaller metros, the state and all counties added (researcher, 2026-11-25).** They carry home values and rents only. County names drop "County" to match the project's other topics, so `Geographic Level` joined the grain.
- **Forecasts left out (researcher, 2026-11-25).** Zillow's one-year home value forecast (metro) and rent forecasts (US only) are three future points from one base month, a different shape from the monthly history. See Open Items.
- **Levels follow the outcome (owner, 2026-11-25).** The level menu offers only levels that carry the chosen measure, and changing to a measure the chosen level lacks clears the level rather than picking another one for the reader. See [Frontend](#frontend).
- **Map shapes for the smaller metros, and Bishop (owner, 2026-11-25).** All 34 Zillow metros map. Bishop is drawn although Zillow doesn't publish it, so a hover can say "Not in dataset" instead of leaving a hole. See [Metro Map Geometry](#metro-map-geometry).
- **Base land, default map colors, and the checked place list (owner, 2026-11-25).** Shared map changes, made for every topic. See [Maps](#maps).
- **The 2026-11-16 snapshot was replaced once (researcher, 2026-11-25).** The expanded contract changed the table for a release already snapshotted, and the pipeline never overwrites a snapshot. The narrower snapshot was removed by hand and the pipeline wrote the expanded one. Before the swap was accepted, all 18,252 rows of the old table were confirmed present in the new one with 0 changed values. The old file stays in git history.

---

## Open Items

- [ ] **At the next Zillow refresh:** recheck the 2013 [known source error](#known-source-errors) and remove it once Zillow corrects the data. Consider reporting it to Zillow Research.
- [ ] Decide whether known source errors should stay hand-listed or move to a reviewed rule (the 3× ratio separates them cleanly today).
- [ ] Confirm Zillow's terms allow republishing on the PPIC site.
- [ ] Decide where snapshot files live long term (committed, or external storage). About 8.3 MB per release since the 2026-11-25 expansion (was 2 MB).
- [ ] Consider adding Zillow's forecasts (metro home value growth; US rent growth) as a separate design: base month, horizon and % growth.
- [ ] Add the topic to `projectSpec.md` and the `docs/agent/AGENTS.md` topic list.
- [ ] Confirm what Building Permits' post-2023 "Fresno" covers (see [Metro Map Geometry](#metro-map-geometry)).
- [ ] Consider moving `availableFor` and the self-formatting units into `projectSpec.md`'s shared field-catalog docs, since other topics can use them.
- [ ] Derive the schema's latest month from the data, or bump `LATEST_MONTH` with each refresh (shared issue with Building Permits).
- [ ] Schedule a monthly refresh. The pipeline runs unattended with no arguments.
- [ ] Have a developer or programmer review the shared code changed for this topic: the editor's level rule (`lib/visualization/comparisons.js`, `chartAvailability.js`, `components/chart-builder/chartConfigStore.js`, `sections/GeographySection.js`), the map work (`lib/visualization/adapters/index.js`, `previewInput.js`, `chartStyle.js`, `ppicRamps.js`, `palettes.js`, `components/chart-builder/chartData.js`, `components/charts/visx/ChartKey.js`), and the metro shapes (`scripts/shared/geography/extract_california_metros.py`, `simplify_geometries.py`, `assets/ca_metros.geojson`).
- [ ] Consider the same base land for region and US-state maps, which don't have it yet.
- [ ] If Zillow starts publishing rent for one of the 8 counties without it, the run logs an "unexpected place" warning; move that county off `_COUNTIES_WITHOUT_RENT` in `config/schemas.py`.
- [ ] Review this specification and move it out of `Draft`.
