# Onboarding

The flow lives at `/start`. It replaces the old form-first checkout for new
customers. A guest finishes screens 1 to 5 with no account, and nothing reaches
the server until the account step.

## Screens, in order

| # | Screen | What it asks |
| --- | --- | --- |
| 1 | `country` | Where is it registered? |
| 2 | `service` | What are you starting? Only the country's services are shown. |
| 3 | `package` | Pick a package. The total so far updates as the choice changes. |
| 4 | `names` | Three company names in priority order, the first is required. |
| 5 | `summary` | The first win: choices, included items and total. |
| 6 | `account` | Save your progress: email magic link, Google when configured, preview sign in otherwise. |
| 7 | `person` | One owner or director per screen. Name, ID type, address, ownership. Ownership must add to 100. |
| 8 | `address` | The registered address. |
| 9 | `document` | One document per screen, with its own progress bar. |
| 10 | `consent` | Consent is never ticked for the visitor. |
| 11 | `payment` | Total, then the existing test payment path. |

The screen list is built by `buildScreens` in `src/lib/onboarding/state.ts`. The
step counter and the progress bar are derived from that list, so adding a screen
does not need a second count to be maintained.

## Saved state

Two places hold state, and they are deliberately separate.

Browser draft, `localStorage` key `udalla.onboarding.v1`:

```ts
interface OnboardingDraft {
  version: 1;              // bumped when the shape changes
  updatedAt: string;       // ISO date, used for the 30 day expiry
  screen: number;          // index into buildScreens()
  country: "united-kingdom" | "united-states" | null;
  service: string | null;
  packageTier: "starter" | "standard" | "premium";
  names: [string, string, string];
  people: { id: string; name: string; idType: string; address: string; ownership: number }[];
  address: string;
  documents: { key: string; filename: string; size: number; mime: string }[];
  consent: boolean;
}
```

The account step saves the same draft to the store as the customer's order draft
through `saveOnboardingDraft` in `src/app/actions/onboarding.ts`. The store record
is keyed `draft_<service>_<visitor cookie>`, which is the same key the existing
checkout reads, so payment uses the checkout code without a second total
calculation. The browser draft is cleared when the order is created.

Only product data is server side: country, services, packages, government fees,
included items and required document names all come from `src/config` and
`src/lib/catalog.ts`.

## Resume rules

- On `/start` a stored draft with `screen > 0` is offered as "Continue where you
  left off", never applied silently.
- `?resume=1` is used after the account step and by the dashboard button, and it
  applies the stored draft directly.
- The dashboard shows "Continue where you left off" with the next unfinished
  screen while a browser draft exists.
- A draft older than 30 days, written by another `version`, or unreadable is
  dropped and the flow starts fresh without an error.
- A country change resets the service, package, people, documents and consent,
  and shows the notice "Country changed. Choose your service again."
- Back never clears an answer.

## Accessibility and motion

- The progress bar is `role="progressbar"` with `aria-valuenow`, `aria-valuemin`
  and `aria-valuemax`.
- The step heading takes focus on every screen change, and an `aria-live` line
  announces the step.
- Choices are a `role="radiogroup"` of radio buttons. Arrow keys move between
  them, Enter selects and continues, and focus is visible.
- Motion is transform and opacity only, 200 to 300 ms, with spring easing.
  `prefers-reduced-motion` removes the step and check animations.

## Adding or reordering a screen

1. Add the id to `ScreenId` and a case to `headingFor` and `screenError` in
   `src/lib/onboarding/state.ts`.
2. Insert it into `buildScreens` where it belongs. Later screens move down
   automatically because the index is derived from the list.
3. Render it in `src/components/onboarding/OnboardingWizard.tsx` using the same
   `screen.id` switch, with a heading of eight words or fewer and no helper text
   under fields unless a legal notice needs one.
4. If the screen writes to the store, extend the mapping in
   `saveOnboardingDraft`.
5. Add a state test for forward, back and validation, then run `npm test`.

## Preview sign in

When `DEMO_MODE=true` and `NEXT_PUBLIC_SITE_URL` is not `https://udalla.org`, the
account step shows one email field and the button "Continue". It creates the
customer role only, is rate limited to five attempts a minute, and is closed on
the live domain. Admin and lawyer roles come only from Supabase.
