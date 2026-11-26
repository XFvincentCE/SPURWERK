import { parseGPX, DEMOS } from "./gpx.js";
import { render, THEMES, STATIONS, W, H } from "./poster.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const DEFAULT_TEXT = {
  run: { title: "Halbmarathon", brand: "Erster Halbmarathon" },
  trail: { title: "Albtrauf Trail", brand: "Trail · 25 km" },
  bike: { title: "Radmarathon", brand: "Zwei Pässe, ein Tag" },
  tri: { title: "Mitteldistanz", brand: "Swim · Bike · Run" },
  hybrid: { title: "Hybrid Race", brand: "8 Läufe · 8 Stationen" },
};

const state = {
  sport: "run", theme: "minimal",
  opts: { colorBy: "speed", elevation: true, splits: true },
  text: {}, data: { main: null, swim: null, bike: null, run: null,
    hybrid: { runs: Array(8).fill(""), stations: Array(8).fill(""), names: [...STATIONS], roxzone: "6:40" } },
};

/* ---------- Rendern ---------- */
let raf;
function draw() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    $$("[data-t]").forEach((i) => (state.text[i.dataset.t] = i.value));
    $("#poster").innerHTML = render(state);
  });
}

function setSport(s) {
  state.sport = s;
  $$("#sport button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === s));
  $$("[data-for]").forEach((el) => (el.hidden = !el.dataset.for.split(" ").includes(s)));
  const t = DEFAULT_TEXT[s];
  $('[data-t="title"]').value = t.title; $('[data-t="brand"]').value = t.brand;
  $("#colorBy").disabled = s === "hybrid";
  // Noch keine eigenen Daten für diese Sportart → Demo zeigen
  const own = s === "tri" ? state.data.bike || state.data.run : s === "hybrid" ? state.data.hybrid.runs.some(Boolean) : state.data.main && !state.data.main.demo;
  if (!own) loadDemo(); else draw();
}

/* ---------- Daten laden ---------- */
function showError(msg) { const e = $("#err"); e.textContent = msg || ""; e.hidden = !msg; }

async function loadFile(file, slot, label) {
  showError();
  try {
    const a = parseGPX(await file.text());
    const target = state.sport === "tri" ? slot : "main";
    state.data[target] = a;
    label.classList.add("ok");
    label.querySelector("span").innerHTML = `<b>${file.name}</b><br><small>${(a.total / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} km${a.hasTime ? "" : " · ohne Zeitangaben"}${a.hasHr ? " · mit Puls" : ""}</small>`;
    if (target === "main") {
      if (a.start) $('[data-t="date"]').value = a.start.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
      if (a.name && a.name.length < 40) $('[data-t="title"]').value = a.name;
      if (!a.hasTime && state.opts.colorBy === "speed") { $("#colorBy").value = a.hasEle ? "ele" : "solid"; state.opts.colorBy = $("#colorBy").value; }
    }
    draw();
  } catch (e) { showError(e.message); }
}

$$(".drop").forEach((label) => {
  const input = label.querySelector("input");
  input.addEventListener("change", () => input.files[0] && loadFile(input.files[0], input.dataset.slot, label));
  label.addEventListener("dragover", (e) => { e.preventDefault(); label.classList.add("over"); });
  label.addEventListener("dragleave", () => label.classList.remove("over"));
  label.addEventListener("drop", (e) => { e.preventDefault(); label.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) loadFile(f, input.dataset.slot, label); });
});

const DEMO_HYBRID = { runs: ["4:18", "4:41", "4:52", "4:47", "4:58", "5:04", "5:11", "5:02"], stations: ["4:26", "3:12", "4:55", "5:40", "4:38", "1:52", "4:21", "6:05"] };
function loadDemo() {
  showError();
  const s = state.sport;
  if (s === "tri") { state.data.swim = DEMOS.swim(); state.data.bike = DEMOS.triBike(); state.data.run = DEMOS.triRun(); }
  else if (s === "hybrid") { Object.assign(state.data.hybrid, DEMO_HYBRID); syncHybridInputs(); }
  else { state.data.main = DEMOS[s](); state.data.main.demo = true; }
  if (s !== "hybrid") $('[data-t="date"]').value = s === "tri" ? "5. Juli 2026" : "12. Oktober 2026";
  draw();
}
$("#demo").onclick = loadDemo;

/* ---------- Hybrid-Eingaben ---------- */
function buildHybridInputs() {
  const h = state.data.hybrid;
  $("#hybridInputs").innerHTML = `<span></span><span class="hd">Station</span><span class="hd">Lauf</span><span class="hd">Station</span>` +
    h.names.map((n, i) => `<span class="n">${i + 1}</span><input data-hn="${i}" value="${n}" aria-label="Name Station ${i + 1}"><input data-hr="${i}" placeholder="4:30" aria-label="Lauf ${i + 1}"><input data-hs="${i}" placeholder="4:30" aria-label="Zeit Station ${i + 1}">`).join("");
  $("#hybridInputs").addEventListener("input", (e) => {
    const t = e.target, d = t.dataset;
    if (d.hn != null) h.names[d.hn] = t.value; if (d.hr != null) h.runs[d.hr] = t.value; if (d.hs != null) h.stations[d.hs] = t.value;
    draw();
  });
  $('[data-h="roxzone"]').addEventListener("input", (e) => { h.roxzone = e.target.value; draw(); });
}
function syncHybridInputs() {
  const h = state.data.hybrid;
  $$("[data-hr]").forEach((i) => (i.value = h.runs[i.dataset.hr])); $$("[data-hs]").forEach((i) => (i.value = h.stations[i.dataset.hs]));
}

/* ---------- Design ---------- */
$("#themes").innerHTML = Object.entries(THEMES).map(([k, t]) =>
  `<button data-v="${k}" aria-pressed="${k === state.theme}"><span class="sw" style="background:${t.bg}"><i style="background:linear-gradient(90deg,${t.ramp.join(",")})"></i></span>${t.name}</button>`).join("");
$("#themes").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; state.theme = b.dataset.v; $$("#themes button").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); };
$("#sport").onclick = (e) => { const b = e.target.closest("button"); if (b) setSport(b.dataset.v); };
$("#colorBy").onchange = (e) => { state.opts.colorBy = e.target.value; draw(); };
$("#optEle").onchange = (e) => { state.opts.elevation = e.target.checked; draw(); };
$("#optSplits").onchange = (e) => { state.opts.splits = e.target.checked; draw(); };
document.addEventListener("input", (e) => { if (e.target.matches("[data-t]")) draw(); });

/* ---------- Export ---------- */
const PX = { A4: 2480, A3: 3508, A2: 3508 * 1.25 }; // A2 mit ~200 dpi, damit Browser nicht an Canvas-Grenzen stoßen
const fileName = (ext) => (($('[data-t="title"]').value || "poster").toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-").replace(/^-|-$/g, "") || "poster") + "-" + $("#format").value + "." + ext;
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

let fontCache;
async function embeddedFonts() {
  if (fontCache !== undefined) return fontCache;
  try {
    const href = $('link[href*="fonts.googleapis"]').href;
    let css = await (await fetch(href)).text();
    const blocks = css.split("/*").filter((b) => /^\s*latin\s*\*\//.test(b)).map((b) => "/*" + b);
    css = blocks.join("\n");
    for (const [, url] of css.matchAll(/url\((https:[^)]+)\)/g)) {
      const buf = await (await fetch(url)).blob();
      const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(buf); });
      css = css.replace(url, data);
    }
    fontCache = css;
  } catch { fontCache = ""; }
  return fontCache;
}
async function svgWithFonts() {
  const fonts = await embeddedFonts();
  return render(state).replace("<defs>", `<defs><style>${fonts}</style>`);
}

$("#svg").onclick = async () => download(new Blob([await svgWithFonts()], { type: "image/svg+xml" }), fileName("svg"));

$("#png").onclick = async (e) => {
  const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Wird erstellt …";
  try {
    const w = Math.round(PX[$("#format").value]), h = Math.round(w * (H / W));
    const url = URL.createObjectURL(new Blob([await svgWithFonts()], { type: "image/svg+xml" }));
    const img = new Image(); img.decoding = "async";
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    c.toBlob((b) => download(b, fileName("png")), "image/png");
    $("#exportHint").textContent = `${w} × ${h} Pixel erstellt.`;
  } catch { showError("PNG-Export fehlgeschlagen. Bitte SVG oder PDF verwenden."); }
  btn.disabled = false; btn.textContent = "PNG in Druckqualität";
};

$("#pdf").onclick = () => {
  $("#printSize").textContent = `@page { size: ${$("#format").value} portrait; margin: 0; }`;
  $("#exportHint").textContent = "Im Druckdialog „Als PDF speichern“ wählen und Ränder auf „Keine“ stellen.";
  window.print();
};

/* ---------- Start ---------- */
buildHybridInputs();
setSport("run");
