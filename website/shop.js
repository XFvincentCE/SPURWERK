// SPURWERK Website – Mausbewegung (3D), Licht, Wand-Studio und Einblenden.
// Poster-Bilder: img/posters/<sportart>-<thema>.jpg (erzeugt mit „npm run website-poster“).
// Preise stehen in index.html an den Größen-Knöpfen (data-price), Aufpreise an den Disziplinen (data-extra).
document.documentElement.classList.add("js");

const THEMES = ["papier", "nacht", "marine", "salbei", "kontrast"];
const posterSrc = (sport, theme) => `img/posters/${sport}-${theme}.jpg`;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches; // Maus vorhanden (kein Handy)
const root = document.documentElement.style;

// Bild weich austauschen – nur das zuletzt gewünschte Bild zählt
function swap(img, src) {
  img.dataset.want = src;
  if (img.getAttribute("src") === src) return;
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
const studio = (function () {
  const room = document.getElementById("room");
  if (!room) return null;
  const frame = document.getElementById("room-frame");
  const img = document.getElementById("cfg-img");
  const mat = document.getElementById("cfg-mat");
  const active = (g) => document.querySelector(`[data-group="${g}"] .is-active`);
  const state = {};
  for (const g of ["sport", "theme", "size", "frame", "wall"]) state[g] = active(g);

  function update() {
    const s = state;
    for (const g of ["sport", "theme", "size", "frame", "wall"]) document.getElementById(`cfg-${g}-name`).textContent = s[g].dataset.value;
    document.getElementById("cfg-price").textContent = "€" + (+s.size.dataset.price + +s.sport.dataset.extra);
    document.getElementById("room-size").textContent = s.size.dataset.label;
    frame.style.setProperty("--w", s.size.dataset.w);
    frame.className = `pframe room-frame f-${s.frame.dataset.key}` + (mat.checked ? "" : " no-mat");
    const wall = s.wall.dataset.key;
    room.classList.toggle("is-slats", wall === "slats");
    if (wall !== "slats") room.style.setProperty("--wall", wall);
    swap(img, posterSrc(s.sport.dataset.key, s.theme.dataset.key));
    // Für den 3D-Raum (studio3d.js): aktuelle Auswahl bekannt geben
    window.studioState = {
      poster: posterSrc(s.sport.dataset.key, s.theme.dataset.key),
      widthCm: +s.size.dataset.w, frame: s.frame.dataset.key, mat: mat.checked, wall: wall,
    };
    dispatchEvent(new CustomEvent("studio:change", { detail: window.studioState }));
  }
  update();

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
  mat.addEventListener("change", update);

  // Von außen setzen (Klick auf die Galeriewand)
  return function set(sport, theme) {
    for (const [g, key] of [["sport", sport], ["theme", theme]]) {
      const group = document.querySelector(`[data-group="${g}"]`);
      const btn = group.querySelector(`[data-key="${key}"]`);
      if (btn) pick(group, btn);
    }
  };
})();

/* ---------- Galeriewand: Klick → ins Studio, Licht folgt der Maus ---------- */
const gallery = document.querySelector(".gallery");
gallery?.addEventListener("mousemove", (e) => {
  const r = gallery.getBoundingClientRect();
  gallery.style.setProperty("--gx", e.clientX - r.left + "px");
  gallery.style.setProperty("--gy", e.clientY - r.top + "px");
});
document.querySelectorAll(".gallery-wall .pframe").forEach((f) => {
  f.addEventListener("click", () => {
    if (studio) studio(f.dataset.sport, f.dataset.theme);
    document.getElementById("studio").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  });
});

/* ---------- Shop: Poster kippt zur Maus, Licht wandert, Designs blättern ---------- */
document.querySelectorAll(".nook[data-sport]").forEach((nook) => {
  const img = nook.querySelector("img");
  const frame = nook.querySelector(".pframe");
  const start = img.getAttribute("src");
  let timer, i;
  nook.addEventListener("mouseenter", () => {
    if (calm) return;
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
