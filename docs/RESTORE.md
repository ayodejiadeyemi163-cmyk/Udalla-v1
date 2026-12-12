# Restore a database backup

Backups run once a day at 03:00 UTC from `.github/workflows/backup.yml`. The
dump is made with `pg_dump --format=custom`, encrypted with `age` for the
recipient key in `BACKUP_AGE_RECIPIENT`, and uploaded to the private bucket.

Retention: 30 daily dumps and 12 monthly dumps (the first of each month).

## Keep the private key safe

The `age` private key is held by the owner, never by GitHub. GitHub secrets
cannot be read back, so **keep a second copy of the private key in a password
manager**, not only on one machine. Without that key no backup can be opened.

The public recipient key lives in the GitHub secret `BACKUP_AGE_RECIPIENT`. The
matching private key is a file like `backup-key.txt`. Never commit it.

## Restore steps

This procedure is **NOT VERIFIED**. It has not been run against a real backup
yet. Run it once against a throwaway database before launch.

1. Download the newest dump from the bucket:

```bash
aws s3 ls s3://$R2_BUCKET/db/ --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
aws s3 cp s3://$R2_BUCKET/db/udalla-YYYY-MM-DD.dump.age ./dump.age \
  --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
```

2. Decrypt it:

```bash
age --decrypt --identity backup-key.txt --output dump ./dump.age
```

3. Restore into an empty database. Use a Supabase project of the same version,
   or a local Postgres 15 container:

```bash
createdb udalla_restore
pg_restore --no-owner --no-privileges --dbname udalla_restore dump
```

4. Check the row counts and the newest order:

```sql
select count(*) from public.profiles;
select count(*) from public.orders;
select reference, created_at from public.orders order by created_at desc limit 3;
```

5. If the restore is for production, point the app at the restored database,
   run `scripts/smoke.mjs` against it, then reopen sign in.

## Test the restore

- Restore the newest dump into a throwaway database once a month.
- Confirm the document bucket is backed up separately. This workflow covers the
  database only, not the files in Supabase Storage.
- Record the date of the last successful test in `docs/GO_LIVE.md`.
