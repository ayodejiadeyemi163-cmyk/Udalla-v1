import { describe, expect, it } from "vitest";

import {
  DRAFT_TTL_MS,
  ONBOARDING_VERSION,
  addPerson,
  back,
  buildScreens,
  createDraft,
  currentScreen,
  isGuestReady,
  next,
  ownershipTotal,
  parseDraft,
  resumeIndex,
  screenError,
  serializeDraft,
  setAddress,
  setConsent,
  setCountry,
  setDocument,
  setName,
  setPackage,
  setPerson,
  setService,
} from "./state";

const DOCS = ["Identification", "Proof of address"];

function guestDraft() {
  let draft = createDraft({ country: "united-kingdom" });
  draft = setService(draft, "private-limited-company");
  draft = setPackage(draft, "premium");
  draft = setName(draft, 0, "Northline Studio Ltd");
  return draft;
}

describe("onboarding draft", () => {
  it("starts on the country screen with no answers", () => {
    const draft = createDraft({});
    expect(draft.screen).toBe(0);
    expect(draft.version).toBe(ONBOARDING_VERSION);
    expect(draft.country).toBeNull();
    expect(draft.people).toEqual([]);
    expect(draft.consent).toBe(false);
  });

  it("moves forward through the guest screens and stops on the account step", () => {
    let draft = guestDraft();
    expect(currentScreen(draft, DOCS).screen.id).toBe("country");

    draft = next(draft, DOCS);
    expect(currentScreen(draft, DOCS).screen.id).toBe("service");
    draft = next(draft, DOCS);
    expect(currentScreen(draft, DOCS).screen.id).toBe("package");
    draft = next(draft, DOCS);
    expect(currentScreen(draft, DOCS).screen.id).toBe("names");
    draft = next(draft, DOCS);
    expect(currentScreen(draft, DOCS).screen.id).toBe("summary");
    draft = next(draft, DOCS);
    expect(currentScreen(draft, DOCS).screen.id).toBe("account");
    expect(isGuestReady(draft)).toBe(true);
  });

  it("goes back without losing an answer", () => {
    let draft = guestDraft();
    draft = next(draft, DOCS);
    draft = next(draft, DOCS);
    draft = back(draft);
    expect(currentScreen(draft, DOCS).screen.id).toBe("service");
    expect(draft.country).toBe("united-kingdom");
    expect(draft.service).toBe("private-limited-company");
    expect(draft.packageTier).toBe("premium");
    expect(draft.names[0]).toBe("Northline Studio Ltd");
  });

  it("resumes at the first unanswered screen after a reload", () => {
    const draft = { ...createDraft({}), screen: 4 };
    expect(resumeIndex(draft, DOCS)).toBe(0);

    const ready = guestDraft();
    expect(resumeIndex(ready, DOCS)).toBe(5);
  });

  it("resets the later choices when the country changes, with a reset flag", () => {
    const before = guestDraft();
    const { draft, reset } = setCountry(before, "united-states");

    expect(reset).toBe(true);
    expect(draft.country).toBe("united-states");
    expect(draft.service).toBeNull();
    expect(draft.packageTier).toBe("standard");
    expect(draft.people).toEqual([]);
    expect(draft.documents).toEqual([]);
    expect(draft.names[0]).toBe("Northline Studio Ltd");
  });

  it("does not reset when the same country is chosen again", () => {
    const before = guestDraft();
    const { draft, reset } = setCountry(before, "united-kingdom");
    expect(reset).toBe(false);
    expect(draft).toBe(before);
  });

  it("adds ownership to a total and blocks a total that is not 100", () => {
    let draft = createDraft({ country: "united-kingdom" });
    draft = setPerson(draft, 0, { name: "Ada Obi", idType: "Passport", address: "London", ownership: 60 });
    draft = addPerson(draft);
    draft = setPerson(draft, 1, { name: "Tunde Obi", idType: "Passport", address: "London", ownership: 30 });

    expect(ownershipTotal(draft.people)).toBe(90);
    const personScreen = buildScreens(draft, DOCS).find(
      (screen) => screen.id === "person" && screen.personIndex === 1,
    )!;
    expect(screenError(draft, personScreen, DOCS)).toBe("Ownership must add up to 100 percent.");

    draft = setPerson(draft, 1, { ownership: 40 });
    expect(ownershipTotal(draft.people)).toBe(100);
    expect(screenError(draft, personScreen, DOCS)).toBeNull();
  });

  it("rejects ownership above 100 percent", () => {
    let draft = createDraft({ country: "united-kingdom" });
    draft = setPerson(draft, 0, { name: "Ada Obi", idType: "Passport", address: "London", ownership: 100 });
    draft = addPerson(draft);
    draft = setPerson(draft, 1, { name: "Tunde Obi", idType: "Passport", address: "London", ownership: 20 });
    const personScreen = buildScreens(draft, DOCS).find(
      (screen) => screen.id === "person" && screen.personIndex === 1,
    )!;
    expect(screenError(draft, personScreen, DOCS)).toBe(
      "Ownership adds up to more than 100 percent.",
    );
  });

  it("validates each screen on the same screen", () => {
    const draft = createDraft({});
    const country = buildScreens(draft, DOCS)[0]!;
    const names = buildScreens(draft, DOCS)[3]!;
    const address = buildScreens(draft, DOCS)[7]!;
    const consent = buildScreens(draft, DOCS).at(-2)!;

    expect(screenError(draft, country, DOCS)).toBe("Choose where the company is registered.");
    expect(screenError(guestDraft(), names, DOCS)).toBeNull();
    expect(screenError(draft, address, DOCS)).toBe("Add the registered address.");
    expect(screenError(draft, consent, DOCS)).toBe("Tick the consent box to continue.");
    expect(screenError(setConsent(draft, true), consent, DOCS)).toBeNull();
  });

  it("requires a document per document screen", () => {
    let draft = createDraft({ country: "united-kingdom" });
    const screens = buildScreens(draft, DOCS);
    const first = screens.find((screen) => screen.id === "document")!;
    expect(screenError(draft, first, DOCS)).toBe("Add this document to continue.");

    draft = setDocument(draft, "Identification", {
      filename: "passport.pdf",
      size: 2400,
      mime: "application/pdf",
    });
    expect(screenError(draft, first, DOCS)).toBeNull();
  });

  it("round trips through storage and drops a stale or broken draft", () => {
    const draft = guestDraft();
    const restored = parseDraft(serializeDraft(draft));
    expect(restored?.names[0]).toBe("Northline Studio Ltd");
    expect(restored?.country).toBe("united-kingdom");

    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{not json")).toBeNull();
    expect(parseDraft(JSON.stringify({ version: 99 }))).toBeNull();

    const old = { ...draft, updatedAt: new Date(Date.now() - DRAFT_TTL_MS - 1000).toISOString() };
    expect(parseDraft(JSON.stringify(old))).toBeNull();
  });

  it("builds the full screen list with one screen per person and document", () => {
    let draft = guestDraft();
    draft = setAddress(draft, "71 to 75 Shelton Street, London");
    draft = addPerson(draft);
    const screens = buildScreens(draft, DOCS);
    expect(screens.filter((screen) => screen.id === "person")).toHaveLength(2);
    expect(screens.filter((screen) => screen.id === "document")).toHaveLength(2);
    expect(screens[0]?.id).toBe("country");
    expect(screens.at(-1)?.id).toBe("payment");
  });
});
