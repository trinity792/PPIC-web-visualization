---
title: "Unit Test Plan Template"
description: "Use when specifying tests for a module or function. Record fixtures, cases, and expected results."
Last Updated: "Dec 26th, 2026 12:48 PM"
---

Copy the YAML inside the fence to the start of the new document. Fill in the bracketed values, then copy the outline below.

```yaml
---
Topic: "[Subject]"
Content Type: plan
pinned: false
description: "[Name the behavior to verify and the scope of the planned tests.]"
Date Published: "[Month DD, YYYY]"
Last Updated: "[MM/DD/YYYY - HH:MM AM/PM]"
Status: Proposal
---
```

# [Topic] Unit Test Plan

[Name the behavior the tests must verify.]

---

## Test Files and Conventions

[Give the test paths, shared conventions, and requirements that apply to all tests.]

---

## Fixtures

[Describe each input sample and how to create it.]

---

## [Phase or Module] Tests

[Identify the behavior shared by this group of tests.]

### [Function Name]

| Test | Input or condition | Expected result |
|---|---|---|
| [Test name] | [Specific case] | [Observable result] |

---

## Coverage

[Identify the tests that cover each requirement. Include minimum counts if the project specifies them.]
