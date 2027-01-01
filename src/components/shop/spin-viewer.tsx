"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { CanvasHandle, ViewName } from "./model-canvas";

const TURN: Record<ViewName, number> = { front: 0, back: 0.5, side: 0.23, camera: 0.56 };

/** 360° image sequence. Frames run once around the phone, starting from the front. */
export default function SpinViewer({ frames, label, wheelZoom = false, onError, ref }: {
  frames: string[]; label: string; wheelZoom?: boolean; onError?: () => void; ref?: Ref<CanvasHandle>;
}) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [origin, setOrigin] = useState("50% 50%");
  const [loaded, setLoaded] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const fail = useRef(onError);
  useEffect(() => { fail.current = onError; });
  const n = frames.length;
  const wrap = (i: number) => ((Math.round(i) % n) + n) % n;
  const ready = loaded >= n;

  useEffect(() => {
    let active = true;
    const images = frames.map((src) => {
      const image = new Image();
      image.onload = () => { if (active) setLoaded((c) => c + 1); };
      image.onerror = () => { if (active) { active = false; fail.current?.(); } };
      image.src = src;
      return image;
    });
    return () => { active = false; images.forEach((i) => { i.onload = i.onerror = null; }); };
  }, [frames]);

  const zoomBy = (f: number) => setZoom((z) => Math.min(3, Math.max(1, z * f)));
  useImperativeHandle(ref, () => ({
    view: (v) => { setIndex(wrap(TURN[v] * n)); setZoom(v === "camera" ? 2.2 : 1); setOrigin(v === "camera" ? "50% 22%" : "50% 50%"); },
    rotate: (r) => setIndex((i) => wrap(i + (r / (Math.PI * 2)) * n + (r > 0 ? 0.4 : -0.4))),
    zoom: zoomBy,
    reset: () => { setIndex(0); setZoom(1); setOrigin("50% 50%"); },
  }));

  useEffect(() => {
    const el = host.current;
    if (!wheelZoom || !el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [wheelZoom]);

  return (
    <div className="flex size-full flex-col">
      <div
        ref={host} className="relative min-h-0 flex-1 cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, start: index }; }}
        onPointerMove={(e) => { if (drag.current) setIndex(wrap(drag.current.start + ((e.clientX - drag.current.x) / e.currentTarget.clientWidth) * n * 1.2)); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      >
        {/* Frames must swap instantly from the browser cache, so they bypass next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={frames[ready ? index : 0]} alt={label} draggable={false} data-frame={index}
          className="phone-shadow absolute inset-0 m-auto size-full object-contain transition-transform duration-300" style={{ transform: `scale(${zoom})`, transformOrigin: origin }} />
        {!ready && <p role="status" className="absolute inset-x-0 bottom-3 text-center text-sm font-medium">Loading 360° view, {Math.round((loaded / n) * 100)}%</p>}
      </div>
      <label className="mx-auto flex w-full max-w-sm items-center gap-3 px-4 pb-2 text-sm font-medium">
        Rotate
        <input type="range" min={0} max={n - 1} value={index} disabled={!ready} onChange={(e) => setIndex(Number(e.target.value))} aria-valuetext={`${Math.round((index / n) * 360)} degrees`} className="w-full" />
      </label>
    </div>
  );
}
