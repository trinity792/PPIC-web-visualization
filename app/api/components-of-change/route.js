/**
 * /api/components-of-change — POST answers chart questions; GET serves the location picker,
 * the table preview, and the CSV download (see lib/data/handleTopicGet.js).
 */

import { AVAILABLE_SUBSETS, topicQueries } from "@/lib/data/components_of_change";
import { handleTopicGet } from "@/lib/data/handleTopicGet";
import { handleQuestionPost } from "@/lib/data/visualization/handleQuestionPost";
import { componentsOfChangeAdapter } from "@/lib/data/visualization/moduleAdapters";

export async function POST(request) {
  return handleQuestionPost(request, componentsOfChangeAdapter);
}

export async function GET(request) {
  return handleTopicGet(request, {
    id: "components-of-change",
    subsets: AVAILABLE_SUBSETS,
    queries: topicQueries,
  });
}
