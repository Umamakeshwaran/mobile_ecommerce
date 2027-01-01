"use client";
import { SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { Facets } from "@/lib/catalogue";
import { money, storage } from "@/lib/format";
import { Modal, TextField } from "../ui";

type Change = Record<string, string | string[] | null>;

function useFilterUrl() {
  const router = useRouter();
  const path = usePathname();
  const current = useSearchParams();
  // Controls follow the click at once, while the results load behind them.
  const [query, setQuery] = useOptimistic(current.toString());
  const params = new URLSearchParams(query);
  const [pending, start] = useTransition();
  const apply = (change: Change) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(change)) {
      next.delete(key);
      for (const v of [value ?? []].flat()) if (v) next.append(key, v);
    }
    next.delete("page");
    start(() => { setQuery(next.toString()); router.push(`${path}?${next}`, { scroll: false }); });
  };
  const toggle = (key: string, value: string) => {
    const list = params.getAll(key);
    apply({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  };
  return { params, apply, toggle, pending };
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="border-t border-line pt-4"><legend className="float-left mb-2 w-full text-base font-semibold">{title}</legend><div className="clear-both">{children}</div></fieldset>;

function Panel({ facets }: { facets: Facets }) {
  const { params, apply, toggle } = useFilterUrl();
  const check = (key: string, value: string, label: string, n?: number) => (
    <label key={value} className="flex min-h-10 items-center gap-3">
      <input type="checkbox" checked={params.getAll(key).includes(value)} onChange={() => toggle(key, value)} />
      <span className="flex-1">{label}</span>{n != null && <span className="text-sm text-ink-2 tabular-nums">{n}</span>}
    </label>
  );
  const chips = (key: string, values: number[], format: (n: number) => string) => (
    <div className="flex flex-wrap gap-2">
      {values.map((v) => (
        <label key={v} className="relative">
          <input type="checkbox" className="peer absolute inset-0 !size-full opacity-0" checked={params.getAll(key).includes(String(v))} onChange={() => toggle(key, String(v))} />
          <span className="flex min-h-10 items-center rounded-full border border-field px-3.5 text-sm font-semibold transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-text">{format(v)}</span>
        </label>
      ))}
    </div>
  );
  const price = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    apply({ min: String(form.get("min") ?? ""), max: String(form.get("max") ?? "") });
  };
  return (
    <div className="grid gap-5">
      <label className="flex min-h-10 items-center gap-3 font-semibold"><input type="checkbox" checked={params.get("stock") === "in"} onChange={(e) => apply({ stock: e.target.checked ? "in" : null })} />In stock only</label>
      <Group title="Brand">{facets.brands.map((b) => check("brand", b.slug, b.name, b.n))}</Group>
      <Group title="Price">
        <form key={`${params.get("min")}-${params.get("max")}`} onSubmit={price} className="grid grid-cols-2 gap-2">
          <TextField label="From (₹)" name="min" type="number" inputMode="numeric" min={0} defaultValue={params.get("min") ?? ""} placeholder={String(facets.low)} />
          <TextField label="To (₹)" name="max" type="number" inputMode="numeric" min={0} defaultValue={params.get("max") ?? ""} placeholder={String(facets.high)} />
          <button type="submit" className="btn btn-quiet btn-sm col-span-2">Apply price</button>
        </form>
      </Group>
      <Group title="RAM">{chips("ram", facets.ram, (n) => `${n} GB`)}</Group>
      <Group title="Storage">{chips("storage", facets.storage, storage)}</Group>
      {facets.categories.length > 0 && <Group title="Type">{facets.categories.map((c) => check("category", c.slug, c.name, c.n))}</Group>}
    </div>
  );
}

export function FilterSidebar({ facets }: { facets: Facets }) {
  return <aside aria-label="Filters" className="card hidden h-fit p-6 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"><h2 className="mb-3 text-xl">Filters</h2><Panel facets={facets} /></aside>;
}

export function Toolbar({ facets, total, sorts }: { facets: Facets; total: number; sorts: Record<string, string> }) {
  const { params, apply, toggle, pending } = useFilterUrl();
  const [open, setOpen] = useState(false);
  const name = (list: { slug: string; name: string }[], slug: string) => list.find((x) => x.slug === slug)?.name ?? slug;
  const active: [string, () => void][] = [
    ...(params.get("q") ? [[`“${params.get("q")}”`, () => apply({ q: null })] as [string, () => void]] : []),
    ...params.getAll("brand").map((v): [string, () => void] => [name(facets.brands, v), () => toggle("brand", v)]),
    ...params.getAll("category").map((v): [string, () => void] => [name(facets.categories, v), () => toggle("category", v)]),
    ...params.getAll("ram").map((v): [string, () => void] => [`${v} GB RAM`, () => toggle("ram", v)]),
    ...params.getAll("storage").map((v): [string, () => void] => [storage(Number(v)), () => toggle("storage", v)]),
    ...(params.get("min") ? [[`From ${money(Number(params.get("min")))}`, () => apply({ min: null })] as [string, () => void]] : []),
    ...(params.get("max") ? [[`Up to ${money(Number(params.get("max")))}`, () => apply({ max: null })] as [string, () => void]] : []),
    ...(params.get("stock") ? [["In stock", () => apply({ stock: null })] as [string, () => void]] : []),
  ];
  return (
    <div className="mb-5 grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="font-medium">{pending ? "Updating…" : `${total} ${total === 1 ? "phone" : "phones"}`}</p>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-quiet lg:hidden" onClick={() => setOpen(true)}><SlidersHorizontal aria-hidden />Filters{active.length > 0 && ` (${active.length})`}</button>
          <label className="flex items-center gap-2"><span className="hidden text-sm font-semibold sm:inline">Sort by</span>
            <select aria-label="Sort by" className="input !w-auto rounded-full font-medium" value={params.get("sort") ?? "featured"} onChange={(e) => apply({ sort: e.target.value === "featured" ? null : e.target.value })}>
              {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      {active.length > 0 && (
        <ul aria-label="Active filters" className="flex flex-wrap gap-2">
          {active.map(([label, remove]) => <li key={label}><button type="button" onClick={remove} aria-label={`Remove filter ${label}`} className="btn btn-sm btn-quiet">{label}<X aria-hidden /></button></li>)}
          <li><button type="button" className="btn btn-sm link" onClick={() => apply(Object.fromEntries(["q", "brand", "category", "ram", "storage", "min", "max", "stock"].map((k) => [k, null])))}>Clear all</button></li>
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Filters">
        <Panel facets={facets} />
        <button type="button" className="btn btn-primary sticky bottom-4 mt-6 w-full" onClick={() => setOpen(false)}>Show {total} {total === 1 ? "phone" : "phones"}</button>
      </Modal>
    </div>
  );
}
