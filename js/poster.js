// SPURWERK – Poster als SVG. Koordinaten 2100 × 2970 (DIN-A-Verhältnis).
import { drawMap } from "./map.js";

export const W = 2100, H = 2970;
const M = 140; // Rand

const SANS = "Inter, 'Helvetica Neue', Arial, sans-serif";
const WIDE = "Archivo, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";

export const THEMES = {
  papier:   { name: "Papier",   bg: "#f3efe6", ink: "#1e1d1a", muted: "#7d786d", street: "rgba(30,29,26,0.15)", streetMajor: "rgba(30,29,26,0.30)", water: "#d3dcdc", green: "#e4e4d3", route: "#d6452b", ramp: ["#f2b8a4", "#e0694a", "#c2351c", "#7e1f0c"], title: "serif" },
  nacht:    { name: "Nacht",    bg: "#0f1318", ink: "#ebedf0", muted: "#8a9099", street: "rgba(235,237,240,0.10)", streetMajor: "rgba(235,237,240,0.22)", water: "#17222c", green: "#131b18", route: "#f2b134", ramp: ["#7a5410", "#c98a17", "#f2b134", "#fde3a7"], title: "wide" },
  marine:   { name: "Marine",   bg: "#13203a", ink: "#f2ede3", muted: "#97a0b3", street: "rgba(242,237,227,0.12)", streetMajor: "rgba(242,237,227,0.25)", water: "#0d182d", green: "#16243f", route: "#ff8a3d", ramp: ["#8a3d12", "#d4621f", "#ff8a3d", "#ffd2b0"], title: "wide" },
  salbei:   { name: "Salbei",   bg: "#e6eae1", ink: "#1f2d27", muted: "#6e7a72", street: "rgba(31,45,39,0.15)", streetMajor: "rgba(31,45,39,0.30)", water: "#c8d6d6", green: "#d6ddcb", route: "#1d5a43", ramp: ["#9fc8b2", "#3f8a68", "#1d5a43", "#0b3123"], title: "serif" },
  kontrast: { name: "Kontrast", bg: "#ffffff", ink: "#0a0a0a", muted: "#8a8a8a", street: "rgba(10,10,10,0.13)", streetMajor: "rgba(10,10,10,0.28)", water: "#e6edf2", green: "#f0f2ea", route: "#1f4fff", ramp: ["#a9bcff", "#5b7dff", "#1f4fff", "#0a2aa6"], title: "wide" },
};

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const hms = (s) => { if (s == null || !isFinite(s)) return "–"; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const pace = (sec) => { if (!isFinite(sec)) return "–"; let m = Math.floor(sec / 60), s = Math.round(sec % 60); if (s === 60) { m++; s = 0; } return `${m}:${String(s).padStart(2, "0")}`; };
const de = (n, d = 0) => Number(n).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
export function parseTime(v) { if (v == null || v === "") return null; const p = String(v).trim().split(":").map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0); }

/* ---------- Farbe ---------- */
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function rampColor(ramp, t) {
  t = Math.min(1, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(t)), f = t - i, a = hex2rgb(ramp[i]), b = hex2rgb(ramp[i + 1]);
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, "0")).join("");
}
const pct = (arr, p) => { const s = arr.filter((v) => v != null && isFinite(v)).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * p)] : 0; };
function metric(a, by) {
  let vals = null;
  if (by === "speed" && a.hasTime) vals = Array.from(a.speed);
  else if (by === "hr" && a.hasHr) vals = a.hr.map((v) => v || null);
  else if (by === "ele" && a.hasEle && a.eleMax - a.eleMin > 5) vals = Array.from(a.ele);
  if (!vals) return null;
  const lo = pct(vals, 0.04), hi = pct(vals, 0.96);
  return vals.map((v) => (v == null ? 0.5 : (v - lo) / (hi - lo || 1)));
}

/* ---------- Projektion ---------- */
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const invMerc = (y) => (Math.atan(Math.exp(y)) - Math.PI / 4) * (360 / Math.PI);
/** Passt die Strecke in `box` ein und liefert Projektion, Karten-Ausschnitt (bbox) und Breite in km. */
export function fit(a, box, pad) {
  const step = Math.max(1, Math.floor(a.n / 1500));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < a.n; i += step) { const p = a.pts[i], x = (p.lon * Math.PI) / 180, y = mercY(p.lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.min((box.w - 2 * pad) / (x1 - x0 || 1e-6), (box.h - 2 * pad) / (y1 - y0 || 1e-6));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mx = box.x + box.w / 2, my = box.y + box.h / 2;
  const proj = ([lat, lon]) => [mx + ((lon * Math.PI) / 180 - cx) * s, my - (mercY(lat) - cy) * s];
  const lonAt = (px) => ((cx + (px - mx) / s) * 180) / Math.PI, latAt = (py) => invMerc(cy - (py - my) / s);
  const bbox = [latAt(box.y + box.h), lonAt(box.x), latAt(box.y), lonAt(box.x + box.w)];
  const spanKm = ((bbox[3] - bbox[1]) * 111.32 * Math.cos((((bbox[0] + bbox[2]) / 2) * Math.PI) / 180));
  return { proj, bbox, spanKm };
}

/** Kartenfelder je Layout – die App lädt dafür die Kartendaten. */
export function mapSlots(st) {
  const d = st.data;
  if (st.sport === "hybrid") return [];
  if (st.sport === "tri") return [
    d.bike && { key: "bike", a: d.bike, box: { x: M, y: M, w: W - 2 * M, h: 1240 }, pad: 110 },
    d.run && { key: "run", a: d.run, box: { x: M, y: 1420, w: 895, h: 700 }, pad: 70 },
  ].filter(Boolean);
  return d.main ? [{ key: "main", a: d.main, box: { x: M, y: M, w: W - 2 * M, h: 1980 }, pad: 160 }] : [];
}

/* ---------- Bausteine ---------- */
function routeSvg(a, proj, th, opts, width) {
  const step = Math.max(1, Math.ceil(a.n / 2500)), idx = [];
  for (let i = 0; i < a.n; i += step) idx.push(i);
  if (idx.at(-1) !== a.n - 1) idx.push(a.n - 1);
  const xy = idx.map((i) => proj([a.pts[i].lat, a.pts[i].lon]).map((v) => +v.toFixed(1)));
  const full = "M" + xy.join("L");
  let s = `<path d="${full}" fill="none" stroke="${th.bg}" stroke-width="${width + 12}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
  const m = opts.colorBy !== "solid" ? metric(a, opts.colorBy) : null;
  if (!m) s += `<path d="${full}" fill="none" stroke="${th.route}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  else {
    const B = 24; let cur = null, d = "", out = "";
    const flush = () => { if (d) out += `<path d="${d}" stroke="${rampColor(th.ramp, cur / (B - 1))}"/>`; };
    for (let k = 1; k < xy.length; k++) { const b = Math.round(Math.min(1, Math.max(0, m[idx[k]])) * (B - 1)); if (b !== cur) { flush(); d = `M${xy[k - 1]}`; cur = b; } d += `L${xy[k]}`; }
    flush();
    s += `<g fill="none" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${out}</g>`;
  }
  const [sx, sy] = xy[0], [ex, ey] = xy.at(-1), r = width * 1.15;
  if (Math.hypot(sx - ex, sy - ey) > width * 4) s += `<circle cx="${ex}" cy="${ey}" r="${r}" fill="${th.ink}" stroke="${th.bg}" stroke-width="${width * 0.5}"/>`;
  s += `<circle cx="${sx}" cy="${sy}" r="${r}" fill="${th.bg}" stroke="${th.ink}" stroke-width="${width * 0.55}"/>`;
  return s;
}

let clipN = 0;
function mapPanel(slot, st, th, width) {
  const { a, box, pad, key } = slot, f = fit(a, box, pad), id = "c" + clipN++;
  const data = st.maps?.[key];
  return `<clipPath id="${id}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath>
    <g clip-path="url(#${id})">${drawMap(data, f.proj, th, f.spanKm)}${routeSvg(a, f.proj, th, st.opts, width)}</g>`;
}

function titleBlock(th, title, sub, y, maxW = W - 2 * M) {
  const serif = th.title === "serif", t = serif ? title : title.toUpperCase();
  const base = serif ? 170 : 128, per = serif ? 0.52 : 0.86;
  const size = Math.min(base, maxW / Math.max(1, t.length * per));
  const titleSvg = serif
    ? `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="${SERIF}" font-weight="500" font-size="${size.toFixed(0)}" fill="${th.ink}">${esc(t)}</text>`
    : `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="${WIDE}" style="font-stretch:125%" font-weight="700" font-size="${size.toFixed(0)}" letter-spacing="${(size * 0.08).toFixed(1)}" fill="${th.ink}">${esc(t)}</text>`;
  return titleSvg + `<text x="${W / 2}" y="${y + 78}" text-anchor="middle" font-family="${SANS}" font-weight="500" font-size="30" letter-spacing="9" fill="${th.muted}">${esc(sub.toUpperCase())}</text>`;
}

function statsRow(items, y, th) {
  if (!items.length) return "";
  const colW = (W - 2 * M) / items.length;
  let s = `<line x1="${M}" x2="${W - M}" y1="${y - 82}" y2="${y - 82}" stroke="${th.ink}" stroke-width="1.5" opacity="0.18"/>`;
  items.forEach((it, i) => {
    const cx = M + colW * (i + 0.5);
    s += `<text x="${cx}" y="${y}" text-anchor="middle" font-family="${WIDE}" font-weight="600" font-size="72" fill="${th.ink}">${esc(it.v)}<tspan font-size="32" font-weight="500" fill="${th.muted}" dx="6">${esc(it.u || "")}</tspan></text>
      <text x="${cx}" y="${y + 50}" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="21" letter-spacing="5" fill="${th.muted}">${esc(it.l.toUpperCase())}</text>`;
    if (i) s += `<line x1="${M + colW * i}" x2="${M + colW * i}" y1="${y - 52}" y2="${y + 52}" stroke="${th.ink}" stroke-width="1.5" opacity="0.14"/>`;
  });
  return s;
}

function elevationStrip(a, box, th) {
  if (!a.hasEle || a.eleMax - a.eleMin < 3) return "";
  const step = Math.max(1, Math.ceil(a.n / 700)), lo = a.eleMin - (a.eleMax - a.eleMin) * 0.25, hi = a.eleMax;
  const pts = [];
  for (let i = 0; i < a.n; i += step) pts.push([box.x + (a.dist[i] / a.total) * box.w, box.y + box.h - ((a.ele[i] - lo) / (hi - lo || 1)) * box.h].map((v) => v.toFixed(1)));
  const line = "M" + pts.join("L");
  return `<path d="${line}L${box.x + box.w},${box.y + box.h}L${box.x},${box.y + box.h}Z" fill="${th.route}" opacity="0.12"/>
    <path d="${line}" fill="none" stroke="${th.route}" stroke-width="3" stroke-linejoin="round"/>
    <text x="${box.x}" y="${box.y + box.h + 36}" font-family="${SANS}" font-size="20" font-weight="600" letter-spacing="4" fill="${th.muted}">0 KM</text>
    <text x="${box.x + box.w}" y="${box.y + box.h + 36}" text-anchor="end" font-family="${SANS}" font-size="20" font-weight="600" letter-spacing="4" fill="${th.muted}">${de(a.total / 1000, 1)} KM · ${Math.round(a.eleMin)}–${Math.round(a.eleMax)} M HÖHE</text>`;
}

function footer(th, t, osm) {
  return `<text x="${M}" y="${H - 110}" font-family="${SANS}" font-weight="600" font-size="30" letter-spacing="6" fill="${th.ink}">${esc((t.athlete || "").toUpperCase())}</text>
    <text x="${W - M}" y="${H - 110}" text-anchor="end" font-family="${SANS}" font-weight="500" font-size="26" letter-spacing="5" fill="${th.muted}">${esc((t.brand || "").toUpperCase())}</text>
    ${osm ? `<text x="${W - M}" y="${H - 62}" text-anchor="end" font-family="${SANS}" font-size="16" fill="${th.muted}" opacity="0.8">Kartendaten © OpenStreetMap-Mitwirkende</text>` : ""}`;
}

const wrap = (th, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs></defs><rect width="${W}" height="${H}" fill="${th.bg}"/>${inner}</svg>`;
const sub = (t) => [t.location, t.date].filter(Boolean).join("  ·  ");

/* ---------- Layouts ---------- */
function single(st, th) {
  const a = st.data.main, t = st.text, o = st.opts;
  if (!a) return wrap(th, `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="${SANS}" font-size="44" fill="${th.muted}">GPX-Datei laden</text>`);
  const slot = mapSlots(st)[0], bike = st.sport === "bike";
  let s = mapPanel(slot, st, th, bike ? 9 : 12);
  s += titleBlock(th, t.title || "", sub(t), 2290);
  const km = a.total / 1000, dur = a.duration;
  const items = [{ v: de(km, km < 100 ? 1 : 0), u: "km", l: "Distanz" }];
  if (dur) items.push({ v: hms(dur), l: "Zeit" }, bike ? { v: de((km / dur) * 3600, 1), u: "km/h", l: "Ø Tempo" } : { v: pace(dur / km), u: "/km", l: "Ø Pace" });
  if (a.hasEle && a.gain > 20) items.push({ v: de(a.gain), u: "m", l: "Höhenmeter" });
  else if (a.avgHr) items.push({ v: a.avgHr, u: "bpm", l: "Ø Puls" });
  if (o.stats) s += statsRow(items, 2560, th);
  if (o.elevation) s += elevationStrip(a, { x: M, y: o.stats ? 2660 : 2500, w: W - 2 * M, h: o.stats ? 70 : 180 }, th);
  return wrap(th, s + footer(th, t, !!st.maps?.main));
}

function triathlon(st, th) {
  const { swim, bike, run } = st.data, t = st.text, slots = mapSlots(st);
  let s = "";
  for (const sl of slots) s += mapPanel(sl, st, th, sl.key === "bike" ? 9 : 9);
  // Schwimmen: Wasserfläche mit Strecke
  const sb = { x: 1065, y: 1420, w: 895, h: 700 };
  s += `<rect x="${sb.x}" y="${sb.y}" width="${sb.w}" height="${sb.h}" fill="${th.water}"/>`;
  if (swim) { const f = fit(swim, sb, 90); s += routeSvg(swim, f.proj, { ...th, bg: th.water }, st.opts, 9); }
  const lab = (x, y, txt) => `<rect x="${x}" y="${y}" width="${txt.length * 17 + 44}" height="54" fill="${th.bg}"/><text x="${x + 22}" y="${y + 36}" font-family="${SANS}" font-weight="600" font-size="22" letter-spacing="5" fill="${th.ink}">${esc(txt)}</text>`;
  const legs = {
    swim: { sec: swim?.duration ?? parseTime(t.swimTime), km: swim ? swim.total / 1000 : +String(t.swimKm || 0).replace(",", ".") },
    bike: { sec: bike?.duration ?? null, km: bike ? bike.total / 1000 : 0 },
    run: { sec: run?.duration ?? null, km: run ? run.total / 1000 : 0 },
  };
  s += lab(M, M, `RAD · ${de(legs.bike.km, 0)} KM`) + lab(M, 1420, `LAUFEN · ${de(legs.run.km, 1)} KM`) + lab(sb.x, sb.y, `SCHWIMMEN · ${de(legs.swim.km, 1)} KM`);
  s += titleBlock(th, t.title || "", sub(t), 2300);
  const t1 = parseTime(t.t1) || 0, t2 = parseTime(t.t2) || 0;
  const total = (legs.swim.sec || 0) + t1 + (legs.bike.sec || 0) + t2 + (legs.run.sec || 0);
  // Zeitleiste
  const parts = [["swim", legs.swim.sec, th.ramp[0]], ["t1", t1, th.muted], ["bike", legs.bike.sec, th.ramp[1]], ["t2", t2, th.muted], ["run", legs.run.sec, th.ramp[2]]];
  let x = M; const bw = W - 2 * M;
  for (const [k, sec, c] of parts) { if (!sec) continue; const w = (sec / (total || 1)) * bw; s += `<rect x="${x.toFixed(1)}" y="2425" width="${Math.max(2, w - 5).toFixed(1)}" height="14" fill="${c}" opacity="${k.startsWith("t") ? 0.45 : 1}"/>`; x += w; }
  s += statsRow([
    { v: hms(total), l: "Gesamtzeit" },
    { v: hms(legs.swim.sec), l: `Schwimmen · ${legs.swim.km ? pace(legs.swim.sec / legs.swim.km / 10) : "–"} /100 m` },
    { v: hms(legs.bike.sec), l: `Rad · ${legs.bike.km && legs.bike.sec ? de((legs.bike.km / legs.bike.sec) * 3600, 1) : "–"} km/h` },
    { v: hms(legs.run.sec), l: `Laufen · ${legs.run.km && legs.run.sec ? pace(legs.run.sec / legs.run.km) : "–"} /km` },
  ], 2600, th);
  return wrap(th, s + footer(th, t, !!(st.maps?.bike || st.maps?.run)));
}

export const STATIONS = ["Ski-Ergometer", "Schlitten schieben", "Schlitten ziehen", "Burpee-Weitsprung", "Rudern", "Farmer's Carry", "Sandsack-Ausfallschritte", "Wall Balls"];

function hybrid(st, th) {
  const h = st.data.hybrid, t = st.text, seg = [];
  for (let i = 0; i < 8; i++) { seg.push({ l: `Lauf ${i + 1}`, sec: parseTime(h.runs[i]) || 0, run: true }); seg.push({ l: h.names[i] || STATIONS[i], sec: parseTime(h.stations[i]) || 0, run: false }); }
  const zones = parseTime(h.roxzone) || 0, segTotal = seg.reduce((a, x) => a + x.sec, 0) || 1, total = segTotal + zones;
  const cx = W / 2, cy = 960, r1 = 600, r0 = 430, gap = 0.014;
  const runs = seg.filter((x) => x.run).map((x) => x.sec), rMin = Math.min(...runs), rMax = Math.max(...runs);
  const P = (r, an) => `${(cx + r * Math.cos(an)).toFixed(1)},${(cy + r * Math.sin(an)).toFixed(1)}`;
  const arc = (a, b, ri, ro) => { const lg = b - a > Math.PI ? 1 : 0; return `M${P(ro, a)}A${ro},${ro} 0 ${lg} 1 ${P(ro, b)}L${P(ri, b)}A${ri},${ri} 0 ${lg} 0 ${P(ri, a)}Z`; };
  let s = "", a0 = -Math.PI / 2;
  seg.forEach((x) => {
    const a1 = a0 + (x.sec / segTotal) * Math.PI * 2;
    const fill = x.run ? rampColor(th.ramp, 0.3 + 0.7 * (1 - (x.sec - rMin) / (rMax - rMin || 1))) : th.ink;
    s += `<path d="${arc(a0 + gap, a1 - gap, x.run ? r0 + 36 : r0, x.run ? r1 - 36 : r1)}" fill="${fill}" opacity="${x.run ? 1 : 0.13}"/>`;
    if (!x.run && x.sec) { const am = (a0 + a1) / 2, c = Math.cos(am); s += `<text x="${(cx + (r1 + 34) * c).toFixed(1)}" y="${(cy + (r1 + 34) * Math.sin(am) + 9).toFixed(1)}" text-anchor="${c > 0.2 ? "start" : c < -0.2 ? "end" : "middle"}" font-family="${SANS}" font-size="24" font-weight="600" fill="${th.muted}">${esc(x.l)}</text>`; }
    a0 = a1;
  });
  s += `<text x="${cx}" y="${cy - 70}" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="26" letter-spacing="8" fill="${th.muted}">GESAMTZEIT</text>
    <text x="${cx}" y="${cy + 70}" text-anchor="middle" font-family="${WIDE}" font-weight="700" font-size="150" fill="${th.ink}">${hms(total)}</text>`;
  if (t.rank) s += `<text x="${cx}" y="${cy + 140}" text-anchor="middle" font-family="${SANS}" font-size="28" fill="${th.muted}">${esc(t.rank)}</text>`;
  s += titleBlock(th, t.title || "", sub(t), 1800);
  const ty = 1990, col = (W - 2 * M - 80) / 2;
  s += `<line x1="${M}" x2="${W - M}" y1="${ty - 40}" y2="${ty - 40}" stroke="${th.ink}" stroke-width="1.5" opacity="0.18"/>`;
  for (let i = 0; i < 8; i++) {
    const y = ty + 30 + i * 68, r = seg[i * 2], x = seg[i * 2 + 1], c2 = M + col + 80;
    s += `<circle cx="${M + 8}" cy="${y - 9}" r="8" fill="${rampColor(th.ramp, 0.3 + 0.7 * (1 - (r.sec - rMin) / (rMax - rMin || 1)))}"/>
      <text x="${M + 32}" y="${y}" font-family="${SANS}" font-size="28" fill="${th.ink}">${esc(r.l)}</text><text x="${M + col}" y="${y}" text-anchor="end" font-family="${WIDE}" font-weight="600" font-size="32" fill="${th.ink}">${hms(r.sec)}</text>
      <text x="${c2}" y="${y}" font-family="${SANS}" font-size="28" fill="${th.ink}">${i + 1}  ${esc(x.l)}</text><text x="${W - M}" y="${y}" text-anchor="end" font-family="${WIDE}" font-weight="600" font-size="32" fill="${th.ink}">${hms(x.sec)}</text>`;
  }
  if (zones) s += `<text x="${W - M}" y="${ty + 30 + 8 * 68}" text-anchor="end" font-family="${SANS}" font-size="22" fill="${th.muted}">Wechselzonen gesamt ${hms(zones)}</text>`;
  return wrap(th, s + footer(th, t, false));
}

export function render(st) {
  clipN = 0;
  const th = THEMES[st.theme] || THEMES.papier;
  if (st.sport === "tri") return triathlon(st, th);
  if (st.sport === "hybrid") return hybrid(st, th);
  return single(st, th);
}
