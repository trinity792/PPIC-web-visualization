# PPIC Data Explorer

The Next.js site and Python data pipelines behind PPIC's California population and housing charts. The temporary public deployment is on [Vercel](https://ppic-web-visualization.vercel.app/).

[About the PPIC Data Explorer](docs/public/about-the-data-explorer.md) describes the project, its seven topics, and how it works. This page covers setup.

## Local Setup

Install the Node dependencies:

```bash
npm install
```

Create the Python environment and install the declared dependency groups:

```bash
python3.12 -m venv web-viz-venv
web-viz-venv/bin/python -m pip install --upgrade pip
web-viz-venv/bin/pip install --group runtime --group dev
```

Start the application:

```bash
npm run dev
```

## Checks

```bash
npm test
npm run build
npm run check:palette
npm run check:settings
web-viz-venv/bin/python -m pytest
```

Run focused checks while developing, then run the relevant full suites before handoff.

## Documentation

`docs/public/` is published on the site's Documents page. Everything else in `docs/` stays in this repository.

| Path | Contents |
|---|---|
| `docs/public/` | Project description, topic guides, and the AI comparison guide |
| `docs/specifications/` | How the shared system works now, with one specification per topic in `topics/` |
| `docs/plans/` | Proposals and plans for work that is not finished |
| `docs/explainers/` | Background reading for PPIC staff |
| `docs/references/` | Codebooks, design images, and the PPIC style guide |
| `docs/agent/` | Conventions and templates for each type of file |
| `docs/archive/` | Finished or replaced documents |

## Contributing

Read [`AGENTS.md`](AGENTS.md) before changing the repository. It lists the working rules, the owner of each configuration file, and which conventions to follow. [`docs/specifications/projectSpec.md`](docs/specifications/projectSpec.md) explains the architecture and maps the repository's folders.
