/**
 * The list of sidebar groups: which tab each is on, and when it applies.
 *
 * Both editor shells compose their sidebar from this list, and every
 * config that reaches it is a v3 question, so the fixtures here are v3 specs.
 * Transform is never a group: calculation choices live inside Outcome.
 */

import { describe, expect, it } from "vitest";

import {
  SIDEBAR_SECTIONS,
  SIDEBAR_TABS,
  visibleSectionsFor,
} from "@/lib/visualization/sidebarSections";

const schema = {
  id: "widgets",
  sources: ["DoF", "Census"],
  subsets: { Counties: ["County"] },
  fields: {
    Year: { kind: "temporal" },
    Location: { kind: "dimension" },
    Value: { kind: "measure" },
  },
  comparisonDimensions: [],
  time: { availablePeriods: [2000, 2025] },
};

function config(chartType = "line", { time = { contract: "range" }, comparisons = [] } = {}) {
  return {
    version: 3,
    presentation: { chartType },
    question: {
      dataset: { kind: "module", moduleId: "widgets" },
      outcome: { measureId: "Value" },
      time,
      comparisons,
    },
  };
}

/**
 * Every section a line chart shows on the fixture schema above, hand-written in
 * registry order.
 */
const LINE_SECTIONS = [
  "chart-type",
  "datasets",
  "axis",
  "geography",
  "time",
  "colors",
  "legend",
  "lines",
  "x-axis",
  "y-axis",
  "labels",
  "source",
  "typography",
  "numbers",
];
const valuesOf = (chartType, options) =>
  visibleSectionsFor(config(chartType, options), schema).map((item) => item.value);

describe("visibleSectionsFor", () => {
  it("lists a line chart's sections in registry order", () => {
    expect(visibleSectionsFor(config("line"), schema).map((item) => item.value)).toEqual(
      LINE_SECTIONS,
    );
  });

  it("gates keyed sections with the chart descriptor's sidebarSections", () => {
    const table = visibleSectionsFor(config("dataTable"), schema).map((item) => item.value);
    // Outcome always applies on v3: a data table still has an outcome and a
    // calculation to choose.
    expect(table).toContain("axis");
    // It draws no marks, so it keeps its text and decimals but has no colors,
    // legend, or text sizes.
    expect(table).toEqual(expect.arrayContaining(["labels", "source", "numbers"]));
    for (const value of ["colors", "legend", "typography", "x-axis", "y-axis"]) {
      expect(table).not.toContain(value);
    }
  });

  it("never offers a standalone Transform section", () => {
    for (const chartType of ["line", "dumbbell", "choroplethMap", "dataTable"]) {
      expect(
        visibleSectionsFor(config(chartType), schema).map((item) => item.value),
        chartType,
      ).not.toContain("transform");
    }
  });

  it("shows Time only for a question that has a time axis", () => {
    expect(visibleSectionsFor(config("line"), schema).map((item) => item.value)).toContain(
      "time",
    );
    // A forest plot, or pasted data with no time column, settles on "none".
    expect(
      visibleSectionsFor(config("forest", { time: { contract: "none" } }), schema).map(
        (item) => item.value,
      ),
    ).not.toContain("time");
  });

  it("shows Comparisons only for modules with comparison dimensions", () => {
    const demographic = { ...schema, comparisonDimensions: [{ id: "Race/Ethnicity" }] };
    expect(visibleSectionsFor(config(), demographic).map((item) => item.value)).toContain(
      "comparisons",
    );
    expect(visibleSectionsFor(config(), schema).map((item) => item.value)).not.toContain(
      "comparisons",
    );
  });

  it("puts Comparisons between the measure and the locations", () => {
    const demographic = { ...schema, comparisonDimensions: [{ id: "Race/Ethnicity" }] };
    const data = visibleSectionsFor(config(), demographic)
      .filter((item) => item.tab === "data")
      .map((item) => item.value);
    expect(data).toEqual(["datasets", "axis", "comparisons", "geography", "time"]);
  });

  // A map's rows are its places, so Locations already covers them. A pie's or a
  // heatmap's are not, and Categories waits until the preview has named them.
  it("shows Categories for a chart whose rows are not places, once they are known", () => {
    const withLevel = (chartType, categoryNames) => {
      const next = config(chartType);
      next.question.geography = { subset: "Counties", locations: ["Alameda"] };
      return visibleSectionsFor({ ...next, categoryNames }, schema).map((item) => item.value);
    };
    expect(withLevel("pie", [])).not.toContain("categories");
    expect(withLevel("pie", ["0-4", "5-9"])).toContain("categories");
    expect(withLevel("choroplethMap", ["Alameda"])).not.toContain("categories");
  });

  it("shows Locations only for a schema with subsets", () => {
    const byod = { id: "byod", inlineOnly: true, fields: {}, subsets: {} };
    const inline = {
      version: 3,
      presentation: { chartType: "line" },
      question: {
        dataset: { kind: "inline", inline: { columns: [], rows: [] }, bindings: {} },
        time: { contract: "range" },
        comparisons: [],
      },
    };
    const sections = visibleSectionsFor(inline, byod, { exclude: ["chart-type"] }).map(
      (item) => item.value,
    );
    expect(sections).toContain("axis");
    expect(sections).not.toContain("geography");
    expect(sections).not.toContain("datasets");
  });

  it("applies only and exclude without changing registry order", () => {
    // The registry's declared order, asserted against the hand-written list so a
    // reordering of either shows up here rather than cancelling out.
    const registryOrder = SIDEBAR_SECTIONS.map((item) => item.value);
    expect(registryOrder.filter((value) => LINE_SECTIONS.includes(value))).toEqual(
      LINE_SECTIONS,
    );

    const requested = ["colors", "datasets", "axis", "chart-type"];
    const only = visibleSectionsFor(config(), schema, { only: requested }).map(
      (item) => item.value,
    );
    const excluded = visibleSectionsFor(config(), schema, {
      exclude: ["chart-type", "datasets"],
    }).map((item) => item.value);

    // Requested out of order on purpose: the result is registry order regardless.
    expect(only).toEqual(LINE_SECTIONS.filter((value) => requested.includes(value)));
    expect(excluded).toEqual(
      LINE_SECTIONS.filter((value) => !["chart-type", "datasets"].includes(value)),
    );
  });
});

describe("tabs", () => {
  it("gives every group a tab the sidebar draws", () => {
    const tabs = ["top", ...SIDEBAR_TABS.map((tab) => tab.value)];
    expect(tabs).toEqual(["top", "data", "style", "text"]);
    for (const { value, tab } of SIDEBAR_SECTIONS) expect(tabs, value).toContain(tab);
    expect(new Set(SIDEBAR_SECTIONS.map((item) => item.value)).size).toBe(SIDEBAR_SECTIONS.length);
  });

  it("has words for the Style tab, which is empty on a data table", () => {
    const style = visibleSectionsFor(config("dataTable"), schema).filter((item) => item.tab === "style");
    expect(style).toEqual([]);
    expect(SIDEBAR_TABS.find((tab) => tab.value === "style").emptyText).toMatch(/no style settings/i);
  });

  it.each([
    ["bar", "bars"], ["dumbbell", "range"], ["forest", "intervals"], ["scatter", "points"],
    ["dotPlot", "dots"], ["pie", "donut-hole"], ["heatmap", "cells"],
  ])("gives a %s its own marks group and no line settings", (chartType, group) => {
    expect(valuesOf(chartType)).toContain(group);
    expect(valuesOf(chartType)).not.toContain("lines");
  });

  it("shows Diverging bars only while the bars diverge", () => {
    expect(valuesOf("bar")).not.toContain("diverging-bars");
    const diverging = config("bar");
    diverging.presentation.appearance = { diverging: true };
    expect(visibleSectionsFor(diverging, schema).map((item) => item.value)).toContain("diverging-bars");
  });

  it("offers the same groups in standard and Advanced Mode", () => {
    for (const chartType of ["line", "bar", "pie"]) {
      const modes = [false, true].map((advanced) =>
        visibleSectionsFor(config(chartType), schema, { advanced }).map((item) => item.value),
      );
      expect(modes[0]).toEqual(modes[1]);
    }
  });
});
