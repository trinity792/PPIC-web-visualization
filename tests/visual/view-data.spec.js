/** View Data on a real topic page: a quick preview of the largest table, and a download of all of it. */
import { expect, test } from "@playwright/test";

test("previews the projections table and links to the full CSV", async ({ page, request }) => {
  await page.goto("/demographic-projections");
  await page.getByRole("button", { name: "View Data", exact: true }).click();
  await expect(page.getByText(/Showing the first 1,000 of [\d,]+ rows/)).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Population" })).toBeVisible();

  const href = await page.getByRole("link", { name: /download all rows/i }).getAttribute("href");
  const response = await request.get(`${href}&years=2030`);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect((await response.text()).split("\r\n")[1]).toContain(",2030,");
});
