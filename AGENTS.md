# DOX framework

- DOX is highly performant AGENTS.md hierarchy installed here
- Agent must follow DOX instructions across any edits

## Core Contract

- AGENTS.md files are binding work contracts for their subtrees
- Work products, source materials, instructions, records, assets, and durable docs must stay understandable from the nearest applicable AGENTS.md plus every parent AGENTS.md above it

## Read Before Editing

1. Read the root AGENTS.md
2. Identify every file or folder you expect to touch
3. Walk from the repository root to each target path
4. Read every AGENTS.md found along each route
5. If a parent AGENTS.md lists a child AGENTS.md whose scope contains the path, read that child and continue from there
6. Use the nearest AGENTS.md as the local contract and parent docs for repo-wide rules
7. If docs conflict, the closer doc controls local work details, but no child doc may weaken DOX

Do not rely on memory. Re-read the applicable DOX chain in the current session before editing.

## Update After Editing

Every meaningful change requires a DOX pass before the task is done.

Update the closest owning AGENTS.md when a change affects:

- purpose, scope, ownership, or responsibilities
- durable structure, contracts, workflows, or operating rules
- required inputs, outputs, permissions, constraints, side effects, or artifacts
- user preferences about behavior, communication, process, organization, or quality
- AGENTS.md creation, deletion, move, rename, or index contents

Update parent docs when parent-level structure, ownership, workflow, or child index changes. Update child docs when parent changes alter local rules. Remove stale or contradictory text immediately. Small edits that do not change behavior or contracts may leave docs unchanged, but the DOX pass still must happen.

## Hierarchy

- Root AGENTS.md is the DOX rail: project-wide instructions, global preferences, durable workflow rules, and the top-level Child DOX Index
- Child AGENTS.md files own domain-specific instructions and their own Child DOX Index
- Each parent explains what its direct children cover and what stays owned by the parent
- The closer a doc is to the work, the more specific and practical it must be

## Child Doc Shape

- Create a child AGENTS.md when a folder becomes a durable boundary with its own purpose, rules, responsibilities, workflow, materials, or quality standards
- Work Guidance must reflect the current standards of the project or user instructions; if there are no specific standards or instructions yet, leave it empty
- Verification must reflect an existing check; if no verification framework exists yet, leave it empty and update it when one exists

Default section order:
- Purpose
- Ownership
- Local Contracts
- Work Guidance
- Verification
- Child DOX Index

## Style

- Keep docs concise, current, and operational
- Document stable contracts, not diary entries
- Put broad rules in parent docs and concrete details in child docs
- Prefer direct bullets with explicit names
- Do not duplicate rules across many files unless each scope needs a local version
- Delete stale notes instead of explaining history
- Trim obvious statements, repeated rules, misplaced detail, and warnings for risks that no longer exist

## Closeout

1. Re-check changed paths against the DOX chain
2. Update nearest owning docs and any affected parents or children
3. Refresh every affected Child DOX Index
4. Remove stale or contradictory text
5. Run existing verification when relevant
6. Report any docs intentionally left unchanged and why

## User Preferences

When the user requests a durable behavior change, record it here or in the relevant child AGENTS.md.

- High-quality renders must reuse the current interactive camera pose and the same canonical house/site geometry. Do not stage a separate render scene; enhance only environment, lighting, shadows, materials, and resolution. Expose that enhanced view in the interactive canvas through a visible **Realistic** toggle that preserves the current camera and works in exterior and interior views.
- Windows must read as clear glazing in both directions: the lit interior visible from exterior views and the shared site visible from interior views, in standard, **Realistic**, and **Render view**. Do not add opaque or dark backing panels behind the glass.
- **Save picture** must offer **Make it look real** inside the existing dialog, show the generated camera-style photo there, and allow it to be downloaded. Use `bytedance-seed/seedream-5-5` through OpenRouter, keep the original rendered PNG available, label the photo illustrative, and never let it change the canonical layout.
- The studio must stay friendly to older, non-technical homeowners: four plain steps (**Upload / Review / Design / Price**), three views (**Plan / Outside / Inside**), one **Your home** schedule, one camera bar, collapsed advanced inspector fields, 44–48 px primary targets, and no CAD-style chrome or dense micro-labels.
- Every PDF or image plan uploaded in **Upload** must be read automatically by the connected model and produce a reviewable floor plan and 3D draft in **Review** and **Design**. This includes exterior-elevation sheets and photographs: when no floor plan is visible, produce an honest low-confidence massing draft with exterior walls and visible openings, clearly labeled as estimated. Do not add a manual-only analysis step, do not reject such uploads as "no plan", and do not substitute a hardcoded trace.

## Child DOX Index

- `docs/AGENTS.md` owns the product, architecture, delivery, UX/UI, research, benchmark, and acceptance documents in `docs/`.
- `src/AGENTS.md` owns the implemented Next.js web application source.
- The root owns `README.md` for developer onboarding and `AI Architect - Build Brief for Ben.md` as the source product brief.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
