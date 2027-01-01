import Link from "next/link";
export default function NotFound() {
  return <main className="wrap grid min-h-dvh content-center justify-items-start gap-4"><h1 className="text-5xl sm:text-6xl">We can&rsquo;t find that page</h1><p className="text-lg text-ink-2">The link may be old or mistyped.</p><Link href="/" className="btn btn-primary">Go to the home page</Link></main>;
}
