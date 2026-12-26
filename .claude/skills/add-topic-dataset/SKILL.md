---
name: add-topic-dataset
description: "Use this skill when a researcher wants to add a dataset to the project or refresh an existing topic from a new release, link, or file."
---

# Add or Refresh a Topic Dataset

Use this workflow with a researcher who knows the source data. Do the technical work. Ask the researcher to decide what values mean, what the table should cover, and whether to include the topic in the app. Explain early that a developer reviews the work on a separate branch before it reaches the live site.

Check `scripts/orchestrators/*_pipeline.py` to see whether the topic already exists. Use **Mode A** for a new topic and **Mode B** for a new release of an existing topic. Resolve paths in this file from the repository root, except `references/`, which is beside this file.

---

## Work with the Researcher

Read the source and code before asking a question. Ask about one data decision at a time. Give a recommendation and its reason. For example, ask whether a permit counts buildings or homes. Choose the column type from that answer.

Give a short update at each milestone. Show samples of five to ten rows with clear column labels. On a failure, explain what happened, whether saved data changed, and the next step. Give commands, traces, and file paths only when requested or needed for handoff. Record setup and sign-in problems for a developer.

Define a technical term the first time the researcher needs it. A pipeline downloads, cleans, checks, and saves data. Its orchestrator runs those steps in order. Validation checks the data before saving it. A fallback uses a supplied file or the last good table when the source fails.

---

## Prepare for Either Mode

1. Read the root `AGENTS.md` and the Data Pipeline Architecture and Extending the Project sections of `docs/specifications/projectSpec.md`.
2. Check `git status`. If the working copy has someone else's unsaved changes, stop and report them for developer review. From a clean copy, run `git switch main` and `git pull` before creating the topic branch.
3. Check the environment with `web-viz-venv/bin/python -m pytest -q`. Report setup failures to a developer. Follow the repository approval rules for dependencies and shared configuration.
4. Keep code changes within the approved topic scope. Record shared pipeline changes, changes to other topics, or new dependencies for developer review. Keep raw downloads, archives, and live logs out of commits. Only the validated pipeline may write the finished table. Routine runs may only read historical seed files.

---

## Mode A - Add a Topic

Complete each checkpoint before starting the work that depends on it.

### Stage 1 - Agree on scope

Identify the publisher, source links or files, questions the researcher wants to answer, places, time periods, release schedule, and revisions. Ask for a chart or table that illustrates the goal. Record suppression rules, definition changes, and breaks in the series.

Ask whether the researcher wants the cleaned table alone or also wants a topic in the chart editor. Explain that app integration requires another decision after they check the data. Create the branch with `git switch -c topic/<topic-slug>`.

### Stage 2 - Inspect the sources

Download each source into `data/data-raw/<topic-slug>/`. Keep inspection scripts outside the download folder. Use Python's `-I` option to read untrusted downloads. Inspect sheets, headers, footnotes, units, geography codes, dates, and missing values. Use `references/link-stability.md` to test how each source can be found next release.

Stop and report a source for developer review if it requires a login, payment, or API key, restricts redistribution or reuse, or contains identifiable personal information.

### Checkpoint 1 - Approve the dataset plan

Use the dataset plan in `references/templates.md`. Define one row, every column and unit, geographic and time coverage, missing values, update method, and caveats. Show five rows from the actual download. Revise the plan until the researcher approves it.

Save the approved plan at `docs/specifications/topics/<topic-slug>-topic-specification.md` with `Content Type: specification` and `Status: Draft`. Follow `docs/agent/markdown-skill.md`. Use the programmer outline in `docs/agent/agent-assets/topic-specification-template.md`.

### Stages 3 and 4 - Build and verify the pipeline

Follow `references/pipeline-build.md`. Extend the specification with the technical contract, write tests from it, then implement the five phases.

1. Run the full pipeline against the live sources. Run it again with the same data. Verify that it reports no new data and preserves the saved file's bytes and modification time.
2. Exercise both fallback paths. Check that a manual file goes through validation and that a failed download with no manual file returns the last validated table.
3. Compare at least five cells across places and periods with the source. Report each result and any value you could not verify.
4. Run the topic tests, the full backend suite, and the linter. Investigate failures and repeat the affected checks. Preserve validation rules when a source fails them.

### Checkpoint 2 - Check the numbers

Use the run report in `references/templates.md`. Show the row count, coverage, sample, fallback use, and source comparisons. Ask the researcher to check two or three values. Resolve discrepancies and repeat verification before proceeding.

### Checkpoint 3 and Stage 5 - Decide whether to add the app

For a data-only request, go to handoff. For data plus app, confirm that the researcher still wants the topic in the chart editor. Proceed only after approval. Otherwise hand off the data work.

Follow `references/app-wiring.md`. Start the local site and give the researcher the link. Have them check labels, places, dates, and values. Fix reported issues and repeat the affected checks.

---

## Mode B - Refresh a Topic

Use the preparation steps above. Create a branch with `git switch -c data/<topic-slug>-<YYYY-MM-DD>`.

1. Read the topic specification in `docs/specifications/topics/`. Read the orchestrator, source settings, manual-file path, and acquisition code. Use `references/link-stability.md` to identify the update method.
2. For a link, download to the topic's raw folder and confirm the publisher, dataset, layout, and release period. For a hand-delivered link, record the URL and date in the source settings. If automatic discovery broke, repair and test discovery. For a supplied file, use the configured manual path and record its source and date. Apply the same source access and privacy checks as in Stage 2.
3. Run the pipeline and topic tests. Report new periods and changes to older values, including large revisions. If the source matches the saved release, report that and check whether the researcher has a newer one.
4. If the layout changed, identify the change and add a test for any cleaning fix. Retain the data checks. Flag code changes in the handoff.
5. Use Checkpoint 2 for the new or revised periods, then complete Checkpoint 4.

---

## Checkpoint 4 and Stage 6 - Hand Off for Review

Ask for approval before committing, pushing, or opening the pull request. Follow the handoff section in `references/templates.md`. Group commits by scope and stage only the named paths. End at the review request. Keep `main` and the live site unchanged.

Use the available GitHub integration to open the pull request. If it is unavailable or access fails, give the researcher the local branch name and the step a developer must complete. Do not merge, force-push, or delete branches.

Summarize what the researcher now has, who supplies future releases, and any warnings, unverified facts, or pending developer work.
