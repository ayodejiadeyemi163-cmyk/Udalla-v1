import "server-only";

import { sendEmail } from "@/lib/mail";
import { sendDueReminders } from "@/lib/reminders-core";
import { getStore } from "@/lib/store";

/**
 * Sends the 30 day and 7 day reminders for every deadline in the window.
 * Each reminder is keyed by template and renewal id, so re-running is safe.
 */
export async function runReminders(): Promise<number> {
  const store = getStore();
  return sendDueReminders({
    listRenewals: (withinDays) => store.listRenewals(withinDays),
    listEmails: () => store.listEmails(),
    send: (email) => sendEmail(email),
  });
}
