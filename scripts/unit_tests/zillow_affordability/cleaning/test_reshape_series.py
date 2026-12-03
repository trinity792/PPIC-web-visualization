import pandas as pd
import pytest

from scripts.unit_tests.zillow_affordability.helpers import (
    BUY_MONTHS,
    HOME_VALUE_MONTHS,
    RELEASE_DATE,
    make_raw_frame,
    write_raw_files,
)
from scripts.zillow_affordability.cleaning.reshape_series import (
    build_cleaned_dataset,
    melt_series,
    read_series_file,
    select_places,
)
from scripts.zillow_affordability.config.schemas import get_schema_config
from scripts.zillow_affordability.config.sources import get_source_config

SCHEMA = get_schema_config()
# Buy: 94 places (US, California, 34 metros, 58 counties) x 3 scenarios x 3 home-value months.
# Rent: 85 places (US, 34 metros, 50 counties) x 2 months.
EXPECTED_ROWS = 94 * 3 * 3 + 85 * 2


def _cleaned(tmp_path, **kwargs):
    return build_cleaned_dataset(write_raw_files(tmp_path, **kwargs), RELEASE_DATE, get_source_config(), SCHEMA)


def _cell(frame, level, location, date, scenario, column):
    row = frame[(frame["Geographic Level"] == level) & (frame["Location"] == location) & (frame["Date"] == date) & (frame["Housing Scenario"] == scenario)]
    assert len(row) == 1, (level, location, date, scenario)
    return row[column].item()


def test_read_series_file_keeps_ids_and_month_columns(tmp_path):
    path = tmp_path / "series.csv"
    make_raw_frame("years_to_save").to_csv(path, index=False)

    frame = read_series_file(path)

    assert list(frame.columns[:5]) == ["RegionID", "SizeRank", "RegionName", "RegionType", "StateName"]
    assert list(frame.columns[5:]) == BUY_MONTHS


def test_read_series_file_drops_extra_county_id_columns(tmp_path):
    path = tmp_path / "county.csv"
    make_raw_frame("home_value_county").to_csv(path, index=False)

    frame = read_series_file(path)

    assert list(frame.columns) == ["RegionID", "SizeRank", "RegionName", "RegionType", "StateName", *HOME_VALUE_MONTHS]


def test_read_series_file_rejects_a_file_missing_id_columns(tmp_path):
    path = tmp_path / "series.csv"
    make_raw_frame("years_to_save").drop(columns="RegionType").to_csv(path, index=False)

    with pytest.raises(ValueError, match="RegionType"):
        read_series_file(path)


def test_read_series_file_rejects_a_file_with_no_month_columns(tmp_path):
    path = tmp_path / "series.csv"
    make_raw_frame("years_to_save", months=[]).to_csv(path, index=False)

    with pytest.raises(ValueError, match="month"):
        read_series_file(path)


def test_select_places_keeps_california_metros_and_the_us_for_metro_files():
    selected = select_places(make_raw_frame("years_to_save"), "metro", SCHEMA)

    assert len(selected) == 27
    assert "New York, NY" not in set(selected["RegionName"])
    assert "United States" in set(selected["RegionName"])


def test_select_places_keeps_california_counties_for_county_files():
    selected = select_places(make_raw_frame("home_value_county"), "county", SCHEMA)

    assert len(selected) == 58
    assert set(selected["RegionType"]) == {"county"}
    assert "Clark County" not in set(selected["RegionName"])


def test_select_places_keeps_only_california_for_state_files():
    selected = select_places(make_raw_frame("home_value_state"), "state", SCHEMA)

    assert selected["RegionName"].tolist() == ["California"]


def test_select_places_rejects_an_unknown_geography():
    with pytest.raises(ValueError, match="geography"):
        select_places(make_raw_frame("years_to_save"), "city", SCHEMA)


def test_melt_series_produces_grain_rows_with_plain_names_and_months():
    selected = select_places(make_raw_frame("years_to_save"), "metro", SCHEMA)

    long_rows = melt_series(selected, "Years to Save", ["Buy (20% down)"], SCHEMA)

    assert list(long_rows.columns) == ["Geographic Level", "Location", "Date", "Housing Scenario", "Years to Save"]
    assert len(long_rows) == 27 * 2
    us = long_rows[long_rows["Location"] == "United States"]
    assert set(us["Geographic Level"]) == {"Nation"}
    assert set(long_rows.loc[long_rows["Location"] == "Fresno", "Geographic Level"]) == {"Metro"}
    assert sorted(us["Date"]) == ["2000-04", "2000-05"]


def test_melt_series_names_counties_without_the_county_suffix():
    selected = select_places(make_raw_frame("home_value_county"), "county", SCHEMA)

    long_rows = melt_series(selected, "Typical Home Value", ["Buy (20% down)"], SCHEMA)

    assert set(long_rows["Geographic Level"]) == {"County"}
    assert "Los Angeles" in set(long_rows["Location"])
    assert not long_rows["Location"].str.endswith(" County").any()


def test_melt_series_repeats_a_series_on_each_of_its_scenarios():
    selected = select_places(make_raw_frame("home_value_state"), "state", SCHEMA)
    scenarios = ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)"]

    long_rows = melt_series(selected, "Typical Home Value", scenarios, SCHEMA)

    assert len(long_rows) == 3 * 3
    assert set(long_rows["Geographic Level"]) == {"State"}
    assert long_rows.groupby("Date")["Typical Home Value"].nunique().eq(1).all()


def test_melt_series_keeps_blank_values_blank_never_zero():
    raw = make_raw_frame("new_renter_affordability")
    raw.loc[raw["RegionName"] == "Fresno, CA", "2000-04-30"] = None
    selected = select_places(raw, "metro", SCHEMA)

    long_rows = melt_series(selected, "Share of Income", ["Rent"], SCHEMA)

    cell = long_rows[(long_rows["Location"] == "Fresno") & (long_rows["Date"] == "2000-04")]["Share of Income"]
    assert len(cell) == 1 and pd.isna(cell.item())


def test_build_cleaned_dataset_joins_all_series_onto_the_grain(tmp_path):
    cleaned = _cleaned(tmp_path)

    assert list(cleaned.columns) == SCHEMA["output_columns"]
    assert set(cleaned["Release Date"]) == {RELEASE_DATE}
    assert len(cleaned) == EXPECTED_ROWS
    assert not cleaned.duplicated(SCHEMA["grain_keys"]).any()


def test_a_metro_and_a_county_with_the_same_name_stay_separate(tmp_path):
    cleaned = _cleaned(tmp_path)

    la = cleaned[(cleaned["Location"] == "Los Angeles") & (cleaned["Date"] == "2000-05") & (cleaned["Housing Scenario"] == "Buy (20% down)")]
    assert sorted(la["Geographic Level"]) == ["County", "Metro"]
    county = la[la["Geographic Level"] == "County"].iloc[0]
    assert pd.notna(county["Typical Home Value"]) and pd.isna(county["Mortgage Payment"])


def test_build_cleaned_dataset_blanks_measures_a_scenario_does_not_have(tmp_path):
    cleaned = _cleaned(tmp_path)

    for scenario, applicable in SCHEMA["applicable_measures"].items():
        rows = cleaned[cleaned["Housing Scenario"] == scenario]
        for column in SCHEMA["measure_columns"]:
            if column not in applicable:
                assert rows[column].isna().all(), (scenario, column)


def test_affordability_measures_exist_only_for_the_26_metros_and_the_us(tmp_path):
    cleaned = _cleaned(tmp_path)
    buy20 = cleaned[(cleaned["Housing Scenario"] == "Buy (20% down)") & (cleaned["Date"] == "2000-05")]

    with_payment = buy20[buy20["Mortgage Payment"].notna()]
    assert len(with_payment) == 27
    assert set(with_payment["Geographic Level"]) == {"Nation", "Metro"}
    assert pd.isna(_cell(cleaned, "Metro", "Eureka", "2000-05", "Buy (20% down)", "Mortgage Payment"))
    assert pd.notna(_cell(cleaned, "Metro", "Eureka", "2000-05", "Buy (20% down)", "Typical Home Value"))


def test_buy_rows_start_with_the_home_value_months(tmp_path):
    cleaned = _cleaned(tmp_path)

    assert pd.notna(_cell(cleaned, "Metro", "Fresno", "2000-03", "Buy (5% down)", "Typical Home Value"))
    assert pd.isna(_cell(cleaned, "Metro", "Fresno", "2000-03", "Buy (5% down)", "Mortgage Payment"))


def test_the_home_value_is_the_same_on_every_buy_scenario(tmp_path):
    cleaned = _cleaned(tmp_path)
    buy = cleaned[cleaned["Housing Scenario"] != "Rent"]

    per_cell = buy.groupby(["Geographic Level", "Location", "Date"])["Typical Home Value"].agg(["nunique", "size"])
    assert (per_cell["nunique"] == 1).all() and (per_cell["size"] == 3).all()


def test_counties_without_zillow_rent_have_no_rent_rows(tmp_path):
    cleaned = _cleaned(tmp_path)
    rent_counties = set(cleaned.loc[(cleaned["Housing Scenario"] == "Rent") & (cleaned["Geographic Level"] == "County"), "Location"])

    assert len(rent_counties) == 50
    assert "Alpine" not in rent_counties


def test_build_cleaned_dataset_does_not_invent_rent_rows_before_the_rent_files_start(tmp_path):
    cleaned = _cleaned(tmp_path)

    rent_months = set(cleaned.loc[cleaned["Housing Scenario"] == "Rent", "Date"])
    assert rent_months == {"2000-04", "2000-05"}


def test_build_cleaned_dataset_keeps_source_precision(tmp_path):
    files = write_raw_files(tmp_path)
    raw = pd.read_csv(files["mortgage_payment_10"])
    source_value = raw.loc[raw["RegionName"] == "San Jose, CA", "2000-05-31"].item()
    raw_rent = pd.read_csv(files["rent_county"])
    rent_value = raw_rent.loc[raw_rent["RegionName"] == "San Mateo County", "2000-05-31"].item()

    cleaned = build_cleaned_dataset(files, RELEASE_DATE, get_source_config(), SCHEMA)

    assert _cell(cleaned, "Metro", "San Jose", "2000-05", "Buy (10% down)", "Mortgage Payment") == source_value
    assert _cell(cleaned, "County", "San Mateo", "2000-05", "Rent", "Typical Rent") == rent_value


def test_build_cleaned_dataset_fails_when_one_series_is_missing_a_place(tmp_path):
    no_madera = make_raw_frame("years_to_save")
    no_madera = no_madera[no_madera["RegionName"] != "Madera, CA"]
    files = write_raw_files(tmp_path, overrides={"years_to_save": no_madera})

    with pytest.raises(ValueError, match="years_to_save.*Madera"):
        build_cleaned_dataset(files, RELEASE_DATE, get_source_config(), SCHEMA)


def test_build_cleaned_dataset_fails_when_a_county_file_is_missing_a_county(tmp_path):
    no_alpine = make_raw_frame("home_value_county")
    no_alpine = no_alpine[no_alpine["RegionName"] != "Alpine County"]
    files = write_raw_files(tmp_path, overrides={"home_value_county": no_alpine})

    with pytest.raises(ValueError, match="home_value_county.*Alpine"):
        build_cleaned_dataset(files, RELEASE_DATE, get_source_config(), SCHEMA)
