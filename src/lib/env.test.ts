import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  configurationError,
  demoRefusedOnLiveDomain,
  isDemoMode,
} from "./env";

const LIVE = "https://udalla.org";
const PREVIEW = "https://site-47eca64bf48843c49e8be2cdd3730edc.freebuff.page";

beforeEach(() => {
  // No Supabase keys, so the store choice depends only on demo mode.
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("demo guard", () => {
  it("allows demo mode on a preview address", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PREVIEW);

    expect(demoRefusedOnLiveDomain()).toBe(false);
    expect(isDemoMode()).toBe(true);
    expect(configurationError()).toBeNull();
  });

  it("allows demo mode on any address except the live domain", () => {
    vi.stubEnv("DEMO_MODE", "true");
    for (const address of [
      "http://localhost:3000",
      "https://udalla-v1-git-finish-pass.vercel.app",
      "http://127.0.0.1:8787",
    ]) {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", address);
      expect(demoRefusedOnLiveDomain()).toBe(false);
      expect(isDemoMode()).toBe(true);
    }
  });

  it("allows demo mode when no site URL is set", () => {
    vi.stubEnv("DEMO_MODE", "true");
    delete process.env.NEXT_PUBLIC_SITE_URL;

    expect(demoRefusedOnLiveDomain()).toBe(false);
    expect(isDemoMode()).toBe(true);
    expect(configurationError()).toBeNull();
  });

  it("blocks demo mode only when the site URL is exactly the live domain", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", LIVE);

    expect(demoRefusedOnLiveDomain()).toBe(true);
    expect(isDemoMode()).toBe(false);
    expect(configurationError()).toBe("not-configured");
  });

  it("blocks demo mode when the live domain is written with a trailing slash", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", `${LIVE}/`);

    expect(demoRefusedOnLiveDomain()).toBe(true);
    expect(isDemoMode()).toBe(false);
  });

  it("treats a lookalike domain as a preview", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://udalla.org.evil.test");

    expect(demoRefusedOnLiveDomain()).toBe(false);
    expect(isDemoMode()).toBe(true);
  });

  it("does not enable demo mode when DEMO_MODE is not true", () => {
    vi.stubEnv("DEMO_MODE", "false");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PREVIEW);

    expect(isDemoMode()).toBe(false);
    expect(configurationError()).toBe("not-configured");
  });
});
