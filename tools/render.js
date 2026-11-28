// Erzeugt alle Dateien für eine Bestellung aus einer Auftragsdatei.
//   npm run render -- orders/2026-001/auftrag.json
// Ergebnis im selben Ordner: vorschau.jpg (mit Wasserzeichen, zur Freigabe), poster-<Format>.png, poster.pdf, produktbild.png
const fs = require("fs");
const path = require("path");
const { start } = require("./serve.js");

async function main() {
  const file = process.argv[2];
  if (!file) { console.error("Aufruf: npm run render -- orders/<nummer>/auftrag.json"); process.exit(1); }
  const dir = path.dirname(path.resolve(file));
  const job = JSON.parse(fs.readFileSync(file, "utf8"));
  const format = job.format || "A3";
  const read = (p) => fs.readFileSync(path.resolve(dir, p), "utf8");
  const gpx = {};
  for (const [slot, p] of Object.entries(job.gpx || {})) if (p) gpx[slot] = read(p);

  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch { console.error("Playwright fehlt. Einmalig ausführen:  npm install  und  npx playwright install chromium"); process.exit(1); }

  const server = await start(0);
  const port = server.address().port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error("Fehler im Generator:", e.message));
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.waitForFunction(() => window.spurwerk);
    const info = await page.evaluate((cfg) => window.spurwerk.load(cfg), { sport: job.sport, theme: job.theme, colorBy: job.colorBy, opts: job.opts, text: job.text, gpx, hybrid: job.hybrid });
    console.log(`Geladen: ${info.km ?? "–"} km · Karte: ${info.mapStatus}`);
    if (info.mapStatus !== "ok") console.warn("⚠️  Ohne Karte gerendert – Internetverbindung prüfen und erneut versuchen, bevor du an den Kunden lieferst.");

    const save = (name, dataUrl) => { fs.writeFileSync(path.join(dir, name), Buffer.from(dataUrl.split(",")[1], "base64")); console.log("✓", path.join(path.relative(process.cwd(), dir), name)); };
    save("vorschau.jpg", await page.evaluate(() => window.spurwerk.preview()));
    if (job.nurVorschau) return;
    save(`poster-${format}.png`, await page.evaluate((f) => window.spurwerk.png(f), format));
    save("produktbild.png", await page.evaluate(() => window.spurwerk.mockup()));

    const svg = await page.evaluate(() => window.spurwerk.svg());
    const pdf = await browser.newPage();
    await pdf.setContent(`<!doctype html><html><head><style>@page{size:${format} portrait;margin:0}html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style></head><body>${svg}</body></html>`);
    await pdf.pdf({ path: path.join(dir, "poster.pdf"), format, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log("✓", path.join(path.relative(process.cwd(), dir), "poster.pdf"));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
