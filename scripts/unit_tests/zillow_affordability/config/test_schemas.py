from scripts.zillow_affordability.config.schemas import get_schema_config
from scripts.zillow_affordability.config.sources import get_source_config

OUTPUT_COLUMNS = [
    "Release Date",
    "Geographic Level",
    "Location",
    "Date",
    "Housing Scenario",
    "Mortgage Payment",
    "Total Monthly Payment",
    "Income Needed",
    "Share of Income",
    "Affordable Home Price",
    "Years to Save",
    "Typical Home Value",
    "Typical Rent",
]


def test_output_columns_match_the_specification_in_order():
    assert get_schema_config()["output_columns"] == OUTPUT_COLUMNS


def test_grain_and_measures_partition_the_columns():
    schema = get_schema_config()

    # Geographic Level is in the key because "Los Angeles" is both a metro and a county.
    assert schema["grain_keys"] == ["Geographic Level", "Location", "Date", "Housing Scenario"]
    assert schema["measure_columns"] == OUTPUT_COLUMNS[5:]


def test_scenarios_and_geographic_levels_are_the_approved_vocabulary():
    schema = get_schema_config()

    assert schema["scenario_order"] == ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)", "Rent"]
    assert schema["geographic_level_map"] == {"country": "Nation", "state": "State", "msa": "Metro", "county": "County"}
    assert schema["geographic_level_order"] == ["Nation", "State", "Metro", "County"]
    assert schema["location_suffixes"] == {"msa": ", CA", "county": " County"}


def test_affordability_covers_26_california_metros_plus_the_us():
    affordability = get_schema_config()["place_sets"]["affordability"]

    assert affordability["Nation"] == ["United States"]
    assert len(affordability["Metro"]) == 26
    assert {"Los Angeles", "Madera", "Fresno", "San Jose", "Napa"} <= set(affordability["Metro"])
    assert not any(name.endswith(", CA") for name in affordability["Metro"])


def test_home_values_and_rents_add_eight_smaller_metros_all_counties_and_the_state():
    place_sets = get_schema_config()["place_sets"]
    extra = set(place_sets["metros"]["Metro"]) - set(place_sets["affordability"]["Metro"])

    assert extra == {"Clearlake", "Crescent City", "Eureka", "Red Bluff", "Sonora", "Susanville", "Truckee", "Ukiah"}
    assert len(place_sets["counties"]["County"]) == 58
    assert not any(name.endswith(" County") for name in place_sets["counties"]["County"])
    assert place_sets["state"] == {"State": ["California"]}


def test_eight_counties_have_no_zillow_rent():
    place_sets = get_schema_config()["place_sets"]
    no_rent = set(place_sets["counties"]["County"]) - set(place_sets["rent_counties"]["County"])

    assert no_rent == {"Alpine", "Colusa", "Inyo", "Mariposa", "Modoc", "Plumas", "Sierra", "Trinity"}


def test_expected_places_per_scenario_union_the_place_sets():
    expected = get_schema_config()["expected_places"]

    for scenario in ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)"]:
        assert {level: len(places) for level, places in expected[scenario].items()} == {"Nation": 1, "State": 1, "Metro": 34, "County": 58}
    assert {level: len(places) for level, places in expected["Rent"].items()} == {"Nation": 1, "Metro": 34, "County": 50}


def test_every_series_place_set_is_expected_on_each_of_its_scenarios():
    schema = get_schema_config()

    for series in get_source_config()["series"]:
        for scenario in series["scenarios"]:
            for level, places in schema["place_sets"][series["places"]].items():
                assert set(places) <= set(schema["expected_places"][scenario][level]), (series["key"], scenario, level)


def test_applicable_measures_match_the_scenario_table():
    applicable = get_schema_config()["applicable_measures"]

    assert applicable["Buy (5% down)"] == ["Mortgage Payment", "Total Monthly Payment", "Typical Home Value"]
    assert applicable["Buy (10% down)"] == ["Mortgage Payment", "Total Monthly Payment", "Typical Home Value"]
    assert applicable["Buy (20% down)"] == OUTPUT_COLUMNS[5:12]
    assert applicable["Rent"] == ["Income Needed", "Share of Income", "Typical Rent"]


def test_earliest_months_and_soft_tolerances_are_configured():
    schema = get_schema_config()

    assert schema["earliest_month"] == {
        "Buy (5% down)": "2000-03",
        "Buy (10% down)": "2000-03",
        "Buy (20% down)": "2000-03",
        "Rent": "2015-01",
    }
    assert schema["income_rule_share"] == 0.30
    assert 0 < schema["income_rule_tolerance"] < 0.05
