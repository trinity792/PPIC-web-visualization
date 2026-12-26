import { describe, expect, it } from "vitest";

import { comparabilityNotesFor } from "@/lib/visualization/comparabilityNotes";
import { REGION_NAMES } from "@/lib/geography/californiaGeography";
import { HOUSING_STRESS_SCHEMA } from "@/lib/visualization/moduleSchemas/housingStress";
import { POPHOUSING_SCHEMA } from "@/lib/visualization/moduleSchemas/pophousing";

const comparison = (id, race) => ({ id, dimensions: { "Race/Ethnicity": race, Tenure: "Total" } });
const row = (comparisonId, period, extra = {}) => ({ comparisonId, period, value: 1, status: "available", ...extra });
const notes = ({ comparisons, observations, presentation }, schema = HOUSING_STRESS_SCHEMA) =>
  comparabilityNotesFor(schema, { comparisons, observations, presentation });

describe("the Housing Stress race group note", () => {
  it.each(["Black", "Asian", "NHPI", "AIAN", "Multiracial", "Other"])(
    "shows for %s when the chart covers both sides of 2023",
    (race) => {
      const shown = notes({ comparisons: [comparison("a", race)], observations: [row("a", 2022), row("a", 2023)] });
      expect(shown).toEqual([expect.stringContaining("do not compare 2023 and later with earlier years")]);
    },
  );

  it.each(["All", "White", "Hispanic"])("does not show for %s, which kept its definition", (race) => {
    expect(notes({ comparisons: [comparison("a", race)], observations: [row("a", 2022), row("a", 2023)] })).toEqual([]);
  });

  it.each([[2021, 2022], [2023, 2024], [2024, 2024]])("does not show for %s to %s alone", (first, last) => {
    expect(notes({ comparisons: [comparison("a", "Other")], observations: [row("a", first), row("a", last)] })).toEqual([]);
  });

  it("shows for a change that uses a year from each side", () => {
    const change = row("a", 2024, { includedPeriods: [2021, 2024] });
    expect(notes({ comparisons: [comparison("a", "Other")], observations: [change] })).toHaveLength(1);
  });

  it("shows when two groups each have one side", () => {
    const observations = [row("a", 2021), row("b", 2024)];
    expect(notes({ comparisons: [comparison("a", "Other"), comparison("b", "Black")], observations })).toHaveLength(1);
  });

  it("does not count a year with no value", () => {
    const observations = [row("a", 2022, { status: "missing", value: null }), row("a", 2023)];
    expect(notes({ comparisons: [comparison("a", "NHPI")], observations })).toEqual([]);
  });

  it("follows the open tab and hidden comparisons", () => {
    const comparisons = [comparison("a", "White"), comparison("b", "Other")];
    const observations = [row("a", 2022), row("a", 2023), row("b", 2022), row("b", 2023)];
    const tab = (activeTab) => ({ comparisonPresentation: "tabs", activeTab });
    expect(notes({ comparisons, observations, presentation: tab("a") })).toEqual([]);
    expect(notes({ comparisons, observations, presentation: tab("b") })).toHaveLength(1);
    expect(notes({ comparisons, observations, presentation: { comparisonVisibility: { b: false } } })).toEqual([]);
  });

  it("names only groups that the topic has", () => {
    const races = HOUSING_STRESS_SCHEMA.fields["Race/Ethnicity"].values;
    for (const note of HOUSING_STRESS_SCHEMA.comparabilityNotes) {
      expect(races).toEqual(expect.arrayContaining([...(note.values || [])]));
      expect(REGION_NAMES).toEqual(expect.arrayContaining([...(note.places || [])]));
      expect(HOUSING_STRESS_SCHEMA.numericColumns).toEqual(expect.arrayContaining([...(note.measures || [])]));
    }
  });
});

describe("the Housing Stress note about the 2020 race question", () => {
  it.each([["AIAN", 1], ["Multiracial", 1], ["Other", 1], ["Black", 0], ["White", 0], ["All", 0]])(
    "for %s from 2019 to 2021, shows %s note",
    (race, count) => {
      const shown = notes({ comparisons: [comparison("a", race)], observations: [row("a", 2019), row("a", 2021)] });
      expect(shown).toHaveLength(count);
      if (count) expect(shown[0]).toMatch(/changed its race question and coding in 2020/);
    },
  );
});

describe("the Housing Stress region count note", () => {
  const place = (geographyLabel, period, measureId = "Number Over 50%") => row("a", period, { geographyLabel, measureId });
  const across = (label, measureId) => notes({
    comparisons: [comparison("a", "All")],
    observations: [place(label, 2021, measureId), place(label, 2022, measureId)],
  });

  it.each(["Far North", "South San Joaquin Valley", "Central Coast"])("shows for household counts in %s", (label) => {
    expect(across(label)).toEqual([expect.stringMatching(/do not compare household counts/)]);
  });

  it.each(["Bay Area", "Shasta", "CA"])("does not show for %s, whose counts did not change", (label) => {
    expect(across(label)).toEqual([]);
  });

  it("does not show for shares, or for years on one side", () => {
    expect(across("Far North", "Share Over 50%")).toEqual([]);
    expect(notes({ comparisons: [comparison("a", "All")], observations: [place("Far North", 2022), place("Far North", 2024)] })).toEqual([]);
  });
});

it("gives no notes for a topic without any, or for an imported table", () => {
  const question = { comparisons: [comparison("a", "Other")], observations: [row("a", 2022), row("a", 2023)] };
  expect(notes(question, POPHOUSING_SCHEMA)).toEqual([]);
  expect(notes(question, null)).toEqual([]);
});
