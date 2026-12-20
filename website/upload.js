// SPURWERK Website – eigene Aktivität hochladen und als Poster an der Wand ansehen.
// Die Datei wird nur hier im Browser gelesen. Nur der Kartenausschnitt geht an OpenStreetMap (Overpass).
// Das Poster zeichnet der gleiche Generator wie im Werkzeug (js/poster.js), immer mit Wasserzeichen.
import { parseActivity } from "../js/activity.js";
import { render, mapSlots, fit, THEMES, W, H } from "../js/poster.js";
import { loadMap } from "../js/map.js";

const $ = (id) => document.getElementById(id);
const box = $("upload");
let useImpl = null;
/** Fertig gelesene Aktivität ins Studio geben (auch von strava.js). info = { label, sport?, source: [Name, Wert] } */
export const useActivity = (a, info) => useImpl?.(a, info);
if (box) init();

function init() {
  const SINGLE = new Set(["run", "trail", "bike"]); // Triathlon/Hybrid brauchen mehrere Dateien bzw. Zeiten
  const asset = (n) => (window.SPUR_MAP && window.SPUR_MAP[n]) || n; // Shopify: echte Adresse der Datei
  const st = { sport: "run", theme: "papier", opts: { colorBy: "solid", elevation: true, stats: true }, text: {}, maps: {}, data: { main: null } };
  const cache = new Map(); // "sport|thema" → Bild
  let last = null, fileName = "", source = null, busy = 0;

  // shop.js fragt hier nach dem Bild für die aktuelle Auswahl
  window.spurCustom = {
    poster: (sport, theme) => (st.data.main && SINGLE.has(sport) ? cache.get(sport + "|" + theme) || last : null),
  };

  const status = (msg, err = false) => {
    const el = $("up-status");
    el.hidden = !msg; el.textContent = msg || ""; el.classList.toggle("is-error", err);
  };
  const note = (msg) => { const el = $("up-note"); el.hidden = !msg; el.textContent = msg || ""; };

  /* ---------- Schriften ins Poster einbetten (sonst fehlen sie im Bild) ---------- */
  let fontCss;
  async function fonts() {
    if (fontCss) return fontCss;
    const list = [["Inter", "Inter.woff2", "100 900", ""], ["Archivo", "Archivo.woff2", "400 800", "font-stretch:62% 125%;"], ["Fraunces", "Fraunces.woff2", "400 700", ""]];
    const parts = await Promise.all(list.map(async ([fam, file, w, extra]) => {
      const blob = await (await fetch(asset("vendor/fonts/" + file))).blob();
      const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
      return `@font-face{font-family:${fam};src:url(${url}) format("woff2");font-weight:${w};${extra}}`;
    }));
    return (fontCss = parts.join(""));
  }

  /* ---------- Poster → Bild mit Wasserzeichen ---------- */
  async function picture() {
    const svg = render(st).replace("<defs>", `<defs><style>${await fonts()}</style>`);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const c = document.createElement("canvas"); c.width = 1100; c.height = Math.round(1100 * (H / W));
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-Math.PI / 5);
    g.font = "700 64px Inter, Arial, sans-serif"; g.textAlign = "center"; g.fillStyle = "rgba(128,128,128,0.28)";
    for (let y = -1100; y <= 1100; y += 240) g.fillText("PREVIEW · SPURWERK", 0, y);
    g.restore();
    return c.toDataURL("image/jpeg", 0.85);
  }

  // Zeichnet für die aktuelle Auswahl im Studio. Nur das zuletzt angeforderte Bild zählt.
  let ticket = 0, timer;
  function redraw(delay = 0) {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const s = window.studioState || {};
      if (!st.data.main || !SINGLE.has(s.sport)) return update();
      const my = ++ticket;
      st.sport = s.sport; st.theme = s.theme;
      try {
        const pic = await picture();
        if (my !== ticket) return;
        cache.set(s.sport + "|" + s.theme, pic); last = pic;
        window.studioRefresh?.();
      } catch { status("Your poster could not be drawn. Please try another file.", true); }
      update();
    }, delay);
  }

  function update() {
    const s = window.studioState || {}, mine = !!st.data.main;
    $("up-name").textContent = mine ? fileName : "Example";
    $("up-fields").hidden = !mine;
    box.classList.toggle("has-route", mine);
    note(mine && !SINGLE.has(s.sport) ? "Triathlon and hybrid race posters need several files or split times. Order, then send them to me by email." : "");
  }

  /* ---------- Datei laden ---------- */
  async function load(file, from = "Activity file") {
    status("Reading " + file.name + " …");
    let a;
    try { a = await parseActivity(file.name, await file.arrayBuffer()); }
    catch (e) { status(e.message || "This file could not be read.", true); return; }
    use(a, { label: file.name, source: [from, file.name] });
  }

  function use(a, info) {
    st.data.main = a; st.maps = {}; fileName = info.label; source = info.source; cache.clear(); last = null;
    const set = (k, v) => { const el = box.querySelector(`[data-up="${k}"]`); el.value = v; st.text[k] = v; };
    set("title", a.name && a.name.length <= 40 ? a.name : "");
    set("date", a.start ? a.start.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" }) : "");
    set("location", ""); set("athlete", "");
    const s = window.studioState || {};
    const want = info.sport || (SINGLE.has(s.sport) ? null : "run");
    if (want && want !== s.sport) document.querySelector(`[data-group="sport"] [data-key="${want}"]`)?.click();
    update();
    redraw();
    loadMapNow();
  }

  // Karte nachladen, danach neu zeichnen. Bei Fehler: Knopf „Try again“.
  async function loadMapNow() {
    const a = st.data.main, my = ++busy, slot = mapSlots({ sport: "run", data: st.data })[0], f = fit(slot.a, slot.box, slot.pad);
    const km = `${(a.total / 1000).toLocaleString("en", { maximumFractionDigits: 1 })} km`;
    status(`${km} loaded. Loading map …`);
    try {
      const map = await loadMap(f.bbox, f.spanKm);
      if (my !== busy) return;
      st.maps = { main: map }; cache.clear();
      status(`${km}${a.hasTime ? "" : " (no times in this file)"}. Change the text below or pick a design.`);
      redraw();
    } catch {
      if (my !== busy) return;
      status("The map could not load right now. Your poster is shown without streets. ", true);
      const b = document.createElement("button");
      b.type = "button"; b.className = "up-retry"; b.textContent = "Try again";
      b.onclick = loadMapNow;
      $("up-status").append(b);
    }
  }

  // Jeder Upload-Button (adidas Running, andere Apps) liest die Datei gleich ein; data-source merkt sich die Herkunft
  box.querySelectorAll(".drop").forEach((drop) => {
    const input = drop.querySelector("input[type=file]"), from = drop.dataset.source;
    input.addEventListener("change", () => { if (input.files[0]) load(input.files[0], from); input.value = ""; });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("is-over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("is-over"); const f = e.dataTransfer.files[0]; if (f) load(f, from); });
  });

  box.addEventListener("input", (e) => {
    const k = e.target.dataset.up;
    if (!k) return;
    st.text[k] = e.target.value; cache.clear(); redraw(350);
  });
  $("up-remove").addEventListener("click", () => {
    st.data.main = null; st.maps = {}; cache.clear(); last = null; busy++; ticket++;
    status(""); update(); window.studioRefresh?.();
  });

  // Auswahl im Studio geändert (Disziplin, Design, Größe): Bild für die neue Auswahl zeichnen
  addEventListener("studio:change", (e) => {
    const s = e.detail;
    update();
    if (st.data.main && SINGLE.has(s.sport) && !cache.has(s.sport + "|" + s.theme)) redraw();
  });

  /* ---------- Bestellen im Shopify-Shop: Variante + Angaben in den Warenkorb ---------- */
  $("cfg-buy")?.addEventListener("click", async (e) => {
    const s = window.studioState || {}, buy = e.currentTarget;
    const handle = (buy.getAttribute("href") || "").match(/\/products\/([^/?#]+)/)?.[1];
    if (!st.data.main || !SINGLE.has(s.sport) || !window.Shopify || !handle) return; // sonst normaler Link
    e.preventDefault();
    note("");
    try {
      const product = await (await fetch(`/products/${handle}.js`)).json();
      const want = [THEMES[s.theme]?.name, s.size].map((x) => String(x).toLowerCase());
      const variant = product.variants.find((v) => want.every((w) => v.options.some((o) => o.toLowerCase().startsWith(w))));
      if (!variant) { note(`${s.size} is not available in the shop yet. Please choose another size.`); return; }
      const t = st.text;
      const properties = { Title: t.title || "", Place: t.location || "", Date: t.date || "", Name: t.athlete || "",
        [source[0]]: source[1], Distance: (st.data.main.total / 1000).toFixed(2) + " km" };
      for (const k of Object.keys(properties)) if (!properties[k]) delete properties[k];
      const r = await fetch("/cart/add.js", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ id: variant.id, quantity: 1, properties }] }) });
      if (!r.ok) throw new Error();
      location.href = "/cart";
    } catch { note("Adding to the cart did not work. Please try again."); }
  });

  useImpl = use;
  update();
}
