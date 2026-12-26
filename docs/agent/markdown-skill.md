---
name: markdown-skill
description: "Use this skill to write or edit Markdown under docs/. It covers publication, metadata, links, and formatting for Obsidian and the website."
Topic: Skill Guide
Content Type: Skill
pinned: false
Date Published: July 04, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Updating
---

# Markdown Skill

Use these rules for documents under `docs/`. For an edit, keep the author's meaning, existing filenames, and metadata that still applies. For a new document, choose its location, set its metadata, and write for the intended reader.

---

## Choose the Folder and Content Type

Choose the folder from the document's purpose. Use the document's purpose to select its content type within that folder.

| Folder | What goes in it | Content type |
|---|---|---|
| `docs/public/` | Pages for site visitors | `project overview` for the About page, `explainer` for other pages |
| `docs/public/topic-guides/` | One guide per topic, for researchers | `topic guide` |
| `docs/specifications/` | How the shared system works now | `specification` |
| `docs/specifications/topics/` | How each topic works now, for programmers | `specification` |
| `docs/plans/` | Proposed or approved work that is not finished | `plan` |
| `docs/explainers/` | Background reading for PPIC staff | `explainer` |
| `docs/references/` | Codebooks, design images, and the PPIC style guide | `codebook` for Markdown codebooks |
| `docs/agent/` | Instructions and skills for coding agents | `Skill` for skill guides and `agent instructions` for general instructions |
| `docs/archive/` | Finished or replaced documents | Keep the document's type and set `Status: Archive` |

The website publishes only `docs/public/`. It shows those pages on `/documents` and includes them in site search. Keep images for public documents under `docs/public/` too. If site readers need a fact from another folder, explain it in the public document. A wikilink to a document outside `docs/public/` appears as plain text on the site.

A plan starts in `docs/plans/` as a `Proposal` and stays there after approval. When the work is done, update the specification and move the plan to `docs/archive/`.

Use a descriptive filename in kebab-case, such as `building-permits-topic-guide.md`. Keep conventional instruction filenames such as `AGENTS.md`.

---

## Set the Frontmatter

Templates in `docs/agent/agent-assets/` have their own YAML fields: `title`, `description` (when to use the template), and `Last Updated` in `MMM Do, YYYY hh:mm A` format. Each template includes a fenced YAML block with the fields for the new document. Copy the YAML inside that fence, fill in its values, and place the outline after it.

Start each document with a YAML block. Use these field names and formats. Replace the example values with the document's own values.

```yaml
---
Topic: Housing
Content Type: topic guide
pinned: false
description: "Explains how site readers can interpret the building permits chart."
Date Published: June 30, 2026
Last Updated: 07/01/2026 - 10:17 AM
Status: Draft
---
```

- Set `Topic` to the subject. Use `tbd` if the subject has no category yet.
- Set `Content Type` to the value for the folder in the table above. Use the spelling and capitalization shown there. On the site, `project overview` appears under About, `topic guide` under Topic Guides, and `explainer` under Explainers.
- Use the Boolean `false` for `pinned` by default. Use `true` to place a public document at the top of its group. Topic guides follow the topic order on the home page.
- Quote `description`. Write one sentence that tells readers what the document covers.
- Keep the original `Date Published`. Set `Last Updated` to the edit time when the content changes. Keep the timestamp for formatting-only edits.

| Status | When to use it |
|---|---|
| `Proposal` | The plan needs the owner's review or has open questions. Use this status only for a `plan`. |
| `Draft` | The document has gaps or still needs review before readers can rely on it. |
| `Updating` | Readers can rely on the current content. More work is in progress. |
| `Finalized` | The document is complete and reviewed. |
| `Archive` | The document is historical or has a replacement. The website hides it. |

Describe a section-specific issue in a warning at that section. Keep the status field to one of the five values above.

---

## Write the Document

Choose one outline from `docs/agent/agent-assets/`. Replace its prompts with verified content and omit sections that do not apply.

| Task | Template | Content type and folder |
|---|---|---|
| Help a researcher select or interpret a topic on the site | [[topic-guide-template]] | `topic guide` in `docs/public/topic-guides/` |
| Document code that affects a topic or its consumers | [[topic-specification-template]] | `specification` in `docs/specifications/topics/` |
| Plan a migration or refactor | [[refactoring-plan-template]] | `plan` in `docs/plans/` |
| Write instructions for an agent | [[agent-instructions-template]] | `agent instructions` for general instructions or `Skill` for a reusable skill in `docs/agent/` |
| Explain a general task to a reader | [[reader-guide-template]] | `explainer` in `docs/explainers/`, or `docs/public/` for site visitors |
| Specify test cases | [[unit-test-plan-template]] | `plan` in `docs/plans/` |

For an implementation plan, also follow [[implementation-plan-skill]].

1. Put one H1 title immediately after the frontmatter. Choose a title that matches the filename. State the purpose and audience near the start.
2. Use H2 for major sections. Put a blank line around each heading and a `---` divider between H2 sections. Introduce each section before its first subsection. Use H3 and H4 in order. Give each subsection a heading so readers can link to it.
3. Use short sentences and active verbs. Name the person, file, or process that performs each action. Define unfamiliar terms on first use. Use the same term for the same thing throughout the document.
4. Use paragraphs for explanations, numbered steps for procedures, and tables to compare items with the same attributes. Use `- [ ]` for work to do and `- [x]` only for completed work. End full sentences with periods. Use the Oxford comma and standard hyphens for ranges or asides.
5. Put literal filenames, commands, functions, and column names in backticks. Give each fenced block a language tag. Use `text` for a directory tree.

---

## Format Links and Special Content

Use the syntax below when the content needs it. Public documents must work in both Obsidian and the website reader.

| Content | Syntax or rule |
|---|---|
| Document link | Use the filename without its extension, as in `[[topic-guide-template]]`. Use an alias for natural link text, as in `[[topic-guide-template\|the topic guide template]]`. Link on first mention in a section. |
| External link | Use descriptive text with a standard Markdown link, such as `[Agent Skills guidance](https://agentskills.io/skill-creation/best-practices)`. |
| Image | Use `![description](path)` or an Obsidian embed such as `![[image.png]]`. Check the file location against the document's audience. |
| Callout | Put `> [!warning] Title` on one line and the message on the next line, starting with `>`. Make the message understandable on its own. Keep callouts separate. Use a collapsible callout only for optional detail (`+` opens it and `-` closes it by default). |
| Math | Use `$...$` in a sentence. For a display equation, put `$$` on separate lines and leave blank lines around the block. Use `\\` between matrix rows and `\vert` or `\mid` for a vertical bar in a table. Escape a literal underscore in prose if Markdown treats it as emphasis. |
| SVG | Use a fenced block tagged `svg` to display trusted SVG on the website. The default width comes from `DOC_SVG_DEFAULT_SIZE` in `lib/constants.js`. Use a tag such as `svg-80` for 80% width. Prefer Markdown when it can express the content. |

Choose a callout type by purpose. Use `info` for audience, `note` for context, `tip` for advice, and `important` for a prerequisite. Use `warning` for a constraint and `danger` for possible breakage or data loss. Use `flag` for an action, `success` for a verified result, and `quote` for an attributed excerpt.

---

## Check the Result

1. Check the folder, content type, and status against the intended audience and publication state.
2. Check that the YAML parses, all required fields have values, and the two dates use their specified formats.
3. Check the title, heading order, and template fields. Replace each placeholder with verified content or remove the optional section.
4. Resolve each new link and image from the document. For a public document, confirm that readers can access each local target. Check any changed callout, table, equation, or SVG in the intended renderer when available.
5. Fix any issue and repeat the affected check. Report any check you could not complete.
