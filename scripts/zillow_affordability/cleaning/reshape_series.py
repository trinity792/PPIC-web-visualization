"""
reshape_series.py — turns the 17 wide Zillow files into one long table on (Geographic Level, Location, Date, Housing Scenario).

Data sources:
    - data/data-raw/zillow-affordability/*.csv — raw Zillow files (live or manual)
    - scripts/zillow_affordability/config — source and schema configs

Outputs:
    - pandas.DataFrame — contract-shaped table with Release Date stamped

Usage:
    from scripts.zillow_affordability.cleaning.reshape_series import build_cleaned_dataset

Test Folders:
    - scripts/unit_tests/zillow_affordability/cleaning/
"""

import re
from functools import reduce

import pandas as pd

"""
========================================================================================================================
Constants
========================================================================================================================
"""

ID_COLUMNS = ["RegionID", "SizeRank", "RegionName", "RegionType", "StateName"]
_MONTH_COLUMN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_LONG_KEYS = ["Geographic Level", "Location", "Date", "Housing Scenario"]

"""
========================================================================================================================
Per-file Steps
========================================================================================================================
"""


def read_series_file(path):
    """Read one Zillow CSV, keeping ID and month-end columns; raise ValueError if ID columns or month columns are missing. Test file: scripts/unit_tests/zillow_affordability/cleaning/test_reshape_series.py"""
    raw = pd.read_csv(path)
    missing = [column for column in ID_COLUMNS if column not in raw.columns]
    if missing:
        raise ValueError(f"{path} is missing Zillow ID columns: {missing}")
    months = [column for column in raw.columns if _MONTH_COLUMN.match(str(column))]
    if not months:
        raise ValueError(f"{path} has no month columns (expected YYYY-MM-DD headers)")
    return raw[[*ID_COLUMNS, *months]]


def select_places(raw, geography, schema_config):
    """
    Keep the rows a series' geography covers: California metros and the US row (`metro`), California counties (`county`), or the California state row (`state`).

    Raises:
        ValueError: an unknown geography name

    Test file:
        scripts/unit_tests/zillow_affordability/cleaning/test_reshape_series.py
    """
    in_state = raw["StateName"] == schema_config["state_code"]
    if geography == "metro":
        keep = ((raw["RegionType"] == "msa") & in_state) | (raw["RegionType"] == "country")
    elif geography == "county":
        keep = (raw["RegionType"] == "county") & in_state
    elif geography == "state":
        keep = (raw["RegionType"] == "state") & (raw["RegionName"] == schema_config["state_name"])
    else:
        raise ValueError(f"unknown series geography {geography!r}; expected metro, county, or state")
    return raw[keep].copy()


def melt_series(selected, column, scenarios, schema_config):
    """
    Melt one series from wide months into long rows on the contract grain, once per scenario it applies to.

    Location drops Zillow's ", CA" / " County" suffix; Date becomes YYYY-MM; blank cells stay
    NaN (never 0). A home value applies to all three Buy scenarios, so it is repeated on each.

    Returns:
        DataFrame with Geographic Level, Location, Date, Housing Scenario, and the measure column.

    Test file:
        scripts/unit_tests/zillow_affordability/cleaning/test_reshape_series.py
    """
    months = [name for name in selected.columns if name not in ID_COLUMNS]
    long_rows = selected.melt(id_vars=["RegionName", "RegionType"], value_vars=months, var_name="Month", value_name=column)
    suffixes = long_rows["RegionType"].map(schema_config["location_suffixes"]).fillna("")
    long_rows["Location"] = [name.removesuffix(suffix) for name, suffix in zip(long_rows["RegionName"], suffixes, strict=True)]
    long_rows["Geographic Level"] = long_rows["RegionType"].map(schema_config["geographic_level_map"])
    long_rows["Date"] = long_rows["Month"].str.slice(0, 7)
    per_scenario = [long_rows.assign(**{"Housing Scenario": scenario}) for scenario in scenarios]
    return pd.concat(per_scenario, ignore_index=True)[[*_LONG_KEYS, column]]


"""
========================================================================================================================
Combine
========================================================================================================================
"""


def _missing_places(long_rows, place_set):
    """Return "Level Place" labels for places in a series' place set that the series lacks."""
    present = set(zip(long_rows["Geographic Level"], long_rows["Location"], strict=True))
    return sorted(f"{level} {name}" for level, names in place_set.items() for name in names if (level, name) not in present)


def build_cleaned_dataset(files, release_date, source_config, schema_config):
    """
    Read, select, and melt every series, join them onto the grain, and stamp the release date.

    Series feeding the same measure column (e.g. Typical Home Value from the metro, county, and
    state files) are stacked; the measure columns are then outer-joined on the grain, so a row
    exists wherever any file has that place and month. A measure a row has no source for stays blank.

    Args:
        files: {series key: Path}
        release_date: YYYY-MM-DD release the files came from
        source_config: get_source_config() output
        schema_config: get_schema_config() output

    Returns:
        DataFrame with the contract's output columns.

    Raises:
        ValueError: a series is missing a place from its place set (renamed or dropped by Zillow)

    Test file:
        scripts/unit_tests/zillow_affordability/cleaning/test_reshape_series.py
    """
    by_column = {}
    for series in source_config["series"]:
        selected = select_places(read_series_file(files[series["key"]]), series["geography"], schema_config)
        long_rows = melt_series(selected, series["column"], series["scenarios"], schema_config)
        missing = _missing_places(long_rows, schema_config["place_sets"][series["places"]])
        if missing:
            raise ValueError(f"series {series['key']} is missing expected places: {', '.join(missing)}")
        by_column.setdefault(series["column"], []).append(long_rows)

    column_frames = [pd.concat(frames, ignore_index=True) for frames in by_column.values()]
    combined = reduce(lambda left, right: left.merge(right, on=_LONG_KEYS, how="outer"), column_frames)
    for column in schema_config["measure_columns"]:
        if column not in combined.columns:
            combined[column] = float("nan")
    combined["Release Date"] = release_date
    return combined[schema_config["output_columns"]]
