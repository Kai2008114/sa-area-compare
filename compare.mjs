// Pure logic: no DOM access, so `node --test` can run it.

export const METRICS = [
  { key: "epa_licences", label: "EPA licences" },
  { key: "epa_licences_per_10k_residents", label: "Licences per 10,000 residents" },
  { key: "epa_licences_per_1000km2", label: "Licences per 1,000 km²" },
  { key: "mine_sites", label: "Mine and quarry sites" },
  { key: "austender_notices_est", label: "Federal contract notices (estimate)" },
  { key: "erp_2025", label: "Residents (2025)" },
  { key: "unemployment_rate_pct_jun2026", label: "Unemployment % (Jun 2026)" },
  { key: "employment_zone_ha_2026", label: "Employment-zoned land (ha)" },
  { key: "npi_facilities_2014_15", label: "Pollutant reporting sites (older data, 2014/15)" },
];

// Profile used to find similar areas. Counts are skewed, so they are log-scaled.
export const PROFILE = [
  { key: "erp_2025", label: "Residents", log: true },
  { key: "area_km2", label: "Land area", log: true },
  { key: "epa_licences", label: "EPA licences", log: true },
  { key: "mine_sites", label: "Mine sites", log: true },
  { key: "employment_zone_ha_2026", label: "Employment land", log: true },
  { key: "unemployment_rate_pct_jun2026", label: "Unemployment", log: false },
  { key: "austender_notices_est", label: "Federal contracts", log: true },
];

// Weights follow the order of PROFILE: how much each measure counts when matching.
export const PRESETS = [
  { id: "balanced", label: "Balanced", weights: [1, 1, 1, 1, 1, 1, 1] },
  { id: "industrial", label: "Industrial site", weights: [0.5, 0.5, 3, 1, 3, 0.5, 0.5] },
  { id: "workforce", label: "Workforce", weights: [3, 0.5, 0.5, 0.5, 1, 3, 0.5] },
  { id: "federal", label: "Federal contracting", weights: [0.5, 0.5, 2, 2, 0.5, 0.5, 3] },
];

// Weights in a shared link: nothing for the default, a preset name, or seven numbers.
export function weightsToQuery(weights) {
  const preset = PRESETS.find(p => p.weights.every((w, i) => w === weights[i]));
  if (!preset) return { w: weights.join("-") };
  return preset.id === PRESETS[0].id ? {} : { preset: preset.id };
}

// Anything unrecognised falls back to the default weights.
export function weightsFromQuery(query) {
  const custom = (query.get("w") ?? "").split("-");
  const valid = s => /^(0|0\.5|1|1\.5|2|2\.5|3)$/.test(s);
  if (custom.length === PROFILE.length && custom.every(valid)) return custom.map(Number);
  const preset = PRESETS.find(p => p.id === query.get("preset")) ?? PRESETS[0];
  return [...preset.weights];
}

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

// Standard score of every area on every profile measure; null where data is missing.
export function profile(areas) {
  const columns = PROFILE.map(({ key, log }) => {
    const f = a => {
      const v = num(a[key]);
      return v === null ? null : log ? Math.log1p(v) : v;
    };
    const xs = areas.map(f).filter(x => x !== null);
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length) || 1;
    return a => (f(a) === null ? null : (f(a) - mean) / sd);
  });
  return new Map(areas.map(a => [a.lga, columns.map(c => c(a))]));
}

// Weighted root mean square difference. A measure with weight 0 is ignored.
export function distance(x, y, weights) {
  let sum = 0;
  let total = 0;
  let used = 0;
  x.forEach((v, i) => {
    const w = weights ? weights[i] : 1;
    if (!w || v === null || y[i] === null) return;
    sum += w * (v - y[i]) ** 2;
    total += w;
    used += 1;
  });
  return { used, distance: used ? Math.sqrt(sum / total) : Infinity };
}

// Matches need at least four shared measures, or all of them when fewer are switched on.
export const needed = weights => Math.max(1, Math.min(4, weights ? weights.filter(w => w > 0).length : 4));

export function similar(areas, target, n = 3, weights) {
  const z = profile(areas);
  const min = needed(weights);
  // A measure the user turned up (2x or more) must exist on both sides, if the target has it.
  const must = (weights ?? []).flatMap((w, i) => (w >= 2 && z.get(target.lga)[i] !== null ? [i] : []));
  return areas
    .filter(a => a.lga !== target.lga && must.every(i => z.get(a.lga)[i] !== null))
    .map(a => ({ lga: a.lga, ...distance(z.get(target.lga), z.get(a.lga), weights) }))
    .filter(r => r.used >= min) // too little shared data is not a match
    .sort((x, y) => x.distance - y.distance || x.lga.localeCompare(y.lga))
    .slice(0, n);
}

// The measures where the two areas sit furthest apart in the statewide ranking.
export function biggestGaps(rows, n = 2) {
  const place = r => (r.of > 1 ? (r.rank - 1) / (r.of - 1) : 0);
  return rows
    .filter(r => r.rankA && r.rankB && r.rankA.rank !== r.rankB.rank)
    .map(r => ({ ...r, gap: Math.abs(place(r.rankA) - place(r.rankB)) }))
    .sort((x, y) => y.gap - x.gap)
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
