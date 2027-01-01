"use client";
import { ImageUp, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { api, RequestError } from "@/lib/client-api";
import type { UploadPurpose } from "@/lib/storage";
import { toast } from "../toast";
import { Modal } from "../ui";

/** Runs an admin request, reports the outcome, and reloads the server data behind the page. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);
  const [fixed, setFixed] = useState<string[]>([]);
  async function run<T>(work: () => Promise<T>, success: string): Promise<T | undefined> {
    setBusy(true); setError(null); setFixed([]);
    try {
      const result = await work();
      toast(success);
      router.refresh();
      return result;
    } catch (e) {
      setError(e as RequestError);
      toast((e as Error).message, { tone: "bad" });
    } finally { setBusy(false); }
  }
  return { run, busy, error, /** Errors by field path, without the ones edited since. */
    fields: Object.fromEntries(Object.entries(error?.fields ?? {}).filter(([path]) => !fixed.includes(path))),
    edited: (...paths: string[]) => setFixed((f) => [...f, ...paths]), clear: () => setError(null) };
}

export async function upload(file: File, purpose: UploadPurpose) {
  const body = new FormData();
  body.set("file", file); body.set("purpose", purpose);
  return (await api<{ url: string }>("/api/admin/media", "POST", body)).url;
}

export function DeleteButton({ url, name, detail, onDone, compact }: { url: string; name: string; detail?: string; onDone?: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { run, busy } = useAction();
  return (
    <>
      {compact
        ? <button type="button" className="icon-btn" aria-label={`Delete ${name}`} onClick={() => setOpen(true)}><Trash2 /></button>
        : <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}><Trash2 aria-hidden />Delete</button>}
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete ${name}?`}>
        <p>{detail ?? "This can't be undone."}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>Keep it</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(async () => { await api(url, "DELETE"); return true; }, `${name} deleted`)) { setOpen(false); onDone?.(); } }}>{busy ? "Deleting…" : "Delete"}</button>
        </div>
      </Modal>
    </>
  );
}

/** Single image upload with preview. */
export function ImageField({ label, value, purpose, onChange, hint, error }: { label: string; value: string | null; purpose: UploadPurpose; onChange: (url: string | null) => void; hint?: string; error?: string }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-field p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt={`Current ${label.toLowerCase()}`} className="h-12 w-20 shrink-0 rounded bg-panel-2 object-contain" /> : <ImageUp className="size-6 shrink-0 text-ink-2" aria-hidden />}
        <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={busy} aria-describedby={`${id}-hint`} className="w-full min-w-0 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-2 file:font-semibold file:text-bg"
          onChange={async (e) => {
            const input = e.currentTarget;
            if (!input.files?.[0]) return;
            setBusy(true);
            try { onChange(await upload(input.files[0], purpose)); } catch (err) { toast((err as Error).message, { tone: "bad" }); } finally { setBusy(false); input.value = ""; }
          }} />
        {value && <button type="button" className="btn btn-sm btn-quiet" onClick={() => onChange(null)}>Remove</button>}
      </div>
      <p id={`${id}-hint`} className={error ? "text-sm font-medium text-bad" : "text-sm text-ink-2"}>{busy ? "Uploading…" : (error ?? hint)}</p>
    </div>
  );
}
