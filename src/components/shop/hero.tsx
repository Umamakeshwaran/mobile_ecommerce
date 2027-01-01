"use client";
import clsx from "clsx";
import { ArrowRight, Rotate3d } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { HomeBanner } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { canUse3D } from "./model-canvas";
import { Swatches } from "./swatches";

const ModelCanvas = dynamic(() => import("./model-canvas"), { ssr: false });
type ModelState = "idle" | "loading" | "ready" | "failed";

export function Hero({ banners }: { banners: HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [model, setModel] = useState<Record<number, ModelState>>({});
  const banner = banners[index];
  const color = banner.colors.find((c) => c.name === picked[banner.id]) ?? banner.colors[0];
  const state = model[banner.id] ?? "idle";
  const poster = banner.imageUrl ?? color?.image;
  const load3D = (id: number) => setModel((m) => ({ ...m, [id]: canUse3D() ? "loading" : "failed" }));

  // The picture paints first. 3D follows by itself only on large screens with a good
  // connection; everyone else starts it with the button.
  const auto = Boolean(banner.modelUrl && !banner.imageUrl);
  useEffect(() => {
    const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!auto || !matchMedia("(min-width: 1024px)").matches || network?.saveData || /2g|3g/.test(network?.effectiveType ?? "")) return;
    const id = banner.id;
    const timer = setTimeout(() => setModel((m) => (m[id] ? m : { ...m, [id]: canUse3D() ? "loading" : "failed" })), 1400);
    return () => clearTimeout(timer);
  }, [auto, banner.id]);

  return (
    <section aria-label="Featured phones" className="stage rounded-[2rem] sm:rounded-[2.75rem]" style={{ "--tone": color?.hex ?? "#8a93a1" } as React.CSSProperties}>
      <div className="grid grid-cols-[minmax(0,1fr)] lg:min-h-[min(44rem,calc(100dvh-8rem))] lg:grid-cols-[1.05fr_1fr]">
        <div key={banner.id} className="relative z-10 flex flex-col justify-center gap-5 px-6 pt-9 sm:px-12 lg:py-14 lg:pr-0">
          {banner.eyebrow && <p className="fade-up font-semibold">{banner.eyebrow}</p>}
          <h1 aria-label={banner.title} className="kinetic text-[clamp(2.75rem,7.2vw,6.25rem)] leading-[0.98] tracking-[-0.045em]">
            {banner.title.split(" ").map((word, i) => <span key={i} aria-hidden style={{ "--i": i } as React.CSSProperties}><span>{word}&nbsp;</span></span>)}
          </h1>
          <p className="fade-up max-w-md text-lg" style={{ "--delay": "260ms" } as React.CSSProperties}>{banner.subtitle}</p>
          <div className="fade-up flex flex-wrap items-center gap-x-5 gap-y-3" style={{ "--delay": "340ms" } as React.CSSProperties}>
            <Link href={banner.ctaHref} className="btn btn-primary min-h-13 px-7 text-lg">{banner.ctaLabel}<ArrowRight aria-hidden /></Link>
            {banner.fromPrice && <p className="font-medium">From {money(banner.fromPrice)}</p>}
          </div>
        </div>

        <div className="relative h-[24rem] sm:h-[32rem] lg:h-auto">
          {poster && state !== "ready" && (
            <Image key={poster} src={poster} alt={banner.productName ? `${banner.productName}${color ? ` in ${color.name}` : ""}` : ""} fill priority sizes="(min-width: 1024px) 50vw, 100vw"
              className={clsx("fade-up", banner.imageUrl ? "object-cover" : "phone-shadow object-contain p-4")} />
          )}
          {auto && (state === "loading" || state === "ready") && (
            <div className={clsx("absolute inset-0 transition-opacity duration-500", state === "ready" ? "opacity-100" : "opacity-0")}>
              <ModelCanvas key={banner.id} url={banner.modelUrl!} color={color.hex} label={`${banner.productName} 3D model`} autoRotate
                onReady={() => setModel((m) => ({ ...m, [banner.id]: "ready" }))} onError={() => setModel((m) => ({ ...m, [banner.id]: "failed" }))} />
            </div>
          )}
          {auto && state !== "ready" && state !== "failed" && (
            <button type="button" onClick={() => load3D(banner.id)} disabled={state === "loading"} className="btn btn-sm glass absolute top-4 right-5 !text-ink"><Rotate3d aria-hidden />{state === "loading" ? "Loading 3D…" : "View in 3D"}</button>
          )}
          {state === "ready" && <p className="pointer-events-none absolute top-5 right-7 text-sm font-medium">Drag to turn</p>}
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 pb-7 sm:px-10">
        {banners.length > 1 ? (
          <div role="group" aria-label="Choose a featured phone" className="glass flex max-w-full overflow-x-auto rounded-full p-1">
            {banners.map((b, i) => (
              <button key={b.id} type="button" aria-pressed={i === index} onClick={() => setIndex(i)} className={clsx("min-h-10 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors", i === index ? "bg-ink text-bg" : "hover:bg-ink/10")}>{b.productName || b.title}</button>
            ))}
          </div>
        ) : <span />}
        {color && !banner.imageUrl && (
          <div className="glass flex items-center rounded-full pr-1 pl-4">
            <span className="mr-2 text-sm font-semibold" aria-live="polite">{color.name}</span>
            <Swatches colors={banner.colors} value={color.name} onChange={(c) => setPicked((p) => ({ ...p, [banner.id]: c }))} label="Phone colour" />
          </div>
        )}
      </div>
      {banner.isDemo && <span className="absolute right-8 bottom-1.5 text-xs font-medium">Demo renders</span>}
    </section>
  );
}
