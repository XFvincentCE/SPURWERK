// Kleiner lokaler Webserver ohne Abhängigkeiten.  Start: npm run dev  →  http://localhost:8000
const http = require("http");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
try { process.loadEnvFile(path.resolve(__dirname, "..", ".env")); } catch {} // STRAVA_CLIENT_ID usw. (nie committen)

const ROOT = path.resolve(__dirname, "..");
const HANDY = process.argv.includes("--handy"); // npm run dev:handy → auch fürs Handy im WLAN erreichbar
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".gpx": "application/gpx+xml" };

function start(port = 8000) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (url.startsWith("/api/")) return api(req, res, port);
    let file = path.join(ROOT, url.endsWith("/") ? url + "index.html" : url); // Ordner → index.html (z. B. /website/)
    // Gesperrt: Kundendaten (orders/) und versteckte Dateien wie .env (Strava-Geheimnis) oder .git
    const rel = path.relative(ROOT, file).split(path.sep);
    if (!file.startsWith(ROOT) || rel[0] === "orders" || rel.some((p) => p.startsWith("."))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end("Nicht gefunden"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    });
  });
  // Standard: nur dieser PC. --handy (npm run dev:handy): auch andere Geräte im selben WLAN
  const host = HANDY ? "0.0.0.0" : "127.0.0.1";
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}

// Adressen dieses PCs im WLAN/Netzwerk (für die Handy-Adresse)
function lanUrls(port) {
  return Object.values(require("os").networkInterfaces()).flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal && /^(192\.168|10\.)/.test(n.address))
    .map((n) => `http://${n.address}:${port}/website/`);
}

// Server-Funktionen aus netlify/functions/ auch lokal ausführen (z. B. /api/strava-callback)
async function api(req, res, port) {
  const name = new URL(req.url, "http://x").pathname.slice(5).split("/")[0];
  const file = path.join(ROOT, "netlify", "functions", name + ".mjs");
  if (!/^[a-z-]+$/.test(name) || !fs.existsSync(file)) { res.writeHead(404); return res.end("Nicht gefunden"); }
  try {
    const fn = (await import(pathToFileURL(file))).default;
    const r = await fn(new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(e); res.writeHead(500); res.end("Fehler"); }
}

module.exports = { start };

if (require.main === module) {
  const port = +process.env.PORT || 8000;
  start(port).then(() => {
    console.log(`SPURWERK läuft auf http://localhost:${port}  (Beenden mit Strg+C)`);
    if (HANDY) console.log(`Am Handy (gleiches WLAN) öffnen:\n  ${lanUrls(port).join("\n  ") || "keine WLAN-Adresse gefunden"}`);
  });
}
