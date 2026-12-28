// Strava-Login: Strava schickt den Kunden mit einem Einmal-Code hierher.
// Wir tauschen den Code gegen einen Zugangsschlüssel (braucht das Geheimnis, darum auf dem Server)
// und schicken den Kunden zurück ins Wand-Studio. Der Schlüssel steht nur im #-Teil der Adresse,
// der nie an einen Server geht. Aktivitätsdaten laufen NICHT über diesen Server.
//
// Einstellungen (Netlify → Environment variables, lokal in .env):
//   STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET  – von strava.com/settings/api
//   ALLOWED_RETURN – erlaubte Rücksprung-Adressen, z. B. "http://localhost:8000,https://spurwerk.myshopify.com"

export default async function stravaCallback(req) {
  const url = new URL(req.url);
  const allowed = (process.env.ALLOWED_RETURN || "http://localhost:8000").split(",").map((s) => s.trim()).filter(Boolean);
  let back = null;
  try { back = new URL(Buffer.from(url.searchParams.get("state") || "", "base64url").toString("utf8")); } catch {}
  // Nur zu eigenen Seiten zurückschicken – sonst könnte jemand den Schlüssel auf eine fremde Seite umleiten
  if (!back || !allowed.includes(back.origin)) return new Response("Unknown return address.", { status: 400 });

  const go = (fragment) => { back.hash = fragment; return new Response(null, { status: 302, headers: { Location: back.toString(), "Cache-Control": "no-store" } }); };
  const code = url.searchParams.get("code");
  if (!code) return go("strava-error=denied");                       // Kunde hat „Abbrechen“ geklickt
  if (!/activity:read/.test(url.searchParams.get("scope") || "")) return go("strava-error=scope");

  try {
    const r = await fetch("https://www.strava.com/oauth/token", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.STRAVA_CLIENT_ID, client_secret: process.env.STRAVA_CLIENT_SECRET, code, grant_type: "authorization_code" }),
    });
    if (!r.ok) return go("strava-error=token");
    const j = await r.json();
    return go(`strava=${encodeURIComponent(j.access_token)}&exp=${j.expires_at}`);
  } catch { return go("strava-error=token"); }
}

export const config = { path: "/api/strava-callback" };
