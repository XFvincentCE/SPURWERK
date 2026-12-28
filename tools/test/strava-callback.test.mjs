// Test der Strava-Login-Funktion (ohne echtes Strava): node --test tools/test/
import test from "node:test";
import assert from "node:assert/strict";
import fn from "../../netlify/functions/strava-callback.mjs";

process.env.ALLOWED_RETURN = "http://localhost:8000,https://shop.example";
process.env.STRAVA_CLIENT_ID = "123"; process.env.STRAVA_CLIENT_SECRET = "geheim";
const state = (u) => Buffer.from(u).toString("base64url");
const call = (q) => fn(new Request("http://localhost:8000/api/strava-callback?" + new URLSearchParams(q)));

test("tauscht Code gegen Schlüssel und springt zurück", async () => {
  let sent;
  globalThis.fetch = async (u, o) => { sent = { u, body: JSON.parse(o.body) }; return new Response(JSON.stringify({ access_token: "abc", expires_at: 99 })); };
  const r = await call({ code: "c1", scope: "read,activity:read", state: state("https://shop.example/#studio") });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), "https://shop.example/#strava=abc&exp=99");
  assert.equal(sent.u, "https://www.strava.com/oauth/token");
  assert.deepEqual(sent.body, { client_id: "123", client_secret: "geheim", code: "c1", grant_type: "authorization_code" });
});

test("fremde Rücksprung-Adresse wird abgelehnt", async () => {
  const r = await call({ code: "c1", scope: "activity:read", state: state("https://boese.example/") });
  assert.equal(r.status, 400);
});

test("Abbruch beim Kunden", async () => {
  const r = await call({ error: "access_denied", state: state("http://localhost:8000/website/index.html") });
  assert.equal(r.headers.get("location"), "http://localhost:8000/website/index.html#strava-error=denied");
});

test("ohne Aktivitäts-Berechtigung", async () => {
  const r = await call({ code: "c1", scope: "read", state: state("http://localhost:8000/x") });
  assert.match(r.headers.get("location"), /#strava-error=scope$/);
});

test("Strava lehnt Code ab", async () => {
  globalThis.fetch = async () => new Response("bad", { status: 400 });
  const r = await call({ code: "c1", scope: "activity:read", state: state("http://localhost:8000/x") });
  assert.match(r.headers.get("location"), /#strava-error=token$/);
});
