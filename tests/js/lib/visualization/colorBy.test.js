/** Color by: which group gets which color family, and which series gets which shade. */
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/visualization/chartLayout/contrast";
import { colorByPlan, colorByPlanFor } from "@/lib/visualization/colorBy";
import { buildLineModel } from "@/lib/visualization/models/lineModel";
import { SHADE_FAMILIES } from "@/lib/visualization/ppicRamps";
import { comparisons as fixtureComparisons, input, observations } from "@/tests/fixtures/visualization-v3/renderer";

const people = (count) => Array.from({ length: count }, (_, i) => ({ id: `c${i}`, label: `Group ${i}` }));
/** One line per comparison and place. */
const lines = (comparisons, places) =>
  comparisons.flatMap((comparison) =>
    Array.from({ length: places }, (_, place) => ({
      id: `${comparison.id}::p${place}`, comparison, comparisonId: comparison.id, comparisonLabel: comparison.label,
      geographyId: `p${place}`, geographyLabel: `Place ${place}`,
    })),
  );
const plan = (comparisons, places, appearance, chartType = "line") =>
  colorByPlan(lines(comparisons, places), { chartType, comparisons, appearance });
const families = (result) => result.groups.map(({ family }) => family);

describe("when it applies", () => {
  it("needs two dimensions that cross", () => {
    expect(plan(people(1), 3, {})).toBeNull();
    expect(plan(people(3), 1, {})).toBeNull();
    // Each comparison has its own place: two series, already told apart.
    const all = people(2);
    const own = lines(all, 2).filter(({ id }) => ["c0::p0", "c1::p1"].includes(id));
    expect(colorByPlan(own, { chartType: "line", comparisons: all, appearance: {} })).toBeNull();
    expect(colorByPlan(lines(all, 2), { chartType: "pie", comparisons: all, appearance: {} })).toBeNull();
  });

  it("is each series until the reader chooses, and for a choice this chart lacks", () => {
    for (const colorBy of [undefined, "series", "period", "nonsense"]) {
      expect(plan(people(2), 2, { colorBy })).toMatchObject({ value: "series", colors: null, problem: null });
    }
  });
});

describe("families", () => {
  it("hands them out in order, one shade per series, light to dark", () => {
    const result = plan(people(2), 3, { colorBy: "comparison" });
    expect(families(result)).toEqual(["Orange", "Navy"]);
    expect(result.colors).toEqual({
      "c0::p0": "#E9632A", "c0::p1": "#CA4F1A", "c0::p2": "#8F3811",
      "c1::p0": "#546D91", "c1::p1": "#293B54", "c1::p2": "#071323",
    });
    expect(families(plan(people(2), 3, { colorBy: "location" }))).toEqual(["Orange", "Navy", "Violet"]);
  });

  it("never gives two groups the same family", () => {
    const picked = (comparison) => families(plan(people(3), 2, { colorBy: "comparison", colorFamilies: { comparison } }));
    expect(picked({ c0: "Navy" })).toEqual(["Navy", "Orange", "Violet"]);
    expect(picked({ c0: "Navy", c1: "Navy" })).toEqual(["Navy", "Orange", "Violet"]);
    expect(picked({ c0: "Not a color" })).toEqual(["Orange", "Navy", "Violet"]);
  });

  it("keeps the choices of each dimension apart", () => {
    const colorFamilies = { comparison: { c0: "Red" }, location: { p0: "Green" } };
    expect(families(plan(people(2), 2, { colorBy: "location", colorFamilies }))[0]).toBe("Green");
    expect(families(plan(people(2), 2, { colorBy: "comparison", colorFamilies }))[0]).toBe("Red");
  });

  it("starts from a comparison's own color", () => {
    const [first, second] = people(2);
    const own = [{ ...first, color: "Seafoam" }, { ...second, color: "#1A1918" }];
    expect(families(plan(own, 2, { colorBy: "comparison" }))).toEqual(["Seafoam", "Gray"]);
    const colorFamilies = { comparison: { c0: "Lime" } };
    expect(families(plan(own, 2, { colorBy: "comparison", colorFamilies }))).toEqual(["Lime", "Gray"]);
  });

  it("keeps a comparison's color while another is hidden", () => {
    const all = people(3);
    const shown = colorByPlan(lines(all.slice(1), 2), { chartType: "line", comparisons: all, appearance: { colorBy: "comparison" } });
    expect(families(shown)).toEqual(["Navy", "Violet"]);
  });
});

describe("limits", () => {
  it.each([["line", 3], ["bar", 4]])("%s shows up to %i shades", (chartType, most) => {
    const appearance = { colorBy: "comparison" };
    expect(plan(people(2), most, appearance, chartType).colors).not.toBeNull();
    expect(plan(people(2), most + 1, appearance, chartType)).toMatchObject({
      colors: null,
      problem: { kind: "shades", dimension: "location", count: most + 1, limit: most, alternative: "location" },
    });
  });

  it("stops at nine families", () => {
    expect(plan(people(2), 9, { colorBy: "location" }).colors).not.toBeNull();
    expect(plan(people(2), 10, { colorBy: "location" }).problem).toEqual({
      kind: "families", dimension: "location", count: 10, limit: 9, alternative: null,
    });
  });

  it("keeps each series' own color when the shades do not fit", () => {
    const draw = (appearance) => buildLineModel(input("line", { observations, comparisons: fixtureComparisons, appearance })).series.map(({ color }) => color);
    // Two places and three comparisons fit one way round and at the limit the other.
    expect(new Set(draw({ colorBy: "location" })).size).toBe(6);
    const four = [...observations, ...observations.map((row) => ({ ...row, geographyId: `${row.geographyId}b`, geographyLabel: `${row.geographyLabel} B` }))];
    const wide = (appearance) => buildLineModel(input("line", { observations: four, comparisons: fixtureComparisons, appearance })).series.map(({ color }) => color);
    expect(wide({ colorBy: "comparison" })).toEqual(wide({}));
  });
});

describe("the chart and the sidebar", () => {
  it("read the same colors", () => {
    const value = input("line", { observations, comparisons: fixtureComparisons, appearance: { colorBy: "location" } });
    const drawn = Object.fromEntries(buildLineModel(value).series.map(({ id, color }) => [id, color]));
    expect(colorByPlanFor(value).colors).toEqual(drawn);
  });

  it("orders years from first to last", () => {
    const rows = observations.filter((row) => row.comparisonId !== "black" && row.period !== 2030).reverse();
    const value = input("bar", { observations: rows, appearance: { colorBy: "comparison" } });
    expect(colorByPlanFor(value).shades.map(({ label }) => label)).toEqual(["2020", "2025"]);
  });
});

describe("the shades", () => {
  it("run from light to dark, and no two families share one", () => {
    for (const count of [2, 3, 4]) {
      const all = SHADE_FAMILIES.flatMap(({ shades }) => shades[count]);
      expect(new Set(all).size).toBe(all.length);
      for (const { name, shades } of SHADE_FAMILIES) {
        const contrast = shades[count].map((color) => contrastRatio(color, "#FFFFFF"));
        expect(shades[count], name).toHaveLength(count);
        expect([...contrast].sort((a, b) => a - b), name).toEqual(contrast);
      }
    }
  });

  it("are clear on lines exactly where the menu says so", () => {
    for (const { name, shades, clearOnLines } of SHADE_FAMILIES) {
      expect(shades[3].every((color) => contrastRatio(color, "#FFFFFF") >= 3), name).toBe(clearOnLines);
    }
  });
});
