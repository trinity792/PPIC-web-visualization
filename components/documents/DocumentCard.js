/**
 * DocumentCard.js — thumbnail, publication date, title, and summary preview.
 *
 * Props:
 *   doc {Object} — normalized document from lib/docs/documents.js
 *
 * Data sources:
 *   - Via props from DocumentsBrowser
 *
 * UI Kit reference:
 *   - Shared card pattern, adapted to mockups/Doc Page Mockup.jpg
 */

import React from "react";
import Link from "next/link";

import { BookOpen, FileText, MessageSquareText, ScrollText } from "lucide-react";

import { DOCUMENT_PAGE_COLORS } from "@/lib/constants";
import { docTypeStyle } from "@/lib/docs/docTypeStyles";

// Resolve lucide icon names from docTypeStyles into components.
const ICONS = { BookOpen, FileText, MessageSquareText, ScrollText };

function formatDate(doc) {
  if (doc.publishedISO) {
    return new Date(doc.publishedISO).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return doc.publishedRaw || "";
}

export function DocumentCard({ doc }) {
  const style = docTypeStyle(doc.type);
  const Icon = ICONS[style.icon] || FileText;
  const published = formatDate(doc);

  return (
    <Link
      href={`/documents/${doc.slug}`}
      className="group flex min-h-40 overflow-hidden rounded-2xl border bg-background font-sans text-foreground transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ppic-brand motion-reduce:transition-none"
      style={{ borderColor: DOCUMENT_PAGE_COLORS.cardBorder }}
    >
      <div
        className="flex w-1/5 shrink-0 items-center justify-center"
        style={{ background: style.bg, color: style.fg }}
        aria-hidden="true"
      >
        <Icon className="h-auto w-1/4 max-w-14" />
      </div>
      <div className="min-w-0 flex-1 px-5 py-4 lg:px-6">
        {published ? (
          <time dateTime={doc.publishedISO || undefined} className="block font-proxima text-[13px] font-bold">
            {published}
          </time>
        ) : null}
        <h3 className="mt-2 line-clamp-2 font-serif text-xl font-regular leading-tight">
          {doc.title}
        </h3>
        {doc.summary ? (
          <p className="mt-2 line-clamp-2 font-proxima text-sm leading-relaxed">
            {doc.summary}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
