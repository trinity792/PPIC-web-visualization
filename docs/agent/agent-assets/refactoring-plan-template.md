---
title: "Refactoring Plan Template"
description: "Use when planning a topic migration or refactor. Record the current pipeline, target design, data contract, tests, and work order."
Last Updated: "Dec 26th, 2026 12:48 PM"
---

Copy the YAML inside the fence to the start of the new document. Fill in the bracketed values, then copy the outline below.

```yaml
---
Topic: "[Subject]"
Content Type: plan
pinned: false
description: "[Identify the change, its purpose, and who will implement it.]"
Date Published: "[Month DD, YYYY]"
Last Updated: "[MM/DD/YYYY - HH:MM AM/PM]"
Status: Proposal
---
```

# [Topic] Refactoring Plan

[State what will change and who will implement it.]

---

## Current Pipeline

[Name the data source and current functions. Map each function to its replacement. Describe known failures.]

---

## Topic Constraints

[Explain the source or geography rules that affect this migration.]

---

## Target Architecture

[Identify the shared components and the code this topic must supply.]

---

## Data Contract

[State what one row represents. List columns, types, units, and valid values.]

---

## Pipeline Phases

[Describe the phases in run order. For each function, give its signature, inputs, output, and failure behavior.]

---

## Frontend Deliverables

[Name the measures, controls, or charts that must use the output.]

---

## Test Plan

[Give a check and an expected result for each requirement.]

---

## Sequencing

- [ ] [Describe a task that can start now.]
- [ ] [Describe a task that depends on the first task.]

---

## Resolved Decisions

[Record each decision and its reason.]

---

## Open Questions

[State what the implementer still needs to decide.]
