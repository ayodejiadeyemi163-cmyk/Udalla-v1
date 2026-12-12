import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { brand } from "@/config/brand";
import { formatMoney } from "@/lib/money";
import { MANUAL_BANK_DETAILS, transferReference } from "@/lib/manual-payments";
import { getStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Pay by bank transfer",
  robots: { index: false, follow: false },
};

export default async function ManualTransferPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const order = await getStore().getOrderByReference(reference);

  if (!order || order.payment.provider !== "manual-transfer") notFound();

  const paid = Boolean(order.payment.paidAt);
  const rows = [
    { label: "Bank", value: MANUAL_BANK_DETAILS.bankName },
    { label: "Account name", value: MANUAL_BANK_DETAILS.accountName },
    { label: "Account number", value: MANUAL_BANK_DETAILS.accountNumber },
    { label: "Routing number", value: MANUAL_BANK_DETAILS.routingNumber },
    { label: "Amount", value: formatMoney(order.total, order.currency) },
    { label: "Reference", value: transferReference(order.reference) },
  ];

  return (
    <section className="bg-cream-50">
      <div className="wrap max-w-2xl py-14">
        <p className="eyebrow">Order {order.reference}</p>
        <h1 className="display mt-3 text-[clamp(1.8rem,1.5rem+1.4vw,2.6rem)]">
          {paid ? "Transfer confirmed" : "Pay by bank transfer"}
        </h1>

        {paid ? (
          <p className="mt-4 text-[14px] text-slate-muted">
            We have confirmed your transfer. Your filing starts now and the dashboard
            shows every stage.
          </p>
        ) : (
          <p className="mt-4 text-[14px] text-slate-muted">
            Send the exact amount with the reference below. Your order stays awaiting
            payment until the team confirms the transfer.
          </p>
        )}

        <div className="card mt-6 divide-y divide-cream-300">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-4 px-5 py-3.5">
              <p className="text-[11px] uppercase tracking-[0.12em] text-slate-muted">
                {row.label}
              </p>
              <p className="mono max-w-[28ch] break-all text-right text-[13px]">{row.value}</p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[12.5px] text-slate-muted">{MANUAL_BANK_DETAILS.note}</p>

        {!paid ? (
          <p className="mt-6 rounded-[10px] bg-cream-200 px-3 py-2 text-[12.5px]">
            After you send the transfer, reply to the order email with the receipt.
            Questions go to {brand.supportEmail}.
          </p>
        ) : null}

        <Link href="/dashboard" className="btn btn-navy mt-8 inline-flex">
          Go to your dashboard
        </Link>
      </div>
    </section>
  );
}
