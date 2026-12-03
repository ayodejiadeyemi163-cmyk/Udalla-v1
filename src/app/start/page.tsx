import type { Metadata } from "next";

import { OnboardingWizard, type OnboardingService } from "@/components/onboarding/OnboardingWizard";
import type { CountrySlug } from "@/config/countries";
import { isCountrySlug } from "@/config/countries";
import { packageOrder, type PackageTier } from "@/config/pricing";
import { getCatalog } from "@/lib/catalog";
import { isDemoMode, testPaymentsAllowed } from "@/lib/env";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Start your business",
  description: "Choose a country, a service and a package, then save your progress.",
  robots: { index: false, follow: false },
};

/** Six word labels for the service step. */
const SERVICE_LABELS: Record<string, string> = {
  "private-limited-company": "UK company, filed with Companies House",
  "delaware-llc": "Delaware LLC with a registered agent",
  "wyoming-llc": "Wyoming LLC with low yearly fees",
};

const REQUIRED_DOCUMENTS: Record<string, string[]> = {
  "private-limited-company": [
    "Identification for each director",
    "Proof of UK registered office",
  ],
  "delaware-llc": ["Identification for each member", "Registered agent acceptance"],
  "wyoming-llc": ["Identification for each member", "Registered agent acceptance"],
};

function tierFrom(value: string | undefined): PackageTier | null {
  if (!value) return null;
  return packageOrder.includes(value as PackageTier) ? (value as PackageTier) : null;
}

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string; service?: string; package?: string }>;
}) {
  const [params, catalog, user] = await Promise.all([
    searchParams,
    getCatalog(),
    getSessionUser(),
  ]);

  const services: OnboardingService[] = catalog.services.map((service) => ({
    slug: service.slug,
    country: service.country,
    name: service.name,
    label: SERVICE_LABELS[service.slug] ?? service.shortDescription.split(" ").slice(0, 6).join(" "),
    description: service.shortDescription,
    currency: service.currency,
    governmentFee: service.governmentFee,
    governmentFeeWaived: service.governmentFeeWaived,
    governmentFeeLabel: service.governmentFeeLabel,
    includes: service.includes,
    packages: service.packages.map((pack) => ({
      tier: pack.tier,
      name: pack.name,
      price: pack.price,
      features: pack.features,
    })),
    documents: REQUIRED_DOCUMENTS[service.slug] ?? ["Identification for each person"],
  }));

  const requested = services.find((service) => service.slug === params.service);
  const country: CountrySlug | null =
    (requested?.country ?? (isCountrySlug(params.country) ? params.country : null)) || null;

  return (
    <OnboardingWizard
      services={services}
      initial={{
        country,
        service: requested?.slug ?? null,
        packageTier: tierFrom(params.package),
      }}
      signedIn={Boolean(user)}
      userEmail={user?.email ?? null}
      preview={isDemoMode()}
      loginPath="/start?resume=1"
      paymentsAvailable={testPaymentsAllowed()}
    />
  );
}
