---
name: changelog-updater-skill
Topic: Skill Guide
Content Type: Skill
pinned: false
description: "Use this skill when asked to add or update an entry on the /logs Changelog tab for a commit."
Date Published: July 17, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Updating
---

# Changelog Entry

The Changelog tab on `/logs` lists commits selected in `data/changelog-overlay.json`. Git supplies the commit details. The overlay supplies the labels that readers see.

---

## Choose the Commit

Use `git log --oneline -10` to find the requested commit. Inspect its changes and copy its short hash exactly. If the work has no commit yet, explain that the builder needs one. Follow the root repository rules for staging and committing.

---

## Edit the Overlay

Add or update one key in `data/changelog-overlay.json`. Preserve other entries and keys that start with `__`. The example shows the shape of one entry.

```json
{
  "c80692e": {
    "title": "Updated the population pipeline",
    "area": "Backend scripts",
    "intensity": "high",
    "audited": false,
    "module": "Population & Housing",
    "description": "Describe the verified change and its effect on readers."
  }
}
```

| Field | How to fill it |
|---|---|
| `title` | Use one line. The builder uses the commit subject if omitted. |
| `description` | Write one or two sentences. The default is the commit body, then the subject. |
| `area` | Reuse an area from the overlay. These labels supply the filters. The default is `Uncategorized`. |
| `intensity` | Use `low` for documentation, cleanup, and small fixes. Use `high` for major features, refactors, or pipeline changes. Use `moderate` for changes between these cases. The default is `low`. |
| `audited` | Use `true` only when a person has verified the change. Otherwise use `false`. |
| `module` | Use the topic name for a topic-specific change. Otherwise use `null`. |

---

## Rebuild and Check

1. Run `node scripts/changelog/build-changelog.mjs` from the repository root. It generates `data/changelog.json`.
2. Check the builder's warnings and find the hash in the generated file. An unknown hash is skipped. An invalid intensity produces a warning even when the build succeeds.
3. Fix errors in the overlay and rebuild. Report the entry and both changed files. Leave them uncommitted unless the user asked for a commit.
