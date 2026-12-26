---
Topic: Housing
Content Type: plan
pinned: false
description: "Proposal for the next Zillow charts: which chart ideas already work, which need new data or code, and what a housing market dashboard would show."
Date Published: July 17, 2026
Last Updated: 12/26/2026 - 01:25 PM
Status: Proposal
---

# Zillow Topic Visualization Plan

This plan proposes what to add to the Zillow topic (`/zillow-affordability`). It lists the chart ideas that already work, then the new measures, the calculated measures, and a dashboard. The [open questions](#open-questions) need your answers before any work starts. [[zillow-affordability-topic-specification]] describes the topic as it is now.

---

## What Works Now

The topic has monthly home values for the US, California, 34 metro areas, and 58 counties. Rents cover the US, the 34 metro areas, and 50 counties. Payments and affordability measures cover only the US and 26 metro areas. These chart ideas need no new work:

| Chart idea | How to make it |
|---|---|
| A measure over time | Line chart |
| Growth from a shared starting month | Line chart with Index to Base Year |
| The highest or lowest places | Bar chart with ranking, in Advanced Mode |
| Buying compared with renting | Income Needed or Share of Income, with one comparison for each |
| Down payments compared | Total Monthly Payment, with one comparison for each |
| Values across the state | County or metro map for home values and rents. Metro map for the other measures. |
| Change between two months | Range chart |
| Many places over many months | Heatmap, best with 50 places or fewer |
| Exact numbers | Data table or View Data |

Home values and rents cannot share a scatter chart. They belong to different housing scenarios, and each comparison uses one scenario.

---

## Proposed Measures

Except for the price tiers, Zillow publishes these for metro areas and the US only, so they cannot be shown on a county map. Listings and sales start around 2018.

| Measure | What it adds |
|---|---|
| Median list price | What sellers ask |
| Median sale price | What buyers pay. Zillow estimates the newest month, so a chart must mark it as an estimate. |
| For-sale inventory | How many homes are available |
| Days to pending | How quickly homes sell |
| Share of listings with a price cut | How often sellers lower a price |
| Market Heat Index | Whether the market favors buyers or sellers |
| Home values for the top and bottom price tiers | The gap between expensive and less expensive homes. Also available for counties. |

These measures do not depend on a housing scenario, and the current dataset has one row per scenario. They need either a new scenario value or a separate dataset. A separate dataset is simpler, because it does not change the current columns.

---

## Proposed Calculated Measures

| Measure | Formula | Needs |
|---|---|---|
| Price-to-rent ratio | Typical Home Value / (Typical Rent x 12) | Data that the topic already has |
| Growth from the same month last year | (this month - same month last year) / same month last year | Data that the topic already has, and a change to the editor |
| List-to-sale gap | Median list price - median sale price | New measures |
| Price tier gap | Top-tier home value - bottom-tier home value | New measures |

The editor's **Year over Year (Percentage)** compares each month on a line chart with the month before it. Growth from last year needs a new calculation, or a correction to this one.

Percent change does not suit measures that are already percentages. The editor must not offer it for them.

**Recommended first step:** the price-to-rent ratio, calculated in the pipeline. It needs no new source, and it works for the US, the metro areas, and the 50 counties with rents. Two points need a decision first: home values and rents are on different housing scenario rows, so the ratio needs a place in the table, and a new column changes the dataset's format.

---

## Proposed Dashboard

One page would show the market in four linked parts: a map, a trend, a ranking, and a table. The app has no dashboard page now, so this is the largest part of the plan.

| Part | What it shows first |
|---|---|
| Key numbers | Latest typical home value for California and the US, latest typical rent for the US, and change from last year |
| Map | Typical home value by county |
| Trend | The selected measure over time for the selected places |
| Ranking | The ten highest places for the selected month |
| Table | The rows behind the charts, with a download |

- **Shared filters:** measure, geographic level, places, months, and housing scenario apply to every part.
- **Selecting a place** on the map or ranking also selects it in the trend and table.
- **Missing coverage:** if a measure has no county values, the page turns off the county map and says why.

### Ready-made views

| View | Shows |
|---|---|
| California home values, map | Typical home value by county |
| California home values, trend | The ten highest counties over time |
| Rent trends | Typical rent for the largest metro areas, from January 2015 |
| Buying or renting | Income needed to buy and to rent, by metro area |
| Price-to-rent ratio | Ranking of metro areas, for the latest month |

---

## Proposed Order

1. Add the ready-made views that use current data.
2. Add the price-to-rent ratio and growth from last year.
3. Add the new Zillow measures.
4. Build the dashboard.

Each step is useful by itself, so the work can stop after any of them.

---

## Open Questions

- [ ] Does Zillow allow PPIC to republish these numbers? Any public use depends on the answer.
- [ ] Do you want the dashboard, or are ready-made views on the topic page enough? Recommended: the views first.
- [ ] Which new measures matter most? Recommended: median sale price and inventory.
- [ ] Should the new measures be a second dataset in this topic, or a separate topic? Recommended: a second dataset.
- [ ] Who approves the ready-made views and key numbers?
