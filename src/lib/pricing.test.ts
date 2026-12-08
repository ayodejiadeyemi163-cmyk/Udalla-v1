import { describe, expect, it } from "vitest";

import { countries } from "@/config/countries";
import { services, websiteTiers } from "@/config/pricing";
import { priceSelection } from "@/lib/checkout";

describe("pricing config", () => {
  it("recomputes each package total as package plus government fee", () => {
    for (const service of services) {
      for (const pack of service.packages) {
        const totals = priceSelection(service, pack.tier, []);
        expect(totals.packagePrice).toBe(pack.price);
        expect(totals.governmentFee).toBe(
          service.governmentFeeWaived ? 0 : service.governmentFee,
        );
        expect(totals.total).toBe(totals.packagePrice + totals.addOnsTotal + totals.governmentFee);
      }
    }
  });

  it("adds every add-on price to the total", () => {
    for (const service of services) {
      if (service.addOns.length === 0) continue;
      const slugs = service.addOns.map((addOn) => addOn.slug);
      const first = service.packages[0];
      if (!first) continue;
      const totals = priceSelection(service, first.tier, slugs);
      const expected = service.addOns.reduce((sum, addOn) => sum + addOn.price, 0);
      expect(totals.addOnsTotal).toBe(expected);
    }
  });

  it("keeps government fees non-negative and prices everything in dollars", () => {
    for (const service of services) {
      expect(service.governmentFee).toBeGreaterThanOrEqual(0);
      expect(service.currency).toBe("USD");
    }
    for (const country of countries) {
      expect(country.currency).toBe("USD");
    }
  });

  it("sells the United States only", () => {
    expect(countries.map((country) => country.slug)).toEqual(["united-states"]);
    for (const service of services) {
      expect(service.country).toBe("united-states");
    }
  });

  it("prices the website tiers in dollars", () => {
    const starter = websiteTiers.find((tier) => tier.slug === "starter-site");
    const store = websiteTiers.find((tier) => tier.slug === "online-store");
    expect(starter?.from).toBe(250);
    expect(store?.from).toBe(800);
    expect(starter?.currency).toBe("USD");
    expect(store?.currency).toBe("USD");
  });
});
