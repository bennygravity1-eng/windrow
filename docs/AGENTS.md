# AI Architect Documentation

## Purpose

Own the product, technical, delivery, UX/UI, research, benchmark, provider-configuration, and acceptance contracts for AI Architect.

## Ownership

- `README.md` owns the documentation map and change workflow.
- `PRD.md` owns product goals, scope, requirements, measures, and client decisions.
- `TAD.md` owns system boundaries, canonical scene, pipelines, jobs, deployment, security, and cost architecture.
- `MODEL_PROVIDERS.md` owns exact hosted/self-hosted model selection, OpenRouter configuration, credentials, pricing, and privacy gates.
- `DELIVERY_PLAN.md` owns milestones, dependencies, priorities, and definition of done.
- `MODEL_BENCHMARK.md` owns model/geometry/render/provider evaluation and rollout.
- `ACCEPTANCE_TESTS.md` owns requirement-linked release verification.
- `IMPLEMENTATION_STATUS.md` owns the truthful boundary between implemented and unimplemented project behavior.
- `UX_RESEARCH.md` owns Awwwards, related-product, accessibility, and performance evidence and design rationale.
- `UX_UI_SPEC.md` owns information architecture, flows, screens, responsive interactions, and UX validation.
- `DESIGN_SYSTEM.md` owns visual direction, tokens, components, accessibility styling, and design handoff.
- `TECHNICAL_RESEARCH.md` owns technical sources, the geometry-first rationale, and Sculta evaluation evidence.

## Local Contracts

- The root build brief remains the source baseline. Requirement changes belong in `PRD.md` with client decisions, not silent edits to the source brief.
- Keep requirement, architecture, UX, provider, and acceptance IDs stable and cross-referenced.
- Separate sourced evidence, design decisions, assumptions, and unresolved questions.
- The canonical scene controls geometry; generated images do not prove accuracy.
- Geometry-locked output is the default; AI enhancement is optional and labeled. A high-quality still must reuse the current live camera and shared canonical geometry, never a separately staged scene. The interactive canvas exposes the same enhancement through a visible **Realistic** toggle that preserves the camera and keeps geometry fixed.
- Canada/USA launch uses currency-specific CAD/USD product-only dummy prices until real prices are supplied; non-demo customer estimates remain disabled until then.
- Hosted generative AI uses OpenRouter. The active plan reader is fixed `deepseek/deepseek-v4.1-flash-1017`; GLM remains a benchmarked alternate and, when used for confidential data, requires fixed `z-ai/glm-5.3-flash` with strict ZDR. `~z-ai/glm-flash-latest` is evaluation-only. Seedream cannot process confidential production inputs until its retention exception is resolved; the M1 **Save picture → Make it look real** photo sends only the non-confidential live render, stays illustrative, and never changes the canonical scene.
- Core UX targets homeowner comprehension, WCAG 2.2 AA, mobile parity, precise non-gesture alternatives, and safe recovery.
- UI/UX decisions must be grounded in documented Awwwards/related-product and primary accessibility research, then validated with homeowners.
- Do not make Sculta a production dependency without whole-house validation and GPL approval.

## Work Guidance

- Update related documents together when scope, architecture, interaction, provider, or acceptance changes.
- Keep content operational and concise; avoid duplicated prose and speculative vendor claims.
- Include direct source links and review dates for external research and recheck provider capabilities/prices at deployment.
- Record new durable user preferences in the nearest applicable DOX document.

## Verification

- `ACCEPTANCE_TESTS.md` defines product and release checks.
- `MODEL_BENCHMARK.md` defines evidence required before model/engine/render/provider adoption.
- After documentation edits, check requirement mappings, relative links, and consistency across the document set.

## Child DOX Index

- No child DOX documents. This document directly owns `README.md`, `PRD.md`, `TAD.md`, `MODEL_PROVIDERS.md`, `DELIVERY_PLAN.md`, `MODEL_BENCHMARK.md`, `ACCEPTANCE_TESTS.md`, `IMPLEMENTATION_STATUS.md`, `UX_RESEARCH.md`, `UX_UI_SPEC.md`, `DESIGN_SYSTEM.md`, and `TECHNICAL_RESEARCH.md`.
