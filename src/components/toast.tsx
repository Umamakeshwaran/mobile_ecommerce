"use client";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string; tone: "good" | "bad"; action?: { label: string; href: string } };
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (t: Toast | null) => { current = t; listeners.forEach((l) => l()); };

export function toast(text: string, options: { tone?: "good" | "bad"; action?: Toast["action"] } = {}) {
  clearTimeout(timer);
  set({ id: Date.now(), text, tone: options.tone ?? "good", action: options.action });
  timer = setTimeout(() => set(null), options.tone === "bad" ? 9000 : 5000);
}

export function Toaster() {
  const t = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current, () => null);
  const Icon = t?.tone === "bad" ? CircleAlert : CircleCheck;
  return (
    <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 top-20 z-[70] flex justify-center px-4">
      {t && (
        <div key={t.id} className="fade-up pointer-events-auto flex max-w-lg items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-4 text-bg shadow-card">
          <Icon className="size-5 shrink-0" aria-hidden />
          <p className="py-1 text-[0.9375rem] font-medium">{t.text}</p>
          {t.action && <Link href={t.action.href} onClick={() => set(null)} className="rounded-full bg-bg px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-ink">{t.action.label}</Link>}
          <button type="button" onClick={() => set(null)} aria-label="Dismiss" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-bg/15"><X className="size-4" /></button>
        </div>
      )}
    </div>
  );
}
