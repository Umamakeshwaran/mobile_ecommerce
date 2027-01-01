"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { discount, plural, storage } from "@/lib/format";
import { TextField } from "../ui";
import { useAction } from "./actions";

type Row = { id: number; productId: number; name: string; option: string; storage: number; sku: string; price: number; mrp: number; stock: number };
type Edit = Partial<Record<"price" | "mrp" | "stock", string>>;

export function InventoryTable({ rows, lowStock }: { rows: Row[]; lowStock: number }) {
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [picked, setPicked] = useState<number[]>([]);
  const [percent, setPercent] = useState("10");
  const { run, busy } = useAction();
  const value = (r: Row, f: keyof Edit) => edits[r.id]?.[f] ?? String(r[f]);
  const edit = (id: number, change: Edit) => setEdits((e) => ({ ...e, [id]: { ...e[id], ...change } }));
  const changed = rows.filter((r) => (["price", "mrp", "stock"] as const).some((f) => value(r, f) !== String(r[f])));
  const all = picked.length === rows.length && rows.length > 0;
  const applyDiscount = () => {
    const off = Number(percent);
    if (!(off >= 0 && off < 100)) return;
    for (const r of rows) if (picked.includes(r.id)) edit(r.id, { price: String(Math.max(1, Math.round(Number(value(r, "mrp")) * (1 - off / 100)))) });
  };
  const save = async () => {
    const updates = changed.map((r) => ({ id: r.id, price: Number(value(r, "price") || NaN), mrp: Number(value(r, "mrp") || NaN), stock: value(r, "stock") === "" ? NaN : Number(value(r, "stock")) }));
    if (await run(async () => { await api("/api/admin/variants", "PATCH", { updates }); return true; }, `${plural(changed.length, "option")} updated`)) { setEdits({}); setPicked([]); }
  };
  const cell = (r: Row, f: keyof Edit, label: string) => (
    <input type="number" min={f === "stock" ? 0 : 1} aria-label={`${label} for ${r.name}, ${r.option}`} value={value(r, f)} onChange={(e) => edit(r.id, { [f]: e.target.value })}
      className={`input !w-24 tabular-nums ${value(r, f) !== String(r[f]) ? "!border-brand-text !shadow-[0_0_0_1px_var(--brand-text)]" : ""}`} />
  );
  return (
    <>
      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <TextField label="Discount off MRP (%)" type="number" min={0} max={99} value={percent} onChange={(e) => setPercent(e.target.value)} />
        <button type="button" className="btn btn-quiet" disabled={!picked.length} onClick={applyDiscount}>Apply to {picked.length || "selected"} {picked.length ? "selected" : ""}</button>
        <div className="ml-auto flex items-center gap-2">
          <p role="status" className="text-sm font-medium">{changed.length ? plural(changed.length, "unsaved change") : ""}</p>
          {changed.length > 0 && <button type="button" className="btn btn-quiet" onClick={() => setEdits({})}>Discard</button>}
          <button type="button" className="btn btn-primary" disabled={!changed.length || busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </div>
      <div className="card scroller relative">
        <table className="table">
          <thead><tr><th><input type="checkbox" aria-label="Select all options" checked={all} onChange={() => setPicked(all ? [] : rows.map((r) => r.id))} /></th><th>Phone</th><th>Option</th><th>MRP (₹)</th><th>Price (₹)</th><th>Discount</th><th>Stock</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const stock = Number(value(r, "stock"));
              return (
                <tr key={r.id}>
                  <td><input type="checkbox" aria-label={`Select ${r.name}, ${r.option}`} checked={picked.includes(r.id)} onChange={() => setPicked((p) => (p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id]))} /></td>
                  <td className="whitespace-nowrap"><Link href={`/admin/products/${r.productId}`} className="font-semibold hover:underline">{r.name}</Link><br /><span className="text-xs text-ink-2">{r.sku}</span></td>
                  <td className="whitespace-nowrap">{r.option} + {storage(r.storage)}</td>
                  <td>{cell(r, "mrp", "MRP")}</td><td>{cell(r, "price", "Price")}</td>
                  <td className="tabular-nums">{discount(Number(value(r, "price")), Number(value(r, "mrp")))}%</td>
                  <td><div className="flex items-center gap-2">{cell(r, "stock", "Stock")}{stock === 0 ? <span className="font-semibold whitespace-nowrap text-bad">Sold out</span> : stock <= lowStock ? <span className="font-semibold text-warn">Low</span> : null}</div></td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={7} className="text-ink-2">No options match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
