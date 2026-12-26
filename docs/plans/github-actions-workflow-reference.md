---
Topic: Technical
Content Type: plan
pinned: false
description: "Plan to run the data pipelines with GitHub Actions: the workflow files, setup steps, checks, and what changes if the project moves to PPIC servers."
Date Published: August 04, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Proposal
Footnote: Shortened by Claude Opus 5.6 from a plan written by Claude Opus 5 and verified by Trinity Jones. The YAML is unchanged. Action versions were last checked on August 4, 2026.
---

# GitHub Actions Implementation Plan

This plan makes GitHub run the data pipelines and open a pull request when the data changes. A person reviews the pull request. Merging it updates the site.

Nothing here is built yet. The repository has no `.github/workflows/` folder.

---

## Decisions and Open Questions

The confirmed choice is Option C in the [[Automations Guide]]: GitHub Actions runs the pipelines, Vercel serves the site, and PPIC will own both accounts.

- **Where the pipeline runs:** on a temporary GitHub computer, called a runner.
- **Where the site gets its data:** from `data/data-cleaned/` in the repository. The app reads these files directly, so they must stay in Git.
- **What needs another home:** logs, previous datasets, and raw downloads. Git ignores them, and the runner is deleted after each run. The workflow saves them as artifacts, and a script copies them to a folder you choose.

| Open question | Affects |
|---|---|
| Where can PPIC keep logs and previous datasets? | [Moving to PPIC servers](#moving-to-ppic-servers) |
| Will the repository become private, and on which GitHub plan? | Monthly limits on run time |
| Who reviews the pull requests, and do they have a GitHub account? | The review step |
| Should a pipeline that keeps failing open a new issue each time? | Failure notices |
| Do we still need the previous datasets? | Two of the artifacts and the copy script |

---

## Before You Start

| You need | Check it with | If it is missing |
|---|---|---|
| Write access to the repository | The Actions tab shows **Run workflow** | Ask the repository owner |
| Python 3.12 | `python3.12 --version` | Install it from python.org |
| pip 25.1 or later | `pip --version` | `python3 -m pip install --upgrade pip` |
| GitHub CLI | `gh --version` | `brew install gh`, then `gh auth login` |

> [!warning] Two topics cannot run on GitHub yet
> Housing Stress and RHNA Progress need lookup files in `data/data-raw/`, which Git ignores. A runner starts from the repository, so those files are missing. Decide where to store them before stage 9.

---

## Stage 0: Check Your Computer

Use Python 3.12 on your computer and on the runner, so both give the same result. The code needs at least 3.11.

```bash
python3.12 -m venv web-viz-venv
source web-viz-venv/bin/activate
python -m pip install --upgrade pip
pip install --group runtime
python -m scripts.orchestrators.building_permits_pipeline
```

**Check:** the pipeline ends with `Written to:` and a path, or with a message that there is no new data.

---

## Stage 1: Choose a Folder for the Saved Files

Set the folder once. Every later command reads `PPIC_ARCHIVE_DEST`, so a move to PPIC storage changes one line.

```bash
echo 'export PPIC_ARCHIVE_DEST="$HOME/PPIC-data-archive"' >> ~/.zshrc
source ~/.zshrc
mkdir -p "$PPIC_ARCHIVE_DEST"/{archive,raw,refresh-runs}
```

| Folder | Contents |
|---|---|
| `archive/` | Previous datasets, by topic |
| `raw/` | Source downloads, by topic |
| `refresh-runs/` | The log and change report for each run |

**Check:** open a new terminal window and run `echo $PPIC_ARCHIVE_DEST`. It must print the folder.

---

## Stage 2: Add the Workflow Files

Create three files in `.github/workflows/`, then commit them to `main`. GitHub does not list a new workflow until it is on `main`.

| File | Purpose |
|---|---|
| `module-pipeline.yml` | Runs any topic's pipeline |
| `building-permits.yml` | Starts it for one topic |
| `tests.yml` | Runs the tests on every pull request |

### Two names for each topic

A topic's `module_id` and its data folder can differ. The workflow needs both. If a path uses the wrong one, the artifact is empty and no error appears.

| Topic | `module_id` | `data_dir` | `orchestrator` |
|---|---|---|---|
| Building Permits | `building-permits` | `building-permits` | `scripts.orchestrators.building_permits_pipeline` |
| Components of Change | `components-of-change` | `components-of-change` | `scripts.orchestrators.components_of_change_pipeline` |
| Population and Housing | `pophousing` | `housing-population` | `scripts.orchestrators.pophousing_pipeline` |
| Projections | `projections` | `demographic-projections` | `scripts.orchestrators.projections_pipeline` |
| Housing Stress | `housing-stress` | `housing-stress` | `scripts.orchestrators.housing_stress_pipeline` |
| RHNA Progress | `rhna-progress` | `RHNA-progress-report` | `scripts.orchestrators.rhna_progress_pipeline` |
| Zillow Housing Affordability | `zillow-affordability` | `zillow-affordability` | `scripts.orchestrators.zillow_affordability_pipeline` |

Do not schedule the Housing Stress backfill. It rebuilds the history file and is run only when needed.

### `module-pipeline.yml`

```yaml
name: Module data refresh (reusable)

on:
  workflow_call:
    inputs:
      module_id:
        description: "Matches module_id in the orchestrator's run record, e.g. pophousing."
        required: true
        type: string
      module_label:
        description: "Human-readable name used in the PR title and job summary."
        required: true
        type: string
      data_dir:
        description: "Directory name under data/data-cleaned, data/archive, and data/data-raw. Often but NOT always equal to module_id."
        required: true
        type: string
      orchestrator:
        description: "Dotted module path passed to python -m, relative to the repo root."
        required: true
        type: string
      python_version:
        required: false
        type: string
        default: "3.12"
      dry_run:
        description: "Run the pipeline and publish the report, but never open a PR."
        required: false
        type: boolean
        default: false

jobs:
  refresh:
    name: Refresh ${{ inputs.module_label }}
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: write
      issues: write
    defaults:
      run:
        shell: bash
    env:
      CLEANED_PATH: data/data-cleaned/${{ inputs.data_dir }}
      ARCHIVE_PATH: data/archive/${{ inputs.data_dir }}
      RAW_PATH: data/data-raw/${{ inputs.data_dir }}

    steps:
      - name: Check out the repository
        uses: actions/checkout@v6

      - name: Set up Python
        uses: actions/setup-python@v6
        with:
          python-version: ${{ inputs.python_version }}
          cache: pip
          cache-dependency-path: pyproject.toml

      - name: Install Python dependencies
        run: |
          python -m pip install --upgrade pip
          pip install --group runtime

      - name: Run the ${{ inputs.module_label }} pipeline
        id: pipeline
        env:
          PYTHONUNBUFFERED: "1"
          TZ: America/Los_Angeles
        run: python -m ${{ inputs.orchestrator }}

      - name: Build the change report
        id: report
        if: always()
        run: |
          python -m scripts.shared.logging.change_report \
            --module "${{ inputs.module_id }}" \
            --data-path "$CLEANED_PATH" \
            | tee change-report.md >> "$GITHUB_STEP_SUMMARY"

      - name: Detect changed data files
        id: detect
        run: |
          if [[ -n "$(git status --porcelain -- "$CLEANED_PATH")" ]]; then
            echo "changed=true" >> "$GITHUB_OUTPUT"
          else
            echo "changed=false" >> "$GITHUB_OUTPUT"
          fi

      - name: Open a data-refresh pull request
        if: steps.detect.outputs.changed == 'true' && inputs.dry_run == false
        uses: peter-evans/create-pull-request@v8
        with:
          token: ${{ secrets.DATA_REFRESH_TOKEN }}
          base: main
          branch: data/${{ inputs.module_id }}
          add-paths: data/data-cleaned/${{ inputs.data_dir }}
          commit-message: "data(${{ inputs.module_id }}): scheduled refresh"
          title: "Data refresh: ${{ inputs.module_label }}"
          body-path: change-report.md
          labels: |
            data-refresh
            automated
          delete-branch: true

      - name: Upload the run record
        if: always()
        uses: actions/upload-artifact@v6
        with:
          name: ${{ inputs.module_id }}-run-${{ github.run_id }}
          path: |
            logs/
            change-report.md
          retention-days: 30
          if-no-files-found: warn

      - name: Upload superseded dataset versions
        if: always()
        uses: actions/upload-artifact@v6
        with:
          name: ${{ inputs.module_id }}-archive-${{ github.run_id }}
          path: data/archive/${{ inputs.data_dir }}/
          retention-days: 90
          if-no-files-found: ignore

      - name: Upload raw source downloads
        if: always()
        uses: actions/upload-artifact@v6
        with:
          name: ${{ inputs.module_id }}-raw-${{ github.run_id }}
          path: data/data-raw/${{ inputs.data_dir }}/
          retention-days: 30
          if-no-files-found: ignore

      - name: Open an issue if the pipeline failed
        if: failure()
        uses: actions/github-script@v8
        with:
          script: |
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `Pipeline failure: ${{ inputs.module_label }}`,
              labels: ["pipeline-failure"],
              body: `Run [${context.runId}](${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}) failed. See the job summary for the phase that raised.`,
            });
```

- **`timeout-minutes`** stops a run that hangs, so it does not use the monthly limit.
- **`if: always()`** makes the report and artifacts run after a failure, when you need them most.
- **`add-paths`** limits the pull request to the topic's data folder.
- **`branch`** is the same for every run of a topic. A new run updates the open pull request.
- **`retention-days`** is a real limit. GitHub deletes the previous datasets after 90 days and the other artifacts after 30.
- **The change report** comes from `scripts/shared/logging/change_report.py`. It handles topics that report different fields.

### `building-permits.yml`

```yaml
name: Building Permits refresh

on:
  # No schedule while the setup is being proven. Refreshes are triggered by hand.
  # To automate later, uncomment:
  #   schedule:
  #     - cron: "17 16 * * 2"        # 16:17 UTC Tuesdays = 8:17 PST / 9:17 PDT
  workflow_dispatch:
    inputs:
      dry_run:
        description: "Run the pipeline and publish the report without opening a PR"
        type: boolean
        default: false

concurrency:
  group: data-refresh-building-permits
  cancel-in-progress: false

jobs:
  refresh:
    uses: ./.github/workflows/module-pipeline.yml
    secrets: inherit
    permissions:
      contents: write
      issues: write
    with:
      module_id: building-permits
      module_label: Building Permits
      data_dir: building-permits
      orchestrator: scripts.orchestrators.building_permits_pipeline
      dry_run: ${{ inputs.dry_run == true }}
```

- **`secrets: inherit`** gives the called workflow the token from stage 3. Without it, the pull request step fails.
- **`concurrency`** makes a second run of the same topic wait for the first.
- **`inputs.dry_run == true`** is needed because a scheduled run has no inputs.

### `tests.yml`

```yaml
name: Tests

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  python:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v6
        with:
          python-version: "3.12"
          cache: pip
          cache-dependency-path: pyproject.toml
      - run: |
          python -m pip install --upgrade pip
          pip install --group runtime --group dev
      - run: ruff check .
      - run: python -m pytest

  frontend:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: "22"
          cache: npm
      - run: npm ci
      - run: npm run check:palette
      - run: npm test
```

One map test needs `geopandas`, which this job does not install, so the `python` job would fail. Before you add the file, install the `geo` group too, or make `test_extract_california_metros.py` skip when `geopandas` is missing. `test_simplify_geometries.py` already does this.

**Check:** `gh workflow list` shows `Building Permits refresh` and `Tests`.

---

## Stage 3: Create the Token

A pull request opened with GitHub's automatic token does not start other workflows, so the tests would not run. A personal token avoids this.

1. Go to **Settings > Developer settings > Personal access tokens > Fine-grained tokens**.
2. Create a token for this repository only, with `Contents: Read and write` and `Pull requests: Read and write`. Set the shortest expiry that you are willing to renew.
3. Store it, and paste the token when asked:

   ```bash
   gh secret set DATA_REFRESH_TOKEN
   ```

4. Write down whose token it is and when it expires, somewhere outside the repository.

The token stops working when it expires or when its owner loses access. The pipeline still runs, but no pull request appears. [Replace the token](#replace-the-token) describes a permanent solution.

**Check:** `gh secret list` shows `DATA_REFRESH_TOKEN`.

---

## Stage 4: Change Two Repository Settings

In **Settings > Actions > General > Workflow permissions**, select **Read and write permissions** and **Allow GitHub Actions to create and approve pull requests**. Save.

**Check:** reload the page. Both must still be selected.

---

## Stage 5: Test Without a Pull Request

```bash
gh workflow run building-permits.yml -f dry_run=true
sleep 5
gh run watch
```

**Check:** the run succeeds, its summary page shows the change report, and `gh pr list --label data-refresh` shows nothing. If a pull request appears, `dry_run` is not reaching the shared workflow. Check `inputs.dry_run == true` in `building-permits.yml`.

---

## Stage 6: Run It for Real

```bash
gh workflow run building-permits.yml
sleep 5
gh run watch
```

If the source has no new data, the run succeeds and opens no pull request.

1. Read the change report in the pull request, then the changed files and the Vercel preview.
2. Run `gh pr checks <pr-number>`. It must list the `python` and `frontend` jobs. If it lists nothing, do not merge. Check the secret's name and `secrets: inherit`.
3. Merge.

**Check:** after Vercel finishes, the topic's page shows the newest date from the change report.

---

## Stage 7: Copy the Saved Files

```bash
MODULE="building-permits"
DATA_DIR="building-permits"
RUN_ID=$(gh run list --workflow="${MODULE}.yml" --limit 1 --json databaseId --jq '.[0].databaseId')

gh run download "$RUN_ID" -n "${MODULE}-archive-${RUN_ID}" \
  -D "$PPIC_ARCHIVE_DEST/archive/$DATA_DIR" || echo "No previous dataset: nothing changed"
gh run download "$RUN_ID" -n "${MODULE}-raw-${RUN_ID}" \
  -D "$PPIC_ARCHIVE_DEST/raw/$DATA_DIR" || echo "No raw downloads"
gh run download "$RUN_ID" -n "${MODULE}-run-${RUN_ID}" \
  -D "$PPIC_ARCHIVE_DEST/refresh-runs/$RUN_ID"
```

**Check:** the CSV files are directly in `archive/building-permits/`, and the run's folder has `logs/` and `change-report.md`.

---

## Stage 8: Put the Copy Commands in a Script

Create `scripts/shared/storage/sync_artifacts.sh`. It must:

- accept one or more topics, and use the latest run by default;
- read `PPIC_ARCHIVE_DEST`, and stop with a clear message if it is not set;
- find each topic's data folder from a table in the script;
- continue when an artifact does not exist; and
- print what it copied and where.

**Check:** unset the variable and run the script. It must stop and write no files.

---

## Stage 9: Add the Other Topics

1. Copy `building-permits.yml` for Population and Housing first. Name the file `<module_id>.yml`, because stage 7 uses that name. Change the workflow name, the `concurrency` group, and the four topic values. Its two names differ, so it tests the paths. Confirm that its archive artifact has a file in it.
2. Add the other topics one at a time.
3. After a topic completes one manual run and merge, remove the comment marks from its `schedule` lines.

Before you schedule a topic more than once a week, change `archive_and_save()` so that it passes `time_of_day` to `build_archive_filename()`. Otherwise two changes on one day save only one previous dataset. This changes the archive filenames of every topic.

GitHub's schedule has these limits:

- Times are in UTC and do not change for daylight saving time.
- A run can start 5 to 30 minutes late, or be skipped. Avoid the start of the hour.
- Schedules run only from `main`.
- GitHub turns schedules off after 60 days without repository activity.

---

## Routine After Setup

1. Wait for the schedule, or select **Run workflow** in the Actions tab.
2. Read the change report in the pull request.
3. Check the changed files and the Vercel preview.
4. Merge. The site updates itself.
5. Run the copy script at least once a month.

Steps 1 to 4 need only a browser. GitHub runs the code that is on `main`, so merge any fix before you run a pipeline.

---

## Moving to PPIC Servers

The pipelines and workflows use paths inside the repository, so they do not change. Choose one storage option. Option 5 is about where the pipeline runs, and it works with any of them.

| Option | What changes | Ask IT |
|---|---|---|
| 1. Folder on a staff computer | Nothing. This is the plan above. | Nothing |
| 2. Shared PPIC drive | `PPIC_ARCHIVE_DEST` | Is there a drive that staff computers can connect to, and how much can it hold? |
| 3. A PPIC server copies the files | The copy script runs on the server, on a schedule | Can the server run scheduled jobs, reach GitHub, and store a token? |
| 4. GitHub sends files to PPIC | One workflow step, and PPIC credentials stored in GitHub | Can an outside service write to PPIC storage? |
| 5. The pipeline runs on a PPIC computer | `runs-on` | Is a computer available, and can it reach the source websites? |

**Recommended:** option 3. It removes the last manual step and keeps PPIC credentials out of GitHub.

- **Option 1** keeps one copy on one computer, so use it only for now.
- **Option 2** needs a check that the drive is connected. Otherwise the script writes to a local folder with the same name. Look for a file that exists only on the drive.
- **Option 3** needs its own token, with `Actions: Read` and `Contents: Read`.
- **Option 4** lets any workflow in the repository use the PPIC credentials. It adds a step like this one:

  ```yaml
        # Requires credentials under Settings > Secrets and variables > Actions.
        - name: Upload run evidence to PPIC storage
          if: always()
          env:
            GRAPH_TENANT_ID: ${{ secrets.GRAPH_TENANT_ID }}
            GRAPH_CLIENT_ID: ${{ secrets.GRAPH_CLIENT_ID }}
            GRAPH_CLIENT_SECRET: ${{ secrets.GRAPH_CLIENT_SECRET }}
          run: python -m scripts.shared.storage.graph_upload --module "${{ inputs.module_id }}"
  ```

- **Option 5** changes `runs-on` to `[self-hosted, linux, ppic-data]`. Choose it if the data may not leave PPIC's network.

> [!danger] Make the repository private before option 5
> Anyone can propose a workflow change to a public repository, and that change could run on the PPIC computer.

A private repository has a monthly limit on run time: 2,000 minutes on the Free plan and 3,000 on Team. Computers that PPIC owns do not count toward it.

Secrets do not move when the repository moves to a new organization. Create each one again.

### Replace the token

When PPIC has a GitHub organization, use a GitHub App instead of a personal token. It belongs to the organization, not to a person. Creating one needs an organization owner. Then change the workflow like this:

```yaml
      - name: Mint a GitHub App installation token
        id: app-token
        uses: actions/create-github-app-token@v3
        with:
          app-id: ${{ vars.DATA_REFRESH_APP_ID }}
          private-key: ${{ secrets.DATA_REFRESH_APP_PRIVATE_KEY }}

      - name: Open a data-refresh pull request
        if: steps.detect.outputs.changed == 'true' && inputs.dry_run == false
        uses: peter-evans/create-pull-request@v8
        with:
          token: ${{ steps.app-token.outputs.token }}
          # everything else unchanged
```

---

## If the Review Step Must Change

| Option | Use it if | Drawback |
|---|---|---|
| The pipeline opens an issue, and a person starts a second workflow to publish | The reviewer has no GitHub account | The reviewer does not see the changed rows. |
| GitHub waits for a named reviewer to approve | Policy requires a named reviewer | The reviewer does not see the data. A private repository needs a Team or Enterprise plan. |

If run time becomes scarce, a first step can ask the source whether its file has changed and stop early.

---

## If Something Fails

| Problem | Likely cause |
|---|---|
| The workflow is not in the Actions tab | The file is not on `main`. |
| `--group` is not recognized | pip is older than 25.1. |
| `add_note` is not found | Python is older than 3.11. |
| `ZoneInfoNotFoundError` | `tzdata` is missing. This happens only on Windows. |
| "Change report unavailable" | The pipeline stopped before it wrote a record. Read the step above. |
| The report finds no record for the topic | `module_id` is wrong. |
| The run succeeds with no pull request | Nothing changed, or `dry_run` was on. |
| The pull request has no checks | The workflow is not using `DATA_REFRESH_TOKEN`. |
| The pull request step has a permissions error | A setting in stage 4 is off, or the token expired. |
| The site does not change after a merge | The Vercel build failed. |
| An artifact is empty for one topic | A path uses `module_id` instead of `data_dir`. |
| `gh run download` finds nothing | The artifact expired, or nothing changed. |
| Runs stopped after a quiet period | GitHub turned the schedules off. Turn them on in the Actions tab. |

---

## Checklist

- [x] List the Python packages in `pyproject.toml`.
- [x] Write the change report script.
- [ ] Decide where the Housing Stress and RHNA lookup files are stored.
- [ ] Stage 0: run a pipeline on Python 3.12.
- [ ] Stage 1: set `PPIC_ARCHIVE_DEST`.
- [ ] Stage 2: add the three workflow files. Check the action versions first.
- [ ] Stage 3: create and store the token.
- [ ] Stage 4: change the two settings.
- [ ] Stage 5: test without a pull request.
- [ ] Stage 6: run, review, merge, and check the site.
- [ ] Stage 7: copy the saved files.
- [ ] Stage 8: write the copy script.
- [ ] Stage 9: add the other topics, then their schedules.
- [ ] Pass `time_of_day` before any schedule more frequent than weekly.
- [ ] Replace action version tags with commit IDs before regular use.
- [ ] Estimate monthly run time before the repository becomes private.
