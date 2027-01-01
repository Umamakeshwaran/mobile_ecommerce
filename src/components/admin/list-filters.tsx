"use client";
import { Download, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";

type Option = { value: string; label: string };
export type FilterSpec = { name: string; label: string; options?: Option[] };

/** Search and filters for an admin list. They live in the URL, so the CSV export matches the view. */
export function ListFilters({ action, values, filters, placeholder, exportKind }: { action: string; values: Record<string, string | undefined>; filters: FilterSpec[]; placeholder: string; exportKind?: string }) {
  const active = Object.entries(values).filter(([k, v]) => v && k !== "page");
  const query = new URLSearchParams(active as [string, string][]);
  return (
    <div className="mb-4 flex flex-wrap items-end gap-2">
      <Form key={query.toString()} action={action} className="flex flex-1 flex-wrap items-end gap-2">
        <label className="relative min-w-52 flex-1"><span className="sr-only">Search</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" aria-hidden /><input type="search" name="q" defaultValue={values.q} placeholder={placeholder} className="input !pl-9" /></label>
        {filters.map((f) => (
          <label key={f.name} className="grid gap-1 text-sm font-semibold">{f.label}
            {f.options ? (
              <select name={f.name} defaultValue={values[f.name] ?? ""} className="input !w-auto font-normal" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
                <option value="">All</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : <input type="date" name={f.name} defaultValue={values[f.name]} className="input !w-auto font-normal" onChange={(e) => { if (e.currentTarget.value.length !== 10 && e.currentTarget.value) return; e.currentTarget.form?.requestSubmit(); }} />}
          </label>
        ))}
        <button type="submit" className="btn btn-quiet">Search</button>
        {active.length > 0 && <Link href={action} className="btn link">Clear</Link>}
      </Form>
      {exportKind && <a href={`/api/admin/export/${exportKind}?${query}`} className="btn btn-quiet" download><Download aria-hidden />Export CSV</a>}
    </div>
  );
}
