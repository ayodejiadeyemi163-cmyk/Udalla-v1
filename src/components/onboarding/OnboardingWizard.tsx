"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { payWithTestGateway } from "@/app/actions/checkout";
import { previewSignIn } from "@/app/actions/auth";
import { saveOnboardingDraft } from "@/app/actions/onboarding";
import type { CountrySlug } from "@/config/countries";
import type { CurrencyCode, PackageTier } from "@/config/pricing";
import { formatMoney } from "@/lib/money";
import {
  addPerson,
  back,
  createDraft,
  currentScreen,
  goTo,
  headingFor,
  next,
  ownershipTotal,
  parseDraft,
  removePerson,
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
  STORAGE_KEY,
  type OnboardingDraft,
  type OnboardingPerson,
  type Screen,
} from "@/lib/onboarding/state";

export interface OnboardingService {
  slug: string;
  country: CountrySlug;
  name: string;
  label: string;
  description: string;
  currency: CurrencyCode;
  governmentFee: number;
  governmentFeeWaived: boolean;
  governmentFeeLabel: string;
  includes: string[];
  packages: { tier: PackageTier; name: string; price: number; features: string[] }[];
  documents: string[];
}

export interface OnboardingWizardProps {
  services: OnboardingService[];
  initial: {
    country: CountrySlug | null;
    service: string | null;
    packageTier: PackageTier | null;
  };
  signedIn: boolean;
  userEmail: string | null;
  preview: boolean;
  loginPath: string;
  /** False on a live deployment without Stripe keys: the test gateway is refused. */
  paymentsAvailable: boolean;
}

const ID_TYPES = ["Passport", "National ID", "Driving licence"];

function ChoiceCard({
  title,
  detail,
  selected,
  onSelect,
}: {
  title: string;
  detail?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`group flex w-full items-center justify-between gap-4 rounded-[16px] border p-4 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] ${
        selected
          ? "border-emerald-600 bg-emerald-50 shadow-soft"
          : "border-cream-300 bg-cream-50 hover:border-navy-900/40"
      }`}
    >
      <span>
        <span className="block font-display text-[19px] tracking-[-0.02em]">{title}</span>
        {detail ? (
          <span className="mt-1 block text-[12.5px] leading-relaxed text-slate-muted">
            {detail}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden="true"
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
          selected ? "border-emerald-600 bg-emerald-600 text-cream-50" : "border-navy-950/20"
        }`}
      >
        {selected ? (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path
              d="m2.5 6.2 2.3 2.3L9.5 3.6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
    </button>
  );
}

export function OnboardingWizard({
  services,
  initial,
  signedIn,
  userEmail,
  preview,
  loginPath,
  paymentsAvailable,
}: OnboardingWizardProps) {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [resume, setResume] = useState<OnboardingDraft | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<number | null>(null);
  const paymentSaved = useRef(false);

  const chosen = useMemo(
    () => services.find((service) => service.slug === draft?.service) ?? null,
    [services, draft?.service],
  );
  const documentKeys = useMemo(() => chosen?.documents ?? [], [chosen]);
  const info = draft ? currentScreen(draft, documentKeys) : null;
  const screen: Screen | null = info?.screen ?? null;
  const index = info?.index ?? 0;
  const total = info?.total ?? 1;
  const packages = chosen?.packages ?? [];
  const pack = packages.find((entry) => entry.tier === draft?.packageTier) ?? packages[1];
  const serviceFee = pack?.price ?? 0;
  const governmentFee = chosen && !chosen.governmentFeeWaived ? chosen.governmentFee : 0;
  const totalPrice = serviceFee + governmentFee;
  const currency = chosen?.currency ?? "GBP";
  const peopleCount = Math.max(1, draft?.people.length ?? 1);

  const persist = useCallback(
    async (value: OnboardingDraft) => {
      if (!signedIn) return { ok: false as const, message: "Sign in to save your progress." };
      setSaving(true);
      const result = await saveOnboardingDraft(serializeDraft(value));
      setSaving(false);
      if (result.ok && result.draftId) setSavedDraftId(result.draftId);
      return result;
    },
    [signedIn],
  );

  // Load the browser draft once. A saved draft from this browser is offered,
  // never applied silently. The account step links back with resume=1.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const stored = parseDraft(window.localStorage.getItem(STORAGE_KEY));
      if (stored && stored.screen > 0) {
        setResume(stored);
        if (params.get("resume") === "1") setDraft(stored);
        return;
      }
      setDraft(
        createDraft({
          country: initial.country,
          service: initial.service,
          packageTier: initial.packageTier ?? "standard",
        }),
      );
    }, 0);
    return () => window.clearTimeout(id);
  }, [initial.country, initial.service, initial.packageTier]);

  // Keep the draft in the browser only. Nothing reaches the store before the
  // account step.
  useEffect(() => {
    if (!draft) return;
    window.localStorage.setItem(STORAGE_KEY, serializeDraft(draft));
  }, [draft]);

  useEffect(() => {
    if (!screen) return;
    headingRef.current?.focus();
    const id = window.setTimeout(() => {
      setUploadPct(0);
      setError("");
    }, 0);
    return () => window.clearTimeout(id);
  }, [screen?.id, screen?.personIndex, screen?.documentKey, index, screen]);

  // The payment screen needs the saved draft, so save it on arrival if a reload
  // landed here directly.
  useEffect(() => {
    if (!draft || !signedIn || screen?.id !== "payment" || savedDraftId || paymentSaved.current) {
      return;
    }
    paymentSaved.current = true;
    void persist(draft);
  }, [draft, signedIn, screen?.id, savedDraftId, persist]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const advance = useCallback(async () => {
    if (!draft || !screen) return;
    const message = screenError(draft, screen, documentKeys);
    if (message) {
      setError(message);
      return;
    }
    if (index >= 5 && screen.id !== "payment" && signedIn) {
      const result = await persist(draft);
      if (!result.ok) {
        setError(result.message ?? "Your progress could not be saved. Try again.");
        return;
      }
    }
    setError("");
    setDraft(next(draft, documentKeys));
  }, [draft, screen, index, documentKeys, signedIn, persist]);

  const autoAdvance = useCallback(
    (value: OnboardingDraft) => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setError("");
        setDraft(next(value, documentKeys));
      }, 220);
    },
    [documentKeys],
  );

  const chooseCountry = (country: CountrySlug) => {
    if (!draft) return;
    const { draft: updated, reset } = setCountry(draft, country);
    setDraft(updated);
    if (reset) setNotice("Country changed. Choose your service again.");
    else setNotice("");
    autoAdvance(updated);
  };

  const chooseService = (service: string) => {
    if (!draft) return;
    const updated = setService(draft, service);
    setDraft(updated);
    autoAdvance(updated);
  };

  const choosePackage = (tier: PackageTier) => {
    if (!draft) return;
    const updated = setPackage(draft, tier);
    setDraft(updated);
    autoAdvance(updated);
  };

  const onChoiceKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    );
    const current = buttons.findIndex((button) => button === document.activeElement);
    const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
    const target = (current + delta + buttons.length) % buttons.length;
    buttons[target]?.focus();
  };

  if (resume && !draft) {
    const resumeInfo = currentScreen(resume, []);
    return (
      <section className="bg-cream-50">
        <div className="wrap max-w-2xl py-14 md:py-20">
          <p className="eyebrow">Saved on this device</p>
          <h1 className="display mt-3 text-[clamp(2rem,1.6rem+1.8vw,2.9rem)]">
            Continue where you left off.
          </h1>
          <p className="mt-3 text-[15px] text-navy-950/70">
            {headingFor(resumeInfo.screen)} Step {resumeInfo.index + 1} of{" "}
            {resumeInfo.total}.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setDraft(resume);
                setResume(null);
              }}
            >
              Continue
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                window.localStorage.removeItem(STORAGE_KEY);
                setResume(null);
                setDraft(
                  createDraft({
                    country: initial.country,
                    service: initial.service,
                    packageTier: initial.packageTier ?? "standard",
                  }),
                );
              }}
            >
              Start over
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!draft || !screen) {
    return (
      <section className="bg-cream-50">
        <div className="wrap max-w-2xl py-14 md:py-20">
          <div className="h-1.5 w-full rounded-full bg-cream-200" aria-hidden="true" />
          <div className="mt-8 h-8 w-2/3 rounded bg-cream-200/70" aria-hidden="true" />
          <div className="mt-4 h-24 rounded-[16px] bg-cream-200/50" aria-hidden="true" />
        </div>
      </section>
    );
  }

  const isLastPerson =
    screen.id === "person" && (screen.personIndex ?? 0) === peopleCount - 1;
  const person: OnboardingPerson =
    draft.people[screen.personIndex ?? 0] ?? {
      id: `person_${(screen.personIndex ?? 0) + 1}`,
      name: "",
      idType: "",
      address: "",
      ownership: (screen.personIndex ?? 0) === 0 ? 100 : 0,
    };
  const continueLabel =
    screen.id === "summary"
      ? "Save your progress"
      : screen.id === "consent"
        ? "Continue to payment"
        : screen.id === "account"
          ? signedIn
            ? "Save your progress"
            : "Continue"
          : "Continue";

  return (
    <section className="bg-cream-50">
      <div className="wrap max-w-2xl pb-28 pt-5 sm:pb-14 md:pt-8">
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-label="Onboarding progress"
          className="h-1.5 w-full overflow-hidden rounded-full bg-cream-200"
        >
          <div
            className="h-full origin-left rounded-full bg-emerald-600 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `scaleX(${(index + 1) / total})` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setError("");
              setNotice("");
              setDraft(back(draft));
            }}
            disabled={index === 0}
            aria-label="Back"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-cream-300 text-navy-900 transition disabled:opacity-30"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M10 3 5 8l5 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <p className="mono text-[11px] uppercase tracking-[0.14em] text-slate-muted">
            Step {index + 1} of {total}
          </p>
          <Link
            href={signedIn ? "/dashboard" : "/"}
            className="text-[12.5px] text-navy-900 underline decoration-cream-300 underline-offset-4"
          >
            Save and exit
          </Link>
        </div>

        <p aria-live="polite" className="sr-only">
          Step {index + 1} of {total}. {headingFor(screen)}
        </p>

        <div key={`${screen.id}-${screen.personIndex ?? ""}-${screen.documentKey ?? ""}`} className="onb-step mt-7 min-h-[380px]">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="display text-[clamp(1.9rem,1.5rem+2vw,2.9rem)] outline-none"
          >
            {screen.id === "person" && (screen.personIndex ?? 0) > 0
              ? "Who else owns it?"
              : headingFor(screen)}
          </h1>

          {notice ? (
            <p className="mt-4 rounded-[10px] bg-gold-100 px-3 py-2 text-[12.5px] text-navy-950">
              {notice}
            </p>
          ) : null}

          {screen.id === "country" ? (
            <div
              className="mt-6 grid gap-3"
              role="radiogroup"
              aria-label="Where is it registered?"
              onKeyDown={onChoiceKeys}
            >
              {[
                { slug: "united-kingdom" as CountrySlug, title: "United Kingdom", detail: "A private limited company at Companies House." },
                { slug: "united-states" as CountrySlug, title: "United States", detail: "A Delaware or Wyoming LLC." },
              ].map((option) => (
                <ChoiceCard
                  key={option.slug}
                  title={option.title}
                  detail={option.detail}
                  selected={draft.country === option.slug}
                  onSelect={() => chooseCountry(option.slug)}
                />
              ))}
            </div>
          ) : null}

          {screen.id === "service" ? (
            <div
              className="mt-6 grid gap-3"
              role="radiogroup"
              aria-label="What are you starting?"
              onKeyDown={onChoiceKeys}
            >
              {services
                .filter((entry) => entry.country === draft.country)
                .map((entry) => (
                  <ChoiceCard
                    key={entry.slug}
                    title={entry.name}
                    detail={entry.label}
                    selected={draft.service === entry.slug}
                    onSelect={() => chooseService(entry.slug)}
                  />
                ))}
            </div>
          ) : null}

          {screen.id === "package" ? (
            <div
              className="mt-6 grid gap-3"
              role="radiogroup"
              aria-label="Pick a package"
              onKeyDown={onChoiceKeys}
            >
              {packages.map((entry) => (
                <ChoiceCard
                  key={entry.tier}
                  title={`${entry.name} ${formatMoney(entry.price, currency)}`}
                  detail={entry.features.slice(0, 3).join(". ")}
                  selected={draft.packageTier === entry.tier}
                  onSelect={() => choosePackage(entry.tier)}
                />
              ))}
            </div>
          ) : null}

          {screen.id === "package" ? (
            <p className="mt-5 flex items-baseline justify-between border-t border-cream-300 pt-4" aria-live="polite">
              <span className="text-[13px] text-slate-muted">Total so far</span>
              <span className="mono text-[19px]">
                {formatMoney(totalPrice, currency)}
              </span>
            </p>
          ) : null}

          {screen.id === "names" ? (
            <div className="mt-6 grid gap-4">
              {[0, 1, 2].map((position) => (
                <div key={position}>
                  <label className="label" htmlFor={`onb-name-${position}`}>
                    {position === 0 ? "First choice" : position === 1 ? "Second choice" : "Third choice"}
                  </label>
                  <input
                    id={`onb-name-${position}`}
                    className="field"
                    value={draft.names[position as 0 | 1 | 2]}
                    maxLength={80}
                    required={position === 0}
                    onChange={(event) =>
                      setDraft(setName(draft, position as 0 | 1 | 2, event.target.value))
                    }
                  />
                  {position === 0 && !draft.names[0] ? (
                    <p className="mt-1 text-[12px] text-slate-muted">This one is required.</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {screen.id === "summary" ? (
            <div className="mt-6">
              <div className="onb-check grid h-10 w-10 place-items-center rounded-full bg-emerald-600 text-cream-50">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="m4.5 10.5 3.6 3.6 7.4-8.2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <dl className="card mt-5 divide-y divide-cream-300 p-5 text-[13.5px]">
                <div className="flex justify-between gap-4 pb-3">
                  <dt className="text-slate-muted">Country</dt>
                  <dd>{draft.country === "united-kingdom" ? "United Kingdom" : "United States"}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-slate-muted">Service</dt>
                  <dd className="text-right">{chosen?.name}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-slate-muted">Package</dt>
                  <dd className="capitalize">{pack?.name ?? draft.packageTier}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-slate-muted">Company name</dt>
                  <dd className="text-right">{draft.names[0]}</dd>
                </div>
                <div className="flex justify-between gap-4 pt-3">
                  <dt className="text-slate-muted">Total</dt>
                  <dd className="mono">{formatMoney(totalPrice, currency)}</dd>
                </div>
              </dl>
              <ul className="mt-5 grid gap-2">
                {(chosen?.includes ?? []).map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[13px] text-navy-950/80">
                    <span aria-hidden="true" className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-emerald-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {screen.id === "account" ? (
            <div className="mt-6">
              {signedIn ? (
                <div className="card p-5">
                  <p className="text-[14px]">
                    Signed in as <span className="font-medium">{userEmail}</span>
                  </p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-slate-muted">
                    Your choices are saved to this account and you can pick up on any device.
                  </p>
                </div>
              ) : preview ? (
                <form action={previewSignIn} className="card p-5">
                  <input type="hidden" name="next" value={loginPath} />
                  <label className="label" htmlFor="onb-email">
                    Email
                  </label>
                  <input
                    id="onb-email"
                    name="email"
                    type="email"
                    className="field"
                    autoComplete="email"
                    required
                  />
                  <p className="mt-2 text-[12px] text-slate-muted">
                    Preview sign in. No mail is sent.
                  </p>
                  <button type="submit" className="btn btn-primary mt-4 w-full">
                    Save my progress
                  </button>
                </form>
              ) : (
                <Link href={`/login?next=${encodeURIComponent(loginPath)}`} className="btn btn-primary w-full">
                  Save my progress
                </Link>
              )}
            </div>
          ) : null}

          {screen.id === "person" ? (
            <div className="mt-6 grid gap-4">
              <div>
                <label className="label" htmlFor="onb-person-name">
                  Full name
                </label>
                <input
                  id="onb-person-name"
                  className="field"
                  value={person.name}
                  maxLength={80}
                  onChange={(event) =>
                    setDraft(
                      setPerson(draft, screen.personIndex ?? 0, { name: event.target.value }),
                    )
                  }
                />
              </div>
              <div>
                <label className="label" htmlFor="onb-person-id">
                  ID type
                </label>
                <select
                  id="onb-person-id"
                  className="field"
                  value={person.idType}
                  onChange={(event) =>
                    setDraft(
                      setPerson(draft, screen.personIndex ?? 0, { idType: event.target.value }),
                    )
                  }
                >
                  <option value="">Choose one</option>
                  {ID_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="onb-person-address">
                  Address
                </label>
                <input
                  id="onb-person-address"
                  className="field"
                  value={person.address}
                  maxLength={200}
                  onChange={(event) =>
                    setDraft(
                      setPerson(draft, screen.personIndex ?? 0, { address: event.target.value }),
                    )
                  }
                />
              </div>
              <div>
                <label className="label" htmlFor="onb-person-ownership">
                  Ownership percent
                </label>
                <input
                  id="onb-person-ownership"
                  className="field mono"
                  inputMode="numeric"
                  value={String(person.ownership)}
                  onChange={(event) =>
                    setDraft(
                      setPerson(draft, screen.personIndex ?? 0, {
                        ownership: Number(event.target.value.replace(/[^0-9]/g, "")) || 0,
                      }),
                    )
                  }
                />
                <p className="mt-1 text-[12px] text-slate-muted" aria-live="polite">
                  Total {ownershipTotal(draft.people)} percent
                </p>
              </div>
              {isLastPerson ? (
                <button
                  type="button"
                  className="justify-self-start text-[13px] text-navy-900 underline decoration-cream-300 underline-offset-4"
                  onClick={() => {
                    const updated = addPerson(draft);
                    setDraft(goTo(updated, (screen.personIndex ?? 0) + 1));
                  }}
                >
                  Add another person
                </button>
              ) : (
                <button
                  type="button"
                  className="justify-self-start text-[13px] text-slate-muted underline decoration-cream-300 underline-offset-4"
                  onClick={() => setDraft(removePerson(draft, screen.personIndex ?? 0))}
                >
                  Remove this person
                </button>
              )}
            </div>
          ) : null}

          {screen.id === "address" ? (
            <div className="mt-6">
              <label className="label" htmlFor="onb-address">
                Registered address
              </label>
              <textarea
                id="onb-address"
                className="field min-h-28"
                value={draft.address}
                maxLength={300}
                onChange={(event) => setDraft(setAddress(draft, event.target.value))}
              />
              <p className="mt-2 text-[12px] text-slate-muted">
                A real address where statutory mail can be delivered.
              </p>
            </div>
          ) : null}

          {screen.id === "document" ? (
            <div className="mt-6">
              <div className="card p-5">
                <p className="text-[13.5px] font-medium">{screen.documentKey}</p>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  aria-label={screen.documentKey}
                  className="mt-4 block w-full text-[13px]"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file || !draft) return;
                    setUploadPct(5);
                    const started = window.setInterval(() => {
                      setUploadPct((value) => {
                        if (value >= 100) {
                          window.clearInterval(started);
                          return 100;
                        }
                        return Math.min(100, value + 19);
                      });
                    }, 90);
                    window.setTimeout(() => {
                      window.clearInterval(started);
                      setUploadPct(100);
                      setDraft(
                        setDocument(draft, screen.documentKey ?? "", {
                          filename: file.name,
                          size: file.size,
                          mime: file.type,
                        }),
                      );
                    }, 520);
                  }}
                />
                {uploadPct > 0 ? (
                  <div className="mt-4">
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-cream-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={uploadPct}
                      aria-label="File progress"
                    >
                      <div
                        className="h-full origin-left rounded-full bg-emerald-600 transition-transform duration-200"
                        style={{ transform: `scaleX(${uploadPct / 100})` }}
                      />
                    </div>
                    <p className="mt-2 text-[12px] text-slate-muted">
                      {uploadPct === 100 ? "File ready." : "Reading file."}
                    </p>
                  </div>
                ) : null}
                <p className="mt-3 text-[12px] leading-relaxed text-slate-muted">
                  Files stay on this device in this preview. The team asks for the original
                  after you pay.
                </p>
              </div>
            </div>
          ) : null}

          {screen.id === "consent" ? (
            <div className="mt-6">
              <label className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-cream-300 bg-cream-50 p-4">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 accent-emerald-600"
                  checked={draft.consent}
                  onChange={(event) => setDraft(setConsent(draft, event.target.checked))}
                />
                <span className="text-[13px] leading-relaxed">
                  I confirm these details are correct and I accept the{" "}
                  <Link href="/terms" className="underline underline-offset-4">
                    terms
                  </Link>{" "}
                  and the{" "}
                  <Link href="/privacy" className="underline underline-offset-4">
                    privacy notice
                  </Link>
                  .
                </span>
              </label>
            </div>
          ) : null}

          {screen.id === "payment" ? (
            <div className="mt-6">
              <dl className="card divide-y divide-cream-300 p-5 text-[13.5px]">
                <div className="flex justify-between pb-3">
                  <dt className="text-slate-muted">{pack?.name} package</dt>
                  <dd className="mono">{formatMoney(serviceFee, currency)}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-muted">{chosen?.governmentFeeLabel}</dt>
                  <dd className="mono">{formatMoney(governmentFee, currency)}</dd>
                </div>
                <div className="flex justify-between pt-3 text-[15px]">
                  <dt className="font-medium">Total</dt>
                  <dd className="mono">{formatMoney(totalPrice, currency)}</dd>
                </div>
              </dl>
              {paymentsAvailable ? (
                <>
                  <p className="mt-3 text-[12px] text-slate-muted">
                    Test payment. No money moves in this preview.
                  </p>
                  <form action={payWithTestGateway} className="mt-5">
                    <input type="hidden" name="draftId" value={savedDraftId ?? ""} />
                    <button
                      type="submit"
                      className="btn btn-primary w-full"
                      disabled={!savedDraftId}
                    >
                      Pay {formatMoney(totalPrice, currency)}
                    </button>
                  </form>
                </>
              ) : (
                <div className="mt-5">
                  <button type="button" className="btn btn-primary w-full" disabled>
                    Payments are not available yet.
                  </button>
                  <p className="mt-2 text-[12px] text-slate-muted">
                    Card payments are not connected on this deployment. Nothing is charged and
                    no order is created. Try again later or contact the team.
                  </p>
                </div>
              )}
            </div>
          ) : null}

          {error ? (
            <p className="mt-5 rounded-[10px] bg-danger-100 px-3 py-2 text-[13px] text-danger-600" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      {screen.id !== "payment" && !(screen.id === "account" && !signedIn) ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-cream-300 bg-cream-50/95 px-5 py-3 backdrop-blur sm:static sm:mt-2 sm:border-0 sm:bg-transparent sm:p-0">
          <div className="wrap max-w-2xl px-0">
            <button
              type="button"
              onClick={() => void advance()}
              disabled={saving}
              className="btn btn-primary w-full"
            >
              {saving ? "Saving" : continueLabel}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
