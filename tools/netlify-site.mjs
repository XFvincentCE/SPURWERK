// Stellt die Website für Netlify zusammen (netlify/public/): nur website/ und die drei Lese-Module aus js/.
// Kundendaten (orders/) und Entwürfe (website/mockups/) kommen NIE mit.
// Aufruf: npm run netlify-site  (Netlify ruft das beim Bauen selbst auf, siehe netlify.toml)
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const out = path.join(root, "netlify/public");
const SKIP = new Set(["mockups"]);

fs.rmSync(path.join(out, "website"), { recursive: true, force: true });
fs.rmSync(path.join(out, "js"), { recursive: true, force: true });
fs.cpSync(path.join(root, "website"), path.join(out, "website"), {
  recursive: true,
  filter: (src) => !SKIP.has(path.basename(src)) && !src.includes(`${path.sep}orders${path.sep}`),
});
fs.mkdirSync(path.join(out, "js"), { recursive: true });
for (const f of ["gpx.js", "activity.js", "fit.js"]) fs.copyFileSync(path.join(root, "js", f), path.join(out, "js", f));
// Startseite leitet ins Wand-Studio weiter
fs.writeFileSync(path.join(out, "index.html"),
  '<!doctype html><meta charset="utf-8"><title>SPURWERK</title><meta http-equiv="refresh" content="0; url=/website/"><a href="/website/">SPURWERK</a>\n');
console.log("Netlify-Website fertig in netlify/public/");
