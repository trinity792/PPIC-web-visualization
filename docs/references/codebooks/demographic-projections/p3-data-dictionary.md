---
Topic: Population
Content Type: codebook
pinned: false
description: "Lists the variables and codes in the California Department of Finance P-3 population projections file: county, year, sex, race and ethnicity, age, and population."
Date Published: June 30, 2026
Last Updated: 12/26/2026 - 01:25 PM
Status: Finalized
---

# P-3 Data Dictionary

The California Department of Finance (DoF) publishes the P-3 file on its [projections page](https://dof.ca.gov/forecasting/demographics/projections/). It projects the population of each county by age, sex, and race or ethnicity. This codebook describes Baseline 2024, Vintage 2026, published in March 2026.

[[age-sex-race-projections-topic-specification]] explains how the pipeline reads the file.

---

## Variables

Each row is one combination of county, year, sex, race or ethnicity, and age. A combination with no people has a row with a population of 0.

| Order | Variable | Type and length | Values | Meaning |
|---|---|---|---|---|
| 1 | `fips` | Number, 4 digits | `6001` to `6115`, odd numbers only | [County code](#county-codes) |
| 2 | `year` | Number, 4 digits | `2020` to `2070` | Year. The projection is for July 1. |
| 3 | `sex` | Text, 6 characters | `FEMALE`, `MALE` | Sex |
| 4 | `race7` | Number, 1 digit | `1` to `7` | [Race or ethnicity code](#race-and-ethnicity-codes) |
| 5 | `agerc` | Number, 3 digits | `0` to `110` | Age in completed years. `0` is under 1 year, and `110` is 110 years and older. |
| 6 | `perwt` | Number, 5 digits | `0` to `47530` | Number of people |

---

## Source Codebook

### Race and ethnicity codes

| Code | Meaning |
|---|---|
| `1` | White, non-Hispanic |
| `2` | Black, non-Hispanic |
| `3` | American Indian or Alaska Native, non-Hispanic |
| `4` | Asian, non-Hispanic |
| `5` | Native Hawaiian or Pacific Islander, non-Hispanic |
| `6` | Multiracial (two or more of the above races), non-Hispanic |
| `7` | Hispanic (any race) |

### County codes

| Code | County | Code | County | Code | County |
|---|---|---|---|---|---|
| `6001` | Alameda | `6041` | Marin | `6081` | San Mateo |
| `6003` | Alpine | `6043` | Mariposa | `6083` | Santa Barbara |
| `6005` | Amador | `6045` | Mendocino | `6085` | Santa Clara |
| `6007` | Butte | `6047` | Merced | `6087` | Santa Cruz |
| `6009` | Calaveras | `6049` | Modoc | `6089` | Shasta |
| `6011` | Colusa | `6051` | Mono | `6091` | Sierra |
| `6013` | Contra Costa | `6053` | Monterey | `6093` | Siskiyou |
| `6015` | Del Norte | `6055` | Napa | `6095` | Solano |
| `6017` | El Dorado | `6057` | Nevada | `6097` | Sonoma |
| `6019` | Fresno | `6059` | Orange | `6099` | Stanislaus |
| `6021` | Glenn | `6061` | Placer | `6101` | Sutter |
| `6023` | Humboldt | `6063` | Plumas | `6103` | Tehama |
| `6025` | Imperial | `6065` | Riverside | `6105` | Trinity |
| `6027` | Inyo | `6067` | Sacramento | `6107` | Tulare |
| `6029` | Kern | `6069` | San Benito | `6109` | Tuolumne |
| `6031` | Kings | `6071` | San Bernardino | `6111` | Ventura |
| `6033` | Lake | `6073` | San Diego | `6113` | Yolo |
| `6035` | Lassen | `6075` | San Francisco | `6115` | Yuba |
| `6037` | Los Angeles | `6077` | San Joaquin |  |  |
| `6039` | Madera | `6079` | San Luis Obispo |  |  |
