# AI Architect — UX and Visual Research

- **Status:** Research complete; recommendations require homeowner validation
- **Version:** 0.1
- **Research date:** 2026-12-10
- **Design contracts:** `UX_UI_SPEC.md`, `DESIGN_SYSTEM.md`

## 1. Research objective and method

Identify visual and interaction patterns that can make a technically complex reconstruction/rendering product feel polished and trustworthy to non-technical homeowners.

Research covered:

- Direct Awwwards entries and available archived/live reference sites.
- Consumer and professional 2D/3D configuration products.
- Primary guidance for AI correction, direct manipulation, long jobs, forms, accessibility, and model performance.

Award status indicates a visual/interaction reference, not evidence of task usability or accessibility. Live access limitations are noted. Product documentation establishes available features, not proof that those features are easy to use. **Apply/Avoid** items are AI Architect recommendations rather than claims made by the sources.

## 2. Selected design synthesis

> **PDA’s editorial restraint + Floor Planner’s canvas clarity + Goedhuis/Lockcard’s mobile persistence + 3D Discovery’s contextual hotspots + Heron’s approval-based AI.**

The house and its renders provide the visual richness. Navigation, dimensions, confidence, and pricing remain quiet, legible, and fast. The editor is more utilitarian and denser than an architectural marketing site without becoming professional CAD software.

### Experience principles

1. **Model first, chrome second.** The canvas dominates; tools appear in stable, predictable regions.
2. **2D for precision, 3D for confidence.** Correct geometry on plan/elevation/photo; inspect spatial results in 3D/renders.
3. **Evidence before trust.** Show source, uncertainty, assumptions, and reversibility instead of “AI-powered” trust claims.
4. **Direct manipulation with exact alternatives.** Handles and gestures are conveniences; fields, buttons, and an opening list complete every task.
5. **One object everywhere.** Selection, product, dimensions, and price remain synchronized across every view.
6. **Safe exploration.** Autosave, undo, named versions, comparison, and immutable share snapshots have distinct purposes.
7. **Progress without theatre.** Real stages and usable partial results replace preloaders and cinematic generation sequences.
8. **Mobile is a complete editor.** Bottom sheets and single-canvas layouts adapt the workflow without removing correction, versions, comparison, or sharing.

## 3. Awwwards and reference-site findings

### 3.1 Floor Planner — canvas workspace

- **Sources:** [application](https://floor-planner.ai/), [Awwwards nominee](https://www.awwwards.com/sites/floor-planner)
- **Observed:** A large plan preview sits beside dimension inputs, visual style choices, unit/aspect-ratio controls, and Generator/Editor/History modes. Visualization styles can change without altering layout.
- **Apply:** Stable canvas-first workspace, linked dimension panel, explicit edit/history access, and no geometry rebuild when changing technical/realistic views.
- **Avoid:** Exposing every option on small screens, washed-out secondary text, or marketing content inside the working canvas.

### 3.2 Goedhuis Home Configurator — mobile quote persistence

- **Sources:** [configurator](https://configurator.goedhuis.nl/745), [Awwwards nominee](https://www.awwwards.com/sites/home-configurator-goedhuis)
- **Observed:** Archived mobile presentation combines a persistent quote bar, house render, accordion options, category-review progress, and view shortcuts. The current page documents assumptions, exclusions, and pass-through costs.
- **Apply:** Sticky mobile **price-range** bar, render above accordions, “8 of 14 openings reviewed,” and estimate assumptions available nearby.
- **Avoid:** A falsely precise single price, long linear category flows, unlabeled icon-only controls, or premature signup gates.

### 3.3 Vargov Generative 3D Configurator — dimension-driven choices

- **Sources:** [configurator](https://vargov.design/), [Awwwards nominee](https://www.awwwards.com/sites/generative-3d-configurator)
- **Observed:** Captures show millimetre fields, shape thumbnails, inline minimum-input guidance, and technical downloads. The live page provides filtered product compositions.
- **Apply:** Units with every dimension, inline constraints, visual product selectors, and secondary specification/export actions.
- **Avoid:** Tiny low-contrast labels, SKU jargon, excessive simultaneous parameters, and decorative heroes that push the configurator below the fold.

### 3.4 3D Discovery — contextual 3D information

- **Sources:** [live site](https://www.3d-discovery.fr/en), [Awwwards Honorable Mention](https://www.awwwards.com/sites/3d-discovery)
- **Observed:** Real-time exploration combines guided journeys, points of interest, and contextual area/material/price/availability data. Awwwards also documents pinned 3D scroll sequences and loading effects.
- **Apply:** Selecting an opening highlights it in 2D/3D and reveals dimensions, confidence, product, and price impact in one inspector. Offer guided uncertain-item review and an optional detection/x-ray layer.
- **Avoid:** Scrolljacking, pinned 3D scrubbing, counter loaders, distortion effects, and monochrome-only status cues.

### 3.5 Lockcard Configurator — mobile summaries and continuity

- **Sources:** [configurator](https://configurator.lockcard.com/), [Awwwards Honorable Mention](https://www.awwwards.com/sites/lockcard-configurator)
- **Observed:** Archived captures show itemized configuration summaries, component prices, a sticky total/action area, and continuity between steps.
- **Access limitation:** The current deployment is paused; current live behavior was not independently verified.
- **Apply:** Mobile bottom-sheet summaries with price contributions and preserved camera/selection across steps. Use short transitions to explain panel/state changes.
- **Avoid:** Animated entry gates, long cinematic transitions, hidden state, and purchase-oriented language before estimate review.

### 3.6 PDA Architecture — editorial presentation and comparison

- **Sources:** [live site](https://pda.archi/en), [Awwwards Site of the Day](https://www.awwwards.com/sites/pda-architecture)
- **Observed:** Warm neutrals, large architectural imagery, editorial typography, project switching, filters, and before/after comparison.
- **Apply:** Editorial typography for onboarding/render reports, warm neutral surfaces, and before/after comparison for original/detection and existing/proposed views. Keep the editor denser and utilitarian.
- **Avoid:** Small text over busy imagery, animated KPIs, elaborate menu morphs, and transitions that slow repeated editing.

### 3.7 ERA Residence — galleries and technical reassurance

- **Sources:** [live site](https://www.era-residence.com/), [Awwwards Site of the Day](https://www.awwwards.com/sites/era-residence)
- **Observed:** Exterior/interior galleries, day/night presentation, alternative layouts, area ranges, specifications, and public technical documentation.
- **Apply:** Stable render gallery with persistent thumbnails, identical-camera comparisons, and specifications/assumptions adjacent to visuals.
- **Avoid:** Preloaders, horizontal page scrolling, parallax scenery, and drag-only galleries. Supply buttons, thumbnails, keyboard operation, and reduced motion.

### 3.8 Heron AI — approval-based automation

- **Sources:** [product site](https://heronaiapp.com/), [Awwwards Site of the Day](https://www.awwwards.com/sites/heron-ai)
- **Observed:** The Awwwards description says the agent suggests fixes and edits only after approval.
- **Access limitation:** The live site presented security verification, so the current product UI was not independently inspected.
- **Apply:** AI correction queue with proposed change, evidence/reason, before/after diff, and **Approve / Edit / Dismiss / Undo**.
- **Avoid:** Silent geometry changes, preloaders before the workspace, and unsupported trust claims substituted for visible evidence and reversibility.

## 4. Related configurator and product patterns

| Reference | Evidence to adapt | Boundary for AI Architect |
|---|---|---|
| [Figma version history](https://help.figma.com/hc/en-us/articles/360038006754-View-a-file-s-version-history) | Automatic checkpoints, named versions, preview, restoration without deleting the previous current state, version-specific links | Use homeowner language and view-only snapshots; omit branches, merges, and contributor concepts |
| [SketchUp drawing basics](https://help.sketchup.com/en/sketchup/introducing-drawing-basics-and-concepts) | Direct manipulation plus typed exact input, visible measurements, undo, snapping, and named views | Avoid modifier-heavy commands, complex inference taxonomy, and perspective-only verification |
| [Autodesk Revit overview](https://www.autodesk.com/products/revit/overview) | Parametric walls/doors/windows and a centrally shared model | Borrow the data model, not ribbons, worksets, phases, families, or dense professional palettes |
| [Planner 5D AI conversion](https://planner5d.com/ai/floor-plan-to-3d-model) and [configurator](https://planner5d.com/configurator) | Editable AI conversion, clear-input guidance, exact 2D dimensions, compatibility rules, dynamic pricing, and history | Core correction/history/comparison must also work on mobile, unlike platform-specific limitations |
| [HOVER Design](https://hover.to/design) | 2D for inspiration, 3D for scoping, product filtering, facet selection, and design/measurement modes | Keep modes as overlays of one project, not separate conversions |
| [RoomSketcher Live 3D](https://www.roomsketcher.com/features/live-3d-floor-plans/) | Live edits, camera modes, snapshots, and shared walkthroughs | Save exact named cameras for comparison/sharing; never require walkthrough navigation |
| [Houzz Pro 3D Floor Plans](https://pro.houzz.com/for-pros/feature-3d-floor-plan) | AI conversion with manual tracing, exact dimensions, saved views, and sharing | Keep frozen estimate snapshots separate from live collaboration links |

## 5. AI review and correction guidance

Microsoft HAX provides directly relevant principles:

- [Communicate actual performance](https://www.microsoft.com/en-us/haxtoolkit/guideline/make-clear-how-well-the-system-can-do-what-it-can-do/): match UI precision to demonstrated model performance.
- [Support efficient correction](https://www.microsoft.com/en-us/haxtoolkit/guideline/support-efficient-correction/): support classification changes, rich edits, batch edits, and undoing automated actions.
- [Disambiguate or gracefully fall back](https://www.microsoft.com/en-us/haxtoolkit/guideline/scope-services-when-in-doubt/): make uncertainty actionable rather than guessing silently.

### Applied behavior

- Use task flags such as **Check type**, **Check dimensions**, and **Check position**.
- Prefer **Read from plan**, **AI estimate**, **Entered by you**, and **Needs review** over unexplained raw percentages. A calibrated percentage can remain in details.
- New AI output must not overwrite user corrections; present suggestions/diffs.
- “Confirm geometry” is a checkpoint, not a lock; later edits create another revision.
- “Confirm all” must not silently approve unresolved low-confidence items.

## 6. Direct manipulation and progressive disclosure

- [NN/g direct manipulation](https://www.nngroup.com/articles/direct-manipulation/) supports visible objects, immediate feedback, and reversible actions while warning about imprecision and accessibility.
- [NN/g drag-and-drop](https://www.nngroup.com/articles/drag-drop/) requires clear grabbed state, previews, snapping, and non-drag alternatives.
- [NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) supports showing frequent options first and deferring specialized ones.
- [NN/g user control](https://www.nngroup.com/articles/user-control-and-freedom/) supports multiple undo/redo and visible controls, not only shortcuts or gestures.

### Applied behavior

- Limit canvas modes to **Navigate** and **Edit**.
- During drag/resize show original ghost, live dimensions, and a snap explanation; commit on release as one undo transaction.
- Every handle operation has numeric fields, nudge/step controls, or move-then-tap alternatives.
- Default product changes to **This opening only**; bulk application is an explicit reviewed step.
- Inspector order: product family → style/material → exterior/interior colours → glass/grids → hardware → summary/estimate.

## 7. Accessibility and mobile requirements

The design contract uses WCAG 2.2 AA, including Level A criteria.

| Source | Applied requirement |
|---|---|
| [W3C keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) | All editor functionality is keyboard-operable except genuinely path-dependent input |
| [W3C pointer gestures](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html) | Pinch/orbit/swipe actions have single-pointer button alternatives |
| [W3C dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) | Move/resize/orbit have non-drag single-pointer alternatives; keyboard alone does not satisfy this criterion |
| [W3C pointer cancellation](https://www.w3.org/WAI/WCAG21/Understanding/pointer-cancellation.html) | Commit on release with abort/undo |
| [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | Meet 24×24 CSS px AA minimum and its exceptions; use approximately 44–48 px for primary touch targets |
| [W3C reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | Surrounding UI works at 320 CSS px width/high zoom; any two-dimensional scene exception is confined to the scene |
| [W3C focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) | Sticky bars, sheets, and notifications do not completely hide focused controls |
| [Material bottom sheets](https://m3.material.io/components/bottom-sheets/accessibility) | Sheet resizing has button semantics and does not require dragging |
| [WAI modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | Modal sheets manage title, focus, Escape, close, inert background, and focus return correctly |
| [GOV.UK text input](https://design-system.service.gov.uk/components/text-input/) | Persistent labels, units in label/hint, tolerant formatting, and linked hints/errors |
| [web.dev reduced motion](https://web.dev/articles/prefers-reduced-motion) | Disable nonessential camera/panel animation and shimmer in CSS and JavaScript |

A canvas is not a semantic architectural editor. The opening list, scene outline, property editor, camera buttons, and static/source views are first-class synchronized interfaces—not a minimal accessibility fallback.

## 8. Processing, errors, and performance

### Progress

- [NN/g response-time guidance](https://www.nngroup.com/articles/response-times-3-important-limits/) calls for immediate acknowledgement and meaningful feedback for longer waits.
- [NN/g progress indicators](https://www.nngroup.com/articles/progress-indicators/) supports completed steps where percentages are unreliable.
- [NN/g skeleton screens](https://www.nngroup.com/articles/skeleton-screens/) limits skeletons to short structural loading, not uploads/conversions.

**Apply:** “3 of 8 pages checked,” “12 openings detected,” and “Front/rear ready; left/right processing.” Never fabricate smooth percentages or precise countdowns. Keep completed views usable and last valid renders visible.

### Errors

- [GOV.UK error summary](https://design-system.service.gov.uk/components/error-summary/) and [error message](https://design-system.service.gov.uk/components/error-message/) support linked summaries, field-level correction, and retained values.
- [NN/g error guidance](https://www.nngroup.com/articles/error-message-guidelines/) supports plain-language, actionable recovery.

**Apply:** state what failed, what remains saved, what the user can do next, and whether retry is safe. Never clear valid work because a later stage failed.

### Model performance

- [web.dev Core Web Vitals](https://web.dev/articles/vitals): good targets are LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.1 at the 75th percentile, segmented by device.
- [model-viewer loading guidance](https://modelviewer.dev/examples/loading/) documents posters, deferred loading, events, and decoder tradeoffs.
- [web.dev long tasks](https://web.dev/articles/optimize-long-tasks) and [INP](https://web.dev/articles/optimize-inp) support yielding/deferring expensive processing.

**Apply:** application shell and static poster first, reserved viewer dimensions, dynamic renderer import, cached versioned assets, and custom timings for first model frame and viewer-ready. Raw canvas LCP does not measure model readiness. Do not run heavy geometry parsing in input handlers or on the main thread.

## 9. Directions rejected for this product

### Cinematic configurator

Full-screen motion, scrolljacking, auto-orbit, and hidden controls would make a strong demo but weaken repeated editing, accessibility, and mobile performance.

### Professional CAD clone

Dense ribbons, constraint editors, families, worksets, and specialist terminology would overwhelm the primary homeowner.

### Generic AI chat interface

A prompt box cannot replace source evidence, structured correction, exact dimensions, or an opening/product workspace. AI assistance remains contextual and optional.

### Enterprise dashboard aesthetic

Dense cards, KPI charts, and abstract analytics would take attention away from the house and the user’s next action.

### Low-contrast luxury minimalism

Warm editorial restraint is valuable; washed-out micro-labels, icon-only tools, and invisible input boundaries are not.

## 10. Validation plan

Test the chosen direction with first-time homeowners on desktop and a small phone:

1. Repair a cropped/blurred upload and explain the next action.
2. Correct a false positive, add a missed opening, and enter an exact measurement.
3. Change one opening, apply it to a reviewed group, then undo the bulk action.
4. Find the same opening outside and inside and explain a stale-render state.
5. Create Option B, compare it with Option A, and share the intended snapshot.
6. Repeat core corrections using one finger only, keyboard only, and without dragging.

Measure wrong-opening edits, missed AI errors, accidental bulk applications, recovery success, navigation loss, comparison comprehension, and mobile task completion. Revise the design based on observed behavior rather than award-site resemblance.
