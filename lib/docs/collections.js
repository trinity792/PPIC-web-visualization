/**
 * collections.js — the groups shown on /documents, in page order.
 *
 * A document joins a group through its Content Type. A type no group claims
 * falls into the last group, so a public document is never silently missing.
 */
export const DOCUMENT_COLLECTIONS = Object.freeze([
  Object.freeze({ id: "about", title: "About", types: Object.freeze(["project overview"]) }),
  Object.freeze({ id: "explainers", title: "Explainers", types: Object.freeze(["explainer"]) }),
  Object.freeze({ id: "topic-guides", title: "Topic Guides", types: Object.freeze(["topic guide"]) }),
  Object.freeze({ id: "other", title: "Other Documents", types: Object.freeze([]) }),
]);

/** The group a Content Type belongs to. */
export function getCollection(type) {
  const normalized = String(type || "").trim().toLowerCase();
  return (
    DOCUMENT_COLLECTIONS.find((collection) => collection.types.includes(normalized)) ||
    DOCUMENT_COLLECTIONS[DOCUMENT_COLLECTIONS.length - 1]
  );
}
