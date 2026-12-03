-- Session revocation.
--
-- Every profile carries a session_version. A session token records the version
-- it was issued with. When the version in the table no longer matches, every
-- session for that profile is refused.
--
-- Logout increments it, and so does a role change (handled in the store
-- adapter). Changing a role therefore signs the person out everywhere.

alter table public.profiles
  add column if not exists session_version integer not null default 0;

-- Reading the version is part of every signed in request, so the column is
-- served by the primary key lookup already. No index is needed.

-- An infected upload is moved to quarantine/<key> and is never served. The
-- existing scan_status column already defaults to 'pending', which is what a
-- file keeps when no scanner is configured.
