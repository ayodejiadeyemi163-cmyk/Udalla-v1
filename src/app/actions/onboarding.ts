"use server";

import { headers } from "next/headers";
import { z } from "zod";

import type { CountrySlug } from "@/config/countries";
import { getCatalog } from "@/lib/catalog";
import { getSessionUser, getVisitorId } from "@/lib/session";
import { getStore } from "@/lib/store";
import type { Draft, Person } from "@/lib/store/types";
import { checkoutStep, parseDraft } from "@/lib/onboarding/state";
import { clientKey } from "@/lib/rate-limit";
import { limitFor } from "@/lib/rate-limits";
import { checkRateLimitShared } from "@/lib/rate-limit-db";

const payloadSchema = z.object({
  draft: z.string().min(2).max(200_000),
});

export interface SaveDraftResult {
  ok: boolean;
  draftId?: string;
  message?: string;
}

/**
 * Saves the browser draft to the store once the visitor has an account.
 * Totals and prices are never taken from the browser: the service comes from
 * the catalog and the existing checkout recomputes the total before payment.
 */
export async function saveOnboardingDraft(payload: string): Promise<SaveDraftResult> {
  const requestHeaders = await headers();
  const limit = await checkRateLimitShared(
    clientKey(requestHeaders, "onboarding-save"),
    limitFor("onboarding-save"),
  );
  if (!limit.ok) {
    return { ok: false, message: "Too many saves. Try again in a minute." };
  }

  const parsed = payloadSchema.safeParse({ draft: payload });
  if (!parsed.success) return { ok: false, message: "The draft could not be read." };

  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to save your progress." };

  const draft = parseDraft(parsed.data.draft);
  if (!draft) return { ok: false, message: "The draft has expired. Start again." };
  if (!draft.country || !draft.service) {
    return { ok: false, message: "Choose a country and a service first." };
  }

  const catalog = await getCatalog();
  const service = catalog.services.find(
    (entry) => entry.slug === draft.service && entry.country === draft.country,
  );
  if (!service) return { ok: false, message: "That service is not available." };

  const visitorId = await getVisitorId();
  if (!visitorId) return { ok: false, message: "Reload the page and try again." };

  const people: Person[] = draft.people
    .filter((person) => person.name.trim().length > 0)
    .map((person) => ({
      id: person.id,
      name: person.name.trim(),
      email: user.email,
      role: draft.country === "united-kingdom" ? "director" : "member",
      ownership: person.ownership,
      address: person.address.trim(),
    }));

  const names = draft.names.map((name) => name.trim()).filter(Boolean);

  const record: Draft = {
    id: `draft_${service.slug}_${visitorId}`,
    visitorId,
    userId: user.id,
    country: draft.country as CountrySlug,
    service: service.slug,
    contactEmail: user.email,
    step: checkoutStep(draft),
    packageTier: draft.packageTier,
    addOns: [],
    business: {
      proposedNames: names,
      activity: "",
      address: draft.address.trim(),
      shareCapital: "",
      entityKind: service.entityLabel,
    },
    people,
    documents: draft.documents.map((entry) => ({
      name: entry.filename,
      size: entry.size,
      mime: entry.mime,
    })),
    documentsSkipped: false,
    consent: draft.consent,
    updatedAt: new Date().toISOString(),
  };

  await getStore().saveDraft(record);
  return { ok: true, draftId: record.id };
}
