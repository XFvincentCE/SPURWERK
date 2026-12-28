// Gibt der Website die öffentliche Strava-App-Nummer (Client ID). Ohne Nummer bleibt der Strava-Button versteckt.
export default async function stravaConfig(req) {
  const allowed = (process.env.ALLOWED_RETURN || "http://localhost:8000").split(",").map((s) => s.trim());
  const origin = req.headers.get("origin");
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify({ clientId: process.env.STRAVA_CLIENT_ID || null }), { headers });
}

export const config = { path: "/api/strava-config" };
