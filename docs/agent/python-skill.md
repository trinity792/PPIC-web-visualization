---
name: python-skill
description: >
  Conventions for this repository's Python files: header docstring, section order,
  docstrings with test paths, error handling, and output. Use when creating or changing
  a .py file here.
Topic: Skill Guide
Content Type: agent instructions
pinned: false
Date Published: June 22, 2026
Last Updated: 12/23/2026 - 01:30 PM
Status: Finalized
---

# Python Skill

Conventions for writing well-structured, self-documenting Python scripts. Every script should be understandable by someone who has never seen the codebase, just by reading the first 20 lines.

---

## Guiding Principle

**Every script tells you what it does before it does it.** The top of every Python file contains a complete briefing: what the script does, what it reads, what it produces, and how to run it. No one should ever need to read the implementation to understand the script's purpose.

---

## Script Header (Required)

Every Python script begins with a docstring block containing these sections in order:

1. **Filename and purpose** — one line: `filename.py — what it does`
2. **Data sources / inputs** — what files, APIs, or data the script reads
3. **Outputs** — what files, data, or side effects the script produces
4. **Usage** — exact command-line invocations with examples
5. **Test folders** — where this script's tests are

```python
"""
census_bps_downloader.py — downloads Census BPS monthly CBSA and state .xls files.

Data sources:
    - Census BPS cbsamonthly_{yyyymm}.xls — permits by Core-Based Statistical Area
    - Census BPS statemonthly_{yyyymm}.xls — permits by state

Outputs:
    - pandas.DataFrame — one raw monthly spreadsheet, unmodified beyond parsing

Usage:
    Called by the building permits pipeline orchestrator; not run standalone.

Test Folders:
    - scripts/unit_tests/building_permits/acquisition/
"""
```

### Rules

- The **first line** is always `filename.py — short description` (em dash, not hyphen)
- **Data sources** lists every input file or API with a brief annotation after the em dash
- **Outputs** lists every file written or side effect produced
- **Usage** shows real invocations. Use `--flag` style (GNU long options) for all CLI arguments — never single-letter flags for readability
- If a script takes no arguments, the Usage section shows one line: `python filename.py`. If only an orchestrator calls it, say so
- Use `{PLACEHOLDER}` in paths to indicate variable segments

---

## Internal Structure

### Section Headers

Use two levels of visual headers to organize code within a file.

**Level 1 — Major sections** (top-level logical blocks: classes, pipeline stages, main entry point):

```python
"""
========================================================================================================================
Section or Class Name
========================================================================================================================
"""
```

**Level 2 — Subsections** (helper groups, related functions, logical subgroups within a section):

```python
# ── Helpers ───────────────────────────────────────────────────────────────────
```

The em dash + line of dashes extends to ~80 characters. Keep the label short (1–3 words).

### Standard Section Order

Scripts follow this top-to-bottom order:

```
1. File-level docstring (the header described above)
2. Imports (stdlib → third-party → local, separated by blank lines)
3. Constants / configuration
4. Helper functions
5. Core logic (classes, pipeline functions, main processing)
6. CLI argument parsing (if applicable)
7. Main entry point (if __name__ == "__main__")
```

For complete examples, read a cleaner such as `scripts/zillow_affordability/cleaning/` and an orchestrator such as `scripts/orchestrators/zillow_affordability_pipeline.py`.

---

## CLI Argument Conventions

- Always use `argparse` for scripts that accept arguments (not `sys.argv` parsing)
- Use `--long-flag` names exclusively — no single-letter shortcuts (`--years`, not `-y`)
- Use `nargs="*"` for flags that accept zero or more values (e.g., `--years 2023 2024` or `--years` for all)
- Include a `--help` description for every argument
- The `if __name__ == "__main__"` block should contain only argument parsing and a single function call

---

## Documentation Standards

### Function Docstrings

Every function gets a docstring that identifies its test file location. Use a repository-relative path so the test can be found from the project root.

- For a one-line docstring, end the description with `Test file: path/to/test_file.py`.
- For a multi-line docstring, add a `Test file:` section after `Returns:` (or after `Args:` when the function returns nothing).
- Name the specific test file, not only its parent directory.
- If several functions are tested in the same file, repeat that file path in each function's docstring.
- If a function does not yet have a test file, use `Test file: Not yet implemented` rather than omitting the location.

Use a multi-line docstring when the function has non-obvious parameters or return values:

```python
# Simple — one line is enough
def slugify(name):
    """Convert a name to a URL-safe slug. Test file: scripts/unit_tests/shared/test_slugs.py"""
    return name.lower().replace(" ", "-")


# Complex — document params and return
def load_last_saved(csv_path, required_columns):
    """
    Load the last validated output for a topic.

    Args:
        csv_path: Path to the topic's `_Current.csv`
        required_columns: Columns the file must contain

    Returns:
        The saved rows, or None if the file does not exist yet.

    Test file:
        scripts/unit_tests/shared/test_last_saved.py
    """
```

### Inline Comments

- Use comments to explain **why**, not **what**. `# Remove duplicates` above `df.drop_duplicates()` is noise. `# DoF repeats the benchmark year in both files` is useful.
- Comment non-obvious business logic, magic numbers, and workarounds
- Describe the code as it is now. Dates, plan names, and what the code used to do belong in the commit message
- Never comment out code and leave it — delete it (git has the history)

---

## Error Handling

- **Pipelines fail loudly.** Name the phase and source that failed, and never save or return a partial dataset as if it were complete. A fallback, such as manual or last-saved data, must be logged as one
- **Batch scripts may skip an item.** A script that processes independent files can skip a missing one with a warning that names it, then report the count skipped at the end
- Use `try/except` around file I/O and parsing, and catch specific exceptions
- Exit with a non-zero code on fatal errors: `sys.exit(1)`

---

## Output Conventions

- Always `mkdir -p` equivalent before writing: `Path(out_dir).mkdir(parents=True, exist_ok=True)`
- Pipelines log through `scripts/shared/logging/`. Standalone scripts may print progress per item
- Write JSON with `indent=2` for human readability
- Use `pathlib.Path` over `os.path` for all path operations
