/** The projections reader finds each place's rows by position instead of parsing the whole file. */

import { describe, expect, it } from "vitest";

import { indexPlaces, selectProjectionRows } from "@/lib/data/demographic_projections";

const HEADER = "Geographic Level,Location,Year,Age Group,Sex,Race/Ethnicity,Population,Source";

describe("indexPlaces", () => {
  it.each([["\n"], ["\r\n"]])("records each run of rows for one place (line ending %j)", (newline) => {
    const text = [
      HEADER,
      "County,Lake,2020,0-4,Male,All,1,A",
      "County,Lake,2021,0-4,Male,All,2,A",
      "County,Lake Tahoe,2020,0-4,Male,All,3,A",
      "County,Lake,2022,0-4,Male,All,4,A",
      "",
    ].join(newline);
    const index = indexPlaces(text);
    expect(index.header).toBe(HEADER);
    expect(index.rowCount).toBe(4);
    expect(index.years).toEqual([2020, 2021, 2022]);
    expect(index.runs.map((run) => run.location)).toEqual(["Lake", "Lake Tahoe", "Lake"]);
    expect(text.slice(index.runs[0].start, index.runs[0].end).trimEnd().split(newline)).toHaveLength(2);
  });

  it("reads a last row that has no line ending", () => {
    expect(indexPlaces(`${HEADER}\nState,California,2020,0-4,Male,All,1,A`).rowCount).toBe(1);
  });
});

describe("selectProjectionRows", () => {
  const request = {
    levels: ["County"],
    source: "DoF P-3",
    locations: ["Alameda", "Butte"],
    periods: [2020, 2030],
    dimensions: { "Age Group": ["0-4", "5-9"], Sex: "Female", "Race/Ethnicity": "All" },
  };

  it("returns only the rows asked for, with numbers as numbers", async () => {
    const rows = await selectProjectionRows(request);
    expect(rows).toHaveLength(2 * 2 * 2);
    expect(new Set(rows.map((row) => row.Location))).toEqual(new Set(["Alameda", "Butte"]));
    expect(rows.every((row) => Number.isInteger(row.Year) && Number.isFinite(row.Population))).toBe(true);
  });

  it("returns nothing for a place that does not exist", async () => {
    expect(await selectProjectionRows({ ...request, locations: ["Nowhere"] })).toEqual([]);
  });
});
