// Legt einen Ordner für eine neue Bestellung an.
//   npm run neue-bestellung -- "Anna Muster" run
// Ergebnis: orders/<Jahr>-<Nr>/auftrag.json und notizen.md. Die GPX-Datei des Kunden legst du als strecke.gpx dazu.
const fs = require("fs");
const path = require("path");

const [name = "Kunde", sport = "run"] = process.argv.slice(2);
const base = path.resolve(__dirname, "..", "orders");
fs.mkdirSync(base, { recursive: true });
const year = new Date().getFullYear();
const nums = fs.readdirSync(base).filter((d) => d.startsWith(year + "-")).map((d) => +d.split("-")[1]).filter(Boolean);
const id = `${year}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, "0")}`;
const dir = path.join(base, id);
fs.mkdirSync(dir);

const gpx = sport === "tri" ? { swim: "", bike: "rad.gpx", run: "laufen.gpx" } : sport === "hybrid" ? {} : { main: "strecke.gpx" };
const job = {
  bestellung: id, kunde: name, kanal: "Etsy", status: "neu",
  sport, theme: "papier", colorBy: "solid", format: "A3",
  opts: { elevation: true, stats: true },
  text: { title: "", location: "", date: "", athlete: name, brand: "" },
  gpx,
  ...(sport === "hybrid" ? { hybrid: { runs: Array(8).fill(""), stations: Array(8).fill(""), roxzone: "" } } : {}),
  ...(sport === "tri" ? { text: { title: "", location: "", date: "", athlete: name, brand: "", t1: "", t2: "", swimKm: "1.9", swimTime: "" } } : {}),
};
fs.writeFileSync(path.join(dir, "auftrag.json"), JSON.stringify(job, null, 2) + "\n");
// Poster im Foto-Look (Shopify-Shop): film.json → npm run film-druck
const disziplin = { run: "marathon", trail: "trail", bike: "bike", tri: "tri", hybrid: "hybrid" }[sport] || sport;
fs.writeFileSync(path.join(dir, "film.json"), JSON.stringify({
  bestellung: id, kunde: name, disziplin, format: "A3", flaeche: "dark",
  aktivitaet: "strecke.gpx", foto: "",
  text: { rennen: "", ort: "", name, startnummer: "", datum: "" },
}, null, 2) + "\n");
fs.writeFileSync(path.join(dir, "notizen.md"), `# Bestellung ${id} – ${name}\n\n- Eingang: ${new Date().toLocaleDateString("de-DE")}\n- Kanal: Etsy\n- Status: neu → Vorschau gesendet → freigegeben → geliefert\n\n## Wünsche des Kunden\n\n\n## Verlauf\n\n`);
console.log(`Neue Bestellung angelegt: orders/${id}`);
console.log(`1. GPX-Datei des Kunden als ${Object.values(gpx).filter(Boolean).join(", ") || "(keine, Zeiten in auftrag.json)"} in den Ordner legen`);
console.log(`2. auftrag.json ausfüllen`);
console.log(`3. npm run render -- orders/${id}/auftrag.json   (Karten-Poster, Etsy)`);
console.log(`   oder: film.json ausfüllen und  npm run film-druck -- orders/${id}/film.json   (Foto-Poster, Shopify)`);
