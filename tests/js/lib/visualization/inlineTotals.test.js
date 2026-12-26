/** Which pasted charts count a total row twice. */

import { describe, expect, it } from "vitest";

import { applyFinding } from "@/lib/tabular/cleanTable";
import { parsePaste } from "@/lib/tabular/parseTable";
import { inlineTableOf } from "@/lib/visualization/inlineQuestion";
import { doubleCountedTotals } from "@/lib/visualization/inlineTotals";
import { boundInline, dispatchInline, modelInput } from "@/tests/fixtures/byod-shapes/helpers";

const paste = async (rows) => (await parsePaste(rows.map((row) => row.join("\t")).join("\n"))).value;
const parts = () => paste([["Tenure", "Homes"], ["Own", 30], ["Rent", 20], ["Total", 50]]);
const grouped = (label = "Total") => paste([
  ["Region", "Tenure", "Homes"],
  ["North", "Own", 30], ["North", "Rent", 20], ["North", label, 50],
  ["South", "Own", 10], ["South", "Rent", 15], ["South", label, 25],
]);
const stacked = (table, appearance) =>
  boundInline(table, "bar", { category: "Region", y: "Homes", group: "Tenure" }, appearance);

describe("doubleCountedTotals", () => {
  it("finds a total drawn as a slice of a pie", async () => {
    const finding = doubleCountedTotals(boundInline(await parts(), "pie", { category: "Tenure", y: "Homes" }));
    expect(finding).toMatchObject({ code: "totalRows", action: { rows: [2] } });
  });

  it.each(["stacked", "percent"])("finds a total drawn as a part of a %s bar", async (stackMode) => {
    const finding = doubleCountedTotals(stacked(await grouped(), { stackMode }));
    expect(finding.action.rows).toEqual([2, 5]);
  });

  it("allows a total beside its parts, where nothing is added up", async () => {
    expect(doubleCountedTotals(stacked(await grouped(), { stackMode: "none" }))).toBeNull();
    expect(doubleCountedTotals(boundInline(await parts(), "bar", { category: "Tenure", y: "Homes" }))).toBeNull();
  });

  it("allows a stacked bar for the total, whose own parts add up once", async () => {
    const table = await paste([
      ["Region", "Tenure", "Homes"], ["North", "Own", 30], ["North", "Rent", 20], ["Total", "Own", 30], ["Total", "Rent", 20],
    ]);
    expect(doubleCountedTotals(stacked(table, { stackMode: "stacked" }))).toBeNull();
  });

  it("does not take an \"All other\" group for a total", async () => {
    expect(doubleCountedTotals(stacked(await grouped("All other"), { stackMode: "stacked" }))).toBeNull();
  });

  it("is satisfied once the rows are left out, and the chart then omits them", async () => {
    const config = boundInline(await parts(), "pie", { category: "Tenure", y: "Homes" });
    const table = applyFinding(inlineTableOf(config), doubleCountedTotals(config));
    const fixed = dispatchInline(config, { type: "SET_DATA_SOURCE", source: "inline", inline: table });
    expect(inlineTableOf(fixed).rows).toHaveLength(3);
    expect(doubleCountedTotals(fixed)).toBeNull();
    expect(fixed.presentation.chartType).toBe("pie");
    expect(fixed.question.dataset.bindings).toEqual(config.question.dataset.bindings);
    const drawn = JSON.stringify(modelInput(fixed).observations);
    expect(drawn).toContain("Rent");
    expect(drawn).not.toContain("Total");
  });

  it("is silent for a topic's chart", () => {
    expect(doubleCountedTotals({ version: 3, question: { dataset: { kind: "module" } }, presentation: { chartType: "pie" } })).toBeNull();
  });
});
