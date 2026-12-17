import { PROFILE, compare, similar, profile, distance, biggestGaps, toCsv } from "./compare.mjs";

const $ = s => document.querySelector(s);
const fmt = v => (v === null || v === undefined ? "no data" : typeof v === "number" ? v.toLocaleString("en-AU") : v);
const title = s => s.toLowerCase().replace(/(^|[\s(-])\w/g, c => c.toUpperCase()).replace(/\bDc\b/g, "DC");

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
function chart(z, a, b, choose) {
  const x = v => 150 + ((Math.max(-3, Math.min(3, v)) + 3) / 6) * 440;
  const root = svg("svg", { viewBox: "0 0 600 280", role: "img", "aria-label": "Where each area sits on the six matching measures" });
  root.append(svg("text", { x: x(0), y: 14, "text-anchor": "middle" }, "average area"));
  root.append(svg("text", { x: 150, y: 14 }, "lower"), svg("text", { x: 590, y: 14, "text-anchor": "end" }, "higher"));
  root.append(svg("line", { x1: x(0), x2: x(0), y1: 20, y2: 272, class: "mid" }));
  PROFILE.forEach((m, i) => {
    const y = 40 + i * 42;
    root.append(svg("text", { x: 0, y: y + 4 }, m.label), svg("line", { x1: 150, x2: 590, y1: y, y2: y, class: "axis" }));
    for (const [name, values] of z) {
      if (values[i] === null) continue;
      const dot = svg("circle", { cx: x(values[i]), cy: y, r: 6, class: "all" });
      dot.append(svg("title", {}, `${title(name)} (click to compare)`));
      dot.addEventListener("click", () => choose(name));
      root.append(dot);
    }
    const va = z.get(a)[i];
    const vb = z.get(b)[i];
    if (va !== null && vb !== null) root.append(svg("line", { x1: x(va), x2: x(vb), y1: y, y2: y, class: "gap" }));
    if (va !== null) root.append(svg("circle", { cx: x(va), cy: y, r: 9, class: "first" }));
    if (vb !== null) root.append(svg("rect", { x: x(vb) - 7, y: y - 7, width: 14, height: 14, class: "second" }));
  });
  return root;
}

async function main() {
  const res = await fetch("data/public.json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { lgas } = await res.json();
  const byName = new Map(lgas.map(a => [a.lga, a]));
  const selects = [$("#a"), $("#b")];
  const sorted = [...byName.keys()].sort();
  const z = profile(lgas);
  for (const s of selects) s.append(...sorted.map(n => new Option(title(n), n)));

  const q = new URLSearchParams(location.search);
  selects[0].value = byName.has(q.get("a")) ? q.get("a") : sorted[0];
  selects[1].value = byName.has(q.get("b")) ? q.get("b") : similar(lgas, byName.get(selects[0].value), 1)[0].lga;

  let current;
  function render() {
    const [a, b] = selects.map(s => byName.get(s.value));
    const names = [title(a.lga), title(b.lga)];
    current = { rows: compare(lgas, a, b), names };
    history.replaceState(null, "", `?${new URLSearchParams({ a: a.lga, b: b.lga })}`);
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
    $("#chart").replaceChildren(
      chart(z, a.lga, b.lga, name => {
        selects[1].value = name;
        render();
      }),
    );
    $("#k1").textContent = names[0];
    $("#k2").textContent = names[1];
    const d = distance(z.get(a.lga), z.get(b.lga));
    $("#dist").textContent = d.used >= 4 ? `Profile distance ${d.distance.toFixed(2)} over ${d.used} measures (0 means identical).` : "Too little shared data to measure distance.";
    const gaps = biggestGaps(current.rows);
    $("#summary").textContent = gaps.length
      ? `Biggest differences: ${gaps.map(g => `${g.label} (${fmt(g.a)} vs ${fmt(g.b)})`).join(" and ")}.`
      : "No ranked differences between these two areas.";
    $("#simh").textContent = `Areas most like ${names[0]}`;
    $("#sim").replaceChildren(
      ...similar(lgas, a).map(s => {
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
  render();
}

main().catch(e => {
  $("#error").textContent = `Could not load the data (${e.message}). Serve this folder over HTTP and reload.`;
});
