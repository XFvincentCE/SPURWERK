// SPURWERK Website – Mausbewegung (3D), Licht, Wand-Studio und Einblenden.
// Poster-Bilder: img/posters/<sportart>-<thema>.jpg (erzeugt mit „npm run website-poster“).
// Preise stehen in index.html an den Größen-Knöpfen (data-price), Aufpreise an den Disziplinen (data-extra).
document.documentElement.classList.add("js");

const THEMES = ["papier", "nacht", "marine", "salbei", "kontrast"];
const posterSrc = (sport, theme) => window.spw(`img/posters/${sport}-${theme}.jpg`);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches; // Maus vorhanden (kein Handy)
const root = document.documentElement.style;

// Bild weich austauschen – nur das zuletzt gewünschte Bild zählt
function swap(img, src) {
  img.dataset.want = src;
  if (img.getAttribute("src") === src) return;
  if (src.startsWith("data:")) { img.src = src; img.classList.remove("is-fading"); return; } // Live-Vorschau: sofort
  img.classList.add("is-fading");
  const next = new Image();
  next.onload = next.onerror = () => {
    if (img.dataset.want !== src) return;
    img.src = src; img.classList.remove("is-fading");
  };
  next.src = src;
}

/* ---------- Mausbewegung: weich nachgezogen, setzt --mx/--my (-1 … 1) und --px/--py ---------- */
if (!calm && finePointer) {
  let tx = 0, ty = 0, x = 0, y = 0, px = innerWidth / 2, py = innerHeight / 3, running = false;
  const tick = () => {
    x += (tx - x) * 0.06; y += (ty - y) * 0.06;            // langsam folgen = ruhig
    root.setProperty("--mx", x.toFixed(4));
    root.setProperty("--my", y.toFixed(4));
    root.setProperty("--px", px + "px");
    root.setProperty("--py", py + "px");
    if (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001) requestAnimationFrame(tick); else running = false;
  };
  addEventListener("mousemove", (e) => {
    tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1;
    px = e.clientX; py = e.clientY;
    if (!running) { running = true; requestAnimationFrame(tick); }
  }, { passive: true });
}

/* ---------- Navigation: ab etwas Scrollen mit Hintergrund ---------- */
const nav = document.querySelector(".nav");
const onScroll = () => nav.classList.toggle("is-solid", scrollY > 40);
addEventListener("scroll", onScroll, { passive: true }); onScroll();

/* ---------- Wand-Studio ---------- */
// Beispielbild je Disziplin, solange upload.js noch kein eigenes Poster gezeichnet hat
const FOTO = { marathon: "marathon", half: "halbmarathon", trail: "trail", bike: "cycling", tri: "triathlon", hybrid: "hybrid", custom: "custom" };
const fotoSrc = (sport) => window.spw(`img/fotoserie/${FOTO[sport] || "marathon"}.jpg`);
const studio = (function () {
  const room = document.getElementById("room");
  if (!room) return null;
  const frame = document.getElementById("room-frame");
  const img = document.getElementById("cfg-img");
  const active = (g) => document.querySelector(`[data-group="${g}"] .is-active`);
  const state = {};
  for (const g of ["sport", "size"]) state[g] = active(g);

  function update() {
    const s = state;
    for (const g of ["sport", "size"]) document.getElementById(`cfg-${g}-name`).textContent = s[g].dataset.value;
    document.getElementById("cfg-price").textContent = "€" + (+s.size.dataset.price + +s.sport.dataset.extra);
    document.getElementById("room-size").textContent = s.size.dataset.label;
    frame.style.setProperty("--w", s.size.dataset.w);
    room.dataset.w = s.size.dataset.w; // flache Ansicht: Zoom je Größe (style.css)
    const sport = s.sport.dataset.key;
    // Live-Vorschau aus dem Konfigurator (upload.js) hat Vorrang vor dem Beispielbild
    const poster = window.spurCustom?.poster(sport) || fotoSrc(sport);
    swap(img, poster);
    // Für den 3D-Raum (studio3d.js) und upload.js: aktuelle Auswahl bekannt geben
    window.studioState = {
      poster, sport, size: s.size.dataset.value,
      widthCm: +s.size.dataset.w, // Rahmen (schwarzes Holz) und Wand sind fest
    };
    dispatchEvent(new CustomEvent("studio:change", { detail: window.studioState }));
  }
  update();
  window.studioRefresh = update; // upload.js meldet so ein neues Vorschaubild

  function pick(group, btn) {
    group.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b === btn));
    state[group.dataset.group] = btn;
    update();
  }

  document.querySelectorAll("[data-group]").forEach((group) => {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn) pick(group, btn);
    });
  });

  // Von außen setzen (Klick auf die Galeriewand). alter Schlüssel run → marathon
  return function set(sport) {
    const key = { run: "marathon" }[sport] || sport;
    const group = document.querySelector('[data-group="sport"]');
    const btn = group.querySelector(`[data-key="${key}"]`);
    if (btn) pick(group, btn);
  };
})();

/* ---------- Galeriewand: Klick → ins Studio, Licht folgt der Maus ---------- */
const gallery = document.querySelector(".gallery");
gallery?.addEventListener("mousemove", (e) => {
  const r = gallery.getBoundingClientRect();
  gallery.style.setProperty("--gx", e.clientX - r.left + "px");
  gallery.style.setProperty("--gy", e.clientY - r.top + "px");
});
// Disziplin im Wand-Studio wählen, hinscrollen und den Hinweis „bitte ausfüllen“ aufleuchten lassen (upload.js)
function goStudio(sport) {
  if (studio) studio(sport);
  document.getElementById("studio").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  setTimeout(() => window.spurHint?.(), calm ? 0 : 700);
}
document.querySelectorAll(".gallery-wall .pframe").forEach((f) => {
  f.addEventListener("click", () => goStudio(f.dataset.sport));
});
// Shop-Kacheln: nicht auf die leere Produktseite, sondern gleich ins Wand-Studio zum Ausfüllen
document.querySelectorAll(".nook[data-sport]").forEach((a) => {
  a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // neuer Tab: normaler Link
    e.preventDefault();
    goStudio(a.dataset.sport);
  });
});

/* ---------- Shop: Poster kippt zur Maus, Licht wandert, Designs blättern ---------- */
document.querySelectorAll(".nook[data-sport]").forEach((nook) => {
  const img = nook.querySelector("img");
  const frame = nook.querySelector(".pframe");
  const start = img.getAttribute("src");
  let timer, i;
  nook.addEventListener("mouseenter", () => {
    if (calm || nook.hasAttribute("data-fixed")) return; // Foto-Serie: keine Farbvarianten zum Durchblättern
    i = THEMES.findIndex((t) => start.includes(`-${t}.`));
    timer = setInterval(() => { i = (i + 1) % THEMES.length; swap(img, posterSrc(nook.dataset.sport, THEMES[i])); }, 1400);
  });
  nook.addEventListener("mouseleave", () => {
    clearInterval(timer);
    swap(img, start);
    frame.style.setProperty("--rx", "0deg");
    frame.style.setProperty("--ry", "0deg");
  });
  nook.addEventListener("mousemove", (e) => {
    const r = nook.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    nook.style.setProperty("--lx", x * 100 + "%");
    nook.style.setProperty("--ly", y * 100 + "%");
    if (calm) return;
    frame.style.setProperty("--ry", (x - 0.5) * 16 + "deg");
    frame.style.setProperty("--rx", -(y - 0.5) * 10 + "deg");
  });
});

/* ---------- Einblenden beim Scrollen ---------- */
(function () {
  const items = document.querySelectorAll("[data-reveal]");
  items.forEach((el) => { // Geschwister nacheinander einblenden
    const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute("data-reveal"));
    if (sibs.length > 1) el.style.setProperty("--d", sibs.indexOf(el) * 0.1 + "s");
  });
  if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("is-in")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  items.forEach((el) => io.observe(el));
})();



/* ---------- Shop-Kacheln: Produkt-Links und Preise aus Shopify ---------- */
// Im Shopify-Shop: Preis aus /products/<handle>.js („from €…“). Lokal gibt es kein Shopify:
// dann bleiben die Platzhalter-Preise stehen und die Kachel führt ins Wand-Studio.
const euro = (cent) => "€" + (cent / 100).toFixed(cent % 100 ? 2 : 0);
if (!window.Shopify) console.info("SPURWERK: Shopify nicht gefunden – lokal Platzhalter-Preise, Kacheln führen ins Wand-Studio.");
document.querySelectorAll(".product a[href^='/products/']").forEach(async (a) => {
  if (!window.Shopify) { a.setAttribute("href", "#studio"); return; }
  const handle = a.getAttribute("href").split("/products/")[1];
  const price = a.closest(".product").querySelector(".price");
  try {
    const res = await fetch(`/products/${handle}.js`);
    if (!res.ok) return; // Produkt fehlt: Platzhalter bleibt
    const p = await res.json();
    price.textContent = "from " + euro(p.price_min ?? p.price);
  } catch { /* Netzfehler: Platzhalter bleibt */ }
});

/* ---------- Warenkorb-Symbol in der Leiste: Anzahl aus /cart.js ---------- */
window.spurCart = {
  async refresh() {
    const link = document.getElementById("nav-cart"), badge = document.getElementById("cart-count");
    if (!link || !window.Shopify) return;
    try {
      const cart = await (await fetch("/cart.js", { headers: { Accept: "application/json" } })).json();
      const n = cart.item_count || 0;
      badge.textContent = n; badge.hidden = n === 0;
      link.setAttribute("aria-label", `Cart, ${n} item${n === 1 ? "" : "s"}`);
    } catch { /* Anzahl bleibt */ }
  },
};
document.getElementById("nav-cart")?.addEventListener("click", (e) => {
  if (!window.Shopify) { e.preventDefault(); console.info("SPURWERK: Shopify nicht gefunden – der Warenkorb (/cart) gibt es nur im Shop."); }
});
window.spurCart.refresh();
addEventListener("pageshow", (e) => { if (e.persisted) window.spurCart.refresh(); }); // Zurück-Taste: Anzahl neu holen

/* ---------- Datei-Anleitung: Marke wählen, passende Schritte zeigen ---------- */
document.querySelectorAll(".howto-brand").forEach((btn) => btn.addEventListener("click", () => {
  document.querySelectorAll(".howto-brand").forEach((b) => { const on = b === btn; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", on); });
  document.querySelectorAll(".howto-steps").forEach((ol) => { ol.hidden = ol.id !== "howto-" + btn.dataset.brand; });
}));
