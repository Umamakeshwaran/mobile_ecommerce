"use client";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { FormError, Modal, Select, TextArea, TextField } from "../ui";
import { DeleteButton, ImageField, useAction } from "./actions";

type Banner = { id: number; placement: "hero" | "promo"; eyebrow: string; title: string; subtitle: string; ctaLabel: string; ctaHref: string; imageUrl: string | null; productId: number | null; sort: number; active: boolean };
type Draft = Omit<Banner, "id"> & { id?: number };
type Phone = { id: number; name: string; slug: string; image: string | null };
const body = (d: Draft) => ({ placement: d.placement, eyebrow: d.eyebrow, title: d.title, subtitle: d.subtitle, ctaLabel: d.ctaLabel, ctaHref: d.ctaHref, imageUrl: d.imageUrl, productId: d.productId, sort: d.sort, active: d.active });

export function BannerManager({ banners, phones }: { banners: Banner[]; phones: Phone[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const { run, busy, error, fields, clear } = useAction();
  const set = (change: Partial<Draft>) => setDraft((d) => d && { ...d, ...change });
  const save = async () => { if (draft && (await run(() => api(draft.id ? `/api/admin/banners/${draft.id}` : "/api/admin/banners", draft.id ? "PUT" : "POST", body(draft)), "Banner saved"))) setDraft(null); };
  const open = (d: Draft) => { clear(); setDraft(d); };
  return (
    <>
      <button type="button" className="btn btn-primary mb-5" onClick={() => open({ placement: "hero", eyebrow: "", title: "", subtitle: "", ctaLabel: "Shop now", ctaHref: "/phones", imageUrl: null, productId: null, sort: banners.length, active: true })}><Plus aria-hidden />Add banner</button>
      {(["hero", "promo"] as const).map((place) => (
        <section key={place} className="mb-8" aria-labelledby={place}>
          <h2 id={place} className="text-2xl">{place === "hero" ? "Top of the homepage" : "Promotion tiles"}</h2>
          <p className="mt-1 mb-3 text-ink-2">{place === "hero" ? "Customers can switch between these. Phones with a 3D model can be rotated." : "The first two active tiles are shown."}</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {banners.filter((b) => b.placement === place).map((b) => {
              const phone = phones.find((p) => p.id === b.productId);
              const image = b.imageUrl ?? phone?.image;
              return (
                <li key={b.id} className="card grid grid-cols-[7rem_1fr] gap-4 p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-panel-2">{image && <img src={image} alt="" className="size-full object-contain" />}</div>
                  <div className="flex min-w-0 flex-col">
                    <p className="text-sm text-ink-2">{b.eyebrow}</p><h3 className="text-lg">{b.title}</h3><p className="truncate text-sm text-ink-2">{phone?.name ?? b.ctaHref}</p>
                    <div className="mt-auto flex items-center pt-2">
                      <label className="mr-auto flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={b.active} disabled={busy} aria-label={`Show ${b.title}`} onChange={(e) => run(() => api(`/api/admin/banners/${b.id}`, "PUT", { ...body(b), active: e.target.checked }), e.target.checked ? "Banner is showing" : "Banner hidden")} />Show</label>
                      <button type="button" className="icon-btn" aria-label={`Edit ${b.title}`} onClick={() => open(b)}><Pencil /></button>
                      <DeleteButton compact url={`/api/admin/banners/${b.id}`} name={`“${b.title}”`} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {!banners.some((b) => b.placement === place) && <p className="card p-5 text-ink-2">None yet.</p>}
        </section>
      ))}
      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? "Edit banner" : "Add banner"}>
        {draft && (
          <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Select label="Where it shows" value={draft.placement} onChange={(e) => set({ placement: e.target.value as Draft["placement"] })}><option value="hero">Top of the homepage</option><option value="promo">Promotion tile</option></Select>
            <TextField label="Headline" value={draft.title} error={fields.title} required maxLength={80} onChange={(e) => set({ title: e.target.value })} />
            <TextField label="Small text above" optional value={draft.eyebrow} error={fields.eyebrow} maxLength={40} onChange={(e) => set({ eyebrow: e.target.value })} />
            <TextArea label="Supporting text" optional value={draft.subtitle} error={fields.subtitle} maxLength={200} onChange={(e) => set({ subtitle: e.target.value })} />
            <Select label="Phone to show" value={draft.productId ?? ""} error={fields.productId} onChange={(e) => { const phone = phones.find((p) => p.id === Number(e.target.value)); set({ productId: phone?.id ?? null, ...(phone ? { ctaHref: `/phones/${phone.slug}` } : {}) }); }}><option value="">No phone, use an image</option>{phones.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <ImageField label="Banner image" value={draft.imageUrl} purpose="banner" error={fields.imageUrl} hint="Optional. Replaces the phone picture." onChange={(imageUrl) => set({ imageUrl })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Button text" value={draft.ctaLabel} error={fields.ctaLabel} maxLength={30} onChange={(e) => set({ ctaLabel: e.target.value })} />
              <TextField label="Button link" value={draft.ctaHref} error={fields.ctaHref} onChange={(e) => set({ ctaHref: e.target.value })} />
            </div>
            <TextField label="Display order" type="number" min={0} value={draft.sort} error={fields.sort} onChange={(e) => set({ sort: Number(e.target.value) })} />
            <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} />Show on the homepage</label>
            <FormError>{error && !Object.keys(fields).length ? error.message : null}</FormError>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save banner"}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
