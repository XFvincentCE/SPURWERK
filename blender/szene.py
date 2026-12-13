"""SPURWERK – fotorealistische Mockup-Szene für Blender 4.2+ (Cycles).

Baut einen Raum mit Wand, Boden, Sonnenlicht durchs Fenster, Rahmen mit Glas und Passepartout,
Tisch, Pflanzen und Deko. Alle Maße in Metern. Fehlt eine Asset-Datei, wird ein grauer Ersatz
genommen und eine Meldung ausgegeben (kein Abbruch).

Testen (ohne Blender-Fenster), Ergebnis als PNG:
    blender -b -P blender/szene.py -- --poster neon --rahmen eiche --wand putz --schnell --bild test.png
Szene zum Anschauen in Blender speichern:
    blender -b -P blender/szene.py -- --speichern blender/szene.blend

Optionen (alle optional):
    --poster neon|holz|hell      --rahmen eiche|nussbaum|schwarz|weiss
    --wand putz|beton|ziegel     --groesse A4|A3|A2       --ohne-passepartout
    --moebel tisch|sideboard     --kamera vorne|nah       --format hoch|quer
    --schnell (64 Samples, halbe Auflösung)               --bild <datei.png>
"""
import bpy
import bmesh
import glob
import math
import os
import random
import sys
from mathutils import Vector

HIER = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HIER, "assets")
MELDUNGEN = []  # fehlende Dateien usw. – render_alle.py gibt sie am Ende aus


def melde(text):
    MELDUNGEN.append(text)
    print("⚠ SPURWERK:", text)


# ---------------------------------------------------------------- Maße und Varianten
GROESSEN = {"A4": (0.21, 0.297), "A3": (0.297, 0.42), "A2": (0.42, 0.594)}
WAENDE = {  # Textur-Ordner, echte Kachelgröße in Metern
    "putz": ("white_stucco", 2.0),
    "beton": ("concrete_slab_wall", 2.3),
    "ziegel": ("red_brick", 1.4),
}
BODEN = ("herringbone_parquet", 3.4)
RAHMEN_HOLZ = {"eiche": ("oak_veneer_01", 1.83), "nussbaum": ("walnut_veneer", 1.8)}

WAND_B, WAND_H = 3.2, 2.6          # Wand 3,2 × 2,6 m
BODEN_T = 2.0                      # Boden 2 m tief
RAHMEN_B, RAHMEN_T = 0.02, 0.03    # Rahmenleiste 2 cm breit, 3 cm tief
PP_B, PP_D = 0.05, 0.002           # Passepartout 5 cm breit, 2 mm dick
UNTERKANTE = 1.10                  # Unterkante Rahmen über dem Boden
SEED = 7                           # gleiche „zufällige“ Anordnung in allen Varianten


# ---------------------------------------------------------------- Hilfsfunktionen: Materialien
def finde(ordner, muster):
    treffer = glob.glob(os.path.join(ordner, muster))
    return treffer[0] if treffer else None


def bild(pfad, farbe=True):
    img = bpy.data.images.load(pfad, check_existing=True)
    if not farbe:
        img.colorspace_settings.name = "Non-Color"
    return img


def pbr_material(name, ordner_name, kachel_m, drehung=0.0, farbe_ersatz=(0.5, 0.5, 0.5), tint=None, rauheit_faktor=1.0, disp=0.004):
    """PBR-Material aus Poly-Haven-Karten. Koordinaten: Objekt-Raum in Metern, Box-Projektion."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    bsdf = n["Principled BSDF"]
    out = n["Material Output"]
    ordner = os.path.join(ASSETS, "texturen", ordner_name)
    diff = finde(ordner, "*_diff_*")
    if not diff:
        melde(f"Textur fehlt: blender/assets/texturen/{ordner_name}/ – nehme graue Ersatzfarbe")
        bsdf.inputs["Base Color"].default_value = (*farbe_ersatz, 1)
        bsdf.inputs["Roughness"].default_value = 0.6
        return m
    koord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / kachel_m,) * 3
    mapping.inputs["Rotation"].default_value = (0, drehung, 0)
    l.new(koord.outputs["Object"], mapping.inputs["Vector"])

    def tex(pfad, farbe):
        t = n.new("ShaderNodeTexImage")
        t.image = bild(pfad, farbe)
        t.projection = "BOX"
        t.projection_blend = 0.15
        l.new(mapping.outputs["Vector"], t.inputs["Vector"])
        return t

    t_diff = tex(diff, True)
    if tint:  # Farbe leicht anpassen (z. B. Wand heller)
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["B"].default_value = (*tint, 1)
        l.new(t_diff.outputs["Color"], mix.inputs["A"])
        l.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        l.new(t_diff.outputs["Color"], bsdf.inputs["Base Color"])
    rough = finde(ordner, "*_rough_*")
    if rough:
        t = tex(rough, False)
        if rauheit_faktor != 1.0:
            mul = n.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.inputs[1].default_value = rauheit_faktor
            l.new(t.outputs["Color"], mul.inputs[0])
            l.new(mul.outputs[0], bsdf.inputs["Roughness"])
        else:
            l.new(t.outputs["Color"], bsdf.inputs["Roughness"])
    nor = finde(ordner, "*_nor_gl_*")
    if nor:
        t = tex(nor, False)
        nm = n.new("ShaderNodeNormalMap")
        l.new(t.outputs["Color"], nm.inputs["Color"])
        l.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    dsp = finde(ordner, "*_disp_*")
    if dsp and disp > 0:  # feine Tiefe als Bump (keine Unterteilung nötig)
        t = tex(dsp, False)
        d = n.new("ShaderNodeDisplacement")
        d.inputs["Scale"].default_value = disp
        d.inputs["Midlevel"].default_value = 0.5
        l.new(t.outputs["Color"], d.inputs["Height"])
        l.new(d.outputs["Displacement"], out.inputs["Displacement"])
        m.displacement_method = "BUMP"
    return m


def einfach_material(name, farbe, rauheit=0.5, metall=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*farbe, 1)
    b.inputs["Roughness"].default_value = rauheit
    b.inputs["Metallic"].default_value = metall
    b.inputs["Coat Weight"].default_value = coat
    return m


# ---------------------------------------------------------------- Hilfsfunktionen: Geometrie
def mesh_objekt(name, verts, faces, material=None, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if len(faces) > 1:  # geschlossene Körper: Flächen nach außen drehen (wichtig fürs Glas)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    if parent:
        ob.parent = parent
    return ob


def quader(name, groesse, ort, material=None, parent=None):
    """Quader mit Mittelpunkt ort und groesse (x, y, z)."""
    sx, sy, sz = (g / 2 for g in groesse)
    v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
         (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)]
    f = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    ob = mesh_objekt(name, v, f, material, parent)
    ob.location = ort
    return ob


def flaeche(name, breite, hoehe, material, ort, achse="wand"):
    """Ebene; 'wand' = senkrecht (XZ, Blick von -Y), 'boden' = waagerecht (XY)."""
    b, h = breite / 2, hoehe / 2
    if achse == "wand":
        v = [(-b, 0, -h), (b, 0, -h), (b, 0, h), (-b, 0, h)]
    else:
        v = [(-b, -h, 0), (b, -h, 0), (b, h, 0), (-b, h, 0)]
    ob = mesh_objekt(name, v, [(0, 1, 2, 3)], material)
    ob.location = ort
    return ob


def bevel(ob, breite=0.002, segmente=3):
    mod = ob.modifiers.new("Kante", "BEVEL")
    mod.width = breite
    mod.segments = segmente
    mod.limit_method = "ANGLE"
    mod.harden_normals = False
    return mod


# ---------------------------------------------------------------- Modelle von Poly Haven
def lade_modell(name, nur=None):
    """Hängt Objekte aus assets/modelle/<name>/*.blend an. Gibt ein Empty als Griff zurück (oder None)."""
    datei = finde(os.path.join(ASSETS, "modelle", name), "*.blend")
    if not datei:
        melde(f"Modell fehlt: blender/assets/modelle/{name}/ – nehme grauen Ersatz")
        return None
    with bpy.data.libraries.load(datei, link=False) as (src, dst):
        dst.objects = [o for o in src.objects if (nur is None or o in nur)]
    griff = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(griff)
    for o in dst.objects:
        if o is None:
            continue
        if o.type in ("MESH",):
            bpy.context.scene.collection.objects.link(o)
            if o.parent is None:
                o.parent = griff
    return griff


def ersatz(name, groesse, ort):
    return quader(name + "_ersatz", groesse, (ort[0], ort[1], ort[2] + groesse[2] / 2), einfach_material(name + "_grau", (0.5, 0.5, 0.5), 0.7))


# ---------------------------------------------------------------- Die Szene
def leere_szene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for b in list(coll):
            coll.remove(b)


def baue_raum(wand):
    ordner, kachel = WAENDE[wand]
    tint = {"putz": (1.08, 1.06, 1.03), "beton": None, "ziegel": None}[wand]
    wand_mat = pbr_material("Wand_" + wand, ordner, kachel, tint=tint, farbe_ersatz=(0.8, 0.78, 0.74), disp=0.006 if wand == "ziegel" else 0.003)
    flaeche("Wand", WAND_B, WAND_H, wand_mat, (0, 0, WAND_H / 2))
    boden_mat = pbr_material("Boden", BODEN[0], BODEN[1], rauheit_faktor=0.8, farbe_ersatz=(0.55, 0.42, 0.3))
    flaeche("Boden", WAND_B, BODEN_T, boden_mat, (0, -BODEN_T / 2, 0), achse="boden")
    # Fußleiste (weiß lackiert), nicht bei Ziegel
    if wand != "ziegel":
        leiste = quader("Fussleiste", (WAND_B, 0.014, 0.08), (0, -0.007, 0.04), einfach_material("Leiste", (0.86, 0.85, 0.82), 0.35, coat=0.2))
        bevel(leiste, 0.002, 2)


def baue_licht():
    welt = bpy.data.worlds.new("Welt")
    bpy.context.scene.world = welt
    welt.use_nodes = True
    n, l = welt.node_tree.nodes, welt.node_tree.links
    bg = n["Background"]
    hdri = finde(os.path.join(ASSETS, "hdri"), "*.hdr")
    if hdri:
        env = n.new("ShaderNodeTexEnvironment")
        env.image = bild(hdri, True)
        koord = n.new("ShaderNodeTexCoord")
        mapping = n.new("ShaderNodeMapping")
        mapping.inputs["Rotation"].default_value = (0, 0, math.radians(200))  # Fenster des Raumfotos hinter die Kamera drehen
        l.new(koord.outputs["Generated"], mapping.inputs["Vector"])
        l.new(mapping.outputs["Vector"], env.inputs["Vector"])
        l.new(env.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.55
    else:
        melde("HDRI fehlt: blender/assets/hdri/*.hdr – nehme warmes Grau als Umgebung")
        bg.inputs["Color"].default_value = (0.45, 0.4, 0.35, 1)
        bg.inputs["Strength"].default_value = 0.6

    # Sonne schräg von links oben, weiche Kanten (Winkel 3°)
    richtung = Vector((0.62, 0.55, -0.56)).normalized()  # Laufrichtung des Lichts: nach rechts, zur Wand, nach unten
    sonne_daten = bpy.data.lights.new("Sonne", "SUN")
    sonne_daten.energy = 4.0
    sonne_daten.angle = math.radians(3)
    sonne_daten.color = (1.0, 0.86, 0.68)
    sonne = bpy.data.objects.new("Sonne", sonne_daten)
    sonne.rotation_euler = richtung.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(sonne)

    # Unsichtbares Fenstergitter zwischen Sonne und Wand: wirft nur das Schattenmuster
    ziel = Vector((0.15, 0, UNTERKANTE + 0.35))     # dort soll der Lichtfleck liegen
    mitte = ziel - richtung * 1.6                    # 1,6 m vor der Wand im Strahl
    gitter_mat = einfach_material("Fenstergitter", (0, 0, 0), 1.0)
    gitter = bpy.data.objects.new("Fenstergitter", None)
    bpy.context.scene.collection.objects.link(gitter)
    fb, fh, sp = 0.95, 1.25, 0.05                    # Fensteröffnung und Sprossenbreite
    gross = 6.0
    teile = [  # (Breite, Höhe, x, z) in der Fensterebene
        (gross, gross, 0, fh / 2 + gross / 2), (gross, gross, 0, -fh / 2 - gross / 2),
        (gross, fh, -fb / 2 - gross / 2, 0), (gross, fh, fb / 2 + gross / 2, 0),
        (sp, fh, 0, 0), (fb, sp, 0, fh * 0.1),
    ]
    for i, (b, h, x, z) in enumerate(teile):
        t = quader(f"Gitter{i}", (b, 0.04, h), (x, 0, z), gitter_mat, parent=gitter)
        for attr in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_transmission", "visible_volume_scatter"):
            setattr(t, attr, False)
        t.visible_shadow = True
    gitter.location = mitte
    gitter.rotation_euler = (-richtung).to_track_quat("-Y", "Z").to_euler()  # Fensterfläche steht quer zum Strahl

    # Helles Fenster hinter der Kamera: nur im Glas als leichte Spiegelung sichtbar
    reflex_mat = bpy.data.materials.new("Fensterreflex")
    reflex_mat.use_nodes = True
    rn = reflex_mat.node_tree.nodes
    rn.remove(rn["Principled BSDF"])
    em = rn.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.95, 0.88, 1)
    em.inputs["Strength"].default_value = 2.5
    reflex_mat.node_tree.links.new(em.outputs["Emission"], rn["Material Output"].inputs["Surface"])
    reflex = flaeche("Fensterreflex", 0.9, 1.3, reflex_mat, (-0.6, -3.6, 1.95))  # spiegelt sich oben links im Glas
    reflex.rotation_euler = (0, math.radians(8), math.radians(-10))
    for attr in ("visible_camera", "visible_diffuse", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
        setattr(reflex, attr, False)
    for i, (b, h, x, z) in enumerate([(0.05, 1.3, 0, 0), (0.9, 0.05, 0, 0.13)]):  # Fensterkreuz im Spiegelbild
        sp_ob = quader(f"Reflexsprosse{i}", (b, 0.02, h), (x, 0.03, z), gitter_mat, parent=reflex)
        for attr in ("visible_camera", "visible_diffuse", "visible_transmission", "visible_volume_scatter", "visible_shadow"):
            setattr(sp_ob, attr, False)


def baue_rahmen(groesse, rahmen, passepartout, poster_pfad):
    pb, ph = GROESSEN[groesse]
    mt = PP_B if passepartout else 0.0
    fw = RAHMEN_B
    innen_b, innen_h = pb + 2 * mt, ph + 2 * mt
    W, H = innen_b + 2 * fw, innen_h + 2 * fw
    zc = UNTERKANTE + H / 2
    halter = bpy.data.objects.new("Bild", None)
    bpy.context.scene.collection.objects.link(halter)
    halter.location = (0, -0.003, zc)  # 3 mm Abstand zur Wand (Aufhänger)

    # Rahmen-Material
    if rahmen in RAHMEN_HOLZ:
        ordner, kachel = RAHMEN_HOLZ[rahmen]
        rmat = pbr_material("Rahmen_" + rahmen, ordner, kachel, drehung=math.radians(90), farbe_ersatz=(0.45, 0.3, 0.2), rauheit_faktor=0.7, disp=0.0005)
        if rahmen == "nussbaum":  # rohes Furnier → geölter, dunklerer Nussbaum
            bsdf = rmat.node_tree.nodes["Principled BSDF"]
            src = bsdf.inputs["Base Color"].links[0].from_socket if bsdf.inputs["Base Color"].links else None
            if src:
                mix = rmat.node_tree.nodes.new("ShaderNodeMix")
                mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs["B"].default_value = (0.62, 0.42, 0.3, 1)
                rmat.node_tree.links.new(src, mix.inputs["A"])
                rmat.node_tree.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
            bsdf.inputs["Coat Weight"].default_value = 0.15
    elif rahmen == "schwarz":  # schwarz eloxiertes Aluminium, matt
        rmat = einfach_material("Rahmen_schwarz", (0.018, 0.018, 0.02), 0.42, metall=0.75)
    else:  # weiß lackiert
        rmat = einfach_material("Rahmen_weiss", (0.88, 0.87, 0.85), 0.28, coat=0.35)

    # Vier Leisten mit 45°-Gehrung. Lokal: Länge entlang x, Breite entlang z (außen z=0), Tiefe entlang -y.
    def leiste(name, laenge):
        L, d = laenge / 2, RAHMEN_T
        v = [(-L, 0, 0), (L, 0, 0), (L - fw, 0, fw), (-L + fw, 0, fw),
             (-L, -d, 0), (L, -d, 0), (L - fw, -d, fw), (-L + fw, -d, fw)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        ob = mesh_objekt(name, v, f, rmat, halter)
        bevel(ob, 0.0018, 3)
        return ob

    for name, laenge, ort, dreh in [
        ("Leiste_unten", W, (0, 0, -H / 2), 0),
        ("Leiste_oben", W, (0, 0, H / 2), math.pi),
        ("Leiste_links", H, (-W / 2, 0, 0), math.pi / 2),
        ("Leiste_rechts", H, (W / 2, 0, 0), -math.pi / 2),
    ]:
        ob = leiste(name, laenge)
        ob.location = ort
        ob.rotation_euler = (0, dreh, 0)

    # Rückwand, Poster, Passepartout, Glas (von hinten nach vorne)
    karton = einfach_material("Karton", (0.9, 0.89, 0.86), 0.9)
    quader("Rueckwand", (innen_b + 0.004, 0.003, innen_h + 0.004), (0, -0.0035, 0), karton, halter)
    pmat = bpy.data.materials.new("Poster")
    pmat.use_nodes = True
    pn = pmat.node_tree.nodes
    pb_bsdf = pn["Principled BSDF"]
    pb_bsdf.inputs["Roughness"].default_value = 0.6
    if poster_pfad and os.path.exists(poster_pfad):
        t = pn.new("ShaderNodeTexImage")
        t.image = bild(poster_pfad, True)
        t.interpolation = "Cubic"
        pmat.node_tree.links.new(t.outputs["Color"], pb_bsdf.inputs["Base Color"])
    else:
        melde(f"Poster fehlt: {poster_pfad} – nehme weißes Blatt")
    p = mesh_objekt("Poster", [(-pb / 2, 0, -ph / 2), (pb / 2, 0, -ph / 2), (pb / 2, 0, ph / 2), (-pb / 2, 0, ph / 2)], [(0, 1, 2, 3)], pmat, halter)
    p.location = (0, -0.0052, 0)
    uv = p.data.uv_layers.new(name="UV")
    for i, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = (u, v)
    if mt:
        pp = einfach_material("Passepartout", (0.93, 0.92, 0.89), 0.85)
        y = -0.0055 - PP_D / 2
        for name, gr, ort in [
            ("PP_oben", (innen_b, PP_D, mt), (0, y, ph / 2 + mt / 2)),
            ("PP_unten", (innen_b, PP_D, mt), (0, y, -ph / 2 - mt / 2)),
            ("PP_links", (mt, PP_D, ph), (-pb / 2 - mt / 2, y, 0)),
            ("PP_rechts", (mt, PP_D, ph), (pb / 2 + mt / 2, y, 0)),
        ]:
            ob = quader(name, gr, ort, pp, halter)
            bevel(ob, 0.0006, 1)
    glas = bpy.data.materials.new("Glas")
    glas.use_nodes = True
    g = glas.node_tree.nodes["Principled BSDF"]
    g.inputs["Base Color"].default_value = (1, 1, 1, 1)
    g.inputs["Transmission Weight"].default_value = 1.0
    g.inputs["Roughness"].default_value = 0.02
    g.inputs["IOR"].default_value = 1.5
    scheibe = quader("Glas", (innen_b + 0.004, 0.002, innen_h + 0.004), (0, -RAHMEN_T + 0.006, 0), glas, halter)
    scheibe.visible_shadow = False  # Glas wirft keinen Schatten, Poster bleibt hell
    return {"zc": zc, "W": W, "H": H}


def baue_moebel(moebel):
    rnd = random.Random(SEED)
    jitter = lambda grad: math.radians(rnd.uniform(-grad, grad))
    if moebel == "sideboard":
        tisch = lade_modell("modern_wooden_cabinet")
        tisch_h, tisch_t = 0.68, 0.52
        if tisch:
            tisch.location = (0, -0.25 - 0.03, 0)
        else:
            ersatz("Sideboard", (2.44, 0.52, 0.68), (0, -0.29, 0))
        links_x, rechts_x = -0.45, 0.42
    else:
        tisch = lade_modell("small_wooden_table_01")
        tisch_h, tisch_t = 0.533, 0.44
        if tisch:
            tisch.location = (0, -0.22 - 0.04, 0)
        else:
            ersatz("Tisch", (0.92, 0.44, 0.53), (0, -0.26, 0))
        links_x, rechts_x = -0.28, 0.27
    if tisch:
        tisch.rotation_euler = (0, 0, jitter(0.8))
    tisch_y = -(tisch_t / 2 + 0.04)

    # große Pflanze links auf dem Boden
    pflanze = lade_modell("potted_plant_02")
    if pflanze:
        pflanze.location = (-0.74, -0.45, 0)
        pflanze.rotation_euler = (0, 0, math.radians(35) + jitter(10))
        pflanze.scale = (1.15,) * 3
    else:
        ersatz("Pflanze", (0.47, 0.47, 0.84), (-0.74, -0.45, 0))
    # kleine Pflanze links auf dem Tisch
    klein = lade_modell("potted_plant_04")
    if klein:
        klein.location = (links_x, tisch_y + 0.03, tisch_h)
        klein.rotation_euler = (0, 0, jitter(40))
    else:
        ersatz("Pflanze_klein", (0.17, 0.17, 0.27), (links_x, tisch_y, tisch_h))
    # Vase und Bücherstapel rechts
    vase = lade_modell("ceramic_vase_01")
    if vase:
        vase.location = (rechts_x + 0.08, tisch_y + 0.04, tisch_h)
        vase.rotation_euler = (0, 0, jitter(180))
        vase.scale = (0.85,) * 3
    else:
        ersatz("Vase", (0.2, 0.2, 0.4), (rechts_x + 0.08, tisch_y, tisch_h))
    buecher = ["catalogue_hardcover_01_cover55", "book_hardcover_01_cover87", "catalogue_hardcover_01_cover44"]
    stapel = lade_modell("decorative_book_set_01", nur=buecher)
    if stapel:
        stapel.location = (rechts_x - 0.12, tisch_y + 0.02, tisch_h)
        z = 0.0
        for i, ob in enumerate(sorted(stapel.children, key=lambda o: -o.dimensions.y)):
            dicke = ob.dimensions.x
            ob.rotation_euler = (0, math.radians(90), math.radians(90) + jitter(7))  # flach hinlegen
            ob.location = (0, 0, z + 0.0)
            z += dicke
    else:
        ersatz("Buecher", (0.22, 0.16, 0.08), (rechts_x - 0.12, tisch_y, tisch_h))


def baue_kameras(bild_info, format_):
    szene = bpy.context.scene
    ziel_z = bild_info["zc"]
    # Kamera vorne: 50 mm, Augenhöhe 1,55 m, ca. 2,5 m Abstand (2,2 m: Poster etwas größer im Bild),
    # gerade gehalten (keine stürzenden Linien), Bildausschnitt per Shift
    AB = 2.2
    cd = bpy.data.cameras.new("Kamera_vorne")
    cd.lens = 50
    cd.sensor_fit = "AUTO"
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 2.8
    cd.dof.focus_distance = AB
    vorne = bpy.data.objects.new("Kamera_vorne", cd)
    szene.collection.objects.link(vorne)
    vorne.location = (0, -AB, 1.55)
    vorne.rotation_euler = (math.radians(90), 0, 0)
    breite_sicht = AB * 36 / 50  # sichtbare Höhe (hoch) bzw. Breite (quer) an der Wand, Sensor 36 mm
    mitte_z = (ziel_z + bild_info["H"] / 2 + 0.18 + 0.25) / 2 if format_ == "hoch" else ziel_z - 0.2  # Bild oben, Tisch unten
    cd.shift_y = (mitte_z - 1.55) / breite_sicht
    # Kamera nah: schräg (35°) auf die rechte obere Rahmenecke
    nd = bpy.data.cameras.new("Kamera_nah")
    nd.lens = 50
    nd.dof.use_dof = True
    nd.dof.aperture_fstop = 5.6  # nah dran: mehr Schärfentiefe, damit Rahmen und Poster erkennbar bleiben
    nah = bpy.data.objects.new("Kamera_nah", nd)
    szene.collection.objects.link(nah)
    ecke = Vector((bild_info["W"] / 2, -0.02, ziel_z + bild_info["H"] / 2))
    winkel = math.radians(35)
    abstand = 0.6
    nah.location = ecke + Vector((math.sin(winkel) * abstand, -math.cos(winkel) * abstand, 0.02))
    blick = (ecke + Vector((-0.13, 0, -0.13))) - nah.location
    nah.rotation_euler = blick.to_track_quat("-Z", "Y").to_euler()
    nd.dof.focus_distance = (ecke - nah.location).length
    return vorne, nah


def render_einstellungen(schnell, format_):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    # GPU, wenn vorhanden (OptiX → CUDA → HIP → Metal), sonst CPU
    s.cycles.device = "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for typ in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                prefs.compute_device_type = typ
            except TypeError:
                continue
            prefs.get_devices()
            geraete = [d for d in prefs.devices if d.type == typ]
            if geraete:
                for d in prefs.devices:
                    d.use = d.type == typ
                s.cycles.device = "GPU"
                print("SPURWERK: rendere auf GPU", typ, "–", ", ".join(d.name for d in geraete))
                break
    except Exception as e:
        print("SPURWERK: keine GPU gefunden, rendere auf CPU", e)
    s.cycles.samples = 64 if schnell else 384
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 8
    s.cycles.transmission_bounces = 8
    s.render.resolution_x, s.render.resolution_y = (2000, 2500) if format_ == "hoch" else (1920, 1080)
    s.render.resolution_percentage = 50 if schnell else 100
    s.view_settings.view_transform = "AgX"
    try:
        s.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        melde("Look „AgX - Medium High Contrast“ nicht gefunden – nehme Standard")
    s.render.image_settings.file_format = "PNG"
    s.render.film_transparent = False


def baue(poster="neon", rahmen="eiche", wand="putz", groesse="A3", passepartout=True, moebel="tisch", kamera="vorne", format_="hoch", schnell=False):
    MELDUNGEN.clear()
    leere_szene()
    baue_raum(wand)
    baue_licht()
    info = baue_rahmen(groesse, rahmen, passepartout, os.path.join(HIER, "poster", f"{poster}.png"))
    baue_moebel(moebel)
    vorne, nah = baue_kameras(info, format_)
    bpy.context.scene.camera = nah if kamera == "nah" else vorne
    render_einstellungen(schnell, format_)
    return MELDUNGEN[:]


def render(datei):
    bpy.context.scene.render.filepath = datei
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- Aufruf von der Kommandozeile
def argumente():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    def wert(name, std):
        return a[a.index(name) + 1] if name in a else std
    return {
        "poster": wert("--poster", "neon"), "rahmen": wert("--rahmen", "eiche"), "wand": wert("--wand", "putz"),
        "groesse": wert("--groesse", "A3"), "passepartout": "--ohne-passepartout" not in a,
        "moebel": wert("--moebel", "tisch"), "kamera": wert("--kamera", "vorne"), "format_": wert("--format", "hoch"),
        "schnell": "--schnell" in a,
    }, wert("--bild", None), wert("--speichern", None)


if __name__ == "__main__" and not getattr(sys.modules.get("__main__"), "SPURWERK_IMPORT", False):
    opts, ausgabe, speichern = argumente()
    meldungen = baue(**opts)
    if speichern:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(speichern))
        print("SPURWERK: Szene gespeichert:", speichern)
    if ausgabe:
        render(os.path.abspath(ausgabe))
        print("SPURWERK: Bild gespeichert:", ausgabe)
    if meldungen:
        print("SPURWERK: Hinweise:", *meldungen, sep="\n  - ")
