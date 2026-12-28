// Browser-Test „Connect with Strava“ – Strava wird simuliert (keine echten Daten, kein Konto nötig).
// node <browser-automation>/browser.mjs http://localhost:8000/website/index.html --script tools/test/strava.mjs
import fs from "node:fs";
import path from "node:path";
const PAGE = "http://localhost:8000/website/index.html";
const SHOTS = process.env.SHOTS || ".";

// Streckenpunkte aus der Test-GPX als Strava-„Streams“
const gpx = fs.readFileSync(path.resolve("tools/test/fixtures/lauf.gpx"), "utf8");
const pts = [...gpx.matchAll(/lat="([\d.]+)" lon="([\d.]+)"><ele>([\d.]+)<\/ele><time>([^<]+)</g)].map((m) => [+m[1], +m[2], +m[3], Date.parse(m[4])]);
const streams = { latlng: { data: pts.map((p) => [p[0], p[1]]) }, altitude: { data: pts.map((p) => p[2]) }, time: { data: pts.map((p) => (p[3] - pts[0][3]) / 1000) } };
const ACTS = [
  { id: 111, name: "Albtrauf Trail", sport_type: "TrailRun", start_date: new Date(pts[0][3]).toISOString(), start_date_local: "2026-10-12T11:00:00Z", distance: 13388, map: { summary_polyline: "abc" } },
  { id: 222, name: "Indoor Ride", sport_type: "VirtualRide", start_date: "2026-10-10T08:00:00Z", start_date_local: "2026-10-10T10:00:00Z", distance: 30000, map: { summary_polyline: "" } },
];

export default async function run(page) {
  const fail = [], ok = (c, m) => { if (!c) fail.push(m); };

  // 1) Ohne eingerichtete Strava-App: Logo sichtbar, Klick zeigt Weg über GPX-Export (kein Login)
  await page.waitForFunction(() => document.getElementById("strava-connect").getAttribute("href") === "#");
  ok(!(await page.$eval("#strava", (e) => e.hidden)), "Strava-Logo fehlt ohne Strava-App");
  await page.click("#strava-connect");
  ok(/Export GPX/.test(await page.textContent("#strava-msg")), "Hinweis zum GPX-Export fehlt");

  // 2) Mit Strava-App: Button führt zu strava.com mit richtigen Angaben
  await page.route("**/api/strava-config", (r) => r.fulfill({ contentType: "application/json", body: '{"clientId":"123"}' }));
  await page.reload();
  await page.waitForFunction(() => !document.getElementById("strava").hidden);
  const href = new URL(await page.$eval("#strava-connect", (a) => a.href));
  ok(href.origin + href.pathname === "https://www.strava.com/oauth/authorize", "Button-Ziel falsch");
  ok(href.searchParams.get("scope") === "activity:read", "Berechtigung falsch");
  ok(href.searchParams.get("redirect_uri") === "http://localhost:8000/api/strava-callback", "redirect_uri falsch");
  ok(Buffer.from(href.searchParams.get("state"), "base64url").toString() === PAGE, "state falsch");

  // 3) Rückkehr vom Login: Liste, Auswahl → Poster
  let revoked = false;
  await page.route("https://www.strava.com/api/v3/athlete/activities**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(ACTS) }));
  await page.route("https://www.strava.com/api/v3/activities/111/streams**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(streams) }));
  await page.route("https://www.strava.com/oauth/deauthorize", (r) => { revoked = r.request().headers().authorization === "Bearer tok"; r.fulfill({ body: "{}" }); });
  await page.goto("about:blank"); await page.goto(PAGE + "#strava=tok&exp=" + (Math.floor(Date.now() / 1000) + 3600));
  await page.waitForSelector("#strava-items button");
  ok(new URL(page.url()).hash === "#studio", "Schlüssel steht noch in der Adresse: " + page.url());
  ok(await page.$eval("#strava-connect", (e) => getComputedStyle(e).display === "none"), "Connect-Button sichtbar trotz Verbindung");
  ok((await page.$$("#strava-items button")).length === 1, "Aktivität ohne GPS wird gezeigt");
  await page.click("#strava-items button");
  await page.waitForFunction(() => (document.getElementById("cfg-img").dataset.want || "").startsWith("data:image/jpeg"), null, { timeout: 30000 });
  ok((await page.textContent("#cfg-sport-name")) === "Trail", "Sportart nicht auf Trail");
  ok((await page.textContent("#up-name")) === "Albtrauf Trail", "Name fehlt");
  // Rennname trägt der Kunde selbst ein (wird seit dem neuen Wand-Studio nicht mehr vorausgefüllt)
  await page.locator("#studio").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(SHOTS, "strava-list.png") });

  // 4) Trennen: Zugriff wird bei Strava zurückgezogen, Button wieder da
  await page.click("#strava-off");
  await page.waitForTimeout(300);
  ok(revoked, "Zugriff nicht zurückgezogen");
  ok(await page.$eval("#strava-connect", (e) => getComputedStyle(e).display !== "none"), "Button nach Trennen nicht sichtbar");

  // 5) Abbruch beim Login
  await page.goto("about:blank"); await page.goto(PAGE + "#strava-error=denied");
  await page.waitForFunction(() => !document.getElementById("strava-msg").hidden);
  ok(/cancelled/.test(await page.textContent("#strava-msg")), "Abbruch-Hinweis fehlt");

  // 6) Abgelaufener Schlüssel → Hinweis, wieder verbinden
  await page.unroute("https://www.strava.com/api/v3/athlete/activities**");
  await page.route("https://www.strava.com/api/v3/athlete/activities**", (r) => r.fulfill({ status: 401, body: "{}" }));
  await page.goto("about:blank"); await page.goto(PAGE + "#strava=old&exp=" + (Math.floor(Date.now() / 1000) + 3600));
  await page.waitForFunction(() => /expired/.test(document.getElementById("strava-msg").textContent), null, { timeout: 10000 }).catch(() => fail.push("Ablauf-Hinweis fehlt"));
  ok(!(await page.$eval("#strava-connect", (e) => e.hidden)), "Button nach Ablauf nicht sichtbar");

  return { pass: fail.length === 0, fail };
}
