# AI Architect — Product Requirements Document

- **Status:** Draft for client validation
- **Version:** 0.1
- **Date:** 2026-12-13
- **Source baseline:** `AI Architect - Build Brief for Ben.md`
- **Related documents:** `TAD.md`, `DELIVERY_PLAN.md`, `UX_UI_SPEC.md`, `ACCEPTANCE_TESTS.md`

## 1. Product vision

AI Architect turns residential architectural plans or photographs into a consistent, editable model of a home. A homeowner can review detected windows and doors, correct dimensions, choose products, inspect the result from outside and inside, and receive a preliminary price range.

The product must make advanced reconstruction and rendering understandable to a non-technical homeowner without concealing uncertainty.

### Product promise

> See eligible windows and doors on your own house, from outside and inside, with dimensions and a preliminary price range you can understand.

### Exactness contract

The system must distinguish:

- **Source-verified facts:** values read from usable plans, schedules, calibrated geometry, or user input.
- **AI-assisted inferences:** detections and estimates requiring confidence and review.
- **Assumptions:** missing architectural information explicitly supplied by rules or the user.
- **Approved model geometry:** the canonical scene after validation.
- **Generated appearance:** visual output, which may be illustrative and is never evidence of geometry by itself.

For complete and internally consistent inputs, final geometry-locked views must be exact projections of the approved model within camera and raster precision. No requirement in this document guarantees exact reconstruction of missing or contradictory real-world information.

## 2. Goals and non-goals

### 2.1 Goals

- Support new-build plans and existing-home photographs.
- Prioritize reliable opening detection and editable measurements.
- Maintain one opening identity across source views, 3D, renders, interiors, and estimates.
- Let users correct every AI-produced opening and measurement.
- Produce exterior views, an interactive 3D model, interior views, and price ranges.
- Make product replacement local, predictable, and efficient.
- Work well on desktop and mobile browsers.
- Minimize cost per approved project, not merely cost per model invocation.
- Preserve confidentiality of plans, photographs, projects, and share links.

### 2.2 Non-goals for this phase

- Ordering, payments, booking, or marketing lead capture.
- Construction-ready or permit-ready documentation.
- Binding quotations or ordering-grade measurements.
- Curtains, siding, roofing, landscaping, or other non-window/door products.
- Native applications or a PWA wrapper.
- General-purpose professional CAD/BIM authoring.
- Guaranteed full-house reconstruction from one uncalibrated photograph.
- Arbitrary Blender Python execution in the browser or on public workers.

The data model must permit additional product categories later without changing opening identity or project fundamentals.

## 3. Users and jobs to be done

### 3.1 Homeowner planning a new build

**Input:** PDF or image plans, sometimes with elevations, sections, schedules, or dimensions missing.

**Job:** “Help me check that the house is interpreted correctly, choose windows and doors, and understand the visual and price impact.”

**Needs:** guided upload, understandable corrections, explicit assumptions, consistent views, and no CAD terminology unless explained.

### 3.2 Homeowner renovating an existing house

**Input:** exterior/interior photos, opening close-ups, and optional known measurements.

**Job:** “Show replacement products on my actual house without changing everything else, and tell me what is approximate.”

**Needs:** source-photo preservation, local editing, old-frame removal, measurement guidance, and clear limits on inferred views.

### 3.3 Design-focused homeowner comparing options

**Job:** “Let me try products on one opening or many, compare versions, undo mistakes, and share the result.”

**Needs:** responsive 2D/3D editing, bulk actions with previews, saved versions, synchronized comparisons, and straightforward sharing.

## 4. Core product decisions

| ID | Decision |
|---|---|
| PD-01 | One canonical, versioned architectural scene is the source of geometry and product truth. |
| PD-02 | AI proposes classifications, detections, measurements, and appearance; deterministic code and user-confirmed values control geometry. |
| PD-03 | Geometry-locked rendering is the default. AI-enhanced concept rendering is optional and labeled. |
| PD-04 | Plan-based and photo-based projects share opening/product/pricing models but use different reconstruction pipelines. |
| PD-05 | Users review uncertain geometry before expensive final rendering. Manual correction is always available. |
| PD-06 | Exterior, interior, 3D, and estimates derive from the same opening and product records. |
| PD-07 | Runtime processing uses application workers and queues, not GitHub Actions. |
| PD-08 | The interface prioritizes homeowner language, progressive disclosure, and a semantic opening and wall schedule as an accessible alternative to 3D selection. |

## 5. End-to-end experiences

### 5.1 Plan-based project

1. Create a project and choose **Architectural plans**.
2. Upload PDF, PNG, or JPG files; receive immediate file and quality feedback.
3. Review sheet classification, orientation, elevations, floor plans, sections, schedules, and rejected regions.
4. Review detected openings, cross-view matches, scale calibration, dimensions, and assumptions.
5. Correct openings and measurements in a synchronized source/3D workspace.
6. Confirm the geometry and disclose any remaining assumptions.
7. Generate the shared house model, exterior views, interactive 3D, and interior views.
8. Select an opening and configure an eligible product from outside or inside.
9. Apply changes locally or by type, side, or whole house; preview bulk changes.
10. Review per-opening and total preliminary price ranges.
11. Save versions, compare them, export a PDF, and create a revocable share link.

### 5.2 Photo-based project

1. Create a project and choose **Home photos**.
2. Receive capture guidance for whole sides, individual openings, and known measurements.
3. Upload one or more photos; correct quality and orientation issues.
4. Review detected openings, masks, approximate dimensions, and confidence.
5. Correct the opening outline and the area where old frame/wall work is allowed.
6. Choose a product and, if available, calibrate scale with a known reference.
7. Generate a clean plate, render the catalog product with estimated camera geometry, and composite it into the authorized region.
8. Inspect the result at full resolution and correct residual old-frame or mask artifacts.
9. Optionally provide multi-view/RGB-D/interior captures for additional views; do not fabricate unsupported views as facts.
10. Save versions, review the estimate, export, and share.

## 6. Functional requirements

### FR-01 — Projects and uploads

- Create, rename, reopen, duplicate, archive, and delete projects.
- Start with plans or photos without requiring professional knowledge.
- Accept single/multi-page PDF, PNG, and JPG plans; accept common phone-photo formats.
- Show file progress, type, size, dimensions, page count, and actionable rejection reasons.
- Preserve immutable original uploads and derived normalization artifacts separately.
- Support resumable project state and safe retry after interruption.

### FR-02 — Upload quality and sheet sorting

- Assess blur, darkness, angle, resolution, cropping, and perspective.
- Explain exactly how to recapture or replace unusable inputs.
- Classify elevations, floor plans, sections, site plans, title blocks, notes, and schedules.
- Split sheets containing multiple drawing regions or elevations.
- Correct rotation and usable perspective distortion while retaining source transforms.
- Label front, rear, left, and right elevations with confidence and allow correction.
- Ignore irrelevant content only with a visible record and restore option.

### FR-03 — Opening detection and identity

- Detect windows, doors, and sliding doors in plans and photos.
- Classify supported types where evidence permits; otherwise use `unknown` and request review.
- Support casement, awning, slider, single/double hung, fixed/picture, bay/bow, entry, French, and sliding patio types.
- Assign a permanent UUID independent of detection order, coordinates, object names, and product SKU.
- Link appearances of the same opening across plans, elevations, schedules, photos, renders, and 3D.
- Store confidence and source evidence for every detection and relationship.
- Never silently merge conflicting matches or invent a missing detection to satisfy topology.
- Target zero missed openings and zero false positives on the agreed clean-plan release benchmark; always provide uncertainty review for unseen inputs.

### FR-04 — Measurements and units

- Estimate width and height for every opening from the available input.
- Use explicit schedules/dimensions before calibrated scale, reference inference, or photo estimation.
- Mark photo/LiDAR-derived and uncalibrated values approximate.
- Store value, canonical unit, source, confidence, evidence, and revision.
- Let users edit every value; user values override AI estimates without deleting provenance history.
- Support inches and millimetres with locale-aware input and switching without changing the stored value.
- Surface contradictory dimensions or scales and require resolution rather than silently averaging them.

### FR-05 — Geometry review and manual workspace

- Synchronize selection across source plan/elevation/photo, house schedule, and 3D.
- Add, select, delete, move, resize, and reclassify openings.
- Edit opening location labels, dimensions, host wall, and source-view polygons.
- Create, select, reshape, and delete walls with numeric length, direction, position, height, and thickness; deleting a wall removes its hosted openings with undo restoration.
- Show low-confidence and conflicting items in a dedicated review queue.
- Provide an orthographic projected-model overlay for plan/elevation comparison.
- Show assumptions and missing information in homeowner language.
- Require confirmation of the geometry, or explicit acceptance of remaining uncertainty, before final rendering.

### FR-06 — Canonical 3D model

- Build walls, rooms, slabs, roofs, levels, openings, and product instances from the approved scene.
- Preserve opening IDs, dimensions, host relationships, positions, and products.
- Support rotate, pan, zoom, reset, elevation cameras, and opening-focused cameras.
- Provide desktop and mobile controls plus list-driven alternatives to gestures.
- Update the model immediately after an edit; invalidate dependent renders lazily.
- Display build progress and a usable fallback when WebGL/model loading fails.
- Prioritize opening position and size over decorative architectural detail.

### FR-07 — Exterior visualization

- Generate every supported side from the same canonical scene and shared environment.
- Keep materials, colours, lighting, season, weather, and surroundings consistent.
- Preserve the real photograph in photo-based projects except within the authorized edit envelope.
- Offer orthographic validation cameras and separate perspective presentation cameras.
- Support optional time-of-day, season, and weather controls as shared scene settings.
- Label AI-enhanced output as illustrative; do not present it as proof of geometry.

### FR-08 — Interior visualization

- Generate rooms from the approved floor plan and opening relationships.
- Let users jump from an opening to its interior view.
- Use the same product, grids, hardware, dimensions, and glass as the exterior.
- Support different interior/exterior colours and finishes when allowed by the product.
- Represent lighting and the view out consistently with the shared environment.
- Request or disclose missing interior geometry; exterior photos alone cannot establish real interior rooms.

### FR-09 — Catalog and product replacement

- Provide realistic dummy products, options, rules, and pricing in a replaceable data format.
- Configure type, style, dimensions, exterior/interior colour, finish, glass, grids, hardware, handing, and other product-specific options.
- Show only eligible configurations based on opening type, dimensions, and product rules.
- Explain why a product or option is unavailable.
- Replace the selected product without recreating unrelated openings.
- Remove the old product and old frame geometry from derived scenes and photo clean plates.
- Update 3D, dependent exterior/interior renders, and estimates from one transaction.
- Preserve all other opening selections.

### FR-10 — Bulk changes, revisions, and comparison

- Apply a product/configuration to one opening, all compatible openings of a type, one side, or the whole house.
- Show affected opening count and ineligible/skipped openings before bulk confirmation.
- Provide undo/redo across detection corrections, measurements, products, and environment changes.
- Save named design versions and restore them as new revisions without deleting history.
- Compare two versions side by side with synchronized cameras and product/price differences.
- Track which assets and renders are stale after each revision.

### FR-11 — Price estimate

- Calculate low/high ranges from versioned product, option, size, quantity, and pricing rules.
- Show per-opening and total breakdowns, currency, and pricing-data version.
- Update estimates live after product, option, or measurement changes.
- Identify custom/nonstandard or unpriced configurations instead of inventing a price.
- Display “Preliminary estimate only; not a binding offer” near every total and export.
- Keep product, installation, tax, and other components separate if introduced by the client’s pricing rules.

### FR-12 — Save, PDF, and sharing

- Save projects automatically and show save status without blocking editing.
- Export a PDF containing project metadata, renders, opening list, measurements/sources, products, estimate, assumptions, and disclaimers.
- Create revocable share links with explicit scope and optional expiry.
- Prevent shared users from editing the source project.
- Let recipients inspect views, products, measurements, and estimate without exposing unrelated uploads or private metadata.

### FR-13 — Processing, failure, and recovery

- Show actual staged progress for classification, detection, geometry, 3D, and rendering.
- Never substitute an indeterminate spinner or fake percentage for known job state.
- Let users leave and return without losing jobs or revisions.
- Retry idempotent failed steps safely and avoid duplicate model charges.
- Explain what failed, what is unaffected, what the user can do, and whether retry is safe.
- Support cancellation and partial results where dependencies permit.
- Preserve the last valid scene and render after any failed edit.

## 7. Non-functional requirements

### NFR-01 — Accuracy and validation

- Maintain independent numerical, topological, and projected-geometry checks.
- Evaluate opening accuracy in physical units, not only polygon IoU or visual appeal.
- Require a frozen, house-separated benchmark corpus and documented release thresholds.
- Label measured, observed, inferred, assumed, AI-estimated, and user-confirmed values distinctly.

### NFR-02 — Privacy and security

- Encrypt uploads and derived assets in storage and transit.
- Enforce project-level authorization on every API and asset request.
- Use short-lived signed asset URLs and revocable sharing.
- Do not place confidential plans/photos in public logs, prompts, traces, or analytics.
- Support project deletion, retention configuration, and secret redaction.
- Treat untrusted modeling scripts and uploads as resource and security risks.

### NFR-03 — Accessibility and usability

- Target WCAG 2.2 AA for the web application.
- Provide keyboard access and an opening-list alternative to canvas/3D interactions.
- Do not require gesture-only, colour-only, hover-only, or drag-only operation.
- Respect reduced motion and support browser zoom and reflow.
- Use clear instructions and actionable errors for non-technical users.

### NFR-04 — Performance targets to validate

These are initial engineering budgets, not claims of current performance:

- Immediate UI response within 100 ms for ordinary controls.
- Upload acknowledgement and initial quality state within 2 seconds when network conditions permit.
- Visible job-state updates within 2 seconds of worker state change.
- A cached project and opening list usable before the full 3D model finishes loading.
- Interactive 3D targeting 30 fps on supported mid-range mobile devices and 60 fps on typical desktops after loading.
- Progressive model loading with an initial compressed house-model target of 15 MB or less for the agreed reference house; exceptions must be measured and disclosed.

### NFR-05 — Cost and reliability

- Record model/provider version, retries, latency, compute, tokens where applicable, and estimated cost for every paid operation.
- Cache by relevant canonical-scene content hash and model/renderer version.
- Avoid regenerating unrelated openings, views, and estimates.
- Track cost per approved project and number of rejected/regenerated outputs.
- Make paid providers replaceable behind internal interfaces with pinned versions and evaluation results.

### NFR-06 — Compatibility

- Support current and previous major versions of Chrome, Safari, Edge, and Firefox on desktop.
- Support current and previous major versions of mobile Safari and Chrome on agreed test devices.
- Provide useful fallback for missing WebGL, low memory, failed WASM, and unsupported capture features.

## 8. Output definitions

| Output | Required content | Accuracy label |
|---|---|---|
| Interactive model | Shared geometry, opening IDs, products, exterior/interior materials | Exact to approved model |
| Exterior renders | Every supported side, shared environment, selected products | Geometry-locked or AI-enhanced concept |
| Interior renders | Room/opening cameras, matching products and shared environment | Geometry-locked or AI-enhanced concept |
| Photo visualizations | Original photo outside authorized edit envelope, selected product inside | Same-view visualization; scale limitations shown |
| Opening schedule | UUID, label, type, location, dimensions, source, confidence, product | Per-field provenance |
| Price range | Per-opening and total low/high values and pricing version | Preliminary, not binding |
| PDF/share link | Views, schedule, products, estimate, assumptions, disclaimers | Same as source artifacts |

A high-quality still must come from the current interactive camera and the same canonical house/site geometry. It may enhance environment, lighting, shadows, materials, and resolution only; it must not stage a separate scene or imply that geometry changed. The interactive canvas offers the same presentation enhancement through a **Realistic** toggle, which preserves the current camera and works in exterior and interior views.

## 9. Product measures

- Project activation: geometry confirmed, at least one product selected, one usable view generated, and estimate displayed.
- Detection correction rate and time spent correcting per opening.
- Percentage of projects requiring manual scale resolution.
- Render acceptance rate and regenerations per accepted view.
- Product-swap success without unrelated geometry changes.
- Task completion for upload → review → visualize → estimate on desktop and mobile.
- Cost and processing time per approved project by input class.
- User-reported confidence and ease of correction in usability tests.

Analytics must not include confidential image content or raw measurements unless explicitly approved.

## 10. Client decisions

The client accepted the recommended starting defaults on **2026-12-10**, with launch markets in **Canada and the United States** and real product prices to be supplied later.

| Decision | Accepted starting contract |
|---|---|
| Market, currency, and pricing | Launch in Canada and the USA. Use **CAD for Canadian projects and USD for US projects**, stored as currency-specific pricing data without assuming a live FX conversion. Start with **product-only estimates**; installation and tax are excluded and labelled as such. Development uses clearly labelled **dummy/demo prices**. Real customer-facing estimates remain disabled until the client supplies real product prices and pricing rules. |
| Clean-plan benchmark | Start with at least **50 houses and 500 manually labelled openings**, covering varied plan styles. A clean plan is readable, sufficiently resolved, and has every opening discernible to a human without severe blur, cropping, or destructive compression. Maintain house-separated tuning and frozen exam sets; the benchmark does not imply universal perfection. |
| Upload and house limits | Initial limits are **100 MB total per project, 20 files, 30 PDF pages, and up to 3 storeys**, focused on typical detached houses and townhouses. Larger/unsupported projects receive a clear review message rather than an unexpected failure. Limits may expand after performance evidence. |
| Catalog and realism | Start with **24–36 configurable base products** covering the brief’s window, entry/French door, and sliding/patio-door categories. Include dimensions, interior/exterior colours and finishes, glass, grids, and hardware. Use realistic and consistent illustrative assets, not manufacturer-certified replicas. Real manufacturer data can replace dummy data later. |
| Accounts and sharing | Let users start as guests. Require passwordless **email magic-link sign-in** for long-term saving or sharing. Shared links are **read-only**, expire after **30 days**, and can be revoked at any time. Original plans/photos are excluded by default. Authentication is for access control, not marketing lead capture. |
| Retention and AI data use | Keep active projects until the user deletes them. Remove deleted projects from the app immediately and purge backups within **30 days**. AI providers must not train on or reuse uploads. Use the shortest available provider retention—zero where possible—and document every exception before routing confidential data. |
| Rendering modes | Launch with **Accurate / geometry-locked** rendering. Evaluate AI-enhanced images internally and enable them only after geometry, quality, privacy, and cost gates pass. Any released AI output is optional and labelled **AI-enhanced concept**. |
| Sculta | Keep Sculta **experimental and outside production**. Use the Blender-based reference geometry pipeline first. Reconsider only after legal approval of GPL obligations and successful full-house validation. |
| Photo capture tiers | One or a few photos support **same-view photo editing only**. Interactive full-house 3D requires guided overlapping photos/video or RGB-D/LiDAR capture. Genuine interior views require interior photos/360° captures or architectural plans. Unsupported views must not be presented as observed reality. |
| Performance, cost, and review targets | Initial targets are upload feedback within **2 seconds** when network conditions allow, first useful preview within **5 minutes**, a full typical project within **15 minutes**, and manual review under **5 minutes** for a clean simple house. Use **$5 AI/compute cost per approved project** as the initial benchmark ceiling, then adjust from measured evidence. These are targets, not guarantees. |

### Outstanding client input

- **Real CAD and USD product prices and pricing rules:** required before activating non-demo customer estimates.
- **Seed/Seedream retention exception:** Seed and Z.ai are documented by OpenRouter as not training on prompts, but their direct-provider retention period is unknown. Confidential production use of Seedream remains blocked until the client accepts that exception or a suitable agreement/alternative is in place. GLM avoids this issue in production by using the fixed `z-ai/glm-5.3-flash` model with zero-data-retention routing. `MODEL_PROVIDERS.md` owns the model and key configuration.
- Any future changes to these defaults require a PRD revision and corresponding updates to delivery, architecture, UX, and acceptance documents.

## 11. Acceptance and traceability

`ACCEPTANCE_TESTS.md` maps these requirements to release checks. `TAD.md` defines the implementation architecture. `UX_UI_SPEC.md` defines screens and interactions. `DELIVERY_PLAN.md` sequences proof-of-concept work and releases without assuming that a visual demo proves engineering accuracy.
