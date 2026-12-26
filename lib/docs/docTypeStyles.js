/**
 * docTypeStyles.js — presentation map from a document's Content Type to its
 * card icon tile colors.
 *
 * Only Content Types used in docs/public/ need an entry; any other type gets the
 * fallback tile. Icons are lucide-react component names resolved by DocumentCard.
 *
 * Data sources:
 *   - Content Type strings from lib/docs/documents.js
 *
 * Usage:
 *   import { docTypeStyle } from "@/lib/docs/docTypeStyles";
 *   const { icon, fg, bg } = docTypeStyle(doc.type);
 */

import { DOCUMENT_THUMBNAIL_COLORS } from "@/lib/constants";

// Icon values are lucide-react export names (see DocumentCard's icon registry).
const STYLES = {
  "project overview": {
    icon: "ScrollText",
    ...DOCUMENT_THUMBNAIL_COLORS.mutedOrange,
  },
  "topic guide": {
    icon: "BookOpen",
    ...DOCUMENT_THUMBNAIL_COLORS.mutedBlue2,
  },
  explainer: {
    icon: "MessageSquareText",
    ...DOCUMENT_THUMBNAIL_COLORS.mutedBlue,
  },
};

const DEFAULT_STYLE = {
  icon: "FileText",
  ...DOCUMENT_THUMBNAIL_COLORS.fallback,
};

/** Resolve the icon + colors for a Content Type, with a safe fallback. */
export function docTypeStyle(type) {
  return STYLES[type?.toLowerCase?.()] || DEFAULT_STYLE;
}
