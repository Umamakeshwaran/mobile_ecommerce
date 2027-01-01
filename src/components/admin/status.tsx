import clsx from "clsx";
import { Ban, CircleCheck, CircleDashed, CircleDot, Eye, EyeOff, PackageCheck, Truck } from "lucide-react";
import { titleCase } from "@/lib/constants";

const LOOK: Record<string, [typeof Ban, string]> = {
  pending: [CircleDashed, "text-warn"], confirmed: [CircleDot, "text-brand-text"], packed: [PackageCheck, "text-brand-text"], shipped: [Truck, "text-brand-text"], delivered: [CircleCheck, "text-good"], cancelled: [Ban, "text-bad"],
  unpaid: [CircleDashed, "text-ink-2"], paid: [CircleCheck, "text-good"], refunded: [Ban, "text-ink-2"],
  new: [CircleDashed, "text-warn"], contacted: [CircleDot, "text-brand-text"], closed: [CircleCheck, "text-good"],
  published: [Eye, "text-good"], draft: [EyeOff, "text-ink-2"],
};
export function Status({ value }: { value: string }) {
  const [Icon, tone] = LOOK[value] ?? [CircleDot, "text-ink-2"];
  return <span className={clsx("inline-flex items-center gap-1.5 font-semibold whitespace-nowrap", tone)}><Icon className="size-4" aria-hidden />{titleCase(value)}</span>;
}
