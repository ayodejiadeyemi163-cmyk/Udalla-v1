/**
 * Failed challenge policy. Kept pure so the rules can be tested without a
 * database: five wrong codes lock the account for fifteen minutes.
 */

export const MAX_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;

export interface AttemptState {
  failedAttempts: number;
  lockedUntil: string | null;
}

export function isLocked(lockedUntil: string | null, now: number = Date.now()): boolean {
  if (!lockedUntil) return false;
  const until = new Date(lockedUntil).getTime();
  return Number.isFinite(until) && until > now;
}

export function afterFailure(state: AttemptState, now: number = Date.now()): AttemptState {
  const failedAttempts = state.failedAttempts + 1;
  if (failedAttempts >= MAX_ATTEMPTS) {
    return {
      failedAttempts,
      lockedUntil: new Date(now + LOCK_MINUTES * 60 * 1000).toISOString(),
    };
  }
  return { failedAttempts, lockedUntil: state.lockedUntil };
}

export function afterSuccess(): AttemptState {
  return { failedAttempts: 0, lockedUntil: null };
}
