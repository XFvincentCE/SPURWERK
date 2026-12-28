// SPURWERK Website – Poster im Film-Look direkt im Browser zeichnen (Canvas).
// Grundlage für den Konfigurator im Wand-Studio: Foto (oder Fläche), leuchtende Strecke, Schreibmaschinen-Text.
// Alles passiert hier im Browser. Foto und Aktivitätsdatei werden nirgends hochgeladen.

export const W = 1000, H = 1414; // DIN-A-Verhältnis
// Maßstab: 1 = Bildschirm (1000 px breit), größer für die Druckdatei. Leuchten und Körnung wachsen mit.
let SC = 1;

/** Disziplinen: Beschriftung, Beispielwerte (wie auf den Vorlagen) und Beispiel-Route */
export const DISCIPLINES = {
  marathon: { label: "Marathon", race: "MARATHON", demo: "run", example: { dist: "42.2KM", time: "3:28:15", pace: "4:56/km" } },
  half:     { label: "Half marathon", race: "HALF MARATHON", demo: "run", example: { dist: "21.1KM", time: "1:39:42", pace: "4:43/km" } },
  trail:    { label: "Trail", race: "ULTRA TRAIL", demo: "trail", example: { dist: "42.0KM", time: "5:12:40", pace: "7:05/km" } },
  bike:     { label: "Cycling", race: "CYCLING", demo: "bike", speed: true, example: { dist: "112KM", time: "3:41:20", pace: "30.4 km/h" } },
  tri:      { label: "Triathlon", race: "TRIATHLON", demo: "bike", example: { dist: "226KM", time: "10:48:02", pace: "" } },
  hybrid:   { label: "Hybrid race", race: "HYBRID RACE", demo: "run", bars: true, example: { dist: "8X1KM", time: "1:12:40", pace: "" } },
  // Eigenes Design: keine feste Disziplin. Titel schreibt der Kunde; Pace oder Speed wird aus der Datei gewählt
  custom:   { label: "Custom", race: "", demo: "run", auto: true, example: { dist: "10.0KM", time: "48:30", pace: "4:51/km" } },
};

/* Rad-Tempo in km/h statt Pace? Fest bei Cycling, bei „Custom“ ab 14 km/h Schnitt (schneller läuft kaum jemand) */
const isFast = (disc, act) => { const d = DISCIPLINES[disc];
  return !!(d.speed || (d.auto && act && act.duration && act.total / 1000 / (act.duration / 3600) >= 14)); };

/* ---------- Zahlen formatieren ---------- */
const hms = (s) => {
  s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
};
const pace = (sec, m) => { const p = sec / (m / 1000); return `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, "0")}/km`; };

/** Kennzahlen-Zeile aus der Aktivität (oder Beispielwerte) */
export function stats(disc, act) {
  const d = DISCIPLINES[disc];
  if (!act) return d.example;
  const km = act.total / 1000;
  const fast = isFast(disc, act);
  return {
    dist: (km >= 100 ? km.toFixed(0) : km.toFixed(1)) + "KM",
    time: act.duration ? hms(act.duration) : "",
    pace: !act.duration || d.bars ? "" : fast ? (km / (act.duration / 3600)).toFixed(1) + " km/h" : pace(act.duration, act.total), // Rad: Tempo in km/h
    gain: act.hasEle ? Math.round(act.gain) + "M" : "",
  };
}

/* ---------- Körnung (einmal erzeugt, dann als Muster wiederverwendet) ---------- */
let grainTile;
function grain(g) {
  if (!grainTile) {
    grainTile = document.createElement("canvas"); grainTile.width = grainTile.height = 220;
    const c = grainTile.getContext("2d"), im = c.createImageData(220, 220);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 26; }
    c.putImageData(im, 0, 0);
  }
  const pat = g.createPattern(grainTile, "repeat");
  if (SC !== 1 && pat.setTransform) pat.setTransform(new DOMMatrix().scale(1 / SC));
  return pat;
}

/* ---------- Farben je Fläche: Waldgrün der Website (#182E26, #8DB5A3) ---------- */
const MINT = "141,181,163";
const LOOK = {
  photo:   { ink: "#F4F3EE", glow: "#F4F3EE", textGlow: 4 },
  dark:    { ink: "#F4F5F2", glow: `rgb(${MINT})`, textGlow: 8, bg: ["#22392F", "#0E1C17", "#050A08"] },
  pattern: { ink: "#F4F5F2", glow: `rgb(${MINT})`, textGlow: 8, bg: ["#1D3329", "#0C1813", "#050A08"] },
  light:   { ink: "#0E1C17", glow: "rgba(24,46,38,.55)", textGlow: 0, bg: ["#FFFFFF", "#F4F5F2", "#E3E7E3"], route: "#182E26" },
};

/* ---------- Strecke auf das Poster umrechnen (Kasten in der Mitte) ---------- */
function project(act) {
  const pts = act.pts, lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length, k = Math.cos((lat0 * Math.PI) / 180);
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  const xy = pts.map((p) => { const x = p.lon * k, y = -p.lat; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); return [x, y]; });
  const box = { x: 230, y: 420, w: 540, h: 520 };
  const s = Math.min(box.w / (maxx - minx || 1), box.h / (maxy - miny || 1));
  const ox = box.x + (box.w - (maxx - minx) * s) / 2, oy = box.y + (box.h - (maxy - miny) * s) / 2;
  const out = []; let last;
  xy.forEach(([x, y]) => { const P = [ox + (x - minx) * s, oy + (y - miny) * s]; if (last && Math.hypot(P[0] - last[0], P[1] - last[1]) < 1.5) return; out.push(P); last = P; });
  out.push([ox + (xy.at(-1)[0] - minx) * s, oy + (xy.at(-1)[1] - miny) * s]);
  return { pts: out, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
}
const trace = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };

/* ---------- Foto automatisch einpassen ----------
   Passt das Foto ungefähr ins Hochformat: randlos, Ausschnitt dort, wo im Bild am meisten los ist (Kanten, Kontrast),
   mit Vorliebe für oben (Köpfe). Würde zu viel abgeschnitten (z. B. Querformat): ganzes Foto zeigen,
   Rest mit einer unscharfen, vergrößerten Kopie desselben Fotos füllen. Ergebnis wird je Foto zwischengespeichert. */
const fitted = new WeakMap();

// „Wo ist was los?“: Kantenstärke je Spalte und Zeile auf einem kleinen Abbild
function energy(im) {
  const n = 96, k = n / Math.max(im.width, im.height), w = Math.max(2, Math.round(im.width * k)), h = Math.max(2, Math.round(im.height * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
  const a = x.getImageData(0, 0, w, h).data, L = (i, j) => { const p = (j * w + i) * 4; return 0.299 * a[p] + 0.587 * a[p + 1] + 0.114 * a[p + 2]; };
  const cols = new Float32Array(w), rows = new Float32Array(h);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const e = Math.abs(L(i + 1, j) - L(i - 1, j)) + Math.abs(L(i, j + 1) - L(i, j - 1));
    cols[i] += e; rows[j] += e;
  }
  return { cols, rows };
}
// bestes Fenster der Länge win (0…1) in einem Profil; bias(t) gewichtet die Lage (t = 0 oben/links)
function bestWindow(prof, win, bias = () => 1) {
  const n = prof.length, len = Math.max(1, Math.round(n * win));
  let best = 0, bestAt = 0;
  for (let s = 0; s + len <= n; s++) {
    let sum = 0; for (let i = s; i < s + len; i++) sum += prof[i];
    sum *= bias(s / Math.max(1, n - len));
    if (sum > best) { best = sum; bestAt = s; }
  }
  return n - len > 0 ? bestAt / (n - len) : 0.5; // 0 = ganz oben/links, 1 = ganz unten/rechts
}
// Weichzeichnen ohne Canvas-Filter: klein zeichnen, stufenweise vergrößern
function blurCopy(src, dx, dy, dw, dh) {
  const tiny = document.createElement("canvas"), mid = document.createElement("canvas");
  tiny.width = Math.ceil(W / 28); tiny.height = Math.ceil(H / 28); mid.width = W / 5; mid.height = H / 5;
  tiny.getContext("2d").drawImage(src, dx / 28, dy / 28, dw / 28, dh / 28);
  const m = mid.getContext("2d"); m.imageSmoothingQuality = "high"; m.drawImage(tiny, 0, 0, mid.width, mid.height);
  return mid;
}

function layout(im) {
  const cache = fitted.get(im) || new Map(); fitted.set(im, cache);
  if (cache.has(SC)) return cache.get(SC);
  const iw = im.width, ih = im.height, c = document.createElement("canvas"); c.width = Math.round(W * SC); c.height = Math.round(H * SC);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.scale(SC, SC);
  const cover = Math.max(W / iw, H / ih), shown = (W * H) / (iw * ih * cover * cover); // Anteil des Fotos, der sichtbar bleibt
  if (shown >= 0.72) {
    // randlos mit klugem Ausschnitt
    const e = energy(im), cw = W / cover, ch = H / cover;
    let sx = 0, sy = 0;
    if (cw < iw - 1) sx = bestWindow(e.cols, cw / iw, (t) => 1 - Math.abs(t - 0.5) * 0.3) * (iw - cw);      // leicht zur Mitte
    if (ch < ih - 1) sy = bestWindow(e.rows, ch / ih, (t) => 1.25 - t * 0.6) * (ih - ch);                   // lieber oben (Köpfe)
    g.drawImage(im, sx, sy, cw, ch, 0, 0, W, H);
  } else {
    // ganzes Foto zeigen, Hintergrund aus der unscharfen Kopie
    const bw = iw * cover, bh = ih * cover;
    g.drawImage(blurCopy(im, (W - bw) / 2, (H - bh) / 2, bw, bh), 0, 0, W, H);
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H);
    const fit = Math.min(W / iw, H / ih), fw = iw * fit, fh = ih * fit, fx = (W - fw) / 2, fy = (H - fh) / 2;
    // scharfes Foto mit weich auslaufenden Kanten
    const s = document.createElement("canvas"); s.width = Math.round(W * SC); s.height = Math.round(H * SC);
    const sg = s.getContext("2d"); sg.imageSmoothingQuality = "high"; sg.scale(SC, SC); sg.drawImage(im, fx, fy, fw, fh);
    sg.globalCompositeOperation = "destination-in";
    const f = 70, gr = fh < H - 1 ? sg.createLinearGradient(0, fy, 0, fy + fh) : sg.createLinearGradient(fx, 0, fx + fw, 0), L = fh < H - 1 ? fh : fw;
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(f / L, "#000"); gr.addColorStop(1 - f / L, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
    sg.fillStyle = gr; sg.fillRect(0, 0, W, H);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(s, 0, 0);
  }
  cache.set(SC, c);
  return c;
}

/* ---------- Foto schwarz-weiß (mit Ersatz für Browser ohne Canvas-Filter, z. B. ältere Safari) ---------- */
function photo(g, im) {
  const src = layout(im);
  if (typeof g.filter === "string") {
    g.save(); g.filter = "grayscale(1) contrast(1.15) brightness(0.88)"; // Schwarz-Weiß wie das Triathlon-Poster: kräftiger Kontrast, tiefe Schatten
    g.drawImage(src, 0, 0, W, H); g.restore();
    return;
  }
  g.drawImage(src, 0, 0, W, H);
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const v = Math.min(255, Math.max(0, ((0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]) - 128) * 1.15 * 0.88 + 128 * 0.88));
    a[i] = a[i + 1] = a[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
}

/* ---------- Weichzeichner ohne Canvas-Filter: klein zeichnen, stufenweise vergrößern ---------- */
function ghost(g, mark, color) {
  const tiny = document.createElement("canvas"), mid = document.createElement("canvas");
  tiny.width = W / 36; tiny.height = H / 36; mid.width = W / 6; mid.height = H / 6;
  const t = tiny.getContext("2d");
  t.scale(1 / 36, 1 / 36);
  t.translate(W / 2, H * 0.47); t.scale(2.6, 2.6); t.translate(-W / 2, -H * 0.47);
  mark(t, color, 22);
  const m = mid.getContext("2d"); m.imageSmoothingQuality = "high"; m.drawImage(tiny, 0, 0, mid.width, mid.height);
  g.save(); g.imageSmoothingQuality = "high"; g.drawImage(mid, 0, 0, W, H); g.restore();
}

/* ---------- Hintergrund ---------- */
function background(g, cfg, look, path, mark) {
  if (cfg.photo) { g.fillStyle = "#121313"; g.fillRect(0, 0, W, H); photo(g, cfg.photo); }
  else {
    // Fläche: weiches Licht hinter der Strecke, zum Rand dunkler (wie ein Foto mit Tiefe)
    const [c0, c1, c2] = look.bg, r = g.createRadialGradient(W / 2, H * 0.47, 40, W / 2, H * 0.5, H * 0.8);
    r.addColorStop(0, c0); r.addColorStop(0.45, c1); r.addColorStop(1, c2);
    g.fillStyle = r; g.fillRect(0, 0, W, H);

    if (mark && cfg.surface !== "pattern") {
      // Unscharfer Riesen-Abdruck der eigenen Strecke (oder Balken): ersetzt das Foto, wirkt wie Unschärfe
      ghost(g, mark, cfg.surface === "light" ? `rgba(${MINT},.42)` : `rgba(${MINT},.34)`);
    }
    if (path && cfg.surface === "pattern") {
      // Echo: die Strecke wiederholt sich nach außen wie Höhenlinien
      g.save(); g.lineJoin = g.lineCap = "round";
      const rings = [1.22, 1.5, 1.84, 2.26, 2.78];
      rings.forEach((k, i) => {
        g.save(); g.translate(path.cx, path.cy); g.scale(k, k); g.translate(-path.cx, -path.cy);
        g.strokeStyle = `rgba(${MINT},${(0.5 - i * 0.08).toFixed(2)})`; g.lineWidth = 1.5 / k;
        trace(g, path.pts); g.stroke(); g.restore();
      });
      g.restore();
    }
  }
  // Abdunkeln zum Rand, damit Text und Strecke tragen
  const light = !cfg.photo && cfg.surface === "light";
  const v = g.createRadialGradient(W / 2, H * 0.48, H * 0.22, W / 2, H * 0.5, H * 0.8);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, light ? "rgba(14,28,23,.08)" : "rgba(0,0,0,.5)");
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  if (cfg.photo) {
    // Foto unten weich in Schwarz auslaufen lassen (wie das Triathlon-Poster), Text steht auf Schwarz
    const b = g.createLinearGradient(0, H * 0.6, 0, H);
    b.addColorStop(0, "rgba(0,0,0,0)"); b.addColorStop(0.45, "rgba(0,0,0,.62)"); b.addColorStop(1, "rgba(0,0,0,.96)");
    g.fillStyle = b; g.fillRect(0, H * 0.6, W, H * 0.4);
  }
  g.fillStyle = grain(g); g.fillRect(0, 0, W, H);
  // dünne, leicht schräge Linien wie auf den Foto-Postern
  g.save(); g.strokeStyle = light ? "rgba(14,28,23,.13)" : "rgba(255,255,255,.15)"; g.lineWidth = 1;
  const lines = cfg.photo ? [0.6, 0.63, 0.66, 0.78, 0.8, 0.84, 0.87, 0.91, 0.96] : [0.62, 0.67, 0.84, 0.93];
  if (cfg.photo) g.strokeStyle = "rgba(255,255,255,.11)";
  for (const y of lines) { g.beginPath(); g.moveTo(0, H * y + 8); g.lineTo(W, H * y - 8); g.stroke(); }
  g.restore();
}

/* ---------- Strecke leuchtend zeichnen ---------- */
function route(g, path, look, dots) {
  const col = look.route || look.ink;
  g.save(); g.lineJoin = g.lineCap = "round";
  g.strokeStyle = col; g.shadowColor = look.glow; g.shadowBlur = (24) * SC; g.lineWidth = 7; trace(g, path.pts); g.stroke();
  g.shadowColor = col; g.shadowBlur = (look.textGlow ? 6 : 0) * SC; g.lineWidth = 6; trace(g, path.pts); g.stroke();
  if (dots) {
    // Start: gefüllter Punkt in Mint (wie auf der Website), Ziel: Ring
    const [sx, sy] = path.pts[0], [ex, ey] = path.pts.at(-1);
    g.shadowBlur = (16) * SC; g.shadowColor = `rgb(${MINT})`;
    g.fillStyle = look.route ? "#182E26" : `rgb(${MINT})`; g.beginPath(); g.arc(sx, sy, 10, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(ex, ey, 16, 0, 7); g.stroke();
  }
  g.restore();
}

/* ---------- Höhenprofil: feine Linie über dem Text (nur ohne Foto) ---------- */
function profile(g, act, look) {
  if (!act?.hasEle) return;
  const N = 160, x0 = 230, w = 540, y0 = 1062, h = 54, vals = [];
  for (let b = 0, i = 0; b <= N; b++) {
    const d = (act.total * b) / N; while (i < act.n - 1 && act.dist[i] < d) i++;
    vals.push(act.pts[i].ele ?? 0);
  }
  const lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(hi - lo, 30);
  const P = vals.map((v, i) => [x0 + (w * i) / N, y0 - ((v - lo) / span) * h]);
  g.save();
  const f = g.createLinearGradient(0, y0 - h, 0, y0);
  f.addColorStop(0, look.route ? "rgba(24,46,38,.22)" : `rgba(${MINT},.28)`); f.addColorStop(1, "rgba(0,0,0,0)");
  g.beginPath(); g.moveTo(x0, y0); P.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(x0 + w, y0); g.closePath(); g.fillStyle = f; g.fill();
  g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = look.route || look.ink; g.globalAlpha = 0.8; g.lineWidth = 1.6; g.stroke();
  g.restore();
}

/* ---------- Hybrid: Balken statt Strecke (16 gleich lange Abschnitte, Höhe = Tempo) ---------- */
function barRects(act, base = 1050) {
  const N = 16, vals = [];
  if (act && act.hasTime) {
    for (let b = 0; b < N; b++) {
      const d0 = (act.total * b) / N, d1 = (act.total * (b + 1)) / N;
      let i0 = 0; while (i0 < act.n - 1 && act.dist[i0] < d0) i0++;
      let i1 = i0; while (i1 < act.n - 1 && act.dist[i1] < d1) i1++;
      const dt = (act.pts[i1].t - act.pts[i0].t) / 1000;
      vals.push(dt > 0 ? (act.dist[i1] - act.dist[i0]) / dt : 0);
    }
  } else vals.push(...[.78, .58, .82, .72, .8, .46, .84, .9, .82, .52, .86, .66, .8, .7, .84, 1]);
  const max = Math.max(...vals) || 1, x0 = 245, step = 33;
  return vals.map((v, i) => { const h = 200 + 280 * (v / max); return [x0 + i * step, base - h, 12, h]; });
}
function bars(g, act, look, base) {
  const ink = look.route || look.ink;
  g.save(); g.shadowColor = look.glow; g.shadowBlur = (18) * SC; g.fillStyle = ink;
  barRects(act, base).forEach(([x, y, w, h], i) => { g.globalAlpha = i % 2 ? 0.6 : 1; g.fillRect(x, y, w, h); });
  g.restore();
}

/* ---------- Text: Schreibmaschine, Großbuchstaben, gesperrt ---------- */
let textGlow = 8;
function spaced(g, text, x, y, size, track, ink, weight = 500) {
  g.font = `${weight} ${size}px "Geist Mono", ui-monospace, monospace`;
  if ("letterSpacing" in g) g.letterSpacing = track + "px";
  g.textAlign = "center"; g.fillStyle = ink; g.shadowColor = ink; g.shadowBlur = (textGlow) * SC;
  g.fillText(text.toUpperCase(), x, y);
  g.shadowBlur = 0; if ("letterSpacing" in g) g.letterSpacing = "0px";
}

/** Poster zeichnen. cfg = { disc, act, text:{race,place,name,bib,date}, photo, surface, preview, scale } → Canvas
 *  scale: 1 = 1000 × 1414 px (Bildschirm). Druck A2 mit 300 dpi: scale ≈ 4.96 */
export async function drawPoster(cfg) {
  await Promise.all([document.fonts.load('500 20px "Geist Mono"'), document.fonts.load("italic 800 20px Inter")]).catch(() => {});
  SC = cfg.scale || 1; // erst nach dem Warten setzen, ab hier läuft alles ohne Unterbrechung
  const c = document.createElement("canvas"); c.width = Math.round(W * SC); c.height = Math.round(H * SC);
  const g = c.getContext("2d"); g.scale(SC, SC);
  const d = DISCIPLINES[cfg.disc], t = cfg.text, st = stats(cfg.disc, cfg.act);
  const look = LOOK[cfg.photo ? "photo" : cfg.surface] || LOOK.dark, ink = look.ink, light = look === LOOK.light;
  textGlow = look.textGlow;
  const path = cfg.route && !d.bars ? project(cfg.route) : null;
  // Ohne Foto: Hintergrund aus der eigenen Strecke ableiten (Hybrid: Balken-Abdruck gibt es nicht, nur Fläche)
  const mark = cfg.photo ? null : path
    ? (c, col, lw) => { c.lineJoin = c.lineCap = "round"; c.strokeStyle = col; c.lineWidth = lw; trace(c, path.pts); c.stroke(); }
    : d.bars ? (c, col) => barRects(cfg.act).forEach(([x, y, w, h]) => { c.fillStyle = col; c.fillRect(x - 4, y, w + 8, h); }) : null;
  background(g, cfg, look, cfg.photo ? null : path, mark);

  if (d.bars) bars(g, cfg.act, look, cfg.photo ? 1010 : 1050); // mit Foto: Platz für den höheren Textblock
  else if (path) { route(g, path, look, !cfg.photo); if (!cfg.photo) profile(g, cfg.route, look); }

  // Mit Foto: kleinere, schmalere Schrift, Block etwas höher (wie das Triathlon-Poster)
  const F = cfg.photo
    ? { top: [160, 194, 226, 22, 4], race: [1058, 27, 4], who: [1097, 22, 3], stat: [1133, 19, 3] }
    : { top: [152, 190, 228, 26, 7], race: [1118, 30, 7], who: [1162, 26, 6], stat: [1202, 23, 5] };
  const [y1, y2, y3, ts, tt] = F.top;
  spaced(g, "Location:", W / 2, y1, ts, tt, ink);
  spaced(g, t.place || "Your city, your country", W / 2, y2, ts, tt, ink);
  if (t.date) spaced(g, t.date, W / 2, y3, ts - 3, tt - 1, ink);

  spaced(g, "Race: " + (t.race || ("Your race " + d.race).trim()), W / 2, F.race[0], F.race[1], F.race[2], ink, 600);
  spaced(g, `Participant: ${t.name || "Your name"} | Bib: ${t.bib || "0000"}`, W / 2, F.who[0], F.who[1], F.who[2], ink);
  const line = [`Distance: ${st.dist}`, st.time && `Time: ${st.time}`, st.pace && `${isFast(cfg.disc, cfg.act) ? "Speed" : "Pace"}: ${st.pace}`].filter(Boolean).join(" | ");
  spaced(g, line, W / 2, F.stat[0], F.stat[1], F.stat[2], ink);

  // Wortmarke
  g.save(); g.font = "italic 800 52px Inter, Arial, sans-serif"; g.textAlign = "center"; g.fillStyle = ink;
  g.shadowColor = ink; g.shadowBlur = (textGlow ? 10 : 0) * SC; if ("letterSpacing" in g) g.letterSpacing = "-1px";
  g.fillText("SPURWERK", W / 2, cfg.photo ? 1305 : 1335); g.restore();

  if (cfg.preview !== false) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 6);
    g.font = '600 92px "Geist Mono", monospace'; g.textAlign = "center";
    g.fillStyle = light ? "rgba(0,0,0,.13)" : "rgba(255,255,255,.13)";
    if ("letterSpacing" in g) g.letterSpacing = "18px";
    for (let y = -900; y <= 900; y += 300) g.fillText("PREVIEW", 0, y);
    g.restore();
  }
  return c;
}
