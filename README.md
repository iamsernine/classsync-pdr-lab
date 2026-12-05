# ClassSync PDR Lab

Standalone **Problem-Driven Reinvention** networking coach with a live topology canvas.

Ship this folder as one package. Your teammate can integrate it into the main ClassSync project later — see [INTEGRATION.md](./INTEGRATION.md).

## Features

- PDR facilitation (Frame → Invent → Challenge → Reveal)
- SVG topology canvas with titled Packet Tracer–style devices
- LLM scene tools (add / move / rename / connect / highlight / animate)
- Markdown chat with a resizable panel
- Networking asset registry under `public/assets/network/`

## Quick start

```bash
npm install
cp .env.example .env.local
# add OPENAI_API_KEY
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Layout

| Path | Role |
|------|------|
| `app/` | Next.js UI + `/api/chat` |
| `components/network/` | Topology canvas |
| `lib/network/` | Topology model + scene tools |
| `prompts/system/` | PDR + canvas system prompt |
| `public/assets/network/` | Device PNGs |
| `pdr-skill/` | PDR Skill Lab source materials |
