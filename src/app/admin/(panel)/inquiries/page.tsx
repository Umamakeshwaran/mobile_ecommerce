import type { Metadata } from "next";
import { InquiryDialog } from "@/components/admin/inquiry-actions";
import { ListFilters } from "@/components/admin/list-filters";
import { PageTitle } from "@/components/admin/shell";
import { Status } from "@/components/admin/status";
import { Pagination } from "@/components/pagination";
import { ADMIN_PAGE, adminInquiries, pageOf, toQuery } from "@/lib/admin-queries";
import { requirePage } from "@/lib/auth";
import { can, INQUIRY_STATUSES, titleCase } from "@/lib/constants";
import { plural, when } from "@/lib/format";
import { getBrand } from "@/lib/settings";

export const metadata: Metadata = { title: "Inquiries" };
export default async function Inquiries({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePage("inquiries.manage");
  const q = toQuery(await searchParams);
  const [{ rows, total }, brand] = await Promise.all([adminInquiries(q), getBrand()]);
  return (
    <>
      <PageTitle title="Inquiries" note={plural(total, "inquiry", "inquiries")} />
      <ListFilters action="/admin/inquiries" values={q} placeholder="Name, phone, phone model or message" exportKind="inquiries" filters={[{ name: "status", label: "Status", options: INQUIRY_STATUSES.map((s) => ({ value: s, label: titleCase(s) })) }, { name: "from", label: "From" }, { name: "to", label: "To" }]} />
      <div className="card scroller relative"><table className="table">
        <thead><tr><th>From</th><th>Question</th><th>Status</th><th>Received</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((i) => <tr key={i.id}><td className="whitespace-nowrap"><strong>{i.name}</strong><br /><span className="text-sm text-ink-2">{i.phone}</span></td><td className="min-w-64"><p className="line-clamp-2">{i.message}</p>{i.productName && <p className="text-sm text-ink-2">{i.productName}</p>}</td><td><Status value={i.status} /></td><td className="text-sm whitespace-nowrap text-ink-2">{when(i.createdAt)}</td><td className="text-right"><InquiryDialog key={`${i.id}-${i.updatedAt.getTime()}`} inquiry={i} company={brand.companyName} canDelete={can(user.role, "users.manage")} /></td></tr>)}
          {!rows.length && <tr><td colSpan={5} className="text-ink-2">No inquiries match.</td></tr>}
        </tbody></table></div>
      <Pagination page={pageOf(q)} pages={Math.ceil(total / ADMIN_PAGE)} params={q} path="/admin/inquiries" />
    </>
  );
}
