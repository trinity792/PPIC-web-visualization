---
name: python-skill
description: "Use this skill when writing or changing a Python file in this repository. It covers script headers, command-line arguments, test paths, and pipeline failures."
Topic: Skill Guide
Content Type: Skill
pinned: false
Date Published: June 22, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Finalized
---

# Python Skill

Read the file and its tests before editing it. For a pipeline change, read the topic specification or guide named in the root `AGENTS.md`. Use an existing cleaner in `scripts/zillow_affordability/cleaning/` or its orchestrator as a model.

---

## Describe the Script

Start the file with a module docstring. Use the sections below in order. Use an em dash after the filename. List each input, output, and side effect. Give a real invocation with long flags. If only an orchestrator calls the module, name the caller in Usage.

```python
"""
{filename}.py — {purpose}

Data sources:
    - {file or API} — {what it provides}

Outputs:
    - {file, return value, or side effect}

Usage:
    python {filename}.py

Test Folders:
    - {repository-relative test directory}
"""
```

Use braces for variable parts of paths. Keep the header current when inputs, outputs, or usage change.

---

## Organize the Code

1. After the header, group imports into standard library, third-party, and local imports. Leave a blank line between groups.
2. Place constants and configuration first, then helpers, then the main processing functions or classes.
3. For scripts with arguments, use `argparse`, long flags such as `--years`, and help text for each option. Use `nargs="*"` for an option that accepts zero or more values.
4. Put argument parsing near the end. Limit the `if __name__ == "__main__"` block to parsing arguments and calling one function.

For a major section, put its name between two lines of equals signs in a triple-quoted block. For a group of helpers, use a short comment heading such as `# ── Helpers ───` and extend the line to about 80 characters.

---

## Document Functions

Give each function a docstring. End a short docstring with `Test file: {path}`. Use the specific test file's path from the repository root, even if other functions use the same file. Use `Test file: Not yet implemented` when the test file does not exist.

For a longer docstring, explain the parameters under `Args:` and the return value under `Returns:`. Put `Test file:` last. Omit `Returns:` for a function that returns nothing.

Use comments to explain a source rule, threshold, or workaround. Remove obsolete code. Keep change history in version control.

---

## Handle Files and Failures

- Use `pathlib.Path` for paths. Create output directories with `Path(out_dir).mkdir(parents=True, exist_ok=True)`. Write JSON with `indent=2`.
- Catch specific I/O and parsing errors where the code can recover or add context. On a fatal pipeline error, identify the phase and source. Preserve the last validated output. A fatal command-line error must produce a nonzero exit status.
- Use `scripts/shared/logging/` for pipeline messages. Record whether recovery used a manual file or the last saved table. Never present partial data as a complete dataset.
- A standalone batch script may skip an independent missing file. Warn with the filename and report the total skipped at the end. It may print progress for each item.

Run the affected tests with `web-viz-venv/bin/python -m pytest <test-path>`. For changes under `scripts/` or `lib/`, run `web-viz-venv/bin/python -m ruff check scripts lib`. Report failed or skipped checks.
