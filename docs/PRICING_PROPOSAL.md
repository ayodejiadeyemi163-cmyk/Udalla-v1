# Pricing proposal (not applied)

Status: **PROPOSAL ONLY**. No price in `src/config/pricing.ts` was changed.
The owner chooses an option first.

## Current Udalla packages

Source: `src/config/pricing.ts`. The same three packages are used for the
Delaware LLC and the Wyoming LLC.

| Package | Price | What it includes | Partner cost | Margin |
| --- | --- | --- | --- | --- |
| Starter | USD 49 | Filing prepared and submitted by the filing team, certificate and registration documents, dashboard tracking, compliance alerts | 0 | 49 |
| Standard | USD 179 | Starter plus EIN help, company documents pack, banking resolution, registered agent for the first year | 90 | 89 |
| Premium | USD 269 | Standard plus priority processing, registered office or agent for year one, one 30 minute compliance consultation | 150 | 119 |

Government fees are a separate pass-through line and are never mixed into the
package price: Delaware USD 110, Wyoming USD 100.

## Reference: Bizee, October to November 2026

| Bizee tier | Price | Note |
| --- | --- | --- |
| Basic | USD 0 plus state fees | Includes one year of registered agent service. Renewal is about USD 119 to 149 a year depending on the source, and that figure is **uncertain** |
| Standard | USD 199 plus state fees | No registered agent included by default |
| Premium | USD 299 plus state fees | Full package tier |

## Mapping

| Udalla | Closest Bizee tier | Why |
| --- | --- | --- |
| Starter | Basic | Both are the entry tier with the filing handled. **Not like for like:** Bizee Basic includes a year of registered agent and Udalla Starter does not |
| Standard | Standard | Filing plus tax ID help and the documents pack |
| Premium | Premium | Full tier with priority processing and a consultation |

Because Bizee Basic is USD 0, a price 5 to 10 percent under it is impossible.
The Starter price is therefore a separate decision: keep USD 49 or match USD 0.

## Option 1: about 5 percent under, rounded down to a price ending in 9

| Package | Current | Option 1 | Change | Percent under Bizee | Margin | Delaware total with the state fee |
| --- | --- | --- | --- | --- | --- | --- |
| Starter | 49 | 49 (unchanged) | none, Bizee Basic is 0 | n/a | 49 | 159 |
| Standard | 179 | 189 | +10 | 5.0 percent | 99 | 299 |
| Premium | 269 | 279 | +10 | 6.7 percent | 129 | 389 |

Note: the exact 5 percent target for Premium is 284.05. The nearest price ending
in 9 without going above that target is 279. The next one up is 289, which is
only 3.3 percent under.

## Option 2: about 10 percent under, rounded to a price ending in 9

| Package | Current | Option 2 | Change | Percent under Bizee | Margin | Delaware total with the state fee |
| --- | --- | --- | --- | --- | --- | --- |
| Starter | 49 | 49 (unchanged) | none, Bizee Basic is 0 | n/a | 49 | 159 |
| Standard | 179 | 179 (unchanged) | none | 10.05 percent | 89 | 289 |
| Premium | 269 | 269 (unchanged) | none | 10.03 percent | 119 | 379 |

Option 2 changes nothing: the current Standard and Premium prices already sit
about 10 percent under the matching Bizee tiers.

## UK benchmark

The site sells United States filings only, so there is no UK package to
benchmark and no UK marker was added. If the UK returns, the competitor
benchmark must be supplied by the owner as OWNER_TO_FILL.

## What the owner must decide

1. Option 1, option 2, or neither.
2. The Starter price: keep USD 49, or match Bizee Basic at USD 0. Remember that
   Bizee Basic includes a registered agent for a year and Udalla Starter does
   not, so USD 0 may underprice the service.
3. Whether the registered agent renewal figure of USD 119 to 149 should be
   confirmed before it is used in any comparison.

After the decision, the change is a reviewable diff in `src/config/pricing.ts`.
Admin price edits remain possible and are recorded in the price history.
