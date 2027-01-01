"use client";
import { Phone } from "lucide-react";
import { useState } from "react";
import { telHref, whatsappHref } from "@/lib/brand";
import { api } from "@/lib/client-api";
import { INQUIRY_STATUSES, titleCase } from "@/lib/constants";
import { WhatsAppIcon } from "../icons";
import { Modal, Select, TextArea } from "../ui";
import { DeleteButton, useAction } from "./actions";

type Inquiry = { id: number; reference: string; name: string; phone: string; email: string; message: string; productName: string; status: string; staffNotes: string };

export function InquiryDialog({ inquiry: q, company, canDelete }: { inquiry: Inquiry; company: string; canDelete: boolean }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(q.status);
  const [notes, setNotes] = useState(q.staffNotes);
  const { run, busy } = useAction();
  const digits = q.phone.replace(/\D/g, "");
  return (
    <>
      <button type="button" className="btn btn-sm btn-quiet" aria-label={`Open inquiry ${q.reference}`} onClick={() => setOpen(true)}>Open</button>
      <Modal open={open} onClose={() => setOpen(false)} title={q.name}>
        <div className="grid gap-4">
          <p className="text-ink-2">{[q.reference, q.productName, q.phone, q.email].filter(Boolean).join(" · ")}</p>
          <p className="rounded-xl bg-panel-2 p-4 break-words whitespace-pre-line">{q.message}</p>
          <div className="flex flex-wrap gap-2">
            <a href={whatsappHref(digits.length === 10 ? `91${digits}` : digits, `Hi ${q.name}, this is ${company} about your question${q.productName ? ` on the ${q.productName}` : ""}.`)} target="_blank" rel="noreferrer" className="btn btn-quiet"><WhatsAppIcon />Reply on WhatsApp</a>
            <a href={telHref(q.phone)} className="btn btn-quiet"><Phone aria-hidden />Call</a>
          </div>
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>{INQUIRY_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</Select>
          <TextArea label="Staff notes" optional value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} hint="Only your team sees these." />
          <div className="flex justify-between gap-2">
            {canDelete ? <DeleteButton url={`/api/admin/inquiries/${q.id}`} name={`inquiry ${q.reference}`} /> : <span />}
            <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { if (await run(async () => { await api(`/api/admin/inquiries/${q.id}`, "PATCH", { status, staffNotes: notes }); return true; }, "Inquiry updated")) setOpen(false); }}>{busy ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
