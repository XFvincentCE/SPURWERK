// SPURWERK: Website (website/) in Shopify-Theme-Dateien umwandeln → shopify/theme/
// Aufruf: npm run shopify-theme
// Danach liegen die fertigen Dateien in shopify/theme/ und können ins Theme
// „SPURWERK Website 1:1“ übernommen werden (Section spurwerk-website + Assets spw-*).
// Bilder, Schriften, GSAP und Three.js liegen in Shopify unter Inhalte → Dateien
// mit dem Namen spw-<pfad mit -- statt />, z. B. img/fotoserie/trail.jpg → spw-img--fotoserie--trail.jpg.
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(ROOT, "website");
const OUT = path.join(ROOT, "shopify", "theme");
// 3D-Wand-Studio im Shop: vorerst aus (Shop hing beim Ansehen, 28.12.2026). Auf true = 3D wieder an.
const SHOP_3D = false;
const FILES = "https://cdn.shopify.com/s/files/1/1136/4450/3379/files/spw-";
// Versionsnummer aus dem Dateiinhalt: Shopifys CDN liefert sonst nach dem Ersetzen noch lange das alte Bild
const ver = (p) => { const f = path.join(WEB, p); return fs.existsSync(f) ? crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex").slice(0, 8) : ""; };
const file = (p) => FILES + p.replace(/\//g, "--") + (ver(p) ? "?v=" + ver(p) : ""); // Adresse in Shopify-Dateien
// Shopifys CDN verkleinert Bilder auf Wunsch (&width=) und liefert sie als WebP/AVIF – lädt viel schneller
const sized = (p, w) => { const u = file(p); return u + (u.includes("?") ? "&" : "?") + "width=" + w; };
// Große Hintergrundbilder im CSS: so breit reicht (Rest wäre unnötige Ladezeit)
const CSS_W = { "img/sprint-breit.jpg": 1800, "img/textures/beton_diff.jpg": 1024, "img/tex/nussbaum.jpg": 900, "img/tex/putz.jpg": 1024 };
// Bilder in der Seite: mehrere Größen anbieten, der Browser nimmt die passende
const SIZES = { "split-img": "(max-width: 900px) 100vw, 50vw", "about-img": "(max-width: 900px) 100vw, 45vw" };
const srcset = (tag) => {
  const m = tag.match(/src="(img\/[^"]+\.jpg)"/), w = +(tag.match(/width="(\d+)"/) || [])[1];
  if (!m || !w || / id="/.test(tag)) return tag; // Studio-Bild (id) tauscht das Skript selbst aus
  const ws = [360, 540, 720, 1000, 1440].filter((x) => x < w).concat(w);
  const cls = (tag.match(/class="([^"]*)"/) || [, ""])[1].split(" ").find((c) => SIZES[c]);
  const sizes = cls ? SIZES[cls] : "(max-width: 700px) 46vw, 340px"; // Poster in Shop-Kacheln und Galeriewand
  return tag.replace("<img ", `<img srcset="${ws.map((x) => `${sized(m[1], x)} ${x}w`).join(", ")}" sizes="${sizes}" `);
};
// Für Bilder, die das Skript erst zur Laufzeit wählt (Beispielposter je Disziplin)
const VERS = Object.fromEntries(fs.readdirSync(path.join(WEB, "img", "fotoserie")).map((n) => [`img/fotoserie/${n}`, ver(`img/fotoserie/${n}`)]));
const read = (n) => fs.readFileSync(path.join(WEB, n), "utf8");
const write = (n, s) => { const f = path.join(OUT, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const DEMOS = ["run", "trail", "bike"];

fs.rmSync(OUT, { recursive: true, force: true });

/* ---------- CSS: Bild- und Schrift-Adressen auf Shopify-Dateien ---------- */
// Klasse „section“ heißt im Shop „spw-section“: Das Shopify-Theme macht jede .section durchsichtig (dunkle Flächen fehlten sonst)
write("assets/spw-style.css", read("style.css").replace(/\.section(?![\w-])/g, ".spw-section").replace(/url\((?!["']?(data:|https?:))["']?((img|vendor)\/[^"')]+)["']?\)/g, (_, _d, p) => `url("${CSS_W[p] ? sized(p, CSS_W[p]) : file(p)}")`));

/* ---------- Skripte ---------- */
// Bildpfade in Anführungszeichen ("img/…", `img/${x}.jpg`) über window.spw() auflösen
const imgs = (s) => s
  .replace(/`(img\/[^`]*)`/g, (_, p) => `window.spw(\`${p}\`)`)
  .replace(/(["'])(img\/[^"']*)\1/g, (_, q, p) => `window.spw(${q}${p}${q})`);
// Importe auf die versionierten Theme-Adressen (sonst lädt der Browser evtl. eine alte Fassung)
const imports = (s, map) => s.replace(/from "([^"]+)"/g, (m, p) => (map[p] ? `from "{{ '${map[p]}' | asset_url }}"` : m));
const MAP = { "../js/activity.js": "spw-activity.js", "../js/gpx.js": "spw-gpx.js", "./film-poster.js": "spw-film-poster.js", "./upload.js": "spw-upload.js" };

write("assets/spw-shop.js", imgs(read("shop.js")));
write("assets/spw-motion.js", imgs(read("motion.js")));
write("assets/spw-studio3d.js", imgs(read("studio3d.js")));
write("assets/spw-film-poster.js", imgs(read("film-poster.js")));
write("assets/spw-upload.js.liquid", imports(imgs(read("upload.js")), MAP));
write("assets/spw-strava.js.liquid", imports(imgs(read("strava.js")), MAP));
for (const d of DEMOS) write(`assets/spw-demo-${d}.json`, read(`demo/${d}.json`));
for (const s of ["spw-upload.js.liquid", "spw-strava.js.liquid"]) {
  if (/\{\{(?! '[^']+' \| asset_url \}\})|\{%/.test(fs.readFileSync(path.join(OUT, "assets", s), "utf8"))) throw new Error(`${s}: enthält {{ oder {% – Liquid würde stören`);
}

/* ---------- Seite: Inhalt von <body> als Section ---------- */
const html = read("index.html");
let body = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
body = body.slice(0, body.indexOf("<!-- GSAP")); // Skripte kommen unten neu dazu
body = body
  .replace(/class="section(?=[\s"])/g, 'class="spw-section')
  .replace("<main>", '<div class="spw-main">').replace("</main>", "</div>")
  .replace('<a href="#" class="logo">', '<a href="/" class="logo">')
  .replace(/href="impressum\.html"/g, 'href="/pages/impressum"')
  .replace(/href="datenschutz\.html"/g, 'href="/policies/privacy-policy"')
  .replace(/<img [^>]*>/g, srcset)
  .replace(/(src|href)="((img|vendor)\/[^"]+)"/g, (_, a, p) => `${a}="${file(p)}"`);
if (/(src|href)="(?!https?:|\/|#|mailto:|data:)[^"]+"/.test(body)) throw new Error("Noch relative Adresse in index.html: " + body.match(/(src|href)="(?!https?:|\/|#|mailto:|data:)[^"]+"/)[0]);

const section = `{%- comment -%} SPURWERK-Website 1:1 – erzeugt mit „npm run shopify-theme“ aus website/index.html. Nicht hier ändern, sondern in website/ und neu erzeugen. {%- endcomment -%}
{{ 'spw-style.css' | asset_url | stylesheet_tag }}
<link rel="preload" href="${file("vendor/fonts/Inter.woff2")}" as="font" type="font/woff2" crossorigin>
<style>
  #header-group, .shopify-section-group-header-group, .shopify-section-group-footer-group, footer.footer:not(.spw-site footer), body > footer { display: none !important; }
  #MainContent { padding: 0 !important; margin: 0 !important; }
</style>
<script>
  window.SPW_V = ${JSON.stringify(VERS)};
  window.spw = function (p) { return ${JSON.stringify(FILES)} + p.replace(/\\//g, "--") + (window.SPW_V[p] ? "?v=" + window.SPW_V[p] : ""); };
  window.SPUR_MAP = {};
  ["Inter","Archivo","Fraunces","GeistMono"].forEach(function (f) { window.SPUR_MAP["vendor/fonts/" + f + ".woff2"] = window.spw("vendor/fonts/" + f + ".woff2"); });
${DEMOS.map((d) => `  window.SPUR_MAP["demo/${d}.json"] = "{{ 'spw-demo-${d}.json' | asset_url }}";`).join("\n")}
</script>
<div class="spw-site">
${body}
</div>
<script src="${file("vendor/gsap/gsap.min.js")}"></script>
<script src="${file("vendor/gsap/ScrollTrigger.min.js")}"></script>
<script src="{{ 'spw-shop.js' | asset_url }}"></script>
<script src="{{ 'spw-motion.js' | asset_url }}"></script>
${SHOP_3D ? `<!-- 3D-Wand-Studio: sagt dem Browser, wo Three.js in den Shopify-Dateien liegt (fehlte → nur flache Ansicht) -->
<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(["three.module.js", "addons/environments/RoomEnvironment.js", "addons/loaders/HDRLoader.js", "addons/utils/BufferGeometryUtils.js"].map((f) => [f === "three.module.js" ? "three" : "three/" + f, file("vendor/three/" + f)])) })}</script>
<script type="module" src="{{ 'spw-studio3d.js' | asset_url }}"></script>
` : "<!-- 3D aus: spw-studio3d.js wird gar nicht erst geladen -->\n"}
<script type="module" src="{{ 'spw-upload.js' | asset_url }}"></script>
${html.includes('src="strava.js"') ? `<script type="module" src="{{ 'spw-strava.js' | asset_url }}"></script>\n` : ""}{% schema %}
{ "name": "SPURWERK Website", "settings": [], "presets": [{ "name": "SPURWERK Website" }] }
{% endschema %}
`;
write("sections/spurwerk-website.liquid", section);

// Bilder, die in Shopify-Dateien liegen müssen (zum Abgleich beim Hochladen)
const needed = new Set();
for (const f of fs.readdirSync(OUT, { recursive: true })) {
  const p = path.join(OUT, f);
  if (fs.statSync(p).isFile()) for (const m of fs.readFileSync(p, "utf8").matchAll(/files\/spw-([\w.-]+)/g)) needed.add(m[1]);
}
// Foto-Serie lädt shop.js je Disziplin (Adresse wird erst im Browser zusammengesetzt)
for (const n of ["marathon", "halbmarathon", "trail", "triathlon", "hybrid", "cycling", "custom"]) needed.add(`img--fotoserie--${n}.jpg`);
write("dateien.txt", [...needed].sort().join("\n") + "\n");
console.log(`Fertig: ${OUT}\nShopify-Dateien nötig: ${needed.size} (Liste in shopify/theme/dateien.txt)`);
