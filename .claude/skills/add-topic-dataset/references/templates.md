# Dataset Plans, Run Reports, and Handoffs

Use the section for the current checkpoint. Replace bracketed text with facts from the source, a run, or the researcher's decision. Identify missing evidence where a reader would expect a result.

---

## Dataset plan

At Checkpoint 1, show this plan in the conversation. Use the approved version to start the topic specification.

```markdown
## Plan for [topic]

[State the question this table answers.] Each row represents [place, period, and breakdown].

| Column | Meaning | Unit | Example from the source |
|---|---|---|---|
| [Exact column name] | [What it counts or identifies] | [Unit, if any] | [Value] |

**Coverage.** [Places, first and last period, release schedule, and known gaps.]
**Missing values.** [Explain each missing or suppressed marker and how it appears in the table.]
**Caveats.** [Explain definition changes, revisions, and limits on comparisons.]

| Source and publisher | Update method | What the researcher does each release |
|---|---|---|
| [Name] | [Class and how to find the release] | [Action, if any] |

### Example rows

[Insert five actual rows across places and periods. Use the planned column names.]

### Scope

[Record data only or data plus app, subject to confirmation after the data check.]

Do the column meanings, units, and caveats match your understanding of the data?
```

---

## Run report

At Checkpoint 2, use actual results. For a refresh, start with the new periods and revisions.

```markdown
## [Topic] results

[For a refresh, give the new periods, number of revised values, and largest changes with old and new values.]

[Give the row count, places by level, date range, and gaps. Name the source used, including any fallback and its cause.]

[Report the checks run, their results, warnings, and any checks skipped. For a new topic, report whether the second run preserved the file.]

### Sample

[Show five to eight actual rows with clear labels.]

### Source comparisons

| Place | Period | Column | Source value | Finished value | Result |
|---|---|---|---|---|---|
| [Place] | [Period] | [Measure] | [Observed] | [Observed] | [Match, discrepancy, or unverified with reason] |

[For a new topic, include at least five cells across places and periods. For a refresh, focus on new or revised values.]

Can you check two or three values you know well? [Identify cells and the source page.]
```

---

## Hand-off

At Checkpoint 4, name the review branch and explain that a developer will review the work. Get approval before committing, pushing, and opening the pull request.

### Save the work

Stage explicit paths for one group at a time. Check `git status` and the staged changes before each commit. Exclude unrelated work, raw downloads, archives, live logs, and build output. Use short, lowercase, past-tense commit subjects. Follow any applicable attribution instructions.

| Group | New topic | Refresh |
|---|---|---|
| Code and tests | Topic package, orchestrator, and their tests | Changed workers and their tests, if any |
| Data | Validated cleaned table | Changed source setting and validated table |
| Specification | Approved draft | Changed specification, if any |
| App | Approved integration, public topic guide, and tests | Include only if separately authorized |

Leave changelog curation to the developer after merge. Push the approved branch with `git push -u origin <branch>`. If access fails, keep the local commits and give the developer the branch name.

### Pull request

Use the title `<Display Name>: new topic` or `<Display Name>: <period> data refresh`. Fill in the reviewer's summary below. Include only applicable items.

```markdown
## Summary

[Change, requester role, and scope.]

## Sources

| Publisher and source | URL or discovery method | Class | Release schedule | Researcher action |
|---|---|---|---|---|
| [Source] | [Method] | [Class] | [Frequency] | [Action] |

[For a refresh, identify the exact link or file, origin, and date. Explain any change to manual release updates.]

## Data

[Give the table path, row count, coverage, row definition, and specification path. For a refresh, describe new periods and revisions.]

## Verification

| Check | Observed result or reason skipped |
|---|---|
| Topic tests, backend suite, and lint | [Commands, counts, failures, and warnings] |
| Live run and repeat run | [Observed changes to the table] |
| Manual and last-saved fallback | [Source selected in each case] |
| Source comparisons | [Insert comparison table] |
| Researcher review | [Values checked and response] |
| App checks, if included | [Tests, palette and settings checks, build, and local preview] |

## Decisions and open items

[Record researcher decisions and technical choices with their reasons. List warnings and unverified items.]

## Developer follow-up

[List applicable work: shared code, dependencies, project inventory and topic list, scheduling, later app integration, or specification review.]
```

### Message to the researcher

Give the review link, or the local branch name if review could not be opened. State what the table covers, who supplies the next release, and what the developer still needs to do. For a hand-delivered source, tell the researcher to return with the next link or file.
