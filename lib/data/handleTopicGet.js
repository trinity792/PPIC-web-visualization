/**
 * handleTopicGet.js — the GET half of every topic API route.
 *
 * Charts use POST (see handleQuestionPost.js). GET serves the requests that are
 * not charts:
 *   ?view=locations&subset=<subset>  — names for the location picker
 *   ?view=preview                    — the table's first rows, row count, and years, for View Data
 *   ?view=csv[&years=2020,2021]      — the whole cleaned table as a CSV download
 *
 * The CSV is streamed. The larger tables exceed the response size a serverless
 * host such as Vercel allows (4.5 MB) unless they are sent in pieces.
 */

import { invalid, listParam } from "@/lib/data/apiParams";

const VIEWS = ["locations", "preview", "csv"];

/** Send pieces of text as they are asked for, so the whole file is never held at once. */
function streamText(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    pull(controller) {
      const { value, done } = chunks.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
  });
}

/**
 * @param {Request} request
 * @param {object} topic
 * @param {string} topic.id named in every error so a reader can tell where it failed
 * @param {string[]} topic.subsets valid `subset` values
 * @param {object} topic.queries from createTopicQueries
 */
export async function handleTopicGet(request, { id, subsets, queries }) {
  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view");
  const subset = searchParams.get("subset");
  const years = listParam(searchParams, "years")?.map(Number) ?? null;

  if (!VIEWS.includes(view)) {
    return invalid(
      `Invalid or missing 'view'. Expected one of: ${VIEWS.join(", ")}`,
      `${id} API: view validation`,
    );
  }
  if (view === "locations" && !subsets.includes(subset)) {
    return invalid(
      `Invalid or missing 'subset'. Expected one of: ${subsets.join(", ")}`,
      `${id} API: subset validation`,
    );
  }
  if (years && !years.every(Number.isInteger)) {
    return invalid(
      "Invalid 'years'. Expected calendar years separated by commas, such as 2020,2021.",
      `${id} API: years validation`,
    );
  }

  try {
    if (view === "locations") return Response.json(await queries.queryLocations({ subset }));
    if (view === "preview") return Response.json(await queries.queryPreview());
    return new Response(streamText(await queries.queryCsv({ years })), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${id}-original.csv"`,
      },
    });
  } catch (error) {
    return Response.json(
      { error: error.message, source: `${id} API: ${view} query` },
      { status: 500 },
    );
  }
}
