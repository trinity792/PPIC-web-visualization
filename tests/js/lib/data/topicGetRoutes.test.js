/** The GET contract every topic API route shares: view=preview, view=csv, and validation. */

import { describe, expect, it } from "vitest";

import { GET as buildingPermits } from "@/app/api/building-permits/route";
import { GET as componentsOfChange } from "@/app/api/components-of-change/route";
import { GET as housingStress } from "@/app/api/housing-stress/route";
import { GET as pophousing } from "@/app/api/pophousing/route";
import { GET as projections } from "@/app/api/projections/route";
import { GET as rhnaProgress } from "@/app/api/rhna-progress/route";
import { GET as zillowAffordability } from "@/app/api/zillow-affordability/route";
import { parseCsvTable } from "@/lib/data/csv";

const TOPICS = [
  ["pophousing", pophousing],
  ["components-of-change", componentsOfChange],
  ["projections", projections],
  ["housing-stress", housingStress],
  ["building-permits", buildingPermits],
  ["rhna-progress", rhnaProgress],
  ["zillow-affordability", zillowAffordability],
];

const request = (get, query) => get(new Request(`http://test/api/topic?${query}`));

describe.each(TOPICS)("%s", (name, get) => {
  it("previews the first 1,000 rows with the size and years of the whole table", async () => {
    const response = await request(get, "view=preview");
    const { records, rowCount, years } = await response.json();
    expect(response.status).toBe(200);
    expect(records).toHaveLength(1000);
    expect(rowCount).toBeGreaterThan(1000);
    expect(years.length).toBeGreaterThan(0);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it("downloads one year as CSV with the preview's columns", async () => {
    const { records, years } = await (await request(get, "view=preview")).json();
    const response = await request(get, `view=csv&years=${years.at(-1)}`);
    expect(response.headers.get("content-type")).toMatch(/^text\/csv/);
    expect(response.headers.get("content-disposition")).toContain(`${name}-original.csv`);
    const rows = parseCsvTable(await response.text());
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(rows[0])).toEqual(Object.keys(records[0]));
    const time = ["Year", "Snapshot Date", "Date"].find((column) => column in rows[0]);
    expect(rows.every((row) => String(row[time]).startsWith(String(years.at(-1))))).toBe(true);
  });
});

it("downloads every row when no years are named", async () => {
  const { rowCount } = await (await request(pophousing, "view=preview")).json();
  const text = await (await request(pophousing, "view=csv")).text();
  expect(text.trimEnd().split("\r\n")).toHaveLength(rowCount + 1);
});

describe("validation", () => {
  it.each([
    ["the removed views", "view=table&full=1", /view/],
    ["a request with no view", "", /view/],
    ["a location list with no subset", "view=locations", /subset/],
    ["years that are not numbers", "view=csv&years=2020,soon", /years/],
  ])("rejects %s", async (_name, query, message) => {
    const response = await request(pophousing, query);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: expect.stringMatching(message),
      source: expect.stringMatching(/^pophousing API/),
    });
  });
});
