"use client";
import clsx from "clsx";

type Color = { name: string; hex: string };

/** Radio group with arrow-key movement. */
export function Swatches({ colors, value, onChange, label, className }: { colors: Color[]; value: string; onChange: (name: string) => void; label: string; className?: string }) {
  return (
    <div
      role="radiogroup" aria-label={label} className={clsx("flex flex-wrap", className)}
      onKeyDown={(e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const next = (colors.findIndex((c) => c.name === value) + d + colors.length) % colors.length;
        onChange(colors[next].name);
        (e.currentTarget.children[next] as HTMLElement).focus();
      }}
    >
      {colors.map((c) => (
        <button key={c.name} type="button" role="radio" aria-checked={c.name === value} tabIndex={c.name === value ? 0 : -1} aria-label={c.name} title={c.name} onClick={() => onChange(c.name)} className="swatch">
          <span style={{ background: c.hex }} />
        </button>
      ))}
    </div>
  );
}
