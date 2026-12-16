// SPURWERK Wand-Studio in echtem 3D (Three.js, lokal aus vendor/three).
// Einheiten: 1 = 1 Meter. Die Wand steht bei z = 0, der Boden bei y = 0.
// Die Auswahl (Poster, Größe, Rahmen, Wand) kommt aus shop.js über das Ereignis „studio:change“.
// Fallback: Ohne WebGL oder bei „weniger Bewegung“ bleibt die gezeichnete CSS-Ansicht stehen.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const room = document.getElementById("room");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOk() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

// GSAP liegt lokal in vendor/gsap (wird in index.html vor diesem Skript geladen)
const gsap = window.gsap;
if (room && !calm && gsap && webglOk()) start();

function start() {
  /* ---------- Renderer, Szene, Kamera ---------- */
  let dirty = true; // true = Bild muss neu gezeichnet werden
  const canvas = document.createElement("canvas");
  canvas.className = "room-3d";
  canvas.setAttribute("aria-label", "3D preview of the poster on a wall. Drag to look around.");
  room.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0a08);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // weiche Spiegelungen in Glas und Messing
  scene.environmentIntensity = 0.18;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 14); // near = 1 m: genaue Tiefe, Passepartout-Lagen flimmern nicht
  const target = new THREE.Vector3(0, 0.98, 0);

  /* ---------- Texturen ---------- */
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url, rx = 1, ry = 1, color = true) => {
    const t = loader.load(url, () => (dirty = true));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = maxAniso;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // Echte Foto-Texturen (Poly Haven, CC0 – siehe img/textures/LIZENZ.txt).
  // size = wie viele Meter ein Foto in echt zeigt; rot = Foto drehen, damit die Maserung richtig läuft.
  const FOTO = {
    walnut: { size: 1.0, rot: 0 },   // Maserung im Foto waagerecht
    oak:    { size: 1.83, rot: Math.PI / 2 }, // Maserung im Foto senkrecht → drehen
    blackoak: { size: 1.0, rot: 0 },
    plaster: { size: 2.0, rot: 0 },
    floor:  { size: 1.7, rot: 0 },
  };
  const FILE = { walnut: "nussbaum", oak: "eiche", blackoak: "schwarzeiche", plaster: "putz", floor: "boden" };
  // Foto-Material-Teile: Farbfoto + Relief, Wiederholung passend zur Fläche (Meter)
  function foto(key, wM, hM) {
    const f = FOTO[key], n = FILE[key];
    const rx = wM / f.size, ry = hM / f.size;
    const map = tex(`img/textures/${n}_diff.jpg`, rx, ry), normalMap = tex(`img/textures/${n}_nor.jpg`, rx, ry, false);
    for (const t of [map, normalMap]) { t.rotation = f.rot; }
    return { map, normalMap };
  }

  /* ---------- Raum: Boden, Putzwand, Lamellenwand ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 5),
    new THREE.MeshStandardMaterial({ ...foto("floor", 8, 5), normalScale: new THREE.Vector2(0.6, 0.6), color: 0x9a8676, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 2.3; floor.receiveShadow = true;
  scene.add(floor);

  // Putzwand: Farbe + Relief (Bump), dazu eine Fußleiste
  const plasterMat = new THREE.MeshStandardMaterial({ ...foto("plaster", 8, 3.2), normalScale: new THREE.Vector2(1.4, 1.4), color: 0xd9cfc0, roughness: 0.95 });
  const plaster = new THREE.Group();
  {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2, 1, 1), plasterMat);
    wall.position.set(0, 1.6, 0); wall.receiveShadow = true;
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(8, 0.07, 0.014), new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.5 }));
    skirting.position.set(0, 0.035, 0.007); skirting.castShadow = skirting.receiveShadow = true;
    plaster.add(wall, skirting);
  }
  scene.add(plaster);

  // Lamellen: viele schmale Holzleisten, zu einem Objekt zusammengefügt (schnell)
  const slats = new THREE.Group();
  {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 1 }));
    back.position.set(0, 1.6, 0); back.receiveShadow = true;
    slats.add(back);
    const W = 0.042, GAP = 0.014, D = 0.022, H = 3.2, parts = [];
    for (let x = -4; x < 4; x += W + GAP) {
      const g = new THREE.BoxGeometry(W, H, D);
      // Maserung längs der Leiste: Foto-Waagerechte läuft die Höhe entlang; jede Leiste ein anderes Stück Holz
      const uv = g.attributes.uv, u0 = Math.random() * 5, v0 = Math.random();
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, u0 + v * H, v0 + u * W); }
      g.translate(x + W / 2, H / 2, D / 2);
      parts.push(g);
    }
    const slatMesh = new THREE.Mesh(mergeGeometries(parts),
      new THREE.MeshStandardMaterial({ ...foto("walnut", 1, 1), roughness: 0.6, color: 0x8f6146 }));
    slatMesh.castShadow = slatMesh.receiveShadow = true;
    slats.add(slatMesh);
  }
  scene.add(slats);

  /* ---------- Kommode aus Nussbaum ---------- */
  const SB = { w: 1.4, h: 0.36, d: 0.42, legs: 0.1 };
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(SB.w, SB.h, SB.d),
      new THREE.MeshStandardMaterial({ ...foto("walnut", 1.4, 0.36), roughness: 0.42, color: 0x9c6a4a }));
    body.position.set(0, SB.legs + SB.h / 2, SB.d / 2 + 0.04);
    body.castShadow = body.receiveShadow = true;
    scene.add(body);
    const groove = new THREE.MeshStandardMaterial({ color: 0x0a0705, roughness: 1 });
    for (let i = 1; i < 4; i++) { // Türfugen
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.004, SB.h - 0.04, 0.004), groove);
      f.position.set(-SB.w / 2 + (SB.w / 4) * i, SB.legs + SB.h / 2, SB.d + 0.041);
      scene.add(f);
    }
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.6 });
    for (const x of [-SB.w / 2 + 0.08, SB.w / 2 - 0.08]) for (const z of [0.1, SB.d - 0.02]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, SB.legs, 12), legMat);
      leg.position.set(x, SB.legs / 2, z + 0.04); leg.castShadow = true;
      scene.add(leg);
    }
  }
  const top = SB.legs + SB.h; // Oberkante Kommode

  /* ---------- Deko: Vase mit Pflanze, Bücher ---------- */
  {
    const pts = [[0, 0], [0.055, 0], [0.07, 0.04], [0.075, 0.12], [0.06, 0.2], [0.045, 0.24], [0.05, 0.25]].map(([x, y]) => new THREE.Vector2(x, y));
    const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 0.35 }));
    vase.position.set(0.46, top, 0.24); vase.castShadow = true;
    scene.add(vase);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3d5a40, roughness: 0.55, side: THREE.DoubleSide });
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.05, 0.25, 0, 0.5); leafShape.quadraticCurveTo(-0.05, 0.25, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    [[-0.5, 0.2], [0.35, -0.3], [0.05, 0.9], [-0.25, 2.2], [0.55, 1.4], [-0.1, -1.1]].forEach(([tilt, turn]) => {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(0.46, top + 0.22, 0.24);
      leaf.rotation.set(0, turn, tilt); leaf.castShadow = true;
      scene.add(leaf);
    });
    const colors = [0x7a3324, 0x26332c, 0xd8d0c2];
    colors.forEach((c, i) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.02, 0.035, 0.17), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
      b.position.set(-0.45 + i * 0.008, top + 0.0175 + i * 0.035, 0.26); b.rotation.y = (i - 1) * 0.06;
      b.castShadow = b.receiveShadow = true;
      scene.add(b);
    });
  }

  /* ---------- Bilderrahmen ---------- */
  const frameGroup = new THREE.Group();
  scene.add(frameGroup);
  const FRAME_BOTTOM = top + 0.24;
  // Rahmen aus echtem Furnier-Foto; Maserung läuft entlang jeder Leiste (UV in Metern)
  const frameMats = {
    black:  { ...foto("blackoak", 1, 1), roughness: 0.42, color: 0x403c38 },  // schwarz gebeizte Eiche, Maserung bleibt sichtbar
    walnut: { ...foto("walnut", 1, 1), roughness: 0.38, color: 0xa36e4c },    // geöltes Nussbaum
    oak:    { ...foto("oak", 1, 1), roughness: 0.45, color: 0xfff2e2 },       // natur Eiche
    white:  { color: 0xebe6dd, roughness: 0.4 },
  };
  const frameMat = {};
  for (const k in frameMats) frameMat[k] = new THREE.MeshPhysicalMaterial({ ...frameMats[k], clearcoat: 0.25, clearcoatRoughness: 0.35 });

  // Eine Rahmenleiste: Trapez (45°-Gehrung an beiden Enden), mit gerundeten Kanten extrudiert
  const FW = 0.022, FD = 0.032, BEV = 0.0028;
  function sideGeo(L) {
    const b = BEV, sh = new THREE.Shape();
    sh.moveTo(-L / 2 + b * 2.414, b);
    sh.lineTo(L / 2 - b * 2.414, b);
    sh.lineTo(L / 2 - FW - b * 0.414, FW - b);
    sh.lineTo(-L / 2 + FW + b * 0.414, FW - b);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: FD - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 1 });
    g.translate(0, 0, b);
    const uv = g.attributes.uv, u0 = Math.random() * 3, v0 = Math.random() * 3; // jede Leiste ein anderes Stück Holz
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + u0, uv.getY(i) + v0);
    return g;
  }

  // Spiegelungs-Umgebung nur für das Glas: dunkler Raum mit hellem Sprossenfenster links vorne.
  // Bewegt sich die Kamera, wandert die Fensterkante über das Glas – das Schimmern.
  function glassEnvironment() {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24), new THREE.MeshBasicMaterial({ color: 0x0c0907, side: THREE.BackSide })));
    const pane = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff3e2).multiplyScalar(1.0) });
    const pw = 1.32, ph = 1.45, gap = 0.09;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pane);
      m.position.set(-3.35 + i * (pw + gap) + pw / 2, -0.55 + j * (ph + gap) + ph / 2, 6);
      m.rotation.y = Math.PI; env.add(m);
    }
    const soft = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd7a0).multiplyScalar(1.4) }));
    soft.position.set(1.5, 4.5, 4); soft.lookAt(0, 0, 0); env.add(soft); // warmer Deckenschein
    return pmrem.fromScene(env, 0).texture;
  }
  const matMat = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.9 });
  const bevelMat = new THREE.MeshStandardMaterial({ color: 0xfffcf5, roughness: 0.8 });
  // Glas: nur das gespiegelte Licht wird addiert (Fresnel: am Rand und schräg stärker, wie echtes Glas)
  // Glas: MeshPhysicalMaterial mit Clearcoat. Schwarz + additiv = nur die Spiegelung wird zum Poster addiert.
  // envMap wird durch das echte Raumfoto ersetzt, sobald es geladen ist.
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03,
    envMap: glassEnvironment(), envMapIntensity: 1,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  // weicher Kontaktschatten hinter dem Rahmen (macht ihn „schwer“ an der Wand)
  const aoTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d");
    g.shadowColor = "#000"; g.shadowBlur = 34; g.shadowOffsetX = 1000; g.fillStyle = "#000";
    g.fillRect(48 - 1000, 48, 160, 160);
    return new THREE.CanvasTexture(c);
  })();
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.55, depthWrite: false, color: 0x000000, alphaMap: aoTex });
  // Zwei Poster-Ebenen: A = aktuelles Poster, B liegt darüber und blendet das neue ein (Überblenden)
  const posterA = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: true, opacity: 0 });
  const posterB = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: true, opacity: 0 });
  let posterUrl = "";

  // Bilderleuchte aus Messing mit Spotlicht
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a46a, metalness: 1, roughness: 0.28 });
  const lamp = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 24), brass);
  bar.rotation.z = Math.PI / 2; bar.position.z = 0.13; bar.castShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 12), brass);
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 0.01, 0.065);
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 24), brass);
  mount.rotation.x = Math.PI / 2; mount.position.set(0, 0.01, 0.006);
  const bulbGlow = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.02), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
  bulbGlow.position.set(0, -0.018, 0.13);
  lamp.add(bar, arm, mount, bulbGlow);
  scene.add(lamp);
  const spot = new THREE.SpotLight(0xffd7a0, 0.75, 4, 0.75, 1, 1.2);
  spot.castShadow = false; // Schatten macht das Raumlicht – spart Rechenzeit
  scene.add(spot, spot.target);

  let built = { w: 0, frame: "", mat: null };
  let wallZ = 0; // Vorderkante der Wand (Lamellen stehen 2,2 cm vor)
  function buildFrame(widthM, frameKey, withMat) {
    frameGroup.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    frameGroup.clear();
    const none = frameKey === "none";
    const fw = none ? 0 : FW, fd = FD, mt = withMat ? 0.05 : 0;
    const pw = widthM, ph = widthM * 1.414;
    const W = pw + 2 * mt + 2 * fw, H = ph + 2 * mt + 2 * fw;
    const add = (geo, mat, x, y, z, shadow = true) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
      m.castShadow = shadow; m.receiveShadow = true; frameGroup.add(m); return m;
    };
    // Kontaktschatten auf der Wand
    add(new THREE.PlaneGeometry(W * 1.6, H * 1.6), aoMat, 0, -0.012, -0.0035, false).receiveShadow = false;
    if (!none) {
      const mat = frameMat[frameKey];
      for (const [L, x, y, rz] of [[W, 0, -H / 2, 0], [W, 0, H / 2, Math.PI], [H, -W / 2, 0, -Math.PI / 2], [H, W / 2, 0, Math.PI / 2]])
        add(sideGeo(L), mat, x, y, 0).rotation.z = rz;
      // Rückwand hinter dem Passepartout
      add(new THREE.BoxGeometry(W - 2 * fw, H - 2 * fw, 0.004), matMat, 0, 0, 0.003, false);
      if (mt) {
        // Passepartout als Rahmen um das Poster, mit heller Schnittkante
        const z = 0.012;
        add(new THREE.BoxGeometry(W - 2 * fw, mt, 0.004), matMat, 0, ph / 2 + mt / 2, z, false);
        add(new THREE.BoxGeometry(W - 2 * fw, mt, 0.004), matMat, 0, -ph / 2 - mt / 2, z, false);
        add(new THREE.BoxGeometry(mt, ph, 0.004), matMat, -pw / 2 - mt / 2, 0, z, false);
        add(new THREE.BoxGeometry(mt, ph, 0.004), matMat, pw / 2 + mt / 2, 0, z, false);
        add(new THREE.PlaneGeometry(pw + 0.004, ph + 0.004), bevelMat, 0, 0, 0.0065, false);
      }
      add(new THREE.PlaneGeometry(W - 2 * fw + 0.004, H - 2 * fw + 0.004), glassMat, 0, 0, fd - 0.006, false).renderOrder = 2;
    }
    const pz = none ? 0.0042 : 0.009;
    add(new THREE.PlaneGeometry(pw, ph), posterA, 0, 0, pz, false).renderOrder = 0;
    add(new THREE.PlaneGeometry(pw, ph), posterB, 0, 0, pz + 0.0004, false).renderOrder = 1;
    if (none) add(new THREE.BoxGeometry(pw, ph, 0.004), matMat, 0, 0, 0.002); // ohne Rahmen: auf Schaumplatte
    frameGroup.position.set(0, FRAME_BOTTOM + H / 2, wallZ + 0.004);
    // Leuchte über dem Rahmen, Licht auf das Bild
    const ly = FRAME_BOTTOM + H + 0.07;
    lamp.position.set(0, ly, wallZ);
    lamp.scale.set(Math.max(0.25, W * 0.62), 1, 1);
    lamp.children.forEach((c) => { if (c !== bar && c !== bulbGlow) c.scale.set(1 / lamp.scale.x, 1, 1); });
    spot.position.set(0, ly - 0.02, wallZ + 0.16);
    spot.target.position.set(0, FRAME_BOTTOM + H * 0.4, wallZ);
    spot.angle = Math.min(1.0, 0.5 + H * 0.6);
    // kleine Rahmen: Leuchte sitzt näher am Bild → Helligkeit an den Abstand anpassen
    const d = Math.hypot(ly - (FRAME_BOTTOM + H / 2), 0.16);
    spot.intensity = 0.75 * Math.pow(d / 0.5, 1.2);
    built = { w: widthM, frame: frameKey, mat: withMat, H };
  }

  /* ---------- Echtes Raumfoto (HDRI): Spiegelungen im Glas und Licht auf allen Oberflächen ---------- */
  new HDRLoader().load("img/textures/raum.hdr", (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const env = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    scene.environment = env; scene.environmentIntensity = 0.22;
    glassMat.envMap = env; glassMat.envMapIntensity = 0.26; glassMat.needsUpdate = true;
    brass.envMap = env; brass.envMapIntensity = 0.9; brass.needsUpdate = true; // Messing glänzt mit dem Raum
    dirty = true;
  });

  /* ---------- Raumlicht ---------- */
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x1a120c, 0.6));
  const fill = new THREE.DirectionalLight(0xffe6c8, 0.35); // schwaches Raumlicht
  fill.position.set(-2.2, 3.2, 2.6);
  scene.add(fill);

  // Sonne: warmes DirectionalLight von schräg links oben. Den Fensterkreuz-Schatten wirft eine echte
  // Fensteröffnung (Wand mit Loch + Sprossen). Ihr Material zeichnet nichts ins Bild (colorWrite: false),
  // die Schattenberechnung nutzt aber ein eigenes Material – darum wirft sie trotzdem Schatten.
  const SUN = 7;
  const SUN_AIM = new THREE.Vector3(0.1, 1.25, 0);                 // wohin die Sonne zielt (Wand, Bildmitte)
  const SUN_DIR = new THREE.Vector3(-0.62, 0.6, 0.5).normalize();   // Richtung zur Sonne
  const sun = new THREE.DirectionalLight(0xffd6a0, 0);
  sun.position.copy(SUN_AIM).addScaledVector(SUN_DIR, 7);
  sun.target.position.copy(SUN_AIM);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);                               // höchstens 1024 (Leistung)
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 14 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);

  const WIN = { w: 0.8, h: 1.05, bar: 0.045, dist: 2.6 };          // Fensteröffnung, 2,6 m vor der Wand
  const windowWall = new THREE.Group();
  {
    const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // unsichtbar
    const big = 12, t = 0.08, w = WIN.w, h = WIN.h;
    const part = (pw, ph, x, y) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, t), m);
      b.position.set(x, y, 0); b.castShadow = true; windowWall.add(b);
    };
    part(big, big, 0, h / 2 + big / 2);            // oben
    part(big, big, 0, -h / 2 - big / 2);           // unten
    part(big, h, -w / 2 - big / 2, 0);             // links
    part(big, h, w / 2 + big / 2, 0);              // rechts
    part(WIN.bar, h, 0, 0);                         // Sprosse senkrecht
    part(w, WIN.bar, 0, h * 0.08);                  // Sprosse waagerecht (etwas über der Mitte)
    windowWall.position.copy(SUN_AIM).addScaledVector(SUN_DIR, WIN.dist);
    windowWall.lookAt(SUN_AIM);                     // steht quer zum Sonnenstrahl
    scene.add(windowWall);
  }

  // Staub im Sonnenstrahl: ein paar helle Pünktchen, die langsam schweben
  const dust = (() => {
    const n = 140, pos = new Float32Array(n * 3), from = windowWall.position, to = SUN_AIM;
    for (let i = 0; i < n; i++) {
      const a = Math.random(), r = 0.06 + a * 0.5;
      pos[i * 3] = THREE.MathUtils.lerp(from.x, to.x, 0.45 + a * 0.5) + (Math.random() - 0.5) * r;
      pos[i * 3 + 1] = THREE.MathUtils.lerp(from.y, to.y, 0.45 + a * 0.5) + (Math.random() - 0.5) * r;
      pos[i * 3 + 2] = THREE.MathUtils.lerp(from.z, to.z, 0.45 + a * 0.5) + (Math.random() - 0.5) * r;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, "rgba(255,240,215,1)"); gr.addColorStop(1, "rgba(255,240,215,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const m = new THREE.PointsMaterial({ size: 0.012, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, m); scene.add(pts);
    return pts;
  })();

  /* ---------- Ablauf mit GSAP: Sonne → Rahmen → Glas-Schimmer → Poster ---------- */
  // fx hält alle animierten Werte; die Bildschleife überträgt sie in die Szene.
  // glint = Drehung der Spiegelung. Bei etwa −1,0 liegt ein helles Fenster des Raumfotos im Glas (gemessen).
  const fx = { sun: 0, frame: 0, glint: -1.8, sweep: 0 };
  const idleGlint = gsap.to(fx, { glint: -0.6, duration: 7, ease: "sine.inOut", yoyo: true, repeat: -1, paused: true }); // Reflex pendelt langsam nah am Fenster
  const intro = gsap.timeline({ paused: true, onComplete: () => idleGlint.play() })
    .to(fx, { sun: 1, duration: 1.6, ease: "power2.out" }, 0)
    .to(fx, { frame: 1, duration: 1.1, ease: "power3.out" }, 0.9)
    .to(fx, { glint: -0.1, duration: 2.2, ease: "sine.inOut" }, 1.6) // Reflex zieht einmal durchs Fenster
    .to(posterA, { opacity: 1, duration: 1.2, ease: "power2.out" }, 2.8);
  let introStarted = false;

  // Poster-Bilder: scharfe 1600-px-Dateien (img/*-poster.jpg), wo es sie gibt, sonst die 800-px-Fassung aus img/posters/
  const HIRES = new Set(["run-papier", "run-nacht", "run-marine", "run-salbei", "run-kontrast", "hybrid-papier"]);
  const posterFile = (src) => {
    const key = src.split("/").pop().replace(".jpg", "");
    return HIRES.has(key) ? `img/${key}-poster.jpg` : src;
  };

  /* ---------- Auswahl aus shop.js übernehmen ---------- */
  let state = null;
  const size = { w: null };          // aktuelle Posterbreite in Metern (GSAP animiert sie)
  let sizeTween = null;
  function crossfade(t) {
    if (!posterA.map) { posterA.map = t; posterA.needsUpdate = true; dirty = true; return; } // erstes Poster: Ablauf blendet es ein
    gsap.killTweensOf(posterB);
    posterB.map = t; posterB.needsUpdate = true; posterB.opacity = 0;
    gsap.fromTo(fx, { sweep: -1.0 }, { sweep: 0, duration: 1.6, ease: "power2.out" }); // Lichtreflex huscht einmal übers Glas
    gsap.to(posterB, {
      opacity: 1, duration: 0.8, ease: "power2.inOut",
      onComplete: () => { // neues Poster wird zum aktuellen
        posterA.map?.dispose(); posterA.map = t; posterA.needsUpdate = true;
        posterB.map = null; posterB.opacity = 0; posterB.needsUpdate = true;
      },
    });
  }
  function apply(s) {
    const prev = state;
    state = s;
    const file = posterFile(s.poster);
    if (file !== posterUrl) {
      posterUrl = file;
      loader.load(file, (t) => {
        if (posterUrl !== file) return;
        t.colorSpace = THREE.SRGBColorSpace; // Poster wird frontal gesehen: keine anisotrope Filterung (verschmiert feine Linien)
        crossfade(t);
      });
    }
    if (s.wall.startsWith("foto-")) { dirty = true; return; } // Raumfoto (fotoraum.js) zeigt sich statt 3D
    const isSlats = s.wall === "slats";
    slats.visible = isSlats; plaster.visible = !isSlats;
    wallZ = isSlats ? 0.022 : 0;
    if (!isSlats) plasterMat.color.set(s.wall);
    const goalW = s.widthCm / 100;
    if (size.w === null) size.w = goalW;
    if (prev && Math.abs(goalW - size.w) > 1e-4) { // Größe A4/A3/A2: Rahmen wächst weich
      sizeTween?.kill();
      sizeTween = gsap.to(size, { w: goalW, duration: 0.9, ease: "power2.inOut", onUpdate: () => { buildFrame(size.w, state.frame, state.mat); dirty = true; } });
    } else buildFrame(size.w, s.frame, s.mat);
    dirty = true;
  }
  addEventListener("studio:change", (e) => apply(e.detail));
  if (window.studioState) apply(window.studioState);

  /* ---------- Kamera: schwenkt nur minimal mit der Maus, nicht frei drehbar ---------- */
  let yaw = 0, pitch = 0, hoverX = 0, hoverY = 0;
  room.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = room.getBoundingClientRect();
    hoverX = ((e.clientX - r.left) / r.width) * 2 - 1;
    hoverY = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  room.addEventListener("pointerleave", () => { hoverX = hoverY = 0; });
  // Handy (keine Maus): Kamera schwenkt minimal beim Scrollen durch den Bereich
  let scrollP = 0.5;
  if (matchMedia("(hover: none)").matches && window.ScrollTrigger) {
    gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.create({ trigger: room, start: "top bottom", end: "bottom top", onUpdate: (st) => { scrollP = st.progress; } });
  }

  /* ---------- Größe und Sichtbarkeit ---------- */
  let visible = true;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    // nicht sichtbar: auch die GSAP-Animationen anhalten
    if (!introStarted) return;
    if (visible) { intro.progress() < 1 ? intro.resume() : idleGlint.resume(); } else { intro.pause(); idleGlint.pause(); }
  }).observe(room);
  function resize() {
    const w = room.clientWidth, h = room.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(room);
  resize();

  /* ---------- Bildschleife: rechnet nur, solange der Bereich sichtbar ist ---------- */
  const timer = new THREE.Timer(); timer.connect(document);
  const DIST = 3.4;
  renderer.setAnimationLoop(() => {
    timer.update();
    if (!visible || !state) return;
    const k = 1 - Math.exp(-timer.getDelta() * 4); // weiches Nachziehen, unabhängig von der Bildrate
    const t = timer.getElapsed();
    const sp = scrollP - 0.5;
    const goalYaw = hoverX * 0.07 + sp * 0.14 + Math.sin(t * 0.23) * 0.02, goalPitch = -hoverY * 0.04 - sp * 0.06 + Math.sin(t * 0.17) * 0.01;
    const dy = goalYaw - yaw, dp = goalPitch - pitch;
    yaw += dy * k; pitch += dp * k;
    // Ablauf starten, sobald das erste Poster geladen ist (GSAP-Werte in die Szene übertragen)
    if (!introStarted && posterA.map) { introStarted = true; intro.play(); }
    sun.intensity = SUN * fx.sun;
    dust.material.opacity = 0.55 * fx.sun;
    const dpos = dust.geometry.attributes.position; // Staub schwebt langsam
    for (let i = 0; i < dpos.count; i++) dpos.setY(i, dpos.getY(i) + Math.sin(t * 0.4 + i) * 0.00004);
    dpos.needsUpdate = true;
    frameGroup.visible = lamp.visible = fx.frame > 0.001;
    frameGroup.position.z = wallZ + 0.004 + (1 - fx.frame) * 0.08;   // Rahmen gleitet an die Wand
    glassMat.envMapRotation.y = fx.glint + fx.sweep + yaw * 0.4;     // Lichtreflex wandert übers Glas
    // Kamera schaut auf das Bild; Abstand passt sich der Größe an
    const H = built.H || 0.5;
    target.set(0, FRAME_BOTTOM + H * 0.32, 0);
    const dist = DIST + H * 0.9;
    camera.position.set(Math.sin(yaw) * dist, target.y + 0.12 + Math.sin(pitch) * dist, Math.cos(yaw) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
    dirty = false;
  });

  room.classList.add("has-3d");
  const hint = document.querySelector(".config-hint");
  if (hint) hint.textContent = "Real-time 3D preview · move your mouse to look · frame not included";
}
