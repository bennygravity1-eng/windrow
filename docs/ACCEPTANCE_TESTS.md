# AI Architect — Acceptance and Release Test Plan

- **Status:** Initial acceptance contract; thresholds require client approval
- **Version:** 0.1
- **Date:** 2026-12-13
- **Traces:** `PRD.md`, `TAD.md`, `UX_UI_SPEC.md`, `MODEL_BENCHMARK.md`

## 1. Test policy

Acceptance requires objective evidence across functionality, physical geometry, visual output, usability, accessibility, privacy, reliability, and cost. A successful screenshot or one demonstration house is not sufficient.

### Rules

- Use versioned, house-separated test data and independent ground truth.
- Test deliberately incorrect AI output as well as ideal inputs.
- Never weaken a failing expectation without documented evidence and client approval.
- Treat source-quality tolerances separately from deterministic propagation errors.
- Verify final decoded user artifacts, not only intermediate renderer state.
- Run the critical suite after every scene-schema, model, geometry-engine, renderer, pricing, or compositor change.

### Severity

- **P0:** blocks release—incorrect geometry/identity/price, lost work, privacy exposure, inaccessible core flow, unsafe retry, or unrecoverable job.
- **P1:** blocks the affected feature—significant visual artifact, misleading state, device-specific failure, or budget breach without approved fallback.
- **P2:** non-blocking polish issue with documented owner and due milestone.

## 2. Requirement trace matrix

| Requirement | Acceptance coverage |
|---|---|
| FR-01 Projects/uploads | AT-UP-001–008 |
| FR-02 Quality/sorting | AT-SORT-001–005 |
| FR-03 Detection/identity | AT-DET-001–006 |
| FR-04 Measurements | AT-MEAS-001–006 |
| FR-05 Review/manual workspace | AT-EDIT-001–010 |
| FR-06 Canonical 3D | AT-3D-001-009 |
| FR-07 Exterior | AT-EXT-001–005 |
| FR-08 Interior | AT-INT-001–004 |
| FR-09 Products | AT-PROD-001–007 |
| FR-10 Bulk/revisions | AT-REV-001–006 |
| FR-11 Estimates | AT-PRICE-001–004 |
| FR-12 Save/PDF/share | AT-OUT-001–006 |
| FR-13 Jobs/recovery | AT-JOB-001–007 |
| NFR-01 Accuracy | AT-GEO-001–006 and model benchmark |
| NFR-02 Privacy/security | AT-SEC-001–008 |
| NFR-03 Accessibility/usability | AT-UX-001–011 and UX evaluation |
| NFR-04 Performance | AT-PERF-001–005 |
| NFR-05 Cost/reliability | AT-COST-001–005 |
| NFR-06 Compatibility | AT-COMP-001–005 |

## 3. Functional acceptance cases

### AT-UP — Projects and uploads

- **AT-UP-001:** Create a plan project, upload valid multi-page PDF/JPG/PNG files, and verify immutable originals, normalized derivatives, metadata, and ownership.
- **AT-UP-002:** Upload a renamed or malicious file with mismatched signature; verify safe rejection and actionable feedback without parser exposure.
- **AT-UP-003:** Interrupt and resume upload/processing; verify no lost project, duplicate source, or blank screen.
- **AT-UP-004:** Reject an oversized/page-limit/decompression-bomb input according to configured limits and preserve other valid files.
- **AT-UP-005:** Rename, duplicate, archive, reopen, and delete a project; verify each operation’s scoped effect and revision history.
- **AT-UP-006:** Start a photo project on a phone using file browse/camera where supported and show capture guidance before upload.
- **AT-UP-007:** Upload a one-page plan PDF, a PNG/JPEG plan image, and a multi-page two-storey plan PDF through the real file input. Verify the app renders up to six pages automatically, shows uploading/reading/ready or failure states, creates one immutable `ai-import` revision marked `ai`/`needs_review`, and opens the draft in Review and Design with the correct levels, walls, and openings.
- **AT-UP-008:** Upload an exterior-elevation-only sheet and an exterior photograph through the real file input. Verify the reader does not return a "no plan" failure, creates one `ai-import` revision with `sourceKind` `elevations` or `photos`, one level per visible storey, exterior walls and visible openings, low confidence, and explicit assumptions; verify Upload and Review state that the footprint and opening layout are estimated, and that no interior partitions are invented.

### AT-SORT — Quality and sorting

- **AT-SORT-001:** Classify mixed elevations, floor plans, sections, schedules, site plans, notes, and title blocks; verify ignored content remains visible/restorable.
- **AT-SORT-002:** Split a sheet containing several elevations and retain source-to-region transforms.
- **AT-SORT-003:** Straighten rotated/photographed plans and report when usable rectification is impossible.
- **AT-SORT-004:** Detect blur, darkness, cropping, low resolution, and severe angle; each error states exactly how to fix it.
- **AT-SORT-005:** Assign elevation sides with confidence and allow user correction without losing downstream aliases.

### AT-DET — Detection and identity

- **AT-DET-001:** Run the agreed clean-plan frozen benchmark; require zero missed openings and zero unreviewed false positives within that defined scope.
- **AT-DET-002:** Include decorative lines, dimensions, furniture, and non-opening symbols; verify no confident false opening is created.
- **AT-DET-003:** Match one opening across plan, elevation, schedule, generated model, render manifest, interior, and estimate using the same UUID.
- **AT-DET-004:** Present two plausible cross-view matches; verify conflict/low-confidence review instead of silent merging.
- **AT-DET-005:** Change detection order or product SKU; verify opening UUID remains unchanged.
- **AT-DET-006:** Force an uncertain type; verify `unknown` and review rather than an unsupported precise classification.
- **AT-DET-007:** Upload two different plans; verify the imported geometry follows each page image and no hardcoded plan trace is substituted. Re-import the same upload and verify the cached result returns without a second model charge.

### AT-MEAS — Measurements

- **AT-MEAS-001:** Where schedule/dimension, scale, and AI estimate disagree, verify the documented precedence and visible conflict behavior.
- **AT-MEAS-002:** Calibrate using multiple independent dimension chains and report residuals; reject or flag incompatible scales.
- **AT-MEAS-003:** Edit width/height in inches and millimetres; verify equivalent canonical value, provenance, and no unit-rounding drift.
- **AT-MEAS-004:** Override an AI estimate; verify the new user value drives geometry, products, views, and price while history remains inspectable.
- **AT-MEAS-005:** Process an uncalibrated single photo; verify dimensions are not presented as measured facts.
- **AT-MEAS-006:** Process reference-calibrated photo/multi-view data; verify the stated scale method, approximation, and independent control-distance check.
- **AT-MEAS-007:** Import a plan with no readable printed dimensions; verify the result states that a typical house scale was assumed, keeps measurements `needs_review`, and never presents the scale as measured.

### AT-EDIT — Review and manual workspace

- **AT-EDIT-001:** Select one opening from source view, list, and 3D; verify synchronized highlight and inspector in all three.
- **AT-EDIT-002:** Add, delete, move, resize, and reclassify an opening; verify scene, host wall, list, 3D, dependent views, and estimate update.
- **AT-EDIT-003:** Correct a wrong host wall and dimension; verify validation reruns and dependent artifacts become stale.
- **AT-EDIT-004:** Filter low-confidence/conflicted/assumed items and complete the review without using 3D gestures.
- **AT-EDIT-005:** Compare an orthographic model projection with the registered elevation and detect deliberate corner/edge errors.
- **AT-EDIT-006:** Attempt final rendering with unresolved required conflicts; verify a clear blocker and direct navigation to each issue.
- **AT-EDIT-007:** Confirm geometry with accepted assumptions; verify those assumptions remain visible in project, views, PDF, and share metadata.
- **AT-EDIT-008:** Create a wall, drag each endpoint, and enter exact length, direction, start, height, and thickness; verify plan, 3D, schedule, revision history, and reload persistence stay synchronized.
- **AT-EDIT-009:** Delete a wall with hosted openings; verify inline confirmation, hosted-opening removal, undo restoration, and that an empty plan keeps Add wall available.
- **AT-EDIT-010:** Enter an invalid wall or opening edit; verify the committed value is preserved, a geometry error is announced, and the next valid edit clears it.
- **AT-EDIT-011:** Add upper-floor walls, explicit floor/roof/terrace slabs, and a flat roof; verify the **Floor plan** Ground/Upper switch appears, the upper plan draws over a faint ground-floor ghost, selecting an upper opening switches to Upper, and slabs/levels persist through save, reload, and undo without flattening the house.

### AT-3D — Interactive model

- **AT-3D-001:** Rotate, pan, zoom, reset, choose elevation cameras, and focus an opening using controls and list actions.
- **AT-3D-002:** Change a product; verify the same opening node/product updates without unrelated mesh or transform changes.
- **AT-3D-003:** Change width/height/position; verify host-wall void and all dependent views update from a new revision.
- **AT-3D-004:** Load a project incrementally; opening list and metadata remain usable before full model download.
- **AT-3D-005:** Simulate WebGL/model-download failure; verify useful static/source fallback and retry without losing edits.
- **AT-3D-006:** Switch versions repeatedly; verify GPU resources/object URLs are released and no stale model remains visible as current.
- **AT-3D-007:** Orbit to a new view and choose **Save picture**; verify the resulting PNG uses that camera pose and the same house/site geometry and products, improves only environment/lighting/shadows/materials/resolution, carries the **Your layout is unchanged · lighting and planting illustrative** label, downloads, and fails without losing edits.
- **AT-3D-011:** In **Save picture**, choose **Make it look real**; verify the photo appears in the dialog without a separate staged scene, preserves the camera framing and house layout as far as the model allows, switches between **Rendered view** and **Realistic photo**, downloads the JPEG photo and the original PNG, records provider/model/`usage.cost`, labels the photo illustrative, keeps the render and edits on failure, and makes no revision or geometry change.
- **AT-3D-008:** Enable and disable **Realistic** in outside and inside views; verify the camera pose is preserved, only sky/lighting/shadows/materials/exposure/planting change, enhanced mode shows the **Real measurements · illustrative lighting** caption while standard mode has none, the landscape and time selects appear only when Realistic is on, the preferences survive reload, and no geometry, product, placement, or site change occurs.
- **AT-3D-009:** View a window from outside, inside, and **Render view** in standard and Realistic modes; verify the glazing reads as clear glass, the lit room shows through from outside, the shared site shows through from inside, tint and reflection stay subtle, and no opaque, mirrored, or dark backing panel appears.
- **AT-3D-010:** Load a two-storey scene with explicit floor, roof, and terrace slabs; verify both levels render, the flat roof shows no derived gable, terrace railings appear only on the specified sides, interior focus targets the selected level, and **Save picture** and **Realistic** reuse the same slabs, camera pose, and products.

### AT-EXT — Exterior visualization

- **AT-EXT-001:** Generate front/rear/left/right views and verify shared house geometry, products, materials, lighting, season, and surroundings.
- **AT-EXT-002:** Distinguish orthographic validation cameras from perspective presentation cameras and validate each appropriately.
- **AT-EXT-003:** Change environment settings; verify all newly generated views use one environment revision and dependent caches invalidate.
- **AT-EXT-004:** Compare geometry-locked and AI-enhanced outputs; verify explicit labels and separate acceptance criteria.
- **AT-EXT-005:** Fail one side’s render; verify successful sides and last valid scene remain available with a scoped retry action.

### AT-INT — Interior visualization

- **AT-INT-001:** Jump from an opening to its interior view; verify matching UUID, product, dimensions, grids, hardware, and glass.
- **AT-INT-002:** Configure different interior/exterior finishes; verify allowed differences and consistency on both sides.
- **AT-INT-003:** Change a window from outside; verify the interior product and price update without independent reselection.
- **AT-INT-004:** Attempt genuine interior generation from exterior photos alone; verify a request for interior capture/model or an explicit inferred-concept label, never a factual claim.

### AT-PROD — Products

- **AT-PROD-001:** Filter catalog by opening type/dimensions and verify all offered configurations are eligible.
- **AT-PROD-002:** Select an unavailable option through a crafted request; verify server-side rejection with a homeowner-readable explanation.
- **AT-PROD-003:** Swap only the selected product; verify old product/frame removal and unchanged unrelated openings.
- **AT-PROD-004:** Change grids/hardware/handing/glass; verify the exact configuration in GLB, exterior, interior, schedule, and estimate.
- **AT-PROD-005:** Attempt a size outside manufacturer limits; verify prevention and no misleading price/render.
- **AT-PROD-006:** Use a transparent replacement over an old frame; verify clean-plate removal prevents residual old-frame pixels inside the authorized mask.
- **AT-PROD-007:** Retry a failed product render; verify the last valid product/view remains until the new artifact passes validation.

### AT-REV — Bulk actions and revisions

- **AT-REV-001:** Apply by opening, compatible type, side, and whole house; verify affected and skipped/ineligible counts before commit.
- **AT-REV-002:** Undo/redo detection corrections, dimension edits, products, and environment changes; verify complete scene state restoration.
- **AT-REV-003:** Save named versions and restore an earlier one; verify a new child revision preserves history.
- **AT-REV-004:** Compare versions with synchronized cameras and correct product/measurement/price differences.
- **AT-REV-005:** Edit from two clients using the same base revision; verify stale-base conflict handling rather than silent overwrite.
- **AT-REV-006:** Verify only dependent artifacts become stale after each revision class.

### AT-PRICE — Estimates

- **AT-PRICE-001:** Run golden product/option/size/quantity cases; verify exact low/high per-opening and total results by pricing revision.
- **AT-PRICE-002:** Change product, option, or measurement; verify immediate deterministic recalculation without image generation.
- **AT-PRICE-003:** Use an unpriced/custom configuration; verify an explicit unavailable-price state rather than an invented number.
- **AT-PRICE-004:** Verify currency, pricing revision, component breakdown where enabled, and preliminary/non-binding disclaimer in UI, PDF, and share views.

### AT-OUT — Save, PDF, and sharing

- **AT-OUT-001:** Leave and return during every processing stage; verify revisions, jobs, progress, and last valid artifacts resume correctly.
- **AT-OUT-002:** Export PDF and verify renders, UUID schedule, dimensions/sources, products, estimate, assumptions, and disclaimers match the shared revision.
- **AT-OUT-003:** Create a read-only scoped share; verify it exposes only curated artifacts and no unrelated originals, metadata, or edit APIs.
- **AT-OUT-004:** Revoke/expire/rotate a link and verify access ends on cached and fresh requests within the documented cache window.
- **AT-OUT-005:** Verify public exports remove EXIF/location and other configured private metadata.
- **AT-OUT-006:** Fail PDF generation and retry without losing prior valid exports or duplicating charges unnecessarily.

### AT-JOB — Processing and recovery

- **AT-JOB-001:** Verify persisted stages for classification, detection, geometry, 3D, and render; no fake timed percentage or indefinite blank spinner.
- **AT-JOB-002:** Kill a worker before/after provider invocation and artifact publication; verify lease recovery and no duplicate visible result.
- **AT-JOB-003:** Deliver the same queue message twice; verify idempotency and at most one canonical mutation/artifact publication.
- **AT-JOB-004:** Cancel a job and its dependents; verify safe partial state and accurate user status.
- **AT-JOB-005:** Exhaust queue/worker resources; verify bounded backpressure and actionable retry, not an unresponsive browser.
- **AT-JOB-006:** Fail an edit after a ready project exists; verify the last valid revision and renders remain available.
- **AT-JOB-007:** Reconnect SSE/polling after missed events; verify progress resumes from persisted state without duplication.

## 4. Geometry and visual invariants

- **AT-GEO-001:** Explicit source dimensions reach scene, GLB metadata/manifest, and estimate within the approved numeric serialization tolerance.
- **AT-GEO-002:** Source elevation overlays detect moved, added, removed, and resized openings with source-specific tolerances.
- **AT-GEO-003:** Every opening has one valid host and all wall/room/level topology checks pass or enter explicit review.
- **AT-GEO-004:** Product edits preserve hashes of unrelated meshes and transforms.
- **AT-GEO-005:** Applicable local-edit lossless masters have exactly zero decoded-pixel differences outside the authorized edit envelope.
- **AT-GEO-006:** Output-specific opening/ID masks match the approved product and camera; AI-enhanced images cannot bypass output review.

For Cycles, changing glass or lighting can alter physical reflections outside an opening. Pixel preservation therefore applies to the final authorized compositing contract, not an assumption that the renderer naturally leaves all other pixels unchanged.

## 5. UX and accessibility acceptance

Detailed screen behavior lives in `UX_UI_SPEC.md`.

- **AT-UX-001:** Complete plan upload → correction → product selection → estimate using keyboard only.
- **AT-UX-002:** Complete the same core flow without selecting anything in the 3D canvas.
- **AT-UX-003:** Complete geometry correction and product editing on actual phones with no horizontal page scroll or hidden primary action.
- **AT-UX-004:** Verify visible focus, logical focus order, dialog focus trapping/return, and accessible names for controls.
- **AT-UX-005:** Verify status, confidence, eligibility, errors, and selection are never communicated by colour alone.
- **AT-UX-006:** Verify 200% browser zoom, text spacing overrides, reflow, and readable dimension fields without clipped values.
- **AT-UX-007:** Verify reduced-motion mode removes nonessential transitions/camera animation and autoplay.
- **AT-UX-008:** Run automated accessibility checks plus manual screen-reader smoke tests on upload, review, inspector, versions, and share dialogs.
- **AT-UX-009:** In moderated testing, representative homeowners can explain what is estimated, what needs correction, and whether a price is binding.
- **AT-UX-010:** All destructive actions preserve work through confirmation/undo and never rely solely on hover, long-press, or drag.
- **AT-UX-011:** Without instruction, representative older homeowners can find **Upload / Review / Design / Price**, switch **Plan / Outside / Inside**, open **Your home**, add a window or door, and choose **Save picture**; verify 44–48 px targets, no clipped labels at 390 px, and no overflow at 1280, 900, 640, or 390 px.
- **AT-UX-012:** At 1256 and 1100 px, collapse and reopen **Your home** and **Details** from the workspace bar and the icon-only floating controls; verify the canvas takes the freed width, the controls stay readable over plan, 3D, and document backgrounds, state persists after reload, the 1024–1199 px schedule drawer and the Upload/Price **Your home** bar remain reachable, keyboard focus is not trapped in a closed region, and no horizontal overflow appears. At ≥1200 px, verify the Upload/Price **Your home** bar opens the in-grid schedule and not a hidden drawer. At 900 and 390 px, verify the floating controls are absent and the **Your home** bar opens the schedule drawer.

## 6. Security and privacy acceptance

- **AT-SEC-001:** Attempt cross-project API and signed-asset access; verify denial independently of obscured IDs.
- **AT-SEC-002:** Test role/scope and share-link access on every read/mutate/export endpoint.
- **AT-SEC-003:** Scan logs, traces, analytics, and error reports for source URLs, plans, photos, prompts, secrets, and prohibited raw data.
- **AT-SEC-004:** Fuzz file parsers and modeling inputs within sandbox limits; verify CPU/RAM/time/output/network restrictions.
- **AT-SEC-005:** Verify multi-tenant geometry services cannot read host files or arbitrary network locations.
- **AT-SEC-006:** Delete a project and verify database, objects, derived assets, shares, caches, and provider-side retention workflows complete or report unresolved items.
- **AT-SEC-007:** Verify secret storage, TLS, cookie flags, CSRF strategy, rate limits, and admin/job endpoint protection.
- **AT-SEC-008:** Review AI-provider data-use/retention settings and block unapproved confidential-data routing. Verify the active plan reader uses the fixed `deepseek/deepseek-v4.1-flash-1017` model, sends only rendered page images, keeps the key server-side, logs actual provider/usage/cost, and has documented retention terms before confidential production. Verify GLM, if used, pins the fixed model with `provider.zdr: true` and logs the actual ZDR endpoint. Verify Seedream is limited to non-sensitive evaluation until its unknown-retention exception is explicitly approved or replaced.

## 7. Performance, cost, and compatibility acceptance

### Performance

- **AT-PERF-001:** Measure ordinary control response and upload acknowledgement against PRD budgets.
- **AT-PERF-002:** Measure event-to-visible-job-progress latency and resumed progress on a slow connection.
- **AT-PERF-003:** Measure reference-house GLB size, time to interactive, frame rate, and memory on the agreed physical device matrix.
- **AT-PERF-004:** Throttle CPU/network and simulate low memory; verify progressive degradation and no lost edits.
- **AT-PERF-005:** Measure full-project stage and total latency by input class, including queue and retries.

### Cost and reliability

- **AT-COST-001:** Reopen identical cached revisions and verify no unnecessary model/render invocation.
- **AT-COST-002:** Edit one opening and verify unrelated views/products do not regenerate.
- **AT-COST-003:** Inject provider retry/failure and reconcile invocation ledger with actual billed usage where available.
- **AT-COST-004:** Report cost per accepted render and approved project, including rejected outputs and manual correction effort.
- **AT-COST-005:** Exceed a configured job/project budget; verify controlled stop/fallback and clear client-safe error.

### Compatibility

- **AT-COMP-001:** Run core flows on the agreed Chrome, Safari, Edge, and Firefox desktop matrix.
- **AT-COMP-002:** Run core flows on physical mobile Safari and Chrome devices.
- **AT-COMP-003:** Verify unsupported camera, WASM, WebGL, and storage features have safe alternatives.
- **AT-COMP-004:** Verify orientation changes, browser back/forward, deep links, and returning tabs preserve state.
- **AT-COMP-005:** Verify reduced motion, high contrast where supported, and browser font/page zoom.

## 8. Client UAT scenarios

### UAT-A — New build

Upload a complete plan set, correct one deliberately wrong opening and one scale issue, confirm geometry, generate every required view, replace one window and one door, apply a compatible bulk change, compare two versions, and export/share the preliminary estimate.

### UAT-B — Incomplete plan set

Upload plans lacking heights/roof details. Verify explicit missing-information questions or assumptions, user confirmation, and no silent presentation of inferred geometry as source fact.

### UAT-C — Existing-home replacement

Upload calibrated and uncalibrated photo sets, correct a mask, replace an old assembly with a transparent/gridded product, verify outside-mask preservation and approximate-measurement language, and export the same-view result.

### UAT-D — Recovery and privacy

Interrupt processing, retry safely, attempt another user’s asset URL, create/revoke a share, and delete the project. Verify state, access control, logs, and deletion behavior.

## 9. Release gate

A release candidate is accepted only when:

- Every P0 case passes on the release build.
- Approved model/geometry/photo benchmark thresholds pass on frozen data, including at least 50 houses and 500 manually labelled openings in the clean-plan corpus.
- All planned brief requirements are present or explicitly deferred by the client in a revised PRD.
- No critical/high security or core-accessibility defects remain open.
- Cost, latency, model size, and correction effort meet approved budgets or have written client acceptance.
- Final PDF/share artifacts and disclaimers are reviewed by the client.
- Rollback, support, incident, deletion, and model-version rollback procedures have been demonstrated.
