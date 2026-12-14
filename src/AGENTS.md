# AI Architect Web Application Source

## Purpose

Own the implemented Next.js/TypeScript application, its interim server foundation, design system, canonical demo scene, catalog, pricing, revisions, and interactive 2D/3D workspace.

## Ownership

- `src/app` owns routes, layout, metadata, global styles, and API route handlers.
- `src/components` owns React UI, state provider, 3D/plan canvases, the current-view render pipeline and dialog, and workflow panels.
- `src/lib` owns scene revisions, geometry helpers, catalog eligibility, pricing, browser API client, and plan-page image rendering.
- `src/data` owns the demo architectural scene used by this implementation slice.
- `src/server` owns the interim single-node database schema, auth, projects, immutable revisions, versions, uploads, storage, and jobs. Its `ai/` modules own the OpenRouter transport, plan schema/prompt, plan reader, and scene compiler; `plan-import.ts` owns import idempotency, cost, and revision publication; `realistic-photo.ts` owns the optional render-to-photo request, authorization, and cost entry.

## Local Contracts

- Implement UI from `docs/DESIGN_SYSTEM.md` and `docs/UX_UI_SPEC.md`; no professional-CAD chrome or generic dashboard patterns.
- The canonical scene revision controls wall and opening geometry, products, eligibility, and pricing. Derived canvases read from it and never own geometry truth.
- Multi-level revisions use optional wall `baseHeightMm` plus explicit `slabs` (`floor` / `roof` / `terrace`, optional `railSides`) and `roofStyle`. Plan switches **Ground / Upper** when upper walls exist and draws the upper level over a faint ground ghost; 3D renders every level from the same revision. Do not flatten an imported two-storey plan, and do not auto-generate a derived roof when explicit roof slabs exist.
- Keep AI behavior honest. This M1 slice must not present placeholder analysis as actual detection/rendering.
- Every uploaded PDF/PNG/JPEG is plan-read automatically through the hosted reader; do not add a manual-only analyze step or a hardcoded plan trace. The reader classifies each sheet as a floor plan, exterior elevation, photo, mixed, or unreadable. Trace floor plans exactly when visible; when only exterior elevations or photos are visible, return an honest low-confidence massing draft with exterior walls and visible facade openings, labeled in notes, confidence, and source kind. Render at most six pages client-side with the labeled 0–1000 grid; the server accepts at most eight images and 56 MB per import.
- Plan reading runs only on the server through OpenRouter with the fixed `OPENROUTER_MODEL` (default `deepseek/deepseek-v4.1-flash-1017`), structured JSON output, `reasoning: { effort: "none" }`, and the API key server-side. When `OPENROUTER_PROXY_URL` is set, route through it; never call the provider from the browser.
- Imports must flush pending edits, send the current `baseRevisionId`, create one immutable `ai-import` revision, mark measurements `measurementSource: "ai"` and `reviewStatus: "needs_review"`, record actual provider/usage/cost, and cache success per upload. Failed imports keep files and the previous design intact. Multi-storey plans stay separate levels with explicit slabs and must not be flattened.
- `Render view` must reuse the live camera pose and the same canonical revision and shared site geometry. Enhance only environment, lighting, shadows, materials, and resolution; never stage a separate scene or imply geometry changes.
- `Render view` also offers **Make it look real**: post a downscaled JPEG of the render with the view and landscape/time presets to `POST /api/projects/:id/render`, and show the returned `bytedance-seed/seedream-5-5` photo in the same dialog with download and a switch back to the render. The route checks same-origin, auth, ownership, data-URL shape, and request size; it writes no revision. Keep the original render on any failure, label the photo illustrative, and record provider/model/`usage.cost`. The image model comes from `OPENROUTER_IMAGE_MODEL`.
- The interactive **Realistic** toggle exposes the same enhanced presentation without changing geometry or placement. Persist the preference and preserve the current camera pose across the quality remount. Keep glazing visibly transparent in both directions: show the lit interior through exterior windows and the shared site through interior windows, with no opaque or dark backing panel.
- Keep product-only estimates labeled as demo values until real CAD/USD pricing is supplied.
- Keep the studio friendly to older, non-technical homeowners: four plain steps (**Upload / Review / Design / Price**), three views (**Plan / Outside / Inside**), one **Your home** schedule, one camera bar, and collapsed advanced inspector sections. Use 44–48 px primary targets and no CAD-style chrome.
- On desktop, the **Your home** schedule and inspector collapse independently from labelled workspace-bar toggles, return their width to the canvas, and reopen from icon-only 44 × 48 px floating controls (**Your home** / **Details**) with a solid surface, strong border, accent icon, and shadow so they stay visible over plan, 3D, and document backgrounds. Show these controls at ≥1024 px only; below that width the compact **Your home** bar is the schedule entry point and no floating control appears. Persist the preference in `ai-architect:studio-panels`; closed regions must be inert. At 1024–1199 px the schedule is a drawer, the inspector remains in place, and Upload/Price keep a **Your home** control; at ≥1200 px that control opens the in-grid schedule.
- Maintain stable opening UUIDs across plan, 3D, inspector, and estimate.
- All canvas operations must have list, field, button, or keyboard alternatives.
- Use the documented warm-neutral tokens, Inter for controls, Source Serif for editorial headings, and 44–48 px touch targets for primary controls.
- Do not add a production dependency without verifying its license and purpose.
- The M1 server is single-node: Next.js route handlers, `node:sqlite`, and local object storage under the data root. Do not add multi-instance claims or features that assume shared storage before the PostgreSQL/Redis/S3/FastAPI migration.
- Enforce authentication, same-origin checks, and project ownership on every server mutation. Never trust client-provided ownership or settings.
- Revisions are immutable. Mutations carry `baseRevisionId`; stale bases return `409`. Re-posting the same revision ID must be idempotent.
- Accept uploads only after signature checks and within 100 MB, 20 files, and 30 PDF pages per project. Keep originals private.
- Store magic-link and session tokens hashed. Dev-echo magic links are non-production only.

## Work Guidance

- Prefer small React client components for interactive state and server components for static routes.
- Keep API route handlers thin; put validation, authorization, and persistence in `src/server`.
- Never import `src/server` modules into client components or expose secrets through `NEXT_PUBLIC_*`.
- Update tests and documentation when behavior, IDs, data contracts, or interaction contracts change.
- Dispose Three.js geometries/materials and browser resources on unmount.
- Fit 3D camera presets to the model bounds and current canvas aspect; interior views must stay enclosed and keep the selected opening in frame. Scale orbit limits, the camera far plane, and standard-mode fog to the fitted distance so large imported houses are neither clipped nor fogged out.
- Do not call AI providers from the browser or store API keys in frontend code.

## Verification

- Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` before considering source changes complete.
- `npm run test` includes scene/catalog/pricing checks, plan-scene compilation, and server auth, project/revision, and upload checks in `tests/server-*.test.ts`.
- Verify automatic plan import through the real file input for a one-page ranch plan, a multi-page two-storey plan, and an exterior-elevation-only sheet: reading state, result stats, one `ai-import` revision, floor-plan versus estimated-elevation labeling, Review and Design rendering, Ground/Upper switch, and no console errors.
- Verify the landing page and studio on desktop width, 900px or below, and 479px or below.
- Verify undo/redo, product eligibility, unit switching, CAD/USD switching, and persistence restore.
- Verify guest bootstrap, magic-link claim, project create/switch/rename/archive, upload limits, stale-write conflict recovery, offline retry, and reload persistence.
- Verify plan labels, plan selection card, wall endpoint dragging, numeric wall fields, 3D exterior/interior framing, and mobile bottom sheet at 1280, 900, 640, and 390 px.
- Verify the **Floor plan** Ground/Upper switch, faint ground ghost, explicit slab/roof/terrace rendering, and flat-roof suppression of the derived gable when a revision has upper walls.
- Verify **Save picture** opens **Render view** with the live camera framing and shared model/site, returns a downloadable 3000 px desktop or 2000 px mobile PNG, labels the layout/lighting honestly, fits desktop and mobile, and fails without losing edits.
- Verify **Make it look real** shows progress, displays the AI photo, switches between render and photo, downloads both, records cost, and keeps the render plus a retry when the request fails. Verify the route rejects cross-origin, unauthenticated, non-image, and oversized bodies.
- Verify the **Realistic** toggle enables/disables the enhanced canvas in outside and inside, preserves the camera pose, persists after reload, and causes no overflow or console errors. Verify landscape/time selects appear only when on, standard mode shows no caption or landscape planting, and the enhanced caption reads **Real measurements · illustrative lighting**. Verify windows read as clear glazing in both directions in standard, Realistic, and Render view, with no opaque backing.
- Verify the four steps, **Plan / Outside / Inside**, **Your home** tabs, collapsed advanced sections, and 44–48 px targets at 1280, 900, 640, and 390 px with no clipped labels or horizontal overflow.
- Verify manual wall creation/deletion, hosted-opening cascades and undo, opening add/move/resize/reclassify/delete, invalid-edit recovery, and reload persistence.
