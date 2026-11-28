// Erzeugt Etsy-/Instagram-Bilder aus den Demo-Strecken: jedes Farbthema als Wandbild und als Poster.
//   npm run produktbilder            → alle Sportarten und Themen
//   npm run produktbilder -- run     → nur Laufen
// Ergebnis: produktbilder/<sport>-<thema>-wand.png und -poster.png
const fs = require("fs");
const path = require("path");
const { start } = require("./serve.js");

const SPORTS = { run: "Stadtlauf", trail: "Achalm Trail", bike: "Albrunde", tri: "Mitteldistanz", hybrid: "Hybrid Race" };

async function main() {
  const only = process.argv[2];
  const sports = only ? [only] : Object.keys(SPORTS);
  const out = path.resolve(__dirname, "..", "produktbilder");
  fs.mkdirSync(out, { recursive: true });
  const { chromium } = require("playwright");
  const server = await start(0);
  const browser = await chromium.launch();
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
        for (const [kind, fn] of [["wand", "mockup"], ["poster", "preview"]]) {
          const data = await page.evaluate((f) => window.spurwerk[f](), fn);
          const name = `${sport}-${theme}-${kind}.${kind === "wand" ? "png" : "jpg"}`;
          fs.writeFileSync(path.join(out, name), Buffer.from(data.split(",")[1], "base64"));
          console.log("✓", name, info.mapStatus === "ok" ? "" : "(ohne Karte)");
        }
      }
    }
  } finally { await browser.close(); server.close(); }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
