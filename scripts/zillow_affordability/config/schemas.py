"""
schemas.py — the data contract for the Zillow Housing Affordability table: columns, grain, vocabularies, expected places, and check settings.

Data sources:
    - docs/specifications/zillow-affordability-topic-specification.md — the approved contract this mirrors

Outputs:
    - dict — schema settings consumed by cleaning, validation, merging, and output

Usage:
    from scripts.zillow_affordability.config.schemas import get_schema_config

Test Folders:
    - scripts/unit_tests/zillow_affordability/config/
"""

"""
========================================================================================================================
Contract
========================================================================================================================
"""

_MEASURES = [
    "Mortgage Payment",
    "Total Monthly Payment",
    "Income Needed",
    "Share of Income",
    "Affordable Home Price",
    "Years to Save",
    "Typical Home Value",
    "Typical Rent",
]

_SCENARIOS = ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)", "Rent"]
_BUY_SCENARIOS = _SCENARIOS[:3]

# Zillow's short metro names (without ", CA") for the 26 California metros it publishes
# affordability for. Verified against the 2026-11-16 release.
_AFFORDABILITY_METROS = [
    "Bakersfield",
    "Chico",
    "El Centro",
    "Fresno",
    "Hanford",
    "Los Angeles",
    "Madera",
    "Merced",
    "Modesto",
    "Napa",
    "Oxnard",
    "Redding",
    "Riverside",
    "Sacramento",
    "Salinas",
    "San Diego",
    "San Francisco",
    "San Jose",
    "San Luis Obispo",
    "Santa Cruz",
    "Santa Maria",
    "Santa Rosa",
    "Stockton",
    "Vallejo",
    "Visalia",
    "Yuba City",
]

# Smaller (micropolitan) California areas that Zillow covers in its home value and rent
# files only, with no affordability series. Added 2026-11-25 (owner decision).
_HOME_VALUE_ONLY_METROS = [
    "Clearlake",
    "Crescent City",
    "Eureka",
    "Red Bluff",
    "Sonora",
    "Susanville",
    "Truckee",
    "Ukiah",
]

# All 58 California counties, named without " County" to match the project's other topics.
_COUNTIES = [
    "Alameda", "Alpine", "Amador", "Butte", "Calaveras", "Colusa", "Contra Costa", "Del Norte",
    "El Dorado", "Fresno", "Glenn", "Humboldt", "Imperial", "Inyo", "Kern", "Kings", "Lake",
    "Lassen", "Los Angeles", "Madera", "Marin", "Mariposa", "Mendocino", "Merced", "Modoc",
    "Mono", "Monterey", "Napa", "Nevada", "Orange", "Placer", "Plumas", "Riverside",
    "Sacramento", "San Benito", "San Bernardino", "San Diego", "San Francisco", "San Joaquin",
    "San Luis Obispo", "San Mateo", "Santa Barbara", "Santa Clara", "Santa Cruz", "Shasta",
    "Sierra", "Siskiyou", "Solano", "Sonoma", "Stanislaus", "Sutter", "Tehama", "Trinity",
    "Tulare", "Tuolumne", "Ventura", "Yolo", "Yuba",
]  # fmt: skip

# Counties Zillow publishes no rent index for (2026-11-16 release). If Zillow adds one,
# the run logs an "unexpected place" warning; move the county off this list then.
_COUNTIES_WITHOUT_RENT = ["Alpine", "Colusa", "Inyo", "Mariposa", "Modoc", "Plumas", "Sierra", "Trinity"]

# Named sets of (Geographic Level -> places) a Zillow file must contain. Each series in
# sources.py names the set it covers; each scenario below lists the sets it is built from.
_PLACE_SETS = {
    "affordability": {"Nation": ["United States"], "Metro": _AFFORDABILITY_METROS},
    "metros": {"Nation": ["United States"], "Metro": sorted(_AFFORDABILITY_METROS + _HOME_VALUE_ONLY_METROS)},
    "counties": {"County": _COUNTIES},
    "rent_counties": {"County": [name for name in _COUNTIES if name not in _COUNTIES_WITHOUT_RENT]},
    "state": {"State": ["California"]},
}

_SCENARIO_PLACE_SETS = {
    **{scenario: ["affordability", "metros", "counties", "state"] for scenario in _BUY_SCENARIOS},
    "Rent": ["affordability", "metros", "rent_counties"],
}


def _expected_places(set_names):
    """Union the named place sets into one {level: sorted places} mapping."""
    merged = {}
    for name in set_names:
        for level, places in _PLACE_SETS[name].items():
            merged.setdefault(level, set()).update(places)
    return {level: sorted(places) for level, places in merged.items()}


# ── Known source errors ───────────────────────────────────────────────────────

# Cells confirmed wrong in Zillow's own files and blanked by explicit listing, not by a
# rule (owner decision 2026-11-18). RECHECK AT EVERY ZILLOW REFRESH: every run logs a
# reminder with the raw total/mortgage ratio of these rows; normal months run 1.15-1.80x.
# Remove an entry once Zillow publishes corrected values.
_KNOWN_SOURCE_ERRORS = [
    {
        "id": "zillow-2013-tax-insurance-spike",
        "levels": ["Metro"],
        "locations": ["Hanford", "Santa Rosa", "Yuba City"],
        "months": [f"2013-{month:02d}" for month in range(1, 13)],
        "scenarios": ["Buy (5% down)", "Buy (10% down)", "Buy (20% down)"],
        # Mortgage Payment and Years to Save are unaffected; these four derive from the total.
        "columns": ["Total Monthly Payment", "Income Needed", "Share of Income", "Affordable Home Price"],
        "recorded": "2026-11-18",
        "found_in_release": "2026-11-16",
        "reason": (
            "Total Monthly Payment is 13.5-23.9x the mortgage payment (normal: 1.15-1.80x) in every month of 2013 "
            "(e.g. Santa Rosa $1,788 in Dec 2012, $26,412 in Jan 2013, $2,319 in Jan 2014) "
            "while the mortgage payment is normal; the error carries into the columns computed from it."
        ),
    },
]


def get_schema_config():
    """
    Return the Zillow Affordability contract: output columns, measures, grain, vocabularies, place sets and per-scenario expected places, per-scenario measures, earliest months, and soft-check tolerances.

    Test file: scripts/unit_tests/zillow_affordability/config/test_schemas.py
    """
    return {
        "output_columns": [
            "Release Date",
            "Geographic Level",
            "Location",
            "Date",
            "Housing Scenario",
            *_MEASURES,
        ],
        "text_columns": ["Release Date", "Geographic Level", "Location", "Date", "Housing Scenario"],
        "measure_columns": list(_MEASURES),
        # Geographic Level is part of the key: "Los Angeles" is both a metro and a county.
        "grain_keys": ["Geographic Level", "Location", "Date", "Housing Scenario"],
        "scenario_order": list(_SCENARIOS),
        "geographic_level_map": {"country": "Nation", "state": "State", "msa": "Metro", "county": "County"},
        "geographic_level_order": ["Nation", "State", "Metro", "County"],
        "state_code": "CA",
        "state_name": "California",
        # Zillow's RegionName suffix per region type, dropped to form Location.
        "location_suffixes": {"msa": ", CA", "county": " County"},
        "place_sets": {name: {level: list(places) for level, places in levels.items()} for name, levels in _PLACE_SETS.items()},
        "expected_places": {scenario: _expected_places(sets) for scenario, sets in _SCENARIO_PLACE_SETS.items()},
        "applicable_measures": {
            "Buy (5% down)": ["Mortgage Payment", "Total Monthly Payment", "Typical Home Value"],
            "Buy (10% down)": ["Mortgage Payment", "Total Monthly Payment", "Typical Home Value"],
            "Buy (20% down)": [measure for measure in _MEASURES if measure != "Typical Rent"],
            "Rent": ["Income Needed", "Share of Income", "Typical Rent"],
        },
        # Every place has a row for every month column in its files, so each scenario starts
        # at its earliest file: home values (2000-03) for buying, rents (2015-01) for renting.
        "earliest_month": {
            "Buy (5% down)": "2000-03",
            "Buy (10% down)": "2000-03",
            "Buy (20% down)": "2000-03",
            "Rent": "2015-01",
        },
        # Zillow's affordability threshold: income needed keeps the monthly cost at 30% of income.
        # It holds for buying (total payment) and renting (typical rent) alike.
        "income_rule_share": 0.30,
        "income_rule_tolerance": 0.005,
        "known_source_errors": list(_KNOWN_SOURCE_ERRORS),
    }
