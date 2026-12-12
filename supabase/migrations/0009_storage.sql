-- Private document bucket.
--
-- The bucket must never be public: documents are served only through a signed
-- URL that the server creates after an authorisation check. No policy is added
-- on storage.objects, so the anon and authenticated roles get nothing. The app
-- uses the service role on the server.

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false;
