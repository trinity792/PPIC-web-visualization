/** Behavior tests for the single Documents page. */

import React from "react";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DocumentsBrowser from "@/components/documents/DocumentsBrowser";

const doc = (slug, title, type, extra = {}) => ({
  slug, title, type, summary: "", topic: "", category: "", publishedISO: null, publishedRaw: null, ...extra,
});

const DOCS = [
  doc("zillow-affordability-topic-guide", "Zillow guide", "topic guide", { summary: "Rents and home values" }),
  doc("unregistered-topic-guide", "Unregistered guide", "topic guide"),
  doc("population-and-housing-topic-guide", "Population guide", "topic guide"),
  doc("ai-comparison-guide", "AI Comparison Guide", "Explainer"),
  doc("about-the-data-explorer", "About the Explorer", "project overview"),
];

const groupTitles = () =>
  screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
const search = (value) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Search documents" }), { target: { value } });

describe("DocumentsBrowser", () => {
  it("lists every document under its group, in page order", () => {
    render(<DocumentsBrowser docs={DOCS} />);

    expect(groupTitles()).toEqual(["About", "Explainers", "Topic Guides"]);
    expect(screen.getAllByRole("link")).toHaveLength(DOCS.length);
    expect(screen.getByRole("link", { name: /AI Comparison Guide/ })).toHaveAttribute(
      "href",
      "/documents/ai-comparison-guide",
    );
  });

  it("orders topic guides like the home page, with unregistered guides last", () => {
    render(<DocumentsBrowser docs={DOCS} />);

    const guides = within(screen.getByRole("region", { name: "Topic Guides" }));
    expect(guides.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Population guide", "Zillow guide", "Unregistered guide",
    ]);
  });

  it("filters by title or summary and hides groups with no match", () => {
    render(<DocumentsBrowser docs={DOCS} />);

    search(" RENTS ");
    expect(groupTitles()).toEqual(["Topic Guides"]);
    expect(screen.getAllByRole("link")).toHaveLength(1);

    search("");
    expect(screen.getAllByRole("link")).toHaveLength(DOCS.length);
  });

  it("says so when nothing matches", () => {
    render(<DocumentsBrowser docs={DOCS} />);

    search("no such document");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("No documents match your search.");
  });
});
