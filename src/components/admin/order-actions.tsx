"use client";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { NEXT_STATUS, PAYMENT_STATUSES, titleCase, type OrderStatus } from "@/lib/constants";
import { Modal, Select, TextField } from "../ui";
import { useAction } from "./actions";

const VERB: Record<OrderStatus, string> = { pending: "Reopen", confirmed: "Confirm order", packed: "Mark as packed", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order" };

export function OrderActions({ id, status, paymentStatus }: { id: number; status: OrderStatus; paymentStatus: string }) {
  const { run, busy } = useAction();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const move = async (next: OrderStatus) => {
    if (await run(async () => { await api(`/api/admin/orders/${id}`, "PATCH", { status: next, note }); return true; }, `Order is now ${next}`)) { setNote(""); setAsking(false); }
  };
  const next = NEXT_STATUS[status];
  return (
    <div className="grid gap-4">
      {next.length > 0 ? (
        <>
          <TextField label="Note for the history" optional value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {next.filter((s) => s !== "cancelled").map((s, i) => <button key={s} type="button" disabled={busy} className={`btn ${i ? "btn-quiet" : "btn-primary"}`} onClick={() => move(s)}>{VERB[s]}</button>)}
            {next.includes("cancelled") && <button type="button" disabled={busy} className="btn btn-danger" onClick={() => setAsking(true)}>Cancel order</button>}
          </div>
        </>
      ) : <p className="text-ink-2">This order is {status}, so its status is final.</p>}
      <Select label="Payment" value={paymentStatus} disabled={busy} onChange={(e) => run(() => api(`/api/admin/orders/${id}`, "PATCH", { paymentStatus: e.target.value }), "Payment status updated")}>
        {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
      </Select>
      <Modal open={asking} onClose={() => setAsking(false)} title="Cancel this order?">
        <p>The phones go back into stock. A cancelled order can&rsquo;t be reopened.</p>
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>Keep order</button><button type="button" className="btn btn-danger" disabled={busy} onClick={() => move("cancelled")}>Cancel order</button></div>
      </Modal>
    </div>
  );
}
