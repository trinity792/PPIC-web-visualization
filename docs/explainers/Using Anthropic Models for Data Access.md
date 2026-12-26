---
Topic: AI
Content Type: explainer
pinned: false
description: "Shows researchers how to set up Claude for repeated data collection so that every value can be checked: project instructions, a skill, checks by script, and human review."
Date Published: August 25, 2026
Last Updated: 12/26/2026 - 01:25 PM
Footnote: Research, outline, and original draft written by Trinity Jones. Edited by GPT 5.6 Sol, then revised by Claude Opus 5.6 to follow the Agent Skills best practices.
Status: Updating
---

# Using Anthropic Models for Data Access

Claude can check web pages, collect values, and report what changed. It can also make mistakes that look correct. This guide shows how to set up repeated data collection so that you can check every result.

The example is a weekly check of deadlines and eligibility rules on eight state grant program pages.

---

## What Can Go Wrong

| Problem | What reduces it |
|---|---|
| Claude reports a value that is not on the page | Require a quote and a link for every value. Compare the quote with the saved page by script. |
| Claude does the task differently each time | Write the steps in a skill, and use a script for steps that must not vary. |
| A page changes its layout, and the wrong value is collected | Tell Claude to stop and report the change. Check values against an expected format. |
| Claude cannot open a page and uses an old value | Record the time of each download. Require "not available" instead of a guess. |
| Nobody can tell what was checked | Write a record of every run. |

None of these removes the need for a person to check important values against the source.

---

## How the Pieces Fit Together

| Piece | What it holds | When Claude reads it |
|---|---|---|
| `AGENTS.md` | Rules for the whole project: the goal, the limits, and what needs approval | At the start of every session |
| `CLAUDE.md` | One line that loads `AGENTS.md`, and anything only Claude needs | At the start of every session |
| A skill | Steps for one type of task | When the task matches the skill's description |
| A script | Work that must be the same every time, such as downloading and comparing | When the skill says to run it |
| A changelog | What was checked, found, and changed | Written during every run |

A **skill** is a folder with a file named `SKILL.md`. In Claude Code, put it in `.claude/skills/`:

```text
grant-monitor/
├── AGENTS.md
├── CLAUDE.md
├── sources.csv
├── snapshots/
├── changelogs/
├── tests/
└── .claude/skills/grant-check/
    ├── SKILL.md
    ├── scripts/check_sources.py
    ├── scripts/validate_findings.py
    └── assets/changelog-template.md
```

---

## Write a Good Skill

These rules come from the [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices). Read that page before you write your first skill.

1. **Start from a real task.** Do the task with Claude once. Write down the steps that worked and every correction you made. A skill that Claude writes from general knowledge is usually too vague.
2. **Include only what Claude would get wrong without it.** Leave out general advice. Keep facts about your sources, files, and rules.
3. **Cover one task.** A skill that does too much is used at the wrong time.
4. **Give one default method.** Name another only for a case where the default fails.
5. **Be exact where a mistake is costly.** Give the exact command for a step that must not vary. Explain the goal for a step that needs judgment.
6. **List the traps.** Add a "Gotchas" section with facts that Claude cannot guess. When you correct Claude, add the correction there.
7. **Show the output format.** A template works better than a description.
8. **Add a check that must pass.** Claude does the work, runs the check, corrects problems, and repeats until it passes.
9. **Keep it short.** The advice is fewer than 500 lines and 5,000 tokens. Move long material to other files, and say when to read each one.

The description at the top of the file decides when Claude uses the skill. Say what the skill does and when to use it, in the words you would use to ask for the task.

---

## Example Skill

Save this as `.claude/skills/grant-check/SKILL.md`:

```markdown
---
name: grant-check
description: Checks state grant program pages for changes to deadlines and eligibility rules, and records the results. Use when asked to check grant programs, run the weekly check, or look for deadline changes.
---

# Grant program check

Copy this list and mark each step when it is done:

- [ ] 1. Create the changelog from `.claude/skills/grant-check/assets/changelog-template.md`. Save it as `changelogs/YYYY-MM-DD-grant-check.md`.
- [ ] 2. Run `python .claude/skills/grant-check/scripts/check_sources.py`. It downloads each page and lists the differences from the last snapshot.
- [ ] 3. For each difference, open the saved page. Copy the exact words that show the new value.
- [ ] 4. Write each finding in the changelog, with the link and download time.
- [ ] 5. Run `python .claude/skills/grant-check/scripts/validate_findings.py`. If it reports a problem, correct the finding and run it again. Continue only when it passes. Write the result under "Checks".
- [ ] 6. List every value that a person must confirm. Do not edit `sources.csv` until they do.

## Gotchas

- The housing department posts new deadlines in a banner. The table below it can be out of date. Use the banner, and report the conflict.
- "Open until funds are exhausted" is a valid deadline. Do not replace it with a date.
- A page that asks for a login returns a normal response. If the program name is not on the page, report the page as not available.

## If a value is missing or unclear

Write `not available` and give the reason. Never estimate a value or copy it from the last snapshot.

If a page has a new layout, stop and report it.
```

The two scripts are short programs that you or Claude write and test once:

- **`check_sources.py`** downloads the pages, saves them, and compares them with the last snapshot.
- **`validate_findings.py`** confirms that each "Before" quote is in the last snapshot and each "Now" quote is in the new one. It also confirms that each finding has a link and time, and that each deadline is a real date or an allowed phrase, such as "Open until funds are exhausted."

`sources.csv` lists each program, its link, and the fields to check. The first run has no earlier snapshot to compare with, so it only saves the pages. Check those values by hand.

A matching quote shows that the words are on the page. It does not show that they belong to the right program or are current.

### Changelog template

Save this as `.claude/skills/grant-check/assets/changelog-template.md`:

```markdown
# [Date] Grant program check

## Scope

[Programs and fields checked]

## Findings

### [Program name]

- **Before:** "[exact words from the last snapshot]"
- **Now:** "[exact words from the page]"
- **Source:** [link], downloaded [date and time]
- **Confirmed by a person:** no

## No change

[Programs with no difference]

## Not available

[Programs that could not be checked, and why]

## Checks

- **Model:** [name]
- **Result of `validate_findings.py`:** [passed or failed]
```

A finished entry looks like this:

```markdown
### Multifamily Housing Program

- **Before:** "Applications due September 30, 2026"
- **Now:** "Applications due October 15, 2026"
- **Source:** [program page link], downloaded August 25, 2026, 9:04 AM
- **Confirmed by a person:** yes, program officer
```

---

## Example Project Instructions

Save this as `AGENTS.md`. Other AI tools can read it too.

```markdown
# AGENTS.md

## Goal

Check the state grant programs in `sources.csv` for changes to deadlines and eligibility rules. Every reported value must have a quote, a link, and a download time.

## Commands

- `python -m pytest`: test the scripts

## Always

- Report a page that cannot be opened or has a new layout.
- Keep the previous snapshot when you save a new one.

## Ask first

- Add or remove a program.
- Change what counts as a change.
- Edit `sources.csv`.

## Never

- Collect data behind a login or paywall without permission.
- Save personal information, such as contact names and email addresses.
- Report a value that you could not find on the page.
```

Save this as `CLAUDE.md`. The `@` tells Claude Code to load the other file:

```markdown
@AGENTS.md
```

Keep steps for one task in a skill, not here. Claude reads these files in every session, so long files leave less room for the work.

---

## Test Before You Rely on It

1. **Choose pages with known answers.** Include one with a change, one without, and one that cannot be opened.
2. **Run the skill in a new session.** An old session may remember your corrections.
3. **Compare every value with the source yourself.** Count the values that are wrong, missing, or invented.
4. **Read the steps Claude took,** not only the result. Repeated attempts often mean that an instruction is unclear.
5. **Correct the skill and run it again.** Add new traps to "Gotchas."

Repeat the test when you change the skill, the model, or the sources. [Evaluating skill output quality](https://agentskills.io/skill-creation/evaluating-skills) explains how to do this in more detail.

### What a person must still check

- Every value that will be published or used in a decision.
- Every finding that Claude marked as unclear.
- A few "no change" results in each run. A missed change does not appear in the findings.

A second model can find mistakes, but it does not replace a check against the source.

---

## Choose a Product and Model

| Product | Use it for |
|---|---|
| Claude Code | Repeated checks with scripts and files. This guide assumes it. |
| Claude Cowork | Research and reports with several steps, when you do not maintain code. It does not read a project's `CLAUDE.md`, so put the rules in its project instructions. |
| Claude.ai chat | One question, or a draft |

| Model type | Use it for |
|---|---|
| Sonnet | Routine checks with clear steps |
| Opus | Writing or changing the skill, unfamiliar pages, and unclear results |

Record the model name in the changelog. A new model can behave differently with the same instructions.

> [!note] These details change often
> Check Anthropic's documentation for current products, and [Anthropic's system cards](https://www.anthropic.com/system-cards) for what is known about each model's reliability.

Before you use confidential data, confirm that PPIC's rules and the product's data settings allow it.
