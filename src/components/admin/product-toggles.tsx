"use client";
import { Star } from "lucide-react";
import { api } from "@/lib/client-api";
import { useAction } from "./actions";

export function ProductToggles({ id, name, status, featured }: { id: number; name: string; status: "draft" | "published"; featured: boolean }) {
  const { run, busy } = useAction();
  const patch = (body: object, text: string) => run(() => api(`/api/admin/products/${id}`, "PATCH", body), text);
  return (
    <div className="flex items-center justify-end gap-1">
      <button type="button" className={`icon-btn ${featured ? "text-accent-text" : ""}`} aria-pressed={featured} aria-label={`Feature ${name} on the homepage`} disabled={busy} onClick={() => patch({ featured: !featured }, featured ? `${name} removed from the homepage` : `${name} featured on the homepage`)}><Star fill={featured ? "currentColor" : "none"} /></button>
      <button type="button" className="btn btn-sm btn-quiet" disabled={busy} aria-label={`${status === "published" ? "Unpublish" : "Publish"} ${name}`} onClick={() => patch({ status: status === "published" ? "draft" : "published" }, status === "published" ? `${name} hidden from the shop` : `${name} is live in the shop`)}>{status === "published" ? "Unpublish" : "Publish"}</button>
    </div>
  );
}
