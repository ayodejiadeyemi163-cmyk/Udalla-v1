/**
 * Onboarding draft state machine.
 *
 * Plain data and plain functions, so the whole flow can be tested without a
 * browser. A guest can finish screens 1 to 5 here and nothing reaches the
 * server until the account step.
 */
import type { CountrySlug } from "@/config/countries";
import type { PackageTier } from "@/config/pricing";

export const ONBOARDING_VERSION = 1;
export const STORAGE_KEY = "udalla.onboarding.v1";
export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface OnboardingPerson {
  id: string;
  name: string;
  idType: string;
  address: string;
  ownership: number;
}

export interface OnboardingDocument {
  key: string;
  filename: string;
  size: number;
  mime: string;
}

export interface OnboardingDraft {
  version: number;
  updatedAt: string;
  screen: number;
  country: CountrySlug | null;
  service: string | null;
  packageTier: PackageTier;
  names: [string, string, string];
  people: OnboardingPerson[];
  address: string;
  documents: OnboardingDocument[];
  consent: boolean;
}

export type ScreenId =
  | "country"
  | "service"
  | "package"
  | "names"
  | "summary"
  | "account"
  | "person"
  | "address"
  | "document"
  | "consent"
  | "payment";

export interface Screen {
  id: ScreenId;
  personIndex?: number;
  documentKey?: string;
}

export const packageTiers: PackageTier[] = ["starter", "standard", "premium"];

function now(): string {
  return new Date().toISOString();
}

export function createDraft(input: {
  country?: CountrySlug | null;
  service?: string | null;
  packageTier?: PackageTier;
}): OnboardingDraft {
  return {
    version: ONBOARDING_VERSION,
    updatedAt: now(),
    screen: 0,
    country: input.country ?? null,
    service: input.service ?? null,
    packageTier: input.packageTier ?? "standard",
    names: ["", "", ""],
    people: [],
    address: "",
    documents: [],
    consent: false,
  };
}

/** Reads a stored draft. Anything stale, broken or from another version is dropped. */
export function parseDraft(raw: string | null, at = Date.now()): OnboardingDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<OnboardingDraft>;
    if (!value || value.version !== ONBOARDING_VERSION) return null;
    if (typeof value.updatedAt !== "string") return null;
    const updated = new Date(value.updatedAt).getTime();
    if (!Number.isFinite(updated) || at - updated > DRAFT_TTL_MS) return null;
    if (!Array.isArray(value.names) || value.names.length !== 3) return null;
    if (!Array.isArray(value.people) || !Array.isArray(value.documents)) return null;
    return {
      version: ONBOARDING_VERSION,
      updatedAt: value.updatedAt,
      screen: typeof value.screen === "number" ? Math.max(0, value.screen) : 0,
      country: value.country ?? null,
      service: value.service ?? null,
      packageTier:
        value.packageTier && packageTiers.includes(value.packageTier)
          ? value.packageTier
          : "standard",
      names: [value.names[0] ?? "", value.names[1] ?? "", value.names[2] ?? ""],
      people: value.people,
      address: value.address ?? "",
      documents: value.documents,
      consent: value.consent === true,
    };
  } catch {
    return null;
  }
}

export function serializeDraft(draft: OnboardingDraft): string {
  return JSON.stringify({ ...draft, updatedAt: draft.updatedAt });
}

/** The screens in order. Document keys come from the chosen service. */
export function buildScreens(draft: OnboardingDraft, documentKeys: string[]): Screen[] {
  const screens: Screen[] = [
    { id: "country" },
    { id: "service" },
    { id: "package" },
    { id: "names" },
    { id: "summary" },
    { id: "account" },
  ];
  const people = Math.max(1, draft.people.length);
  for (let index = 0; index < people; index += 1) {
    screens.push({ id: "person", personIndex: index });
  }
  screens.push({ id: "address" });
  for (const key of documentKeys) screens.push({ id: "document", documentKey: key });
  screens.push({ id: "consent" });
  screens.push({ id: "payment" });
  return screens;
}

export function currentScreen(
  draft: OnboardingDraft,
  documentKeys: string[],
): { screen: Screen; index: number; total: number } {
  const screens = buildScreens(draft, documentKeys);
  const index = Math.min(Math.max(0, draft.screen), screens.length - 1);
  return { screen: screens[index]!, index, total: screens.length };
}

export function next(draft: OnboardingDraft, documentKeys: string[]): OnboardingDraft {
  const screens = buildScreens(draft, documentKeys);
  return {
    ...draft,
    screen: Math.min(draft.screen + 1, screens.length - 1),
    updatedAt: now(),
  };
}

export function back(draft: OnboardingDraft): OnboardingDraft {
  return { ...draft, screen: Math.max(0, draft.screen - 1), updatedAt: now() };
}

export function goTo(draft: OnboardingDraft, index: number): OnboardingDraft {
  return { ...draft, screen: Math.max(0, index), updatedAt: now() };
}

/**
 * A country change resets every later choice. The answers are about a service
 * in the old country, so keeping them would file the wrong thing.
 */
export function setCountry(
  draft: OnboardingDraft,
  country: CountrySlug,
): { draft: OnboardingDraft; reset: boolean } {
  if (draft.country === country) return { draft, reset: false };
  return {
    draft: {
      ...draft,
      country,
      service: null,
      packageTier: "standard",
      people: [],
      documents: [],
      consent: false,
      updatedAt: now(),
    },
    reset: true,
  };
}

export function setService(draft: OnboardingDraft, service: string): OnboardingDraft {
  if (draft.service === service) return draft;
  return { ...draft, service, people: [], documents: [], consent: false, updatedAt: now() };
}

export function setPackage(draft: OnboardingDraft, packageTier: PackageTier): OnboardingDraft {
  return { ...draft, packageTier, updatedAt: now() };
}

export function setName(
  draft: OnboardingDraft,
  index: 0 | 1 | 2,
  value: string,
): OnboardingDraft {
  const names: [string, string, string] = [...draft.names];
  names[index] = value;
  return { ...draft, names, updatedAt: now() };
}

function ensurePerson(draft: OnboardingDraft, index: number): OnboardingPerson[] {
  const people = [...draft.people];
  while (people.length <= index) {
    people.push({
      id: `person_${people.length + 1}`,
      name: "",
      idType: "",
      address: "",
      ownership: people.length === 0 ? 100 : 0,
    });
  }
  return people;
}

export function setPerson(
  draft: OnboardingDraft,
  index: number,
  patch: Partial<OnboardingPerson>,
): OnboardingDraft {
  const people = ensurePerson(draft, index);
  people[index] = { ...people[index]!, ...patch };
  return { ...draft, people, updatedAt: now() };
}

export function addPerson(draft: OnboardingDraft): OnboardingDraft {
  const people = ensurePerson(draft, Math.max(0, draft.people.length - 1));
  people.push({
    id: `person_${people.length + 1}`,
    name: "",
    idType: "",
    address: "",
    ownership: 0,
  });
  return { ...draft, people, updatedAt: now() };
}

export function removePerson(draft: OnboardingDraft, index: number): OnboardingDraft {
  if (draft.people.length <= 1) return draft;
  const people = draft.people.filter((_, position) => position !== index);
  return { ...draft, people, updatedAt: now() };
}

export function setAddress(draft: OnboardingDraft, address: string): OnboardingDraft {
  return { ...draft, address, updatedAt: now() };
}

export function setDocument(
  draft: OnboardingDraft,
  key: string,
  document: Omit<OnboardingDocument, "key">,
): OnboardingDraft {
  const documents = draft.documents.filter((entry) => entry.key !== key);
  documents.push({ key, ...document });
  return { ...draft, documents, updatedAt: now() };
}

export function clearDocument(draft: OnboardingDraft, key: string): OnboardingDraft {
  return {
    ...draft,
    documents: draft.documents.filter((entry) => entry.key !== key),
    updatedAt: now(),
  };
}

export function setConsent(draft: OnboardingDraft, consent: boolean): OnboardingDraft {
  return { ...draft, consent, updatedAt: now() };
}

export function ownershipTotal(people: OnboardingPerson[]): number {
  return people.reduce((sum, person) => sum + (Number.isFinite(person.ownership) ? person.ownership : 0), 0);
}

/** Every screen that must pass before the account is made. */
export function isGuestReady(draft: OnboardingDraft): boolean {
  return Boolean(
    draft.country &&
      draft.service &&
      draft.names[0].trim().length >= 2,
  );
}

/**
 * The first unfinished screen. Used to resume after a refresh and to point the
 * dashboard at the next step.
 */
export function resumeIndex(
  draft: OnboardingDraft,
  documentKeys: string[],
  signedIn = false,
): number {
  const screens = buildScreens(draft, documentKeys);
  for (let index = 0; index < screens.length; index += 1) {
    const screen = screens[index]!;
    // The account step always needs an action while the visitor is a guest.
    if (screen.id === "account" && !signedIn) return index;
    if (screenError(draft, screen, documentKeys)) return index;
  }
  return screens.length - 1;
}

function personError(
  draft: OnboardingDraft,
  screen: Screen,
  documentKeys: string[],
): string | null {
  const index = screen.personIndex ?? 0;
  const person = draft.people[index];
  if (!person || person.name.trim().length < 2) return "Add this person's full name.";
  if (!person.idType.trim()) return "Choose an ID type.";
  if (person.address.trim().length < 4) return "Add this person's address.";
  if (!Number.isFinite(person.ownership) || person.ownership < 1 || person.ownership > 100) {
    return "Ownership must be between 1 and 100 percent.";
  }
  const total = ownershipTotal(ensurePerson(draft, index));
  if (total > 100) return "Ownership adds up to more than 100 percent.";
  const people = Math.max(1, draft.people.length);
  if (index === people - 1 && total !== 100) {
    return "Ownership must add up to 100 percent.";
  }
  void documentKeys;
  return null;
}

/** Inline message for the current screen, or null when it can be left. */
export function screenError(
  draft: OnboardingDraft,
  screen: Screen,
  documentKeys: string[] = [],
): string | null {
  switch (screen.id) {
    case "country":
      return draft.country ? null : "Choose where the company is registered.";
    case "service":
      return draft.service ? null : "Choose what you are starting.";
    case "package":
      return packageTiers.includes(draft.packageTier) ? null : "Choose a package.";
    case "names":
      return draft.names[0].trim().length >= 2 ? null : "Add your first company name.";
    case "summary":
      return isGuestReady(draft) ? null : "Check your choices before saving.";
    case "account":
      return null;
    case "person":
      return personError(draft, screen, documentKeys);
    case "address":
      return draft.address.trim().length >= 5 ? null : "Add the registered address.";
    case "document": {
      const key = screen.documentKey ?? "";
      return draft.documents.some((entry) => entry.key === key)
        ? null
        : "Add this document to continue.";
    }
    case "consent":
      return draft.consent ? null : "Tick the consent box to continue.";
    case "payment":
      return null;
    default:
      return null;
  }
}

export function headingFor(screen: Screen): string {
  switch (screen.id) {
    case "country":
      return "Where is it registered?";
    case "service":
      return "What are you starting?";
    case "package":
      return "Pick a package.";
    case "names":
      return "Name your company.";
    case "summary":
      return "Your plan is ready.";
    case "account":
      return "Save your progress.";
    case "person":
      return "Who owns this company?";
    case "address":
      return "Where will it be registered?";
    case "document":
      return "Add a document.";
    case "consent":
      return "Confirm and continue.";
    case "payment":
      return "Payment.";
    default:
      return "";
  }
}

/** Maps the draft onto the existing checkout step numbers for the store. */
export function checkoutStep(draft: OnboardingDraft): number {
  if (draft.consent) return 6;
  if (draft.documents.length > 0) return 5;
  if (draft.people.length > 0) return 4;
  return 2;
}
