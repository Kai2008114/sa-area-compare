# SA Area Compare

Compare two South Australian council areas side by side using public data, see where each ranks, and find areas with a similar profile. Static page, no build step, no dependencies, no tracking.

Arbiter Hacks V1, General Track. Live demo: https://kai2008114.github.io/sa-area-compare/

## Run

    python -m http.server 8779
    # open http://localhost:8779

## Test

    node --test tests/compare.test.mjs

## What is new and what is reused

- Code written new for this hackathon, with an AI coding assistant: the page, the comparison and ranking logic, the similar-area matching, the profile chart, the difference summary, the CSV export and the tests (`index.html`, `app.mjs`, `compare.mjs`, `style.css`, `tests/`).
- Reused: `data/public.json`, the published council-area aggregates from [au-sa-radar](https://au-sa-radar.pages.dev/) by TaiwanCapex / Daedalus Research, unchanged, CC BY 4.0. None of that project's code is used.

## How similar areas are matched

Six measures (residents, land area, EPA licences, mine sites, employment-zoned hectares, unemployment rate) are standardised across areas; counts are log-scaled first. Distance is the root mean square difference over the measures both areas have, and at least four must be shared.

## Limits

- Small counts published as `<5` and missing values are shown but never ranked.
- Contract notices are estimated from supplier postcodes.
- Pollutant reporting is from 2014/15.

## Licence

Code: MIT (`LICENSE`). Data: see `DATA-LICENSE.md`.
