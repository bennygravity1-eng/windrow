# AI Architect — AI Models and Provider Configuration

- **Status:** M1 plan reader implemented with DeepSeek V4.1 Flash through OpenRouter; the M1 **Save picture** dialog also calls Seedream 5.5 for one illustrative camera-style photo. Production activation and confidential-data terms remain benchmark/privacy gated
- **Version:** 0.2
- **Date:** 2026-12-14
- **Architecture:** `TAD.md`
- **Evaluation:** `MODEL_BENCHMARK.md`

## 1. Selected provider strategy

Use **OpenRouter as the only hosted generative-AI API provider** initially. Run detection, OCR, segmentation, geometry, and deterministic rendering locally or on controlled GPU workers.

This minimizes vendor count while preserving independent geometry and privacy boundaries. No model is accepted solely because of its brand or advertised benchmark; activation requires the project’s own evaluation corpus.

## 2. Model registry

| Task | Initial model | Runtime/key | Production contract |
|---|---|---|---|
| Plan-page reading: walls, openings, levels, outdoor areas, dimensions (implemented M1) | **`deepseek/deepseek-v4.1-flash-1017`** | OpenRouter chat/completions with image input, `response_format` JSON schema, and `reasoning: { effort: "none" }` | Fixed model ID configured by `OPENROUTER_MODEL`. Server-side key only. Record the actual provider, usage, and `usage.cost` on every call. Confirm data-retention terms for confidential plans before marketing production. |
| Alternate/evaluation VLM for plan reading and review explanations | **`z-ai/glm-5.3-flash`**, evaluation alias `~z-ai/glm-flash-latest` | OpenRouter with **`provider.zdr: true`** for the fixed model | Not the active M1 reader. Alias is evaluation only. Fixed model requires zero-retention-eligible endpoints, benchmark evidence, and actual provider/version/cost logging. |
| Optional AI-enhanced exterior/interior appearance and local image editing | **`bytedance-seed/seedream-5-5`** | OpenRouter Image API (`POST /api/v1/images`), inline `b64_json` output | Optional appearance enhancer only; the M1 **Save picture** dialog requests one photo from the live render. Configured by `OPENROUTER_IMAGE_MODEL`. The photo is illustrative and never changes canonical geometry. Production use with confidential inputs is blocked until Seed’s retention exception is approved or an appropriate agreement is provided. |
| Primary window/door detector | **`RFDETRLarge`**; evaluate **`RFDETRSegLarge`** when masks are needed | Self-hosted custom-trained checkpoint; no paid inference key | Custom architectural training and frozen project benchmark are mandatory. COCO/pretrained results do not establish plan accuracy. |
| Independent detector/mask proposer and manual mask refinement | **`facebook/sam3.1`** | Self-hosted; Hugging Face token required for gated checkpoint download | Independent proposal/refinement path, never the sole detector. Upgrading does not prove the MVP’s still-image misses are fixed. |
| Dimension OCR | **PaddleOCR `PP-OCRv6_medium`** | Self-hosted; no paid inference key | Preserve raw strings, confidence, polygons, and page/rotation. Deterministic unit parsing and evidence review. |
| Window/door schedules and table cells | **PP-StructureV3**; benchmark **PaddleOCR-VL-1.8** as challenger | Self-hosted; no paid inference key | Preserve row/column/cell relationships. Newer generative document parsing is not automatically more reliable. |
| Clean plates/simple wall repair | OpenCV morphology/inpainting first; optional LaMa/IOPaint behind feature flag | Self-hosted; no paid inference key | Use observed texture/clone first. Resolve LaMa pretrained-weight commercial licensing before enabling it. |
| Geometry and final rendering | Deterministic Blender/Cycles pipeline | Controlled workers; no AI inference key | Canonical scene is the geometry authority. Sculta remains excluded from production pending GPL and full-house gates. |
| Annotation/review | Self-hosted CVAT Community | Controlled annotation deployment | Corrections become reviewed training data; unreviewed model output never becomes self-training truth. |

### DeepSeek V4.1 Flash plan-reader configuration

- The M1 reader uses `deepseek/deepseek-v4.1-flash-1017` with text plus up to eight rendered plan-page images per request. The browser renders at 1800 px wide and overlays a labeled 0–1000 normalized grid; the model returns grid coordinates, not pixels.
- Requests set `reasoning: { effort: "none" }`, `response_format` with the plan-read schema when supported, and a JSON-object fallback otherwise. Invalid or incomplete output is repaired conservatively, then validated against wall/opening rules before a revision is written.
- The key is read only by the server. `OPENROUTER_PROXY_URL` (for example `socks5h://127.0.0.1:9050`) routes calls through a configured SOCKS/HTTP proxy with `curl --config -` and the key on stdin; without it the server uses `fetch`. `OPENROUTER_CURL_BIN` overrides the curl executable if needed.
- `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_TIMEOUT_MS`, and `OPENROUTER_PROMPT_USD_PER_MILLION` / `OPENROUTER_COMPLETION_USD_PER_MILLION` are documented in `.env.example`. Actual `usage.cost` is recorded when present.
- Observed M1 calls cost about **$0.0004–$0.0009** per plan import at review time; these are provider-dependent observations, not a guaranteed price.
- Before confidential production use, confirm DeepSeek endpoint retention/training terms and pin an acceptable provider/endpoint after benchmarking. Route through a provider policy layer rather than relying on the model name alone.

## 3. Why the GLM alias is not used unchanged in production

`~z-ai/glm-flash-latest` is an **always-latest alias**. Its routed model, pricing, behavior, and potentially data-policy options can change over time.

Use it during M0 to evaluate the family cheaply. For production:

```json
{
  "model": "z-ai/glm-5.3-flash",
  "provider": {
    "zdr": true
  }
}
```

OpenRouter’s ZDR endpoint catalog currently includes multiple endpoints for this fixed model. Prices and supported features vary by endpoint. The system must:

- Enforce ZDR at account/guardrail level and on each confidential request.
- Disable Safety Retention endpoints where strict ZDR is required.
- Record the actual provider, endpoint/tag, quantization where exposed, response model, usage, and cost.
- Pin a provider/endpoint after benchmarking when repeatability matters, with a tested fallback policy.
- Never enable web-search, web-fetch, Files API, or other plugins for confidential plan/photo jobs; ZDR routing does not cover every plugin.

## 4. Seedream configuration and limitations

### Supported use

`bytedance-seed/seedream-5-5` supports text and image input, image generation/editing, 1K/1.5K/2K output, PNG/JPEG output, and up to **10 reference images** per request. This makes it suitable for evaluating:

- Exterior/interior appearance concepts from an approved camera render.
- Local visual enhancement with base render/depth/normal/edge/mask references.
- Source-photo local edits after the canonical product/scene is already determined.

### M1 implemented flow

The **Save picture** dialog renders the current camera view as usual, then offers **Make it look real**:

- The browser downscales the high-resolution PNG to a JPEG data URL (long edge 2048 px) and posts it with the view, landscape, and time preset to `POST /api/projects/:id/render`.
- The route enforces same-origin, authentication, project ownership, a 16 MB request cap, a strict PNG/JPEG data-URL pattern, and a 200–8000 px dimension range. It writes no revision.
- The server builds a fixed prompt that preserves geometry, roofline, openings, products, and camera framing, and requests one 2K JPEG with `response_format: "b64_json"`, `n: 1`, and an aspect ratio nearest the render.
- The original render stays available; the dialog labels the AI photo illustrative and records model/provider/`usage.cost` in `cost_entries`. Failures keep the render and show a plain-language retry.

### Important boundaries

Reference images and prompts are not hard geometric constraints. The Image API does not provide the application with a guarantee that a supplied mask, opening ID, frame count, or dimension will be preserved.

Always:

1. Generate from the approved scene and product configuration.
2. Supply the minimum necessary reference images.
3. Use `n: 1` per candidate.
4. Keep the geometry-locked PNG as the lossless master. The M1 illustrative photo uses JPEG; a lossless AI master requires a future `output_format: "png"` path.
5. Use `response_format: "b64_json"` and handle inline output; do not request OpenRouter’s 24-hour generated-media URL for confidential output.
6. Perform output-specific geometry checks and final protected compositing where required.
7. Label the result **AI-enhanced concept** and keep Cycles as the accurate/default path.

### Privacy gate

OpenRouter’s provider table says **Seed does not train on prompts**, but its retention period is **unknown**. At review time, Seedream has **no endpoints in OpenRouter’s ZDR catalog**.

Therefore:

- Seedream is approved for **non-sensitive evaluation data**.
- Confidential production use requires documented client acceptance of the retention exception, a suitable enterprise/data-processing agreement, or selection of an alternative image provider.
- Do not set `provider.zdr: true` for Seedream and assume it solves this issue; an incompatible request can fail because no ZDR endpoint exists.
- If the exception is rejected, evaluate ZDR image candidates such as `microsoft/mai-image-2.7-flash` on Azure. That is a candidate for capability/editing evaluation, not a pre-approved replacement.

## 5. PDF and image-input policy

Do not upload whole confidential PDFs through a hosted Files API.

For each plan/photo job:

1. Extract embedded text, coordinates, and vector paths locally with PyMuPDF/pdfplumber.
2. Classify and split sheets locally where possible.
3. Render only necessary pages/regions at controlled resolution.
4. Tile large drawings without shrinking small symbols into illegibility.
5. Send the minimum necessary image crops and structured evidence to GLM.
6. Preserve source IDs and transforms in our own database; never rely on provider-side file storage or conversation memory.
7. Delete provider-accessible temporary artifacts according to the configured retention policy and keep our own audit of the routing decision.

GLM may accept image/video inputs, but that does not make its coordinate readings authoritative. Numeric geometry comes from source evidence and deterministic constraints, with user review for uncertainty.

## 6. Required credentials

| Secret/config value | Purpose | Handling |
|---|---|---|
| `OPENROUTER_API_KEY` | Plan reader, evaluation VLM, and Seedream calls through OpenRouter | Server-side secret manager only; separate development/staging/production keys with model and spend limits |
| `OPENROUTER_MODEL` | Active plan-reader model ID; defaults to `deepseek/deepseek-v4.1-flash-1017` | Non-secret server configuration; record the resolved value with each import |
| `OPENROUTER_IMAGE_MODEL` | Active realistic-photo model ID; defaults to `bytedance-seed/seedream-5-5` | Non-secret server configuration; record the resolved model with each generated photo |
| `OPENROUTER_PROXY_URL` | Optional SOCKS/HTTP proxy for environments where direct provider egress is blocked | Non-secret server configuration; never expose an authenticated proxy URL to the browser |
| `HUGGINGFACE_TOKEN` | Download gated SAM 3.1 checkpoint for self-hosting | Worker image/setup secret only; not an inference key and never exposed to the browser |
| Cloud/GPU credentials | Run self-hosted CV/OCR/render workers | Separate infrastructure identities with least privilege; not shared with model-provider keys |

Optional non-secret application metadata such as `OPENROUTER_SITE_URL` and `OPENROUTER_APP_NAME` may be used for provider attribution if supported.

**Never put API keys in frontend code, `NEXT_PUBLIC_*` variables, GitHub repository files, prompts, logs, or chat messages.** Create OpenRouter keys at `https://openrouter.ai/settings/keys`; do not paste them into the project conversation.

## 7. Pricing evidence and budget controls

### Seedream

OpenRouter lists Seedream 5.5 at **$0.02 per standard (1K) output image**, **$0.035 per high-resolution (2K) output image**, and **$0.008 per input image** at review time. Provider/settings and future prices may change, so record actual `usage.cost`.

Observed smoke tests on 2026-12-14:

- 1K text-to-image: **$0.02**.
- 2K image-to-image from a 2K reference: **$0.043** ($0.035 high-resolution output + $0.008 input image).

Illustrative image-only arithmetic, excluding every other cost:

- 8 accepted 2K image-to-image photos with no retries: approximately **$0.344**.
- 8 accepted photos with one additional generation of each: approximately **$0.688**.
- 100 generated 2K photos: approximately **$4.30**.

### GLM

The latest alias has no fixed long-term price; each request is billed at the routed model’s current price. Fixed-model ZDR endpoints also have provider-specific prices. Image tokenization, reasoning, output length, caching, and provider routing make a reliable per-project estimate impossible until measured on representative jobs.

### Self-hosted vision

There is no inference API fee for RF-DETR, SAM after download, PaddleOCR, OpenCV, or CVAT. GPU compute, storage, training, annotation, integration, and review still cost money and belong in the project cost ledger.

### Budget enforcement

- Cache by canonical input/scene hash and exact model/provider/settings.
- Generate only one candidate per view by default; additional candidates require explicit budget approval.
- Regenerate only affected views/openings.
- Set per-job, per-project, per-key, and per-day limits.
- Reconcile OpenRouter `usage.cost` and provider invoices with the internal invocation ledger.
- Track the **$5 AI/compute cost per approved project** target separately from annotation/manual operational cost.

## 8. Evaluation and activation order

1. **Non-sensitive M0 smoke tests:** verify exact IDs, structured outputs, image references, errors, usage/cost, retry behavior, and ZDR routing.
2. **GLM bake-off:** compare the moving alias with the fixed `z-ai/glm-5.3-flash` ZDR configuration on the same plan corpus. Measure physical association errors, conflicts, confidence, and cost—not just fluent responses.
3. **Self-hosted vision bake-off:** custom RF-DETR versus SAM-assisted/fusion paths and PaddleOCR/PP-StructureV3. Require review for disagreement and low confidence.
4. **Seedream bake-off:** test approved camera renders and local photo edits on non-sensitive data for geometry drift, product configuration, realism, and regeneration cost.
5. **Privacy approval:** document Seed’s unknown-retention exception or select a different image provider before confidential Seedream use.
6. **Production pinning:** freeze model/provider/settings per environment and retain the previous validated version for rollback.

A failed Seedream evaluation does not block geometry-locked Cycles rendering. A failed GLM evaluation routes uncertain work to deterministic rules/manual review and triggers a stronger-model benchmark rather than silently lowering acceptance criteria.

## 9. Official sources

- [Seedream 5.5 model/API](https://openrouter.ai/bytedance-seed/seedream-5-5)
- [GLM Flash Latest model/API](https://openrouter.ai/~z-ai/glm-flash-latest)
- [OpenRouter Zero Data Retention](https://openrouter.ai/docs/guides/features/zdr)
- [OpenRouter provider retention/training table](https://openrouter.ai/docs/guides/privacy/provider-logging)
- [OpenRouter ZDR endpoint catalog](https://openrouter.ai/api/v1/endpoints/zdr)
- [RF-DETR](https://github.com/roboflow/rf-detr)
- [SAM 3](https://github.com/facebookresearch/sam3)
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)
- [PP-StructureV3](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PP-StructureV3.en.md)
- [CVAT](https://github.com/cvat-ai/cvat)

Prices, endpoint eligibility, and model capabilities are point-in-time evidence from **2026-12-10** and must be rechecked at deployment and provider-version changes.
