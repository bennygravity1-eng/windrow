# AI Architect — Technical Architecture Document

- **Status:** Proposed architecture for validation through milestones
- **Version:** 0.1
- **Date:** 2026-12-13
- **Product contract:** `PRD.md`
- **Verification contract:** `ACCEPTANCE_TESTS.md`

## 1. Architecture objectives

The architecture must optimize for:

1. Opening detection and measurement reliability.
2. One canonical identity and geometry across every output.
3. User correction before expensive rendering.
4. Deterministic edits, estimates, caching, and retries.
5. Geometry-locked exterior/interior views and interactive 3D.
6. Source-preserving local edits for existing-home photographs.
7. Low cost per approved project rather than low cost per generated image.
8. Confidential uploads and safe execution of untrusted inputs.

### Non-negotiable boundaries

- AI output is not the canonical scene.
- Generated images are not proof of geometry.
- A `.blend`, GLB, render, or Sculta script is a derived artifact.
- Product edits mutate the canonical scene before any dependent output changes.
- Geometry-locked rendering is separate from optional generative enhancement.
- The public webapp never executes arbitrary Blender Python or exposes a modeling service directly.

## 2. Architecture decisions

| ID | Decision | Consequence |
|---|---|---|
| AD-01 | Use a modular web app, one control-plane API, and separately scalable worker pools. | Simple initial deployment without distributed business logic. |
| AD-02 | Store immutable canonical scene revisions; derive relational queries and artifacts. | Stable identity, undo/redo, version comparison, reproducibility. |
| AD-03 | Use a vector-first, evidence-gated plan pipeline with learned raster fallback. | Better dimensions and fewer hallucinated structures. |
| AD-04 | Use a deterministic geometry compiler and direct Cycles rendering for accurate outputs. | Geometry does not depend on image-model behavior. |
| AD-05 | Keep image generation behind an optional `AppearanceEnhancer` interface. | Providers can change without affecting scene truth. |
| AD-06 | Use different reconstruction pipelines for plans and photos, sharing products/pricing/rendering. | Avoid claiming full 3D from unsupported single photos. |
| AD-07 | Put Sculta behind an experimental `GeometryEngine` adapter, not in the production default. | Whole-house validation and GPL review remain explicit gates. |
| AD-08 | Use content-addressed artifacts and idempotent jobs. | Safe retries and minimal regeneration. |
| AD-09 | Use SSE for job progress with polling fallback. | Simple, resumable browser progress without a persistent bidirectional protocol. |
| AD-10 | Use normal deployment workers, not GitHub Actions, for runtime processing. | Predictable latency, privacy, scaling, and artifact access. |

## 3. Proposed technology baseline

This is a proposed default, not a commitment to use every component on day one. The M1 application implements an interim single-node subset inside Next.js: route handlers, `node:sqlite`, and local filesystem object storage. That subset is a development/demo boundary, not the production baseline; migrating projects, revisions, uploads, jobs, and sessions to PostgreSQL, Redis, S3, and the FastAPI control plane is a gate before multi-instance or confidential customer-data release.

| Layer | Baseline |
|---|---|
| Web | TypeScript, Next.js, React, React Three Fiber/Three.js, accessible component primitives |
| Control plane | Python FastAPI, Pydantic schemas, REST API, SSE job events |
| Canonical data | Versioned JSON scene documents validated by JSON Schema/Pydantic; PostgreSQL JSONB snapshots |
| Operational data | PostgreSQL for projects, jobs, products, pricing, permissions, and cost records |
| Assets | S3-compatible private object storage; short-lived signed URLs; CDN only for explicitly public/shared artifacts |
| Jobs | Redis-backed Dramatiq workers with persisted job records, leases, heartbeats, and idempotency keys |
| Plan parsing | PyMuPDF vector paths/text, OpenCV, OCR, task-specific detection/segmentation models |
| Geometry | Deterministic Python scene compiler; Blender reference adapter; optional IFC tooling where required |
| Experimental geometry | Sculta native/WASM adapter behind `GeometryEngine`, disabled by default pending AD-07 gates |
| Browser 3D | GLB/glTF 2.0, mesh optimization, compressed textures, level of detail, progressive loading |
| Rendering | Headless Blender Cycles; depth, normals, edges, object/material IDs, Cryptomatte |
| Photo geometry | OpenCV homography/PnP, calibrated product rendering, mask-based clean plate and final compositor |
| Multi-view capture | COLMAP/Open3D evaluation when guided multi-view/RGB-D capture is available |
| Auth | OIDC/passwordless email magic-link provider; guest start with secure project-claim flow for long-term save/share |
| Observability | Structured logs, OpenTelemetry traces, redacted job events, model/cost ledger |
| Deployment | Containerized web/API/workers, managed PostgreSQL/Redis/S3, GPU render workers where economical |

## 4. System context

```mermaid
flowchart LR
  U[Homeowner browser] --> W[Next.js web app]
  W --> A[FastAPI control plane]
  A --> DB[(PostgreSQL)]
  A --> R[(Redis/job queue)]
  A --> S[(Private object storage)]
  R --> P[Plan/photo AI workers]
  R --> G[Geometry/GLB workers]
  R --> B[Blender Cycles workers]
  R --> I[Optional image enhancement workers]
  P --> DB
  P --> S
  G --> DB
  G --> S
  B --> S
  I --> S
  A --> X[OIDC/auth provider]
  P --> M[Versioned AI providers/models]
  I --> M
  A --> E[PDF/export worker]
  E --> S
```

The browser receives signed, scoped artifact URLs. Workers do not decide product requirements or mutate arbitrary project state; they perform idempotent operations against explicit revisions and return proposals or artifacts.

### 4.1 Hosted AI and self-hosted vision providers

`MODEL_PROVIDERS.md` owns the exact model registry, credentials, pricing evidence, privacy gates, and rollout order.

- **VLM plan reader (implemented M1):** fixed `deepseek/deepseek-v4.1-flash-1017` through OpenRouter, server-side only, with structured JSON output and actual provider/cost logging. Rendered page images and a labeled normalized grid are sent; originals stay private. The reader classifies each sheet and traces floor plans when present. When only exterior elevations or photographs are visible, it returns an explicitly low-confidence massing draft with exterior walls and visible openings instead of failing the import; interior rooms are not invented.
- **Alternate VLM:** fixed `z-ai/glm-5.3-flash` with `provider.zdr: true` for benchmark comparison; `~z-ai/glm-flash-latest` is evaluation-only.
- **Optional appearance enhancement:** `bytedance-seed/seedream-5-5` on non-sensitive evaluation inputs only until Seed’s unknown-retention exception is approved or replaced. The M1 **Make it look real** photo uses the live render as its single reference and never becomes the geometry authority.
- **Self-hosted perception:** custom RF-DETR detection, SAM 3.1 independent proposal/mask refinement, PaddleOCR/PP-StructureV3 for dimensions/schedules, and OpenCV-first clean plates.
- **Data minimization:** render only the pages needed for plan reading and keep the original upload private. Do not send whole PDFs through a hosted Files API or enable plugins for confidential jobs.

Provider adapters must enforce these policies centrally so changing a model cannot bypass retention, benchmark, or budget controls.

## 5. Code and module boundaries

A monorepo is recommended for shared schemas and atomic revisions:

```text
# Current M1 application
src/
  app/                    # Next.js routes, API route handlers, and global styles
  components/             # React workspace, landing, canvases, state, dialogs
  lib/                    # Scene revisions, geometry, catalog, pricing, API client, plan-image rendering
  data/                   # Demo canonical scene
  server/                 # Interim single-node auth, projects, uploads, storage, jobs
    ai/                   # OpenRouter transport, plan schema/prompt, reader, scene compiler
    plan-import.ts        # Import idempotency, cost, and immutable ai-import revision
tests/                    # Vitest scene/catalog/pricing and server-domain checks
docs/                     # Product, design, architecture, verification contracts

# Planned production structure
apps/
  web/                    # Production Next.js UI, 2D/3D workspace, API client
  api/                    # FastAPI control plane
packages/
  scene-schema/           # Versioned shared contracts and migrations
  product-schema/         # Catalog, eligibility, pricing contracts
  ui/                     # Accessible design-system components
workers/
  ingestion/              # Upload normalization and quality checks
  plan_perception/        # Vector/raster parsing and opening proposals
  photo_perception/       # Photo detection, masks, calibration proposals
  geometry/               # Canonical-scene validation and geometry adapters
  render/                 # Cycles, passes, compositing, preview rendering
  appearance/             # Optional AI-enhanced visual generation
  export/                 # PDF and share bundles
infra/                    # Deployment, queues, storage, observability
```

Keep domain modules separate even if deployed in one API process. Do not split plan parsing, rendering, pricing, and project management into independent microservices before load or team boundaries justify it.

## 6. Canonical scene and identity model

### 6.1 Revision model

- `scene_revision` is the authoritative geometry/product snapshot, including walls, levels, slabs, and hosted openings.
- Revisions are immutable once created; edits create a new revision with `parent_revision_id`.
- Operational tables index revisions but are derived projections, not a second geometry authority.
- Undo/redo traverses revision ancestry.
- Named design versions point to revisions; restoring a version creates a new child revision.
- Every artifact stores `scene_revision_id`, engine/model version, and relevant input hash.

### 6.2 Wall, level, and slab shape

The following is illustrative, not the final serialized schema:

```json
{
  "id": "0d3b6ce3-d9c4-4b1e-bdb2-7ea21c94f001",
  "start": [-4000, 3000],
  "end": [4000, 3000],
  "outward": [0, 1],
  "baseHeightMm": 0,
  "heightMm": 2800,
  "thicknessMm": 200
}
```

- Walls are revision-owned and carry stable IDs.
- `baseHeightMm` defaults to `0`; upper walls set it to the supporting floor's top elevation. Wall height is measured from that base.
- Openings reference `hostWallId`; host membership, wall length, opening fit, and pairwise overlap are validated before a revision is persisted.
- Deleting a wall removes its hosted openings in the same revision; undo restores both.
- Manual wall and opening edits each create one immutable revision. Clients generate revision IDs and post `baseRevisionId` for optimistic concurrency; replaying the same revision ID is idempotent.
- Legacy revisions without walls are normalized with the demo wall set on read so cached and server scenes remain loadable.

Revisions may also carry `roofStyle: "gable" | "flat" | "none"` and explicit slabs:

```json
{
  "id": "slab-terrace-south",
  "kind": "terrace",
  "x": 10125,
  "y": 23225,
  "widthMm": 8350,
  "depthMm": 2350,
  "elevationMm": 3250,
  "thicknessMm": 250,
  "railSides": ["south", "east", "west"]
}
```

- `kind` is `floor`, `roof`, or `terrace`; `x`/`y` are the slab centre in plan millimetres; `elevationMm` is the top surface.
- `railSides` is optional and only meaningful on terraces; omitted sides have no glass railing.
- Explicit slabs are the source for multi-level floors, flat roofs, and terraces. A roof slab suppresses the derived gable roof; `roofStyle: "none"` means no derived roof at all.
- The plan filters walls and slabs by level and draws the upper level over a faint ground-floor ghost. The 3D scene renders every level from the same revision.

### 6.3 Core opening shape

The following is illustrative, not the final serialized schema:

```json
{
  "id": "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1001",
  "shortId": "W-01",
  "kind": "window",
  "type": "casement",
  "hostWallId": "0d3b6ce3-d9c4-4b1e-bdb2-7ea21c94f001",
  "positionAlongWallMm": 1200,
  "widthMm": 1500,
  "heightMm": 1200,
  "sillHeightMm": 900,
  "label": "Living room west window",
  "productId": "casement-studio",
  "measurementSource": "dimension_string",
  "reviewStatus": "user_confirmed",
  "evidence": [
    {
      "sourceViewId": "view_elevation_west",
      "sourceRegion": "normalized-polygon-reference",
      "confidence": 0.98
    }
  ]
}
```

### 6.4 Field states and provenance

Every inferred field or relationship supports:

- `observed`: directly extracted from usable source evidence.
- `inferred`: derived from constraints or AI with confidence.
- `assumed`: supplied because the source lacks required information.
- `user_confirmed`: explicitly reviewed/entered by the user.
- `conflicted`: incompatible evidence requiring resolution.

User input supersedes earlier proposals while retaining revision history. Confidence is calibrated on evaluation data, not copied from an arbitrary provider score.

### 6.5 Coordinate rules

- Canonical physical dimensions use decimal millimetres with fixed serialization precision.
- The house has one documented right-handed world coordinate system and explicit level elevations.
- Each source view stores its registration transform to canonical geometry.
- glTF conversion, camera transforms, and image coordinates are adapters, never alternate measurement stores.
- Source-sheet rasterization tolerance is separate from physical dimensional tolerance.

### 6.6 Product separation

An opening is not a product. Store:

- Rough opening and host-wall relationship.
- Product instance and catalog revision.
- Configuration: type, nominal dimensions, glass, grids, hardware, handing.
- Exterior and interior material slots independently.
- Installation/visualization intent for photo edits.
- Eligibility result and explanation.

Changing a product does not recreate the opening or change its UUID. Changing rough-opening geometry triggers geometry revalidation.

## 7. Operational data entities

| Entity | Purpose |
|---|---|
| `users`, `projects`, `project_members` | Ownership and authorization |
| `uploads`, `source_views`, `source_regions` | Immutable originals and normalized source evidence |
| `scene_revisions` | Canonical immutable scene snapshots |
| `wall_projection` | Derived query/index view of walls per revision |
| `opening_projection` | Derived query/index view of openings per revision |
| `products`, `product_revisions`, `product_assets` | Catalog rules, configurations, GLB/material assets |
| `pricing_revisions` | Versioned deterministic low/high pricing inputs |
| `design_versions` | Named pointers to scene revisions |
| `artifacts` | GLB, renders, masks, clean plates, PDFs, validation overlays, manifests |
| `jobs`, `job_events`, `job_dependencies` | Durable execution state and user-visible progress |
| `model_runs`, `cost_entries` | Provider/model/version, latency, retries, usage, estimated cost |
| `share_links` | Scoped, revocable, optionally expiring public access |
| `deletion_requests` | Coordinated database/object/provider cleanup audit |

Uploaded original files and derived assets are stored in object storage; only metadata and signed references belong in the database.

The M1 interim schema implements a subset of these entities in SQLite: `users`, `sessions`, `magic_links`, `projects`, `project_members`, `revisions`, `design_versions`, `uploads`, `jobs`, `job_events`, `cost_entries`, and `artifacts`. Uploads are content-addressed on local disk under the configured data root. This schema supports one application instance only; multi-instance deployment requires the PostgreSQL/Redis/S3 migration.

## 8. Plan-based processing pipeline

### 8.0 Implemented M1 hosted-AI path

M1 deliberately implements a narrow hosted-VLM path before the production vector-first pipeline:

1. **Upload:** the studio stores the original PDF/PNG/JPEG privately, then renders up to six pages at 1800 px wide with a labeled 0–1000 grid overlay.
2. **Import request:** the client flushes pending edits and calls `POST /api/projects/:id/uploads/:uploadId/import` with the current `baseRevisionId` and page images. There is no separate analyze button.
3. **Read:** the server calls OpenRouter `deepseek/deepseek-v4.1-flash-1017` with the plan schema, the page images, `reasoning: { effort: "none" }`, and a JSON-schema response format. The key and optional proxy are server-only.
4. **Compile:** the reader returns one level per floor plan; the compiler scales each level from printed dimensions, an AI scale, or a labeled typical fallback, snaps/dedupes walls, places openings on the nearest wall centerline, and creates explicit floor, roof, or terrace slabs. Multiple storeys stay separate.
5. **Commit:** the server writes an immutable `ai-import` revision against the current base, records actual token cost, marks measurements `ai`/`needs_review`, and caches the result per upload for idempotent retries.
6. **Review:** Review and Design immediately show the draft; the existing manual geometry controls and review gate remain the correction path. No hardcoded plan trace or fallback scene exists.

This path is approximate and demonstrative. Section 8.2 onward remains the production evidence architecture and is not yet implemented.

### 8.1 Ingestion and normalization

1. Verify MIME/signature, size, page count, decompression safety, and file integrity.
2. Preserve the original and compute a content hash.
3. Render/normalize pages without discarding vector data.
4. Run blur, exposure, crop, resolution, rotation, and perspective checks.
5. Produce actionable quality feedback and normalized source views.

### 8.2 Vector-first evidence extraction

- Extract vector paths, text, fills, layers, and embedded images from PDFs.
- Identify title blocks, sheet boundaries, drawing regions, scales, dimensions, and schedules.
- Detect candidate walls/opening symbols using vector topology where possible.
- Use OCR and multimodal models for semantic association, not unvalidated coordinate arithmetic.
- Use learned segmentation/detection for scanned or symbol-diverse inputs.

PDF paths are drawing instructions, not architectural objects; topology and validation remain necessary.

### 8.3 Cross-view registration and constraints

- Associate dimension strings with extension lines and candidate geometry.
- Estimate per-sheet transforms using multiple independent dimension chains and residuals.
- Treat title-block scale as a hint, not proof.
- Register floor plans, elevations, sections, and schedules to shared coordinates.
- Use plans for along-wall location, elevations for vertical geometry, sections for heights/profiles, and schedules for tags/dimensions.
- Generate conflicts for incompatible evidence; never average contradictions silently.

### 8.4 Opening proposal

Each proposal contains polygon/box, type, host-wall candidate, measurements, confidence, evidence, and cross-view aliases. The user review gate resolves low-confidence and conflicting proposals before final geometry compilation.

### 8.5 Geometry validation

- Host-wall membership and opening bounds.
- Wall/room topology and level alignment.
- Dimensions against source evidence and scale residuals.
- Duplicate/overlap detection and cross-sheet identity.
- Orthographic projection overlays against source elevations.
- Explicit list of assumptions and unsupported regions.

## 9. Geometry and 3D architecture

### 9.1 `GeometryEngine` interface

```text
validate(sceneRevision) -> ValidationReport
compile(sceneRevision, options) -> GeometryManifest
exportGlb(sceneRevision, lod, optimization) -> Artifact
projectElevation(sceneRevision, side, camera) -> ValidationArtifact
replaceProduct(sceneRevision, openingId, productInstance) -> NewSceneRevision
```

### 9.2 Reference implementation

- Deterministic Python/Blender compiler using prewritten operations for walls, voids, roofs, products, materials, and cameras.
- Actual host-wall voids and product placement; no decorative window planes hiding uncut walls.
- Shared product geometry with separate exterior/interior material slots.
- Derived GLB and Blender scenes from the same revision.

### 9.3 Experimental Sculta adapter

Sculta may provide fast polyhedral booleans and GLB generation. Production adoption requires:

1. GPL/commercial integration approval.
2. Full-house correctness and performance tests against the reference adapter.
3. Roof, multi-level, opening, materials, and UUID mapping validation.
4. Browser/mobile and worker resource tests.
5. Pinned upstream version and isolated adapter API.

Sculta-Pipe is generated only from validated scene data; arbitrary user/LLM code is not executed. Its studio renderer is not a Cycles replacement. `.blend` export through its bridge still requires Blender.

### 9.4 Browser delivery

- Export GLB with separate opening/product nodes and an external UUID manifest.
- Use mesh optimization and sensible LODs; preserve collision/opening geometry in the authoritative artifact.
- Compress textures with KTX2 where supported and provide fallbacks.
- Load opening list and lightweight metadata before full geometry.
- Release GPU resources and object URLs on scene/version changes.
- Provide a static render/source-plan fallback if WebGL fails.

## 10. Rendering architecture

### 10.1 Camera artifacts

For each view definition store camera transform, projection, scene revision, environment revision, render engine/settings, and dependent opening IDs.

Generate:

- Orthographic source-validation views.
- Perspective exterior presentation views.
- Interior room/opening views.
- Optional quad/technical previews.

### 10.2 Interim current-view preview (M1)

The studio's **Save picture** action opens the browser-side **Render view** preview, not the release renderer in 10.3:

- Capture the live camera position, orbit target, field of view, and canvas aspect.
- Rebuild from the same canonical `SceneRevision` and shared site details used by the interactive scene. Do not introduce a separate staged house, landscape, crops, or camera.
- Allowed variation: sky/environment, sun/fill/hemisphere lighting, shadow softness and resolution, ambient occlusion, procedural materials/textures, tone mapping, grading, anti-aliasing, and output resolution.
- The same presentation stack is available live through a **Realistic** toggle in the 3D camera controls. The live path changes only sky/lighting/shadows/materials/exposure; it preserves the current camera pose, omits the dialog's final GTAO/grade/resolution step to stay interactive, and never changes geometry, products, placement, or site layout.
- Do not vary wall, roof, opening, product, or site geometry; do not imply that appearance changes alter approved geometry. Glazing stays visibly transparent in both directions: exterior views show the lit room through the glazing and interior views show the shared site. Do not introduce opaque, mirrored, or dark backing panels.
- Render locally in the browser into a high-resolution PNG blob: 3000 px wide on desktop, 2000 px wide on mobile, with height derived from the live canvas aspect. No server job, upload, AI provider, or API key is involved.
- Label the result **Your layout is unchanged · lighting and planting illustrative**.
- This preview is an interim aid. Release-grade path tracing, passes, manifests, and acceptance remain the Cycles contract.

### 10.3 Geometry-locked rendering

1. Compile the approved scene into Blender.
2. Apply validated PBR materials, product assets, cameras, and shared environment.
3. Render beauty plus depth, normals, position, edges, object/material IDs, and Cryptomatte as needed.
4. Save a manifest linking opening IDs to object/material IDs and camera projections.
5. Run geometry and artifact checks before marking the render accepted.

Cycles renders the supplied model; it does not validate plan interpretation.

### 10.4 Optional AI appearance enhancement

`AppearanceEnhancer` receives only approved inputs:

- Base/clay render.
- Depth, normals, edges, and segmentation masks.
- Authorized editable/protected masks.
- Material/environment brief.
- Explicit output label and reproducibility metadata.

Use it for concepts, materials, scenery, and local blending. Do not advertise its output as dimensionally certified. An output-specific geometry check or protected-architecture composite is required before it can be shown alongside geometry-locked outputs.

**M1 implementation.** The **Save picture** dialog posts the browser-rendered PNG (downscaled client-side to a ≤2048 px JPEG data URL) with the outside/inside view and the landscape/time presets to `POST /api/projects/:id/render`. The route enforces same-origin, authentication, project ownership, a 16 MB cap, a strict PNG/JPEG data-URL pattern, and 200–8000 px dimensions. It writes no revision.

The server sends one request to OpenRouter's Image API (`POST /api/v1/images`) with `input_references: [render]`, a fixed geometry-preserving prompt, `resolution: "2K"`, `output_format: "jpeg"`, `response_format: "b64_json"`, `n: 1`, and the supported aspect ratio nearest the render. The photo returns inline, is shown next to the original render, and `usage.cost` is written to `cost_entries`. The model comes from `OPENROUTER_IMAGE_MODEL` (default `bytedance-seed/seedream-5-5`) and travels over the same server-side proxy/fetch transport as plan reading. The photo never changes the canonical scene and stays labeled illustrative.

### 10.5 Product edits and protected compositing

- Compute affected scene objects and view dependencies.
- Leave unrelated cached views valid.
- For literal outside-region pixel preservation, composite the new render/edit over the old image as the final operation.
- Include trim, wall work, and permitted shadow/reflection changes in the authorized edit envelope.
- Feather only inside the envelope and apply no subsequent global grading, resizing, sharpening, or lossy encoding.
- Store a lossless master and test decoded pixels outside the mask.

Unchanged geometry alone does not imply unchanged pixels because lighting can change.

## 11. Photo-based pipeline

1. Preserve original photo, colour profile, and capture metadata where privacy rules allow.
2. Detect openings and create assisted masks; require manual correction for uncertain boundaries.
3. Separate old glass/sash/frame/hardware, retained trim, wall, and foreground occluders.
4. Fit a planar façade/opening where appropriate; otherwise estimate camera pose from correspondences.
5. Require a known reference for responsible physical scale; otherwise label visualization-only proportions.
6. Build a clean plate using observed registered content, clone/warp, or authorized masked inpainting in that priority order.
7. Render the actual parametric product with colour/alpha/depth/ID buffers.
8. Composite into the authorized edit envelope and run outside-mask pixel equality checks.
9. Inspect for residual old frame, transparent-glass artifacts, occlusion, and lighting seams.

Monocular depth assists placement/occlusion but is not measurement evidence. Full exterior 3D requires guided multi-view/RGB-D capture and a scaled editable mesh. Genuine interior views require interior capture or a plan/model, not an exterior photograph alone. Gaussian splatting/NeRF may be evaluated for surroundings, never as authoritative product/opening geometry.

## 12. Catalog and pricing architecture

### 12.1 Catalog

Versioned JSON/data package containing:

- Product types and allowed opening types.
- Nominal/custom size ranges and increments.
- Options and compatibility constraints.
- Exterior/interior materials and finish combinations.
- Parametric or authored product geometry and LODs.
- Product metadata for homeowner display and exports.
- Dummy-data provenance and replacement path for real manufacturer data.

### 12.2 Eligibility

A deterministic rules engine returns eligible configurations and human-readable exclusions. It uses opening type, rough-opening dimensions, location, product rules, and current selections.

### 12.3 Pricing

`price(sceneRevision, pricingRevision) -> Estimate` is a pure deterministic operation. It returns low/high per-opening lines, totals, unpriced items, currency, and pricing revision. Tax, installation, and other components remain disabled or separate until the client defines them.

## 13. API and job contracts

### 13.1 API groups

| Group | Representative operations |
|---|---|
| Projects | Create/list/rename/archive/delete; current revision and status |
| Uploads | Initialize/complete upload, quality results, source views |
| Review | Detection proposals, conflicts, corrections, geometry confirmation |
| Scene | Current revision, edit transaction, undo/redo, named versions |
| Catalog | Eligible products, configuration validation, assets |
| Visualization | Camera definitions, GLB/render requests, artifact manifests |
| Estimates | Current per-opening and total preliminary range |
| Jobs | Status, persisted events, cancellation, safe retry, SSE stream |
| Sharing/export | PDF jobs, scoped share create/revoke/list |

Mutating scene requests include `base_revision_id` and an idempotency key. The API rejects stale-base conflicts with a recoverable merge/reload flow rather than silently overwriting another edit.

### 13.2 Project state

```text
draft
  -> processing_uploads
  -> review_required
  -> geometry_confirmed
  -> visualizing
  -> ready
```

Failures and stale artifacts are orthogonal states. A failed new render must not move a ready project backward or remove its last valid artifacts.

### 13.3 Job execution

Each job contains operation, project/revision, input hashes, model/engine version, dependency graph, idempotency key, lease, heartbeat, attempt count, and cost budget.

`artifact_key = hash(operation + canonical inputs + engine/model version + settings)`

Workers:

1. Acquire a leased job.
2. Check artifact/idempotency cache.
3. Execute with resource limits and heartbeat.
4. Validate outputs before atomic publication.
5. Persist artifacts, events, usage, and cost.
6. Mark dependents stale only after successful revision publication.

Retry only idempotent operations. Provider calls use provider idempotency support or a local invocation ledger to reduce duplicate charges.

### 13.4 Implemented M1 server slice

The M1 slice exposes same-origin Next.js route handlers backed by `node:sqlite` and a local data root (`AI_ARCHITECT_DATA_DIR`, default `~/.ai-architect/data`):

| Route | Contract |
|---|---|
| `POST /api/session` | Establish or read the current session, ensure a project, and optionally open a project. |
| `GET /api/projects` | List active projects for the session user. |
| `POST /api/projects` | Create a project with an initial canonical revision. |
| `GET/PATCH/DELETE /api/projects/[id]` | Read project state, rename/update settings/archive, or permanently delete the project and its stored objects. |
| `POST /api/projects/[id]/revisions` | Append an immutable revision with `baseRevisionId`; identical revision IDs replay idempotently, stale bases return `409`. |
| `POST /api/projects/[id]/versions` | Save the current revision as a named version; versions are returned with project state. |
| `POST /api/projects/[id]/versions/[versionId]/restore` | Restore a named version as a new current revision. |
| `GET/POST /api/projects/[id]/uploads` | List uploads (with import status) or accept one PDF/PNG/JPEG with signature and limit checks. |
| `POST /api/projects/[id]/uploads/[uploadId]/import` | Read up to eight rendered plan pages with the hosted VLM, record cost, and append an immutable `ai-import` revision against `baseRevisionId`; successful imports are cached per upload and failures retry. |
| `GET /api/jobs/[id]` | Read the persisted intake or import job and its events. |
| `POST /api/auth/magic-link` | Request a single-use, 15-minute magic link (5 per email and 20 per IP per 15 minutes). |
| `GET /api/auth/verify` | Consume the link, create/merge the email account, and claim guest projects. |
| `POST /api/auth/logout` | Delete the session and clear the cookie. |

Authentication uses the `aa_session` cookie: HTTP-only, `SameSite=Lax`, secure in production, 30-day hashed server-side session, and same-origin checks on mutations. Magic-link tokens are SHA-256 hashed and single-use. Email delivery uses Resend when `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are configured; non-production may echo the link in the response when email is unconfigured and `AUTH_DEV_ECHO` permits it.

Uploads accept PDF, PNG, and JPEG only after magic-byte verification, with 100 MB per project, 20 files per project, and 30 PDF pages. Intake jobs record zero-cost stored events; plan import jobs record the hosted model, actual tokens, and cost, and create one immutable `ai-import` revision per successful upload. The client renders up to six pages per upload; the server accepts up to eight images and 56 MB per import request. SSE streaming, cancellation, share links, PDF export, and multi-instance concurrency remain planned.

## 14. UX-facing performance architecture

- Use server-driven job states, not client-timed fake progress.
- Send persisted stage transitions through SSE; resume from last event ID and fall back to polling.
- Return cached project/opening data before GLB/render artifacts.
- Stream uploads directly to private storage with short-lived scoped credentials.
- Use responsive images and preview renditions; full-resolution assets load on demand.
- Generate PDF/share bundles asynchronously and notify on completion.
- Instrument upload-to-first-feedback, model-load time, interaction frame rate, time-to-interactive, and correction latency in addition to Core Web Vitals.

## 15. Security and privacy design

### 15.1 Authorization and sharing

- Enforce project membership on every API and signed-artifact issuance.
- Use short-lived, HTTP-only, secure cookies for first-party sessions where applicable.
- The M1 interim session is a 30-day HTTP-only `aa_session` cookie with `SameSite=Lax` and secure-in-production; magic-link tokens expire after 15 minutes, are single-use, and are stored hashed. Reassess the session lifetime when the production auth adapter lands.
- Share links grant read-only access to a curated bundle, not the original project or all uploads.
- Support revocation, expiry, and rotation; exclude EXIF/location metadata from public exports by default.

### 15.2 Untrusted input and compute

- Inspect file signatures, archives, image dimensions, decompression ratios, and parser errors.
- Sandbox native parsers and geometry/render workers with least privilege, ephemeral work directories, CPU/RAM/time/output limits, and no unnecessary network access.
- Disable host filesystem imports in any multi-tenant geometry service.
- Run browser-side experimental modeling only in a terminable Web Worker.
- Do not expose `forma-server`, `sculta-server`, Blender, or AI-provider endpoints directly to users.

### 15.3 Data handling

- Encrypt storage and transport; manage secrets in a deployment secret store.
- Redact paths, URLs, filenames, source images, prompts, and raw dimensions from ordinary logs/analytics.
- Keep active projects until user deletion; remove them from the app immediately and purge backups within 30 days.
- AI providers must not train on or reuse uploads. GLM production traffic requires fixed-model ZDR routing and strict endpoint policy. Seed/Seedream’s unknown-retention exception blocks confidential use until explicitly approved or replaced. The M1 illustrative **Make it look real** photo is a non-confidential appearance feature and is labeled accordingly.
- Avoid hosted Files API/plugins for confidential jobs and return image output inline rather than using generated-media URLs.
- Coordinate project deletion across database, object versions, caches, exports, share links, and third-party providers.
- Record processing/deletion audit events without retaining confidential content in the audit itself.

## 16. Observability and cost control

For each operation record:

- Project/job/revision identifiers, operation and dependency.
- Engine/model/provider and exact version.
- Attempt, cache hit/miss, queue time, execution time, and outcome.
- GPU/CPU seconds, memory high-water mark, token/image usage where relevant.
- Estimated cost and rejected-output reason.
- Validation and user-acceptance result where available.

Review cost by input class and pipeline stage. Optimize rejected-output rate and manual correction time, not just model invocation price. Do not log source imagery for convenience.

## 17. Testing and release strategy

`ACCEPTANCE_TESTS.md` owns detailed checks. The architecture requires:

- Scene-schema, eligibility, pricing, and migration unit tests.
- Golden vector/raster plan and photo benchmarks separated by house.
- Geometry invariants and source-projection comparisons.
- Cross-output opening identity tests.
- Product-swap dependency and unrelated-object hash tests.
- Protected-pixel compositor tests.
- Idempotency, retry, cancellation, and duplicate-charge tests.
- Authorization, sharing, deletion, and untrusted-input tests.
- Browser/device accessibility and model-failure tests.
- Cost and performance benchmarks on representative full houses.

A visually impressive result cannot bypass a failed numerical or privacy gate.

## 18. Deployment topology

The M1 interim topology is one Next.js process with a SQLite database and a local upload directory under the data root. It supports a single application instance only and must not carry confidential multi-tenant production traffic. The production baseline below remains the migration gate.

Start with:

- One web deployment.
- One API deployment.
- One PostgreSQL cluster and one Redis deployment.
- Private object storage.
- Autoscaling CPU AI/geometry workers.
- Isolated GPU render workers only if benchmarking justifies them.
- One export worker pool.
- Centralized telemetry and cost dashboards.

Production and evaluation datasets remain separate. Model and renderer versions roll out through evaluation, staged activation, and rollback to the previous pinned artifact. GitHub Actions or another CI system may test/build releases, but is never part of a user request path.

## 19. Architecture spikes required before commitment

1. **Vector/dimension spike:** opening dimensions and host relationships on representative plan sets.
2. **Full-house geometry spike:** multi-level walls/roof/openings, reference Blender versus experimental Sculta.
3. **Rendering spike:** Cycles quality/cost versus optional AI enhancement with geometry checks.
4. **Photo-edit spike:** old-frame clean plate, calibrated product composite, protected pixels.
5. **Mobile UX spike:** plan review and product editing on actual phones, not only responsive emulation.
6. **Job/cost spike:** retry idempotency, cache effectiveness, and full-project cost ledger.
7. **Security/license spike:** provider data terms and Sculta GPL review.

`DELIVERY_PLAN.md` sequences these spikes before dependent production features.
