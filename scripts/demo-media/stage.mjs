// Runs inside headless Chromium. Exposes the functions generate.mjs calls.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { buildPhone } from "./phone.mjs";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setClearColor(0, 0);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.75;
for (const [x, y, z, intensity] of [[2.5, 3, 4, 1.5], [-3, 1.5, -4, 0.7], [3.5, 2.5, -3, 0.4]]) {
  const key = new THREE.DirectionalLight("#fff", intensity);
  key.position.set(x, y, z);
  scene.add(key);
}
const camera = new THREE.PerspectiveCamera(18, 1, 0.1, 50);

function snap(objects, size, { distance = 6.1, lookY = 0, lookX = 0 } = {}) {
  renderer.setSize(size, size, false);
  camera.position.set(lookX, lookY, distance);
  camera.lookAt(lookX, lookY, 0);
  scene.add(...objects);
  renderer.render(scene, camera);
  scene.remove(...objects);
  return renderer.domElement.toDataURL("image/png").split(",")[1];
}

window.renderView = (design, hex, view, size) => {
  const phone = buildPhone(design, hex);
  if (view === "front") return snap([phone], size);
  if (view === "back") { phone.rotation.y = Math.PI + 0.22; return snap([phone], size); }
  if (view === "side") { phone.rotation.y = Math.PI * 0.44; return snap([phone], size); }
  if (view === "camera") {
    phone.rotation.set(0.12, Math.PI + 0.42, 0);
    return snap([phone], size, { distance: 2.7, lookY: design.h / 2 - 0.3, lookX: -0.06 });
  }
  const front = buildPhone(design, hex);
  phone.position.set(-0.24, 0.05, -0.35); phone.rotation.set(0.04, Math.PI - 0.5, 0.05);
  front.position.set(0.28, -0.04, 0.25); front.rotation.set(0.03, -0.42, -0.03);
  return snap([phone, front], size, { distance: 5.9 });
};

window.renderSpin = (design, hex, frames, size) => {
  const phone = buildPhone(design, hex);
  const tilt = new THREE.Group();
  tilt.add(phone);
  tilt.rotation.x = 0.1;
  return Array.from({ length: frames }, (_, i) => {
    phone.rotation.y = (i / frames) * Math.PI * 2;
    return snap([tilt], size);
  });
};

window.exportModel = async (design, hex) => {
  const buffer = await new GLTFExporter().parseAsync(buildPhone(design, hex), { binary: true });
  let text = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};
window.ready = true;
