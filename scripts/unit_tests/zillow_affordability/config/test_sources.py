from scripts.zillow_affordability.config.schemas import get_schema_config
from scripts.zillow_affordability.config.sources import get_source_config

FILE_PREFIX = {"metro": "Metro_", "county": "County_", "state": "State_"}


def test_source_config_lists_the_seventeen_series_once_each():
    series = get_source_config()["series"]

    keys = [item["key"] for item in series]
    assert len(series) == 17
    assert len(set(keys)) == 17
    assert len({item["filename"] for item in series}) == 17


def test_every_series_url_is_a_fixed_zillow_public_csv_link():
    config = get_source_config()

    for item in config["series"]:
        assert item["url"] == f"{config['base_url']}/{item['folder']}/{item['filename']}"
        assert item["url"].startswith("https://files.zillowstatic.com/research/public_csvs/")
        assert item["filename"].startswith(FILE_PREFIX[item["geography"]]) and item["filename"].endswith(".csv")


def test_home_values_and_rents_are_the_seasonally_adjusted_files():
    files = {item["key"]: item["filename"] for item in get_source_config()["series"]}

    for key in ["home_value_metro", "home_value_county", "home_value_state", "rent_metro", "rent_county"]:
        assert files[key].endswith("_sm_sa_month.csv"), key


def test_every_series_maps_to_a_contract_column_scenarios_and_a_place_set():
    schema = get_schema_config()

    for item in get_source_config()["series"]:
        assert item["column"] in schema["measure_columns"]
        assert item["scenarios"]
        assert item["places"] in schema["place_sets"]
        for scenario in item["scenarios"]:
            assert scenario in schema["scenario_order"]
            assert item["column"] in schema["applicable_measures"][scenario]


def test_home_value_lands_on_every_buy_scenario_and_rent_on_rent():
    by_key = {item["key"]: item for item in get_source_config()["series"]}

    for key in ["home_value_metro", "home_value_county", "home_value_state"]:
        assert by_key[key]["scenarios"] == ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)"]
    for key in ["rent_metro", "rent_county"]:
        assert by_key[key]["scenarios"] == ["Rent"]


def test_each_geography_measure_scenario_triple_comes_from_exactly_one_series():
    triples = [(item["geography"], item["column"], scenario) for item in get_source_config()["series"] for scenario in item["scenarios"]]

    assert len(triples) == len(set(triples))


def test_http_settings_come_from_the_project_defaults():
    config = get_source_config()

    assert "User-Agent" in config["headers"]
    assert config["timeout_seconds"] > 0
