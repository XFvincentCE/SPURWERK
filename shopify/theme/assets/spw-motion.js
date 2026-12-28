// SPURWERK Website – Bewegung: Auftakt im Startbereich und Überschriften Wort für Wort.
// Idee: Inhalte erscheinen, wie sich eine Strecke auf der Karte zeichnet – von links nach rechts, ruhig.
// Ohne JavaScript, ohne GSAP oder bei „weniger Bewegung“ bleibt alles sofort sichtbar (nichts wird versteckt).
(() => {
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (ST) gsap.registerPlugin(ST);
  // GSAP übernimmt die Einblendungen: alte CSS-Überblendung auf denselben Werten abschalten (sonst ziehen zwei Systeme daran)
  document.documentElement.classList.add("gsap-motion");

  // Überschrift in Wörter teilen. Vorleseprogramme lesen den ganzen Satz aus einer versteckten Kopie,
  // die einzelnen Wörter sind für sie ausgeblendet. <em> und <br> bleiben erhalten.
  function split(el) {
    const copy = el.cloneNode(true); copy.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
    const full = copy.textContent.replace(/\s+/g, " ").trim();
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment();
      for (const part of n.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(" "); continue; }
        const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
        const i = document.createElement("span"); i.className = "wi"; i.textContent = part;
        w.append(i); frag.append(w);
      }
      n.replaceWith(frag);
    }
    const sr = document.createElement("span"); sr.className = "sr-only"; sr.textContent = full;
    el.append(sr); el.classList.add("words-split");
    return el.querySelectorAll(".wi");
  }

  // ---------- Auftakt im Startbereich (gut 1 Sekunde; Navigation und Buttons sind sofort bedienbar) ----------
  const hero = document.querySelector(".hero");
  if (hero) {
    const words = split(hero.querySelector(".hero-title"));
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".hero-bg", { scale: 1.08, duration: 1.6, ease: "power2.out" }, 0)
      .from(words, { yPercent: 110, duration: .9, stagger: .07 }, .1)
      .from(".hero .lead", { y: 18, opacity: 0, duration: .7 }, .45)
      .from(".hero .buttons > *", { y: 14, opacity: 0, duration: .6, stagger: .08 }, .6)
      .from(".hero-price", { opacity: 0, duration: .6 }, .8);

    // Die Strecke zeichnet sich, ein Punkt läuft an der Spitze mit (wie beim Laufen)
    const line = hero.querySelector(".trace-line"), glow = hero.querySelector(".trace-glow"), head = hero.querySelector(".trace-head");
    if (line && head && line.getClientRects().length) { // am Handy ausgeblendet: dann nichts tun
      const total = line.getTotalLength(), p = { t: 0 };
      const paths = glow ? [line, glow] : [line];
      for (const el of paths) { el.style.strokeDasharray = total; el.style.strokeDashoffset = total; }
      gsap.timeline({ delay: .5 })
        .from(".trace-start", { scale: 0, transformOrigin: "50% 50%", duration: .4, ease: "back.out(2)" })
        .set(head, { opacity: 1 })
        .to(p, { t: 1, duration: 3.2, ease: "power1.inOut", onUpdate() {
          for (const el of paths) el.style.strokeDashoffset = total * (1 - p.t);
          const pt = line.getPointAtLength(total * p.t);
          head.setAttribute("cx", pt.x); head.setAttribute("cy", pt.y);
        } })
        .to(head, { scale: 1.6, transformOrigin: "50% 50%", duration: .25, yoyo: true, repeat: 1 });
    }
  }

  if (!ST) return;

  // ---------- Überschriften: Wort für Wort, sobald sie ins Bild kommen ----------
  document.querySelectorAll("main .h2, main .cta-title").forEach((h) => {
    const words = split(h);
    h.removeAttribute("data-reveal"); // die Überschrift selbst bleibt stehen, nur die Wörter bewegen sich
    gsap.from(words, { yPercent: 110, duration: .85, stagger: .06, ease: "power3.out",
      scrollTrigger: { trigger: h, start: "top 88%", once: true } });
  });

  // ---------- Übriger Inhalt: kurz nach der Überschrift, leicht von unten ----------
  gsap.set("main [data-reveal]", { y: 26, opacity: 0 }); // Startzustand erst per JavaScript, ohne JS bleibt alles sichtbar
  ST.batch("main [data-reveal]", {
    start: "top 90%", once: true,
    onEnter: (els) => gsap.to(els, { y: 0, opacity: 1, duration: .8, stagger: .08, ease: "power2.out", clearProps: "transform,opacity" }),
  });

  // Maße neu berechnen, wenn Schrift und Bilder geladen sind
  document.fonts?.ready.then(() => ST.refresh());
  // Bilder laden erst beim Hinscrollen (loading="lazy") und ändern dann die Höhe der Karten:
  // danach Positionen neu berechnen, sonst lösen Einblendungen an der falschen Stelle aus.
  let refreshTimer;
  const refreshSoon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => ST.refresh(), 120); };
  document.querySelectorAll('img[loading="lazy"]').forEach((im) => { if (!im.complete) im.addEventListener("load", refreshSoon, { once: true }); });
  addEventListener("load", () => ST.refresh(), { once: true });
})();
