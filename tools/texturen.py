# Erzeugt Holz- und Putz-Texturen für die Website (website/img/tex/). Einmalig: python tools/texturen.py
# Alles prozedural gerechnet – keine fremden Bilder, keine Lizenzfragen.
import numpy as np
from PIL import Image, ImageFilter
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "website", "img", "tex")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def noise(h, w, scale, octaves=5):
    """Weiches Rauschen (mehrere Ebenen, kachelbar)."""
    out = np.zeros((h, w))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        sh, sw = max(2, int(h / scale * 2**o)), max(2, int(w / scale * 2**o))
        small = rng.random((sh, sw))
        img = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += amp * (np.asarray(img) / 255.0); total += amp; amp *= 0.5
    return out / total

def stretched(h, w, cy, cx, octaves=4):
    """Rauschen, das in Längsrichtung (y) stark gestreckt ist – wie Holzfasern."""
    out = np.zeros((h, w)); amp, total = 1.0, 0.0
    for o in range(octaves):
        small = rng.random((max(2, int(cy * 2**o)), max(2, int(cx * 2**o))))
        img = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += amp * np.asarray(img) / 255.0; total += amp; amp *= 0.5
    return out / total

def wood(w, h, dark, light, rings=38, warp=0.28, name="holz"):
    """Längsholz: Maserung läuft gerade von oben nach unten, leicht wellig."""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    bend = stretched(h, w, 3, 2, 3)                      # große, sanfte Biegung
    t = x / w * rings + warp * 6 * bend
    ring = (np.sin(t * np.pi * 2) + 1) / 2
    ring = 1 - (1 - ring) ** 2.2                          # Spätholz-Linien schmaler
    fibre = stretched(h, w, 6, w // 3, 2)                 # feine Fasern
    pores = stretched(h, w, 40, w // 1.5, 1)              # Poren
    tone = stretched(h, w, 2, 3, 3)                       # Farbschwankung über die Fläche
    v = 0.34 * ring + 0.34 * fibre + 0.14 * pores + 0.18 * tone
    v = (v - np.percentile(v, 1)) / (np.percentile(v, 99) - np.percentile(v, 1))
    v = np.clip(v, 0, 1)
    d, l = np.array(dark, float), np.array(light, float)
    rgb = d + (l - d) * v[..., None]
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    img.save(os.path.join(OUT, name + ".jpg"), quality=82, optimize=True, progressive=True)
    print(name, img.size)

def plaster(w, h, name="putz"):
    """Neutraler Putz (grau um 128) – wird per CSS mit der Wandfarbe multipliziert."""
    n = noise(h, w, 400, 5) * 0.45 + noise(h, w, 12, 2) * 0.3 + rng.random((h, w)) * 0.25
    n = (n - n.mean()) / n.std()
    v = 200 + n * 6
    img = Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).convert("RGB")
    img.save(os.path.join(OUT, name + ".jpg"), quality=80, optimize=True, progressive=True)
    print(name, img.size)

wood(900, 1400, (28, 18, 12), (92, 62, 40), rings=14, name="nussbaum")       # dunkles Nussbaum
wood(900, 1400, (120, 84, 52), (206, 166, 116), rings=11, name="eiche")      # helle Eiche
wood(900, 1400, (10, 9, 8), (40, 34, 30), rings=16, name="schwarz")          # schwarz gebeizt
plaster(1200, 1200)

# Quer-Varianten (Maserung waagerecht) für Möbel, Bilderleisten und Boden
for n in ["nussbaum", "eiche"]:
    im = Image.open(os.path.join(OUT, n + ".jpg")).rotate(90, expand=True)
    im.save(os.path.join(OUT, n + "-quer.jpg"), quality=82, optimize=True, progressive=True)
    print(n + "-quer", im.size)
