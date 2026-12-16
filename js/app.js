import { parseGPX, DEMOS } from "./gpx.js";
import { render, mapSlots, fit, THEMES, STATIONS, W, H } from "./poster.js";
import { loadMap } from "./map.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const DEFAULT_TEXT = {
  run: { title: "Stadtlauf", brand: "Mein erster Halbmarathon" },
  trail: { title: "Achalm Trail", brand: "Trail · Schwäbische Alb" },
  bike: { title: "Albrunde", brand: "Zwei Anstiege, ein Tag" },
  tri: { title: "Mitteldistanz", brand: "Swim · Bike · Run" },
  hybrid: { title: "Hybrid Race", brand: "8 Läufe · 8 Stationen" },
};

const state = {
  sport: "run", theme: "papier",
  opts: { colorBy: "solid", elevation: true, stats: true },
  text: {}, maps: {},
  data: { main: null, swim: null, bike: null, run: null,
    hybrid: { runs: Array(8).fill(""), stations: Array(8).fill(""), names: [...STATIONS], roxzone: "6:40" } },
};

/* ---------- Rendern & Karten ---------- */
let raf;
function draw() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    $$("[data-t]").forEach((i) => (state.text[i.dataset.t] = i.value));
    $("#poster").innerHTML = render(state);
  });
}

let mapToken = 0;
async function refreshMaps() {
  const token = ++mapToken, slots = mapSlots(state);
  state.maps = {};
  draw();
  if (!slots.length) { $("#mapStatus").textContent = ""; return; }
  $("#mapStatus").textContent = "Karte wird geladen …";
  const results = await Promise.allSettled(slots.map(async (sl) => {
    const f = fit(sl.a, sl.box, sl.pad);
    state.maps[sl.key] = await loadMap(f.bbox, f.spanKm);
  }));
  if (token !== mapToken) return;
  const failed = results.filter((r) => r.status === "rejected").length;
  $("#mapStatus").textContent = failed ? "Karte konnte nicht geladen werden – Poster ohne Straßen. Später erneut versuchen." : "";
  draw();
}

function setSport(s) {
  state.sport = s;
  $$("#sport button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === s));
  $$("[data-for]").forEach((el) => (el.hidden = !el.dataset.for.split(" ").includes(s)));
  const t = DEFAULT_TEXT[s];
  $('[data-t="title"]').value = t.title; $('[data-t="brand"]').value = t.brand;
  $("#colorBy").disabled = s === "hybrid";
  const own = s === "tri" ? state.data.bike || state.data.run : s === "hybrid" ? state.data.hybrid.runs.some(Boolean) : state.data.main && !state.data.main.demo;
  return !own ? loadDemo() : refreshMaps();
}

/* ---------- Daten ---------- */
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
    }
    refreshMaps();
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
async function loadDemo() {
  showError();
  const s = state.sport;
  try {
    if (s === "tri") [state.data.swim, state.data.bike, state.data.run] = await Promise.all([DEMOS.swim(), DEMOS.triBike(), DEMOS.triRun()]);
    else if (s === "hybrid") { Object.assign(state.data.hybrid, DEMO_HYBRID); syncHybridInputs(); }
    else { state.data.main = await DEMOS[s](); state.data.main.demo = true; }
  } catch { showError("Demo-Daten konnten nicht geladen werden. Läuft die Seite über einen lokalen Server?"); }
  $('[data-t="date"]').value = s === "tri" || s === "hybrid" ? "5. Juli 2026" : "12. Oktober 2026";
  $('[data-t="location"]').value = s === "tri" ? "Tübingen" : "Reutlingen";
  return refreshMaps();
}
$("#demo").onclick = loadDemo;

/* ---------- Hybrid ---------- */
function buildHybridInputs() {
  const h = state.data.hybrid;
  $("#hybridInputs").innerHTML = `<span></span><span class="hd">Station</span><span class="hd">Lauf</span><span class="hd">Station</span>` +
    h.names.map((n, i) => `<span class="n">${i + 1}</span><input data-hn="${i}" value="${n}" aria-label="Name Station ${i + 1}"><input data-hr="${i}" placeholder="4:30" aria-label="Lauf ${i + 1}"><input data-hs="${i}" placeholder="4:30" aria-label="Zeit Station ${i + 1}">`).join("");
  $("#hybridInputs").addEventListener("input", (e) => {
    const d = e.target.dataset;
    if (d.hn != null) h.names[d.hn] = e.target.value; if (d.hr != null) h.runs[d.hr] = e.target.value; if (d.hs != null) h.stations[d.hs] = e.target.value;
    draw();
  });
  $('[data-h="roxzone"]').addEventListener("input", (e) => { h.roxzone = e.target.value; draw(); });
}
function syncHybridInputs() {
  const h = state.data.hybrid;
  $$("[data-hr]").forEach((i) => (i.value = h.runs[i.dataset.hr])); $$("[data-hs]").forEach((i) => (i.value = h.stations[i.dataset.hs]));
}

/* ---------- Design & Ansicht ---------- */
$("#themes").innerHTML = Object.entries(THEMES).map(([k, t]) =>
  `<button data-v="${k}" aria-pressed="${k === state.theme}"><span class="sw" style="background:${t.bg}"><i style="background:${t.route}"></i></span>${t.name}</button>`).join("");
$("#themes").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; state.theme = b.dataset.v; $$("#themes button").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); };
$("#sport").onclick = (e) => { const b = e.target.closest("button"); if (b) setSport(b.dataset.v); };
$("#view").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $$("#view button").forEach((x) => x.setAttribute("aria-pressed", x === b)); $(".stage").classList.toggle("wall", b.dataset.v === "wall"); };
$("#colorBy").onchange = (e) => { state.opts.colorBy = e.target.value; draw(); };
$("#optEle").onchange = (e) => { state.opts.elevation = e.target.checked; draw(); };
$("#optStats").onchange = (e) => { state.opts.stats = e.target.checked; draw(); };
document.addEventListener("input", (e) => { if (e.target.matches("[data-t]")) draw(); });

/* ---------- Export ---------- */
const PX = { A4: 2480, A3: 3508, A2: 4385 };
const slug = () => ($('[data-t="title"]').value || "poster").toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-").replace(/^-|-$/g, "") || "poster";
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

let fontCache;
async function embeddedFonts() {
  if (fontCache !== undefined) return fontCache;
  try {
    let css = await (await fetch($('link[href*="fonts.googleapis"]').href)).text();
    css = css.split("/*").filter((b) => /^\s*latin\s*\*\//.test(b)).map((b) => "/*" + b).join("\n");
    for (const [, url] of css.matchAll(/url\((https:[^)]+)\)/g)) {
      const blob = await (await fetch(url)).blob();
      css = css.replace(url, await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }));
    }
    fontCache = css;
  } catch { fontCache = ""; }
  return fontCache;
}
const svgWithFonts = async () => render(state).replace("<defs>", `<defs><style>${await embeddedFonts()}</style>`);

async function posterCanvas(width) {
  const url = URL.createObjectURL(new Blob([await svgWithFonts()], { type: "image/svg+xml" }));
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const c = document.createElement("canvas"); c.width = width; c.height = Math.round(width * (H / W));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c;
}
async function busy(btn, label, fn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = label;
  try { await fn(); } catch { showError("Export fehlgeschlagen. Bitte erneut versuchen oder SVG/PDF verwenden."); }
  btn.disabled = false; btn.textContent = old;
}

$("#svg").onclick = async () => download(new Blob([await svgWithFonts()], { type: "image/svg+xml" }), `${slug()}.svg`);
$("#png").onclick = (e) => busy(e.currentTarget, "Wird erstellt …", async () => {
  const c = await posterCanvas(PX[$("#format").value]);
  c.toBlob((b) => download(b, `${slug()}-${$("#format").value}.png`), "image/png");
  $("#exportHint").textContent = `${c.width} × ${c.height} Pixel erstellt.`;
});
$("#pdf").onclick = () => {
  $("#printSize").textContent = `@page { size: ${$("#format").value} portrait; margin: 0; }`;
  $("#exportHint").textContent = "Im Druckdialog „Als PDF speichern“ wählen und Ränder auf „Keine“ stellen.";
  window.print();
};

/** Produktbild 2000 × 2000: Poster im Rahmen an einer Wand – für Etsy & Instagram. */
async function mockupCanvas() {
  const S = 2000, poster = await posterCanvas(1300);
  const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d");
  const wall = g.createLinearGradient(0, 0, S * 0.3, S); wall.addColorStop(0, "#ece8e1"); wall.addColorStop(1, "#d9d3c9");
  g.fillStyle = wall; g.fillRect(0, 0, S, S);
  const light = g.createRadialGradient(S * 0.3, S * 0.15, 50, S * 0.3, S * 0.15, S * 1.1); light.addColorStop(0, "rgba(255,255,255,0.35)"); light.addColorStop(1, "rgba(0,0,0,0.12)");
  g.fillStyle = light; g.fillRect(0, 0, S, S);
  const fw = 940, fh = Math.round(fw * 1.4142), fx = (S - fw) / 2, fy = (S - fh) / 2 - 10, frame = 26, mat = 70;
  g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 60; g.shadowOffsetX = 18; g.shadowOffsetY = 30;
  g.fillStyle = "#1c1b19"; g.fillRect(fx, fy, fw, fh); g.restore();
  g.fillStyle = "#fbfaf7"; g.fillRect(fx + frame, fy + frame, fw - 2 * frame, fh - 2 * frame);
  const ix = fx + frame + mat, iw = fw - 2 * (frame + mat), ih = Math.round(iw * 1.4142), iy = fy + (fh - ih) / 2;
  g.save(); g.shadowColor = "rgba(0,0,0,0.25)"; g.shadowBlur = 6; g.shadowOffsetY = 2; g.drawImage(poster, ix, iy, iw, ih); g.restore();
  const glass = g.createLinearGradient(fx, fy, fx + fw, fy + fh); glass.addColorStop(0, "rgba(255,255,255,0.10)"); glass.addColorStop(0.45, "rgba(255,255,255,0)"); glass.addColorStop(1, "rgba(255,255,255,0.04)");
  g.fillStyle = glass; g.fillRect(fx + frame, fy + frame, fw - 2 * frame, fh - 2 * frame);
  return c;
}

/** Vorschau für die Kundenfreigabe: klein und mit Wasserzeichen, damit sie nicht als Druckdatei taugt. */
async function previewCanvas() {
  const c = await posterCanvas(1100), g = c.getContext("2d");
  g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-Math.PI / 5);
  g.font = "700 90px Inter, Arial, sans-serif"; g.textAlign = "center"; g.fillStyle = "rgba(128,128,128,0.30)";
  for (let y = -1100; y <= 1100; y += 280) g.fillText("VORSCHAU · SPURWERK", 0, y);
  g.restore();
  return c;
}

$("#mockup").onclick = (e) => busy(e.currentTarget, "Wird erstellt …", async () => {
  (await mockupCanvas()).toBlob((b) => download(b, `${slug()}-produktbild.png`), "image/png");
  $("#exportHint").textContent = "Produktbild 2000 × 2000 Pixel erstellt.";
});

/* ---------- Steuerung per Skript (tools/render.js) ---------- */
// Beispiel: await spurwerk.load({ sport: "run", gpx: { main: "<gpx …>" }, theme: "papier", text: { title: "Stadtlauf" } })
window.spurwerk = {
  async load(cfg) {
    await ready;
    state.sport = cfg.sport || "run";
    $$("#sport button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === state.sport));
    $$("[data-for]").forEach((el) => (el.hidden = !el.dataset.for.split(" ").includes(state.sport)));
    if (cfg.theme) state.theme = cfg.theme;
    Object.assign(state.opts, cfg.opts || {});
    if (cfg.colorBy) state.opts.colorBy = cfg.colorBy;
    for (const [k, v] of Object.entries(cfg.text || {})) { const el = $(`[data-t="${k}"]`); if (el) el.value = v; }
    for (const [slot, txt] of Object.entries(cfg.gpx || {})) state.data[slot] = parseGPX(txt);
    if (cfg.hybrid) { Object.assign(state.data.hybrid, cfg.hybrid); syncHybridInputs(); }
    const a = state.data.main;
    if (cfg.gpx?.main && a?.start && !cfg.text?.date) $('[data-t="date"]').value = a.start.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
    await refreshMaps();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { mapStatus: $("#mapStatus").textContent || "ok", km: a ? +(a.total / 1000).toFixed(2) : null };
  },
  svg: () => svgWithFonts(),
  png: async (format = "A3") => (await posterCanvas(PX[format])).toDataURL("image/png"),
  mockup: async () => (await mockupCanvas()).toDataURL("image/png"),
  preview: async () => (await previewCanvas()).toDataURL("image/jpeg", 0.85),
  // Ohne Wasserzeichen, klein – nur für Website-Bilder aus den Demo-Strecken (tools/website-poster.js)
  shopImage: async (w = 800) => (await posterCanvas(w)).toDataURL("image/jpeg", 0.86),
};

/* ---------- Start ---------- */
buildHybridInputs();
const ready = setSport("run");
