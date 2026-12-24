/**
 * /api/zillow-affordability — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/zillow_affordability";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { zillowAffordabilityAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, zillowAffordabilityAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "zillow-affordability",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
