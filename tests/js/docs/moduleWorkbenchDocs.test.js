/** Documentation and changelog acceptance contract. */

/* global process */

import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const visualizationSpecPath = path.join(
  root,
  "docs/specifications/visualization-specification.md",
);
const projectSpecPath = path.join(
  root,
  "docs/specifications/projectSpec.md",
);

/** The slice of a document between two headings, for section-scoped assertions. */
function section(markdown, startHeading, endHeading) {
  const start = markdown.indexOf(startHeading);
  expect(start, `missing section ${startHeading}`).toBeGreaterThanOrEqual(0);
  const end = endHeading ? markdown.indexOf(endHeading, start + startHeading.length) : -1;
  return markdown.slice(start, end === -1 ? undefined : end);
}

function frontmatter(markdown) {
  const match = markdown.match(/^---\n([\s\S]+?)\n---/);
  expect(match, "document must begin with YAML frontmatter").toBeTruthy();
  return Object.fromEntries(
    match[1]
      .split("\n")
      .map((line) => line.match(/^([^:]+):\s*(.*)$/))
      .filter(Boolean)
      .map((parts) => [parts[1].trim(), parts[2].trim().replace(/^"|"$/g, "")]),
  );
}

describe("module workbench documentation", () => {
  it("gives the visualization specification valid frontmatter", () => {
    expect(fs.existsSync(visualizationSpecPath)).toBe(true);
    const metadata = frontmatter(fs.readFileSync(visualizationSpecPath, "utf8"));
    expect(metadata.Topic).toBe("Technical");
    expect(metadata["Content Type"]).toMatch(
      /implementation plan|as-built|specification|reference|guide/i,
    );
    expect(["Finalized", "Updating"]).toContain(metadata.Status);
    expect(metadata["Date Published"]).toMatch(/July 27, 2026|2026-07-27/i);
  });

  it("names every workbench component and utility", () => {
    const doc = fs.readFileSync(visualizationSpecPath, "utf8");
    for (const required of [
      "ModuleWorkbench",
      "ModuleSidebar",
      "ChartContainer",
      "ChartContainerFooter",
      "DatasetsSection",
      "ChartTypeSection",
      "TimeSection",
      "GeographySection",
      "OutcomeSection",
      "TransformSection",
      "CategoriesSection",
      "LabelsSection",
      "ColorSection",
      "LegendSection",
      "BarSection",
      "MarkSections",
      "AxisSection",
      "TypographySection",
      "useLocationOptions",
      "sidebarSections.js",
      "datasetLabels.js",
    ]) {
      expect(doc, required).toContain(required);
    }
  });

  it("updates projectSpec architecture and the locations API reference", () => {
    const doc = fs.readFileSync(projectSpecPath, "utf8");
    expect(doc).toContain("ModuleWorkbench");
    expect(doc).toContain("ChartContainerFooter");
    expect(doc).toMatch(/view=locations/);
    expect(doc).toMatch(/\{\s*locations:\s*string\[\],\s*subset:\s*string\s*\}/);
    expect(doc).not.toMatch(/modules?.+MODULE_STEPS|MODULE_STEPS.+modules?/is);
  });
});

describe("projectSpec Frontend Architecture", () => {
  const doc = fs.readFileSync(projectSpecPath, "utf8");
  const frontend = section(
    doc,
    "## Frontend Architecture (UI Layer)",
    "## Conventions & Standards",
  );

  it("documents the current question format and the main editor components", () => {
    for (const required of [
      "`version`",
      "`question`",
      "`presentation`",
      "`format`",
      "`annotations`",
      "DataSourcePanel",
      "InputTableEditor",
      "ExportMenu",
      "lib/export",
      "DataTableView",
      "ModuleWorkbench",
      "ChartContainer",
      "sidebarSections",
    ]) {
      expect(frontend.includes(required), `missing frontend term: ${required}`).toBe(true);
    }
  });

  it("describes only the current editor, not earlier versions", () => {
    for (const stale of [
      "spec v2",
      "data.inline",
      "toPlotly",
      "MODULE_STEPS",
      "ppic.savedViews.v1",
      "Retired frontend history",
      "Flagged Issues",
    ]) {
      expect(doc.includes(stale), `reference to an earlier version: ${stale}`).toBe(false);
    }
  });
});

describe("module workbench changelog", () => {
  it("contains a correctly shaped entry with valid intensity and commit date", () => {
    const overlay = JSON.parse(
      fs.readFileSync(path.join(root, "data/changelog-overlay.json"), "utf8"),
    );
    const matchingOverlay = Object.entries(overlay).find(([, entry]) =>
      /module workbench|workbench overhaul|single-screen module/i.test(
        `${entry.title || ""} ${entry.description || ""}`,
      ),
    );
    expect(matchingOverlay, "missing workbench entry in changelog-overlay.json").toBeTruthy();
    expect(["low", "moderate", "high"]).toContain(matchingOverlay[1].intensity);

    const merged = JSON.parse(
      fs.readFileSync(path.join(root, "data/changelog.json"), "utf8"),
    );
    const matchingMerged = merged.find((entry) =>
      /module workbench|workbench overhaul|single-screen module/i.test(
        `${entry.title || ""} ${entry.description || ""}`,
      ),
    );
    expect(matchingMerged, "merged changelog was not regenerated").toBeTruthy();
    expect(matchingMerged.date || matchingMerged.timestamp).toMatch(/^2026-\d{2}-\d{2}/);
  });
});
