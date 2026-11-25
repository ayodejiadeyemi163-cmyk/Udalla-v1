"use client";

import { useEffect } from "react";

import { STORAGE_KEY } from "@/lib/onboarding/state";

/** Clears the browser draft once an order exists. */
export function ClearOnboardingDraft() {
  useEffect(() => {
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);
  return null;
}
