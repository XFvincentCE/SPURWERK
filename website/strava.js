// SPURWERK Website – Aktivität direkt aus Strava wählen („Connect with Strava“).
// Ablauf: Button → Strava-Login → netlify/functions/strava-callback.mjs → zurück mit Schlüssel im #-Teil
// → Liste der letzten Aktivitäten (direkt von Strava in den Browser) → Auswahl → Poster wie beim Datei-Upload.
// Berechtigung nur „activity:read“: Privatzonen (z. B. um die Wohnung) bleiben ausgeblendet.
import { analyze } from "../js/gpx.js";
import { useActivity } from "./upload.js";

const $ = (id) => document.getElementById(id);
const box = $("strava");
const API_STRAVA = "https://www.strava.com/api/v3";
const KEY = "spurwerk-strava";
const SPORT = { Run: "run", VirtualRun: "run", TrailRun: "trail", Ride: "bike", GravelRide: "bike", MountainBikeRide: "bike", EBikeRide: "bike", EMountainBikeRide: "bike", VirtualRide: "bike" };

if (box) init();

async function init() {
  const api = box.dataset.api || location.origin; // Adresse der Login-Funktion (lokal: dieser Server)
  const msg = (t, err = false) => { const el = $("strava-msg"); el.hidden = !t; el.textContent = t || ""; el.classList.toggle("is-error", err); };

  // 1) Rückkehr vom Strava-Login: Schlüssel aus dem #-Teil holen und sofort aus der Adresse entfernen
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has("strava") || h.has("strava-error")) {
    if (h.has("strava")) sessionStorage.setItem(KEY, JSON.stringify({ token: h.get("strava"), exp: +h.get("exp") || 0 }));
    history.replaceState(null, "", location.pathname + location.search + "#studio");
    requestAnimationFrame(() => $("studio")?.scrollIntoView());
    if (h.get("strava-error") === "denied") msg("Strava connection was cancelled.");
    else if (h.has("strava-error")) msg("Strava connection did not work. Please try again or upload a file.", true);
  }

  // 2) Logo immer zeigen. Ohne eingerichtete Strava-App erklärt ein Klick den Weg über die GPX-Datei.
  box.hidden = false;
  let clientId = null;
  try { clientId = (await (await fetch(api + "/api/strava-config")).json()).clientId; } catch {}
  if (!clientId) {
    $("strava-connect").href = "#";
    $("strava-connect").onclick = (e) => {
      e.preventDefault();
      msg("Strava: open your activity on strava.com, click “…” and choose “Export GPX”. Then upload the file with the GPX button.");
    };
    return;
  }
  const state = btoa(location.origin + location.pathname + location.search).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  // Auf dem Handy die mobile Adresse: öffnet die Strava-App, falls installiert (sonst die Strava-Webseite)
  const mobile = matchMedia("(pointer: coarse)").matches && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  $("strava-connect").href = `https://www.strava.com/oauth/${mobile ? "mobile/" : ""}authorize?` + new URLSearchParams({
    client_id: clientId, response_type: "code", approval_prompt: "auto", scope: "activity:read",
    redirect_uri: api + "/api/strava-callback", state,
  });

  const session = () => { try { const s = JSON.parse(sessionStorage.getItem(KEY)); return s && s.exp * 1000 > Date.now() + 60000 ? s : null; } catch { return null; } };
  const call = async (path) => {
    const r = await fetch(API_STRAVA + path, { headers: { Authorization: "Bearer " + session().token } });
    if (r.status === 401) { disconnect(false); throw new Error("Your Strava login has expired. Please connect again."); }
    if (r.status === 429) throw new Error("Strava is busy right now. Please try again in 15 minutes or upload a file.");
    if (!r.ok) throw new Error("Strava did not answer. Please try again.");
    return r.json();
  };

  function show() {
    const on = !!session();
    $("strava-connect").hidden = on;
    $("strava-list").hidden = !on;
    if (on && !$("strava-items").children.length) more();
  }

  // 3) Aktivitäten mit GPS-Strecke auflisten
  let page = 0;
  async function more() {
    const btn = $("strava-more");
    btn.disabled = true; btn.textContent = "Loading …";
    try {
      const list = await call(`/athlete/activities?per_page=20&page=${++page}`);
      const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
      for (const act of list.filter((x) => x.map?.summary_polyline)) {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = `<strong></strong><small>${fmt.format(new Date(act.start_date_local.slice(0, 10)))} · ${(act.distance / 1000).toFixed(1)} km · ${act.sport_type.replace(/([a-z])([A-Z])/g, "$1 $2")}</small>`;
        b.querySelector("strong").textContent = act.name;
        b.onclick = () => pick(act, b);
        li.append(b);
        $("strava-items").append(li);
      }
      if (!$("strava-items").children.length && list.length < 20) msg("No activities with a GPS route found.");
      btn.hidden = list.length < 20;
    } catch (e) { msg(e.message, true); }
    btn.disabled = false; btn.textContent = "Show more";
  }

  // 4) Eine Aktivität wählen: Streckenpunkte holen und ans Studio geben
  async function pick(act, btn) {
    document.querySelectorAll("#strava-items button").forEach((x) => x.classList.toggle("is-active", x === btn));
    msg("Loading " + act.name + " …");
    try {
      const s = await call(`/activities/${act.id}/streams?keys=latlng,altitude,time,heartrate,cadence&key_by_type=true`);
      const ll = s.latlng?.data || [], t0 = Date.parse(act.start_date);
      const pts = ll.map(([lat, lon], i) => ({
        lat, lon, ele: s.altitude?.data[i] ?? null, t: s.time ? t0 + s.time.data[i] * 1000 : null,
        hr: s.heartrate?.data[i] ?? null, cad: s.cadence?.data[i] ?? null,
      }));
      if (pts.length < 2) throw new Error("This activity has no GPS route.");
      msg("");
      useActivity(analyze(pts, act.name), { label: act.name, sport: SPORT[act.sport_type] || "run", source: ["Strava activity", `${act.name} (${act.id})`] });
    } catch (e) { msg(e.message, true); }
  }

  // Trennen: Zugriff bei Strava zurückziehen und Schlüssel löschen
  async function disconnect(revoke = true) {
    const s = session();
    sessionStorage.removeItem(KEY);
    if (revoke && s) fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { Authorization: "Bearer " + s.token } }).catch(() => {});
    $("strava-items").replaceChildren(); page = 0;
    show();
  }

  $("strava-more").onclick = more;
  $("strava-off").onclick = () => disconnect();
  show();
}
