/** The generated chart review page: its filters, and the changed pictures it puts first. */

import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { CHART_PICTURES } from "@/tests/visual/chartPictures";
import { renderPage, reviewItems } from "@/tools/build-chart-review.mjs";

const approved = new Map(
  CHART_PICTURES.map(({ file }) => {
    const name = file.replace(".png", "-chromium-darwin.png");
    return [name, `__screenshots__/${name}`];
  }),
);

const pageFor = (results) => {
  const page = new DOMParser().parseFromString(
    renderPage(reviewItems(CHART_PICTURES, approved, results)),
    "text/html",
  );
  return { page, figures: [...page.querySelectorAll("figure")] };
};

describe("chart review page", () => {
  it("offers All and one filter per chart group, each with its pictures", () => {
    const { page, figures } = pageFor(new Map());
    const filters = [...page.querySelectorAll("input")].map((input) => input.value);
    expect(filters).toEqual(["All", "Line", "Bar", "Range", "Scatter", "Forest", "Heatmap", "Pie", "Maps"]);
    expect(figures).toHaveLength(CHART_PICTURES.length);
    expect(new Set(figures.map((figure) => figure.dataset.group))).toEqual(new Set(filters.slice(1)));
  });

  it("uses only colors that exist", () => {
    expect(renderPage(reviewItems(CHART_PICTURES, approved, new Map()))).not.toContain("undefined");
  });

  it("shows a changed chart first, with its approved, new, and difference pictures", () => {
    const { figures } = pageFor(
      new Map([
        ["pie-actual.png", "../../test-results/x/pie-actual.png"],
        ["pie-diff.png", "../../test-results/x/pie-diff.png"],
      ]),
    );
    expect(figures[0].querySelector("strong").textContent).toBe("pie");
    expect([...figures[0].querySelectorAll("a span")].map((label) => label.textContent)).toEqual([
      "Approved",
      "New",
      "Difference",
    ]);
    expect(figures.filter((figure) => figure.classList.contains("changed"))).toHaveLength(1);
  });

  it("marks a picture recorded for the first time as new, not changed", () => {
    const { figures } = pageFor(new Map([["pie-actual.png", "../../test-results/x/pie-actual.png"]]));
    expect(figures[0].querySelector("mark").textContent).toBe("New picture");
    expect(figures[0].querySelectorAll("img")).toHaveLength(1);
    expect(figures[0].classList.contains("changed")).toBe(false);
  });

  it("lists every picture that is on disk", () => {
    const onDisk = fs
      .readdirSync(path.resolve("tests/visual/__screenshots__"), { recursive: true })
      .filter((file) => file.endsWith(".png"))
      .map((file) => path.basename(file).replace(/-chromium-\w+\.png$/, ".png"));
    expect(onDisk.sort()).toEqual(CHART_PICTURES.map(({ file }) => file).sort());
  });
});
