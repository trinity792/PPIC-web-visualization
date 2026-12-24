/**
 * /api/projections — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/demographic_projections";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { projectionsAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, projectionsAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "projections",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
