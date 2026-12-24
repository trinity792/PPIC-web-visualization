import { describe, expect, it } from "vitest";

import { createCsvLoader, csvChunks, parseCsvTable } from "@/lib/data/csv";

describe("parseCsvTable", () => {
  it("converts named columns and leaves the rest as text", () => {
    const rows = parseCsvTable('Location,Year,Value,Current\n"Bay Area, CA",2020,1.5,True\nButte,2021,,False\n', {
      numericColumns: ["Value"],
      booleanColumns: ["Current"],
    });
    expect(rows).toEqual([
      { Location: "Bay Area, CA", Year: 2020, Value: 1.5, Current: true },
      { Location: "Butte", Year: 2021, Value: null, Current: false },
    ]);
  });
});

describe("csvChunks", () => {
  it("writes every row once across chunks, quoting where needed", () => {
    const rows = Array.from({ length: 4500 }, (_, i) => ({ Location: "Bay Area, CA", Value: i || null }));
    const text = [...csvChunks(rows, ["Location", "Value"])].join("");
    expect(text.startsWith('Location,Value\r\n"Bay Area, CA",\r\n"Bay Area, CA",1\r\n')).toBe(true);
    expect(parseCsvTable(text, { numericColumns: ["Value"] })).toEqual(rows);
  });
});

describe("createCsvLoader", () => {
  it("reads the file once", async () => {
    let reads = 0;
    const load = createCsvLoader({
      read: async () => {
        reads += 1;
        return "Year\n2020";
      },
      missingMessage: "missing",
    });
    expect(await load()).toBe(await load());
    expect(reads).toBe(1);
  });

  it("explains a missing file", async () => {
    const load = createCsvLoader({
      read: () => Promise.reject(Object.assign(new Error("no file"), { code: "ENOENT" })),
      missingMessage: "Run the pipeline.",
    });
    await expect(load()).rejects.toThrow("Run the pipeline.");
  });
});
