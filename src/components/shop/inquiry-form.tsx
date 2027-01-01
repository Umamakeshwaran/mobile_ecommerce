"use client";
import { CircleCheck, MessageSquareText } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, RequestError } from "@/lib/client-api";
import { FormError, Modal, TextArea, TextField } from "../ui";

export function InquiryForm({ productId = null, productName }: { productId?: number | null; productName?: string }) {
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError(null);
    try {
      setDone((await api<{ reference: string }>("/api/inquiries", "POST", { ...form, productId })).reference);
    } catch (err) { setError(err as RequestError); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div role="status" className="grid justify-items-start gap-3">
        <CircleCheck className="size-10 text-good" aria-hidden />
        <p className="text-xl font-semibold">We have your question</p>
        <p>Your inquiry number is <strong data-testid="inquiry-reference">{done}</strong>. We&rsquo;ll call or message you on the number you gave.</p>
        <button type="button" className="btn btn-quiet" onClick={() => setDone(null)}>Ask something else</button>
      </div>
    );
  }
  const f = error?.fields ?? {};
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {productName && <p className="text-ink-2">About the {productName}</p>}
      <TextField label="Full name" name="name" autoComplete="name" required error={f.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" required error={f.phone} />
        <TextField label="Email" name="email" type="email" autoComplete="email" optional error={f.email} />
      </div>
      <TextArea label="Your question" name="message" required maxLength={1000} error={f.message} />
      <div className="hidden" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <FormError>{error && !Object.keys(f).length ? error.message : null}</FormError>
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Sending…" : "Send inquiry"}</button>
      <p className="text-sm text-ink-2">We use these details only to answer your question.</p>
    </form>
  );
}

export function InquiryButton({ productId, productName }: { productId: number; productName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}><MessageSquareText aria-hidden />Ask a question</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Ask about this phone"><InquiryForm productId={productId} productName={productName} /></Modal>
    </>
  );
}
