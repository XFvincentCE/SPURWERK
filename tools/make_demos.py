"""Erzeugt Demo-Strecken entlang echter Straßen (OSRM-Routing auf OpenStreetMap-Daten).
Höhe, Zeit und Puls sind künstlich. Ausgabe: demo/<name>.json
Kartendaten: © OpenStreetMap-Mitwirkende (ODbL)."""
import json, math, time, urllib.request, random, pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "demo"
random.seed(3)

def route(points):
    coords = ";".join(f"{lon},{lat}" for lat, lon in points)
    url = f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson&continue_straight=true"
    with urllib.request.urlopen(url, timeout=60) as r:
        data = json.load(r)
    time.sleep(1.1)
    return [(lat, lon) for lon, lat in data["routes"][0]["geometry"]["coordinates"]]

def hav(a, b):
    R = 6371000; p1, p2 = math.radians(a[0]), math.radians(b[0]); dl = math.radians(b[1] - a[1])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

def densify(pts, step=25):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        d = hav(a, b); n = max(1, int(d // step))
        for k in range(1, n + 1):
            out.append((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
    return out

def remove_spurs(pts, tol=60):
    """Entfernt Hin-und-zurück-Stiche, die beim Routing zu Wegpunkten entstehen."""
    changed = True
    while changed:
        changed = False
        for i in range(1, len(pts) - 1):
            k = 0
            while i - k - 1 >= 0 and i + k + 1 < len(pts) and hav(pts[i - k - 1], pts[i + k + 1]) < tol:
                k += 1
            if k >= 3:
                pts = pts[: i - k] + pts[i + k:]
                changed = True
                break
    return pts

def build(name, waypoints, speed, ele_fn, hr0, start):
    pts = remove_spurs(densify(route(waypoints), 10))
    dist = [0.0]
    for a, b in zip(pts, pts[1:]): dist.append(dist[-1] + hav(a, b))
    total = dist[-1]; t = start; rows = []; prev_e = None
    for i, (lat, lon) in enumerate(pts):
        u = dist[i] / total; e = ele_fn(u)
        if i:
            d = dist[i] - dist[i - 1]; g = (e - prev_e) / (d or 1)
            v = speed * (1 - max(-0.25, min(0.6, g * 6))) * (0.95 + random.random() * 0.1) * (1 - 0.05 * u)
            t += d / v
        hr = round(hr0 + 10 * u + (e - (prev_e if prev_e is not None else e)) * 2 + random.uniform(-2, 2))
        rows.append([round(lat, 6), round(lon, 6), round(e, 1), round(t, 1), hr]); prev_e = e
    (OUT / f"{name}.json").write_text(json.dumps({"name": name, "start": "2026-10-12T09:00:00Z", "points": rows}, separators=(",", ":")))
    print(name, round(total / 1000, 2), "km", len(rows), "Punkte")

S = lambda u, *peaks: sum(h * math.exp(-(((u - c) / w) ** 2)) for c, w, h in peaks)
build("run", [(48.4914, 9.2110), (48.5040, 9.2050), (48.5100, 9.2250), (48.4990, 9.2390), (48.4850, 9.2300), (48.4800, 9.2120), (48.4914, 9.2112)],
      3.3, lambda u: 380 + S(u, (0.3, 0.08, 25), (0.65, 0.1, 35)) + 4 * math.sin(u * 40), 150, 0)
build("trail", [(48.4914, 9.2110), (48.4985, 9.2445), (48.4880, 9.2550), (48.4700, 9.2600), (48.4780, 9.2380), (48.4914, 9.2112)],
      2.7, lambda u: 390 + S(u, (0.35, 0.12, 230), (0.7, 0.08, 120)) + 6 * math.sin(u * 50), 145, 0)
build("bike", [(48.4914, 9.2110), (48.5360, 9.2850), (48.4930, 9.3990), (48.4500, 9.3400), (48.4200, 9.2600), (48.4650, 9.2260), (48.4914, 9.2112)],
      8.4, lambda u: 380 + S(u, (0.45, 0.1, 330), (0.68, 0.08, 280)) + 10 * math.sin(u * 60), 135, 0)
build("tri-run", [(48.5205, 9.0560), (48.5300, 9.0450), (48.5150, 9.0400), (48.5080, 9.0600), (48.5205, 9.0562)],
      3.0, lambda u: 330 + 15 * math.sin(u * 12), 152, 0)
build("tri-bike", [(48.5205, 9.0560), (48.5600, 8.9800), (48.4700, 8.9300), (48.4300, 9.0200), (48.5205, 9.0562)],
      9.0, lambda u: 360 + S(u, (0.3, 0.1, 180), (0.75, 0.08, 140)), 138, 0)
