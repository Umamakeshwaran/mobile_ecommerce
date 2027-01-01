"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="wrap grid min-h-[70dvh] content-center justify-items-start gap-4"><h1 className="text-5xl">This page didn&rsquo;t load</h1><p className="text-lg text-ink-2">Something failed on our side. Your cart is safe.</p><button type="button" className="btn btn-primary" onClick={reset}>Try again</button></main>;
}
