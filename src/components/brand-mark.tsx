import type { Brand } from "@/lib/brand";

/** Uploaded logo, or the company name with a small phone glyph in the brand colour. */
export function BrandMark({ brand }: { brand: Pick<Brand, "companyName" | "logoUrl"> }) {
  if (brand.logoUrl) {
    // Logos come from any host and are tiny, so the image optimiser adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brand.logoUrl} alt={brand.companyName} className="h-9 w-auto max-w-44 object-contain" />;
  }
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <svg viewBox="0 0 24 32" className="h-7 w-auto shrink-0" aria-hidden>
        <rect x="1" y="1" width="22" height="30" rx="6" fill="var(--brand)" stroke="var(--brand-edge)" />
        <circle cx="8" cy="8" r="3" fill="var(--on-brand)" /><circle cx="8" cy="15.5" r="3" fill="var(--on-brand)" />
      </svg>
      <span className="truncate text-lg font-bold tracking-tight">{brand.companyName}</span>
    </span>
  );
}
