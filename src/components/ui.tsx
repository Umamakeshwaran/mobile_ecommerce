"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type FieldProps = { label: string; error?: string; hint?: string; optional?: boolean; className?: string };

function Wrapper({ id, label, error, hint, optional, className, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={clsx("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}{optional && <span className="font-normal text-ink-2"> (optional)</span>}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-sm text-ink-2">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-sm font-medium text-bad">{error}</p>}
    </div>
  );
}
const aria = (id: string, { error, hint }: FieldProps) => ({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined });
const split = <T extends FieldProps>({ label, error, hint, optional, className, ...rest }: T) => [{ label, error, hint, optional, className }, rest] as const;

export function TextField(props: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className">) {
  const id = useId();
  const [field, rest] = split(props);
  return <Wrapper id={id} {...field}><input {...rest} {...aria(id, field)} className="input" /></Wrapper>;
}
export function TextArea(props: FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const id = useId();
  const [field, rest] = split(props);
  return <Wrapper id={id} {...field}><textarea {...rest} {...aria(id, field)} className="input" /></Wrapper>;
}
export function Select(props: FieldProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "className">) {
  const id = useId();
  const [field, rest] = split(props);
  return <Wrapper id={id} {...field}><select {...rest} {...aria(id, field)} className="input" /></Wrapper>;
}

/** Native modal dialog: focus trapping, Escape and the inert background come from the browser. */
export function Modal({ open, onClose, title, children, wide, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) { el.showModal(); document.documentElement.style.overflow = "hidden"; }
    if (!open && el.open) el.close();
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={id} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className={clsx("bg-panel text-ink shadow-card", side ? "mr-auto ml-0 h-dvh max-h-none w-[min(22rem,90vw)]" : ["m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-3xl", wide ? "max-w-3xl" : "max-w-lg"])}
    >
      {open && (
        <div className="p-5 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={id} className="pt-2 text-2xl">{title}</h2>
            <button type="button" className="icon-btn -mr-2" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return <div role="alert">{children && <p className="rounded-xl border border-bad px-4 py-3 font-medium text-bad">{children}</p>}</div>;
}
