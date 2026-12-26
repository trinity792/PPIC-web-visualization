# Find the Next Release

Use this reference during source inspection or when a refresh link changes. Classify each source separately. Record the evidence for the class and what the researcher must do for each release.

---

## Identify the update method

| Class | Evidence | Researcher action |
|---|---|---|
| Fixed | The same URL returns the latest release. | None. |
| Predictable | A date or version determines the URL. Test a previous period as well as the current one. Building Permits uses `cbsamonthly_{yyyymm}.xls`. | None. |
| Findable | A stable catalog or publisher page lists the current file. RHNA Progress uses a CKAN catalog. | None while discovery works. |
| Hand-delivered | A public source has no reliable automatic download method, or the publisher supplies a file directly. | Supply the new link or file. |

Apply the source access and privacy limits in Stage 2 before choosing a method. Ask the researcher about past releases when the source leaves the pattern unclear.

1. Check for a catalog API. Examples include CKAN's `/api/3/action/package_show?id=<dataset>`, Socrata's `/api/views/<id>` and `/resource/<id>.csv`, ArcGIS Hub item IDs, and Census data APIs.
2. Check for a permanent latest-release URL.
3. Test a dated URL pattern with a bounded lookback, as Building Permits does with `max_month_lookback`. On a missing release, try the prior period. Retry network errors according to the HTTP settings and report failure if retries end.
4. Check the publisher page for a current download link. Match the dataset name and expected variations in year, case, hyphens, or underscores. Verify the downloaded headers to reject a different dataset.
5. If none works reliably, record a hand-delivered source. Tell the researcher which sources can update automatically and which need their help.

Check the earliest requested period. If the publisher removes old releases, document the available window. Use the historical seed procedure in `pipeline-build.md` for older data.

---

## Implement recovery

Try the live source first, then the manual file from the topic's `paths.py`, then the last saved table. Clean and validate the manual file. Return the last saved table as stored. Record `source_failed` and `source_used_manual` so the run log identifies recovery.

For a hand-delivered link, store `current_url` and `current_url_recorded` together in `scripts/<topic>/config/sources.py`. Add a comment pointing to the refresh workflow. A matching release is a normal no-change result. If the link expires, report that the topic needs a new link and use the fallback.

For a topic with mixed sources, preserve the last good values for a hand-delivered source while refreshing the other sources. Show the source and data period so readers can tell which values are current.

---

## Document and repair discovery

Include each source's class and researcher action in the dataset plan, topic specification, and pull request. In the specification, record the URL or method, schedule, and available history. Include an “Updating this topic” section for hand-delivered sources.

For an existing topic, inspect its source settings and acquisition code. If a predictable or findable source stops working, use the supplied link to identify the change. Repair discovery, test the new filename or page structure, and describe the fix in the pull request. Switch to hand-delivered only if discovery cannot be repaired. Explain the new release procedure to the researcher and update the specification and pull request.
