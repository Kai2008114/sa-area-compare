# Devpost text (paste, then check against the official rules)

**Name:** SA Area Compare
**Track:** General

## What it does
South Australia publishes plenty of open data about industry, but it sits in separate files with different formats. SA Area Compare puts any two of 74 council areas side by side, shows where each ranks, and suggests areas with a similar profile. The comparison has a shareable link and a CSV download.

## How we built it
Plain HTML, CSS and JavaScript modules with no framework or server. The ranking and matching logic is separate from the page and covered by Node's built-in test runner. The data is a published set of council-area aggregates (CC BY 4.0) compiled from Data.SA, AusTender, ABR, ASIC, DEWR and ABS.

## Care taken with the data
Hidden small counts and missing values are never turned into zeros or ranked. Estimates are labelled as estimates.

## What's next
Trends over time, more states, and letting users choose which measures define "similar".

# Video script (under 2 min)

1. 0:00 "Say you want to compare two parts of South Australia for industry. The data is public, but scattered." Show the page title.
2. 0:15 Pick the first area. "All 74 council areas are here."
3. 0:30 Pick the second area. Scroll the table. "Each number comes with its rank, so you know if it is big or small."
4. 0:55 Point at a "no data" or "<5" cell. "Where data is hidden or missing, the page says so and does not rank it."
5. 1:10 Click a similar area. "This finds places with a comparable profile."
6. 1:30 Click the CSV button and copy the page address. "Take the result with you."
7. 1:45 "Plain web files, tested logic, open data with its licences listed."

# Before submitting (you)

- [x] Read the official rules (checked: students only, age 13+; AI, existing data and IP not addressed).
- [x] Put your own name in `LICENSE`.
- [ ] Create the public repository under your own account.
- [ ] Record the video and upload it to YouTube or Vimeo.
- [ ] Submit before 21 Dec 2026, 16:00 Sydney time (15:30 Adelaide).
