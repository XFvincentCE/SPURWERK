// SPURWERK Website – Poster-Konfigurator im Wand-Studio.
// Aktivitätsdatei und Foto werden nur hier im Browser gelesen und nie hochgeladen.
// Das Vorschaubild zeichnet film-poster.js (Film-Look), immer mit Wasserzeichen „PREVIEW“.
import { parseActivity } from "../js/activity.js";
import { analyze } from "../js/gpx.js";
import { drawPoster, DISCIPLINES } from "./film-poster.js";

const $ = (id) => document.getElementById(id);
const box = $("upload");
let useImpl = null;
/** Fertig gelesene Aktivität ins Studio geben (auch von strava.js). info = { label, sport?, source: [Name, Wert] } */
export const useActivity = (a, info) => useImpl?.(a, info);
if (box) init();

function init() {
  const asset = (n) => (window.SPUR_MAP && window.SPUR_MAP[n]) || n; // Shopify: echte Adresse der Datei
  const st = {
    act: null,          // hochgeladene Aktivität (oder null = Beispiel)
    photo: null,        // Bild-Objekt des Kundenfotos (nur im Browser)
    surface: "dark",    // Fläche ohne Foto: dark | light | pattern
    text: { race: "", place: "", name: "", bib: "", date: "" },
  };
  const demos = {};     // Beispiel-Routen: run, trail, bike
  let pic = null, fileName = "", source = null;

  // shop.js fragt hier nach dem Bild für die aktuelle Auswahl
  window.spurCustom = { poster: () => pic };

  const disc = () => (window.studioState || {}).sport || "marathon";
  const status = (msg, err = false) => {
    const el = $("up-status");
    el.hidden = !msg; el.textContent = msg || ""; el.classList.toggle("is-error", err);
  };
  const note = (msg) => { const el = $("up-note"); el.hidden = !msg; el.textContent = msg || ""; };

  async function demo(name) {
    if (!demos[name]) demos[name] = fetch(asset(`demo/${name}.json`)).then((r) => r.json()).then((j) => {
      const t0 = Date.parse(j.start);
      return analyze(j.points.map(([lat, lon, ele, t, hr]) => ({ lat, lon, ele, t: t0 + t * 1000, hr, cad: null })));
    }).catch(() => null);
    return demos[name];
  }

  /* ---------- Vorschau zeichnen: nur das zuletzt angeforderte Bild zählt ---------- */
  let ticket = 0, timer;
  function redraw(delay = 0) {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const my = ++ticket, d = disc();
      try {
        const route = st.act || (await demo(DISCIPLINES[d].demo));
        const c = await drawPoster({ disc: d, act: st.act, route, text: st.text, photo: st.photo, surface: st.surface });
        if (my !== ticket) return;
        pic = c.toDataURL("image/jpeg", 0.86);
        window.studioRefresh?.();
      } catch { status("The preview could not be drawn. Please try again.", true); }
    }, delay);
  }

  function update() {
    const mine = !!st.act;
    $("up-name").textContent = mine ? fileName : "Example";
    $("up-remove").hidden = !mine;
    box.classList.toggle("has-route", mine);
  }

  /* ---------- Texte: vorausgefüllt mit Platzhaltern, Kunde kann alles ändern ---------- */
  const fields = document.querySelectorAll("[data-t]");
  const setText = (k, v) => { const el = document.querySelector(`[data-t="${k}"]`); el.value = v; st.text[k] = v; };
  fields.forEach((el) => el.addEventListener("input", () => { st.text[el.dataset.t] = el.value.trim(); redraw(150); }));
  // Rennname folgt der Disziplin, solange der Kunde ihn nicht selbst geändert hat
  let autoRace = true;
  const raceEl = document.querySelector('[data-t="race"]');
  raceEl.addEventListener("input", () => { autoRace = !raceEl.value.trim(); });
  const syncRace = () => { if (autoRace) raceEl.placeholder = ("YOUR RACE " + DISCIPLINES[disc()].race).trim(); };

  /* ---------- Aktivitätsdatei ---------- */
  async function load(file, from = "Activity file") {
    status("Reading " + file.name + " …");
    let a;
    try { a = await parseActivity(file.name, await file.arrayBuffer()); }
    catch (e) { status(e.message || "This file could not be read.", true); return; }
    use(a, { label: file.name, source: [from, file.name] });
  }

  // Laufdisziplin nach Distanz vorschlagen (nur wenn gerade eine Laufdisziplin gewählt ist)
  const guess = (km) => (km > 30 ? "marathon" : "half");

  function use(a, info) {
    st.act = a; fileName = info.label; source = info.source;
    if (a.start) setText("date", a.start.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }));
    // Strava sagt die Sportart (Trail, Rad): passende Disziplin wählen. Triathlon/Hybrid bleiben, wenn schon gewählt.
    if (["trail", "bike"].includes(info.sport) && !["tri", "hybrid", info.sport].includes(disc()))
      document.querySelector(`[data-group="sport"] [data-key="${info.sport}"]`)?.click();
    const d = disc();
    if (["marathon", "half"].includes(d)) {
      const want = guess(a.total / 1000);
      if (want !== d) document.querySelector(`[data-group="sport"] [data-key="${want}"]`)?.click();
    }
    const km = `${(a.total / 1000).toLocaleString("en", { maximumFractionDigits: 1 })} km`;
    status(`${km}${a.hasTime ? "" : " (no times in this file)"} loaded. Change the text below.`);
    update(); redraw();
  }

  box.querySelectorAll(".drop").forEach((drop) => {
    const input = drop.querySelector("input[type=file]"), from = drop.dataset.source;
    input.addEventListener("change", () => { if (input.files[0]) load(input.files[0], from); input.value = ""; });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("is-over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("is-over"); const f = e.dataTransfer.files[0]; if (f) load(f, from); });
  });
  $("up-remove").addEventListener("click", () => { st.act = null; status(""); update(); redraw(); });

  /* ---------- Eigenes Foto (optional) ---------- */
  let photoUrl = null;
  async function setPhoto(file) {
    if (!file.type.startsWith("image/")) { status("Please choose a JPG or PNG photo.", true); return; }
    const url = URL.createObjectURL(file), im = new Image();
    try { await new Promise((ok, bad) => { im.onload = ok; im.onerror = bad; im.src = url; }); }
    catch { URL.revokeObjectURL(url); status("This photo could not be opened. Please use JPG or PNG.", true); return; }
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = url; st.photo = im;
    $("ph-name").textContent = file.name.length > 24 ? file.name.slice(0, 22) + "…" : file.name;
    $("ph-remove").hidden = false; $("ph-surface").hidden = true;
    redraw();
  }
  const phDrop = $("ph-drop"), phInput = $("ph-file");
  phInput.addEventListener("change", () => { if (phInput.files[0]) setPhoto(phInput.files[0]); phInput.value = ""; });
  phDrop.addEventListener("dragover", (e) => { e.preventDefault(); phDrop.classList.add("is-over"); });
  phDrop.addEventListener("dragleave", () => phDrop.classList.remove("is-over"));
  phDrop.addEventListener("drop", (e) => { e.preventDefault(); phDrop.classList.remove("is-over"); const f = e.dataTransfer.files[0]; if (f) setPhoto(f); });
  $("ph-remove").addEventListener("click", () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null; st.photo = null;
    $("ph-name").textContent = "Optional"; $("ph-remove").hidden = true; $("ph-surface").hidden = false;
    redraw();
  });
  $("ph-surface").addEventListener("click", (e) => {
    const b = e.target.closest("[data-surface]");
    if (!b) return;
    $("ph-surface").querySelectorAll("button").forEach((x) => x.classList.toggle("is-active", x === b));
    st.surface = b.dataset.surface; redraw();
  });

  // Disziplin oder Größe geändert: bei neuer Disziplin neu zeichnen
  let lastDisc = null;
  addEventListener("studio:change", (e) => {
    if (e.detail.sport === lastDisc) return;
    lastDisc = e.detail.sport; syncRace(); redraw();
  });

  /* ---------- In den Warenkorb (nur im Shopify-Shop) ---------- */
  // Produkt je Disziplin; die Variante ist die Größe (Option „Size“: „A4 (21 × 30 cm)“ …).
  // GPX-Datei und Foto bleiben im Browser – der Kunde schickt sie nach dem Kauf per Antwort-Mail.
  const HANDLE = { marathon: "film-poster-marathon", half: "film-poster-halbmarathon", trail: "film-poster-trail", bike: "film-poster-cycling",
    tri: "film-poster-triathlon", hybrid: "film-poster-hybrid", custom: "film-poster-custom" };
  const pop = $("cart-pop");
  $("cart-pop-close")?.addEventListener("click", () => pop.close());
  pop?.addEventListener("click", (e) => { if (e.target === pop) pop.close(); }); // Klick daneben schließt

  $("cfg-buy")?.addEventListener("click", async (e) => {
    e.preventDefault();
    if (!window.Shopify) { console.info("SPURWERK: Shopify nicht gefunden – „Add to cart“ funktioniert nur im Shop."); return; }
    const s = window.studioState || {}, buy = e.currentTarget, handle = HANDLE[s.sport];
    if (buy.classList.contains("is-busy")) return;
    note(""); buy.classList.add("is-busy");
    try {
      const res = await fetch(`/products/${handle}.js`);
      if (!res.ok) throw new Error("product");
      const product = await res.json();
      const variant = product.variants.find((v) => v.options.some((o) => o.toUpperCase().startsWith(String(s.size).toUpperCase())));
      if (!variant || !variant.available) { note(`${s.size} is not available right now. Please choose another size.`); return; }
      const t = st.text, label = DISCIPLINES[s.sport]?.label || "";
      const properties = {
        Discipline: label, Size: variant.title, Race: t.race, Location: t.place, Name: t.name, Bib: t.bib, Date: t.date,
        Design: st.photo ? "With my photo" : { dark: "Dark", light: "Light", pattern: "Pattern" }[st.surface],
        ...(source ? { [source[0]]: source[1] } : {}),  // z. B. „Activity file: lauf.gpx“ – nur der Name, nicht die Datei
        Distance: st.act ? (st.act.total / 1000).toFixed(2) + " km" : "",
        "GPX file": "Send by email after checkout",
        Photo: st.photo ? "Send by email after checkout" : "",
      };
      for (const k of Object.keys(properties)) if (!properties[k]) delete properties[k];
      const r = await fetch("/cart/add.js", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ items: [{ id: variant.id, quantity: 1, properties }] }) });
      if (!r.ok) throw new Error("cart");
      window.spurCart?.refresh();
      $("cart-pop-item").textContent = `${product.title} · ${variant.title}`;
      pop.showModal();
    } catch { note("Adding to the cart did not work. Please try again."); }
    finally { buy.classList.remove("is-busy"); }
  });

  useImpl = use;
  update();
  // Startbild: Beispiel der aktuellen Disziplin im Film-Look
  lastDisc = disc(); syncRace(); redraw();
}
