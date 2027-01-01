"use client";
import { ArrowDown, ArrowUp, Box, Copy, Plus, Rotate3d, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/client-api";
import { titleCase, VIEWS } from "@/lib/constants";
import { discount, slugify } from "@/lib/format";
import type { ProductInput } from "@/lib/product-input";
import { toast } from "../toast";
import { FormError, Select, TextArea, TextField } from "../ui";
import { DeleteButton, upload, useAction } from "./actions";

type Option = { id: number; name: string };
type Variant = ProductInput["variants"][number] & { key: string };
type MediaItem = ProductInput["media"][number] & { key: string };
type Draft = Omit<ProductInput, "variants" | "media"> & { variants: Variant[]; media: MediaItem[] };

let counter = 0;
const key = () => `k${counter++}`;
const num = (v: string) => (v === "" ? NaN : Number(v));
const show = (n: number) => (Number.isNaN(n) ? "" : n);
const blank = (): Variant => ({ key: key(), sku: "", colorName: "", colorHex: "#3b3f46", ramGb: 8, storageGb: 128, price: NaN, mrp: NaN, stock: 0 });

export const emptyProduct: ProductInput = {
  name: "", slug: "", brandId: 0, categoryId: null, tagline: "", description: "", warranty: "1 year manufacturer warranty", deliveryInfo: "Dispatched within 24 hours of confirmation.",
  highlights: [], status: "draft", featured: false, variants: [], media: [],
  specs: ["Display", "Performance", "Camera", "Battery", "Body"].map((group) => ({ group, items: [] })),
};

export function ProductEditor({ id, initial, brands, categories }: { id: number | null; initial: ProductInput; brands: Option[]; categories: Option[] }) {
  const router = useRouter();
  const [p, setP] = useState<Draft>(() => ({ ...initial, variants: (initial.variants.length ? initial.variants : [blank()]).map((v) => ({ ...v, key: key() })), media: initial.media.map((m) => ({ ...m, key: key() })) }));
  const [autoSlug, setAutoSlug] = useState(!id);
  const [dirty, setDirty] = useState(false);
  const { run, busy, error, fields, edited } = useAction();
  const set = (change: Partial<Draft>) => { setP((d) => ({ ...d, ...change })); setDirty(true); edited(...Object.keys(change)); };
  const setVariant = (k: string, change: Partial<Variant>) => {
    set({ variants: p.variants.map((v) => (v.key === k ? { ...v, ...change } : v)) });
    const i = p.variants.findIndex((v) => v.key === k);
    edited(...Object.keys(change).map((f) => `variants.${i}.${f}`));
  };
  const colors = [...new Map(p.variants.filter((v) => v.colorName.trim()).map((v) => [v.colorName.trim(), v.colorHex])).entries()];

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save(status = p.status) {
    const strip = <T extends { key: string }>(list: T[]) => list.map((item) => ({ ...item, key: undefined }));
    const body = { ...p, status, highlights: p.highlights.map((h) => h.trim()).filter(Boolean), specs: p.specs.filter((g) => g.items.length), variants: strip(p.variants), media: strip(p.media) };
    const row = await run(() => api<{ id: number }>(id ? `/api/admin/products/${id}` : "/api/admin/products", id ? "PUT" : "POST", body), status === "published" ? `${p.name} is live in the shop` : `${p.name} saved as a draft`);
    if (!row) return;
    setDirty(false);
    if (id) location.reload(); // picks up ids for options that were just created
    else router.push(`/admin/products/${row.id}`);
  }

  const fieldError = (path: string) => fields[path];
  const problems = Object.keys(fields).length;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }} className="grid gap-5 pb-24">
      <section aria-labelledby="basics" className="card grid gap-4 p-5 sm:p-7">
        <h2 id="basics" className="text-2xl">Basics</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Product name" value={p.name} required error={fieldError("name")} onChange={(e) => { const name = e.target.value; const brand = brands.find((b) => b.id === p.brandId)?.name ?? ""; set({ name, ...(autoSlug ? { slug: slugify(`${brand} ${name}`) } : {}) }); }} />
          <TextField label="Web address name" value={p.slug} required error={fieldError("slug")} hint={`Shown as /phones/${p.slug || "…"}`} onChange={(e) => { setAutoSlug(false); set({ slug: e.target.value }); }} />
          <Select label="Brand" value={p.brandId || ""} required error={fieldError("brandId")} onChange={(e) => { const brandId = Number(e.target.value); set({ brandId, ...(autoSlug ? { slug: slugify(`${brands.find((b) => b.id === brandId)?.name ?? ""} ${p.name}`) } : {}) }); }}><option value="" disabled>Choose a brand</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          <Select label="Category" optional value={p.categoryId ?? ""} onChange={(e) => set({ categoryId: Number(e.target.value) || null })}><option value="">No category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </div>
        <TextField label="Tagline" optional value={p.tagline} maxLength={160} error={fieldError("tagline")} onChange={(e) => set({ tagline: e.target.value })} />
        <TextArea label="Description" optional value={p.description} maxLength={4000} error={fieldError("description")} onChange={(e) => set({ description: e.target.value })} />
        <TextArea label="Highlights" optional value={p.highlights.join("\n")} hint="One per line, up to 10." error={fieldError("highlights")} onChange={(e) => set({ highlights: e.target.value.split("\n") })} />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Warranty" optional value={p.warranty} error={fieldError("warranty")} onChange={(e) => set({ warranty: e.target.value })} />
          <TextField label="Delivery information" optional value={p.deliveryInfo} error={fieldError("deliveryInfo")} onChange={(e) => set({ deliveryInfo: e.target.value })} />
        </div>
        <label className="flex min-h-11 w-fit items-center gap-3 font-semibold"><input type="checkbox" checked={p.featured} onChange={(e) => set({ featured: e.target.checked })} />Feature on the homepage</label>
      </section>

      <section aria-labelledby="options" className="card grid gap-4 p-5 sm:p-7">
        <div><h2 id="options" className="text-2xl">Colours, storage and prices</h2><p className="mt-1 text-ink-2">Each row is one option a customer can buy. The discount comes from the MRP and the selling price.</p></div>
        {fields.variants && <p className="font-medium text-bad">{fields.variants}</p>}
        <ul className="grid gap-3">
          {p.variants.map((v, i) => {
            const err = (f: string) => fields[`variants.${i}.${f}`];
            const off = discount(v.price, v.mrp);
            return (
              <li key={v.key} className="rounded-2xl border border-line p-4">
                <fieldset className="grid grid-cols-2 items-start gap-3 md:grid-cols-4 xl:grid-cols-[1.3fr_4rem_5rem_6rem_1fr_1fr_5.5rem_1.4fr]">
                  <legend className="sr-only">Option {i + 1}</legend>
                  <TextField label="Colour" value={v.colorName} error={err("colorName")} onChange={(e) => setVariant(v.key, { colorName: e.target.value })} />
                  <TextField label="Swatch" type="color" value={v.colorHex} error={err("colorHex")} onChange={(e) => set({ variants: p.variants.map((x) => (x.key === v.key || (v.colorName && x.colorName === v.colorName) ? { ...x, colorHex: e.target.value } : x)) })} />
                  <TextField label="RAM (GB)" type="number" min={1} value={show(v.ramGb)} error={err("ramGb")} onChange={(e) => setVariant(v.key, { ramGb: num(e.target.value) })} />
                  <TextField label="Storage (GB)" type="number" min={1} value={show(v.storageGb)} error={err("storageGb")} onChange={(e) => setVariant(v.key, { storageGb: num(e.target.value) })} />
                  <TextField label="MRP (₹)" type="number" min={1} value={show(v.mrp)} error={err("mrp")} onChange={(e) => setVariant(v.key, { mrp: num(e.target.value) })} />
                  <TextField label="Price (₹)" type="number" min={1} value={show(v.price)} error={err("price")} hint={off ? `${off}% off` : undefined} onChange={(e) => setVariant(v.key, { price: num(e.target.value) })} />
                  <TextField label="Stock" type="number" min={0} value={show(v.stock)} error={err("stock")} onChange={(e) => setVariant(v.key, { stock: num(e.target.value) })} />
                  <TextField label="SKU" value={v.sku} error={err("sku")} placeholder="Filled in for you" onFocus={() => { if (!v.sku && p.slug && v.colorName) setVariant(v.key, { sku: `${p.slug}-${slugify(v.colorName)}-${v.ramGb}-${v.storageGb}`.toUpperCase().slice(0, 60) }); }} onChange={(e) => setVariant(v.key, { sku: e.target.value })} />
                </fieldset>
                <div className="mt-2 flex justify-end gap-1">
                  <button type="button" className="btn btn-sm btn-quiet" onClick={() => { const at = p.variants.indexOf(v) + 1; set({ variants: [...p.variants.slice(0, at), { ...v, id: undefined, key: key(), sku: "" }, ...p.variants.slice(at)] }); }}><Copy aria-hidden />Duplicate</button>
                  <button type="button" className="btn btn-sm btn-quiet" aria-label={`Remove option ${i + 1}`} disabled={p.variants.length === 1} onClick={() => set({ variants: p.variants.filter((x) => x.key !== v.key) })}><Trash2 aria-hidden />Remove</button>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn btn-quiet w-fit" onClick={() => set({ variants: [...p.variants, blank()] })}><Plus aria-hidden />Add option</button>
      </section>

      <MediaManager media={p.media} colors={colors} name={p.name} onChange={(update) => { setP((d) => ({ ...d, media: update(d.media) })); setDirty(true); }} />

      <section aria-labelledby="specs" className="card grid gap-4 p-5 sm:p-7">
        <h2 id="specs" className="text-2xl">Specifications</h2>
        {p.specs.map((g, gi) => {
          const setGroup = (change: Partial<typeof g>) => set({ specs: p.specs.map((x, n) => (n === gi ? { ...x, ...change } : x)) });
          return (
            <fieldset key={gi} className="grid gap-3 border-t border-line pt-4">
              <legend className="sr-only">Group {g.group || gi + 1}</legend>
              <div className="flex items-end gap-2"><TextField className="max-w-xs flex-1" label="Group name" value={g.group} error={fields[`specs.${gi}.group`]} onChange={(e) => setGroup({ group: e.target.value })} /><button type="button" className="icon-btn" aria-label={`Remove group ${g.group}`} onClick={() => set({ specs: p.specs.filter((_, n) => n !== gi) })}><Trash2 /></button></div>
              {g.items.map((item, ii) => {
                const setItem = (change: Partial<typeof item>) => setGroup({ items: g.items.map((x, n) => (n === ii ? { ...x, ...change } : x)) });
                return (
                  <div key={ii} className="grid grid-cols-[1fr_1.5fr_auto] items-end gap-2">
                    <TextField label="Name" value={item.label} onChange={(e) => setItem({ label: e.target.value })} /><TextField label="Value" value={item.value} onChange={(e) => setItem({ value: e.target.value })} />
                    <button type="button" className="icon-btn" aria-label={`Remove ${item.label || "specification"}`} onClick={() => setGroup({ items: g.items.filter((_, n) => n !== ii) })}><Trash2 /></button>
                  </div>
                );
              })}
              <button type="button" className="btn btn-sm btn-quiet w-fit" onClick={() => setGroup({ items: [...g.items, { label: "", value: "" }] })}><Plus aria-hidden />Add to {g.group || "group"}</button>
            </fieldset>
          );
        })}
        {Object.entries(fields).find(([k]) => k.startsWith("specs.")) && <p className="font-medium text-bad">{Object.entries(fields).find(([k]) => k.startsWith("specs."))![1]}</p>}
        <button type="button" className="btn btn-quiet w-fit" onClick={() => set({ specs: [...p.specs, { group: "", items: [] }] })}><Plus aria-hidden />Add group</button>
      </section>

      <FormError>{error ? (problems ? `${error.message}. Check the highlighted fields.` : error.message) : null}</FormError>

      <div className="glass fixed inset-x-2 bottom-2 z-30 flex flex-wrap items-center gap-2 rounded-3xl p-2 shadow-card lg:left-[17.5rem] lg:px-4">
        <p role="status" className="mr-auto pl-2 text-sm font-medium">{dirty ? "Unsaved changes" : p.status === "published" ? "Live in the shop" : "Draft"}</p>
        {id && <Link href={`/phones/${initial.slug}`} target="_blank" className="btn btn-quiet">{p.status === "published" ? "View" : "Preview"}</Link>}
        {id && <DeleteButton url={`/api/admin/products/${id}`} name={p.name || "this product"} detail="The phone, its options and its pictures leave the shop. Past orders keep their details. This can't be undone." onDone={() => router.push("/admin/products")} />}
        {p.status === "published"
          ? <><button type="button" className="btn btn-quiet" disabled={busy} onClick={() => save("draft")}>Unpublish</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></>
          : <><button type="submit" className="btn btn-quiet" disabled={busy}>{busy ? "Saving…" : "Save draft"}</button><button type="button" className="btn btn-primary" disabled={busy} onClick={() => save("published")}>Publish</button></>}
      </div>
    </form>
  );
}

function MediaManager({ media, colors, name, onChange }: { media: MediaItem[]; colors: [string, string][]; name: string; onChange: (update: (m: MediaItem[]) => MediaItem[]) => void }) {
  const [target, setTarget] = useState("");
  const [progress, setProgress] = useState("");
  const ids = { image: useId(), spin: useId(), model: useId() };
  const color = colors.some(([c]) => c === target) ? target : "";

  async function addFiles(kind: MediaItem["kind"], input: HTMLInputElement) {
    // Numbered frames (frame-1 … frame-36) must sort numerically, not alphabetically.
    const files = [...(input.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    input.value = "";
    if (!files.length) return;
    if (kind === "spin" && files.length < 8) { toast("A 360° sequence needs at least 8 pictures, taken at even steps around the phone.", { tone: "bad" }); return; }
    try {
      const urls: string[] = [];
      for (const [i, file] of files.entries()) { setProgress(`Uploading ${i + 1} of ${files.length}`); urls.push(await upload(file, kind === "image" ? "product" : kind === "spin" ? "frame" : "model")); }
      const base = { colorName: color || null, kind, isDemo: false, view: "other" as const, alt: "" };
      const added: MediaItem[] = kind === "image" ? urls.map((u) => ({ ...base, key: key(), urls: [u] })) : [{ ...base, key: key(), urls }];
      // One sequence or model per colour: the new one replaces the old.
      onChange((m) => [...m.filter((x) => kind === "image" || x.kind !== kind || x.colorName !== base.colorName), ...added]);
      toast(kind === "image" ? "Pictures added. Save to publish them." : kind === "spin" ? "360° sequence added. Save to publish it." : "3D model added. Save to publish it.");
    } catch (e) { toast((e as Error).message, { tone: "bad" }); } finally { setProgress(""); }
  }
  const update = (k: string, change: Partial<MediaItem>) => onChange((m) => m.map((x) => (x.key === k ? { ...x, ...change } : x)));
  const move = (k: string, d: number) => onChange((m) => { const i = m.findIndex((x) => x.key === k); const j = i + d; if (j < 0 || j >= m.length) return m; const next = [...m]; [next[i], next[j]] = [next[j], next[i]]; return next; });
  const label = "btn btn-quiet cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-brand-text";

  return (
    <section aria-labelledby="media" className="card grid gap-4 p-5 sm:p-7">
      <div><h2 id="media" className="text-2xl">Pictures, 360° and 3D</h2><p className="mt-1 text-ink-2">The first picture of each colour is its cover. Without a 360° sequence or 3D model, customers see the picture gallery.</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <Select label="Add to colour" value={color} onChange={(e) => setTarget(e.target.value)}><option value="">All colours</option>{colors.map(([c]) => <option key={c} value={c}>{c}</option>)}</Select>
        <label className={label}><Upload aria-hidden />Add pictures<input id={ids.image} type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={Boolean(progress)} onChange={(e) => addFiles("image", e.currentTarget)} /></label>
        <label className={label}><Rotate3d aria-hidden />Add 360° frames<input id={ids.spin} type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={Boolean(progress)} onChange={(e) => addFiles("spin", e.currentTarget)} /></label>
        <label className={label}><Box aria-hidden />Add 3D model (.glb)<input id={ids.model} type="file" accept=".glb,model/gltf-binary" className="sr-only" disabled={Boolean(progress)} onChange={(e) => addFiles("model", e.currentTarget)} /></label>
        <p role="status" className="self-center font-medium">{progress}</p>
      </div>
      {media.length === 0 && <p className="rounded-xl bg-panel-2 p-4 text-ink-2">No pictures yet.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {media.map((m, i) => {
          const what = m.kind === "image" ? `picture ${i + 1}` : m.kind === "spin" ? "360° sequence" : "3D model";
          return (
            <li key={m.key} className="grid grid-cols-[6rem_1fr] gap-3 rounded-2xl border border-line p-3">
              <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-panel-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.kind === "model" ? <Box className="size-9" aria-hidden /> : <img src={m.urls[0]} alt={m.alt || `${name} ${what}`} loading="lazy" className="size-full object-contain" />}
              </div>
              <div className="grid content-start gap-1.5 text-sm">
                <strong>{m.kind === "image" ? "Picture" : m.kind === "spin" ? `360°, ${m.urls.length} frames` : "3D model"}</strong>
                <select aria-label={`Colour of ${what}`} className="input !min-h-9 !py-1" value={m.colorName ?? ""} onChange={(e) => update(m.key, { colorName: e.target.value || null })}>
                  <option value="">All colours</option>{colors.map(([c]) => <option key={c} value={c}>{c}</option>)}{m.colorName && !colors.some(([c]) => c === m.colorName) && <option value={m.colorName}>{m.colorName} (removed)</option>}
                </select>
                {m.kind === "image" && <select aria-label={`View shown in ${what}`} className="input !min-h-9 !py-1" value={m.view} onChange={(e) => update(m.key, { view: e.target.value as MediaItem["view"] })}>{VIEWS.map((v) => <option key={v} value={v}>{v === "angle" ? "Overview" : titleCase(v)}</option>)}</select>}
                <div className="-ml-2 flex">
                  <button type="button" className="icon-btn size-9" aria-label={`Move ${what} earlier`} disabled={i === 0} onClick={() => move(m.key, -1)}><ArrowUp /></button>
                  <button type="button" className="icon-btn size-9" aria-label={`Move ${what} later`} disabled={i === media.length - 1} onClick={() => move(m.key, 1)}><ArrowDown /></button>
                  <button type="button" className="icon-btn size-9" aria-label={`Remove ${what}`} onClick={() => onChange((list) => list.filter((x) => x.key !== m.key))}><Trash2 /></button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
