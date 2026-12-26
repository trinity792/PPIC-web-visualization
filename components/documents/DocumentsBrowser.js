"use client";

/**
 * DocumentsBrowser.js — every public document, grouped by collection, with search.
 *
 * Props:
 *   docs {Object[]} — normalized documents, pinned first then newest first
 *
 * Data sources:
 *   - Server props from app/documents/page.js
 *   - Topic order from lib/visualization/topicRegistry.js
 *
 * UI Kit reference:
 *   - DocumentCard previews
 */

import React, { useMemo, useState } from "react";

import { Search } from "lucide-react";

import { DOCUMENT_COLLECTIONS, getCollection } from "@/lib/docs/collections";
import { TOPICS } from "@/lib/visualization/topicRegistry";

import { DocumentCard } from "./DocumentCard";

// About and Explainers share a row on wide screens; other groups fill the width.
const HALF_WIDTH_GROUPS = new Set(["about", "explainers"]);

// ── Helpers ──────────────────────────────────────────────────────────

const TOPIC_GUIDE_ORDER = TOPICS.map((topic) => topic.documentationHref);

/** Topic guides follow the home page's topic order; unregistered guides go last. */
function topicPosition(doc) {
  const position = TOPIC_GUIDE_ORDER.indexOf(`/documents/${doc.slug}`);
  return position === -1 ? TOPIC_GUIDE_ORDER.length : position;
}

function matchesQuery(doc, query) {
  return [doc.title, doc.summary, doc.topic, doc.category].some((text) =>
    text.toLowerCase().includes(query)
  );
}

// ── Component ────────────────────────────────────────────────────────

export default function DocumentsBrowser({ docs }) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const matches = docs.filter((doc) => matchesQuery(doc, normalizedQuery));
    return DOCUMENT_COLLECTIONS.map((collection) => {
      const members = matches.filter((doc) => getCollection(doc.type).id === collection.id);
      return {
        ...collection,
        docs:
          collection.id === "topic-guides"
            ? members.sort((a, b) => topicPosition(a) - topicPosition(b))
            : members,
      };
    }).filter((group) => group.docs.length > 0);
  }, [docs, query]);

  return (
    <div className="min-h-screen w-full" style={{ background: "var(--background)" }}>
      <section className="w-full border-b border-ppic-border bg-ppic-surface">
        <div className="page-content py-14 text-center">
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: 44,
              fontWeight: 400,
              lineHeight: 1.15,
              color: "var(--ppic-ink, #0d0d0d)",
            }}
          >
            Documents
          </h1>
          <p className="mx-auto mt-3 max-w-xl font-sans text-ppic-neutral-400">
            Explore explainers, project information, &amp; topic guides
          </p>
        </div>
      </section>

      <main className="page-content py-12">
        <div role="search" className="relative mb-10">
          <input
            aria-label="Search documents"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search documents"
            className="h-10 w-full rounded-lg border border-ppic-border bg-ppic-card pr-10 pl-3.5 font-sans text-sm text-ppic-neutral-600 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ppic-brand"
          />
          <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ppic-neutral-400" aria-hidden="true" />
        </div>

        <div className="grid gap-x-6 gap-y-12 lg:grid-cols-2">
          {groups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`${group.id}-heading`}
              className={HALF_WIDTH_GROUPS.has(group.id) ? "min-w-0" : "min-w-0 lg:col-span-2"}
            >
              <h2
                id={`${group.id}-heading`}
                className="mb-6 border-b border-foreground pb-3 font-serif text-2xl font-normal leading-tight"
              >
                {group.title}
              </h2>
              <div className={HALF_WIDTH_GROUPS.has(group.id) ? "grid gap-6" : "grid gap-6 lg:grid-cols-2"}>
                {group.docs.map((doc) => <DocumentCard key={doc.slug} doc={doc} />)}
              </div>
            </section>
          ))}
        </div>

        <div role="status">
          {groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ppic-border py-20 text-center font-sans text-ppic-neutral-400">
              No documents match your search.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
