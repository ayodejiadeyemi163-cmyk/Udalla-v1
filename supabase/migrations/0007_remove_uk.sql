-- 0007_remove_uk.sql
--
-- Udalla now sells United States filings only. This migration removes the rows
-- that an earlier database may hold for the United Kingdom. It is safe to run
-- more than once. Prices live in src/config/pricing.ts, so no price row is
-- edited here.

begin;

-- Message threads attached to removed orders.
delete from public.messages
where thread_id in (
  select id::text from public.orders where country = 'united-kingdom'
);

-- Documents attached to removed orders.
delete from public.documents
where order_id in (
  select id from public.orders where country = 'united-kingdom'
);

delete from public.orders where country = 'united-kingdom';

-- Compliance matters for services that are no longer sold.
delete from public.matters
where service_slug in (
  'confirmation-statement',
  'uk-registered-office',
  'uk-utr',
  'private-limited-company'
);

delete from public.messages
where thread_id in (
  select id::text from public.matters where service_name ilike '%United Kingdom%'
);

delete from public.guides
where slug = 'register-a-uk-limited-company'
   or country = 'united-kingdom';

delete from public.faqs
where question ilike '%United Kingdom%' or answer ilike '%United Kingdom%';

delete from public.lawyers
where jurisdiction = 'United Kingdom';

delete from public.reviews
where country = 'united-kingdom';

-- Saved onboarding drafts that point at the removed country or service.
delete from public.drafts
where payload::text ilike '%united-kingdom%'
   or payload::text ilike '%private-limited-company%';

commit;
