---
title: "Topic Specification Template"
description: "Use this template when you document or change code that affects a topic. Show programmers where a value comes from, which code uses it, and how to test a change."
Last Updated: "Dec 26th, 2026 12:48 PM"
---

Copy the YAML below to the start of the specification. Copy the outline after it. Replace each prompt in brackets with details about the topic.

```yaml
---
Topic: "[Subject]"
Content Type: specification
pinned: false
description: "[Name the topic and the code or data rules this specification covers.]"
Date Published: "[Month DD, YYYY]"
Last Updated: "[MM/DD/YYYY - HH:MM AM/PM]"
Status: Draft
---
```

# [Topic Name] Topic Specification

[Give the module ID, the file that starts the pipeline, and the path to the finished dataset. If the app shows this topic, give its entry point. Describe what the code does today. Label any proposed changes.]

---

## Data Sources and Releases

[Use one row per source. Name the settings file that tells the pipeline where to find each release.]

| Dataset and publisher | How the pipeline finds it | When the data changes | What the pipeline reads |
|---|---|---|---|
| [Dataset name and publisher] | [Source class, URL or lookup steps, and settings file] | [Release schedule, years available, and periods the publisher may revise] | [File, sheet, or API endpoint. List required fields, data types, and codes for missing values.] |

[If someone supplies a file by hand, give the download location and the path where the pipeline reads it. Name any change at the source that could stop the download.]

---

## Output Table

[Give the file path. Explain what one row represents. Name the columns that make each row unique and the order in which the pipeline sorts the rows. State which places and periods the table covers.]

[List the columns in the order they appear in the file.]

| Column name | Data type and unit | Meaning and valid values | Missing values |
|---|---|---|---|
| [Exact name] | [Type and unit] | [What the column contains and which values it accepts] | [Say whether a value is required. Explain how the table records missing or suppressed values.] |

---

## Pipeline Steps and Calculations

[List the steps in the order they run. Include the steps this topic uses to select a source, clean records, add fields, merge data, check results, and save the table.]

| Step | File and function | Input and output | What happens if the step fails | Test file |
|---|---|---|---|---|
| [Step name] | [Path and function name] | [What the function reads and returns or writes] | [Error, warning, or recovery action] | [Path] |

[If the download fails, explain when the pipeline uses a file supplied by hand and when it uses the last saved table.]

[For each calculated measure, give the formula and name its input fields. State which rows belong to each group. Give any weights and rounding rules. Explain how the calculation handles missing values or division by zero. Name the function that calculates the measure and the test or source example that confirms the result.]

---

## Code That Uses the Data

[Follow one value from its source to a chart, export, or other output. Name the files and functions along the way. Include code inside the topic and shared code that can affect its results.]

| File and name in the code | What it reads or returns | What uses it | What must still work after a change |
|---|---|---|---|
| [Shared function, schema, or setting] | [Input and expected output] | [Topics or functions that use it] | [Rule those callers rely on] |
| [Reader, adapter, API route, or chart setting] | [Field, unit, or response] | [Chart, export, or location picker] | [What the reader sees on success or failure] |

---

## How to Check a Change

[Give the command to run the topic pipeline. Name the test data for each check. Include checks for code that uses the changed output.]

| Case | Expected result | Test file or command |
|---|---|---|
| [Invalid input or output] | [State whether the pipeline blocks the save or issues a warning. Give the reason and the source named in the error or warning.] | [Path or command] |
| [Run the pipeline twice with the same input] | [Describe what happens to the output file, saved history, and run log.] | [Path or command] |
| [Change a shared function or setting] | [Give the expected result for this topic and for another caller that uses the same code.] | [Path or command] |

[Record each design decision and its reason. List known gaps and open issues. If a change affects what a measure means or which places or periods it covers, name the section to update in the public topic guide.]
