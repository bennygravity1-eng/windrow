# AI Architect Documentation

**Document set version:** 0.1  
**Date:** 2026-12-12  
**Source baseline:** [`AI Architect - Build Brief for Ben.md`](../AI%20Architect%20-%20Build%20Brief%20for%20Ben.md)

## Reading order

1. [`PRD.md`](PRD.md) — product vision, users, scope, functional/non-functional requirements, outputs, measures, and client decisions.
2. [`UX_RESEARCH.md`](UX_RESEARCH.md) — Awwwards, related product patterns, primary UX guidance, and the rationale for the chosen design direction.
3. [`UX_UI_SPEC.md`](UX_UI_SPEC.md) — information architecture, flows, screens, responsive behavior, interaction contracts, states, accessibility, and usability evaluation.
4. [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) — visual direction, tokens, typography, color, components, motion, 2D/3D cues, and implementation handoff.
5. [`TAD.md`](TAD.md) — system architecture, canonical scene, plan/photo pipelines, geometry, rendering, jobs, data, security, and deployment.
6. [`MODEL_PROVIDERS.md`](MODEL_PROVIDERS.md) — selected GLM/Seedream and self-hosted vision models, OpenRouter configuration, credentials, privacy, and pricing controls.
7. [`DELIVERY_PLAN.md`](DELIVERY_PLAN.md) — risk-first milestones, dependencies, priorities, and definition of done.
8. [`MODEL_BENCHMARK.md`](MODEL_BENCHMARK.md) — corpus, experiments, metrics, model registry, and rollout.
9. [`ACCEPTANCE_TESTS.md`](ACCEPTANCE_TESTS.md) — requirement-linked acceptance cases and release gates.
10. [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md) — the runnable M1 slice and its explicit not-yet-implemented boundaries.
11. [`TECHNICAL_RESEARCH.md`](TECHNICAL_RESEARCH.md) — evidence for geometry-first rendering, photo processing, Blender, and the experimental Sculta adapter.

## Ownership and conflict handling

| Document | Owns |
|---|---|
| Root build brief | Original client requirements; preserved unchanged as the source baseline |
| `PRD.md` | Product decisions, scope, requirements, and open client decisions |
| `UX_RESEARCH.md` | External design evidence and explicit design recommendations |
| `UX_UI_SPEC.md` | Product interaction and responsive UX contracts |
| `DESIGN_SYSTEM.md` | Visual and component implementation contracts |
| `TAD.md` | Technical implementation decisions |
| `MODEL_PROVIDERS.md` | Exact model registry, OpenRouter/self-hosted configuration, credentials, privacy, and pricing controls |
| `ACCEPTANCE_TESTS.md` | Verification and release acceptance |
| `IMPLEMENTATION_STATUS.md` | Truthful boundary between implemented and unimplemented behavior |
| `DELIVERY_PLAN.md` | Sequence and milestone gates |
| `MODEL_BENCHMARK.md` | Evidence required before model/engine/render adoption |
| `TECHNICAL_RESEARCH.md` | Technical sources and architecture rationale |

If documents conflict, resolve the conflict before implementation rather than choosing silently. Product scope follows the PRD, interaction follows the UX/UI specification, visual implementation follows the design system, technical implementation follows the TAD, and release evidence follows the acceptance plan. No document may weaken the canonical-geometry, privacy, accessibility, or acceptance contracts.

## Core decisions across the set

- AI proposes; deterministic constraints and user-confirmed values control geometry.
- One canonical scene drives plan/photo review, exterior, interior, 3D, products, and estimates.
- Geometry-locked Cycles output is the default; AI-enhanced output is optional and labeled.
- 2D is the precision correction surface; 3D provides spatial confidence.
- Mobile retains correction, undo, versions, comparison, and sharing—not only viewing.
- Runtime processing uses application workers and queues, never GitHub Actions.
- The current M1 slice implements the manual studio vertical slice plus a single-node server foundation for auth, projects, revisions, versions, and uploads; see `IMPLEMENTATION_STATUS.md` before assuming a planned feature exists.
- Canada/USA launch uses currency-specific CAD/USD product-only dummy prices until real pricing data is supplied; non-demo estimates remain disabled until then.
- Hosted generative AI uses OpenRouter; GLM production uses a fixed model with ZDR, while Seedream requires a separate retention decision.
- Sculta remains experimental until full-house validation and GPL approval.
- Every feature includes loading, empty, error, stale, recovery, accessibility, privacy, and cost behavior where applicable.

## Change workflow

1. Identify the requirement/decision and affected documents.
2. Update the owning document and every linked acceptance or delivery item.
3. Check IDs, relative links, contradictory language, and client decisions.
4. Re-run the relevant benchmark or acceptance evidence when behavior changes.
5. Update `AGENTS.md` indexes and local contracts when durable structure or responsibilities change.
