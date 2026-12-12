# First admin

There is no screen that promotes a user. A role can only be set in the database,
by the owner, with the SQL below. `src/lib/admin-promotion.test.ts` proves that no
application code assigns an admin or lawyer role.

## Steps

1. Ask the person to sign in once with their real email address. That creates
   their profile row.
2. Open the Supabase dashboard, then SQL editor, and run:

```sql
-- Replace the address with the real one. Check it first.
select id, email, role from public.profiles where email = 'person@example.com';
```

3. If the row is the right person, promote them:

```sql
update public.profiles
set role = 'admin'
where email = 'person@example.com'
returning id, email, role;
```

4. Tell the person to sign in again. The role change bumps the session version,
   so every older session is refused, and the two factor enrolment screen
   appears. They must enrol before they can use the admin area.

## Lawyer

Use the same steps with `set role = 'lawyer'`.

## Demotion

```sql
update public.profiles set role = 'customer' where email = 'person@example.com';
```

The same session version bump signs them out everywhere.

## Rules

- Never promote an address you cannot verify.
- Never run this for a customer who asks to be an admin. Only the owner decides.
- Two factor is enforced for admin and lawyer accounts, so a promoted account
  cannot reach its pages until enrolment is complete.
