# AI Architect — UX/UI Specification

- **Status:** Design contract for prototypes and implementation
- **Version:** 0.1
- **Date:** 2026-12-13
- **Evidence:** `UX_RESEARCH.md`
- **Visual contracts:** `DESIGN_SYSTEM.md`
- **Acceptance:** `ACCEPTANCE_TESTS.md`

## 1. Experience contract

The interface must help a homeowner answer four questions at any point:

1. What is happening now?
2. What does the system think my house contains?
3. What needs my correction or choice?
4. What changed in the design and preliminary estimate?

### Core interaction rules

- **2D for precision; 3D for spatial confidence.**
- AI proposals are visible and correctable; no silent geometry changes.
- Every canvas action has a field, button, list, or menu alternative.
- One selected opening keeps the same identity and product across all views.
- Undo/redo, autosave, named versions, comparison, and sharing are separate features.
- Mobile retains the complete workflow, not only a viewer.
- Keep the last valid scene/render visible during regeneration and failure.
- The primary action is always explicit and tied to the current stage.

## 2. Information architecture

### 2.1 Global areas

| Area | Purpose |
|---|---|
| Projects | Resume, create, rename, duplicate, archive, and manage projects |
| New project | Choose plans/photos and receive capture guidance |
| Upload | Files/pages, quality feedback, and processing state |
| Review | Sheet/source interpretation, openings, measurements, conflicts, and geometry confirmation |
| Design | Plan, outside, and inside views; products, environment, and local edits |
| Price | Per-opening schedule, total range, assumptions, and pricing version |
| Versions/compare | Named milestones, restore/duplicate, and synchronized comparison |
| Share/export | Immutable snapshot scope, PDF, link creation, expiry, and revocation |

### 2.2 Project navigation

Primary sequence:

```text
Upload → Review → Design → Price
```

- Users may revisit stages without losing work.
- Steps unlock based on actual prerequisites, not a timed wizard.
- **Versions**, **Compare**, and **Share** remain global project actions once meaningful content exists.
- A compact estimate range becomes persistent after enough priced selections exist.
- Let users start as guests. Require passwordless email magic-link sign-in only for long-term saving or sharing; do not place marketing pages or premature signup gates before the first useful result.

### 2.3 Suggested route contract

```text
/projects
/projects/new
/projects/:projectId/uploads
/projects/:projectId/review
/projects/:projectId/design
/projects/:projectId/estimate
/projects/:projectId/versions
/projects/:projectId/compare?left=&right=
/projects/:projectId/share
/share/:token
```

Routes represent shareable UI state, but canonical geometry comes only from scene revisions. Preserve project, view, selected opening, camera, and active version on refresh where privacy rules allow.

## 3. Primary flows

### 3.1 Plan-based flow

```mermaid
flowchart LR
  A[Choose plans] --> B[Upload and quality check]
  B --> C{Usable evidence?}
  C -- Some issues --> D[Replace/exclude/correct sources]
  D --> B
  C -- Yes --> E[Review detections and dimensions]
  E --> F{Conflicts or assumptions?}
  F -- Yes --> G[Correct and acknowledge]
  G --> E
  F -- No --> H[Confirm geometry]
  H --> I[Generate shared model and views]
  I --> J[Choose and configure products]
  J --> K[Review estimate]
  K --> L[Compare, export, share]
```

### 3.2 Photo-based flow

```mermaid
flowchart LR
  A[Choose home photos] --> B[Capture guidance and upload]
  B --> C[Review openings, masks, and scale]
  C --> D[Correct old assembly and edit envelope]
  D --> E[Choose eligible product]
  E --> F[Generate clean plate and product composite]
  F --> G{Visual or geometry issue?}
  G -- Yes --> C
  G -- No --> H[Save version and preliminary estimate]
  H --> I[Export or share same-view result]
```

### 3.3 Product edit flow

```text
Select opening → Inspector → Eligible product/options → Immediate 3D/spec/price update
→ Affected views marked for refresh → Render in background → Validate → Replace stale preview
```

New AI output must never overwrite user corrections or configurations without an explicit suggestion/diff and approval.

## 4. Application shell

### 4.1 Wide desktop

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ Project name · Saved │ Undo Redo │ Account │ Versions │ Price range       │
├───────────────┬──────────────────────────────────────────┬─────────────────┤
│ 1 Upload      │ Plan / Outside / Inside                  │ Selection       │
│ 2 Review      │                                          │ inspector       │
│ 3 Design      │            Main canvas                   │ Product/options │
│ 4 Price       │                                          │ Measurements    │
│ Your home     │                                          │ Price impact    │
└───────────────┴──────────────────────────────────────────┴─────────────────┘
```

- Left region: approximately 264 px, collapsible; contains the four numbered steps and the semantic house schedule for openings and walls.
- Right inspector: approximately 336 px, collapsible; contains the selected opening, wall, or product.
- Each region has a labelled toggle in the workspace bar. Closing one returns its width to the canvas and shows an icon-only 44 × 48 px floating reopen control at that canvas edge (**Your home** or **Details**), readable over both light plans and 3D scenes; the choice persists locally and restores after reload. Floating controls appear at ≥1024 px and are omitted below that width, where the compact **Your home** bar is the schedule entry point. On Upload and Price, the compact **Your home** bar above the document controls the same region: it opens the in-grid schedule at ≥1200 px and the drawer below 1200 px.
- Canvas receives remaining space and never shrinks below its useful minimum without switching layout.
- Persistent top controls: project/save state, undo/redo, account, versions, and compact price range.

**M1 simplicity contract:**

- Show four large steps only: **Upload**, **Review**, **Design**, **Price**.
- Show three views only: **Plan**, **Outside**, **Inside**. The old separate Exterior and 3D views are merged into Outside.
- When upper walls exist, Plan shows one **Floor plan** switch with **Ground** and **Upper**. The upper plan draws over a faint ground-floor ghost; a single-storey home shows no switch.
- Keep one camera bar. Camera preset, reset, **Realistic**, landscape, time, and **Save picture** stay in that bar; landscape and time appear only when Realistic is on.
- Keep one schedule headed **Your home** with **Windows & doors** and **Walls** tabs. The find field is optional and collapsed.
- Group advanced inspector fields into collapsible sections. **Size and position** is open by default; style, price, and removal stay collapsed.
- Do not show a canvas caption in standard mode. Enhanced mode shows only **Real measurements · illustrative lighting**.
- Primary actions and icon controls use 44–48 px targets and plain-language labels.

### 4.2 Medium widths

- At 1024–1199 px the canvas and inspector stay visible; the house schedule becomes a labelled left drawer instead of a permanent column.
- The inspector remains in place at approximately 304 px and can collapse to give the canvas the full width. Its state persists like the wide desktop panels.
- The workspace bar carries the labelled **Your home** and **Details** toggles. On Upload and Price, a compact **Your home** bar opens the same drawer so the four steps stay reachable.
- Inspector can become an overlay drawer without losing the current selection.
- No essential action depends on hover or a permanently visible left rail.

### 4.3 Compact/mobile

```text
┌──────────────────────────────┐
│ Project · Saved · Undo · More│
│ Plan    Outside    Inside    │
│                              │
│         Single canvas        │
│  Your home ⌄    W-07 · …     │
├──────────────────────────────┤
│ Selected opening summary  ↑  │  ← bottom sheet, multiple heights
│ Width / Height / Product     │
│ See inside / Edit            │
└──────────────────────────────┘
```

- One canvas only; tabs are **Plan / Outside / Inside** as applicable.
- Bottom sheet has collapsed, half, and expanded states with a labelled **Resize panel** button as an alternative to dragging.
- The house schedule is a full-height accessible drawer/page opened from the labelled **Your home** control, not a tiny overlay on the model. The four steps live at the top of the same drawer.
- Primary actions remain above the virtual keyboard and safe-area inset.
- Do not show two heavy interactive 3D canvases; comparison uses stills or one shared viewport/toggle.
- Portrait and landscape are supported; neither is required.

## 5. Screen specifications

### SCR-01 — Projects home

**Goal:** resume work and start with the correct input path.

- Primary actions: **Upload architectural plans**, **Upload home photos**.
- Project cards show name, input type, updated time, current stage, one preview, and processing state.
- Provide search/filter only when useful; avoid dashboard KPI clutter.
- Card actions: resume, rename, duplicate, archive, delete with recovery.
- Empty state explains the two input types with good-photo/plan examples and no forced product tour.
- Returning processing projects show actual state, such as “Exterior renders: 2 of 4 ready.”

### SCR-02 — New project and upload

**Goal:** obtain usable source material without technical jargon.

**Current M1 behavior:** choosing files starts storage and plan reading in one sequence. Each file shows **Uploading → Reading the plan with AI → Stored / AI draft ready**, and up to six rendered pages are read automatically. There is no separate **Check uploads** or analyze step. The success card states the number of levels, walls, and openings and routes straight to **Review**; failures keep the files stored and leave the design unchanged. This is a narrower path than the target flow below.

Layout:

1. Input-type choice with visual examples.
2. Capture/upload guidance specific to that choice.
3. Browse, drag/drop, or mobile camera/library selection.
4. File/page thumbnails and per-item state.
5. Contextual primary action: **Check uploads** or **Continue with usable files**.

Requirements:

- Explain full elevations, floor plans, sections/schedules, multiple sides, opening close-ups, and known measurements using simple illustrations.
- Let users rotate, crop, retake, replace, exclude, or select PDF pages before expensive processing.
- Preserve originals; all corrections are derived revisions.
- Show actionable issues: “The right edge is cropped” rather than “Invalid image.”
- One unusable page/photo does not fail the entire project.
- Show supported types/limits before selection and privacy handling beside the upload action.
- Do not request an account solely to display capture guidance. Guests can start; passwordless email magic-link sign-in is required only for long-term saving or sharing.

Mobile: guidance becomes a short expandable panel, not a long page users must read before the camera opens.

### SCR-03 — Processing and recovery

**Goal:** make long work understandable and safely interruptible.

- Use actual states: queued, pages checked, openings detected, geometry validated, model prepared, views rendering.
- Use counts only when real: “3 of 8 pages checked.”
- Unknown duration uses named stages and an indeterminate indicator, never a fabricated percentage/countdown.
- Keep partial results available: “Front and rear ready; left and right processing.”
- Display “You can leave; we’ll save your project” only when durable resume is actually available.
- Offer **Cancel**, **Retry failed stage**, or **Use available results** when technically supported.
- Initial short shell loads may use a static skeleton matching final layout; AI generation uses staged progress instead.
- Announce major milestones/completion/failure in a polite status region without announcing every percentage or animation frame.

Failure card content:

> **Exterior generation stopped**  
> Your geometry and product choices are saved. The previous exterior image is still available.  
> **Retry this view** · **Continue editing**

Technical diagnostics are secondary and excluded from homeowner-facing summaries.

### SCR-04 — Upload/sheet review

**Goal:** confirm the system is looking at the right source regions.

- Thumbnail/page rail with status and restore/exclude actions.
- Main source viewer with pan/zoom/reset and labelled rotation/crop controls.
- Region labels: floor plan, front elevation, schedule, notes, and so on.
- Show rejected/ignored regions with reason and **Restore** rather than disappearing content.
- Side assignment uses plain labels and a correction menu.
- Continue action summarizes remaining source issues; it never silently excludes required evidence.

### SCR-05 — Geometry review

**Goal:** verify every opening and measurement efficiently.

Header example:

> **18 openings detected · 4 need review · 1 upload issue**

Desktop regions:

- Left: search/filter and structured house schedule for openings and walls.
- Center: source plan/elevation/photo, optional linked 3D/projection split.
- Right: selected opening inspector with type, host/location, dimensions, evidence, and corrections.

Opening row contains:

- User label and permanent short display ID.
- Window/door/sliding-door type.
- Dimensions or “Needs measurement.”
- Status icon + text: **Read from plan**, **AI estimate**, **Entered by you**, **Check needed**, **Conflict**.
- Chosen product/estimate after configuration begins.

Required actions:

- Add missing opening.
- Mark **Not a window or door**.
- Change type, room/location, host wall, or side.
- Move/resize detection geometry.
- Edit dimensions and unit.
- Link/unlink duplicate source appearances.
- Approve, edit, dismiss, or undo an AI suggestion.

Review behavior:

- Filters: **Needs review**, **Conflicts**, **Assumptions**, **All**.
- Task flags explain whether type, dimensions, position, identity, or scale needs attention.
- Raw confidence percentages appear only in details if calibrated and explained.
- **Confirm geometry** lists unresolved items and assumptions; it cannot silently approve all low-confidence items.
- Confirmation creates a checkpoint but later edits remain possible.
- An **X-ray/detection** overlay distinguishes inferred geometry from finished appearance.

### SCR-06 — Design workspace

**Goal:** inspect and edit the same design from every supported perspective.

View tabs:

- **Plan:** precision geometry and original evidence.
- **Outside:** interactive canonical exterior, shared exterior render, or original-photo comparison.
- **Inside:** enclosed room/opening interior view where evidence supports it.

Selection contract:

- Selecting `W-07` anywhere highlights it in plan, outside, inside, and price.
- Selecting a wall clears opening selection; selecting an opening clears wall selection.
- Show a room name plus short ID (for example **Living room · W-01**) for openings and `Wall 3` for walls.
- Inspector offers **View on plan**, **View interior**, and **Focus in 3D** where available.
- Exterior/interior products remain identical except explicitly supported finish differences.
- Source/photo comparison offers original/proposed or original/detection views with the same crop.

Manual geometry editing (M1):

- The plan is the precision correction surface. Walls are keyboard-focusable buttons; selecting one shows its endpoints and summary card.
- Dragging a selected wall endpoint snaps to 100 mm. Numeric inspector fields are the complete non-gesture alternative.
- The wall inspector exposes Length, Direction, Start X, Start Y, Height, and Thickness. Changing start translates the wall; length and direction move its end.
- The house schedule separates **Windows & doors** and **Walls**. Wall rows show length, thickness, and hosted-opening count. A compact find field is available but closed by default.
- Add opening chooses a host wall and kind; add wall is available in the Walls tab and in the plan, using the labels **Add a window or door**, **Add a wall**, and **Add to home**.
- Advanced inspector fields sit in collapsible sections. **Size and position** is open by default; **Style and price** and removal stay collapsed until needed.
- Openings support add, host-wall move, position/width/height/sill edits, type reclassification, and delete. Direct pointer dragging of openings is not part of M1.
- Invalid edits keep the last committed value and show a persistent geometry alert in the inspector and plan. They do not clear selection or history.
- Wall deletion uses inline confirmation and removes hosted openings in the same revision; undo restores both.
- An empty plan keeps the Add wall action visible and explains that walls are needed before placing openings.

Rendering controls:

- Default **Accurate / geometry-locked**.
- Optional **AI-enhanced concept** with concise illustrative disclaimer.
- Environment controls affect shared scene settings and clearly mark dependent views stale.
- Camera preset select: **Perspective**, **Front**, **Back**, **Left side**, **Right side**, and the selected room/opening, plus a reset icon.
- M1 **Save picture** opens the **Render view** preview. It captures the current camera pose and the same canonical house/site geometry; it must not open a separate staged scene. The modal shows plain-language stages, the high-resolution PNG at its intrinsic aspect, **Download picture**, retry, and close, and keeps editing available. Its meta line reads **Your layout is unchanged · lighting and planting illustrative**.
- The same dialog offers **Make it look real** for one illustrative camera-style photo. It shows progress, the generated JPEG in place, a **Rendered view / Realistic photo** switch, **Download photo**, **Make another**, and **Save original render**, with a meta line that says the camera and layout are unchanged and the realism is AI-added. A failure keeps the rendered PNG visible with a plain **Try again**. It writes no revision and never changes the canonical layout.
- M1 **Realistic** is a visible pressed-state toggle in the 3D camera controls for outside and inside views. It applies the enhanced sky, sunlight, soft shadows, environment lighting, procedural materials, and site planting in place, preserves the current camera pose, persists the preference locally, and changes no geometry, products, or placement. When on, the canvas labels the view **Real measurements · illustrative lighting**. Standard mode has no canvas caption.
- Realistic exposes two additional selects: landscape (**Courtyard**, **Woodland**, **Meadow**, **Minimal**) and time (**Morning**, **Midday**, **Golden hour**, **Night**). With Realistic off, show no trees, shrubs, hedges, beds, rocks, meadow tufts, path lamps, or sconces; keep only the entry walkway and neutral ground. Persist the environment locally with the quality preference.
- Windows read as clear glazing in both directions: the lit room is visible from outside views and the shared site from inside views. Keep tint and reflection subtle and never place an opaque or dark backing panel behind the glass.

### SCR-07 — Product inspector

**Goal:** configure eligible products without understanding SKU structures.

Inspector order:

1. Product family/type and recognizable thumbnails.
2. Style/material and named swatches.
3. Exterior and interior colours/finishes.
4. Glass and grids.
5. Hardware/handing and product-specific options.
6. Configuration summary and preliminary estimate.

Behavior:

- Show only eligible choices by default; provide **Show unavailable with reasons** for learning.
- Display constraints before input and explain conflicts instead of silently removing previous options.
- If none are eligible, explain what must change.
- Default scope is **This opening only**.
- Provide before/after preview and **Reset to previous product**.
- Update 3D, specification, and estimate immediately; expensive renders are marked **Preview needs refresh**.
- Preserve the last good render while a replacement processes and prevent stale async results from replacing newer edits.

**Apply to…** flow:

> Apply to **6 double-hung windows** on Front and Left sides  
> 2 openings with manual overrides excluded

Show affected IDs, override handling, ineligible/skipped openings, and price delta. Commit as one undoable transaction.

### SCR-08 — Interior view

**Goal:** verify the selected product from inside.

- Room/opening camera presets and a direct **View exterior** action.
- Show interior frame/casing/grids/hardware and exterior finish separately when relevant.
- Use the same environment revision and opening/product configuration as outside.
- Keep product editing in the same inspector/bottom sheet; do not create a separate interior catalog.
- If real interior evidence is unavailable, request capture/model data or label an inferred concept. Never call it the actual room.

### SCR-09 — Price (estimate)

**Goal:** understand price composition and uncertainty.

- Compact persistent range links to the full estimate.
- Opening table/list: label, type, dimensions/source, product, options, low/high range, and unpriced state.
- Total range, currency, pricing-data version, and any enabled components separated.
- Preliminary/non-binding disclaimer appears beside every total and export.
- Assumptions and exclusions are adjacent, with technical detail progressively disclosed.
- Filters show manual overrides, unpriced items, and changes from a compared version.
- No purchase/cart language or falsely precise single price.

Mobile keeps a sticky range and **Review estimate** action without obscuring focused fields.

### SCR-10 — Versions and comparison

Distinguish:

- **Undo/redo:** immediate action recovery.
- **Autosave:** crash/resume protection.
- **Named version:** intentional milestone or alternative.
- **Duplicate:** explore another direction.
- **Compare:** evaluate two versions.
- **Share snapshot:** freeze exactly what a recipient should see.

Version actions:

- Suggested names: **Original**, **Option A – black frames**, **Option B – lower estimate**.
- Preview old versions without changing current work.
- Restore by creating a new current version; never delete later history.
- Duplicate as **Option C**.

Comparison:

- Identical camera, crop, lighting/environment, and opening selection.
- Side-by-side on desktop; before/after toggle or slider on mobile.
- Structured differences: openings, dimensions, products, options, and estimate delta.
- No dual heavy mobile 3D canvases.

### SCR-11 — Share and PDF

**Goal:** share the intended immutable result with controlled disclosure.

- Default: view-only immutable version containing chosen renders, opening schedule, product specification, assumptions, and estimate.
- Show included/excluded content before link creation.
- Original plans/photos are excluded unless explicitly included.
- Support expiry, revocation, and clear current status.
- Generate PDF from the same version and show asynchronous export progress.
- If live collaboration is added, label it separately as **Always current**.
- Shared pages are readable on mobile and do not expose editing endpoints or unrelated project data.

### SCR-12 — Fallback and unsupported states

- WebGL unavailable: source/2D editor, house schedule, product fields, static renders, and estimate remain usable.
- Model download failure: preserve poster/static view and provide retry plus non-3D editing.
- WASM failure: fall back to server/native geometry or reference adapter without losing revisions.
- Unsupported interior/capture: explain what additional input is required.
- Offline: preserve local edits where supported, show connection state, and reconcile safely after reconnect.
- Low resource mode: lower model/effect quality while retaining full editing and accessible controls.

## 6. Direct-manipulation control contract

| Task | Desktop | Touch | Required equivalent |
|---|---|---|---|
| Select opening | Click canvas/list | Tap canvas/list | Semantic house schedule and previous/next buttons |
| Select wall / move endpoint | Click wall, drag endpoint, or fields | Tap wall, drag enlarged endpoint, or fields | House schedule plus start/length/direction fields |
| Zoom | Wheel/trackpad or +/− | Pinch or +/− | Visible zoom buttons and reset |
| Pan/orbit | Drag empty canvas in Navigate | Background drag | Pan/rotate buttons and named views |
| Move opening | Drag in Edit or numeric fields | Drag in Edit | **Move**, then tap destination; offsets/nudge buttons |
| Resize | Handles or dimensions | Enlarged handles | Width/height fields and increment/decrement |
| Change view | Tabs/camera menu | Same tabs/menu | Native buttons/list |
| Undo/redo | Toolbar and standard shortcuts | Visible toolbar/more menu | Visible controls |
| Interior/exterior | Inspector action | Bottom-sheet action | House-schedule action |

During drag/resize:

- Show grabbed state, original-position ghost, preview, live values, and restrained snap explanation.
- Commit on release as one undo transaction.
- Escape or a documented cancel action restores the original.
- Never start an expensive regeneration for every pointer event; give immediate local feedback and debounce/explicitly submit dependent work.

## 7. Accessibility contract

### 7.1 Semantic alternative to canvas

The DOM house schedule/scene outline and inspector are first-class interfaces sharing application state. Provide:

- Model description and current selection summary.
- Rooms/walls/openings, dimensions, materials, and relationships in structured text.
- Native controls for select, add, edit, nudge, resize, delete, rotate, zoom, reset, and named cameras.
- Static/source views where these communicate more effectively than camera manipulation.
- A concise textual summary of consequential changes.

### 7.2 Keyboard and focus

- All operations are keyboard-operable except genuinely path-dependent input.
- Tab exits the viewer; arrow handling is scoped to the focused component.
- Single-letter shortcuts are disabled by default outside the relevant focused component or require a modifier.
- Dialogs/sheets manage focus, Escape, visible close, and focus return.
- Sticky bars and sheets never completely obscure focused controls; use reflow/scroll-padding as necessary.

### 7.3 Visual and status accessibility

- Normal text contrast ≥4.5:1; large text and meaningful non-text information ≥3:1.
- Selection, confidence, errors, and product status use icon/shape/text in addition to colour.
- Support 200% text resizing and 320 CSS px reflow; only the scene itself may require two-dimensional navigation.
- Primary touch targets target 44–48 CSS px and never fall below applicable WCAG minimums/exceptions.
- Status updates use polite announcements without frame-by-frame speech.
- Reduced motion disables auto-rotate, decorative camera travel, parallax, shimmer, and nonessential panel animation.

## 8. UX writing system

### Voice

Calm, specific, honest, and action-oriented. Explain consequences before technical detail. Never use fear, fabricated certainty, or “AI magic.”

| Use | Avoid |
|---|---|
| Check uploads | Analyze now / AI magic |
| 4 openings need review | Confidence insufficient |
| Read from plan | Verified by AI |
| AI estimate | Exact measurement |
| Entered by you | Manual override |
| Preview needs refresh | Outdated error |
| Preliminary estimate range | Your exact price |
| Apply to these 6 windows | Batch processing |
| View on plan / View interior | Inspect object |
| No verified scale in this photo | Low confidence |

### Measurement text

- Persistent labels: **Width**, **Height**, **Sill height**.
- Unit in label/hint and a suffix as supplementary information.
- Example: “Width, inches · 60 in (1,524 mm) · AI estimate.”
- Show allowed range/precision before submission; never silently clamp.
- Preserve invalid/valid entered values after errors and link summary errors to fields.

### Assumptions and uncertainty

Use specific language:

> “No verified scale is available in this photo. Product placement is illustrative until you enter one known measurement.”

> “Roof shape was assumed because no section was uploaded. Review this assumption before final rendering.”

## 9. Loading, empty, stale, and error-state matrix

| State | Required presentation |
|---|---|
| First upload | Input guidance, examples, browse/camera actions |
| Empty opening list | Add opening manually and guidance on supported input |
| Short shell load | Static correctly sized shell/poster; no flashing skeleton |
| Long processing | Real stages/counts, leave/resume, cancellation where supported |
| Partial success | Ready content first, scoped errors and retry |
| Stale render | Last valid image plus “Preview needs refresh” and affected reason |
| No eligible product | Explanation and what must change |
| No verified scale | Approximation label and calibration action |
| Offline/reconnect | Saved-state explanation and safe retry/reconciliation |
| WebGL/WASM failure | Static/source/DOM editor and alternate render path |
| Permission/share revoked | Clear access state without leaking project metadata |

Toasts are reserved for noncritical confirmation. Persistent errors, stale states, and required decisions remain inline until resolved.

## 10. Performance and instrumentation

- Render the shell/static poster before initializing heavy 3D code.
- Reserve viewer dimensions immediately to avoid layout shift.
- Dynamically import renderer/model code and avoid preloading a large house by default.
- Use progressive assets and a visible lower-quality option on constrained devices.
- Track Core Web Vitals at the 75th percentile plus custom metrics:
  - Model request start/end.
  - First model frame.
  - Viewer ready for editing.
  - Selection/inspector latency.
  - WebGL context loss/reload success.
  - Time from job event to visible status.
- Yield expensive work off the main thread and coalesce high-frequency canvas updates.

Privacy-safe events may record stage, duration, input class, device class, error code, and anonymous task outcome. Do not record source imagery, raw dimensions, exact project address, prompt text, or confidential metadata.

## 11. Usability validation

Use first-time homeowners on desktop and a small phone for these tasks:

1. Repair a cropped/blurred upload and explain the next action.
2. Correct a false positive, add a missed opening, and enter an exact measurement.
3. Change one opening, apply it to a reviewed group, then undo the bulk action.
4. Find the same opening outside/inside and explain a stale-render state.
5. Create Option B, compare it with Option A, and share the intended snapshot.
6. Repeat core corrections using one finger only, keyboard only, and without dragging.

Record task completion, wrong-opening edits, missed AI errors, accidental bulk actions, navigation loss, recovery success, comparison comprehension, and whether users understand estimate/AI disclaimers. Use findings to revise the interface before visual polish is finalized.
