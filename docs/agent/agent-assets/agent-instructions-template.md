---
title: "Agent Instructions Template"
description: "Use when writing reusable instructions for an agent. Define the task, procedure, permissions, and completion checks."
Last Updated: "Dec 26th, 2026 01:52 PM"
---

Copy the YAML inside the fence to the start of the new document. Fill in the bracketed values, then copy the outline below. For a skill guide under `docs/agent/`, set `Content Type` to `Skill` and add a `name` field with the skill identifier.

```yaml
---
Topic: "[Subject]"
Content Type: agent instructions
pinned: false
description: "[State which task these instructions cover and when an agent should use them.]"
Date Published: "[Month DD, YYYY]"
Last Updated: "[MM/DD/YYYY - HH:MM AM/PM]"
Status: Draft
---
```

# [Task or Repository Name]

[State the goal and when these instructions apply. For a skill, also include the trigger in its frontmatter description. Keep repository-wide rules in the root `AGENTS.md`.]

---

## Procedure

1. [Identify the input and any project-specific prerequisite.]
2. [Describe the action and the expected output.]

---

## Boundaries

[State which actions the user has authorized, which need approval, and which are prohibited. Use the project's existing rules.]

---

## Check the Result

[Name the check and its success condition. State what to do if the check fails or a required input is missing.]
