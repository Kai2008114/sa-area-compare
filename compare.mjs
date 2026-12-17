// Pure logic: no DOM access, so `node --test` can run it.

export const METRICS = [
  { key: "epa_licences", label: "EPA licences" },
  { key: "epa_licences_per_10k_residents", label: "Licences per 10,000 residents" },
  { key: "epa_licences_per_1000km2", label: "Licences per 1,000 km²" },
  { key: "mine_sites", label: "Mine and quarry sites" },
  { key: "npi_facilities_2014_15", label: "Pollutant-reporting facilities (2014/15)" },
  { key: "austender_notices_est", label: "Federal contract notices (estimate)" },
  { key: "erp_2025", label: "Residents (2025)" },
  { key: "unemployment_rate_pct_jun2026", label: "Unemployment % (Jun 2026)" },
  { key: "employment_zone_ha_2026", label: "Employment-zoned land (ha)" },
];

// Profile used to find similar areas. Counts are skewed, so they are log-scaled.
const PROFILE = [
  ["erp_2025", true],
  ["area_km2", true],
  ["epa_licences", true],
  ["mine_sites", true],
  ["employment_zone_ha_2026", true],
  ["unemployment_rate_pct_jun2026", false],
];

// Suppressed small cells ("<5") and missing values are never treated as numbers.
export const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function rank(areas, area, key) {
  const v = num(area[key]);
  if (v === null) return null;
  const all = areas.map(a => num(a[key])).filter(x => x !== null);
  return { rank: all.filter(x => x > v).length + 1, of: all.length };
}

export function compare(areas, a, b) {
  return METRICS.map(({ key, label }) => ({
    key,
    label,
    a: a[key],
    b: b[key],
    rankA: rank(areas, a, key),
    rankB: rank(areas, b, key),
  }));
}

export function similar(areas, target, n = 3) {
  const columns = PROFILE.map(([key, log]) => {
    const f = a => {
      const v = num(a[key]);
      return v === null ? null : log ? Math.log1p(v) : v;
    };
    const xs = areas.map(f).filter(x => x !== null);
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length) || 1;
    return a => (f(a) === null ? null : (f(a) - mean) / sd);
  });
  const t = columns.map(c => c(target));
  return areas
    .filter(a => a.lga !== target.lga)
    .map(a => {
      let sum = 0;
      let used = 0;
      columns.forEach((c, i) => {
        const x = c(a);
        if (x === null || t[i] === null) return;
        sum += (x - t[i]) ** 2;
        used += 1;
      });
      return { lga: a.lga, used, distance: used ? Math.sqrt(sum / used) : Infinity };
    })
    .filter(r => r.used >= 4) // too little shared data is not a match
    .sort((x, y) => x.distance - y.distance || x.lga.localeCompare(y.lga))
    .slice(0, n);
}

export function toCsv(rows, nameA, nameB) {
  const cell = v => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const head = ["Measure", nameA, `${nameA} rank`, nameB, `${nameB} rank`];
  const body = rows.map(r => [
    r.label,
    r.a,
    r.rankA && `${r.rankA.rank} of ${r.rankA.of}`,
    r.b,
    r.rankB && `${r.rankB.rank} of ${r.rankB.of}`,
  ]);
  return [head, ...body].map(r => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
