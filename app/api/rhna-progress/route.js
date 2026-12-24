/**
 * /api/rhna-progress — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/rhna_progress";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { rhnaProgressAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, rhnaProgressAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "rhna-progress",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
