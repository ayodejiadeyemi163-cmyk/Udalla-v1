/**
 * Reminder decisions, without any store or mail dependency, so the rule can be
 * tested directly. Each reminder is keyed by template and renewal id, which is
 * what stops a second run from sending the same reminder twice.
 */

export interface ReminderRenewal {
  id: string;
  label: string;
  dueAt: string;
  email: string;
}

export interface ReminderEmail {
  to: string;
  subject: string;
  template: string;
  body: string;
}

export interface ReminderSources {
  listRenewals(withinDays: number): Promise<ReminderRenewal[]>;
  listEmails(): Promise<{ template: string }[]>;
  send(email: ReminderEmail): Promise<void>;
}

export const REMINDER_WINDOW_DAYS = 31;

export function reminderDays(dueAt: string, now: number): number {
  return Math.round((new Date(dueAt).getTime() - now) / 86_400_000);
}

export async function sendDueReminders(
  sources: ReminderSources,
  now: number = Date.now(),
): Promise<number> {
  const renewals = await sources.listRenewals(REMINDER_WINDOW_DAYS);
  const sent = await sources.listEmails();
  const existing = new Set(sent.map((email) => email.template));
  let count = 0;

  for (const renewal of renewals) {
    if (!renewal.email) continue;
    const days = reminderDays(renewal.dueAt, now);
    if (days !== 30 && days !== 7) continue;

    const template = `reminder:${renewal.id}:${days}`;
    if (existing.has(template)) continue;

    await sources.send({
      to: renewal.email,
      subject: `Deadline in ${days} days: ${renewal.label}`,
      template,
      body: [
        `${renewal.label} is due on ${renewal.dueAt}, ${days} days from now.`,
        "",
        "Request the filing from your dashboard and we will confirm the government fee before anything is submitted.",
        "",
        "Yearly services are invoiced and reminded, never charged automatically.",
      ].join("\n"),
    });
    existing.add(template);
    count += 1;
  }

  return count;
}
