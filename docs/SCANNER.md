# Upload scanner

The app refuses to serve an uploaded document until a scanner says it is clean.
A pending, infected or error file cannot be downloaded. If the scanner cannot be
reached, the file stays pending, so the app fails closed.

## What the app sends

```
POST $UPLOAD_SCANNER_URL
Authorization: Bearer $UPLOAD_SCANNER_TOKEN
Content-Type: application/json

{ "storageKey": "<bucket path>", "mime": "application/pdf" }
```

The body never carries the file bytes, the file name or any customer detail. The
scanner fetches the object from the private bucket with its own credentials.

## What the scanner must answer

```json
{ "clean": true }
```

- `{ "clean": true }`: the document becomes downloadable.
- `{ "clean": false }`: the file is moved to `quarantine/` and stays refused.
- Any status other than 200, a timeout or a network error: the file stays
  pending and stays refused.

`UPLOAD_SCANNER_URL` must be `https`. Plain `http` is accepted only for
`localhost`, `127.0.0.1` and `::1` during development. Both variables must be
set, otherwise every upload stays pending.

Code: `src/lib/scanner.ts` reads only `UPLOAD_SCANNER_URL` and
`UPLOAD_SCANNER_TOKEN`. The call is made from `src/lib/storage.ts`.

## Suggested service: ClamAV

ClamAV is free and open source. It needs the virus signature database, which is
about 300 MB on disk and reloads daily.

Minimum memory: **1 GB**, with **2 GB recommended** so `clamd` has room for the
signature database and a scan. A 10 MB PDF is small, but the database is what
sets the floor.

Dockerfile for the scanner API (the owner runs and hosts this, not Udalla):

```dockerfile
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends clamav clamav-daemon curl \
  && rm -rf /var/lib/apt/lists/*

# Signature database at build time. It updates daily at run time.
RUN freshclam || true

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.mjs ./

ENV CLAMDB=/var/lib/clamav
EXPOSE 8080
CMD ["node", "server.mjs"]
```

`server.mjs` must do four things: check the bearer token, download the object
from the private bucket, run `clamdscan --no-summary` on it, and return
`{ "clean": true }` or `{ "clean": false }`.

## Hosting options and rough monthly cost

Costs are approximate, for one small always-on instance. Confirm the current
price with each provider before you choose. The decision is the owner's.

| Option | What it looks like | Rough monthly cost |
| --- | --- | --- |
| Fly.io machine, 1 shared CPU, 2 GB | ClamAV container with a volume for signatures | USD 10 to 15 |
| Hetzner Cloud CX22, 2 vCPU, 4 GB | Cheapest fixed instance, manual setup | EUR 4 to 5 |
| DigitalOcean droplet, 2 GB | Short setup, snapshots extra | USD 12 |
| AWS ECS Fargate, 0.5 vCPU, 2 GB | No server to patch, more setup | USD 25 to 40 |
| Railway or Render container, 2 GB | Short deploys, sleeps on some plans | USD 7 to 20 |

Do not deploy the scanner on the same host as the app: a scanner that consumes
memory should not be able to slow the site down.

## Before launch

- Set `UPLOAD_SCANNER_URL` and `UPLOAD_SCANNER_TOKEN` in Vercel, preview and
  production.
- Upload a file and confirm it is downloadable only after the scanner answers.
- Stop the scanner and upload again. The file must stay pending and must not be
  downloadable. This proves the fail-closed path.
