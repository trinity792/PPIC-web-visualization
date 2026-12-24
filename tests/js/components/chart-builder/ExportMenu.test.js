/**
 * Tests for components/chart-builder/ExportMenu.js — the two-button export
 * surface: Export image (formats + embed, at a chosen quality) and Export data
 * (chart displayed table / original source table, as CSV or Excel).
 */

import React from "react";

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const exportImageMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const exportCombinedImageMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue(undefined),
);
const renderImagePreviewMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue("data:image/png;base64,cHJldmlldw=="),
);
const renderCombinedImagePreviewMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue("data:image/png;base64,Y29tYmluZWQ="),
);
const chartDataMocks = vi.hoisted(() => ({
  loadChartExportData: vi.fn(),
}));
const exportTableMocks = vi.hoisted(() => ({
  displayTable: vi.fn(),
  originalTable: vi.fn(),
  toCsv: vi.fn(),
  toXlsxBlob: vi.fn(),
  tablesToXlsxBlob: vi.fn(),
  downloadBlob: vi.fn(),
  copyText: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/export/exportImage", () => ({
  IMAGE_FORMATS: [
    { id: "png", label: "PNG", supportsAlpha: true, vector: false, ext: "png" },
    { id: "svg", label: "SVG", supportsAlpha: true, vector: true, ext: "svg" },
    { id: "jpeg", label: "JPG", supportsAlpha: false, vector: false, ext: "jpg" },
  ],
  IMAGE_QUALITIES: [
    { id: "max", label: "Maximum", scale: 4, jpegQuality: 1 },
    { id: "standard", label: "Standard", scale: 2, jpegQuality: 0.85 },
  ],
  exportImage: exportImageMock,
  exportCombinedImage: exportCombinedImageMock,
  renderImagePreview: renderImagePreviewMock,
  renderCombinedImagePreview: renderCombinedImagePreviewMock,
}));

vi.mock("@/lib/export/exportTable", () => exportTableMocks);
vi.mock("@/components/chart-builder/chartData", async (importOriginal) => ({
  ...(await importOriginal()),
  loadChartExportData: chartDataMocks.loadChartExportData,
}));

import ExportMenu, { ExportDataButton } from "@/components/chart-builder/ExportMenu";
import { ChartConfigProvider } from "@/components/chart-builder/chartConfigStore";

const schema = {
  id: "widgets",
  label: "Widgets",
  sources: null,
  subsets: { Counties: ["County"] },
  fields: {
    Year: { kind: "temporal" },
    Location: { kind: "dimension" },
    "Total Widgets": {
      kind: "measure",
      unit: "count",
      comparisonGroup: "widgets",
      transforms: ["actual", "indexed", "percentChange"],
      chartRoles: ["yMeasure"],
    },
  },
};

const initialConfig = {
  version: 3,
  question: {
    dataset: { kind: "module", moduleId: "widgets" },
    outcome: { measureId: "Total Widgets" },
    geography: { subset: "Counties", locations: ["Alameda"] },
    time: { contract: "range", startYear: 2020, endYear: 2020 },
    calculation: { id: "actual", params: {} },
    comparisons: [{ id: "cmp_locations", dimensions: {}, customLabel: null, color: null }],
  },
  presentation: {
    chartType: "line",
    comparisonPresentation: "combined",
    labels: { title: "Widgets over time" },
    format: {},
    appearance: {},
    annotations: [],
  },
};

const loadedResult = {
  series: [{ location: "Alameda", years: [2020], values: [100] }],
};

function renderMenu() {
  const graphDiv = {
    id: "graph-div",
    _fullLayout: { width: 960, height: 520 },
  };
  render(
    <ChartConfigProvider schema={schema} initialConfig={initialConfig}>
      <ExportMenu graphDivRef={{ current: graphDiv }} loaded={loadedResult} />
    </ChartConfigProvider>,
  );
  return { graphDiv };
}

// Two-chart workspace passed via the preview props the editor footer supplies.
function renderMultiMenu() {
  const graphDivs = {
    c1: { id: "gd-1", _fullLayout: { width: 600, height: 380 } },
    c2: { id: "gd-2", _fullLayout: { width: 600, height: 380 } },
  };
  const previews = [
    { id: "c1", name: "Chart 1", config: initialConfig, result: loadedResult },
    { id: "c2", name: "Trend", config: initialConfig, result: loadedResult },
  ];
  render(
    <ChartConfigProvider schema={schema} initialConfig={initialConfig}>
      <ExportMenu
        graphDivRef={{ current: graphDivs.c1 }}
        loaded={loadedResult}
        previews={previews}
        graphDivRefs={{ current: graphDivs }}
      />
    </ChartConfigProvider>,
  );
  return { graphDivs, previews };
}

function primeTableMocks() {
  exportTableMocks.displayTable.mockReturnValue({
    filename: "widgets-line.csv",
    columns: [{ name: "Location" }, { name: "Value" }],
    rows: [["Alameda", 100]],
  });
  exportTableMocks.originalTable.mockReturnValue({
    filename: "original-data.csv",
    columns: [{ name: "Location" }, { name: "Year" }, { name: "Value" }],
    rows: [["Alameda", 2020, 100]],
  });
  exportTableMocks.toCsv.mockReturnValue("Location,Value\r\nAlameda,100\r\n");
  exportTableMocks.toXlsxBlob.mockResolvedValue(
    new Blob(["xlsx"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  exportTableMocks.tablesToXlsxBlob.mockResolvedValue(
    new Blob(["xlsx"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
}

describe("ExportMenu", () => {
  beforeEach(() => {
    exportImageMock.mockClear();
    exportCombinedImageMock.mockClear();
    renderImagePreviewMock.mockClear();
    renderCombinedImagePreviewMock.mockClear();
    for (const fn of Object.values(exportTableMocks)) fn.mockClear();
    chartDataMocks.loadChartExportData.mockReset().mockResolvedValue(loadedResult);
    primeTableMocks();
  });

  it("opens an image preview before exporting the mounted chart", async () => {
    const user = userEvent.setup();
    const { graphDiv } = renderMenu();

    expect(
      screen.queryByRole("radiogroup", { name: /image export quality/i }),
    ).not.toBeInTheDocument();
    expect(renderImagePreviewMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    const preview = await screen.findByRole("img", { name: /export preview/i });

    expect(
      screen.getByRole("radiogroup", { name: /image export quality/i }),
    ).toBeInTheDocument();
    expect(preview).toHaveAttribute("src", expect.stringContaining("image/png"));
    // A single chart opens at PPIC's interactive embed size.
    expect(renderImagePreviewMock).toHaveBeenCalledWith(
      graphDiv,
      expect.objectContaining({ scale: 1, width: 835, height: 626 }),
    );
    expect(
      screen.getByRole("button", { name: /standard size 835 by 626 pixels/i }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /match editor dimensions/i }));
    await waitFor(() =>
      expect(renderImagePreviewMock).toHaveBeenLastCalledWith(
        graphDiv,
        expect.objectContaining({ scale: 1, width: 960, height: 520 }),
      ),
    );
    expect(exportImageMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /download png/i }));

    expect(exportImageMock).toHaveBeenCalledWith(
      graphDiv,
      expect.objectContaining({ format: "png" }),
    );
  });

  it("defaults image export to the highest-quality scale", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("button", { name: /download png/i }));

    expect(exportImageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        format: "png",
        scale: 4,
        width: 835,
        height: 626,
      }),
    );
  });

  it("exports at the chosen quality scale when the user lowers it", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("radio", { name: "Standard" }));
    await screen.findByRole("img", { name: /export preview/i });
    expect(screen.getByText(/standard quality downloads at/i)).toHaveTextContent(
      "1670 × 1252 px",
    );
    await user.click(screen.getByRole("button", { name: /download png/i }));

    expect(exportImageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        format: "png",
        scale: 2,
        width: 835,
        height: 626,
      }),
    );
  });

  it("updates the preview for device presets and custom pixel dimensions", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(
      screen.getByRole("button", {
        name: /phone responsive chart at 390 pixels wide/i,
      }),
    );

    await waitFor(() =>
      expect(renderImagePreviewMock).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ scale: 1, width: 390, height: 520 }),
      ),
    );
    expect(screen.getByText("390 × 520 px chart layout")).toBeInTheDocument();

    const width = screen.getByLabelText(/width \(px\)/i);
    const height = screen.getByLabelText(/height \(px\)/i);
    await user.clear(width);
    await user.type(width, "780");

    await waitFor(() => expect(height).toHaveValue(1040));
    expect(
      screen.getByText(/width and height are linked to preserve/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /unlock aspect ratio/i }));
    await user.clear(width);
    await user.type(width, "1200");
    await user.clear(height);
    await user.type(height, "700");

    await waitFor(() =>
      expect(renderImagePreviewMock).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ scale: 1, width: 1200, height: 700 }),
      ),
    );
    expect(
      await screen.findByText("1200 × 700 px chart layout"),
    ).toBeInTheDocument();
  });

  it("downloads the format selected beside the preview", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("radio", { name: /jpg format/i }));
    await user.click(screen.getByRole("button", { name: /download jpg/i }));

    expect(exportImageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        format: "jpeg",
        filename: "widgets-line.jpg",
      }),
    );
  });

  it("exports the displayed chart table as CSV", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    // First "CSV" item is under "Chart data (as displayed)".
    await user.click(screen.getAllByRole("menuitem", { name: "CSV" })[0]);

    // The chart's own answer is the table: a v3 answer already holds every
    // comparison and period, so nothing is re-fetched for export.
    expect(exportTableMocks.displayTable).toHaveBeenCalledWith(
      expect.objectContaining({ version: 3 }),
      loadedResult,
    );
    expect(chartDataMocks.loadChartExportData).not.toHaveBeenCalled();
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-line.csv",
    );
  });

  it("exports the original source table as CSV", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    // Second "CSV" item is under "Original data (full source)".
    await user.click(screen.getAllByRole("menuitem", { name: "CSV" })[1]);

    expect(exportTableMocks.originalTable).toHaveBeenCalledWith(
      expect.objectContaining({ version: 3 }),
      loadedResult,
    );
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-original.csv",
    );
  });

  it("disables original-data export when no richer source table exists", async () => {
    const user = userEvent.setup();
    exportTableMocks.originalTable.mockReturnValue(null);
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    const originalCsv = screen.getAllByRole("menuitem", { name: "CSV" })[1];
    expect(originalCsv).toHaveAttribute("aria-disabled", "true");
  });

  it("limits the embed's width with the same size choices as image export", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("button", { name: /embed chart/i }));

    const copied = async () => {
      // The button reads "Copied!" for a moment after each copy.
      await user.click(screen.getByRole("button", { name: /copy embed code|copied/i }));
      return exportTableMocks.copyText.mock.calls.at(-1)[0];
    };
    expect(
      screen.getByRole("button", { name: /embed size 835 by 626 pixels/i }),
    ).toHaveAttribute("aria-pressed", "true");
    for (const width of [950, 650, 330]) {
      await user.click(screen.getByRole("button", { name: `Embed width ${width} pixels` }));
      const code = await copied();
      expect(code).toContain(`max-width:${width}px;`);
      expect(code).toContain('width="100%"');
    }
    await user.click(screen.getByRole("button", { name: /embed at full page width/i }));
    expect(await copied()).not.toContain("max-width");
    expect(screen.getByTitle("Embed preview")).toHaveAttribute("width", "1100");
  });

  it("embeds the whole workspace as a view payload with an adaptive height", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("button", { name: /embed chart/i }));
    await user.click(screen.getByRole("button", { name: /copy embed code/i }));

    const code = exportTableMocks.copyText.mock.calls.at(-1)[0];
    // One chart fills its iframe at PPIC's standard embed size.
    expect(code).toContain('height="626"');
    expect(code).toContain("max-width:835px;");
    const view = decodeURIComponent(code.match(/view=([^"&]+)/)[1]);
    const payload = JSON.parse(view);
    expect(payload.layout).toBe("1x1");
    expect(payload.charts).toHaveLength(1);
    expect(payload.charts[0].config.version).toBe(3);
    expect(payload.charts[0].config.presentation.chartType).toBe("line");
  });

  it("confirms with 'Copied!' after copying the embed code", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("button", { name: /embed chart/i }));
    await user.click(screen.getByRole("button", { name: /copy embed code/i }));

    expect(await screen.findByRole("button", { name: /copied!/i })).toBeInTheDocument();
  });

  it("shows a live preview iframe and an open-in-new-tab link for the embed", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("button", { name: /embed chart/i }));

    const preview = screen.getByTitle("Embed preview");
    const src = preview.getAttribute("src");
    expect(src).toContain("embed=1");
    expect(src).toContain("view=");

    const openLink = screen.getByRole("link", { name: /open in new tab/i });
    expect(openLink).toHaveAttribute("href", src);
    expect(openLink).toHaveAttribute("target", "_blank");
  });

  it("returns from embed to the export preview without losing its options", async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });
    await user.click(screen.getByRole("radio", { name: /jpg format/i }));
    await user.click(screen.getByRole("radio", { name: "Standard" }));
    await user.click(screen.getByRole("button", { name: /embed chart/i }));

    expect(screen.getByRole("heading", { name: /embed chart/i })).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /back to export options/i }),
    );

    await screen.findByRole("img", { name: /export preview/i });
    expect(screen.getByRole("radio", { name: /jpg format/i })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
  });
});

// A schema with an apiPath triggers the full-dataset fetch path (real modules).
const moduleSchema = { ...schema, apiPath: "/api/widgets" };

function renderModuleMenu() {
  render(
    <ChartConfigProvider schema={moduleSchema} initialConfig={initialConfig}>
      <ExportMenu graphDivRef={{ current: { id: "graph-div" } }} loaded={loadedResult} />
    </ChartConfigProvider>,
  );
}

describe("ExportMenu — module full-source export", () => {
  beforeEach(() => {
    exportImageMock.mockClear();
    exportCombinedImageMock.mockClear();
    renderImagePreviewMock.mockClear();
    renderCombinedImagePreviewMock.mockClear();
    for (const fn of Object.values(exportTableMocks)) fn.mockClear();
    chartDataMocks.loadChartExportData.mockReset().mockResolvedValue(loadedResult);
    primeTableMocks();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["Location,Year,Value\r\nAlameda,2020,100\r\n"], { type: "text/csv" }),
      json: async () => ({ records: [], rowCount: 1, years: [2019, 2020] }),
    });
  });

  it("saves the server's whole CSV for the original-data export", async () => {
    const user = userEvent.setup();
    renderModuleMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getAllByRole("menuitem", { name: "CSV" })[1]);

    // The chart's own filters do not apply.
    expect(globalThis.fetch.mock.calls.at(-1)[0]).toBe("/api/widgets?view=csv");
    expect(chartDataMocks.loadChartExportData).not.toHaveBeenCalled();
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-original.csv",
    );
  });

  it("builds the original-data workbook from the CSV, typed by the schema", async () => {
    const user = userEvent.setup();
    renderModuleMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getAllByRole("menuitem", { name: /excel|xlsx/i })[1]);

    await waitFor(() =>
      expect(exportTableMocks.originalTable).toHaveBeenLastCalledWith(
        expect.objectContaining({ version: 3 }),
        { response: { records: [{ Location: "Alameda", Year: 2020, Value: expect.anything() }] } },
      ),
    );
  });

  it("asks the server for its years, then for only the years picked", async () => {
    const user = userEvent.setup();
    renderModuleMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getByRole("menuitem", { name: /choose years/i }));
    await user.click(await screen.findByRole("radio", { name: /original data/i }));
    await waitFor(() =>
      expect(globalThis.fetch.mock.calls.at(-1)[0]).toBe("/api/widgets?view=preview"),
    );
    await user.click(await screen.findByRole("button", { name: "2019" }));
    await user.click(screen.getByRole("button", { name: /^download/i }));

    await waitFor(() =>
      expect(globalThis.fetch.mock.calls.at(-1)[0]).toBe("/api/widgets?view=csv&years=2020"),
    );
  });

  it("exports the dataset from an unarmed workbench, with no loaded chart", async () => {
    const user = userEvent.setup();
    render(
      <ChartConfigProvider schema={moduleSchema} initialConfig={initialConfig}>
        <ExportDataButton loaded={null} disabled />
      </ChartConfigProvider>,
    );

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getAllByRole("menuitem", { name: "CSV" })[1]);

    // The request is built from config + schema, so it needs no rendered chart.
    expect(globalThis.fetch.mock.calls.at(-1)[0]).toBe("/api/widgets?view=csv");
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-original.csv",
    );
  });
});

describe("ExportMenu — multi-chart workspace", () => {
  beforeEach(() => {
    exportImageMock.mockClear();
    exportCombinedImageMock.mockClear();
    renderImagePreviewMock.mockClear();
    renderCombinedImagePreviewMock.mockClear();
    for (const fn of Object.values(exportTableMocks)) fn.mockClear();
    chartDataMocks.loadChartExportData.mockReset().mockResolvedValue(loadedResult);
    primeTableMocks();
  });

  it("combines all charts into one image via exportCombinedImage", async () => {
    const user = userEvent.setup();
    const { graphDivs } = renderMultiMenu();

    await user.click(screen.getByRole("button", { name: /export image/i }));
    await screen.findByRole("img", { name: /export preview/i });

    expect(renderCombinedImagePreviewMock).toHaveBeenCalledWith(
      [graphDivs.c1, graphDivs.c2],
      expect.objectContaining({
        layout: "1x1",
        responsive: false,
        scale: 1,
        width: 600,
        height: 760,
      }),
    );

    await user.click(screen.getByRole("button", { name: /download png/i }));

    expect(exportImageMock).not.toHaveBeenCalled();
    expect(exportCombinedImageMock).toHaveBeenCalledWith(
      [graphDivs.c1, graphDivs.c2],
      expect.objectContaining({ format: "png", filename: "widgets-charts.png" }),
    );
  });

  it("downloads one CSV per chart with distinct filenames", async () => {
    const user = userEvent.setup();
    renderMultiMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getAllByRole("menuitem", { name: "CSV" })[0]);

    expect(exportTableMocks.downloadBlob).toHaveBeenCalledTimes(2);
    const names = exportTableMocks.downloadBlob.mock.calls.map((call) => call[1]);
    expect(names).toEqual(["widgets-chart-1.csv", "widgets-trend.csv"]);
  });

  it("exports one XLSX workbook with a sheet per chart", async () => {
    const user = userEvent.setup();
    renderMultiMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getAllByRole("menuitem", { name: /excel/i })[0]);

    expect(exportTableMocks.tablesToXlsxBlob).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Chart 1" }),
      expect.objectContaining({ name: "Trend" }),
    ]);
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-charts.xlsx",
    );
  });
});

// A visx chart exports from its drawn SVG. A type whose exported file has not
// been checked says so plainly instead of failing.
describe("image export for a visx chart", () => {
  function renderVisx(renderer, chartType = "forest") {
    const previews = [{ id: "c1", name: "Chart 1", config: initialConfig, result: loadedResult, plotly: { renderer, chartType } }];
    const handle = { renderer: "visx", chartType, element: document.createElement("figure"), renderAtSize: vi.fn() };
    render(
      <ChartConfigProvider schema={schema} initialConfig={initialConfig}>
        <ExportMenu graphDivRef={{ current: renderer === "visx" ? handle : null }} loaded={loadedResult} previews={previews} graphDivRefs={{ current: { c1: renderer === "visx" ? handle : null } }} />
      </ChartConfigProvider>,
    );
    return handle;
  }
  beforeEach(() => renderImagePreviewMock.mockClear());
  it("shows a coming-soon notice and keeps Download off for a type not yet checked", async () => {
    const user = userEvent.setup();
    renderVisx("visx", "forest");
    await user.click(screen.getByRole("button", { name: /export image/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Image export for the new forest plot is coming soon/);
    expect(screen.getByRole("button", { name: /download png/i })).toBeDisabled();
    expect(renderImagePreviewMock).not.toHaveBeenCalled();
    // Embedding still works.
    expect(screen.getByRole("button", { name: /embed chart/i })).toBeEnabled();
  });
  it.each(["line", "bar", "dumbbell", "dotPlot", "scatter", "bubble", "pie"])("previews a visx %s chart from its export handle (Workstream M)", async (chartType) => {
    const user = userEvent.setup();
    const handle = renderVisx("visx", chartType);
    await user.click(screen.getByRole("button", { name: /export image/i }));
    await waitFor(() => expect(renderImagePreviewMock).toHaveBeenCalledWith(handle, expect.any(Object)));
    expect(screen.queryByText(/coming soon/)).not.toBeInTheDocument();
  });
  it("still previews a Plotly chart", async () => {
    const user = userEvent.setup();
    renderVisx("plotly");
    await user.click(screen.getByRole("button", { name: /export image/i }));
    await waitFor(() => expect(renderImagePreviewMock).toHaveBeenCalled());
    expect(screen.queryByText(/coming soon/)).not.toBeInTheDocument();
  });
});

// "Choose years…" exports only the years the reader ticks. The year helpers
// (lib/export/exportYears.js) run for real; only the table builders are mocked.
describe("ExportMenu — export chosen years", () => {
  const periodTable = {
    filename: "widgets-line.csv",
    columns: [{ name: "Geography" }, { name: "Period" }, { name: "Value" }],
    rows: [
      ["Alameda", "2018", 90],
      ["Alameda", "2019", 95],
      ["Alameda", "2020", 100],
    ],
    exportRows: [
      ["Alameda", "2018", 90],
      ["Alameda", "2019", 95],
      ["Alameda", "2020", 100],
    ],
  };

  beforeEach(() => {
    for (const fn of Object.values(exportTableMocks)) fn.mockClear();
    primeTableMocks();
    exportTableMocks.displayTable.mockReturnValue(periodTable);
    exportTableMocks.originalTable.mockReturnValue({
      filename: "original-data.csv",
      columns: [{ name: "Location" }, { name: "Year" }, { name: "Value" }],
      rows: [
        ["Alameda", 2018, 90],
        ["Alameda", 2019, 95],
        ["Alameda", 2020, 100],
        ["Alameda", 2021, 105],
      ],
    });
  });

  async function openYears(user) {
    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getByRole("menuitem", { name: /choose years/i }));
    return screen.findByRole("group", { name: /years to export/i });
  }

  it("lists the chart data's years, all ticked, and exports only the kept ones", async () => {
    const user = userEvent.setup();
    renderMenu();

    const group = await openYears(user);
    const years = within(group).getAllByRole("button");
    expect(years.map((button) => button.textContent)).toEqual(["2018", "2019", "2020"]);
    for (const button of years) expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Years · 3 of 3 selected")).toBeInTheDocument();

    await user.click(within(group).getByRole("button", { name: "2018" }));
    expect(screen.getByText("Years · 2 of 3 selected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /download csv/i }));

    await waitFor(() => expect(exportTableMocks.downloadBlob).toHaveBeenCalled());
    const exported = exportTableMocks.toCsv.mock.calls.at(-1)[0];
    expect(exported.rows.map((row) => row[1])).toEqual(["2019", "2020"]);
    expect(exported.exportRows.map((row) => row[1])).toEqual(["2019", "2020"]);
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-line-2019-2020.csv",
    );
  });

  it("exports the original data's years as Excel, with a shift-click range", async () => {
    const user = userEvent.setup();
    renderMenu();

    await openYears(user);
    await user.click(screen.getByRole("radio", { name: /original data/i }));
    await user.click(screen.getByRole("radio", { name: /excel/i }));
    const group = await screen.findByRole("group", { name: /years to export/i });
    await waitFor(() =>
      expect(within(group).getAllByRole("button")).toHaveLength(4),
    );

    // Clear 2018, then shift-click 2020 to clear 2018 through 2020.
    await user.click(within(group).getByRole("button", { name: "2018" }));
    await user.keyboard("{Shift>}");
    await user.click(within(group).getByRole("button", { name: "2020" }));
    await user.keyboard("{/Shift}");
    expect(screen.getByText("Years · 1 of 4 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /download excel/i }));

    await waitFor(() => expect(exportTableMocks.downloadBlob).toHaveBeenCalled());
    const exported = exportTableMocks.toXlsxBlob.mock.calls.at(-1)[0];
    expect(exported.rows).toEqual([["Alameda", 2021, 105]]);
    expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "widgets-original-2021.xlsx",
    );
  });

  it("names the file normally when every year stays ticked", async () => {
    const user = userEvent.setup();
    renderMenu();

    await openYears(user);
    await user.click(screen.getByRole("button", { name: /download csv/i }));

    await waitFor(() =>
      expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
        expect.any(Blob),
        "widgets-line.csv",
      ),
    );
    expect(exportTableMocks.toCsv.mock.calls.at(-1)[0]).toBe(periodTable);
  });

  it("keeps Download off once every year is cleared", async () => {
    const user = userEvent.setup();
    renderMenu();

    await openYears(user);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText("Years · 0 of 3 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download csv/i })).toBeDisabled();
  });

  it("says so and exports every row when the data has no year column", async () => {
    const user = userEvent.setup();
    exportTableMocks.displayTable.mockReturnValue({
      filename: "widgets-bar.csv",
      columns: [{ name: "Location" }, { name: "Value" }],
      rows: [["Alameda", 100]],
    });
    renderMenu();

    await user.click(screen.getByRole("button", { name: /export data/i }));
    await user.click(screen.getByRole("menuitem", { name: /choose years/i }));
    expect(await screen.findByText(/no year column/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /download csv/i }));

    await waitFor(() =>
      expect(exportTableMocks.downloadBlob).toHaveBeenCalledWith(
        expect.any(Blob),
        "widgets-bar.csv",
      ),
    );
  });
});
