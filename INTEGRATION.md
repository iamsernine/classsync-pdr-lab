# Integration guide

This folder is a **standalone Next.js app** (ClassSync PDR networking lab). Drop it into the main ClassSync monorepo as one package, then wire auth/API as needed.

## What you get

- PDR coach chat (`app/page.tsx`, `app/api/chat`)
- SVG topology canvas + scene tools (`components/network`, `lib/network`)
- Networking asset registry (`public/assets/network`)
- PDR prompts (`prompts/system`, `pdr-skill`)

## Suggested drop-in

```text
classsync-ai/
  apps/
    classsync-pdr-lab/   ← this project
  ...
```

Or keep it as a temporary sibling repo and copy this directory in when ready.

## Run locally

```bash
cd classsync-pdr-lab
npm install
cp .env.example .env.local
# set OPENAI_API_KEY
npm run dev
```

## Notes for merge

- Requires `OPENAI_API_KEY`
- Domain is networking-only for now
- No shared monorepo workspace config yet — treat as an independent Next app until you hoist deps

## ClassSync bridge

The lab remains an independent application. Run it on port 3001 alongside
ClassSync on port 3000. Set `NEXT_PUBLIC_CLASSSYNC_ORIGIN` in the lab for a
different ClassSync web origin, and configure `NEXT_PUBLIC_PDR_LAB_URL` in
the main app to point at the lab. The lab opens in a separate tab and accepts the launch context only from
its configured ClassSync origin. ClassSync fetches authorized excerpts before
handing them to the lab. The lab uses those excerpts as reference data for its
own chat requests. It keeps conversations in the current browser tab.
