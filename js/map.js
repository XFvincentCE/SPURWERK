// Kartendaten von OpenStreetMap (Overpass API) laden und als SVG zeichnen.
// Kartendaten: © OpenStreetMap-Mitwirkende, Lizenz ODbL – Hinweis steht klein auf jedem Poster.

// Hauptserver und Ersatz-Server (gleiche OpenStreetMap-Daten), falls einer überlastet ist
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const cache = new Map();

/** Welche Objekte geladen werden, hängt von der Kartengröße ab (große Gebiete = nur Hauptstraßen). */
function query([s, w, n, e], spanKm) {
  const bb = `${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
  const roads = spanKm < 9 ? "motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|track|path|footway|cycleway|bridleway|steps"
    : spanKm < 28 ? "motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|track"
    : "motorway|trunk|primary|secondary|tertiary";
  const nature = spanKm < 28
    ? `way["natural"="water"](${bb});relation["natural"="water"](${bb});way["waterway"~"^(river|canal|stream)$"](${bb});way["landuse"~"^(forest|grass|meadow|recreation_ground)$"](${bb});way["natural"="wood"](${bb});way["leisure"~"^(park|garden|golf_course)$"](${bb});`
    : `way["natural"="water"](${bb});relation["natural"="water"](${bb});way["waterway"~"^(river|canal)$"](${bb});way["landuse"="forest"](${bb});way["natural"="wood"](${bb});`;
  return `[out:json][timeout:90];(way["highway"~"^(${roads})$"](${bb});${nature});out geom qt;`;
}

/** Lädt die Kartendaten für einen Ausschnitt [süd, west, nord, ost]. */
export async function loadMap(bbox, spanKm) {
  const key = bbox.map((v) => v.toFixed(4)).join(",");
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    let err;
    for (const url of ENDPOINTS) {
      try {
        const r = await fetch(url, { method: "POST", body: new URLSearchParams({ data: query(bbox, spanKm) }) });
        if (!r.ok) throw new Error("Kartendienst antwortet nicht (" + r.status + ")");
        return classify((await r.json()).elements || []);
      } catch (e) { err = e; }
    }
    throw err;
  })();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

const MAJOR = /^(motorway|trunk|primary|secondary)$/, MEDIUM = /^(tertiary|unclassified|residential|living_street|pedestrian)$/;
function classify(els) {
  const out = { major: [], medium: [], minor: [], water: [], waterway: [], green: [] };
  for (const el of els) {
    const t = el.tags || {};
    const lines = el.type === "relation" ? (el.members || []).filter((m) => m.geometry && m.role !== "inner").map((m) => m.geometry) : el.geometry ? [el.geometry] : [];
    for (const g of lines) {
      const pts = g.map((p) => [p.lat, p.lon]);
      if (t.highway) (MAJOR.test(t.highway) ? out.major : MEDIUM.test(t.highway) ? out.medium : out.minor).push(pts);
      else if (t.waterway) out.waterway.push(pts);
      else if (t.natural === "water") out.water.push(pts);
      else out.green.push(pts);
    }
  }
  return out;
}

/** Zeichnet die Karte. `proj` wandelt [lat, lon] in Poster-Koordinaten um, `scaleKm` steuert Linienstärken. */
export function drawMap(data, proj, th, spanKm) {
  if (!data) return "";
  const path = (pts, close) => {
    let d = "", last = null;
    for (const p of pts) { const [x, y] = proj(p); const s = `${x.toFixed(1)},${y.toFixed(1)}`; if (s !== last) { d += (d ? "L" : "M") + s; last = s; } }
    return close ? d + "Z" : d;
  };
  const k = spanKm < 9 ? 1 : spanKm < 28 ? 0.6 : 0.4;
  const group = (arr, attrs, close) => arr.length ? `<g ${attrs}>${arr.map((g) => `<path d="${path(g, close)}"/>`).join("")}</g>` : "";
  return group(data.green, `fill="${th.green}" stroke="none"`, true)
    + group(data.water, `fill="${th.water}" stroke="none"`, true)
    + group(data.waterway, `fill="none" stroke="${th.water}" stroke-width="${7 * k + 3}" stroke-linecap="round" stroke-linejoin="round"`)
    + group(data.minor, `fill="none" stroke="${th.street}" stroke-width="${1.6 * k}" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"`)
    + group(data.medium, `fill="none" stroke="${th.street}" stroke-width="${3 * k + 0.6}" stroke-linecap="round" stroke-linejoin="round"`)
    + group(data.major, `fill="none" stroke="${th.streetMajor}" stroke-width="${6 * k + 1.5}" stroke-linecap="round" stroke-linejoin="round"`);
}
