/**
 * Retention and deletion rules.
 *
 * The periods come from src/config/retention.ts. They are PROVISIONAL and not
 * lawyer reviewed. The job purges what has expired and processes open "delete
 * my data" requests. Order and payment records are kept for six years; audit
 * rows are kept but no longer name the person.
 */

import { retention } from "@/config/retention";

export interface RetentionCutoffs {
  draftsBefore: string;
  leadsBefore: string;
  emailsBefore: string;
  auditBefore: string;
}

function monthsAgo(now: Date, months: number): Date {
  const date = new Date(now);
  date.setUTCMonth(date.getUTCMonth() - months);
  return date;
}

function daysAgo(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

function yearsAgo(now: Date, years: number): Date {
  const date = new Date(now);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date;
}

export function retentionCutoffs(now: Date = new Date()): RetentionCutoffs {
  return {
    draftsBefore: daysAgo(now, retention.draftDays).toISOString(),
    leadsBefore: monthsAgo(now, retention.leadMonths).toISOString(),
    emailsBefore: monthsAgo(now, retention.emailMonths).toISOString(),
    auditBefore: yearsAgo(now, retention.documentAuditYears).toISOString(),
  };
}

/** The oldest order date we must keep. Older records are out of scope. */
export function orderKeepAfter(now: Date = new Date()): string {
  return yearsAgo(now, retention.orderYears).toISOString();
}

export async function pseudonymFor(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`deleted:${userId}`),
  );
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `deleted-${hex.slice(0, 16)}`;
}

export interface PurgeCounts {
  drafts: number;
  leads: number;
  emails: number;
  audit: number;
}

export interface DeletionRequestRow {
  id: string;
  userId: string;
  email: string;
}

export interface PurgeStore {
  purgeExpired(cutoffs: RetentionCutoffs): Promise<PurgeCounts>;
  listOpenDeletionRequests(): Promise<DeletionRequestRow[]>;
  purgeUser(input: {
    userId: string;
    email: string;
    pseudonym: string;
  }): Promise<Omit<PurgeCounts, "audit"> & { auditPseudonymised: number }>;
  completeDeletionRequest(id: string): Promise<void>;
}

export interface RetentionReport extends PurgeCounts {
  deletionRequests: number;
  pseudonyms: string[];
}

/**
 * Purges expired rows, then handles each open deletion request.
 * What is kept after a deletion: order and payment records for six years, and
 * audit rows with the actor replaced by a pseudonym. Everything else tied to
 * the person is removed.
 */
export async function runRetention(
  store: PurgeStore,
  now: Date = new Date(),
): Promise<RetentionReport> {
  const expired = await store.purgeExpired(retentionCutoffs(now));
  const requests = await store.listOpenDeletionRequests();
  const pseudonyms: string[] = [];
  let drafts = expired.drafts;
  let leads = expired.leads;
  let emails = expired.emails;
  let audit = expired.audit;

  for (const request of requests) {
    const pseudonym = await pseudonymFor(request.userId);
    const result = await store.purgeUser({
      userId: request.userId,
      email: request.email,
      pseudonym,
    });
    drafts += result.drafts;
    leads += result.leads;
    emails += result.emails;
    audit += result.auditPseudonymised;
    pseudonyms.push(pseudonym);
    await store.completeDeletionRequest(request.id);
  }

  return {
    drafts,
    leads,
    emails,
    audit,
    deletionRequests: requests.length,
    pseudonyms,
  };
}
