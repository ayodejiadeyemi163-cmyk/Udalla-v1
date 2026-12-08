import type { Guide } from "@/lib/store/types";

/**
 * Starter editorial content. Plain language, no prices typed in copy. Admin
 * edits are stored as overrides in the store.
 */
export const guides: Guide[] = [
  {
    slug: "delaware-or-wyoming-llc",
    title: "Delaware or Wyoming for your LLC",
    excerpt:
      "Two popular states, two different cost profiles. A short guide to picking one on purpose.",
    country: "united-states",
    readingMinutes: 4,
    publishedAt: "2026-03-18",
    body: [
      "Most non-residents forming a US LLC choose Delaware or Wyoming. The right answer depends on what the company is for, not on which state sounds more impressive.",
      "## Delaware is built for investors",
      "Delaware has a deep body of company law and courts that investors understand. If you plan to raise money from funds or add several rounds of shareholders, Delaware is usually the expected structure. The trade off is a higher yearly franchise cost.",
      "## Wyoming is built for lean ownership",
      "Wyoming has lower annual costs, no state corporate income tax, and does not publish a member list. For a single owner running an online business or holding assets, it is often the cheaper structure to maintain.",
      "## Both need a registered agent",
      "A registered agent receives official state mail at a physical address in the state. Both states require one for as long as the company exists. Udalla provides a registered agent, and renewals are invoiced and reminded rather than charged automatically.",
      "## The yearly filings",
      "Wyoming files an annual report in the anniversary month. Delaware charges a yearly franchise tax for an LLC, due by 1 June. Missing either one leads to penalties, so both dates are added to your compliance calendar.",
      "## What the filing team does",
      "Your filing is prepared and submitted by Udalla's filing team. They check the name, prepare the formation documents, file with the state and pay the state fee. Licensed partner lawyers handle regulatory compliance.",
    ],
  },
];

export function getGuideContent(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}
