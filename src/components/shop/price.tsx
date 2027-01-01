import clsx from "clsx";
import { discount, money } from "@/lib/format";

export function Price({ price, mrp, large }: { price: number; mrp: number; large?: boolean }) {
  const off = discount(price, mrp);
  return (
    <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <span className={clsx("font-semibold tracking-tight tabular-nums", large ? "text-4xl" : "text-xl")}>{money(price)}</span>
      {off > 0 && (
        <>
          <s className="text-ink-2 tabular-nums"><span className="sr-only">Was </span>{money(mrp)}</s>
          <span className={clsx("font-semibold text-accent-text", !large && "text-sm")}>{off}% off</span>
        </>
      )}
    </p>
  );
}
