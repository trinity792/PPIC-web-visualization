# AGENTS.md

Instructions for every coding agent and contributor. Codex and Antigravity read this file directly; Claude Code reads it through `CLAUDE.md`.

## Goal

This repository holds PPIC's data pipelines and the Next.js site that charts their output. It replaced the Jupyter (V1) and partial Shiny (V2) tools. Seven topics feed the site: Population and Housing, Components of Change, Demographic Projections, Housing Stress, Building Permits, RHNA Progress, and Zillow Housing Affordability.

Three qualities matter in every change:

- **A new topic is cheap to add.** Topic code supplies configuration and source-specific rules. Everything else is shared.
- **Failures are visible.** When a pipeline cannot recover, the app shows a message that names the error source.
- **Non-developers and future contributors can follow it.**

## Tech stack

- **Frontend:** Next.js 16, React 19, Tailwind CSS 4. visx (`@visx/*`, pinned) draws every chart except the choropleth and symbol maps, which use Plotly.js.
- **Pipelines:** Python 3.12 and pandas, in the `web-viz-venv` environment
- **Tests:** Vitest and Playwright (frontend), pytest (pipelines)

## Commands

Run these from the project root.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Frontend unit tests |
| `npm run lint` | JavaScript lint |
| `npm run test:visual` | Browser tests, including the approved chart pictures (needs a Mac to compare pictures) |
| `npm run review:charts` | Rebuild `tests/visual/review.html`, the page for reviewing chart pictures |
| `npm run build` | Production build |
| `npm run check:palette && npm run check:settings` | Confirm the generated palette CSS and settings reference are current |
| `web-viz-venv/bin/python -m pytest` | Pipeline tests |
| `web-viz-venv/bin/python -m ruff check scripts lib` | Python lint |

A change is done when the tests for the code it touches pass. Report any check you skipped or that failed.

## Working rules

- Make the smallest change that solves the task, and match the surrounding code.
- Search for an existing utility, component, or pattern before writing one. Extend shared code instead of copying it.
- When asked for a review, report findings without rewriting the code.
- After changing anything that can affect how a chart is drawn, run `npm run test:visual`. Re-record a picture only when the task was meant to change that chart's look, and have the user review the change on `tests/visual/review.html` first. Any other mismatch is a bug in your change.
- Do not invent requirements, APIs, or test results. Say when a conclusion is uncertain.
- When a choice would change the result and the request does not settle it, recommend one option and ask. Otherwise pick the conventional option and mention it.

## Boundaries

**No approval needed:** reading or searching the repository, running tests, checks, and npm scripts, and making edits the task calls for, across as many files as it needs.

**Ask first:**

- Destructive or irreversible actions, including deleting files the task did not name
- New npm or pip dependencies
- Changes to `lib/config.py` or `lib/pophousing_config.py`
- Changes to data schemas or output file formats
- Restructuring folders under `scripts/` or `lib/`
- Staging, committing, or pushing, unless the task includes it
- Work beyond the original request

**Never:**

- Commit raw downloads (`data/data-raw/`), archives (`data/archive/`), or live run logs
- Hand-edit the cleaned CSVs in `data/data-cleaned/`. They are committed because the app reads them, but only a validated pipeline run may change them.
- Rewrite working pipeline logic without being asked to
- Silence warnings with a blanket `warnings.filterwarnings("ignore")`

## Sources of truth

| For | Owner |
|---|---|
| Shared paths and HTTP defaults | `lib/config.py` |
| Population and Housing regions, geographic levels, and columns | `lib/pophousing_config.py` |
| Every other topic's Python configuration | `scripts/<topic>/config/` |
| Fields, measures, and subsets the app shows | `lib/visualization/moduleSchemas/` |
| Colors, fonts, spacing, and other design tokens | `lib/constants.js` |

Import design tokens; never hard-code them in a component. Add a missing token to `lib/constants.js` first.

## When to read what

Read a document when its row applies, not at the start of every session.

| When you are | Read |
|---|---|
| Writing or changing a `.py` file | `docs/agent/python-skill.md` |
| Writing or changing frontend code | `docs/agent/frontend-skill.md` |
| Writing or changing a `.md` file | `docs/agent/markdown-skill.md` |
| Planning work for someone else to build | `docs/agent/implementation-plan-skill.md` |
| Adding a Changelog entry for `/logs` | `docs/agent/changelog-updater-skill.md` |
| Adding a topic, or refreshing one from a new release | `.claude/skills/add-topic-dataset/SKILL.md` |
| Changing how the shared system fits together | The relevant section of `docs/specifications/projectSpec.md` |
| Changing one topic's pipeline | Its `*-topic-specification.md` in `docs/specifications/topics/`. Update its public guide in `docs/public/topic-guides/` too if a measure's meaning or coverage changes. |
| Adding a document, or deciding whether one belongs on the website | "Choose the Folder and Content Type" in `docs/agent/markdown-skill.md` |
| Checking how V1 or V2 behaved | `docs/archive/previous_tool_analysis.md` |

The same instructions are available as skills in `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex and Gemini CLI). Those files only point here and to `docs/agent/`, so edit the originals.
