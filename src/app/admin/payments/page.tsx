import type { Metadata } from "next";

import { confirmManualPayment } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { transferReference } from "@/lib/manual-payments";
import { getStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Payments",
  robots: { index: false, follow: false },
};

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  await requireAdmin();
  const orders = (await getStore().listAllOrders()).filter(
    (order) => order.payment.provider === "manual-transfer" && !order.payment.paidAt,
  );

  return (
    <section>
      <p className="eyebrow">Payments</p>
      <h2 className="font-display mt-2 text-[22px] tracking-[-0.02em]">
        Bank transfers to confirm
      </h2>
      <p className="mt-1 text-[13px] text-slate-muted">
        Confirm only after the money is in the account. A short transfer is refused
        until the owner sets a rule for it.
      </p>

      {params.error ? (
        <p className="mt-4 rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
          {params.error}
        </p>
      ) : null}
      {params.saved ? (
        <p className="mt-4 rounded-[10px] bg-cream-200 px-3 py-2 text-[12.5px]">
          Payment confirmed and written to the audit log.
        </p>
      ) : null}

      <div className="mt-6 space-y-3">
        {orders.length === 0 ? (
          <p className="text-[13px] text-slate-muted">No transfers are waiting.</p>
        ) : null}

        {orders.map((order) => (
          <form key={order.id} action={confirmManualPayment} className="card grid gap-3 p-4 md:grid-cols-4">
            <input type="hidden" name="orderId" value={order.id} />
            <div>
              <p className="mono text-[12px]">{order.reference}</p>
              <p className="mt-1 text-[13px]">{order.guestEmail}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-slate-muted">Expected</p>
              <p className="mono mt-1 text-[13px]">{formatMoney(order.total, order.currency)}</p>
            </div>
            <div>
              <label className="label" htmlFor={`amount-${order.id}`}>
                Amount received
              </label>
              <input
                id={`amount-${order.id}`}
                name="amountReceived"
                type="number"
                min={0}
                step={1}
                className="field"
                required
              />
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn btn-navy w-full">
                Confirm {transferReference(order.reference)}
              </button>
            </div>
          </form>
        ))}
      </div>
    </section>
  );
}
