import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { METRICS, PROFILE, PRESETS, weightsToQuery, weightsFromQuery, needed, num, rank, compare, similar, profile, distance, biggestGaps, toCsv } from "../compare.mjs";

const { lgas } = JSON.parse(readFileSync(new URL("../data/public.json", import.meta.url), "utf8"));

test("suppressed and missing values are not numbers", () => {
  for (const v of ["<5", null, undefined, NaN]) assert.equal(num(v), null);
  assert.equal(num(0), 0);
});

test("rank ignores suppressed values and shares ties", () => {
  const areas = [{ x: 9 }, { x: 4 }, { x: 4 }, { x: "<5" }, { x: null }];
  assert.deepEqual(rank(areas, areas[1], "x"), { rank: 2, of: 3 });
  assert.deepEqual(rank(areas, areas[2], "x"), { rank: 2, of: 3 });
  assert.equal(rank(areas, areas[3], "x"), null);
});

test("every metric key exists in the published data", () => {
  for (const { key } of METRICS) assert.ok(key in lgas[0], key);
  assert.equal(compare(lgas, lgas[0], lgas[1]).length, METRICS.length);
});

test("similar areas: every area gets a sorted list without itself", () => {
  for (const a of lgas) {
    const found = similar(lgas, a);
    assert.ok(found.length > 0, a.lga);
    assert.ok(found.every(f => f.lga !== a.lga && Number.isFinite(f.distance)));
    assert.deepEqual(found, [...found].sort((x, y) => x.distance - y.distance));
  }
});

test("CSV quotes cells and leaves missing values empty", () => {
  const csv = toCsv([{ label: 'a "b", c', a: null, rankA: null, b: 1, rankB: { rank: 1, of: 2 } }], "A", "B");
  assert.equal(csv.split("\r\n")[1], '"a ""b"", c","","","1","1 of 2"');
});

test("profile scores are standardised and distance to itself is zero", () => {
  const z = profile(lgas);
  for (let i = 0; i < PROFILE.length; i++) {
    const xs = [...z.values()].map(v => v[i]).filter(v => v !== null);
    assert.ok(Math.abs(xs.reduce((s, x) => s + x, 0) / xs.length) < 1e-9);
  }
  const first = z.get(lgas[0].lga);
  assert.equal(distance(first, first).distance, 0);
});

test("biggest gaps skips unranked and equal rows", () => {
  const row = (label, x, y) => ({ label, rankA: x && { rank: x, of: 10 }, rankB: y && { rank: y, of: 10 } });
  const found = biggestGaps([row("same", 2, 2), row("hidden", 1, null), row("small", 1, 2), row("large", 1, 10)]);
  assert.deepEqual(found.map(f => f.label), ["large", "small"]);
});

test("weights change what counts, and zero switches a measure off", () => {
  assert.equal(distance([0, 0], [3, 4], [1, 0]).distance, 3);
  assert.equal(distance([0, 0], [3, 4], [0, 1]).distance, 4);
  assert.deepEqual(distance([0, 0], [3, 4], [0, 0]), { used: 0, distance: Infinity });
  assert.equal(needed([1, 1, 0, 0, 0, 0, 0]), 2);
  assert.deepEqual(similar(lgas, lgas[0], 3, PROFILE.map(() => 0)), []);
  assert.deepEqual(similar(lgas, lgas[0], 3, PRESETS[0].weights), similar(lgas, lgas[0]));
});

test("presets cover every measure and give each area matches", () => {
  for (const p of PRESETS) {
    assert.equal(p.weights.length, PROFILE.length, p.id);
    for (const a of lgas) assert.equal(similar(lgas, a, 3, p.weights).length, 3, `${p.id} ${a.lga}`);
  }
});

test("a measure turned up must exist on the matching area", () => {
  const federal = PRESETS.find(p => p.id === "federal").weights;
  const i = PROFILE.findIndex(m => m.key === "austender_notices_est");
  const z = profile(lgas);
  for (const a of lgas) {
    if (z.get(a.lga)[i] === null) continue;
    assert.ok(similar(lgas, a, 3, federal).every(f => z.get(f.lga)[i] !== null), a.lga);
  }
});

test("every area has a boundary outline", () => {
  const shapes = JSON.parse(readFileSync(new URL("../data/boundaries.json", import.meta.url), "utf8"));
  for (const a of lgas) assert.ok(shapes[a.lga]?.startsWith("M"), a.lga);
});

test("weights survive a shared link and bad input falls back", () => {
  const trip = w => weightsFromQuery(new URLSearchParams(weightsToQuery(w)));
  for (const p of PRESETS) assert.deepEqual(trip(p.weights), p.weights);
  const custom = [0, 0.5, 1, 1.5, 2, 2.5, 3];
  assert.deepEqual(trip(custom), custom);
  assert.deepEqual(weightsToQuery(PRESETS[0].weights), {});
  for (const bad of ["w=1-2", "w=9-9-9-9-9-9-9", "w=------", "preset=nope"])
    assert.deepEqual(weightsFromQuery(new URLSearchParams(bad)), PRESETS[0].weights, bad);
});
