import { PROFILE, PRESETS, weightsToQuery, weightsFromQuery, needed, compare, similar, profile, distance, biggestGaps, toCsv } from "./compare.mjs";

const $ = s => document.querySelector(s);
const fmt = v => (v === null || v === undefined ? "no data" : typeof v === "number" ? v.toLocaleString("en-AU") : v);
const title = s => s.toLowerCase().replace(/(^|[\s(-])\w/g, c => c.toUpperCase()).replace(/\bDc\b/g, "DC").replace(/(?<=\s)(Of|And|The)\b/g, w => w.toLowerCase());

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function cell(value, r, label) {
  const td = el("td");
  td.dataset.label = label;
  td.append(el("span", fmt(value), "value"));
  if (r) {
    td.append(el("span", `rank ${r.rank} of ${r.of}`, "rank"));
    const bar = el("span", undefined, "bar");
    const fill = el("span");
    fill.style.width = `${(100 * (r.of - r.rank + 1)) / r.of}%`;
    bar.append(fill);
    td.append(bar);
  }
  return td;
}

const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs, text) {
  const e = document.createElementNS(SVG, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
}

// One strip per profile measure: every area as a faint dot, the two chosen areas on top.
function chart(z, a, b, choose, weights) {
  const x = v => 150 + ((Math.max(-3, Math.min(3, v)) + 3) / 6) * 440;
  const root = svg("svg", { viewBox: "0 0 600 322", role: "img", "aria-label": "Where each area sits on the seven matching measures" });
  root.append(svg("text", { x: x(0), y: 14, "text-anchor": "middle" }, "average area"));
  root.append(svg("text", { x: 150, y: 14 }, "lower"), svg("text", { x: 590, y: 14, "text-anchor": "end" }, "higher"));
  root.append(svg("line", { x1: x(0), x2: x(0), y1: 20, y2: 314, class: "mid" }));
  PROFILE.forEach((m, i) => {
    const y = 40 + i * 42;
    const row = svg("g", weights[i] ? {} : { class: "off" });
    root.append(row);
    row.append(svg("text", { x: 0, y: y + 4 }, m.label), svg("line", { x1: 150, x2: 590, y1: y, y2: y, class: "axis" }));
    for (const [name, values] of z) {
      if (values[i] === null) continue;
      const dot = svg("circle", { cx: x(values[i]), cy: y, r: 6, class: "all" });
      dot.append(svg("title", {}, `${title(name)} (click to compare)`));
      dot.addEventListener("click", () => choose(name));
      row.append(dot);
    }
    const va = z.get(a)[i];
    const vb = z.get(b)[i];
    if (va !== null && vb !== null) row.append(svg("line", { x1: x(va), x2: x(vb), y1: y, y2: y, class: "gap" }));
    if (va !== null) row.append(svg("circle", { cx: x(va), cy: y, r: 9, class: "first" }));
    if (vb !== null) row.append(svg("rect", { x: x(vb) - 7, y: y - 7, width: 14, height: 14, class: "second" }));
  });
  return root;
}

// Two views of the same outlines: the whole state, and metropolitan Adelaide where areas are small.
const METRO = ["CITY OF ADELAIDE", "CITY OF PLAYFORD", "CITY OF ONKAPARINGA", "CITY OF PORT ADELAIDE ENFIELD", "CITY OF TEA TREE GULLY"];
function maps(shapes, choose) {
  const views = [["All of South Australia", "state"], ["Metropolitan Adelaide", "metro"]].map(([caption, id]) => {
    const figure = el("figure");
    const root = svg("svg", { role: "img", "aria-label": `Map of council areas: ${caption}` });
    for (const [name, d] of Object.entries(shapes)) {
      const path = svg("path", { d, "data-lga": name, "fill-rule": "evenodd", "vector-effect": "non-scaling-stroke" });
      path.append(svg("title", {}, `${title(name)} (click to compare)`));
      path.addEventListener("click", () => choose(name));
      root.append(path);
    }
    figure.append(root, el("figcaption", caption));
    return { id, figure, root };
  });
  $("#map").replaceChildren(...views.map(v => v.figure));
  for (const { id, root } of views) {
    const boxes = [...root.querySelectorAll("path")].filter(p => id === "state" || METRO.includes(p.dataset.lga)).map(p => p.getBBox());
    const x = Math.min(...boxes.map(b => b.x));
    const y = Math.min(...boxes.map(b => b.y));
    const w = Math.max(...boxes.map(b => b.x + b.width)) - x;
    const h = Math.max(...boxes.map(b => b.y + b.height)) - y;
    root.setAttribute("viewBox", `${x - w * 0.02} ${y - h * 0.02} ${w * 1.04} ${h * 1.04}`);
  }
  return (a, b, alike) => {
    for (const { root } of views)
      for (const p of root.querySelectorAll("path")) {
        const n = p.dataset.lga;
        p.setAttribute("class", n === a ? "first" : n === b ? "second" : alike.includes(n) ? "alike" : "");
      }
  };
}

async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const [{ lgas }, shapes] = await Promise.all([load("data/public.json"), load("data/boundaries.json")]);
  const byName = new Map(lgas.map(a => [a.lga, a]));
  const selects = [$("#a"), $("#b")];
  const sorted = [...byName.keys()].sort();
  const z = profile(lgas);
  for (const s of selects) s.append(...sorted.map(n => new Option(title(n), n)));

  const q = new URLSearchParams(location.search);
  selects[0].value = byName.has(q.get("a")) ? q.get("a") : sorted[0];
  selects[1].value = byName.has(q.get("b")) ? q.get("b") : similar(lgas, byName.get(selects[0].value), 1)[0].lga;

  let weights = weightsFromQuery(q);
  const choose = name => {
    selects[1].value = name;
    render();
  };
  const paint = maps(shapes, choose);

  const sliders = PROFILE.map((m, i) => {
    const input = el("input");
    input.type = "range";
    input.min = 0;
    input.max = 3;
    input.step = 0.5;
    input.value = weights[i];
    const out = el("output", `${weights[i]}×`);
    const label = el("label");
    label.append(el("span", m.label), input, out);
    input.addEventListener("input", () => {
      weights[i] = Number(input.value);
      render();
    });
    $("#weights").append(label);
    return { input, out };
  });
  const presets = PRESETS.map(p => {
    const btn = el("button", p.label);
    btn.type = "button";
    btn.addEventListener("click", () => {
      weights = [...p.weights];
      sliders.forEach((s, i) => (s.input.value = weights[i]));
      render();
    });
    $("#presets").append(btn);
    return { btn, p };
  });

  let current;
  function render() {
    const [a, b] = selects.map(s => byName.get(s.value));
    const names = [title(a.lga), title(b.lga)];
    current = { rows: compare(lgas, a, b), names };
    history.replaceState(null, "", `?${new URLSearchParams({ a: a.lga, b: b.lga, ...weightsToQuery(weights) })}`);
    $("#ha").textContent = names[0];
    $("#hb").textContent = names[1];
    $("#rows").replaceChildren(
      ...current.rows.map(r => {
        const tr = el("tr");
        const th = el("th", r.label);
        th.scope = "row";
        tr.append(th, cell(r.a, r.rankA, names[0]), cell(r.b, r.rankB, names[1]));
        return tr;
      }),
    );
    $("#chart").replaceChildren(chart(z, a.lga, b.lga, choose, weights));
    sliders.forEach((s, i) => (s.out.textContent = `${weights[i]}×`));
    let preset = "Custom weights";
    for (const { btn, p } of presets) {
      const on = p.weights.every((w, i) => w === weights[i]);
      btn.setAttribute("aria-pressed", on);
      if (on) preset = p.label;
    }
    $("#k1").textContent = names[0];
    $("#k2").textContent = names[1];
    const d = distance(z.get(a.lga), z.get(b.lga), weights);
    $("#dist").textContent = !weights.some(w => w) ? "All weights are zero, so there is nothing to match on." : d.used >= needed(weights) ? `Weighted profile distance ${d.distance.toFixed(2)} over ${d.used} measures (0 means identical).` : "Too little shared data to measure distance.";
    const gaps = biggestGaps(current.rows);
    $("#summary").textContent = gaps.length
      ? `Biggest differences: ${gaps.map(g => `${g.label} (${fmt(g.a)} vs ${fmt(g.b)})`).join(" and ")}.`
      : "No ranked differences between these two areas.";
    $("#simh").textContent = `Areas most like ${names[0]}`;
    const alike = similar(lgas, a, 3, weights);
    paint(a.lga, b.lga, alike.map(s => s.lga));
    const missing = PROFILE.filter((m, i) => weights[i] && z.get(a.lga)[i] === null).map(m => m.label);
    const used = PROFILE.map((m, i) => `${m.label} ${weights[i]}×`).join(", ");
    $("#brief-head").textContent = `Decision brief: ${names[0]} and ${names[1]}. Prepared ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}.`;
    $("#brief-weights").textContent = `Matching: ${preset} (${used}).`;
    $("#brief-check").textContent = `Data check: ${lgas.length} areas loaded, ${lgas.filter(l => shapes[l.lga]).length} matched to a boundary. ${current.rows.filter(r => r.rankA && r.rankB).length} of ${current.rows.length} measures are ranked for both chosen areas.`;
    $("#brief-sim").textContent = alike.length ? `Most similar to ${names[0]}: ${alike.map(s => `${title(s.lga)} (${s.distance.toFixed(2)})`).join(", ")}.${missing.length ? ` Skipped, no usable figure: ${missing.join(", ")}.` : ""}` : "No similar areas with these weights.";
    $("#simnote").textContent = missing.length ? `${names[0]} has no usable figure for ${missing.join(", ")}, so matching skips it.` : "";
    $("#sim").replaceChildren(
      ...alike.map(s => {
        const li = el("li");
        const btn = el("button", `Compare with ${title(s.lga)}`);
        btn.type = "button";
        btn.addEventListener("click", () => {
          selects[1].value = s.lga;
          render();
        });
        li.append(btn);
        return li;
      }),
    );
  }

  selects.forEach(s => s.addEventListener("change", render));
  $("#csv").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([toCsv(current.rows, ...current.names)], { type: "text/csv" }));
    const link = el("a");
    link.href = url;
    link.download = "sa-area-compare.csv";
    link.click();
    URL.revokeObjectURL(url);
  });
  $("#print").addEventListener("click", () => window.print());
  $("#link").addEventListener("click", async e => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(location.href);
      btn.textContent = "Copied!";
    } catch {
      btn.textContent = "Copy the address bar";
    }
    setTimeout(() => (btn.textContent = "Copy link"), 2000);
  });
  render();
}

main().catch(e => {
  $("#error").textContent = `Could not load the data (${e.message}). Serve this folder over HTTP and reload.`;
});
