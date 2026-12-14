# AI Architect — Implementation Status

- **Status:** M1 manual vertical slice, single-node server foundation, and automatic hosted-AI plan import implemented and browser-verified; production geometry and photo pipelines not started
- **Version:** 0.1.0
- **Date:** 2026-12-14
- **Implemented by:** Next.js 16.5, React 19.3, TypeScript, Three.js 0.187, `node:sqlite`

## Current runnable app

Run from the repository root:

```bash
npm install
npm run dev
```

Routes:

- `/`: editorial Awwwards-style landing page with an interactive demo house.
- `/studio`: responsive working design studio.
- `/studio?step=upload|review|design|estimate`: direct workflow step.

By default the server writes SQLite and uploaded files to `~/.ai-architect/data`. Set `AI_ARCHITECT_DATA_DIR` to move that root. Magic-link email uses Resend when `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are set; in development the link is echoed in the UI when email is unconfigured.

## Implemented in this slice

### Product foundation

- Stable opening UUIDs shared by plan, 3D, inspector, and estimate.
- Revision-owned walls with stable IDs; every manual wall or opening edit creates one immutable revision.
- Manual wall creation, selection, endpoint dragging with 100 mm snapping, and numeric length/direction/start/height/thickness editing.
- Manual opening add, host-wall move, width/height/sill/position edits, type reclassification, and delete.
- Geometry validation for wall length/height/thickness, opening fit, host-wall existence, and overlap, with non-destructive errors and numeric-field recovery.
- Deleting a wall removes its hosted openings in the same revision; undo restores the wall and openings together.
- Immutable scene revisions with revision IDs and parent links.
- Undo/redo through scene-history arrays.
- Named versions with restore-as-new-revision behavior.
- Server-backed autosave with local browser draft fallback, offline replay, conflict recovery, and safe demo reset.
- Imperial inches and metric millimetres with canonical millimetre storage.

### Server foundation

- Guest sessions with 30-day HTTP-only session cookies and single-use 15-minute magic links; claiming a guest merges its projects into the email account.
- Project create/list/rename/archive/delete with server-owned unit and currency settings.
- Immutable revisions with client-generated IDs, `baseRevisionId` optimistic concurrency (`409` on a stale base), and idempotent retry for undo/redo re-pointing.
- Named versions and restore-as-new-revision.
- Private uploads with PDF/PNG/JPEG signature checks, 100 MB per project, 20 files per project, 30 PDF pages, content-addressed local storage, and zero-cost intake job events.
- Dev-echo magic links when email is unconfigured; Resend delivery when configured.

### Automatic plan import (hosted AI)

- Uploading a PDF, PNG, or JPEG in **Upload** immediately renders up to six pages at 1800 px wide with a labeled 0–1000 normalized grid, stores the originals, flushes pending edits, and calls `POST /api/projects/:id/uploads/:uploadId/import`. There is no separate analyze button and no hardcoded trace.
- The server sends page images to OpenRouter model `deepseek/deepseek-v4.1-flash-1017` with a structured JSON schema and `reasoning: { effort: "none" }`. The API key stays server-side. When `OPENROUTER_PROXY_URL` is set, the request runs through that SOCKS/HTTP proxy with the key on stdin.
- The reader classifies each upload as a floor plan, exterior elevation, exterior photo, mixed sheet, or unreadable page. It returns one level per floor plan with walls, openings, outdoor areas, printed dimensions, and confidence. When only exterior elevations or photos are visible, it returns a conservative rectangular massing draft with one level per visible storey, four exterior walls, visible facade openings, low confidence, and explicit assumptions. It never invents interior partitions for that draft or presents the estimate as measured.
- The compiler scales each level from printed overall dimensions, an AI scale, or a labeled typical fallback; snaps and dedupes walls; places openings on the nearest wall centerline; and creates explicit floor, roof, or terrace slabs without flattening storeys. Elevation- and photo-derived drafts carry `sourceKind` in the revision and upload result, and Review and Upload show that the footprint and opening positions are estimates.
- Imports are immutable `ai-import` revisions with `baseRevisionId` concurrency, a per-upload idempotency key, cached successful results, retryable failures, and actual token cost recorded immediately after the model responds.
- Imported measurements are marked `measurementSource: "ai"` and `reviewStatus: "needs_review"`, and the result states the levels, walls, openings, and whether the draft came from a floor plan or an exterior-view estimate. The project name follows the plan title only when the project still has a default name.
- Verified through the real file input: `0000-RNCH-Free.pdf` produced a one-level draft (31 walls, 8 openings; an earlier run produced 16 walls, 12 openings) and `Two-story-House-With-Kitchen-In-Back.pdf` produced a two-level draft (27 walls, 10 openings). Both appeared in Review and Design. Model calls cost about $0.0004–$0.0009 each.
- Large imported models frame the exterior camera from the model's own bounds instead of a fixed 31 m distance cap. The orbit range, camera far plane, and standard-mode fog scale with the fitted distance so the house stays fully visible and lit.

### Catalog and estimate

- 30 configurable dummy products across Essential/Studio/Heritage series.
- Eligibility rules by opening kind/type and width/height.
- CAD/USD pricing kept as currency-specific data, not a live FX conversion.
- Deterministic per-opening and total preliminary ranges.
- Demo-price and non-binding disclaimers.
- Incompatible products are unpriced and explained rather than invented.

### Interactive model and workspace

- Three.js house built from canonical revision walls and actual wall openings.
- Parametric frame, glass, entry panel, mullions, grids, and hardware representation.
- Clear glazing and a low interior fill show the room through windows from exterior views and the shared site from interior views; no opaque backing panel is used.
- Without explicit slabs, derived floor, roof, gable ends, steps, and landscape context follow the current wall bounds; non-rectangular footprints remain a preliminary massing preview.
- Optional multi-level geometry: walls may carry `baseHeightMm`, and revisions may carry explicit `slabs` (`floor`, `roof`, `terrace`, optional `railSides`) plus `roofStyle: gable | flat | none`. The plan adds a **Floor plan** Ground/Upper switch when upper walls exist, draws the upper plan over a faint ground-floor ghost, and filters walls and slabs by level. The 3D model renders floor, roof, and terrace slabs, glass terrace railings, and per-level room lighting; explicit roof slabs suppress the derived gable.
- Flat roof slabs use a pale membrane material; the dark derived gable remains for single-storey scenes without explicit roof slabs.
- Exterior camera presets, perspective/reset control, orbit/zoom/pan, opening selection, and selected-opening highlight.
- Responsive exterior framing that fits the full house to the canvas at desktop and portrait widths.
- Interior camera focused on the selected opening using the same product, with an enclosed ceiling and fill light.
- Interior framing that widens on narrow screens so the selected opening stays in view.
- Synchronized top-down plan with selectable walls and openings, wall endpoint handles, and an add-wall action.
- **Your home** schedule with **Windows & doors** and **Walls** tabs, an optional compact find field, wall rows with length, thickness, and hosted count, and functional add flows.
- Collapsible inspector sections: **Size and position** opens by default; style, price, and removal stay collapsed. Wall fields cover position, length, direction, height, and thickness, with add-window/door/patio actions, hosted-opening shortcuts, and confirmed deletion.
- Opening inspector with host wall, position, type reclassification, dimensions, product options, finishes, grids, glass, and hardware under plain-language headings.
- Geometry error status in the inspector and plan, with failed edits preserving the committed value.
- Geometry review status and confirm-all gate.
- Desktop three-region layout, four large steps (**Upload / Review / Design / Price**), a single **Plan / Outside / Inside** switch, compact mobile drawers, and an expandable bottom-sheet inspector.
- Both desktop side regions collapse independently from the workspace bar and reopen from icon-only floating controls at the canvas edges (**Your home** and **Details**). The controls appear at ≥1024 px and are omitted on narrower mobile layouts, where the compact **Your home** bar remains the schedule entry point. The preference persists in `ai-architect:studio-panels`; closed regions take no grid width. At 1024–1199 px the schedule becomes a drawer, the inspector stays at 304 px and can collapse, and the schedule remains reachable from a compact **Your home** bar on Upload and Price; at ≥1200 px that bar opens the in-grid schedule.
- Accessible alternatives to canvas interaction and reduced-motion support.
- An explicit empty state when all walls are deleted, with a path back through Add wall.

### Current-view render and live realism

- **Save picture** in the outside camera bar opens **Render view**. It captures the live camera pose, target, field of view, and canvas aspect and rebuilds the same canonical walls, openings, products, steps, and site details. It never stages a separate landscape or house.
- The dialog also offers **Make it look real**. The browser downscales the rendered PNG to a 2048 px JPEG, posts it with the current outside/inside view and landscape/time presets to `POST /api/projects/:id/render`, and the server asks `bytedance-seed/seedream-5-5` for one 2K camera-style photo using the render as the only geometry reference. No revision is written.
- The generated photo appears inside the same dialog with **Rendered view / Realistic photo** switching, **Download photo**, **Make another**, and **Save original render**. Errors keep the original render and offer a retry. The photo is labeled illustrative; the canonical layout and the PNG master stay unchanged.
- Generated photos are logged in `cost_entries` with the provider, model, and actual `usage.cost`. Server configuration is `OPENROUTER_IMAGE_MODEL` (default `bytedance-seed/seedream-5-5`), and requests go through the same server-side OpenRouter transport and timeout policy.
- A **Realistic** toggle in the 3D camera controls enables the same sky, sunlight, 4096 px soft shadows, environment lighting, procedural PBR materials, and site planting directly in the interactive canvas. It works in outside and inside views, preserves the current camera pose across the quality remount, persists locally, and never changes geometry, products, or placement.
- Realistic exposes **Courtyard / Woodland / Meadow / Minimal** landscapes and **Morning / Midday / Golden hour / Night** light. With Realistic off, the site shows only the entry walkway and neutral ground: no trees, shrubs, hedges, beds, rocks, meadow tufts, path lamps, or sconces.
- The live toggle uses the shared render environment and materials but omits the dialog's GTAO, grade, and high-resolution output so orbiting stays responsive. Glazing stays clear in both directions, with interior fill light so the room reads through windows from outside and the site reads from inside.
- The render dialog enhances only the presentation layer: equirectangular sky and PMREM environment, sun/fill/hemisphere lighting, 4096 px soft shadow maps, GTAO, ACES tone mapping, procedural PBR wall/roof/ground/path/foliage materials, merged distant treelines, lawn mowing bands, MSAA, and a high-resolution PNG.
- The dialog reports plain-language preparation/lighting/rendering/encoding stages, previews the PNG at its intrinsic aspect, offers **Download picture**, retry, and close, and keeps editing available while it runs.
- Geometry is locked and the interface labels lighting/materials as illustrative. The output is an interim browser preview, not a Blender/Cycles path-traced final render.
- Desktop renders target 3000 px wide; mobile renders target 2000 px wide, with height derived from the current canvas aspect.

### Honest workflow boundaries

- Plan reading is a hosted-AI first draft: walls, openings, scale, and roof geometry are approximate, can omit printed dimensions or interior partitions, and must be checked. Review items stay marked until confirmed.
- Uploaded originals stay private; only normalized page images are sent to OpenRouter. Seedream is connected only for the **Make it look real** illustrative photo; confidential Seedream inputs remain gated, and generated photos never alter canonical geometry.
- The demo scene is labelled as demo geometry and its prices are labelled as demo values.
- No AI-provider API key is used by the frontend.

### Verified behavior

Verification runs on 2026-12-13 and 2026-12-14 with Chromium at exact widths 1280, 1256, 900, 640, and 390 px:

- `npm run typecheck`, `npm run lint`, `npm run test` (76 tests), and `npm run build` pass.
- Automatic AI import passed through the real file input for a one-page ranch PDF, a three-page two-storey PDF, and a PNG rendered from the ranch page. The image import produced a one-level 24-wall, 9-opening `ai-import` revision with provider `Relace`, model `deepseek/deepseek-v4.1-flash-1017`, and $0.000426 recorded cost; an initial attempt failed while the local proxy was down, and the retry reused the same upload and succeeded. The upload panel showed honest reading, ready, and stored states; Review and Design rendered the imported house on both floors; the two-storey draft kept its levels and floor switch.
- The simplified studio passes at 1280×900, 900×900, 640×900, and 390×844 with 0 console errors and no horizontal overflow: four step tiles (**Upload / Review / Design / Price**), one **Plan / Outside / Inside** switch, **Your home** with **Windows & doors** and **Walls**, 44 px header actions, and a discoverable mobile drawer trigger.
- Desktop sidebar checks on 2026-12-14 pass at 1256×886 and 1100×886 with 0 console errors: 264 px schedule and 336 px inspector, independent collapse to 0, canvas growth to the full window, icon-only floating reopen controls at ≥1024 px, persisted state after reload, labelled bar toggles, a 304 px collapsible inspector and schedule drawer at 1100 px, the **Your home** bar on Upload and Price, and no horizontal overflow. The 900 px drawer and bottom-sheet inspector, the 830 px layout with no floating reopen control, and the 390 px layout still pass.
- 29 manual-geometry browser checks pass with 0 console errors: wall creation, numeric resizing, endpoint dragging, opening add/move/resize/reclassify/delete, invalid resize recovery, wall deletion with hosted openings, undo restoration, reload persistence, and overflow.
- 8 empty-plan browser checks pass with 0 console errors: deleting every wall, hosted-opening cascade, empty-plan guidance, empty 3D state, server persistence, first-wall recovery from the plan, and empty-opening guidance.
- 5 mobile wall-editing browser checks pass with 0 console errors: collapsing the inspector, visible endpoint handles, usable plan height, pointer drag changing wall length, and no horizontal overflow at 390 px.
- 8 list add-opening browser checks pass with 0 console errors: form opening, selected-wall default, successful submission, success notice, form close, new-door selection, undo, and console cleanliness.
- 28 server-backed browser flow checks pass with 0 console errors: guest bootstrapping, magic-link claim, project create/rename/switch, unit persistence, upload, stale-write conflict recovery, offline retry, offline draft replay after reload, archive, and sign-out.
- 12 current-view render browser checks pass at 1280×900 with 0 console errors: **Save picture** opens a modal, plain-language stages, 3000×3600 PNG (~16.2 MB, ~2.8 s), **Download picture**, current-view and layout-unchanged labels, close, and no horizontal overflow.
- 8 mobile render browser checks pass at 390×844 with 0 console errors: in-viewport trigger, 2000 px-wide PNG, source/image aspect match without letterbox bars, dialog fit, no overflow, and close.
- The **Make it look real** flow passes at 1256×886 and 390×844 with 0 unexpected console errors: the dialog shows the 3000×3462 live-camera PNG, **Make it look real** reports progress, Seedream returned a 2K 1640×2048 JPEG with the house, roofline, openings, and camera framing preserved, the **Rendered view / Realistic photo** switch worked both ways, **Download photo** and **Save original render** carried the right files, the meta lines labeled the photo illustrative, and `cost_entries` recorded `bytedance-seed/seedream-5-5` at $0.043. The dialog fits without scrolling at 1256×886 with the photo panel and actions visible; it scrolls inside its own frame at 390×844 with no horizontal overflow. A malformed request returned 422 `invalid_input` without a provider call.
- 31 in-canvas realism checks pass (21 desktop at 1280×900, 10 mobile at 390×844) with 0 console errors: toggle visibility, **Realistic** label, pressed state, camera-preserving enable/disable, persisted preference after reload, **Real measurements · illustrative lighting** caption, inside framing, in-viewport fit, and no horizontal overflow.
- Realistic screenshots cover all four landscapes and all four times of day and confirm the enhanced sky, grounded treeline, lawn bands, and site planting; standard mode renders the walkway and ground only, with no landscape controls or canvas caption.
- Outside, inside, and render-dialog screenshots confirm see-through glazing: the lit room shows through outside windows and the site shows through the inside view, with no opaque backing panel.
- A 40-wall, 34-opening, 13-slab two-storey house (Crimson House) remains in revision `c81148a0-fe56-43e0-b99e-bd1ae581f64f` with `measurementSource: "ai"` and `reviewStatus: "needs_review"`. It predates the automatic importer and was traced by the agent from the same uploaded PDF; it is not a hardcoded fallback. Plan Ground (22 walls) and Upper (18 walls) switch correctly, the upper plan keeps the ground-floor ghost, and Outside, Inside, and Save picture reuse the same geometry. The render returned a 3000×2010 PNG in 5.2 s with 0 console errors on the current revision.
- OpenRouter requests initially returned HTTP 403 from direct egress. The server proxy transport (`OPENROUTER_PROXY_URL`) now reaches the provider, and both automatic imports recorded successful `deepseek/deepseek-v4.1-flash-1017` usage and cost.
- Desktop, tablet, and mobile layouts have no horizontal overflow; the wall schedule and six-field wall inspector remain usable down to 390 px.
- Plan labels stay upright and clear of wall strokes; wall labels sit inside the shell and opening labels outside. The plan selection card stays in the top-right.
- The 3D exterior fits the full house at all four widths; selecting another opening preserves the user's orbit instead of resetting the camera.
- The interior view remains enclosed, keeps the selected opening visible, and widens its framing on narrow screens.
- On mobile, selecting an opening or wall in the drawer closes it and opens the bottom-sheet inspector; collapsing returns to the canvas with the selection intact.

## Not yet implemented

Do not confuse this runnable slice with release acceptance:

- Production vector-first plan parsing, PDF text-layer dimension extraction, photo AI, and multi-page cross-view registration.
- Background workers, SSE job streaming, and job cancellation. Import cost is recorded, but there is no budget dashboard or provider-level reconciliation.
- Postgres/Redis/S3/FastAPI production migration; the current SQLite and local-storage path is single-node only.
- Deterministic Blender/Cycles final rendering or output PDFs.
- Path-traced or physically measured final imagery; the current browser render is a lighting/material preview, not a Cycles replacement.
- A high-quality render trigger from inside mode; **Save picture** is exposed with the outside camera controls, while the interactive **Realistic** toggle works in both outside and inside views.
- Share links, real product/pricing data, interior capture, and photo clean plates.
- Direct pointer dragging of openings in the plan; openings currently move by host-wall selection and numeric position fields.
- Automatic roof generation for arbitrary multi-wing footprints. Explicit `slabs` are the supported multi-level path; the derived gable roof remains a bounds-based preliminary preview.
- 3D stair flights, stair railings, and furniture; the stair hall is modelled as an enclosed room only.
- AI plan-reader quality benchmarking and a correction workflow beyond the existing manual geometry edits.
- Seedream planning imagery; its confidential-use retention exception is unresolved.
- 50-house/500-opening benchmark corpus and release thresholds.

## Source structure

```text
src/
  app/                  Next.js routes, API route handlers, and global styles
  components/           Workspace, landing, canvases, state, and dialogs
  lib/                  Scene revisions, geometry, catalog, pricing, and API client
  data/                 Demo canonical scene
  server/               Auth, projects, revisions, versions, uploads, storage, jobs
    ai/                 OpenRouter transport, plan schema/prompt, plan reader, scene compiler
    plan-import.ts      Import job lifecycle, cost, immutable ai-import revision
tests/                  Vitest checks for scene, catalog, pricing, and server domains
```

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run typecheck
npm run test
```

The source contract is `src/AGENTS.md`. Product scope remains `PRD.md`; delivery gates remain `DELIVERY_PLAN.md` and `ACCEPTANCE_TESTS.md`.
