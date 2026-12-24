/**
 * Tests for lib/data/apiParams.js — shared query-param parsing for the
 * visualization API routes.
 */

import { describe, expect, it } from "vitest";

import { listParam } from "@/lib/data/apiParams";

const params = (query) => new URLSearchParams(query);

describe("listParam", () => {
  it("splits and trims a comma-separated list", () => {
    expect(listParam(params({ locations: "Alameda, Butte ,Colusa" }), "locations")).toEqual([
      "Alameda",
      "Butte",
      "Colusa",
    ]);
  });

  it("returns null when absent", () => {
    expect(listParam(params({}), "locations")).toBeNull();
  });
});
