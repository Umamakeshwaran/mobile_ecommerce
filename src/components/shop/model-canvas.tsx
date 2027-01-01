"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export type ViewName = "front" | "back" | "side" | "camera";
export type CanvasHandle = { view: (v: ViewName) => void; rotate: (radians: number) => void; zoom: (factor: number) => void; reset: () => void };
const YAW: Record<ViewName, number> = { front: -0.35, back: Math.PI - 0.35, side: Math.PI * 0.46, camera: Math.PI + 0.35 };
const FAR = 6.6;
const NEAR = 2.2;

export const canUse3D = () => {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch { return false; }
};

/**
 * Draws a GLB phone. Renders only while something moves and the canvas is on screen.
 * Materials named "body-back" and "body-frame" are recoloured to `color`; models
 * without those names keep the colours they were authored with.
 */
export default function ModelCanvas({ url, color, label, autoRotate = false, wheelZoom = false, onReady, onError, ref }: {
  url: string; color: string; label: string; autoRotate?: boolean; wheelZoom?: boolean; onReady?: () => void; onError?: () => void; ref?: Ref<CanvasHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<{ handle: CanvasHandle; paint: (hex: string) => void } | null>(null);
  const latest = useRef({ color, onReady, onError });
  useEffect(() => { latest.current = { color, onReady, onError }; });
  useEffect(() => { live.current?.paint(color); }, [color]);
  useImperativeHandle(ref, () => ({
    view: (v) => live.current?.handle.view(v), rotate: (r) => live.current?.handle.rotate(r),
    zoom: (f) => live.current?.handle.zoom(f), reset: () => live.current?.handle.reset(),
  }), []);

  useEffect(() => {
    const el = host.current!;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
        import("three"), import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/environments/RoomEnvironment.js"),
      ]);
      if (disposed) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.toneMapping = THREE.NeutralToneMapping;
      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
      scene.environment = environment;
      scene.environmentIntensity = 0.8;
      for (const [x, y, z, power] of [[2.5, 3, 4, 1.5], [-3, 2, -3, 0.9]]) {
        const light = new THREE.DirectionalLight("#fff", power);
        light.position.set(x, y, z);
        scene.add(light);
      }
      const camera = new THREE.PerspectiveCamera(18, 1, 0.1, 50);
      const pivot = new THREE.Group();
      scene.add(pivot);

      const now = { yaw: -0.5, pitch: 0.06, distance: FAR, lift: 0 };
      const goal = { ...now };
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let spinning = autoRotate && !calm;
      let visible = true;
      let frame = 0;
      let last = 0;

      const tick = (time: number) => {
        frame = 0;
        const dt = Math.min((time - last) / 1000, 0.05);
        last = time;
        if (spinning) goal.yaw += dt * 0.45;
        const ease = calm ? 1 : 1 - Math.exp(-dt * 9);
        let moving = spinning;
        for (const key of ["yaw", "pitch", "distance", "lift"] as const) {
          const delta = goal[key] - now[key];
          if (Math.abs(delta) > 0.0005) { now[key] += delta * ease; moving = true; } else now[key] = goal[key];
        }
        pivot.rotation.set(now.pitch, now.yaw, 0);
        camera.position.set(0, now.lift, now.distance);
        camera.lookAt(0, now.lift, 0);
        renderer.render(scene, camera);
        if (moving) wake();
      };
      const wake = () => { if (!frame && visible && !disposed) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(tick); } };

      const resize = new ResizeObserver(() => {
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Keep the whole phone in frame on tall, narrow stages too.
        camera.fov = w / h < 0.62 ? 18 * (0.62 / (w / h)) : 18;
        camera.updateProjectionMatrix();
        // Resizing clears the canvas, so draw now instead of leaving it blank until the next frame.
        renderer.render(scene, camera);
        wake();
      });
      const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });

      const pointers = new Map<number, { x: number; y: number }>();
      let pinch = 0;
      const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
      const zoom = (factor: number) => { goal.distance = Math.min(FAR * 1.1, Math.max(NEAR, goal.distance / factor)); if (goal.distance > 4.5) goal.lift = 0; wake(); };
      const down = (e: PointerEvent) => { spinning = false; el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pointers.size === 2) pinch = spread(); };
      const move = (e: PointerEvent) => {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        if (pointers.size === 1) {
          goal.yaw += (e.clientX - p.x) * 0.0095;
          goal.pitch = Math.max(-0.6, Math.min(0.6, goal.pitch + (e.clientY - p.y) * 0.005));
        }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) { const next = spread(); if (pinch) zoom(next / pinch); pinch = next; }
        wake();
      };
      const up = (e: PointerEvent) => { pointers.delete(e.pointerId); };
      const wheel = (e: WheelEvent) => { e.preventDefault(); spinning = false; zoom(Math.exp(-e.deltaY * 0.0015)); };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      if (wheelZoom) el.addEventListener("wheel", wheel, { passive: false });

      cleanup = () => {
        cancelAnimationFrame(frame);
        resize.disconnect(); seen.disconnect();
        el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("wheel", wheel);
        scene.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          for (const m of [mesh.material].flat()) { (m as import("three").MeshStandardMaterial).map?.dispose(); m.dispose(); }
        });
        environment.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
      };

      const { scene: model } = await new GLTFLoader().loadAsync(url);
      if (disposed) return;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const scale = 1.62 / Math.max(size.y, size.x, 0.001);
      model.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
      model.scale.setScalar(scale);
      pivot.add(model);

      const steel = new THREE.Color("#c9ccd0");
      const paint = (hex: string) => {
        model.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (!mesh.isMesh) return;
          for (const m of [mesh.material].flat() as import("three").MeshStandardMaterial[]) {
            if (m.name === "body-back") m.color.set(hex);
            if (m.name === "body-frame") m.color.set(hex).lerp(steel, 0.28);
          }
        });
        wake();
      };
      paint(latest.current.color);
      const turnTo = (yaw: number) => { const turn = Math.PI * 2; goal.yaw = yaw + Math.round((goal.yaw - yaw) / turn) * turn; };
      live.current = {
        paint,
        handle: {
          view: (v) => { spinning = false; turnTo(YAW[v]); goal.pitch = 0.06; goal.distance = v === "camera" ? 2.9 : FAR; goal.lift = v === "camera" ? 0.5 : 0; wake(); },
          rotate: (r) => { spinning = false; goal.yaw += r; wake(); },
          zoom: (f) => { spinning = false; zoom(f); },
          reset: () => { turnTo(-0.5); goal.pitch = 0.06; goal.distance = FAR; goal.lift = 0; wake(); },
        },
      };
      renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.append(renderer.domElement);
      resize.observe(el); seen.observe(el);
      wake();
      latest.current.onReady?.();
    })().catch(() => { if (!disposed) { cleanup(); cleanup = () => {}; latest.current.onError?.(); } });

    return () => { disposed = true; live.current = null; cleanup(); };
  }, [url, autoRotate, wheelZoom]);

  return (
    <div
      ref={host} role="application" tabIndex={0} aria-label={`${label}. Use the arrow keys to rotate, plus and minus to zoom.`}
      className="size-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
      onKeyDown={(e) => {
        const h = live.current?.handle;
        const action = { ArrowLeft: () => h?.rotate(-0.3), ArrowRight: () => h?.rotate(0.3), "+": () => h?.zoom(1.2), "=": () => h?.zoom(1.2), "-": () => h?.zoom(1 / 1.2), Home: () => h?.reset() }[e.key];
        if (action) { e.preventDefault(); action(); }
      }}
    />
  );
}
