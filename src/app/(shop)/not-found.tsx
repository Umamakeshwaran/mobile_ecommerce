import Link from "next/link";
export default function NotFound() {
  return <div className="wrap grid justify-items-start gap-4 py-16"><h1 className="text-5xl sm:text-6xl">We can&rsquo;t find that page</h1><p className="text-lg text-ink-2">The link may be old, or the phone is no longer sold.</p><Link href="/phones" className="btn btn-primary">See all phones</Link></div>;
}
