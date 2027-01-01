"use client";
import { CircleCheck, Heart, LayoutDashboard, Phone, ShoppingCart, TriangleAlert } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { brandVars, type Brand } from "@/lib/brand";
import { api } from "@/lib/client-api";
import { contrast, isHex } from "@/lib/color";
import { money } from "@/lib/format";
import { BrandMark } from "../brand-mark";
import { Modal, TextArea, TextField } from "../ui";
import { ImageField, useAction } from "./actions";

const PRESETS = [["#2438D6", "#C2410C"], ["#0B6B57", "#B4540A"], ["#8C1D40", "#1F5673"], ["#14161A", "#B42318"], ["#F2B705", "#14161A"]];

function ColorField({ label, value, onChange, error, hint }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint: string }) {
  const id = useId();
  const valid = isHex(value);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label} picker`} value={valid ? value : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())} className="input !w-14 shrink-0 !p-1" />
        <input id={id} type="text" value={value} maxLength={7} spellCheck={false} aria-invalid={!valid || undefined} aria-describedby={`${id}-hint`} onChange={(e) => { const v = e.target.value.trim(); onChange(v && !v.startsWith("#") ? `#${v}` : v); }} className="input uppercase tabular-nums" />
      </div>
      <p id={`${id}-hint`} className={valid && !error ? "text-sm text-ink-2" : "text-sm font-medium text-bad"}>{error ?? (valid ? hint : "Use a 6-digit HEX colour such as #2438D6")}</p>
    </div>
  );
}

export function BrandSettings({ saved }: { saved: Brand }) {
  const [b, setB] = useState(saved);
  const [dark, setDark] = useState(false);
  const [asking, setAsking] = useState(false);
  const { run, busy, fields } = useAction();
  const set = (change: Partial<Brand>) => setB((d) => ({ ...d, ...change }));
  const dirty = JSON.stringify(b) !== JSON.stringify(saved);
  // While a HEX code is half typed, the preview keeps the last saved colour.
  const shown = { ...b, primary: isHex(b.primary) ? b.primary : saved.primary, secondary: isHex(b.secondary) ? b.secondary : saved.secondary };
  const save = () => run(() => api("/api/admin/brand", "PUT", b), "Brand saved. It's live across the shop and admin.");
  const reset = async () => { const fresh = await run(() => api<Brand>("/api/admin/brand", "DELETE"), "Brand reset to the defaults"); if (fresh) { setB(fresh); setAsking(false); } };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.1fr]">
      <form noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="identity">
          <h2 id="identity" className="text-2xl">Identity</h2>
          <TextField label="Company name" value={b.companyName} required maxLength={40} error={fields.companyName} onChange={(e) => set({ companyName: e.target.value })} />
          <TextArea label="Brand tagline" value={b.tagline} required maxLength={140} error={fields.tagline} hint="Shown large on the homepage and in the footer." onChange={(e) => set({ tagline: e.target.value })} />
          <ImageField label="Brand logo" value={b.logoUrl} purpose="logo" error={fields.logoUrl} hint="PNG or SVG with a transparent background works best. Without one, the company name is shown." onChange={(logoUrl) => set({ logoUrl })} />
          <ImageField label="Favicon" value={b.faviconUrl} purpose="favicon" error={fields.faviconUrl} hint="The browser tab icon. Use a square image." onChange={(faviconUrl) => set({ faviconUrl })} />
        </section>
        <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="colours">
          <h2 id="colours" className="text-2xl">Colours</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField label="Primary colour" value={b.primary} error={fields.primary} hint="Buttons, links, selected items" onChange={(primary) => set({ primary })} />
            <ColorField label="Secondary colour" value={b.secondary} error={fields.secondary} hint="Discounts, counters, saved items" onChange={(secondary) => set({ secondary })} />
          </div>
          <div role="group" aria-label="Suggested colour pairs" className="flex flex-wrap gap-2">
            {PRESETS.map(([primary, secondary]) => (
              <button key={primary} type="button" aria-label={`Use ${primary} with ${secondary}`} onClick={() => set({ primary, secondary })} className="flex h-11 w-16 overflow-hidden rounded-full border-2 border-panel shadow-[0_0_0_1px_var(--field)]"><span className="h-full flex-[2]" style={{ background: primary }} /><span className="h-full flex-1" style={{ background: secondary }} /></button>
            ))}
          </div>
          <ContrastReport primary={shown.primary} secondary={shown.secondary} />
        </section>
        <section className="card grid gap-4 p-5 sm:p-7" aria-labelledby="contact">
          <h2 id="contact" className="text-2xl">Contact details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone number" type="tel" value={b.phone} required error={fields.phone} onChange={(e) => set({ phone: e.target.value })} />
            <TextField label="WhatsApp number" type="tel" value={b.whatsapp} required error={fields.whatsapp} hint="Include the country code." onChange={(e) => set({ whatsapp: e.target.value })} />
          </div>
          <TextField label="Email" type="email" value={b.email} required error={fields.email} onChange={(e) => set({ email: e.target.value })} />
          <TextField label="Shop address" optional value={b.address} error={fields.address} onChange={(e) => set({ address: e.target.value })} />
          <TextField label="Opening hours" optional value={b.hours} error={fields.hours} onChange={(e) => set({ hours: e.target.value })} />
        </section>
        <div className="glass sticky bottom-2 z-20 flex flex-wrap items-center justify-end gap-2 rounded-3xl p-2 shadow-card">
          <p role="status" className="mr-auto pl-3 text-sm font-medium">{dirty ? "Unsaved changes" : "All changes saved"}</p>
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setAsking(true)}>Reset to Default</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !dirty}>{busy ? "Saving…" : "Save Changes"}</button>
        </div>
      </form>

      <section aria-labelledby="preview" className="xl:sticky xl:top-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="preview" className="text-2xl">Live preview</h2>
          <div role="group" aria-label="Preview theme" className="flex rounded-full bg-panel p-1">{[false, true].map((d) => <button key={String(d)} type="button" aria-pressed={dark === d} onClick={() => setDark(d)} className={`min-h-9 rounded-full px-4 text-sm font-semibold ${dark === d ? "bg-ink text-bg" : ""}`}>{d ? "Dark" : "Light"}</button>)}</div>
        </div>
        <Preview brand={shown} dark={dark} />
        <p className="mt-3 text-sm text-ink-2">Nothing changes for customers until you save.</p>
      </section>
      <Modal open={asking} onClose={() => setAsking(false)} title="Reset the brand?">
        <p>The name, logo, favicon, colours, tagline and contact details go back to the original demo values straight away.</p>
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>Keep my brand</button><button type="button" className="btn btn-danger" disabled={busy} onClick={reset}>Reset brand</button></div>
      </Modal>
    </div>
  );
}

function ContrastReport({ primary, secondary }: { primary: string; secondary: string }) {
  const { light, dark } = brandVars({ primary, secondary });
  const adjusted = ([["Primary", primary, light["--brand-text"], dark["--brand-text"]], ["Secondary", secondary, light["--accent-text"], dark["--accent-text"]]] as const)
    .flatMap(([name, c, l, d]) => [...(l.toLowerCase() !== c.toLowerCase() ? [`${name} text is darkened on light backgrounds.`] : []), ...(d.toLowerCase() !== c.toLowerCase() ? [`${name} text is lightened in dark mode.`] : [])]);
  return (
    <div className="grid gap-1.5 rounded-xl bg-panel-2 p-4 text-sm" data-testid="contrast">
      <p className="flex gap-2 font-semibold"><CircleCheck className="size-5 shrink-0 text-good" aria-hidden />Button text contrast is {contrast(primary, light["--on-brand"]).toFixed(1)}:1 (4.5:1 needed)</p>
      {adjusted.length > 0 && <p className="flex gap-2"><TriangleAlert className="size-5 shrink-0 text-warn" aria-hidden /><span>To stay readable: {adjusted.join(" ")} Button fills keep your exact colour.</span></p>}
    </div>
  );
}

function Preview({ brand, dark }: { brand: Brand; dark: boolean }) {
  const vars = brandVars(brand)[dark ? "dark" : "light"];
  return (
    <div data-theme={dark ? "dark" : "light"} data-testid="brand-preview" style={vars as CSSProperties} className="grid gap-4 overflow-hidden rounded-3xl border border-line bg-bg p-4 text-ink">
      <div className="flex w-fit max-w-full items-center gap-2 rounded-t-xl bg-panel px-3 py-2 text-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {brand.faviconUrl ? <img src={brand.faviconUrl} alt="" className="size-4" /> : <span className="h-4 w-3 rounded-[3px] bg-brand" />}<span className="truncate">{brand.companyName || "Company name"}</span>
      </div>
      <div className="-mt-4 flex items-center gap-4 rounded-full bg-panel py-2 pr-2 pl-5"><div className="mr-auto min-w-0"><BrandMark brand={{ companyName: brand.companyName || "Company name", logoUrl: brand.logoUrl }} /></div><span className="hidden sm:inline">Phones</span><span className="relative mr-2"><ShoppingCart className="size-5" aria-hidden /><span className="absolute -top-2 -right-2 grid size-4 place-items-center rounded-full bg-accent text-[0.625rem] font-bold text-on-accent">2</span></span></div>
      <p className="px-2 py-3 text-3xl leading-tight font-semibold tracking-tight">{brand.tagline || "Your tagline"}</p>
      <div className="flex flex-wrap items-center gap-2 px-2"><span className="btn btn-primary">Order now</span><span className="btn btn-quiet"><Phone aria-hidden />{brand.phone}</span><span className="link">See all phones</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4"><div className="flex justify-between"><p className="font-semibold">Sample phone</p><Heart className="size-5 text-accent-text" fill="currentColor" aria-hidden /></div><p className="mt-6 text-xl font-semibold">{money(24999)} <span className="text-sm text-accent-text">14% off</span></p></div>
        <div className="card p-3"><p className="mb-2 px-2 text-sm text-ink-2">Admin dashboard</p><p className="flex items-center gap-2 rounded-xl bg-brand px-3 py-2 font-medium text-on-brand"><LayoutDashboard className="size-5" aria-hidden />Overview</p><p className="flex items-center gap-2 px-3 py-2 font-medium"><ShoppingCart className="size-5" aria-hidden />Orders</p></div>
      </div>
      <p className="px-2 text-sm text-ink-2">{[brand.address, brand.email, `WhatsApp ${brand.whatsapp}`].filter(Boolean).join(" · ")}</p>
    </div>
  );
}
