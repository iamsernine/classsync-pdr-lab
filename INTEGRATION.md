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
