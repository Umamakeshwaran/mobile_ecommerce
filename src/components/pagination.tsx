import clsx from "clsx";
import Link from "next/link";

export function Pagination({ page, pages, params, path }: { page: number; pages: number; params: Record<string, string | string[] | undefined>; path: string }) {
  if (pages <= 1) return null;
  const href = (n: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (k !== "page") for (const x of [v ?? []].flat()) q.append(k, x);
    if (n > 1) q.set("page", String(n));
    return `${path}?${q}`;
  };
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && <Link href={href(page - 1)} className="btn btn-sm btn-quiet">Previous</Link>}
      {shown.map((n, i) => (
        <span key={n} className="contents">
          {i > 0 && n - shown[i - 1] > 1 && <span aria-hidden>…</span>}
          <Link href={href(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} className={clsx("btn btn-sm", n === page ? "btn-primary" : "btn-quiet")}>{n}</Link>
        </span>
      ))}
      {page < pages && <Link href={href(page + 1)} className="btn btn-sm btn-quiet">Next</Link>}
    </nav>
  );
}
