/** Documents catalog: what docs/public/ publishes, and what it keeps private. */

/* global process */

import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config.js";
import { DOCUMENT_COLLECTIONS, getCollection } from "@/lib/docs/collections";
import {
  assetAbsolutePath,
  getDocContent,
  getDocSlugs,
  getDocuments,
  getWikilinkMap,
  searchDocuments,
} from "@/lib/docs/documents";
import { TOPICS } from "@/lib/visualization/topicRegistry";

const DOCS = path.join(process.cwd(), "docs");
const slugFromHref = (href) => href.replace("/documents/", "");

describe("documents catalog", () => {
  it("publishes the project description, a guide for each topic, and the AI guide", () => {
    expect(getDocSlugs().sort()).toEqual(
      [
        "about-the-data-explorer",
        "ai-comparison-guide",
        ...TOPICS.map((topic) => slugFromHref(topic.documentationHref)),
      ].sort(),
    );
  });

  it("titles the documents as readers should see them", () => {
    const titles = Object.fromEntries(getDocuments().map((doc) => [doc.slug, doc.title]));

    expect(titles["about-the-data-explorer"]).toBe("About the PPIC Data Explorer");
    expect(titles["ai-comparison-guide"]).toBe("AI Comparison Guide");
  });

  it("keeps repository-only documents out of pages, links, and search", () => {
    // Both files exist, so their absence comes from the folder rule.
    for (const file of ["specifications/projectSpec.md", "agent/frontend-skill.md"]) {
      expect(fs.existsSync(path.join(DOCS, file)), file).toBe(true);
    }

    for (const slug of ["projectspec", "frontend-skill", "local-llms"]) {
      expect(getDocContent(slug), slug).toBeNull();
    }
    expect(getWikilinkMap()).not.toHaveProperty("projectspec");
    expect(searchDocuments("frontend skill reuse policy")).toEqual([]);
  });

  it("does not serve files outside docs/public as assets", () => {
    const privateImage = "../references/design-images/Dashboard Page.png";

    expect(fs.existsSync(path.join(DOCS, "public", privateImage))).toBe(true);
    expect(assetAbsolutePath(privateImage)).toBeNull();
  });

  it("places every public document in a named group", () => {
    for (const doc of getDocuments()) {
      expect(getCollection(doc.type).id, doc.slug).not.toBe("other");
      expect(doc.category, doc.slug).toBe(getCollection(doc.type).title);
    }
  });

  it("shows an unrecognized content type under Other Documents", () => {
    expect(getCollection("white paper")).toBe(DOCUMENT_COLLECTIONS.at(-1));
    expect(getCollection(undefined)).toBe(DOCUMENT_COLLECTIONS.at(-1));
  });

  it("redirects retired addresses to pages that exist", async () => {
    const redirects = await nextConfig.redirects();

    expect(redirects.map((redirect) => redirect.source)).toContain("/documents/browse");
    for (const { source, destination } of redirects) {
      expect(getDocSlugs(), source).not.toContain(slugFromHref(source));
      if (destination !== "/documents") {
        expect(getDocSlugs(), destination).toContain(slugFromHref(destination));
      }
    }
  });
});
