import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CompareSync, RemoveCompare } from "@/components/shop/saved-views";
import { getProductsForCompare, imageFor } from "@/lib/catalogue";
import { MAX_COMPARE } from "@/lib/constants";
import { money, storage } from "@/lib/format";

export const metadata: Metadata = { title: "Compare phones" };
type Props = { searchParams: Promise<{ ids?: string }> };

export default async function Compare({ searchParams }: Props) {
  const raw = (await searchParams).ids;
  const ids = [...new Set(String(raw ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2147483647))].slice(0, MAX_COMPARE);
  const phones = await getProductsForCompare(ids);
  const list = (values: string[]) => [...new Set(values)].join(", ");

  const rows: { group: string; items: { label: string; values: string[] }[] }[] = [
    { group: "Buying", items: [
      { label: "Price from", values: phones.map((p) => money(p.variants[0].price)) },
      { label: "Availability", values: phones.map((p) => (p.variants.some((v) => v.stock > 0) ? "In stock" : "Sold out")) },
      { label: "RAM", values: phones.map((p) => list([...p.variants].sort((a, b) => a.ramGb - b.ramGb).map((v) => `${v.ramGb} GB`))) },
      { label: "Storage", values: phones.map((p) => list([...p.variants].sort((a, b) => a.storageGb - b.storageGb).map((v) => storage(v.storageGb)))) },
      { label: "Colours", values: phones.map((p) => list(p.variants.map((v) => v.colorName))) },
      { label: "Warranty", values: phones.map((p) => p.warranty || "Not listed") },
    ] },
    ...[...new Set(phones.flatMap((p) => p.specs.map((g) => g.group)))].map((group) => ({
      group,
      items: [...new Set(phones.flatMap((p) => p.specs.find((g) => g.group === group)?.items.map((i) => i.label) ?? []))].map((label) => ({
        label, values: phones.map((p) => p.specs.find((g) => g.group === group)?.items.find((i) => i.label === label)?.value ?? "Not listed"),
      })),
    })),
  ];

  return (
    <div className="wrap">
      <CompareSync ids={phones.map((p) => p.id)} explicit={phones.length > 0} />
      <h1 className="text-5xl sm:text-6xl">Compare phones</h1>
      {phones.length === 0 ? (
        <div className="card mt-8 grid justify-items-start gap-3 p-8"><h2 className="text-2xl">Pick phones to compare</h2><p className="text-ink-2">Press the compare button on up to {MAX_COMPARE} phones, then come back here.</p><Link href="/phones" className="btn btn-primary">Browse phones</Link></div>
      ) : (
        <>
          <p className="mt-3 mb-8 text-lg text-ink-2">{phones.length === 1 ? "Add another phone to see them side by side." : "Rows that differ are in bold."} {phones.length < MAX_COMPARE && <Link href="/phones" className="link">Add a phone</Link>}</p>
          <div className="card scroller relative" tabIndex={0} role="region" aria-label="Comparison table">
            <table className="w-full border-collapse text-left" style={{ minWidth: `${8 + phones.length * 12}rem` }}>
              <thead>
                <tr>
                  <td className="sticky left-0 z-10 w-32 bg-panel p-4 sm:w-44" />
                  {phones.map((p) => {
                    const image = imageFor(p.media, p.variants[0].colorName);
                    return (
                      <th key={p.id} scope="col" className="min-w-48 p-3 align-top font-normal">
                        <div className="stage stage-sm aspect-square max-w-64 rounded-2xl" style={{ "--tone": p.variants[0].colorHex } as React.CSSProperties}>{image && <Image src={image} alt="" fill sizes="16rem" className="object-contain p-2" />}</div>
                        <Link href={`/phones/${p.slug}`} className="mt-3 mb-2 block text-xl font-semibold hover:underline">{p.brand.name} {p.name}</Link>
                        <RemoveCompare id={p.id} name={`${p.brand.name} ${p.name}`} />
                      </th>
                    );
                  })}
                </tr>
              </thead>
              {rows.map((g) => (
                <tbody key={g.group}>
                  <tr><th scope="rowgroup" colSpan={phones.length + 1} className="px-4 pt-8 pb-2 text-xl font-semibold"><span className="sticky left-4">{g.group}</span></th></tr>
                  {g.items.map((r) => (
                    <tr key={r.label} className="border-t border-line align-top">
                      <th scope="row" className="sticky left-0 z-10 bg-panel px-4 py-3 font-normal text-ink-2">{r.label}</th>
                      {r.values.map((v, i) => <td key={phones[i].id} className={`px-4 py-3 ${new Set(r.values).size > 1 ? "font-semibold" : ""}`}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </>
      )}
    </div>
  );
}
