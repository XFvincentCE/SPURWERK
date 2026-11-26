// Erzeugt das Poster als SVG (Vektor, druckfähig). Koordinaten: 2100 × 2970 (DIN-A-Verhältnis)
import { splits } from "./gpx.js";

export const W = 2100, H = 2970;

export const THEMES = {
  minimal: { name: "Minimal", bg: "#f5f3ee", ink: "#16161a", muted: "#7c7a74", faint: "rgba(22,22,26,0.08)", ramp: ["#9ec5f4", "#3987e5", "#1c5cab", "#0d366b"], solid: "#16161a", glow: false },
  nacht:   { name: "Nacht",   bg: "#0d1117", ink: "#eef0f3", muted: "#8a8f98", faint: "rgba(238,240,243,0.08)", ramp: ["#184f95", "#2a78d6", "#6da7ec", "#cde2fb"], solid: "#6da7ec", glow: true },
  glut:    { name: "Glut",    bg: "#14110f", ink: "#f4eee8", muted: "#968b80", faint: "rgba(244,238,232,0.08)", ramp: ["#6b2a12", "#c4471c", "#eb6834", "#ffd2b8"], solid: "#eb6834", glow: true },
  wald:    { name: "Wald",    bg: "#eef0ea", ink: "#1b2a22", muted: "#6f7a72", faint: "rgba(27,42,34,0.08)", ramp: ["#9ed3b6", "#2e9c6a", "#17714a", "#0b3d27"], solid: "#17714a", glow: false },
  sand:    { name: "Sand",    bg: "#efe6d8", ink: "#2a211b", muted: "#857767", faint: "rgba(42,33,27,0.08)", ramp: ["#f0b98a", "#d97a3a", "#a4471a", "#5e2509"], solid: "#a4471a", glow: false },
};

const HEAD = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const BODY = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const hms = (s) => { if (s == null || !isFinite(s)) return "–"; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const pace = (secPerKm) => { if (!isFinite(secPerKm)) return "–"; const m = Math.floor(secPerKm / 60), s = Math.round(secPerKm % 60); return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, "0")}`; };
const de = (n, d = 0) => Number(n).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Farbe ---------- */
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function rampColor(ramp, t) {
  t = Math.min(1, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(t)), f = t - i, a = hex2rgb(ramp[i]), b = hex2rgb(ramp[i + 1]);
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, "0")).join("");
}
const pct = (arr, p) => { const s = arr.filter((v) => v != null && isFinite(v)).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * p)] : 0; };

/** Werte pro Punkt für die gewählte Färbung, normiert 0..1 */
function metric(a, by) {
  let vals = null, lo, hi, label;
  if (by === "speed" && a.hasTime) { vals = Array.from(a.speed); label = ["langsamer", "schneller"]; }
  else if (by === "hr" && a.hasHr) { vals = a.hr.map((v) => v || null); label = null; }
  else if (by === "ele" && a.hasEle && a.eleMax - a.eleMin > 5) { vals = Array.from(a.ele); label = null; }
  if (!vals) return null;
  lo = pct(vals, 0.04); hi = pct(vals, 0.96);
  if (by === "hr") label = [`${lo} bpm`, `${hi} bpm`];
  if (by === "ele") label = [`${Math.round(lo)} m`, `${Math.round(hi)} m`];
  return { t: vals.map((v) => (v == null ? 0.5 : (v - lo) / (hi - lo || 1))), label };
}

/* ---------- Bausteine ---------- */
function sample(a, max = 2200) { const step = Math.max(1, Math.ceil(a.n / max)); const idx = []; for (let i = 0; i < a.n; i += step) idx.push(i); if (idx.at(-1) !== a.n - 1) idx.push(a.n - 1); return idx; }

function project(a, idx, box, pad = 0) {
  const merc = idx.map((i) => { const p = a.pts[i]; return [p.lon, Math.log(Math.tan(Math.PI / 4 + (p.lat * Math.PI) / 360)) * (180 / Math.PI)]; });
  const xs = merc.map((m) => m[0]), ys = merc.map((m) => m[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min((box.w - 2 * pad) / (x1 - x0 || 1), (box.h - 2 * pad) / (y1 - y0 || 1));
  const ox = box.x + (box.w - (x1 - x0) * s) / 2, oy = box.y + (box.h - (y1 - y0) * s) / 2;
  return merc.map(([x, y]) => [+(ox + (x - x0) * s).toFixed(1), +(oy + (y1 - y) * s).toFixed(1)]);
}

/** Linie in Farbabschnitte zerlegen (gleiche Farbe = ein Pfad) */
function coloredLine(xy, tVals, th, width, solid) {
  const B = 28; let out = "", cur = null, d = "";
  const col = (b) => (solid ? th.solid : rampColor(th.ramp, b / (B - 1)));
  const flush = () => { if (d) out += `<path d="${d}" stroke="${col(cur)}"/>`; };
  for (let i = 1; i < xy.length; i++) {
    const b = solid ? 0 : Math.round(Math.min(1, Math.max(0, tVals[i])) * (B - 1));
    if (b !== cur) { flush(); d = `M${xy[i - 1]}`; cur = b; }
    d += `L${xy[i]}`;
  }
  flush();
  const glow = th.glow ? `<g filter="url(#glow)" opacity="0.55" fill="none" stroke-width="${width * 1.6}" stroke-linecap="round" stroke-linejoin="round">${out}</g>` : "";
  return `${glow}<g fill="none" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${out}</g>`;
}

function routeMap(a, box, th, opts, width = 9) {
  const idx = sample(a), xy = project(a, idx, box, 20);
  const m = opts.colorBy !== "solid" ? metric(a, opts.colorBy) : null;
  const t = m ? idx.map((i) => m.t[i]) : [];
  let s = coloredLine(xy, t, th, width, !m);
  const [sx, sy] = xy[0], [ex, ey] = xy.at(-1);
  const loop = Math.hypot(sx - ex, sy - ey) < 40;
  const r = width * 1.6, fs = Math.max(22, width * 3);
  s += `<circle cx="${sx}" cy="${sy}" r="${r}" fill="${th.bg}" stroke="${th.ink}" stroke-width="${width * 0.6}"/>`;
  if (!loop) s += `<circle cx="${ex}" cy="${ey}" r="${r}" fill="${th.ink}"/>`;
  if (opts.labels !== false) {
    s += `<text x="${sx + r * 2}" y="${sy - r * 1.6}" font-family="${BODY}" font-size="${fs}" font-weight="600" letter-spacing="3" fill="${th.muted}">${loop ? "START · ZIEL" : "START"}</text>`;
    if (!loop) s += `<text x="${ex + r * 2}" y="${ey - r * 1.6}" font-family="${BODY}" font-size="${fs}" font-weight="600" letter-spacing="3" fill="${th.muted}">ZIEL</text>`;
  }
  return { svg: s, legend: m?.label || null };
}

function legend(x, y, label, th, w = 360) {
  if (!label) return "";
  const id = "lg" + Math.round(x + y);
  return `<defs><linearGradient id="${id}">${th.ramp.map((c, i) => `<stop offset="${i / (th.ramp.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient></defs>
  <text x="${x - w - 20}" y="${y + 10}" text-anchor="end" font-family="${BODY}" font-size="26" fill="${th.muted}">${esc(label[0])}</text>
  <rect x="${x - w}" y="${y - 6}" width="${w}" height="12" rx="6" fill="url(#${id})"/>
  <text x="${x + 20}" y="${y + 10}" font-family="${BODY}" font-size="26" fill="${th.muted}">${esc(label[1])}</text>`;
}

function elevation(a, box, th, opts) {
  if (!a.hasEle || a.eleMax - a.eleMin < 3) return "";
  const idx = sample(a, 900), lo = a.eleMin - (a.eleMax - a.eleMin) * 0.15, hi = a.eleMax;
  const X = (i) => +(box.x + (a.dist[i] / a.total) * box.w).toFixed(1), Y = (i) => +(box.y + box.h - ((a.ele[i] - lo) / (hi - lo || 1)) * box.h).toFixed(1);
  const xy = idx.map((i) => [X(i), Y(i)]);
  const area = `M${box.x},${box.y + box.h}L${xy.join("L")}L${box.x + box.w},${box.y + box.h}Z`;
  const m = opts.colorBy !== "solid" ? metric(a, opts.colorBy) : null;
  let s = `<path d="${area}" fill="${th.faint}"/>`;
  s += coloredLine(xy, m ? idx.map((i) => m.t[i]) : [], { ...th, glow: false }, 4, !m);
  s += `<line x1="${box.x}" x2="${box.x + box.w}" y1="${box.y + box.h}" y2="${box.y + box.h}" stroke="${th.muted}" stroke-width="2" opacity="0.5"/>`;
  const km = a.total / 1000, step = km > 120 ? 20 : km > 50 ? 10 : km > 15 ? 5 : km > 6 ? 2 : km > 2.5 ? 1 : 0.5;
  for (let k = step; k < km - step * 0.3; k += step) {
    const x = box.x + (k / km) * box.w;
    s += `<text x="${x}" y="${box.y + box.h + 40}" text-anchor="middle" font-family="${BODY}" font-size="24" fill="${th.muted}">${de(k, step < 1 ? 1 : 0)}</text>`;
  }
  s += `<text x="${box.x}" y="${box.y - 18}" font-family="${BODY}" font-size="24" font-weight="600" letter-spacing="3" fill="${th.muted}">HÖHENPROFIL · ${Math.round(a.eleMin)}–${Math.round(a.eleMax)} m</text>`;
  return s;
}

function statRow(items, y, th, x0 = 150, x1 = 1950) {
  const w = (x1 - x0) / items.length;
  return items.map((it, i) => {
    const x = x0 + w * i;
    return `<text x="${x}" y="${y}" font-family="${HEAD}" font-weight="600" font-size="${it.big || 112}" fill="${th.ink}">${esc(it.v)}<tspan font-size="${(it.big || 112) * 0.42}" fill="${th.muted}" dx="8">${esc(it.u || "")}</tspan></text>
      <text x="${x}" y="${y + 52}" font-family="${BODY}" font-size="26" font-weight="600" letter-spacing="3" fill="${th.muted}">${esc(it.l.toUpperCase())}</text>`;
  }).join("");
}

function splitBars(a, box, th, unitM, mode) {
  const sp = splits(a, unitM).filter((s) => !s.partial);
  if (sp.length < 2) return "";
  const v = sp.map((s) => s.len / s.sec), lo = Math.min(...v), hi = Math.max(...v);
  const gap = sp.length > 40 ? 3 : 8, bw = (box.w - gap * (sp.length - 1)) / sp.length;
  const fastest = v.indexOf(hi);
  let s = `<text x="${box.x}" y="${box.y - 24}" font-family="${BODY}" font-size="24" font-weight="600" letter-spacing="3" fill="${th.muted}">${unitM === 1000 ? "KILOMETER-SPLITS" : `SPLITS JE ${unitM / 1000} KM`}</text>`;
  sp.forEach((x, i) => {
    const t = (v[i] - lo) / (hi - lo || 1), h = box.h * (0.3 + 0.7 * t), bx = box.x + i * (bw + gap);
    s += `<rect x="${bx.toFixed(1)}" y="${(box.y + box.h - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(6, bw / 3)}" fill="${rampColor(th.ramp, 0.2 + 0.8 * t)}"/>`;
    const every = sp.length > 30 ? 10 : sp.length > 15 ? 5 : 1;
    if ((i + 1) % every === 0 || i === 0) s += `<text x="${(bx + bw / 2).toFixed(1)}" y="${box.y + box.h + 36}" text-anchor="middle" font-family="${BODY}" font-size="22" fill="${th.muted}">${Math.round(x.d / 1000)}</text>`;
  });
  const fl = mode === "bike" ? `${de(hi * 3.6, 1)} km/h` : `${pace(1000 / hi)} /km`;
  s += `<text x="${box.x + box.w}" y="${box.y - 24}" text-anchor="end" font-family="${BODY}" font-size="24" font-weight="600" fill="${th.ink}">Schnellster Abschnitt: ${fl} (${unitM === 1000 ? Math.round(sp[fastest].d / 1000) + ". km" : "km " + Math.round((sp[fastest].d - unitM) / 1000) + "–" + Math.round(sp[fastest].d / 1000)})</text>\n`;
  return s;
}

function frame(th, inner, o) {
  const defs = `<defs><filter id="glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="10"/></filter></defs>`;
  const head = `<text x="${W / 2}" y="250" text-anchor="middle" font-family="${HEAD}" font-weight="700" font-size="${o.title.length > 22 ? 120 : 150}" letter-spacing="6" fill="${th.ink}">${esc(o.title.toUpperCase())}</text>
    <text x="${W / 2}" y="330" text-anchor="middle" font-family="${BODY}" font-size="34" font-weight="500" letter-spacing="8" fill="${th.muted}">${esc([o.location, o.date].filter(Boolean).join("  ·  ").toUpperCase())}</text>`;
  const foot = `<line x1="150" x2="1950" y1="2770" y2="2770" stroke="${th.muted}" stroke-width="2" opacity="0.35"/>
    <text x="150" y="2850" font-family="${HEAD}" font-weight="600" font-size="64" letter-spacing="2" fill="${th.ink}">${esc(o.athlete)}</text>
    <text x="1950" y="2850" text-anchor="end" font-family="${BODY}" font-size="26" font-weight="600" letter-spacing="6" fill="${th.muted}">${esc((o.brand || "").toUpperCase())}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs}<rect width="${W}" height="${H}" fill="${th.bg}"/>${head}${inner}${foot}</svg>`;
}

/* ---------- Layouts ---------- */
function single(st, th) {
  const a = st.data.main, o = st.opts, bike = st.sport === "bike";
  if (!a) return frame(th, empty(th), st.text);
  const showEle = o.elevation && a.hasEle && a.eleMax - a.eleMin > 3, showSplits = o.splits && a.hasTime;
  const mapH = 1300 + (showEle ? 0 : 280) + (showSplits ? 0 : 300);
  const map = routeMap(a, { x: 150, y: 400, w: 1800, h: mapH }, th, o, bike ? 7 : 9);
  let y = 400 + mapH, s = map.svg;
  if (map.legend) s += legend(1950 - 210, y + 10, map.legend, th, 300);
  if (showEle) { s += elevation(a, { x: 150, y: y + 110, w: 1800, h: st.sport === "trail" ? 260 : 200 }, th, o); y += st.sport === "trail" ? 420 : 360; }
  else y += 80;
  const km = a.total / 1000, dur = a.duration ?? (st.text.time ? parseTime(st.text.time) : null);
  const stats = [{ v: de(km, km < 100 ? 2 : 1), u: "km", l: "Distanz" }, { v: hms(dur), l: "Zeit" }];
  if (dur) stats.push(bike ? { v: de((km / dur) * 3600, 1), u: "km/h", l: "Ø Tempo" } : { v: pace(dur / km), u: "/km", l: "Ø Pace" });
  if (a.hasEle) stats.push({ v: de(a.gain), u: "m", l: "Höhenmeter" });
  if (a.avgHr) stats.push({ v: a.avgHr, u: "bpm", l: "Ø Puls" });
  s += statRow(stats.slice(0, 5), y + 120, th);
  if (showSplits) s += splitBars(a, { x: 150, y: y + 300, w: 1800, h: 170 }, th, bike ? 5000 : 1000, st.sport);
  return frame(th, s, st.text);
}

function triathlon(st, th) {
  const { swim, bike, run } = st.data, o = st.opts, t = st.text;
  const legs = [
    { k: "swim", l: "Schwimmen", a: swim, sec: swim?.duration ?? parseTime(t.swimTime), km: swim ? swim.total / 1000 : +t.swimKm || 0 },
    { k: "t1", l: "T1", sec: parseTime(t.t1) },
    { k: "bike", l: "Rad", a: bike, sec: bike?.duration ?? parseTime(t.bikeTime), km: bike ? bike.total / 1000 : 0 },
    { k: "t2", l: "T2", sec: parseTime(t.t2) },
    { k: "run", l: "Laufen", a: run, sec: run?.duration ?? parseTime(t.runTime), km: run ? run.total / 1000 : 0 },
  ];
  const total = legs.reduce((s, l) => s + (l.sec || 0), 0);
  let s = "";
  // Zeitleiste
  const bx = 150, bw = 1800, by = 420; let x = bx, labelEnd = 0;
  const colors = { swim: th.ramp[1], bike: th.ramp[2], run: th.ramp[3], t1: th.muted, t2: th.muted };
  legs.forEach((l) => {
    if (!l.sec) return;
    const w = (l.sec / total) * bw;
    s += `<rect x="${x.toFixed(1)}" y="${by}" width="${Math.max(2, w - 4).toFixed(1)}" height="26" rx="6" fill="${colors[l.k]}" opacity="${l.k.startsWith("t") ? 0.5 : 1}"/>`;
    if (!l.k.startsWith("t")) {
      const txt = `${l.l.toUpperCase()} · ${hms(l.sec)}`, lx = Math.max(x, labelEnd + 40);
      s += `<text x="${lx.toFixed(1)}" y="${by + 70}" font-family="${BODY}" font-size="26" font-weight="600" letter-spacing="3" fill="${th.muted}">${txt}</text>`;
      labelEnd = lx + txt.length * 19;
    }
    x += w;
  });
  // Karten
  const legOpts = { ...o, labels: false };
  const box = (b, a, label) => a ? routeMap(a, b, th, legOpts, label === "Rad" ? 7 : 8).svg + `<text x="${b.x}" y="${b.y + 30}" font-family="${HEAD}" font-weight="600" font-size="54" fill="${th.ink}">${label.toUpperCase()}</text>`
    : `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="24" fill="${th.faint}"/><text x="${b.x + b.w / 2}" y="${b.y + b.h / 2}" text-anchor="middle" font-family="${HEAD}" font-size="54" fill="${th.muted}">${label.toUpperCase()}</text>`;
  s += box({ x: 150, y: 560, w: 1800, h: 1050 }, bike, "Rad");
  s += box({ x: 150, y: 1680, w: 860, h: 640 }, swim, "Schwimmen");
  s += box({ x: 1090, y: 1680, w: 860, h: 640 }, run, "Laufen");
  // Kennzahlen
  const sw = legs[0], bk = legs[2], rn = legs[4];
  s += statRow([
    { v: hms(total), l: "Gesamtzeit", big: 120 },
    { v: sw.km ? pace((sw.sec / sw.km) / 10) : "–", u: "/100 m", l: `Schwimmen ${de(sw.km, 1)} km` },
    { v: bk.km && bk.sec ? de((bk.km / bk.sec) * 3600, 1) : "–", u: "km/h", l: `Rad ${de(bk.km, 0)} km` },
    { v: rn.km && rn.sec ? pace(rn.sec / rn.km) : "–", u: "/km", l: `Laufen ${de(rn.km, 1)} km` },
  ], 2520, th);
  return frame(th, s, t);
}

export const STATIONS = ["Ski-Ergometer", "Schlitten schieben", "Schlitten ziehen", "Burpee-Weitsprung", "Rudern", "Farmer's Carry", "Sandsack-Ausfallschritte", "Wall Balls"];

function hybrid(st, th) {
  const h = st.data.hybrid, t = st.text;
  const seg = [];
  for (let i = 0; i < 8; i++) { seg.push({ l: `Lauf ${i + 1}`, sec: parseTime(h.runs[i]), run: true }); seg.push({ l: h.names[i] || STATIONS[i], sec: parseTime(h.stations[i]), run: false }); }
  const roxz = parseTime(h.roxzone) || 0;
  const total = seg.reduce((s, x) => s + (x.sec || 0), 0) + roxz;
  const cx = W / 2, cy = 1180, r1 = 640, r0 = 450, gapA = 0.012;
  let s = "", a0 = -Math.PI / 2;
  const segTotal = seg.reduce((s, x) => s + (x.sec || 0), 0) || 1;
  const runs = seg.filter((x) => x.run).map((x) => x.sec), sts = seg.filter((x) => !x.run).map((x) => x.sec);
  const rMin = Math.min(...runs), rMax = Math.max(...runs), sMin = Math.min(...sts), sMax = Math.max(...sts);
  const arc = (a, b, ri, ro) => { const p = (r, an) => `${(cx + r * Math.cos(an)).toFixed(1)},${(cy + r * Math.sin(an)).toFixed(1)}`; const lg = b - a > Math.PI ? 1 : 0; return `M${p(ro, a)}A${ro},${ro} 0 ${lg} 1 ${p(ro, b)}L${p(ri, b)}A${ri},${ri} 0 ${lg} 0 ${p(ri, a)}Z`; };
  seg.forEach((x, i) => {
    const span = ((x.sec || 0) / segTotal) * Math.PI * 2, a1 = a0 + span;
    // Läufe: schneller = kräftiger; Stationen: helle Neutralfarbe, längere = dunkler
    const fill = x.run ? rampColor(th.ramp, 0.35 + 0.65 * (1 - (x.sec - rMin) / (rMax - rMin || 1))) : th.ink;
    const op = x.run ? 1 : 0.12 + 0.2 * ((x.sec - sMin) / (sMax - sMin || 1));
    s += `<path d="${arc(a0 + gapA, a1 - gapA, x.run ? r0 + 40 : r0, x.run ? r1 - 40 : r1)}" fill="${fill}" opacity="${op}"/>`;
    const am = (a0 + a1) / 2, lr = r1 + 40, lx = cx + lr * Math.cos(am), ly = cy + lr * Math.sin(am);
    if (!x.run) s += `<text x="${lx.toFixed(1)}" y="${(ly + 10).toFixed(1)}" text-anchor="${Math.cos(am) > 0.15 ? "start" : Math.cos(am) < -0.15 ? "end" : "middle"}" font-family="${BODY}" font-size="26" font-weight="600" fill="${th.muted}">${esc(x.l)}</text>`;
    a0 = a1;
  });
  s += `<text x="${cx}" y="${cy - 120}" text-anchor="middle" font-family="${BODY}" font-size="30" font-weight="600" letter-spacing="6" fill="${th.muted}">GESAMTZEIT</text>
    <text x="${cx}" y="${cy + 90}" text-anchor="middle" font-family="${HEAD}" font-weight="700" font-size="190" fill="${th.ink}">${hms(total)}</text>`;
  if (t.rank) s += `<text x="${cx}" y="${cy + 160}" text-anchor="middle" font-family="${BODY}" font-size="30" fill="${th.muted}">${esc(t.rank)}</text>`;
  // Tabelle
  const ty = 2000, colW = 900;
  s += `<text x="150" y="${ty - 30}" font-family="${BODY}" font-size="24" font-weight="600" letter-spacing="3" fill="${th.muted}">LÄUFE (1 KM)</text><text x="${150 + colW + 0}" y="${ty - 30}" font-family="${BODY}" font-size="24" font-weight="600" letter-spacing="3" fill="${th.muted}">STATIONEN</text>`;
  for (let i = 0; i < 8; i++) {
    const y = ty + 30 + i * 74, run = seg[i * 2], sta = seg[i * 2 + 1];
    s += `<rect x="150" y="${y - 6}" width="10" height="44" rx="4" fill="${rampColor(th.ramp, 0.35 + 0.65 * (1 - (run.sec - rMin) / (rMax - rMin || 1)))}"/>
      <text x="180" y="${y + 30}" font-family="${BODY}" font-size="32" fill="${th.ink}">${esc(run.l)}</text><text x="${150 + colW - 80}" y="${y + 30}" text-anchor="end" font-family="${HEAD}" font-weight="600" font-size="44" fill="${th.ink}">${hms(run.sec)}</text>
      <text x="${150 + colW}" y="${y + 30}" font-family="${BODY}" font-size="32" fill="${th.ink}">${i + 1}. ${esc(sta.l)}</text><text x="1950" y="${y + 30}" text-anchor="end" font-family="${HEAD}" font-weight="600" font-size="44" fill="${th.ink}">${hms(sta.sec)}</text>`;
  }
  if (roxz) s += `<text x="1950" y="${ty + 30 + 8 * 74 + 20}" text-anchor="end" font-family="${BODY}" font-size="26" fill="${th.muted}">Wechselzonen gesamt ${hms(roxz)}</text>`;
  return frame(th, s, t);
}

function empty(th) {
  return `<rect x="150" y="400" width="1800" height="2200" rx="32" fill="${th.faint}"/><text x="${W / 2}" y="1500" text-anchor="middle" font-family="${BODY}" font-size="44" fill="${th.muted}">GPX-Datei laden oder Demo wählen</text>`;
}

export function parseTime(v) {
  if (v == null || v === "") return null;
  const p = String(v).trim().split(":").map(Number);
  if (p.some(isNaN)) return null;
  return p.reduce((a, b) => a * 60 + b, 0);
}

export function render(st) {
  const th = THEMES[st.theme] || THEMES.minimal;
  if (st.sport === "tri") return triathlon(st, th);
  if (st.sport === "hybrid") return hybrid(st, th);
  return single(st, th);
}
