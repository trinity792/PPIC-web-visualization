/**
 * app/documents/page.js — Documents page (server component).
 *
 * Lists every public document, grouped by collection. Groups come from each
 * file's Content Type, so new documents appear without code changes.
 *
 * Data sources:
 *   - lib/docs/documents.js (reads docs/public/ Markdown frontmatter)
 */

import React from "react";

import DocumentsBrowser from "@/components/documents/DocumentsBrowser";
import { getDocuments } from "@/lib/docs/documents";

export const metadata = {
  title: "Documents · PPIC Data Explorer",
  description:
    "Browse PPIC data visualization explainers, project information, and topic guides.",
};

export default function DocumentsPage() {
  return <DocumentsBrowser docs={getDocuments()} />;
}
