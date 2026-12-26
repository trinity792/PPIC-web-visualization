---
Topic: Project
Content Type: project overview
pinned: false
description: "What the PPIC Data Explorer is, the seven California population and housing topics it covers, and how the data reaches the charts."
Date Published: December 26, 2026
Last Updated: 12/26/2026 - 01:52 PM
Status: Updating
---

# About the PPIC Data Explorer

The PPIC Data Explorer is a website for exploring California population and housing data. It collects published data from state, federal, and private sources, cleans it, and lets readers chart it. It replaced an earlier set of notebooks and a partial web app.

---

## What You Can Do Here

- **Explore a topic.** Choose one of the seven topics, then pick the places, measures, and years to chart or to view as a table.
- **Chart your own data.** Bring your own table to Custom visualizations, build a chart, and export it.
- **Read the documentation.** Topic guides explain where each dataset comes from, what its columns mean, and where to be careful.
- **Check the data's history.** The Logs page lists each run of the data pipelines and what has changed on the site.

---

## Topics

| Topic | What it covers | Guide |
|---|---|---|
| Population & Housing | Residents, housing units, and vacancy for California's cities, towns, counties, and regions, by year since 1991 | [[population-and-housing-topic-guide\|Read the guide]] |
| Components of Change | Births, deaths, and migration by year, for California since 1991 and other states since 2011 | [[components-of-change-topic-guide\|Read the guide]] |
| Age, Sex & Race Projections | California's projected population by age group, sex, and race/ethnicity through 2070 | [[age-sex-race-projections-topic-guide\|Read the guide]] |
| ACS Housing Stress | Households paying more than 30% or 50% of income on housing, by tenure and race/ethnicity | [[acs-housing-stress-topic-guide\|Read the guide]] |
| Building Permits | Residential permits by structure size for states and California metros, by month since 2010 | [[building-permits-topic-guide\|Read the guide]] |
| RHNA Progress Report | Each city's and county's progress toward its state housing goals, by income level | [[rhna-progress-topic-guide\|Read the guide]] |
| Zillow Housing Affordability | Home values, rents, and the income needed to buy or rent, by month since 2000 | [[zillow-affordability-topic-guide\|Read the guide]] |

---

## How the Data Reaches the Charts

Each topic has its own data pipeline: a program that downloads the published source, cleans it, checks it, and saves one finished table. A new table replaces the old one only after it passes those checks, and the previous version is kept. Charts and downloads use the same prepared data. For Housing Stress, the site combines the current table with an older extract to fill gaps in the historical data.

When a source is unavailable, the pipeline keeps the last good data and records the problem on the Logs page.

---

## How It Is Built

| Part | Tools |
|---|---|
| Website | Next.js, React, and Tailwind CSS |
| Charts | visx for every chart except maps, which use Plotly.js |
| Data pipelines | Python and pandas |

The code is on [GitHub](https://github.com/trinity792/PPIC-web-visualization). Its README covers setting up the project on a computer.
