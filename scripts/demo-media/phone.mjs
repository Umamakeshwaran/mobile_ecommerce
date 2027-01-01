import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A parametric smartphone. Material names matter: the 3D viewer recolours
// "body-back" and "body-frame" when the customer picks another colour.

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const [x, y] = [-w / 2, -h / 2];
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function slab(w, h, r, depth, bevel, material) {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, h - bevel * 2, Math.max(r - bevel, 0.002)), {
    depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.01 ? 4 : 2, curveSegments: r > 0.04 ? 12 : 5,
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  // Nothing but the screen is textured, and sharing vertices cuts the GLB to a fraction of its size.
  geometry.deleteAttribute("uv");
  const smooth = toCreasedNormals(geometry, 0.6);
  return new THREE.Mesh(mergeVertices(smooth), material);
}

function wallpaper([deep, mid, light]) {
  const canvas = document.createElement("canvas");
  canvas.width = 360; canvas.height = 780;
  const g = canvas.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 780);
  sky.addColorStop(0, deep); sky.addColorStop(0.62, mid); sky.addColorStop(1, light);
  g.fillStyle = sky; g.fillRect(0, 0, 360, 780);
  const orb = g.createRadialGradient(150, 520, 20, 180, 560, 230);
  orb.addColorStop(0, light); orb.addColorStop(0.55, mid); orb.addColorStop(1, mid + "00");
  g.fillStyle = orb; g.fillRect(0, 250, 360, 530);
  for (let i = 0; i < 3; i++) {
    g.beginPath(); g.moveTo(0, 590 + i * 62);
    g.bezierCurveTo(110, 520 + i * 70, 230, 690 + i * 40, 360, 570 + i * 74);
    g.lineTo(360, 780); g.lineTo(0, 780); g.fillStyle = deep; g.globalAlpha = 0.28; g.fill(); g.globalAlpha = 1;
  }
  g.fillStyle = "#fff"; g.textAlign = "center";
  g.font = "500 88px 'Segoe UI', sans-serif"; g.fillText("10:09", 180, 190);
  g.globalAlpha = 0.85; g.font = "500 21px 'Segoe UI', sans-serif"; g.fillText("Friday 1 January", 180, 104); g.globalAlpha = 1;
  g.fillRect(124, 762, 112, 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

export function buildPhone(design, hex) {
  const { w, h, d, r, cam, finish, wall } = design;
  const phone = new THREE.Group();
  const color = new THREE.Color(hex);
  const mat = (name, props) => { const m = new THREE.MeshPhysicalMaterial(props); m.name = name; return m; };
  const frame = mat("body-frame", { color: color.clone().lerp(new THREE.Color("#c9ccd0"), 0.28), metalness: 0.9, roughness: 0.3 });
  const back = mat("body-back", finish === "gloss"
    ? { color, metalness: 0.1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 }
    : { color, metalness: 0.25, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const glass = mat("glass", { color: "#050608", metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  const metal = mat("lens-ring", { color: color.clone().lerp(new THREE.Color("#8d9196"), 0.5), metalness: 1, roughness: 0.22 });
  const lensBlue = mat("lens-core", { color: "#16233f", metalness: 0.4, roughness: 0.05, clearcoat: 1 });
  const dark = mat("dark", { color: "#0b0c0e", metalness: 0.3, roughness: 0.5 });
  const flash = mat("flash", { color: "#f4ead2", roughness: 0.4, emissive: "#5a5140" });
  const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); phone.add(mesh); return mesh; };

  add(slab(w, h, r, d, 0.012, frame));
  add(slab(w - 0.016, h - 0.016, r - 0.008, 0.012, 0.005, back), 0, 0, -d / 2);
  add(slab(w - 0.012, h - 0.012, r - 0.006, 0.01, 0.004, glass), 0, 0, d / 2);

  const [sw, sh] = [w - 0.044, h - 0.044];
  const screenGeometry = new THREE.ShapeGeometry(roundedRect(sw, sh, r - 0.022), 16);
  const [pos, uv] = [screenGeometry.attributes.position, screenGeometry.attributes.uv];
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / sw + 0.5, pos.getY(i) / sh + 0.5);
  const screen = new THREE.MeshBasicMaterial({ map: wallpaper(wall), toneMapped: false });
  screen.name = "screen";
  add(new THREE.Mesh(screenGeometry, screen), 0, 0, d / 2 + 0.0058);
  add(new THREE.Mesh(new THREE.CircleGeometry(0.017, 24), dark), 0, h / 2 - 0.062, d / 2 + 0.0064);

  // Buttons on the right edge (seen from the front), port and grilles below.
  add(slab(0.014, 0.19, 0.005, 0.026, 0.003, frame), w / 2 + 0.002, h * 0.2, 0);
  add(slab(0.014, 0.1, 0.005, 0.026, 0.003, frame), w / 2 + 0.002, h * 0.055, 0);
  const port = add(slab(0.09, 0.028, 0.013, 0.006, 0.001, dark), 0, -h / 2 - 0.0005, 0);
  port.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const hole = add(new THREE.Mesh(new THREE.CircleGeometry(0.006, 12), dark), side * (0.11 + i * 0.022), -h / 2 - 0.0012, 0);
    hole.rotation.x = Math.PI / 2;
  }

  // Cameras. Everything below is placed on the back, so x is mirrored: +x is the
  // left-hand side when you look at the back of the phone.
  const z = -d / 2 - 0.006;
  const disc = (radius, depth, material, x, y, lift) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 40), material);
    mesh.rotation.x = Math.PI / 2;
    return add(mesh, x, y, z - lift - depth / 2);
  };
  const lens = (x, y, radius, lift = 0) => {
    disc(radius, 0.02, metal, x, y, lift);
    disc(radius * 0.84, 0.0215, glass, x, y, lift);
    disc(radius * 0.46, 0.0225, lensBlue, x, y, lift);
    disc(radius * 0.2, 0.0232, glass, x, y, lift);
  };
  const plate = (pw, ph, pr, depth, material, x, y) => add(slab(pw, ph, pr, depth, 0.006, material), x, y, z - depth / 2 + 0.006);
  const light = (x, y, lift = 0) => disc(0.016, 0.004, flash, x, y, lift);
  const top = h / 2;

  if (cam === "ring") {
    const cy = top - 0.35;
    disc(0.262, 0.026, metal, 0, cy, -0.004);
    disc(0.25, 0.0275, glass, 0, cy, -0.004);
    for (const [x, y] of [[0.105, 0.105], [-0.105, 0.105], [0.105, -0.105], [-0.105, -0.105]]) lens(x, cy + y, 0.075, 0.02);
    light(0, cy, 0.024);
  } else if (cam === "bar") {
    plate(w - 0.05, 0.22, 0.1, 0.036, glass, 0, top - 0.25);
    for (const x of [0.235, 0.075, -0.085]) lens(x, top - 0.25, 0.073, 0.027);
    lens(-0.215, top - 0.215, 0.034, 0.027);
    light(-0.215, top - 0.29, 0.03);
  } else if (cam === "stack") {
    plate(0.24, 0.5, 0.05, 0.026, metal, w / 2 - 0.17, top - 0.31);
    lens(w / 2 - 0.17, top - 0.18, 0.083, 0.018);
    lens(w / 2 - 0.17, top - 0.38, 0.083, 0.018);
    light(w / 2 - 0.17, top - 0.51, 0.02);
  } else if (cam === "pill") {
    plate(0.17, 0.4, 0.085, 0.024, back, w / 2 - 0.145, top - 0.27);
    lens(w / 2 - 0.145, top - 0.158, 0.066, 0.016);
    lens(w / 2 - 0.145, top - 0.32, 0.066, 0.016);
    light(w / 2 - 0.145, top - 0.425, 0.018);
  } else if (cam === "duo") {
    lens(w / 2 - 0.14, top - 0.14, 0.088);
    lens(w / 2 - 0.14, top - 0.345, 0.088);
    light(w / 2 - 0.29, top - 0.14);
  } else {
    lens(w / 2 - 0.13, top - 0.13, 0.072);
    lens(w / 2 - 0.13, top - 0.3, 0.072);
    lens(w / 2 - 0.13, top - 0.47, 0.072);
    light(w / 2 - 0.26, top - 0.13);
  }
  return phone;
}
