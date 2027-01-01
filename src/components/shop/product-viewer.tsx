"use client";
import clsx from "clsx";
import { Box, Expand, Images, Minus, Plus, Rotate3d, RotateCcw, RotateCw, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { titleCase } from "@/lib/constants";
import { canUse3D, type CanvasHandle, type ViewName } from "./model-canvas";
import SpinViewer from "./spin-viewer";

const ModelCanvas = dynamic(() => import("./model-canvas"), { ssr: false });

export type Media = { id: number; kind: "image" | "spin" | "model"; view: string; colorName: string | null; urls: string[]; alt: string; isDemo: boolean };
type Mode = "photos" | "spin" | "model";
const MODES = { photos: { label: "Photos", icon: Images }, spin: { label: "360°", icon: Rotate3d }, model: { label: "3D", icon: Box } } as const;
const VIEW_LABEL: Record<string, string> = { angle: "Overview", other: "Photo" };

/** Photos always work. 360° and 3D appear only when this colour has that media and it loads. */
export function ProductViewer({ media, color, name }: { media: Media[]; color: { name: string; hex: string }; name: string }) {
  const [mode, setMode] = useState<Mode>("photos");
  const [shot, setShot] = useState(0);
  const [full, setFull] = useState(false);
  const [broken, setBroken] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  const forColor = (kind: Media["kind"]) => media.find((m) => m.kind === kind && m.colorName === color.name) ?? media.find((m) => m.kind === kind && !m.colorName);
  const images = useMemo(() => {
    const all = media.filter((m) => m.kind === "image");
    const own = all.filter((m) => m.colorName === color.name || !m.colorName);
    return own.length ? own : all;
  }, [media, color.name]);
  const working = (m?: Media) => (m && !broken.includes(m.urls[0]) ? m : undefined);
  const spin = working(forColor("spin"));
  const model = working(forColor("model"));
  const modes: Mode[] = ["photos", ...(spin ? ["spin" as const] : []), ...(model ? ["model" as const] : [])];
  const active = modes.includes(mode) ? mode : "photos";
  const fail = (m: Media) => setBroken((b) => [...b, m.urls[0]]);

  useEffect(() => {
    const el = dialog.current;
    if (full && el && !el.open) el.showModal();
  }, [full]);

  const stage = (expanded: boolean) => (
    <Stage
      key={`${active}-${expanded}`} mode={active} expanded={expanded} images={images} shot={Math.min(shot, images.length - 1)} onShot={setShot}
      spin={spin} model={model} color={color} name={name} onFail={fail} onExpand={() => (expanded ? dialog.current?.close() : setFull(true))}
    />
  );

  return (
    <section aria-label={`${name} pictures`} className="grid gap-3">
      <div className="stage aspect-[4/5] rounded-[2rem] sm:aspect-square" style={{ "--tone": color.hex } as React.CSSProperties}>
        {!full && stage(false)}
        {modes.length > 1 && (
          <div role="group" aria-label="Viewing mode" className="glass absolute top-3 left-3 flex rounded-full p-1">
            {modes.map((m) => {
              const { icon: Icon, label } = MODES[m];
              return (
                <button key={m} type="button" aria-pressed={active === m} onClick={() => { if (m === "model" && !canUse3D()) { if (model) fail(model); return; } setMode(m); }}
                  className={clsx("flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors", active === m ? "bg-ink text-bg" : "hover:bg-ink/10")}>
                  <Icon className="size-4 max-sm:hidden" aria-hidden />{label}
                </button>
              );
            })}
          </div>
        )}
        {media.some((m) => m.isDemo) && <span className="absolute right-4 bottom-4 hidden text-xs font-medium text-ink sm:block">Demo render</span>}
      </div>
      {active === "photos" && images.length > 1 && (
        <ul className="scroller flex gap-2 pb-1">
          {images.map((m, i) => (
            <li key={m.id}>
              <button type="button" aria-label={`Show ${(VIEW_LABEL[m.view] ?? m.view).toLowerCase()} picture`} aria-pressed={i === shot} onClick={() => setShot(i)}
                className={clsx("grid w-20 gap-1 rounded-2xl border-2 bg-panel p-1.5 pb-1 text-xs font-medium transition-colors", i === shot ? "border-ink" : "border-transparent hover:border-field")}>
                <Image src={m.urls[0]} alt="" width={72} height={72} className="aspect-square w-full object-contain" />
                {VIEW_LABEL[m.view] ?? titleCase(m.view)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-ink-2 sm:hidden">{media.some((m) => m.isDemo) && "Demo render. "}</p>

      <dialog ref={dialog} aria-label={`${name}, full screen`} onClose={() => setFull(false)} className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent">
        {full && <div className="stage size-full" style={{ "--tone": color.hex } as React.CSSProperties}>{stage(true)}</div>}
      </dialog>
    </section>
  );
}

function Stage({ mode, expanded, images, shot, onShot, spin, model, color, name, onFail, onExpand }: {
  mode: Mode; expanded: boolean; images: Media[]; shot: number; onShot: (i: number) => void; spin?: Media; model?: Media;
  color: { name: string; hex: string }; name: string; onFail: (m: Media) => void; onExpand: () => void;
}) {
  const control = useRef<CanvasHandle>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const image = images[shot];
  const photo = mode === "photos";
  const step = (d: number) => { onShot((shot + d + images.length) % images.length); setZoom(1); setPan({ x: 0, y: 0 }); };
  const zoomBy = (f: number) => {
    if (!photo) { control.current?.zoom(f); return; }
    const next = Math.min(4, Math.max(1, zoom * f));
    setZoom(next);
    if (next === 1) setPan({ x: 0, y: 0 });
  };
  const buttons: ViewName[] = ["front", "back", "side", "camera"];

  return (
    <div className="absolute inset-0" onKeyDown={(e) => { if (photo && e.key === "ArrowLeft") step(-1); if (photo && e.key === "ArrowRight") step(1); }}>
      <div className={clsx("absolute inset-x-0 top-14", photo ? "bottom-0" : "bottom-28")}>
        {photo && image && (
          <div
            className={clsx("relative size-full overflow-hidden", zoom > 1 ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y")}
            onDoubleClick={() => zoomBy(zoom > 1 ? 0.01 : 2)}
            onPointerDown={(e) => { if (zoom > 1) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; } }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const limit = (size: number) => (size * (zoom - 1)) / 2;
              const clamp = (v: number, size: number) => Math.max(-limit(size), Math.min(limit(size), v));
              setPan({ x: clamp(d.px + e.clientX - d.x, e.currentTarget.clientWidth), y: clamp(d.py + e.clientY - d.y, e.currentTarget.clientHeight) });
            }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          >
            <Image key={image.urls[0]} src={image.urls[0]} alt={image.alt || `${name} in ${color.name}`} fill priority={!expanded} draggable={false}
              sizes={expanded ? "100vw" : "(min-width: 1024px) 52vw, 100vw"}
              className={clsx("fade-up object-contain", image.view !== "camera" && "phone-shadow")}
              style={{ scale: String(zoom), translate: `${pan.x}px ${pan.y}px`, transition: "scale 250ms var(--ease-out-soft)" }} />
          </div>
        )}
        {photo && !image && <p className="grid size-full place-items-center font-medium">Pictures are on the way.</p>}
        {mode === "spin" && spin && <SpinViewer key={spin.urls[0]} ref={control} frames={spin.urls} label={spin.alt || `${name} in ${color.name}, 360° view`} wheelZoom={expanded} onError={() => onFail(spin)} />}
        {mode === "model" && model && (
          <>
            <ModelCanvas ref={control} url={model.urls[0]} color={color.hex} label={`${name} in ${color.name}, 3D model`} wheelZoom={expanded} onReady={() => setReady(true)} onError={() => onFail(model)} />
            {!ready && <p role="status" className="absolute inset-0 grid place-items-center font-medium">Loading 3D model…</p>}
          </>
        )}
      </div>

      <div className={clsx("glass absolute top-3 right-3 flex rounded-full", !expanded && "max-sm:flex-col")}>
        <button type="button" className="icon-btn" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.35)}><Minus /></button>
        <button type="button" className="icon-btn" aria-label="Zoom in" onClick={() => zoomBy(1.35)}><Plus /></button>
        <button type="button" className="icon-btn" aria-label={expanded ? "Close full screen" : "View full screen"} onClick={onExpand}>{expanded ? <X /> : <Expand />}</button>
      </div>

      {!photo && (
        <div className="absolute inset-x-0 bottom-3 grid justify-items-center gap-1 px-3">
          <p className="text-sm font-medium">Drag to rotate</p>
          <div className="glass flex items-center rounded-full p-0.5">
            <button type="button" className="icon-btn" aria-label="Rotate left" onClick={() => control.current?.rotate(-0.35)}><RotateCcw /></button>
            {buttons.map((v) => <button key={v} type="button" onClick={() => control.current?.view(v)} className="min-h-11 rounded-full px-2.5 text-sm font-semibold hover:bg-ink/10 sm:px-3.5">{titleCase(v)}</button>)}
            <button type="button" className="icon-btn" aria-label="Rotate right" onClick={() => control.current?.rotate(0.35)}><RotateCw /></button>
          </div>
        </div>
      )}
      {photo && expanded && images.length > 1 && (
        <div className="glass absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center rounded-full">
          <button type="button" className="icon-btn" aria-label="Previous picture" onClick={() => step(-1)}><RotateCcw /></button>
          <span className="px-2 text-sm font-semibold">{shot + 1} of {images.length}</span>
          <button type="button" className="icon-btn" aria-label="Next picture" onClick={() => step(1)}><RotateCw /></button>
        </div>
      )}
    </div>
  );
}
