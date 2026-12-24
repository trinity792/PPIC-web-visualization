/* global process */

/**
 * build-chart-review.mjs — writes tests/visual/review.html, one page with every
 * approved chart picture and a chart-type filter.
 *
 * Playwright runs it after every browser-test run. When a picture did not match, the
 * page shows the approved, new, and difference pictures first. Open the file in any
 * browser; it needs no server.
 *
 * Data sources:
 *   - tests/visual/chartPictures.js and tests/visual/__screenshots__/
 *   - test-results/, where Playwright leaves the pictures that did not match
 *
 * Usage:
 *   npm run review:charts
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { COLORS } from "../lib/constants.js";
import { CHART_PICTURES } from "../tests/visual/chartPictures.js";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SCRIPT_PATH), "..");
const PAGE_DIRECTORY = path.join(ROOT, "tests/visual");
const PAGE_PATH = path.join(PAGE_DIRECTORY, "review.html");

/** PNG file name → its path relative to the page, for every PNG under a folder. */
function findPictures(directory) {
  if (!fs.existsSync(directory)) return new Map();
  return new Map(
    fs
      .readdirSync(directory, { recursive: true })
      .filter((file) => file.endsWith(".png"))
      .map((file) => [
        path.basename(file),
        path.relative(PAGE_DIRECTORY, path.join(directory, file)).split(path.sep).join("/"),
      ]),
  );
}

/** Pair each listed picture with its files. `approved` maps file names to paths; so does `results`. */
export function reviewItems(pictures, approved, results) {
  return pictures
    .map(({ group, file, name }) => {
      const id = path.basename(file, ".png");
      const recorded = [...approved.keys()].find((key) => key.startsWith(`${id}-chromium-`));
      const next = results.get(`${id}-actual.png`);
      const difference = results.get(`${id}-diff.png`);
      const changed = Boolean(recorded && next && difference);
      return {
        id,
        group,
        name,
        changed,
        // Playwright compares nothing the first time it records a picture.
        added: Boolean(recorded && next && !difference),
        pictures: [
          { label: "Approved", src: approved.get(recorded) },
          ...(changed
            ? [
                { label: "New", src: next },
                { label: "Difference", src: difference },
              ]
            : []),
        ].filter((picture) => picture.src),
      };
    })
    .sort((a, b) => b.changed - a.changed || b.added - a.added);
}

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

function renderItem({ id, group, name, changed, added, pictures }) {
  const badge = changed ? " <mark>Changed</mark>" : added ? " <mark>New picture</mark>" : "";
  const images = pictures.map(
    ({ label, src }) =>
      `<a href="${escape(src)}" target="_blank">${changed ? `<span>${label}</span>` : ""}<img src="${escape(src)}" alt="${escape(`${label}: ${id}`)}"></a>`,
  );
  return `<figure data-group="${escape(group)}"${changed ? ' class="changed"' : ""}>
  <figcaption><strong>${escape(id)}</strong> ${escape(name)}${badge}</figcaption>
  <div>${images.join("") || "<p>No approved picture yet. Run npm run test:visual to record one.</p>"}</div>
</figure>`;
}

function renderFilter(items) {
  const groups = ["All", ...new Set(CHART_PICTURES.map((picture) => picture.group))];
  return groups
    .map((group) => {
      const count = group === "All" ? items.length : items.filter((item) => item.group === group).length;
      return `<label><input type="radio" name="group" value="${escape(group)}"${group === "All" ? " checked" : ""}>${escape(group)} <small>${count}</small></label>`;
    })
    .join("");
}

export function renderPage(items) {
  const changed = items.filter((item) => item.changed).length;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Chart review</title>
<style>
  body { margin: 0; padding: 24px; background: ${COLORS.chartSourceBox}; color: ${COLORS.gray7}; font: 15px/1.4 system-ui, sans-serif; }
  h1 { margin: 0 0 4px; font-size: 24px; }
  header p { margin: 0 0 16px; }
  fieldset { position: sticky; top: 12px; z-index: 1; display: flex; width: fit-content; min-width: 0; max-width: 100%; box-sizing: border-box; overflow-x: auto; margin: 0 0 20px; padding: 4px; border: 0; border-radius: 999px; background: ${COLORS.white}; box-shadow: 0 1px 6px rgb(0 0 0 / 20%); }
  fieldset label { position: relative; z-index: 1; padding: 6px 16px; border-radius: 999px; white-space: nowrap; cursor: pointer; transition: color 0.2s; }
  fieldset label:has(:checked) { color: ${COLORS.white}; font-weight: 600; }
  fieldset label:has(:focus-visible) { outline: 2px solid ${COLORS.gray7}; }
  fieldset input { position: absolute; opacity: 0; }
  #thumb { position: absolute; top: 4px; bottom: 4px; left: 0; border-radius: 999px; background: ${COLORS.officialOrange}; transition: transform 0.2s, width 0.2s; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 560px), 1fr)); gap: 16px; align-items: start; }
  figure { margin: 0; padding: 12px; border-radius: 8px; background: ${COLORS.white}; }
  figure[hidden] { display: none; }
  figure.changed { grid-column: 1 / -1; outline: 3px solid ${COLORS.officialOrange}; }
  figure > div { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 12px; margin-top: 8px; }
  figure a { color: inherit; }
  img { display: block; max-width: 100%; }
  mark { padding: 2px 8px; border-radius: 999px; background: ${COLORS.officialOrange}; color: ${COLORS.white}; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
<header>
  <h1>Chart review</h1>
  <p>${changed ? `${changed} changed ${changed === 1 ? "picture is" : "pictures are"} shown first.` : "Every approved chart picture."} The charts use sample data, not PPIC figures. Click a picture to see it at full size.</p>
</header>
<fieldset aria-label="Chart type"><span id="thumb"></span>${renderFilter(items)}</fieldset>
<main>
${items.map(renderItem).join("\n")}
</main>
<script>
  const thumb = document.getElementById("thumb");
  function show() {
    const picked = document.querySelector("input:checked");
    const pill = picked.parentElement;
    thumb.style.width = pill.offsetWidth + "px";
    thumb.style.transform = "translateX(" + pill.offsetLeft + "px)";
    for (const figure of document.querySelectorAll("figure")) {
      figure.hidden = picked.value !== "All" && figure.dataset.group !== picked.value;
    }
  }
  document.querySelector("fieldset").addEventListener("change", show);
  addEventListener("resize", show);
  show();
</script>
</html>
`;
}

export default function buildChartReview() {
  const items = reviewItems(
    CHART_PICTURES,
    findPictures(path.join(PAGE_DIRECTORY, "__screenshots__")),
    findPictures(path.join(ROOT, "test-results")),
  );
  fs.writeFileSync(PAGE_PATH, renderPage(items));
  console.log(`\nChart review page: ${PAGE_PATH}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH) buildChartReview();
