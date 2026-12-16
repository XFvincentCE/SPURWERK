// SPURWERK Wand-Studio: echte Raumfotos aus Blender (blender/render_alle.py → website/mockups/).
// Jedes Foto hat eine Posterfläche, die nur das Licht zeigt (Sonne, Schatten). Das gewählte Poster wird
// darübergelegt und mit dem Licht multipliziert, die Spiegelung im Glas kommt obendrauf.
// So passt jedes Design in jedes Foto, ohne alles einzeln zu rendern.
(function () {
  const room = document.getElementById("room");
  if (!room) return;
  const RAHMEN = { black: "schwarz", white: "weiss", oak: "eiche", walnut: "nussbaum" };
  const GROESSE = { 21: "A4", 29.7: "A3", 42: "A2" };
  let liste = null;

  // Ebene für das Foto anlegen
  const ebene = document.createElement("div");
  ebene.className = "room-photo";
  ebene.innerHTML = `<img class="room-photo-bg" alt="">
    <div class="room-photo-poster"><img class="rp-poster" alt=""><img class="rp-glas" alt=""></div>
    <span class="room-photo-note" hidden></span>`;
  room.append(ebene);
  const bg = ebene.querySelector(".room-photo-bg");
  const slot = ebene.querySelector(".room-photo-poster");
  const poster = ebene.querySelector(".rp-poster");
  const glas = ebene.querySelector(".rp-glas");
  const hinweis = ebene.querySelector(".room-photo-note");

  function passend(wand, rahmen, groesse, pp) {
    const name = `${wand}-${rahmen}-${groesse}-${pp}`;
    if (liste[name]) return { e: liste[name], genau: true };
    // nächstbeste Variante: gleiche Wand, dann möglichst gleicher Rahmen und gleiche Größe
    const kandidaten = Object.keys(liste).filter((k) => k.startsWith(wand + "-"));
    const punkte = (k) => { const [, r, g, p] = k.split("-"); return (r === rahmen) * 4 + (g === groesse) * 2 + (p === pp); };
    kandidaten.sort((a, b) => punkte(b) - punkte(a));
    return kandidaten.length ? { e: liste[kandidaten[0]], genau: false } : null;
  }

  function zeigen(s) {
    const foto = s.wall.startsWith("foto-") && liste;
    room.classList.toggle("is-photo", !!foto);
    if (!foto) return;
    const treffer = passend(s.wall.slice(5), RAHMEN[s.frame] || "schwarz", GROESSE[s.widthCm] || "A3", s.mat ? "pp" : "ohne");
    if (!treffer) { room.classList.remove("is-photo"); return; }
    const { e, genau } = treffer;
    const [l, o, b, h] = e.poster;
    Object.assign(slot.style, { left: l + "%", top: o + "%", width: b + "%", height: h + "%" });
    bg.src = "mockups/" + e.bild;
    glas.src = "mockups/" + e.glas;
    poster.src = s.poster;
    hinweis.hidden = genau;
    hinweis.textContent = s.frame === "none" ? "Photo view always shows a frame" : "Closest photo for this combination";
  }

  addEventListener("studio:change", (e) => zeigen(e.detail));

  fetch("mockups/mockups.json")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((j) => {
      liste = j;
      // nur Wände anbieten, für die es Fotos gibt
      const waende = new Set(Object.keys(liste).map((k) => k.split("-")[0]));
      let eine = false;
      document.querySelectorAll('[data-key^="foto-"]').forEach((btn) => {
        btn.hidden = !waende.has(btn.dataset.key.slice(5));
        eine ||= !btn.hidden;
      });
      document.querySelectorAll(".swatch-break").forEach((el) => (el.hidden = !eine));
      if (window.studioState) zeigen(window.studioState);
    });
})();
