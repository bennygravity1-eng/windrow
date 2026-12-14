# AI Architect

AI Architect turns house plans and photographs into a synchronized architectural model, then helps homeowners choose every window and door from outside and inside.

This repository currently contains the **working M1 manual vertical slice, single-node server foundation, and automatic hosted-AI plan import**: an editorial Next.js web app with an interactive 3D demo house, user-created walls and openings, synchronized opening/product editing, immutable server revisions, guest and magic-link accounts, private uploads, automatic PDF/image plan reading through OpenRouter, undo/redo, unit switching, CAD/USD dummy estimates, and server-backed autosave with offline recovery.

Read [`docs/README.md`](docs/README.md) for the complete product, architecture, UX, provider, delivery, and acceptance contracts. Read [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) for the truthful boundary between what is implemented and what is not.

## Quick start

```bash
npm install
npm run dev
```

Open:

- `/` — editorial landing page with the interactive demo house.
- `/studio` — working design studio.
- `/studio?step=upload` — upload and automatic AI plan reading.
- `/studio?step=estimate` — per-opening and total preliminary ranges.

By default, SQLite and uploaded files are written to `~/.ai-architect/data`. Set `AI_ARCHITECT_DATA_DIR` to override that root. Magic-link email uses Resend when `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are configured; development echoes the link in the UI when email is unconfigured. See [`.env.example`](.env.example) for the available server-side settings.

## Product contracts

- Product scope and accepted launch defaults: [`docs/PRD.md`](docs/PRD.md).
- System architecture: [`docs/TAD.md`](docs/TAD.md).
- UI/UX contracts: [`docs/UX_UI_SPEC.md`](docs/UX_UI_SPEC.md).
- Visual/component contracts: [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).
- Model/provider configuration: [`docs/MODEL_PROVIDERS.md`](docs/MODEL_PROVIDERS.md).
- Release verification: [`docs/ACCEPTANCE_TESTS.md`](docs/ACCEPTANCE_TESTS.md).

## Development

```bash
npm run dev
npm run build
npm run lint
npm run typecheck
npm run test
```

## Current implementation notes

- Projects, revisions, named versions, accounts, and uploads persist through Next.js route handlers into `node:sqlite` and a local data root.
- Uploads are stored privately on the server; plan pages are read automatically by the hosted AI reader and imported as reviewable `ai-import` drafts. The API key stays server-side.
- The M1 server is single-node only. Moving to PostgreSQL/Redis/S3 and the FastAPI control plane is required before multi-instance production use.
- Guest sessions use a 30-day HTTP-only cookie; single-use magic links expire after 15 minutes. Development shows the link when email is unconfigured.
- The studio supports revision-owned walls and openings: create a wall, drag endpoints or enter exact field values, add/move/resize/reclassify/delete openings, undo, and reload from the server.
- The studio keeps four steps (**Upload / Review / Design / Price**), three views (**Plan / Outside / Inside**), one **Your home** schedule, and one camera bar. Advanced inspector fields and the find field stay collapsed until needed.
- The 3D roof and gable ends are derived from current wall bounds. They are a preliminary massing preview for non-rectangular footprints, not final roof geometry.
- The demo prices are illustrative CAD/USD values, not live supplier prices.
- Geometry-locked previews are the default. No AI-enhanced render is shown as factual geometry.
- A **Realistic** toggle in the 3D camera controls applies the enhanced sky, sunlight, soft shadows, environment lighting, PBR materials, and site planting directly in the interactive canvas. It preserves the current camera, persists locally, works outside and inside, exposes Courtyard/Woodland/Meadow/Minimal landscapes and Morning/Midday/Golden hour/Night light, and labels the view **Real measurements · illustrative lighting**. Standard mode shows no caption and no landscape planting.
- **Save picture** opens the **Render view** preview. It captures the current 3D camera and shared house/site geometry, adds sky lighting, soft shadows, ambient occlusion, and high-resolution textures, and downloads a 3000 px PNG (2000 px on mobile). It is an interim browser preview, not a Cycles final render.
- Windows render as clear glazing in both directions: the lit interior shows through exterior views and the shared site shows through interior views, in standard, Realistic, and Render view.
- No API keys are needed to run the M1 slice. Do not place `OPENROUTER_API_KEY` or `HUGGINGFACE_TOKEN` in frontend code.
