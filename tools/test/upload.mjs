// Browser-Test für den Upload im Wand-Studio der Website.
// node <browser-automation>/browser.mjs http://localhost:8000/website/index.html --script tools/test/upload.mjs
import path from "node:path";
const FIX = path.resolve("tools/test/fixtures");
const SHOTS = process.env.SHOTS || ".";

export default async function run(page) {
  const fail = [], ok = (c, m) => { if (!c) fail.push(m); };
  const src = () => page.$eval("#cfg-img", (i) => i.dataset.want || i.src);
  const waitSrc = (pred) => page.waitForFunction(pred, null, { timeout: 30000 });

  ok(await page.$eval("#up-fields", (e) => getComputedStyle(e).display === "none"), "Textfelder sichtbar ohne Strecke");

  // 1) Kartendienst blockiert → Poster trotzdem da, Hinweis sichtbar
  await page.route("**/overpass-api.de/**", (r) => r.abort());
  await page.setInputFiles("#up-file", path.join(FIX, "lauf.gpx"));
  await waitSrc(() => (document.getElementById("cfg-img").dataset.want || "").startsWith("data:image/jpeg"));
  await page.waitForFunction(() => document.getElementById("up-status").classList.contains("is-error"), null, { timeout: 15000 });
  ok(/map could not load/i.test(await page.textContent("#up-status")), "Karten-Hinweis fehlt");
  ok(await page.$("#up-status .up-retry"), "Try-again-Knopf fehlt");
  await page.unroute("**/overpass-api.de/**");

  // 2) Mit Karte: Felder gefüllt, studioState zeigt eigenes Poster
  await page.setInputFiles("#up-file", path.join(FIX, "lauf.fit"));
  await page.waitForFunction(() => /Change the text|could not load/.test(document.getElementById("up-status").textContent), null, { timeout: 60000 });
  const mapOk = /Change the text/.test(await page.textContent("#up-status"));
  await page.waitForTimeout(800);
  ok((await src()) === (await page.evaluate(() => window.studioState.poster)), "studioState.poster ≠ Bild");
  ok(await page.$eval('[data-up="date"]', (i) => i.value === "12. Oktober 2026"), "Datum nicht gefüllt");
  ok((await page.textContent("#up-name")) === "lauf.fit", "Dateiname fehlt");
  await page.fill('[data-up="title"]', "Stadtlauf Reutlingen");
  await page.fill('[data-up="location"]', "Reutlingen");
  await page.waitForTimeout(1500);
  await page.locator("#studio").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(SHOTS, "up-papier.png") });

  // 3) Design wechseln → neues Bild
  const before = await src();
  await page.click('[data-group="theme"] [data-key="nacht"]');
  await waitSrc((b) => (document.getElementById("cfg-img").dataset.want || "") !== b, before).catch(() => {});
  await page.waitForFunction((b) => document.getElementById("cfg-img").dataset.want !== b, before, { timeout: 15000 }).catch(() => fail.push("Design-Wechsel ohne neues Bild"));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(SHOTS, "up-nacht.png") });

  // 4) Triathlon → Hinweis, Beispielposter
  await page.click('[data-group="sport"] [data-key="tri"]');
  await page.waitForTimeout(300);
  ok(!(await page.$eval("#up-note", (n) => n.hidden)), "Triathlon-Hinweis fehlt");
  ok((await src()).includes("img/posters/tri-"), "Triathlon zeigt nicht das Beispiel");
  await page.click('[data-group="sport"] [data-key="run"]');

  // 5) Kaputte Datei → Fehlermeldung, eigenes Poster bleibt
  await page.setInputFiles("#up-file", path.join(FIX, "kaputt.gpx"));
  await page.waitForTimeout(500);
  ok(/unsupported/i.test(await page.textContent("#up-status")), "Fehler bei kaputter Datei fehlt");

  // 6) Bestellen im (simulierten) Shopify-Shop
  let cartBody = null;
  await page.route("**/products/lauf-poster.js", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ variants: [
    { id: 11, options: ["Papier", "A4"] }, { id: 12, options: ["Nacht", "A4"] }, { id: 13, options: ["Nacht", "A3"] }] }) }));
  await page.route("**/cart/add.js", (r) => { cartBody = JSON.parse(r.request().postData()); r.fulfill({ contentType: "application/json", body: "{}" }); });
  await page.route("**/cart", (r) => r.fulfill({ contentType: "text/html", body: "<h1>cart</h1>" }));
  await page.evaluate(() => { window.Shopify = {}; const b = document.getElementById("cfg-buy"); b.href = "/products/lauf-poster"; b.removeAttribute("target"); });
  await page.click('[data-group="size"] [data-value="A3"]');
  await page.click("#cfg-buy");
  await page.waitForTimeout(1500);
  ok(cartBody?.items?.[0]?.id === 13, "falsche Variante: " + JSON.stringify(cartBody));
  ok(cartBody?.items?.[0]?.properties?.Title === "Stadtlauf Reutlingen", "Titel fehlt im Warenkorb");
  ok(cartBody?.items?.[0]?.properties?.["Activity file"] === "lauf.fit", "Dateiname fehlt im Warenkorb");

  return { pass: fail.length === 0, fail, mapOk, cart: cartBody };
}
