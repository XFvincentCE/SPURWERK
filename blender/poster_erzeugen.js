// Erzeugt die drei Poster für die Blender-Mockups aus dem Generator (Demo-Strecke, keine Kundendaten).
//   node blender/poster_erzeugen.js
// Ergebnis: blender/poster/neon.png, holz.png, hell.png (A4-Format, 2480 × 3508 px)
// Zuordnung zu den Farbthemen des Generators:
//   neon = Nacht (dunkel, leuchtende Route) · holz = Salbei (naturfarben) · hell = Papier
const fs = require("fs");
const path = require("path");
const { start } = require("../tools/serve.js");

const POSTER = { neon: "nacht", holz: "salbei", hell: "papier" };

async function main() {
  const out = path.resolve(__dirname, "poster");
  fs.mkdirSync(out, { recursive: true });
  const { chromium } = require("playwright");
  const server = await start(0);
  const browser = await chromium.launch();
  const failed = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.spurwerk);
    for (const [name, theme] of Object.entries(POSTER)) {
      const info = await page.evaluate((theme) => window.spurwerk.load({ sport: "run", theme }), theme);
      if (info.mapStatus !== "ok") { failed.push(name); console.log("✗", name, "(ohne Karte – nicht gespeichert, bitte erneut starten)"); continue; }
      const data = await page.evaluate(() => window.spurwerk.png("A4"));
      fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data.split(",")[1], "base64"));
      console.log("✓", `${name}.png`, `(Thema ${theme})`);
    }
  } finally { await browser.close(); server.close(); }
  if (failed.length) process.exitCode = 1;
}

main().catch((e) => { console.error(e.message); process.exit(1); });
