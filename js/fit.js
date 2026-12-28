// FIT-Dateien (von Uhren und Radcomputern) lesen – nur die Streckenpunkte („record“-Nachrichten).
// Aufbau laut offenem FIT-Protokoll: Kopf, dann Definitions- und Datennachrichten, am Ende eine Prüfsumme.

const FIT_EPOCH = 631065600; // 31.12.1989 in Unix-Sekunden
const SEMI = 180 / 2 ** 31;   // Semicircles → Grad

// Basistyp → [Größe, Lesefunktion-Name, ungültiger Wert]
const TYPES = {
  0x00: [1, "getUint8", 0xff], 0x01: [1, "getInt8", 0x7f], 0x02: [1, "getUint8", 0xff], 0x0a: [1, "getUint8", 0],
  0x0d: [1, "getUint8", 0xff], 0x83: [2, "getInt16", 0x7fff], 0x84: [2, "getUint16", 0xffff], 0x8b: [2, "getUint16", 0],
  0x85: [4, "getInt32", 0x7fffffff], 0x86: [4, "getUint32", 0xffffffff], 0x8c: [4, "getUint32", 0],
  0x88: [4, "getFloat32", null], 0x89: [8, "getFloat64", null],
};

/** Liest eine FIT-Datei und gibt Punkte {lat, lon, ele, t, hr, cad} zurück. */
export function parseFIT(buf) {
  const v = new DataView(buf), pts = [];
  let pos = 0;
  while (pos + 12 <= v.byteLength) { // mehrere FIT-Dateien hintereinander sind erlaubt
    const head = v.getUint8(pos);
    if (String.fromCharCode(v.getUint8(pos + 8), v.getUint8(pos + 9), v.getUint8(pos + 10), v.getUint8(pos + 11)) !== ".FIT") break;
    const end = pos + head + v.getUint32(pos + 4, true);
    if (end > v.byteLength) throw new Error("The FIT file is incomplete.");
    readRecords(v, pos + head, end, pts);
    pos = end + 2; // Prüfsumme überspringen
  }
  return pts;
}

function readRecords(v, pos, end, pts) {
  const defs = [];
  let lastTs = 0;
  while (pos < end) {
    const h = v.getUint8(pos++);
    if (h & 0x80) { // Datennachricht mit komprimiertem Zeitstempel
      const def = defs[(h >> 5) & 3], off = h & 0x1f;
      let ts = (lastTs & ~0x1f) + off;
      if (off < (lastTs & 0x1f)) ts += 0x20;
      lastTs = ts;
      pos = readData(v, pos, def, ts, pts, (t) => (lastTs = t));
    } else if (h & 0x40) { // Definition
      const little = v.getUint8(pos + 1) === 0, num = v.getUint16(pos + 2, little), n = v.getUint8(pos + 4);
      const fields = [];
      pos += 5;
      for (let i = 0; i < n; i++, pos += 3) fields.push({ num: v.getUint8(pos), size: v.getUint8(pos + 1), type: v.getUint8(pos + 2) });
      let extra = 0;
      if (h & 0x20) { const dn = v.getUint8(pos++); for (let i = 0; i < dn; i++, pos += 3) extra += v.getUint8(pos + 1); }
      defs[h & 0x0f] = { num, little, fields, extra };
    } else {
      pos = readData(v, pos, defs[h & 0x0f], null, pts, (t) => (lastTs = t));
    }
  }
}

function readData(v, pos, def, ts, pts, setTs) {
  if (!def) throw new Error("The FIT file is damaged.");
  const f = {};
  for (const fd of def.fields) {
    const t = TYPES[fd.type];
    if (t && t[0] === fd.size) {
      const x = v[t[1]](pos, def.little);
      if (x !== t[2]) f[fd.num] = x;
    }
    pos += fd.size;
  }
  pos += def.extra;
  if (f[253] != null) { ts = f[253]; setTs(ts); }
  if (def.num === 20 && f[0] != null && f[1] != null) {
    const alt = f[78] ?? f[2];
    pts.push({
      lat: f[0] * SEMI, lon: f[1] * SEMI,
      ele: alt != null ? alt / 5 - 500 : null,
      t: ts != null ? (ts + FIT_EPOCH) * 1000 : null,
      hr: f[3] ?? null, cad: f[4] ?? null,
    });
  }
  return pos;
}
