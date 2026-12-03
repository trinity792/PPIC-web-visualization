"""
helpers.py — synthetic Zillow affordability, home value, and rent inputs and paths shared by the zillow_affordability tests.

Data sources:
    - scripts/zillow_affordability/config — the real source and schema configs the fixtures mirror

Outputs:
    - Raw Zillow-shaped CSVs and tmp-path path dicts for tests

Usage:
    from scripts.unit_tests.zillow_affordability.helpers import write_raw_files, make_paths

Test Folders:
    - scripts/unit_tests/zillow_affordability/
"""

from pathlib import Path

import pandas as pd

from scripts.zillow_affordability.config.schemas import get_schema_config
from scripts.zillow_affordability.config.sources import get_source_config

"""
========================================================================================================================
Constants
========================================================================================================================
"""

# Real files start at different months; the synthetic ones keep that shape in miniature.
# Home values start one month before the affordability series, as Zillow's do (2000 vs 2012),
# so the Buy rows' first month carries only the home value.
HOME_VALUE_MONTHS = ["2000-03-31", "2000-04-30", "2000-05-31"]
BUY_MONTHS = ["2000-04-30", "2000-05-31"]
RENT_MONTHS = ["2000-04-30", "2000-05-31"]
RELEASE_DATE = "2026-11-16"
ID_COLUMNS = ["RegionID", "SizeRank", "RegionName", "RegionType", "StateName"]
# County files carry extra ID columns the pipeline ignores.
COUNTY_EXTRA_COLUMNS = ["State", "Metro", "StateCodeFIPS", "MunicipalCodeFIPS"]

# Base value per series key, chosen so Total Monthly Payment > Mortgage Payment and the
# 30% identity holds for buying (income = total * 12 / 0.30 at 20% down) and renting
# (income = rent * 12 / 0.30).
_SERIES_BASE = {
    "mortgage_payment_05": 1400.0,
    "mortgage_payment_10": 1300.0,
    "mortgage_payment_20": 1000.0,
    "total_monthly_payment_05": 1900.0,
    "total_monthly_payment_10": 1800.0,
    "total_monthly_payment_20": 1500.0,
    "new_homeowner_income_needed": 60000.0,
    "new_homeowner_affordability": 0.35,
    "affordable_price": 300000.0,
    "years_to_save": 9.5,
    "new_renter_income_needed": 50000.0,
    "new_renter_affordability": 0.28,
    "home_value_metro": 400000.0,
    "home_value_county": 400000.0,
    "home_value_state": 400000.0,
    "rent_metro": 1250.0,
    "rent_county": 1250.0,
}

_RAW_NAME_FORMAT = {"Nation": "{}", "State": "{}", "Metro": "{}, CA", "County": "{} County"}
_REGION_TYPE = {"Nation": "country", "State": "state", "Metro": "msa", "County": "county"}
_OUT_OF_STATE = {"metro": ("New York, NY", "msa", "NY"), "county": ("Clark County", "county", "NV"), "state": ("Nevada", "state", None)}

"""
========================================================================================================================
Builders
========================================================================================================================
"""


def _series(series_key):
    """Return one series' config entry by key."""
    return next(item for item in get_source_config()["series"] if item["key"] == series_key)


def _place_factor(level, location):
    """Return a per-place multiplier shared by every file, so cross-file identities hold per place."""
    schema = get_schema_config()
    master = [(lvl, name) for lvl in schema["geographic_level_order"] for name in schema["expected_places"]["Buy (20% down)"].get(lvl, [])]
    return 1 + master.index((level, location)) / 100


def raw_places(series_key):
    """Return (RegionName, RegionType, StateName, level, location) for a series' expected places plus one out-of-state place."""
    series = _series(series_key)
    places = []
    for level, names in get_schema_config()["place_sets"][series["places"]].items():
        state = None if level in ("Nation", "State") else "CA"
        places += [(_RAW_NAME_FORMAT[level].format(name), _REGION_TYPE[level], state, level, name) for name in names]
    region_name, region_type, state = _OUT_OF_STATE[series["geography"]]
    places.append((region_name, region_type, state, None, None))
    return places


def make_raw_frame(series_key, months=None, scale=1.0):
    """Build one wide Zillow-shaped frame for a series: ID columns then one month-end column per month."""
    months = series_months(series_key) if months is None else months
    base = _SERIES_BASE[series_key] * scale
    is_county = _series(series_key)["geography"] == "county"
    rows = []
    for index, (name, region_type, state, level, location) in enumerate(raw_places(series_key)):
        row = {"RegionID": 100000 + index, "SizeRank": index, "RegionName": name, "RegionType": region_type, "StateName": state}
        if is_county:
            row.update({"State": state, "Metro": "", "StateCodeFIPS": 6, "MunicipalCodeFIPS": index})
        factor = _place_factor(level, location) if level else 1.0
        for month in months:
            # Identity-preserving values: every series moves by the same factor per place.
            row[month] = base * factor
        rows.append(row)
    id_columns = [*ID_COLUMNS, *COUNTY_EXTRA_COLUMNS] if is_county else ID_COLUMNS
    return pd.DataFrame(rows, columns=[*id_columns, *months])


def series_months(series_key):
    """Return the synthetic month columns for a series, mirroring which real files start earlier."""
    if series_key.startswith("home_value"):
        return HOME_VALUE_MONTHS
    return RENT_MONTHS if "rent" in series_key else BUY_MONTHS


def write_raw_files(directory, scale=1.0, overrides=None):
    """
    Write all 17 synthetic Zillow files into a directory under their real Zillow filenames.

    Args:
        directory: destination folder (created if missing)
        scale: multiplier applied to every value, to simulate a revised release
        overrides: optional {series_key: DataFrame} replacing a generated frame

    Returns:
        dict of series key -> written Path.
    """
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    overrides = overrides or {}
    written = {}
    for series in get_source_config()["series"]:
        key = series["key"]
        frame = overrides.get(key)
        if frame is None:
            frame = make_raw_frame(key, scale=scale)
        path = directory / series["filename"]
        frame.to_csv(path, index=False)
        written[key] = path
    return written


def make_paths(tmp_path):
    """Return a get_paths()-shaped dict rooted under a pytest tmp_path."""
    tmp_path = Path(tmp_path)
    cleaned = tmp_path / "data-cleaned" / "zillow-affordability"
    raw = tmp_path / "data-raw" / "zillow-affordability"
    return {
        "project_root": tmp_path,
        "current_data_path": cleaned / "ZillowAffordability_Current.csv",
        "snapshot_directory": cleaned / "snapshots",
        "download_directory": raw,
        "manual_directory": raw / "manual",
        "archive_directory": tmp_path / "archive" / "zillow-affordability",
        "logs_directory": tmp_path / "logs",
    }
