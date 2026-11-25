"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  currentScreen,
  headingFor,
  parseDraft,
  STORAGE_KEY,
  type OnboardingDraft,
} from "@/lib/onboarding/state";

/** Shows the unfinished browser draft on the dashboard. */
export function ResumePrompt() {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDraft(parseDraft(window.localStorage.getItem(STORAGE_KEY)));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  if (!draft || draft.screen === 0) return null;

  const info = currentScreen(draft, []);

  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <p className="eyebrow">Saved on this device</p>
        <p className="mt-1 font-display text-[21px] tracking-[-0.02em]">
          Continue where you left off
        </p>
        <p className="mt-1 text-[12.5px] text-slate-muted">
          Next: {headingFor(info.screen)} Step {info.index + 1} of {info.total}.
        </p>
      </div>
      <Link href="/start?resume=1" className="btn btn-primary">
        Continue
      </Link>
    </section>
  );
}
