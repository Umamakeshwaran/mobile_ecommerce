"use client";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { plural, slugify } from "@/lib/format";
import { FormError, Modal, TextArea, TextField } from "../ui";
import { DeleteButton, ImageField, useAction } from "./actions";

type Entity = { id: number; name: string; slug: string; description: string; sort: number; logoUrl?: string | null; products: number };
type Draft = Omit<Entity, "id" | "products"> & { id?: number };

/** Shared list and form for phone brands and categories. */
export function EntityManager({ items, endpoint, noun, withLogo }: { items: Entity[]; endpoint: string; noun: string; withLogo?: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [autoSlug, setAutoSlug] = useState(true);
  const { run, busy, error, fields, clear } = useAction();
  const open = (d: Draft) => { clear(); setAutoSlug(!d.id); setDraft(d); };
  const save = async () => {
    if (!draft) return;
    const body = { name: draft.name, slug: draft.slug, description: draft.description, sort: draft.sort, ...(withLogo ? { logoUrl: draft.logoUrl ?? null } : {}) };
    if (await run(() => api(draft.id ? `${endpoint}/${draft.id}` : endpoint, draft.id ? "PUT" : "POST", body), `${draft.name} saved`)) setDraft(null);
  };
  return (
    <>
      <button type="button" className="btn btn-primary mb-4" onClick={() => open({ name: "", slug: "", description: "", sort: items.length, logoUrl: null })}><Plus aria-hidden />Add {noun}</button>
      <div className="card scroller relative">
        <table className="table">
          <thead><tr><th>Name</th><th>Description</th><th>Phones</th><th>Order</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <td className="font-semibold whitespace-nowrap">{i.logoUrl && <img src={i.logoUrl} alt="" className="mr-2 inline h-6 w-auto max-w-16 object-contain" />}{i.name}</td>
                <td className="min-w-56 text-ink-2">{i.description}</td><td className="tabular-nums">{i.products}</td><td className="tabular-nums">{i.sort}</td>
                <td><div className="flex justify-end"><button type="button" className="icon-btn" aria-label={`Edit ${i.name}`} onClick={() => open(i)}><Pencil /></button>
                  <DeleteButton compact url={`${endpoint}/${i.id}`} name={i.name} detail={i.products && withLogo ? `${plural(i.products, "phone")} still use this brand. Move or delete them first.` : i.products ? `${plural(i.products, "phone")} will stay in the shop without a category.` : undefined} /></div></td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={5} className="text-ink-2">Nothing here yet. Add your first {noun}.</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? `Edit ${noun}` : `Add ${noun}`}>
        {draft && (
          <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <TextField label="Name" value={draft.name} error={fields.name} required onChange={(e) => setDraft({ ...draft, name: e.target.value, ...(autoSlug ? { slug: slugify(e.target.value) } : {}) })} />
            <TextField label="Web address name" value={draft.slug} error={fields.slug} required hint="Used in links. Lowercase letters, numbers and hyphens." onChange={(e) => { setAutoSlug(false); setDraft({ ...draft, slug: e.target.value }); }} />
            <TextArea label="Description" optional value={draft.description} error={fields.description} maxLength={300} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            {withLogo && <ImageField label="Logo" value={draft.logoUrl ?? null} purpose="logo" error={fields.logoUrl} onChange={(logoUrl) => setDraft((d) => d && { ...d, logoUrl })} />}
            <TextField label="Display order" type="number" min={0} value={draft.sort} error={fields.sort} hint="Lower numbers come first." onChange={(e) => setDraft({ ...draft, sort: Number(e.target.value) })} />
            <FormError>{error && !Object.keys(fields).length ? error.message : null}</FormError>
            <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving…" : `Save ${noun}`}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
