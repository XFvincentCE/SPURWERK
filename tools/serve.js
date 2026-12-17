// Kleiner lokaler Webserver ohne Abhängigkeiten.  Start: npm run dev  →  http://localhost:8000
const http = require("http");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
try { process.loadEnvFile(path.resolve(__dirname, "..", ".env")); } catch {} // STRAVA_CLIENT_ID usw. (nie committen)

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".gpx": "application/gpx+xml" };

function start(port = 8000) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (url.startsWith("/api/")) return api(req, res, port);
    let file = path.join(ROOT, url === "/" ? "index.html" : url);
    if (!file.startsWith(ROOT) || file.includes(`${path.sep}orders${path.sep}`)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end("Nicht gefunden"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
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
  start(port).then(() => console.log(`SPURWERK läuft auf http://localhost:${port}  (Beenden mit Strg+C)`));
}
