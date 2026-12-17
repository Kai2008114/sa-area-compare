# SA Area Compare

Compare two South Australian council areas side by side using public data, on a map and in ranks, choose how much each measure matters, find areas with a similar profile, and print a one-page brief. The address keeps the areas and weights, so a copied link restores the same view. Static page, no build step, no dependencies, no tracking.

Arbiter Hacks V1, General Track. Live demo: https://kai2008114.github.io/sa-area-compare/

## Run

    python -m http.server 8779
    # open http://localhost:8779

## Test

    node --test tests/compare.test.mjs

## What is new and what is reused

- Code written new for this hackathon, with an AI coding assistant: the page, the comparison and ranking logic, the similar-area matching with adjustable weights and presets, the map, the printable brief, the profile chart, the difference summary, the CSV export and the tests (`index.html`, `app.mjs`, `compare.mjs`, `style.css`, `tests/`).
- Reused: `data/public.json`, the published council-area aggregates from [au-sa-radar](https://au-sa-radar.pages.dev/) by TaiwanCapex / Daedalus Research, unchanged, CC BY 4.0. None of that project's code is used.
- Reused: council boundaries from Data.SA, simplified into `data/boundaries.json` (see `DATA-LICENSE.md`).

## How similar areas are matched

Seven measures (residents, land area, EPA licences, mine sites, employment-zoned hectares, unemployment rate, estimated federal contract notices) are standardised across areas; counts are log-scaled first. Distance is the weighted root mean square difference over the measures both areas have. At least four must be shared, or all switched-on measures if fewer than four are on. A measure weighted 2x or more must also exist for a matching area whenever the chosen area has it. Presets are starting points we chose, not validated industry models.

## Using it for another region

The matching, ranking and CSV logic in `compare.mjs` has no page code. Reusing it elsewhere means supplying a new `data/public.json` and `data/boundaries.json`, and editing the measure lists in `compare.mjs`, the metropolitan map view in `app.mjs` and the page text. This has only been done for South Australia.

## Limits

- Small counts published as `<5` and missing values are shown but never ranked.
- Contract notices are estimated from supplier postcodes.
- Pollutant reporting is from 2014/15.

## Licence

Code: MIT (`LICENSE`). Data: see `DATA-LICENSE.md`.
