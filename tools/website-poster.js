// Erzeugt die Poster-Bilder für die Website (ohne Wasserzeichen) aus den Demo-Strecken.
//   node tools/website-poster.js          → alle Sportarten
//   node tools/website-poster.js bike     → nur Rad
// Ergebnis: website/img/posters/<sport>-<thema>.jpg (800 px breit)
// Nur Demo-Strecken – niemals Kundendaten aus orders/ verwenden.
const fs = require("fs");
const path = require("path");
const { start } = require("./serve.js");

const SPORTS = ["run", "trail", "bike", "tri", "hybrid"];

async function main() {
  const only = process.argv[2];
  const sports = only ? [only] : SPORTS;
  const out = path.resolve(__dirname, "..", "website", "img", "posters");
  fs.mkdirSync(out, { recursive: true });
  const { chromium } = require("playwright");
  const server = await start(0);
  const browser = await chromium.launch();
  const failed = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.spurwerk);
    const themes = await page.evaluate(() => [...document.querySelectorAll("#themes button")].map((b) => b.dataset.v));
    for (const sport of sports) {
      await page.click(`#sport button[data-v="${sport}"]`); // lädt die Demo dieser Sportart
      await page.waitForFunction(() => !/geladen …/.test(document.querySelector("#mapStatus").textContent), null, { timeout: 120000 });
      for (const theme of themes) {
        const info = await page.evaluate(({ sport, theme }) => window.spurwerk.load({ sport, theme }), { sport, theme });
        const name = `${sport}-${theme}.jpg`;
        if (info.mapStatus !== "ok") { failed.push(name); console.log("✗", name, "(ohne Karte – nicht gespeichert)"); continue; }
        const data = await page.evaluate(() => window.spurwerk.shopImage());
        fs.writeFileSync(path.join(out, name), Buffer.from(data.split(",")[1], "base64"));
        console.log("✓", name);
      }
    }
  } finally { await browser.close(); server.close(); }
  if (failed.length) { console.log("Bitte erneut versuchen für:", failed.join(", ")); process.exitCode = 1; }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
