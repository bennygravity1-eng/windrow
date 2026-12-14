# AI Architect — Delivery Plan

- **Status:** Proposed milestone sequence; no calendar commitments
- **Version:** 0.1
- **Date:** 2026-12-13
- **Inputs:** `PRD.md`, `TAD.md`, `UX_UI_SPEC.md`, `ACCEPTANCE_TESTS.md`, `MODEL_BENCHMARK.md`

## 1. Delivery strategy

Build a correct, manually correctable vertical slice before adding AI automation. Attack the highest-risk uncertainties—physical dimensions, full-house geometry, local photo editing, mobile review UX, and cost—before polishing low-risk screens.

### Principles

- No calendar estimate until the technical spikes and client decisions are complete.
- Every milestone ends with a usable artifact and objective exit gate.
- A generated image never substitutes for geometry validation.
- Manual fallback is shipped before or alongside every AI operation.
- Product, design, engineering, and QA review the same requirement IDs.
- New models enter only through the benchmark and rollback process.
- Accessibility, privacy, and cost instrumentation are milestone requirements, not final cleanup.

## 2. Workstreams

| Workstream | Ownership |
|---|---|
| Product and client decisions | Scope, pricing rules, disclaimers, acceptance thresholds, UAT |
| UX research and design | Homeowner flows, design system, prototypes, usability/accessibility evaluation |
| Web application | Projects, upload/review/design/compare/share interfaces, 2D/3D interactions |
| Control plane | Scene revisions, auth, jobs, catalog, pricing, storage, sharing, telemetry |
| Plan and photo perception | Quality checks, parsing, detection, scale, masks, confidence, evaluation |
| Geometry and rendering | Canonical compiler, GLB, Cycles, compositor, optional appearance enhancement |
| Quality and security | Benchmark corpus, automation, device matrix, threat testing, deletion, release gates |
| Legal/procurement | AI-provider data terms, Sculta GPL, font/asset licenses, client contract boundaries |

Named individuals and capacity must be assigned before scheduling.

## 3. Dependency sequence

```mermaid
flowchart LR
  M0[M0 Decisions, corpus, prototypes] --> M1[M1 Foundation and manual slice]
  M1 --> M2[M2 Geometry and review workspace]
  M2 --> M3[M3 Plan intelligence]
  M2 --> M4[M4 Exterior and interior visualization]
  M3 --> M4
  M1 --> M5[M5 Existing-home photo workflow]
  M2 --> M5
  M4 --> M6[M6 Outputs, hardening, UAT]
  M5 --> M6
```

M3 and parts of M4/M5 can overlap only after their shared scene, job, and artifact contracts are stable.

## 4. Milestones

### M0 — Decisions, benchmark corpus, and proof prototypes

**Purpose:** remove avoidable ambiguity and validate the riskiest assumptions before production implementation.

#### Deliverables

- Confirmed Canada/USA launch defaults recorded in PRD section 10; obtain real CAD/USD product prices and pricing rules from the client before activating non-demo customer estimates.
- Versioned benchmark corpus with house-separated train/development/frozen-test splits.
- Ground-truth opening polygons, types, dimensions, hosts, source views, and cross-view identities for the evaluation subset.
- Clickable upload, geometry review, exterior/interior product edit, and mobile bottom-sheet prototypes.
- Moderated homeowner usability findings and revised UX specification.
- Technical spikes for vector dimensions, full-house geometry, Cycles/AI appearance, photo clean plates, and job idempotency.
- Provider smoke tests and bake-offs from `MODEL_PROVIDERS.md`: fixed GLM with ZDR routing, Seedream on non-sensitive data, self-hosted detection/OCR, endpoint/version/price logging, and Seed retention-exception decision.
- Sculta GPL decision and full-house feasibility report; disabled adapter if rejected.
- Finalized benchmark metrics, release thresholds, and acceptance-test matrix.

#### Exit gate

- No unresolved decision blocks M1 implementation.
- Frozen test data is inaccessible to tuning and has documented provenance/permissions.
- Primary upload/review/edit tasks are understood by representative non-technical users.
- Each high-risk spike has evidence, limitations, and a go/no-go decision.
- Remaining unknowns have an owner and an explicit fallback.

### M1 — Foundation and manual vertical slice

**Purpose:** prove the product can work without AI by manually defining a simple house/opening and reaching a priced design, while exercising an early hosted-AI plan import as a draft-producing accelerator.

#### Scope

- Project creation, secure ownership, basic upload/storage, and automatic save.
- Canonical scene schema, immutable revisions, migrations, and edit transactions.
- Manual creation of simple walls and openings with stable UUIDs.
- Automatic hosted-AI plan reading for uploaded PDF/PNG/JPEG files: rendered page images, an immutable `ai-import` revision, `ai`/`needs_review` provenance, honest failure states, and the same manual correction path. This is a narrow M1 demonstrator, not the production vector-first pipeline.
- Initial catalog, eligibility rules, dummy pricing, and per-opening/total estimate.
- Durable jobs, persisted progress, idempotency, artifact registry, and cost ledger.
- Basic Three.js house model derived directly from the canonical scene for the M1 browser preview; a GLB artifact pipeline remains planned for optimized shared delivery.
- Geometry-locked current-view still render in the browser with enhanced sky, lighting, shadows, materials, and PNG download; deterministic Cycles output remains the later release renderer.
- A persistent **Realistic** toggle in the interactive canvas applies the same sky, sunlight, soft shadows, and PBR materials without changing geometry or camera pose.
- Core design system, responsive application shell, errors, and accessibility primitives.
- Baseline CI tests and deployment for web/API/workers; no runtime CI dependency.

#### Exit gate

- A test user can create a simple manual project, select a product, view the interactive 3D model, and obtain the expected estimate.
- Uploading a plan produces a reviewable AI draft with stable wall/opening IDs and explicit assumptions; failures preserve the previous design.
- Reopening restores the exact revision and product selections.
- Retrying the same job does not duplicate artifacts or paid operations.
- Every opening has a stable UUID and dimension provenance.
- Keyboard-only completion and basic mobile layout pass the initial acceptance cases.

### M2 — Geometry and review workspace

**Purpose:** deliver the complete manual correction and product-editing environment.

#### Scope

- Synchronized source view, opening list, and 3D selection.
- Add/delete/move/resize/reclassify openings and edit dimensions/host walls.
- Source evidence, confidence, conflicts, and assumption review queue.
- Orthographic projected-model overlays and numerical geometry checks.
- Geometry-confirmation gate and remaining-assumption acknowledgment.
- Named versions, undo/redo, restore-as-new-revision, and initial side-by-side comparison.
- Local/bulk product changes with affected/ineligible opening preview.
- Dependency invalidation, stale-asset indicators, and unrelated-object hash tests.
- Mobile inspector bottom sheet and list-based alternatives to all 3D gestures.

#### Exit gate

- Every manual operation propagates to scene, 3D, opening schedule, and estimate.
- Undo/redo restores the complete expected state, including dimensions and products.
- Projection checks detect deliberately moved/resized openings in the test corpus.
- Bulk edits never change ineligible or unselected openings.
- Representative users can correct a deliberately wrong opening on phone and desktop.

### M3 — Plan intelligence and new-build workflow

**Purpose:** automate plan interpretation while retaining evidence and correction.

#### Scope

- PDF/image quality checks, sheet classification, region splitting, rotation, and perspective normalization.
- Vector path/text/schedule extraction and raster perception fallback.
- Opening detection/type proposals, permanent identity assignment, and cross-view matching.
- Dimension OCR, scale calibration, residual checks, and source precedence.
- Elevation/floor-plan/section/schedule registration and conflict reporting.
- Full new-build review flow from upload to geometry confirmation.
- Model evaluation dashboard by input class and correction analytics.

#### Exit gate

- Agreed clean-plan detection benchmark passes with no unreviewed false positives/misses.
- All detected values show confidence/source and all uncertain cases enter review.
- Deliberate scale and cross-sheet conflicts are blocked or flagged, not silently resolved.
- Frozen-test results and cost/correction time meet the agreed release thresholds.
- The complete plan workflow passes on representative mobile and desktop devices.

### M4 — Exterior, interior, and rendering

**Purpose:** produce consistent, editable visual outputs from the approved scene.

#### Scope

- Full-house geometry, levels, roofs, rooms, product assets, and environment revisions.
- Exterior side cameras, interactive 3D, interior opening/room cameras.
- Cycles rendering and validation passes/manifests.
- Shared time/season/weather controls where supported.
- Local product swaps and protected-region compositing for literal pixel-preservation requirements.
- Geometry-locked output mode and explicit AI-enhanced concept mode if approved.
- Render acceptance, retry, cache, and per-view cost reporting.

#### Exit gate

- Every supported view maps to the same opening IDs, dimensions, and products.
- Interior/exterior finishes obey product rules and remain consistent after edits.
- Geometry-locked views pass source/model projection and opening-mask checks.
- Outside authorized edit envelopes, decoded pixels remain identical in applicable local-edit outputs.
- Optional AI enhancement passes its separate geometry/appearance evaluation or is excluded from release.
- Cost per approved view/project meets the agreed budget.

### M5 — Existing-home photo workflow

**Purpose:** deliver trustworthy same-view replacement visualization without inventing unsupported reality.

#### Scope

- Photo capture guidance, quality checks, opening detection, and assisted masks.
- User correction of old assembly, retained trim, wall, and foreground layers.
- Reference-based scale calibration and approximation/provenance display.
- Camera/plane fitting, clean-plate generation, parametric product render, and final compositor.
- Old-frame residue, transparent-glass, occlusion, and seam inspection.
- Photo versions, estimates, PDFs, and share artifacts.
- Evaluation of guided multi-view/RGB-D capture for interactive 3D; separate interior capture where required.

#### Exit gate

- Original pixels outside the approved mask are identical in lossless masters.
- The complete old assembly is handled before transparent products are inserted.
- Uncalibrated dimensions are never presented as measured facts.
- Full 3D/interior claims are limited to projects with adequate capture/geometry evidence.
- Photo benchmark quality, correction time, failure recovery, and cost meet agreed thresholds.

### M6 — Outputs, hardening, and release acceptance

**Purpose:** complete the brief and demonstrate production readiness.

#### Scope

- Full PDF and revocable scoped sharing with metadata controls.
- Complete design-version comparison and difference summaries.
- Accessibility audit and remediation against WCAG 2.2 AA.
- Browser/device, low-memory, WebGL/WASM failure, slow-network, and interrupted-job tests.
- Authorization, sharing, deletion, parser sandboxing, and provider-data reviews.
- Load/cost/retry tests and operational dashboards/runbooks.
- Complete frozen regression, UAT, documentation, and release candidate.

#### Exit gate

- All P0 acceptance tests pass; no open critical/high security or accessibility defects.
- Full plan and photo UAT scenarios pass with client-approved outputs and disclaimers.
- Retry/recovery/deletion behavior is demonstrated under failure injection.
- Actual cost and performance are within agreed budgets or explicitly accepted by the client.
- Rollback, support, model-version rollback, and incident procedures are tested.

## 5. Cross-milestone backlog priority

### P0 — Required for the brief

- Canonical scene, opening identity, provenance, and manual editing.
- Plan/photo quality and detection review.
- Measurements and unit switching.
- 3D, exterior, interior, eligible products, and local replacement.
- Bulk actions, undo/redo, versions, comparison.
- Price range, PDF, share, save/resume.
- Progress, retries, errors, privacy, accessibility, and cost tracking.

### P1 — Add only when evidence supports them

- AI-enhanced appearance mode.
- Experimental Sculta production adapter.
- Multi-view/RGB-D reconstruction and Gaussian-splat surroundings.
- Advanced environment controls and additional presentation cameras.
- Native BIM import/export beyond the required plan formats.

### P2 — Explicitly later

- PWA/native wrapper.
- Additional product categories.
- Ordering, payment, booking, and lead capture.
- General professional BIM/CAD authoring.

## 6. Definition of done for every feature

A feature is done only when:

- Requirement and design references are linked.
- Loading, empty, success, partial, stale, and failure states are implemented where applicable.
- Desktop/mobile and keyboard/list alternatives pass.
- Authorization and confidential-data behavior are tested.
- Scene/artifact provenance and cost events are recorded where applicable.
- Automated tests and benchmark cases pass without changing frozen expectations to fit the implementation.
- Analytics contain no prohibited content.
- Relevant docs and DOX contracts are updated.
- Product, design, engineering, and QA accept the result together.

## 7. Change control

- Changes to the original brief require a PRD revision and client decision.
- Changes to canonical scene/schema require migration, backward-compatibility strategy, and fixture updates.
- Model/provider changes require `MODEL_BENCHMARK.md` evaluation and a reversible rollout.
- UX changes to the core upload/review/edit flow require a usability check on both phone and desktop.
- Any threshold change must be justified with new evidence; failing tests must not be weakened merely to pass a release.
