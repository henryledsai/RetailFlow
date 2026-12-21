const $ = (id) => document.getElementById(id),
  main = $("app"),
  M = D.metrics;
let en = new URLSearchParams(location.search).get("lang") === "en",
  page = 0;
const t = (v, e) => (en ? e : v),
  fmt = (n, k = 0) =>
    n == null
      ? "—"
      : n.toLocaleString(en ? "en-US" : "vi-VN", {
          minimumFractionDigits: k,
          maximumFractionDigits: k,
        }),
  pct = (n, k = 1) => fmt(n * 100, k) + "%",
  c = "var(--c)",
  o = "#ed722f",
  ink = "#223c43",
  blue = "#5773ca";
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const headingBlock = (k, h, p, tools = "") =>
  `<div class="row top"><div><div class="over">${k}</div><h1>${h}</h1><p>${p}</p></div><div class="controls">${tools}</div></div>`;
const tiles = (...arr) =>
  '<div class="tiles">' +
  arr
    .map(
      ([k, v, s]) =>
        `<div class="tile"><span>${k}</span><b>${v}</b><small>${s}</small></div>`,
    )
    .join("") +
  "</div>";
const box = (title, content) =>
  `<section class="box"><h2>${title}</h2>${content}</section>`;
const pair = (a, b, cls = "layout") => `<div class="${cls}">${a}${b}</div>`;
const note = (a) => `<div class="note">${a}</div>`;
const bar = (label, val, p, color = c) =>
  `<div class="item"><div class="row"><span>${label}</span><b>${val}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, p * 100))}%;background:${color}"></i></div></div>`;
const select = (id, arr, v, fn) =>
  `<select aria-label="${id}" id="${id}" onchange="${fn}">` +
  arr
    .map((a) => {
      let [x, y] = Array.isArray(a) ? a : [a, a];
      return `<option value="${x}" ${x == v ? "selected" : ""}>${y}</option>`;
    })
    .join("") +
  "</select>";
const btn = (label, fn, on = false) =>
  `<button class="${on ? "accent" : ""}" onclick="${fn}">${label}</button>`;
const table = (h, r) =>
  `<div class="scroll"><table><thead><tr>${h.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${r.map((row) => "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
const legend = (arr) =>
  '<div class="legend">' +
  arr
    .map(
      ([label, color]) =>
        `<span><i style="background:${color}"></i>${label}</span>`,
    )
    .join("") +
  "</div>";
const line = (x, y, u, v, color, dash = "") =>
  `<path d="M${x} ${y}L${u} ${v}" stroke="${color}" stroke-dasharray="${dash}"/>`;
const txt = (x, y, s, a = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const svg = (w, h, b) =>
  `<svg viewBox="0 0 ${w} ${h}" class="plot" role="img" aria-label="${t("Biểu đồ dữ liệu", "Data chart")}">${b}</svg>`;
function plot(
  labels,
  series,
  { area, band, marks = [], shade = [], scale = 1 } = {},
) {
  let w = innerWidth < 680 ? Math.max(265, innerWidth * 0.92 - 36) : 690,
    h = w < 500 ? 226 : 265;
  let max = Math.max(1, ...series.flatMap((s) => s[2]), ...(band?.[1] || [])),
    step = 10 ** Math.floor(Math.log10(max / 4));
  max = Math.ceil(max / (step * 2)) * step * 2;
  let x = (i) => 43 + ((w - 68) * i) / Math.max(1, labels.length - 1),
    y = (v) => h - 30 - ((h - 51) * v) / max;
  let path = (a) => a.map((v, i) => x(i) + "," + y(v)).join(" ");
  let b = "";
  for (let i = 0; i < 5; i++) {
    let v = (max * i) / 4;
    b +=
      line(43, y(v), w - 25, y(v), "#dde3df", "4 4") +
      txt(
        36,
        y(v) + 4,
        fmt(v / scale, scale === 1 ? (max < 10 ? 2 : 0) : 1),
        "end",
      );
  }
  for (
    let i = 0;
    i < labels.length;
    i += Math.ceil(labels.length / (w < 500 ? 5 : 9))
  )
    b += txt(x(i), h - 8, labels[i]);
  for (let [l, r] of shade)
    b += `<rect x="${x(l)}" y="17" width="${x(r) - x(l)}" height="${h - 47}" fill="${o}" opacity=".12"/>`;
  if (area)
    b += `<polygon points="${x(0)},${y(0)} ${path(area)} ${x(area.length - 1)},${y(0)}" fill="${c}" opacity=".09"/>`;
  if (band)
    b += `<polygon points="${path(band[0])} ${path(band[1]).split(" ").reverse().join(" ")}" fill="${c}" opacity=".13"/>`;
  series.forEach(([label, color, a], j) => {
    let p = a
      .map((v, i) =>
        v == null
          ? ""
          : (i && a[i - 1] != null ? "L" : "M") + x(i) + " " + y(v),
      )
      .join("");
    b += `<path stroke="${color}" d="${p}" fill="none" stroke-width="${j === 0 ? 2.7 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    a.forEach((v, i) => {
      if (v != null && (a.length < 35 || marks.includes(i)))
        b += `<circle cx="${x(i)}" cy="${y(v)}" r="${marks.includes(i) && !j ? 5 : 3}" fill="${marks.includes(i) && !j ? o : color}" stroke="white"><title>${labels[i]} · ${label} · ${fmt(v, 1)}</title></circle>`;
    });
  });
  return legend(series) + svg(w, h, b);
}
function draw() {
  document.documentElement.lang = en ? "en" : "vi";
  $("lang").textContent = en ? "VI" : "EN";
  $("lang").setAttribute("aria-label", en ? "VI — Chuyển sang tiếng Việt" : "EN — Switch to English");
  $("nav").innerHTML = tabs()
    .map((s, i) =>
      btn(s, "page=" + i + ";draw()", false).replace(
        'class=""',
        'class="' + (page === i ? "active" : "") + '"',
      ),
    )
    .join("");
  main.innerHTML = view();
}
$("lang").onclick = () => {
  en = !en;
  const url = new URL(location.href);
  if (en) url.searchParams.set("lang", "en");
  else url.searchParams.delete("lang");
  if (location.protocol.startsWith("http")) history.replaceState(history.state, "", url);
  draw();
};
let timer;
window.onresize = () => {
  clearTimeout(timer);
  timer = setTimeout(draw, 120);
};
draw();
