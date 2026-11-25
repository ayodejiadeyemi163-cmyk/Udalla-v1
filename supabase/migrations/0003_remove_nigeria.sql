-- 0003_remove_nigeria.sql
--
-- The site stopped selling Nigerian filings. This migration removes the rows
-- that an earlier database may hold. It is safe to run more than once.
-- Prices live in src/config/pricing.ts, so no price row is edited here.

begin;

-- Message threads attached to removed orders.
delete from public.messages
where thread_id in (
  select id::text from public.orders where country = 'nigeria'
);

-- Documents attached to removed orders.
delete from public.documents
where order_id in (
  select id from public.orders where country = 'nigeria'
);

delete from public.orders where country = 'nigeria';

-- Compliance matters for Nigeria only services.
delete from public.matters
where service_slug in (
  'annual-returns',
  'beneficial-ownership',
  'tax-id',
  'scuml'
)
or service_name ilike '%Nigeria%';

delete from public.messages
where thread_id in (
  select id::text from public.matters where service_name ilike '%Nigeria%'
);

delete from public.guides
where slug = 'register-a-business-name-in-nigeria'
   or country = 'nigeria';

delete from public.faqs
where question ilike '%Nigeria%' or answer ilike '%Nigeria%';

delete from public.lawyers
where jurisdiction = 'Nigeria';

delete from public.reviews
where country = 'nigeria';

commit;
