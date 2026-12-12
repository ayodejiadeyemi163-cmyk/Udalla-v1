"use server";

import { redirect } from "next/navigation";

import { brand } from "@/config/brand";
import { retention } from "@/config/retention";
import { recordAudit } from "@/lib/audit";
import { sendEmail } from "@/lib/mail";
import { recordDeletionRequest } from "@/lib/retention-supabase";
import { getSessionUser } from "@/lib/session";

export async function requestAccountDeletion(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/dashboard/privacy");

  if (formData.get("confirm") !== "on") {
    redirect("/dashboard/privacy");
  }

  await recordDeletionRequest({ userId: user.id, email: user.email });

  await recordAudit({
    actorId: user.id,
    action: "account.deletion_requested",
    target: user.id,
    meta: { windowDays: String(retention.deletionRequestDays) },
  });

  await sendEmail({
    to: process.env.CONTACT_EMAIL || brand.contactEmail,
    subject: `Deletion request: ${user.email}`,
    template: "deletion-request",
    body: [
      `Account: ${user.email}`,
      `User id: ${user.id}`,
      `Requested: ${new Date().toISOString()}`,
      `Handle within ${retention.deletionRequestDays} days.`,
    ].join("\n"),
  });

  redirect("/dashboard/privacy?sent=1");
}
