// Druckdateien für ein Poster im Foto-Look (wie im Wand-Studio der Website).
//   npm run film-druck -- orders/2026-001/film.json
// Ergebnis im selben Ordner:
//   vorschau.jpg          mit Wasserzeichen → zuerst an den Kunden zur Freigabe
//   poster-<Format>.png   Druckdatei in 300 dpi (A4 2480 px, A3 3508 px, A2 4961 px breit)
//   poster-<Format>.pdf   dieselbe Datei als PDF in genau dieser Papiergröße, für den Copyshop
// Mit "nurVorschau": true in film.json entsteht nur die Vorschau.
// Alles läuft auf diesem Rechner. Foto und Aktivität des Kunden werden nirgends hochgeladen.
const fs = require("fs");
const path = require("path");
const { start } = require("./serve.js");

// Breite in Pixeln bei 300 dpi
const FORMATE = { A4: 2480, A3: 3508, A2: 4961 };
const DISZIPLINEN = ["marathon", "half", "trail", "bike", "tri", "hybrid"];

async function main() {
  const file = process.argv[2];
  if (!file) { console.error("Aufruf: npm run film-druck -- orders/<nummer>/film.json"); process.exit(1); }
  const dir = path.dirname(path.resolve(file));
  const job = JSON.parse(fs.readFileSync(file, "utf8"));
  const format = (job.format || "A3").toUpperCase();
  if (!FORMATE[format]) throw new Error(`Format "${format}" gibt es nicht. Erlaubt: ${Object.keys(FORMATE).join(", ")}`);
  if (!DISZIPLINEN.includes(job.disziplin)) throw new Error(`Disziplin "${job.disziplin}" gibt es nicht. Erlaubt: ${DISZIPLINEN.join(", ")}`);

  const lies = (name) => {
    if (!name) return null;
    const p = path.resolve(dir, name);
    if (!fs.existsSync(p)) throw new Error(`Datei fehlt im Bestellordner: ${name}`);
    return { name, b64: fs.readFileSync(p).toString("base64") };
  };
  const aktivitaet = lies(job.aktivitaet);
  const foto = lies(job.foto);
  if (!aktivitaet) console.warn("⚠️  Keine Aktivitätsdatei angegeben: Das Poster zeigt die Beispielstrecke. So nicht liefern.");

  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch { console.error("Playwright fehlt. Einmalig ausführen:  npm install  und  npx playwright install chromium"); process.exit(1); }

  const server = await start(0);
  const port = server.address().port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error("Fehler beim Zeichnen:", e.message));
    await page.goto(`http://127.0.0.1:${port}/website/datenschutz.html`);
    // Dieselben Schriften wie auf der Website (liegen lokal in website/vendor/fonts)
    await page.addStyleTag({ content: `
      @font-face { font-family: Inter; src: url(/website/vendor/fonts/Inter.woff2) format("woff2"); font-weight: 100 900; }
      @font-face { font-family: "Geist Mono"; src: url(/website/vendor/fonts/GeistMono.woff2) format("woff2"); font-weight: 100 900; }` });

    const zeichne = (scale, preview) => page.evaluate(async ({ job, aktivitaet, foto, scale, preview }) => {
      const { drawPoster, DISCIPLINES } = await import("/website/film-poster.js");
      const { parseActivity } = await import("/js/activity.js");
      const { analyze } = await import("/js/gpx.js");
      const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      let act = null, route;
      if (aktivitaet) { act = await parseActivity(aktivitaet.name, bytes(aktivitaet.b64).buffer); route = act; }
      else {
        const j = await (await fetch(`/website/demo/${DISCIPLINES[job.disziplin].demo}.json`)).json(), t0 = Date.parse(j.start);
        route = analyze(j.points.map(([lat, lon, ele, t, hr]) => ({ lat, lon, ele, t: t0 + t * 1000, hr, cad: null })));
      }
      let photo = null;
      if (foto) { photo = new Image(); photo.src = URL.createObjectURL(new Blob([bytes(foto.b64)])); await photo.decode(); }
      const t = job.text || {};
      const c = await drawPoster({
        disc: job.disziplin, act, route, photo, surface: job.flaeche || "dark", preview, scale,
        text: { race: t.rennen || "", place: t.ort || "", name: t.name || "", bib: t.startnummer || "", date: t.datum || "" },
      });
      const info = { km: act ? (act.total / 1000).toFixed(1) : null, fotoBreite: photo?.naturalWidth || null, w: c.width, h: c.height };
      return { info, url: c.toDataURL(preview ? "image/jpeg" : "image/png", 0.9) };
    }, { job, aktivitaet, foto, scale, preview });

    const speichere = (name, url) => { fs.writeFileSync(path.join(dir, name), Buffer.from(url.split(",")[1], "base64")); console.log("✓", path.join(path.relative(process.cwd(), dir), name)); };

    const v = await zeichne(1, true);
    console.log(`Gezeichnet: ${job.disziplin}, ${v.info.km ? v.info.km + " km" : "Beispielstrecke"}, ${foto ? "mit Foto" : "ohne Foto (" + (job.flaeche || "dark") + ")"}`);
    speichere("vorschau.jpg", v.url);
    if (job.nurVorschau) return;

    const breite = FORMATE[format];
    if (v.info.fotoBreite && v.info.fotoBreite < breite * 0.5)
      console.warn(`⚠️  Das Foto ist nur ${v.info.fotoBreite} px breit. Für ${format} wirkt es im Druck unscharf. Lieber das Originalfoto beim Kunden anfragen.`);
    const d = await zeichne(breite / 1000, false);
    speichere(`poster-${format}.png`, d.url);

    // PDF in exakt der Papiergröße, Bild randlos
    const pdf = await browser.newPage();
    await pdf.setContent(`<!doctype html><style>@page{size:${format} portrait;margin:0}html,body{margin:0}img{display:block;width:100vw;height:100vh;object-fit:cover}</style><img src="${d.url}">`);
    await pdf.waitForFunction(() => document.images[0].complete);
    await pdf.pdf({ path: path.join(dir, `poster-${format}.pdf`), format, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log("✓", path.join(path.relative(process.cwd(), dir), `poster-${format}.pdf`));
    console.log(`Druckdatei: ${d.info.w} × ${d.info.h} px = ${format} in 300 dpi. Erst nach Freigabe der Vorschau drucken.`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error("Fehler:", e.message); process.exit(1); });
