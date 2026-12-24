/**
 * /api/pophousing — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/pop_housing";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { pophousingAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, pophousingAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "pophousing",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
