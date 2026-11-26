// GPX einlesen, Kennzahlen berechnen, Demo-Daten erzeugen
const R = 6371000, rad = (d) => (d * Math.PI) / 180;
const hav = (a, b) => {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export function parseGPX(text) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Das ist keine gültige GPX-Datei.");
  let nodes = [...doc.getElementsByTagNameNS("*", "trkpt")];
  if (!nodes.length) nodes = [...doc.getElementsByTagNameNS("*", "rtept")];
  if (nodes.length < 2) throw new Error("In der Datei wurden keine Streckenpunkte gefunden.");
  const val = (p, n) => p.getElementsByTagNameNS("*", n)[0]?.textContent;
  const pts = nodes.map((p) => {
    const ele = val(p, "ele"), time = val(p, "time"), hr = val(p, "hr"), cad = val(p, "cad");
    return { lat: +p.getAttribute("lat"), lon: +p.getAttribute("lon"),
      ele: ele != null ? +ele : null, t: time ? Date.parse(time) : null,
      hr: hr != null ? +hr : null, cad: cad != null ? +cad : null };
  }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  const trk = doc.getElementsByTagNameNS("*", "trk")[0];
  const name = trk ? [...trk.children].find((c) => c.localName === "name")?.textContent : null;
  return analyze(pts, name);
}

/** Kennzahlen: Distanz, Zeit, Höhenmeter, Tempo pro Punkt, Splits */
export function analyze(pts, name = null) {
  const n = pts.length, dist = new Float64Array(n);
  for (let i = 1; i < n; i++) dist[i] = dist[i - 1] + hav(pts[i - 1], pts[i]);
  const total = dist[n - 1];
  const hasTime = pts[0].t != null && pts[n - 1].t != null && pts[n - 1].t > pts[0].t;
  const hasEle = pts.filter((p) => p.ele != null).length > n * 0.5;
  const hrs = pts.map((p) => p.hr).filter((v) => v > 0);
  const hasHr = hrs.length > n * 0.3;

  // Höhe glätten + Höhenmeter mit Hysterese
  let gain = 0, loss = 0, eleMin = 0, eleMax = 0;
  const ele = new Float64Array(n);
  if (hasEle) {
    let last = 0;
    for (let i = 0; i < n; i++) { if (pts[i].ele != null) last = pts[i].ele; ele[i] = last; }
    const sm = ele.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) { s += ele[k]; c++; } return s / c; });
    let ref = sm[0];
    for (let i = 1; i < n; i++) { const d = sm[i] - ref; if (d > 3) { gain += d; ref = sm[i]; } else if (d < -3) { loss -= d; ref = sm[i]; } }
    ele.set(sm); eleMin = Math.min(...sm); eleMax = Math.max(...sm);
  }

  // Geschwindigkeit pro Punkt über ein 150-m-Fenster
  const speed = new Float64Array(n);
  if (hasTime) {
    let j = 0;
    for (let i = 1; i < n; i++) {
      while (j < i && dist[i] - dist[j] > 150) j++;
      const a = Math.max(0, j - 1), dt = (pts[i].t - pts[a].t) / 1000;
      speed[i] = dt > 0 ? (dist[i] - dist[a]) / dt : speed[i - 1];
    }
    speed[0] = speed[1];
  }
  const duration = hasTime ? (pts[n - 1].t - pts[0].t) / 1000 : null;

  return {
    name, pts, n, dist, ele, speed, total, duration, gain, loss, eleMin, eleMax,
    hasTime, hasEle, hasHr,
    hr: pts.map((p) => p.hr),
    avgHr: hasHr ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
    maxHr: hasHr ? Math.max(...hrs) : null,
    start: hasTime ? new Date(pts[0].t) : null,
  };
}

/** Zeit für jeden Abschnitt von `unitM` Metern (z. B. 1000 = km-Splits) */
export function splits(a, unitM) {
  if (!a.hasTime) return [];
  const out = []; let next = unitM, prevT = a.pts[0].t, prevD = 0;
  for (let i = 1; i < a.n; i++) {
    while (a.dist[i] >= next) {
      const f = (next - a.dist[i - 1]) / (a.dist[i] - a.dist[i - 1] || 1);
      const t = a.pts[i - 1].t + f * (a.pts[i].t - a.pts[i - 1].t);
      out.push({ d: next, sec: (t - prevT) / 1000, len: next - prevD });
      prevT = t; prevD = next; next += unitM;
    }
  }
  const rest = a.total - prevD;
  if (rest > unitM * 0.25) out.push({ d: a.total, sec: (a.pts[a.n - 1].t - prevT) / 1000, len: rest, partial: true });
  return out;
}

/* ---------------- Demo-Daten (künstlich erzeugt) ---------------- */
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

function synth({ km, seed, closed = true, base = 2.9, eleFn, hrBase = 150, lat0 = 48.49, lon0 = 9.21, n = 1600, start = "2026-10-12T09:00:00Z", stretch = 1 }) {
  const r = rng(seed);
  const harm = Array.from({ length: 6 }, (_, k) => ({ f: k + 1, ax: (r() - 0.3) / (k + 1) ** 1.2, ay: (r() - 0.3) / (k + 1) ** 1.2, p: r() * 6.28, q: r() * 6.28 }));
  const raw = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = u * Math.PI * 2;
    let x = 0, y = 0;
    for (const h of harm) { x += h.ax * Math.cos(h.f * t + h.p); y += h.ay * Math.sin(h.f * t + h.q); }
    if (!closed) { x += u * 2.2 * stretch; y += Math.sin(u * 3) * 0.3; }
    else { x += Math.cos(t) * stretch; y += Math.sin(t); }
    raw.push([x, y]);
  }
  let L = 0; for (let i = 1; i < raw.length; i++) L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
  const s = (km * 1000) / L, cos = Math.cos(rad(lat0));
  let t = Date.parse(start);
  const pts = [];
  raw.forEach(([x, y], i) => {
    const u = i / n, e = eleFn(u, r);
    if (i > 0) {
      const p = pts[i - 1], dx = (x - raw[i - 1][0]) * s, dy = (y - raw[i - 1][1]) * s;
      const d = Math.hypot(dx, dy), grade = (e - p.ele) / (d || 1);
      const v = base * (1 - Math.max(-0.25, Math.min(0.6, grade * 6))) * (0.94 + r() * 0.12) * (1 - u * 0.06);
      t += (d / v) * 1000;
    }
    const prevE = i ? pts[i - 1].ele : e;
    pts.push({ lat: lat0 + (y * s) / 111320, lon: lon0 + (x * s) / (111320 * cos), ele: e, t,
      hr: Math.round(hrBase + u * 10 + (e - prevE) * 3 + (r() - 0.5) * 4), cad: null });
  });
  return pts;
}

export const DEMOS = {
  run: () => analyze(synth({ km: 21.1, seed: 11, base: 3.25, hrBase: 152, eleFn: (u) => 320 + 22 * Math.sin(u * 9) + 12 * Math.sin(u * 23) }), "Halbmarathon"),
  trail: () => analyze(synth({ km: 24.6, seed: 5, base: 2.6, hrBase: 145, closed: true, stretch: 0.6, eleFn: (u) => 520 + 480 * Math.sin(Math.PI * u) ** 2 + 60 * Math.sin(u * 17) }), "Trail"),
  bike: () => analyze(synth({ km: 92, seed: 23, base: 8.6, hrBase: 138, closed: false, n: 2400, eleFn: (u) => 380 + 520 * Math.exp(-(((u - 0.35) / 0.08) ** 2)) + 340 * Math.exp(-(((u - 0.72) / 0.06) ** 2)) + 30 * Math.sin(u * 40) }), "Radmarathon"),
  swim: () => analyze(synth({ km: 1.9, seed: 3, base: 0.95, hrBase: 140, stretch: 2.4, n: 500, start: "2026-07-05T07:00:00Z", eleFn: () => 0 }), "Schwimmen"),
  triBike: () => analyze(synth({ km: 90, seed: 31, base: 9.2, hrBase: 135, closed: true, n: 2200, start: "2026-07-05T07:41:00Z", eleFn: (u) => 300 + 140 * Math.sin(u * 6.28 * 2) + 30 * Math.sin(u * 50) }), "Rad"),
  triRun: () => analyze(synth({ km: 21.1, seed: 47, base: 3.0, hrBase: 150, stretch: 1.8, n: 1200, start: "2026-07-05T10:20:00Z", eleFn: (u) => 300 + 8 * Math.sin(u * 30) }), "Laufen"),
};
