/**
 * Retention periods for personal data.
 *
 * One file so a policy change is a reviewable diff. The report lists these
 * periods as the owner's decision, not as legal advice.
 */
export const retention = {
  /** Order and filing records, six years after the last filing. */
  orderYears: 6,
  /** Document access log entries. */
  documentAuditYears: 2,
  /** Website and contact enquiries. */
  leadMonths: 24,
  /** Email outbox rows. */
  emailMonths: 24,
  /** Anonymous order drafts. */
  draftDays: 30,
  /** Deletion request handling window. */
  deletionRequestDays: 30,
} as const;

export type Retention = typeof retention;
