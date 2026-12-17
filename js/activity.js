// Aktivitätsdatei lesen: GPX (z. B. Strava-Export), TCX oder FIT (Uhren, Radcomputer), auch als .gz.
// Die Datei bleibt im Browser – nichts wird hochgeladen.
import { analyze, pointsFromGPX } from "./gpx.js";
import { parseFIT } from "./fit.js";

const UNSUPPORTED = "Unsupported file. Please upload a GPX, TCX or FIT file.";

/** name = Dateiname, buf = Inhalt. Gibt die Analyse wie analyze() zurück. */
export async function parseActivity(name, buf) {
  let bytes = new Uint8Array(buf);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) { // gzip, z. B. aus dem Strava-Gesamtexport
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    name = name.replace(/\.gz$/i, "");
  }
  const isFit = bytes.length > 12 && String.fromCharCode(...bytes.subarray(8, 12)) === ".FIT";
  let pts, title = null;
  if (isFit) pts = parseFIT(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  else {
    const text = new TextDecoder().decode(bytes);
    if (!/<(gpx|TrainingCenterDatabase)[\s>]/.test(text)) throw new Error(UNSUPPORTED);
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("This file is not a valid GPX or TCX file.");
    if (doc.documentElement.localName === "TrainingCenterDatabase") pts = pointsFromTCX(doc);
    else ({ pts, name: title } = pointsFromGPX(doc));
  }
  if (pts.length < 2) throw new Error("No track points found in this file. Is GPS switched on for this activity?");
  return analyze(pts, title);
}

function pointsFromTCX(doc) {
  const val = (el, n) => el.getElementsByTagNameNS("*", n)[0]?.textContent;
  return [...doc.getElementsByTagNameNS("*", "Trackpoint")].map((tp) => {
    const lat = val(tp, "LatitudeDegrees"), lon = val(tp, "LongitudeDegrees"), ele = val(tp, "AltitudeMeters");
    const time = val(tp, "Time"), hrEl = tp.getElementsByTagNameNS("*", "HeartRateBpm")[0], cad = val(tp, "Cadence") ?? val(tp, "RunCadence");
    return { lat: lat != null ? +lat : NaN, lon: lon != null ? +lon : NaN, ele: ele != null ? +ele : null,
      t: time ? Date.parse(time) : null, hr: hrEl ? +val(hrEl, "Value") : null, cad: cad != null ? +cad : null };
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
}
