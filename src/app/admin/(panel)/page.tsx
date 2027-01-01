import Link from "next/link";
import { Bars, SalesChart } from "@/components/admin/charts";
import { PageTitle } from "@/components/admin/shell";
import { Status } from "@/components/admin/status";
import { adminOrders, analytics } from "@/lib/admin-queries";
import { requirePage } from "@/lib/auth";
import { can, titleCase } from "@/lib/constants";
import { money, plural, storage, when } from "@/lib/format";
import { getStore } from "@/lib/settings";

const RANGES = [7, 30, 90];
function Change({ now, before, days }: { now: number; before: number; days: number }) {
  if (!before) return <p className="text-sm text-ink-2">No earlier {days} days to compare</p>;
  const pct = Math.round(((now - before) / before) * 100);
  return <p className="text-sm text-ink-2"><span className={pct < 0 ? "font-semibold text-bad" : "font-semibold text-good"}>{pct >= 0 ? "Up" : "Down"} {Math.abs(pct)}%</span> on the {days} days before</p>;
}

export default async function Overview({ searchParams }: { searchParams: Promise<{ days?: string; denied?: string }> }) {
  const user = await requirePage("dashboard.view");
  const sp = await searchParams;
  const days = RANGES.find((r) => r === Number(sp.days)) ?? 30;
  const store = await getStore();
  const [a, recent] = await Promise.all([analytics(days, store.lowStockThreshold), adminOrders({}, 6)]);
  const open = a.inquiries.find((i) => i.name === "new")!.n;
  const tiles = [
    { label: "Sales", value: money(a.now.sales), foot: <Change now={a.now.sales} before={a.before.sales} days={days} /> },
    { label: "Orders", value: a.now.orders.toLocaleString("en-IN"), foot: <Change now={a.now.orders} before={a.before.orders} days={days} /> },
    { label: "Average order", value: money(a.now.orders ? Math.round(a.now.sales / a.now.orders) : 0), foot: <p className="text-sm text-ink-2">Excludes cancelled orders</p> },
    { label: "Inquiries", value: a.inquiriesInRange.toLocaleString("en-IN"), foot: <p className="text-sm text-ink-2">{open ? `${open} waiting for a reply` : "All answered"}</p> },
  ];
  return (
    <>
      <PageTitle title="Overview" note={`Last ${days} days`}>
        <nav aria-label="Date range" className="flex rounded-full bg-panel p-1">{RANGES.map((r) => <Link key={r} href={`/admin?days=${r}`} aria-current={r === days ? "true" : undefined} className={`flex min-h-9 items-center rounded-full px-4 text-sm font-semibold ${r === days ? "bg-ink text-bg" : ""}`}>{r} days</Link>)}</nav>
      </PageTitle>
      {sp.denied && <p role="alert" className="card mb-4 border border-bad p-4 font-medium">Your role doesn&rsquo;t include that page. Ask an admin if you need it.</p>}
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tiles.map((t) => <div key={t.label} className="card p-5"><dt className="text-ink-2">{t.label}</dt><dd><p className="my-1 text-3xl font-semibold tracking-tight">{t.value}</p>{t.foot}</dd></div>)}</dl>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section aria-labelledby="sales" className="card p-5 xl:col-span-2"><h2 id="sales" className="mb-4 text-xl">Sales per day</h2><SalesChart data={a.series} /></section>
        <section aria-labelledby="top" className="card p-5"><h2 id="top" className="mb-4 text-xl">Best sellers, units</h2><Bars unit="unit" empty="No sales in this period." rows={a.top.map((t) => ({ name: t.name, value: t.units, detail: `${t.name}: ${plural(t.units, "unit")}, ${money(t.sales)}` }))} /></section>
        <section aria-labelledby="status" className="card p-5"><h2 id="status" className="mb-4 text-xl">Orders by status</h2><Bars unit="order" empty="No orders in this period." rows={a.byStatus.map((s) => ({ name: titleCase(s.name), value: s.n }))} /></section>
        <section aria-labelledby="stock" className="card p-5">
          <h2 id="stock" className="text-xl">Stock by brand, units</h2><p className="mt-1 mb-4 text-sm text-ink-2">{plural(a.stock.units, "phone")} worth {money(a.stock.value)}</p>
          <Bars unit="phone" empty="No stock yet." rows={a.brandStock.map((b) => ({ name: b.name, value: b.units }))} />
        </section>
        <section aria-labelledby="inq" className="card p-5"><h2 id="inq" className="mb-4 text-xl">All inquiries</h2><Bars unit="inquiry" units="inquiries" empty="No inquiries yet." rows={a.inquiries.map((s) => ({ name: titleCase(s.name), value: s.n }))} /></section>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="recent" className="card min-w-0 pt-5">
          <div className="flex justify-between px-4"><h2 id="recent" className="text-xl">Latest orders</h2><Link href="/admin/orders" className="link">All orders</Link></div>
          <div className="scroller relative"><table className="table mt-2"><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th className="!text-right">Total</th></tr></thead><tbody>
            {recent.rows.map((o) => <tr key={o.id}><td className="whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.reference}</Link><br /><span className="text-sm text-ink-2">{when(o.createdAt)}</span></td><td>{o.customerName}</td><td><Status value={o.status} /></td><td className="text-right tabular-nums">{money(o.total)}</td></tr>)}
            {!recent.rows.length && <tr><td colSpan={4} className="text-ink-2">Orders will show up here.</td></tr>}
          </tbody></table></div>
        </section>
        <section aria-labelledby="low" className="card p-5">
          <h2 id="low" className="text-xl">Needs restocking</h2><p className="mt-1 mb-3 text-sm text-ink-2">{a.stock.out} sold out, {a.stock.low} running low</p>
          <ul>{a.lowRows.map((v) => <li key={v.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5"><div><p className="font-semibold">{can(user.role, "catalogue.manage") ? <Link href={`/admin/products/${v.productId}`} className="hover:underline">{v.name}</Link> : v.name}</p><p className="text-sm text-ink-2">{v.color}, {v.ram} GB + {storage(v.storage)}</p></div><span className={`font-semibold whitespace-nowrap ${v.stock ? "text-warn" : "text-bad"}`}>{v.stock ? `${v.stock} left` : "Sold out"}</span></li>)}</ul>
          {!a.lowRows.length && <p>Everything is well stocked.</p>}
        </section>
      </div>
    </>
  );
}
