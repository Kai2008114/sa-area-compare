import { compare, similar, toCsv } from "./compare.mjs";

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

async function main() {
  const res = await fetch("data/public.json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { lgas } = await res.json();
  const byName = new Map(lgas.map(a => [a.lga, a]));
  const selects = [$("#a"), $("#b")];
  const sorted = [...byName.keys()].sort();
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
