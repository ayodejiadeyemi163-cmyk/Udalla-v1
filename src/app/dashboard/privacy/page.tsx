import Link from "next/link";
import { redirect } from "next/navigation";

import { requestAccountDeletion } from "@/app/actions/privacy";
import { retention } from "@/config/retention";
import { getSessionUser } from "@/lib/session";

export const metadata = {
  title: "Your data",
  robots: { index: false, follow: false },
};

export default async function DashboardPrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/privacy");
  const params = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] tracking-[-0.02em]">Your data</h1>
        <p className="mt-1 text-[13px] text-navy-950/70">
          Export your records, or ask us to delete your account.
        </p>
      </div>

      <section className="card p-6">
        <h2 className="font-display text-[20px] tracking-[-0.02em]">Export</h2>
        <p className="mt-2 text-[13px] text-navy-950/70">
          A JSON file with your profile, orders, matters and file list.
        </p>
        <Link href="/api/me/export" className="btn btn-outline mt-4">
          Download my data
        </Link>
      </section>

      <section className="card p-6">
        <h2 className="font-display text-[20px] tracking-[-0.02em]">Deletion</h2>
        <p className="mt-2 text-[13px] text-navy-950/70">
          We delete account data within {retention.deletionRequestDays} days. Filing records are
          kept for {retention.orderYears} years where the law requires it.
        </p>
        {params.sent ? (
          <p className="mt-3 rounded-[10px] bg-navy-900/10 px-3 py-2 text-[12.5px] text-navy-900">
            Request received. We reply within {retention.deletionRequestDays} days.
          </p>
        ) : (
          <form action={requestAccountDeletion} className="mt-4">
            <label className="flex items-start gap-3 text-[12.5px] leading-relaxed text-navy-950/75">
              <input type="checkbox" name="confirm" className="mt-0.5 h-4 w-4 accent-navy-900" />
              <span>I understand that filing records may be kept where the law requires it.</span>
            </label>
            <button type="submit" className="btn btn-outline mt-4">
              Request deletion
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
