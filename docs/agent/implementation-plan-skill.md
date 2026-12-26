---
name: implementation-plan-skill
description: "Use this skill to write a plan for another contributor to implement. It covers verified causes, work order, compatibility, and test cases."
Topic: Skill Guide
Content Type: Skill
pinned: false
Date Published: July 31, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Finalized
---

# Implementation Plan Skill

Use this workflow when the deliverable is a plan that another contributor can build from. It fits a set of related requests, changes across several files or layers, or a tests-first handoff. If the user asks for the implementation, follow that request.

---

## Establish the Facts

1. Read the files and tests that own the reported behavior. Trace each symptom to the code that can explain it. Check for an existing solution elsewhere in the project.
2. Identify choices that affect the result, such as removing a control or connecting it to a renderer. Ask the user about unresolved choices together. Recommend an option and record the decision and reason.
3. Group the work by shared cause, subject, decision, or interface. Give each group a letter and a title that states the behavior it will change. Aim for one branch and one review per group. Explain when a large group must land together.
4. List dependencies only when one group uses another group's output. State any sequencing risk near the workstream index.

---

## Write the Plan

Follow [[markdown-skill]] and the language conventions for the code under discussion. Save a standalone plan in `docs/plans/` with `Content Type: plan` and `Status: Proposal`. Change the status after the owner approves the plan and every open question has an answer. When adding a plan to an existing specification, put it below a single heading and identify where the shipped behavior ends and the proposed work begins.

Use the outline below once per plan. Repeat the workstream section for each group. Adjust heading levels when the plan is part of a specification.

```markdown
# [Change] Implementation Plan

> [!info] How to use this plan
> [Name the implementer, what exists today, and who writes the tests first.]

[Explain the reason for the change, its scope, and the decisions already made.]

| ID | Workstream | Issue it resolves | Depends on |
|---|---|---|---|
| A | [Behavior to change] | [Reported issue] | [Letter or none] |

---

## Workstream A - [Behavior to change]

[State the outcome.]

### Diagnosis

[Name the file and function. Give the evidence and its effect on the user.]

### Implementation

1. [Name the file and function, the change, and the behavior to preserve.]

### What this invalidates

[Name each document and section that will need an update. Omit this section if none change.]

### Tests

[Give the test file path. Say whether to create or extend it.]

| Test | What it verifies |
|---|---|
| [Case name] | [Input or condition and observable result] |
```

---

## Specify Evidence and Constraints

If a few lines prove a cause, quote the existing lines and explain their effect. Mark any remaining symptom as unconfirmed. Give a way to reproduce it, what to check after the confirmed fix, and which possible causes to investigate first.

Write implementation steps in work order. Name the file, function or section, the intended change, and why it is needed. Identify the default, reader of a new field, or compatibility constraint where relevant. State what must continue to work for stored data, saved links, and existing callers.

For an inventory of settings, routes, or fields, use one row per item. Show its owner, where it is available, what reads it, and which workstream changes it. If some keys have no reader, list them separately. Decide what to do with each before adding work to the plan.

---

## Specify and Check the Tests

End each workstream with one table per test file. Use real project paths and distinguish new files from existing ones.

- Name each case by its observable result. Give the expected value independently of the implementation, including for registries and configuration tables.
- For shared code, include a case for an existing path that must keep its behavior. Cover the boundary that caused the bug. For example, distinguish `null`, `undefined`, `""`, and `0` for a numeric setting. For an ordering bug, cover both orders.
- Identify any existing test whose expected result must change. Describe assertions in prose. Leave implementation code, test bodies, mocks, fixtures, and time estimates to the people doing that work.

Before handoff, check every reported issue against the index, each diagnosis against the code, each step against its constraint, and each workstream against its test table. Check that the plan records open questions, affected document sections, and the current edit time. Mark tasks complete only after verification.
