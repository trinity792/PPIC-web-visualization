/**
 * /api/building-permits — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/building_permits";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { buildingPermitsAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, buildingPermitsAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "building-permits",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
