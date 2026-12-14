# AI Architect — Model, Geometry, and Rendering Benchmark Plan

- **Status:** Required evaluation framework
- **Version:** 0.1
- **Date:** 2026-12-10
- **Consumers:** `DELIVERY_PLAN.md`, `ACCEPTANCE_TESTS.md`, `TAD.md`

## 1. Purpose

Select models and pipelines using physical accuracy, correction effort, accepted visual quality, reliability, and total approved-project cost. Do not select from vendor demos, polygon IoU alone, aesthetic preference alone, or invocation price alone.

## 2. Evaluation principles

- Split train, development, and frozen test data by house/project, not by page or photo.
- Preserve original inputs and immutable ground-truth annotations.
- Run the complete production-equivalent pipeline for end-to-end evaluation.
- Report results by input class and failure mode, not only aggregate averages.
- Pin provider/model/version, prompts, settings, dependencies, seeds where applicable, and dataset version.
- Keep frozen-test outputs and reviewer decisions as versioned artifacts.
- Never tune against the frozen test set or lower thresholds to accommodate a regression.
- Treat self-reported repository/model benchmarks as hypotheses until reproduced on project data.

## 3. Corpus matrix

### 3.1 Plan inputs

Include:

- Native vector PDF with dimensions and schedules.
- Vector PDF without schedules or with partial dimensions.
- Clean raster exports and clean scans.
- Photographed/skewed/rotated plan sheets.
- Multi-page sheets and multiple elevations on one page.
- Plans with scale bars, conflicting dimensions, and “not to scale” drawings.
- Different symbols, wall conventions, roof forms, levels, and opening types.
- Incomplete elevations/sections and deliberately ambiguous cross-sheet identities.
- Irrelevant site plans, notes, title blocks, and non-house drawings.

### 3.2 Photo inputs

Include:

- Whole-side and individual-opening exterior photos.
- Interior photos and matched exterior/interior openings where permission allows.
- Oblique views, different lenses, cropping, blur, darkness, glare, and reflections.
- Plants, wires, shutters, and other foreground occluders.
- Old assemblies larger/smaller than replacements and transparent glass.
- Photos with known reference dimensions and uncalibrated photos.
- Guided multi-view/RGB-D sets with independently measured control distances.

### 3.3 Ground truth

Annotate as applicable:

- Sheet/region type, orientation, side, and usable/rejected regions.
- Opening polygon, kind/type, host wall, and permanent ground-truth identity.
- Width, height, sill/head elevation, physical tolerance, and measurement method.
- Cross-view aliases and schedule tags.
- Wall/room/roof topology for geometry tests.
- Old-frame/clean-plate/edit-envelope masks and protected foreground layers.
- Independently measured photo references and capture-quality class.
- Human-accepted product configuration and expected eligibility/price cases.

## 4. Metric families

### 4.1 Perception and measurement

- Opening precision, recall, false positives/misses per project.
- Type/class accuracy and `unknown` appropriateness.
- Host-wall and cross-sheet identity accuracy.
- Width/height/center/sill/head error in physical units.
- Scale residuals and incorrect-confident-calibration rate.
- Confidence calibration, selective risk, and percentage requiring review.
- User corrections per opening and correction time.

### 4.2 Geometry

- Host/opening topology validity and wall/room closure.
- Cross-revision UUID stability.
- Source-to-model projected corner/edge errors by camera and source tolerance.
- Non-manifold/degenerate geometry counts where applicable.
- Unrelated object mesh/transform changes after local edits.
- Full-house compile success, time, memory, and artifact size.

### 4.3 Rendering and photo editing

- Opening count/type/configuration mismatches in output-specific masks.
- Projected opening drift from the approved camera/model.
- Interior/exterior product and finish consistency.
- Residual old-frame and transparent-glass artifacts.
- Outside-mask decoded-pixel equality and prohibited global postprocessing.
- Human realism/appearance preference, evaluated separately from geometry.
- Accepted-view rate and rejected-output reasons.

### 4.4 Reliability, performance, and cost

- Queue/execution latency and time to first usable result.
- Memory high-water mark, browser frame rate, and GLB download size.
- Retry, timeout, duplicate-charge, and partial-failure rates.
- Cache hit rate and regeneration count per approved project.
- Estimated and actual provider/compute cost per accepted output and approved project.
- Manual minutes per approved project as a separate operational cost.

## 5. Required experiments

### EXP-01 — Vector-first versus raster-first plan interpretation

Compare:

- Vector paths/text + constraint reconstruction.
- Raster-only perception + constraint reconstruction.
- Hybrid evidence-gated pipeline.

Measure physical dimensions, hosts, identities, conflicts, and correction effort. Do not choose based on rendered attractiveness.

### EXP-02 — Detection and confidence

Compare candidate detectors/segmenters/OCR/multimodal reviewers individually and as an ensemble. Tune on development data, calibrate confidence, and evaluate selective review. Include adversarial non-opening linework and deliberately missing/occluded symbols.

### EXP-03 — Reference Blender versus experimental Sculta geometry

Use identical canonical scene revisions containing:

- Straight and non-orthogonal walls.
- Multiple levels and representative roof forms.
- Many openings and repeated product swaps.
- Interior/exterior materials and named UUID mappings.
- Bay/bow and sliding products where supported.

Compare geometry, GLB nodes/manifests, determinism, compile time, memory, artifact size, failure recovery, and maintainability. Browser/edge execution is tested separately from native workers. Adoption also requires GPL approval; otherwise record the adapter as rejected regardless of speed.

### EXP-04 — Geometry-locked Cycles versus AI-enhanced appearance

Produce identical cameras and environments through:

- Direct Cycles only.
- Cycles base + depth/normal/edge-conditioned appearance enhancement.
- Concept-only image generation as a non-production comparison baseline.

Evaluate geometry independently before a blinded appearance review. AI enhancement ships only if its incremental appearance value justifies cost and it passes the approved output-specific protection/validation strategy.

### EXP-05 — Photo replacement strategies

Compare:

- Whole-image generative replacement as a rejected-risk baseline.
- Masked generative replacement.
- Clean plate + actual product render + deterministic composite.
- Observed texture reuse versus clone/warp versus inpainting for clean plates.

Measure old-frame residue, product configuration, protected pixels, occlusion, human realism, and cost. Never accept an image solely because it looks plausible at thumbnail size.

### EXP-06 — Job idempotency and cache effectiveness

Inject worker crashes, provider timeouts, duplicate messages, canceled jobs, and stale revisions. Verify no duplicate public artifacts or avoidable duplicate provider charges and measure actual cache savings by stage.

### EXP-07 — Browser/model delivery

Test representative full houses on actual desktop and mobile devices, including WebGL/WASM failure and low-memory conditions. Measure initial metadata availability, GLB size/load time, interaction frame rate, selection latency, memory, and recovery.

### EXP-08 — Selected OpenRouter and self-hosted provider stack

Using the registry in `MODEL_PROVIDERS.md`:

- Benchmark the active M1 reader `deepseek/deepseek-v4.1-flash-1017` against `~z-ai/glm-flash-latest` and fixed `z-ai/glm-5.3-flash` with strict ZDR endpoints on the same plan pages. Measure physical association errors, conflicts, confidence, supported parameters, actual endpoint, price, latency, and reproducibility.
- Verify DeepSeek requests are server-only, send rendered page images rather than original files, and have documented retention terms. Verify confidential GLM requests never use plugins/hosted Files API and cannot fall back to non-ZDR endpoints.
- Evaluate `bytedance-seed/seedream-5-5` only on non-sensitive inputs until its retention exception is resolved. Measure product/opening drift, local-edit acceptance, realism, latency, and actual `usage.cost`. The M1 dialog uses one 2K reference-based request per **Make it look real** press.
- Compare custom RF-DETR, SAM 3.1-assisted/fusion detection, PP-OCRv6/PP-StructureV3, and PaddleOCR-VL-1.8 as a schedule challenger. Use project-disjoint data and reviewer correction time.
- If Seed’s retention exception is rejected, compare a ZDR image candidate such as `microsoft/mai-image-2.7-flash`; verify its editing capabilities rather than assuming equivalence.

Production activation requires fixed model/provider/settings, a rollback target, and the $5 approved-project cost evaluation. A latest alias is never a production version pin.

## 6. Experiment record format

Every run records:

```text
Experiment and hypothesis
Dataset/annotation version and split
Canonical scene/schema version
Model/provider/prompt/settings/version
Geometry/render engine and dependency versions
Hardware/runtime and concurrency
Metrics by input class and failure mode
Rejected outputs and reviewer rationale
Latency, retries, cache, compute, and estimated cost
Artifacts and logs with confidential content protected
Decision, limitations, and rollback target
```

## 7. Release-threshold process

The client accepted the starting defaults on 2026-12-10:

- At least **50 houses and 500 manually labelled openings** in the clean-plan benchmark, with house-separated tuning/frozen exam sets and zero unreviewed misses/false positives within the agreed clean-plan release scope.
- **100 MB/20 files/30 pages/3 storeys** initial project limits.
- **Under 5 minutes** manual review for a clean simple house; first useful preview within **5 minutes** and a full typical project within **15 minutes** where conditions allow.
- Initial **$5 AI/compute cost per approved project** ceiling, measured separately from manual/annotation operations.

During M0, technical leads and the client must still finalize source-specific physical dimension/projection tolerances, unsupported/failure rates, required photo protected-pixel/old-frame behavior, the physical device matrix, and any budget adjustment supported by evidence.

Absolute exactness is required only where deterministic contracts permit it: explicit dimension propagation, stable identity, deterministic pricing, unrelated-scene preservation, and protected source pixels. AI detection and estimation require benchmark-specific thresholds and review.

## 8. Model registry and rollout

Each approved model/engine receives a registry entry with purpose, owner, version, training/input limitations, evaluation report, data terms, cost profile, fallback, and rollback version.

Rollout:

1. Offline development evaluation.
2. Frozen-test validation.
3. Shadow mode with no user-facing mutation.
4. Limited activation with cost/error alarms.
5. Broader rollout with previous version retained.
6. Immediate rollback on accuracy, privacy, reliability, or budget regression.

No provider is embedded directly in domain logic; all calls pass through the appropriate perception/appearance adapter.
