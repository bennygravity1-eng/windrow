# AI Architect — Design System

- **Status:** Visual/component contract for design and implementation
- **Version:** 0.1
- **Date:** 2026-12-13
- **Direction rationale:** `UX_RESEARCH.md`
- **Interaction contracts:** `UX_UI_SPEC.md`

## 1. Design direction — Quiet Architectural Instrument

The interface combines architectural editorial restraint with the precision of a measuring instrument. Warm neutral surfaces and generous presentation imagery establish trust; compact, clearly labelled controls make repeated correction efficient.

### Attributes

- Calm, precise, tactile, honest, spacious where presenting, dense where editing.
- Architectural rather than futuristic.
- Premium through typography, imagery, and restraint—not gradients, glow, or cinematic motion.
- Richness belongs to the house/render; the UI provides stable structure.

### Avoid

- Neon AI gradients, glassmorphism-heavy panels, and chat-first UI.
- Auto-rotating houses, scrolljacking, preloaders, parallax workspaces, and mystery navigation.
- Professional-CAD ribbons and dense nested property palettes.
- Low-contrast micro-labels, unlabeled icon-only controls, and decorative cards for every group.
- Dashboard KPI charts unrelated to the homeowner’s next action.

## 2. Brand and typography

### Wordmark

Use a simple text wordmark: **AI Architect**. Do not place a generated house icon beside every heading. The product’s own model is the primary visual identifier.

### Font families

| Role | Family | Usage |
|---|---|---|
| UI sans | **Inter**, self-hosted variable where practical | Controls, body, navigation, dimensions, tables, forms, status |
| Editorial serif | **Source Serif 4**, self-hosted | Welcome/onboarding titles, render/report headings, selected empty states |
| Numeric/code | System monospace stack | Full UUIDs, technical diagnostics, optional dimension readouts |

Use Inter for every interactive control. Source Serif 4 never appears in dense inspectors, opening tables, or button labels. System fallbacks must preserve layout without requiring the font download.

### Type scale

| Token | Size/line height | Usage |
|---|---|---|
| `display` | 40/44, serif | Project welcome or report cover only |
| `title-lg` | 32/38, serif or semibold sans | Onboarding/render presentation |
| `title` | 24/30, semibold sans | Screen titles |
| `heading` | 18/24, semibold sans | Inspector sections, dialogs |
| `body-lg` | 16/24, regular sans | Primary reading and important instructions |
| `body` | 14/20, regular sans | Default workspace text |
| `label` | 13/18, medium sans | Field labels and compact controls |
| `caption` | 12/16, regular/medium sans | Metadata, provenance, secondary IDs |

Do not use text below 12 px. Numeric values use tabular figures in dimensions, prices, and schedules to prevent horizontal jitter.

## 3. Colour system

### Core tokens

```css
:root {
  --bg-canvas: #F6F5F1;
  --bg-surface: #FFFFFF;
  --bg-muted: #ECEFEA;
  --text-primary: #17211F;
  --text-secondary: #52605B;

  --accent-primary: #0F6257;
  --accent-hover: #0A4B43;
  --accent-on-primary: #FFFFFF;

  --border-subtle: #D5DAD5;
  --border-strong: #78857F;

  --info: #245E8A;
  --info-bg: #EAF3FA;
  --warning: #7A4300;
  --warning-bg: #FFF4DB;
  --error: #A12B2B;
  --error-bg: #FFF0F0;
  --success: #26734D;
  --success-bg: #EDF7F0;
}
```

`border-subtle` is decorative grouping only. Inputs, measurement handles, selected boundaries, and other information required to identify controls use `border-strong` or another tested ≥3:1 treatment.

### Verified contrast pairs

Computed with the WCAG relative-luminance formula on 2026-12-10:

| Pair | Ratio |
|---|---:|
| Primary text on canvas | 15.11:1 |
| Primary text on surface | 16.49:1 |
| Secondary text on canvas | 6.05:1 |
| Secondary text on surface | 6.60:1 |
| White on primary accent | 7.23:1 |
| White on accent hover | 10.00:1 |
| Strong border on surface | 3.85:1 |
| Focus accent on canvas | 6.63:1 |
| Info text on info background | 6.14:1 |
| Warning text on warning background | 7.31:1 |
| Error text on error background | 6.55:1 |
| Success text on success background | 5.26:1 |

Retest actual component combinations, including hover, disabled-adjacent text, canvas overlays, and any future palette change. Do not infer contrast from these pairs for untested combinations.

### Semantic colour usage

| Meaning | Treatment |
|---|---|
| Selected opening | Primary accent outline + selected icon + `W-07` text label |
| Read from plan | Info icon + text; never blue alone |
| AI estimate | Neutral/amber estimate icon + text |
| Needs review | Warning icon + explicit task label |
| Conflict/error | Error icon + plain-language issue and next action |
| User-entered | Person/edit icon + **Entered by you** |
| Ready/success | Success icon + text; no indefinite green glow |
| Stale render | Warning/refresh icon + **Preview needs refresh** |

On complex renders, use a solid backing or dual-contrast outline rather than assuming one colour remains visible.

## 4. Space, shape, and elevation

### Spacing scale

Use a 4 px base: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`.

- Dense opening rows: 8–12 px internal vertical spacing.
- Inspector groups: 16–24 px separation.
- Screen regions: 24–32 px desktop, 16 px compact.
- Presentation/empty states: 32–64 px, not inside dense editing.

### Radius

| Token | Value | Usage |
|---|---:|---|
| `radius-sm` | 6 px | Badges, small swatches |
| `radius-control` | 10 px | Buttons, inputs, segmented controls |
| `radius-card` | 16 px | Product cards, upload/review groups |
| `radius-sheet` | 20 px | Dialogs and mobile bottom-sheet top corners |

Avoid excessive pill shapes; reserve them for compact filters/status badges, not every container.

### Borders and elevation

- Use 1 px subtle borders for ordinary grouping.
- Use strong borders for interactive boundaries and meaningful canvas geometry.
- Shadows belong to overlays, sticky bars, dragged objects, and elevated sheets—not every card.
- Keep sticky-region shadows restrained so the canvas remains visually dominant.

## 5. Layout and responsive grid

Breakpoints follow available content width, not device names:

| Range | Layout |
|---|---|
| `≥1200 px` | Left opening/views region + canvas + right inspector; both side regions collapse independently |
| `1024–1199 px` | Canvas + inspector; house schedule becomes labelled drawer |
| `<1024 px` | Single canvas + bottom sheet + full-screen list/drawers |

Rules:

- Desktop top bar: 64 px target; compact top bar: 56 px target.
- Column geometry at `≥1200 px`: 264 px left region, 336 px inspector. At `1024–1199 px`: 304 px inspector and an overlay schedule drawer.
- Each side region has a labelled bar toggle and an icon-only 44 × 48 px floating reopen control at the canvas edge (labelled **Your home** or **Details** for assistive tech and hover). The control uses a solid near-white surface, strong border, accent icon, and shadow so it stays legible over plan, interior, landscape, and document backgrounds. It appears at ≥1024 px whenever its region is closed and is hidden on narrower mobile layouts, where the compact **Your home** bar provides access. The persisted preference restores after reload; a closed region takes no grid width.
- Left region: 232–264 px; inspector: 320–368 px on wide screens.
- Mobile page padding: 16 px; safe-area insets included.
- At high zoom, sticky panels become static/reflowing content when needed to prevent obscured focus.
- Only the 2D/3D scene may require two-dimensional navigation; all surrounding forms and status content reflow to 320 CSS px.

## 6. Iconography and imagery

### Icons

- Use one consistent outline set, such as Lucide, with approximately 1.75 px stroke.
- Default interactive icons: 18–20 px inside a 40–48 px hit area.
- Unfamiliar icons always have visible text labels or an accessible name plus persistent tooltip/help.
- Selection, warning, error, and provenance icons must be accompanied by text, not colour alone.

### Product imagery

- Use consistent 4:3 product thumbnails on a neutral background.
- Show actual geometry/grids/hardware rather than generic category photos where possible.
- Swatches have names and selected checkmarks.
- Use homeowner-recognizable examples for window/door types.

### Architectural imagery

- Exterior/interior renders occupy stable media frames with persistent thumbnails.
- Avoid decorative crops that hide opening edges or frame details.
- Original/proposed comparisons use identical camera, crop, and environment.
- Overlays never place small text directly on busy imagery without a solid backing.

## 7. Component contracts

Every interactive component requires default, hover, focus-visible, pressed/selected, disabled, loading, error, and stale states where applicable. Disabled controls remain legible and explain why when the reason is not obvious.

### 7.1 Buttons

Variants:

- **Primary:** accent background, white label; one per decision region.
- **Secondary:** surface background, strong border, primary text.
- **Ghost:** transparent, labelled icon/text; for repeated canvas tools.
- **Danger:** reserved for deletion/destructive actions with recovery/confirmation.
- **Text:** inline navigation such as **View on plan**.

Sizing:

- Desktop standard height: 40 px.
- Compact/touch standard height: 44–48 px.
- Icon buttons retain at least equivalent interactive area even when the visible icon is smaller.
- Focus: 2 px accent outline plus 2 px offset and, where needed, a contrasting outer ring.

Do not use disabled primary buttons without a nearby explanation of the missing prerequisite.

### 7.2 Inputs and dimensions

- Persistent visible label above the field.
- Standard height: 44–48 px on touch.
- Strong input boundary and visible focus ring.
- Unit in label/hint and optional suffix; suffix is not the only unit indication.
- Group width/height/sill with `fieldset` and `legend`.
- Use tolerant decimal input and `inputmode="decimal"` where appropriate rather than relying on browser number spinners.
- Pair direct manipulation with exact fields and increment/decrement buttons.
- Hints and errors connect through `aria-describedby`.
- Show allowed range and precision before submission; never silently clamp or reformat without explanation.
- After a failed submit, show a linked error summary and preserve all values.
- For failed scene edits, restore the committed value and show a persistent geometry alert; do not leave an invalid value in the field.

Example:

```text
Width, inches
[ 60                         in ]
60 in = 1,524 mm · AI estimate
Must be between 18 and 96 in.
```

### 7.3 Opening and wall list rows

The house schedule uses two tabs: **Openings** and **Walls**. The active tab is visually and programmatically selected, and each tab preserves its own search/filter context where present.

Opening content order:

1. Selection control and opening label.
2. Type and short display ID.
3. Dimensions or missing-measurement state.
4. Provenance/status icon + text.
5. Product/price summary after configuration.

Wall content order:

1. Wall number and selection control.
2. Length and thickness in the current unit.
3. Hosted-opening count.
4. Selected state that also renders the wall handles in the plan.

Rows use a full-row hit area, visible selected border/icon, and a separate labelled menu for actions. Long labels truncate visually without losing the accessible full label; IDs and dimensions do not truncate.

Add flows stay in context: **Add wall** lives in the Walls tab and plan; **Add opening** asks for a host wall and opening kind. Destructive actions use inline confirmation with a named target and a Cancel action, never an unexplained browser dialog.

### 7.4 Status badges

- Use icon + concise text.
- Shapes distinguish state in addition to colour.
- Common labels: **Read from plan**, **AI estimate**, **Entered by you**, **Check needed**, **Conflict**, **Preview needs refresh**.
- Raw percentages are confined to calibrated detail views, never used as decorative confidence meters.

### 7.5 Upload dropzone

- Use a visible strong boundary, upload icon, direct **Choose files** button, and supported-file summary.
- Drag/drop is optional; browse/camera is always available.
- Good/bad examples use clear captions, not red/green imagery alone.
- Per-file status appears below in a structured list with replace/exclude/retry actions.

### 7.6 Job/progress module

- Ordered stages with completed/current/pending/failed text and icons.
- Real counts where known; indeterminate stage indicator where unknown.
- Current stage remains visible in the shell even when a details drawer is closed.
- Provide cancel/retry/leave-resume actions according to actual worker support.
- No skeleton shimmer, fake percentage, or cinematic generation scene.

### 7.7 Product cards

- 4:3 product image, product name, short style summary, and starting range if pricing rules permit.
- Selected state uses strong border + check icon + **Selected** text.
- Unavailable state explains the rule and is not merely dimmed.
- Filters use homeowner attributes: type, style, colour, glass, grids, price range.
- Keep the current product visible when filters would otherwise hide it.

### 7.8 Price-range component

- Label **Preliminary range** with low–high values and currency.
- Compact form links to the detailed estimate.
- Unpriced/custom items show **Price unavailable**, not zero.
- Detailed view includes per-opening contributions, total, assumptions, pricing version, and non-binding disclaimer.
- Mobile range bar must not hide focused fields or the virtual keyboard.

### 7.9 Dialogs, drawers, and bottom sheets

- Use dialogs only for focused decisions, not every inspector.
- Modal: accessible title, focus inside, background inert, Tab contained, Escape/close, and focus return.
- Non-modal: no focus trap or false `aria-modal`.
- Mobile bottom sheet: collapsed/half/expanded heights with a visible **Resize panel** button and 44–48 px handle target.
- Inspector fields group into collapsible **EditSection** rows. **Size and position** is open by default; style, price, and removal stay collapsed until the person opens them.
- If expanded sheet becomes modal, implement the full modal contract; otherwise keep background interaction and focus behavior consistent.

### 7.10 Gallery and comparison

- Persistent previous/next buttons and thumbnails; drag is optional.
- Desktop comparison: side-by-side stable frames.
- Mobile comparison: before/after toggle or accessible slider with labelled previous/next alternative.
- Include a structured difference list rather than relying on visual differences alone.

## 8. Canvas and 3D visual language

### Canvas backgrounds

- Technical plan/source: surface white or canvas neutral, preserving original legibility.
- 3D: softly lit neutral environment, not a dark gaming viewport by default.
- Render previews: media-first with stable controls in backed regions. Display a still at its intrinsic aspect inside a neutral framed stage; do not add black letterbox bars.
- Current-view render dialog: preserve the live framing and shared geometry, progress with plain-language stage copy, and keep **Download picture**, retry, and close actions visible.
- Realistic photo step: a quiet green-tinted prompt row under the still with one primary **Make it look real** action, a pill **Rendered view / Realistic photo** switch once a photo exists, and explicit **Download photo** / **Save original render** actions. The photo stays in the same framed stage at its intrinsic aspect; progress and errors use plain words, never a spinner-only or blank state.

### Selection and handles

- Selected opening: accent outline + label + check/selection icon.
- Hover/focus preview: secondary strong outline; never the only way to discover an opening.
- Measurement handles: enlarged invisible hit area around a smaller visible shape.
- Original-position ghost: strong dashed outline with accessible textual explanation.
- Conflict/error: icon/pattern + label, not red outline alone.
- Dual-contrast outline over detailed renders where necessary.

### Detection/x-ray layer

Use an optional overlay for detected/proposed geometry, confidence flags, and source matches. The finished render and detection layer never share identical visual treatment, preventing users from mistaking inference for verified appearance.

### Camera controls

- Visible zoom +/−, reset, rotate/pan controls, named views, and a **Realistic** lighting/materials toggle.
- The **Realistic** toggle uses `aria-pressed`; its active state uses a warm sun tint distinct from the accent-filled view preset, and it remains a 42–44 px control inside the shared camera-control surface on desktop and mobile.
- Enabling **Realistic** preserves the current camera and labels the canvas **Real measurements · illustrative lighting**; it does not imply approval of new geometry. Standard mode shows no canvas caption.
- Optional auto-rotate is off by default and always has pause/stop.
- Camera transitions are short and direct; reduced motion makes them immediate.
- Focus in the viewer does not trap Tab or browser shortcuts.

## 9. Motion system

| Token | Duration | Usage |
|---|---:|---|
| `motion-fast` | 120 ms | Hover/pressed feedback |
| `motion-base` | 180 ms | Tabs, selection, small state transitions |
| `motion-panel` | 240 ms | Drawer/sheet entry-exit |
| Maximum ordinary | 300 ms | No repeated-task transition should exceed this without user value |

- Use ease-out for entry and ease-in for exit.
- Motion explains spatial/state continuity; it does not advertise AI processing.
- No scrolljacking, parallax editing, automatic walkthrough, or long camera travel.
- `prefers-reduced-motion` disables nonessential CSS and JavaScript motion, including shimmer and auto-rotate, and responds if the preference changes while open.
- Reduced motion preserves all textual status and functionality.

## 10. Accessibility styling requirements

- Maintain the verified text/non-text contrast contracts on actual states.
- Every keyboard-operable control has a visible focus indicator.
- Focused elements are not completely hidden by sticky bars, sheets, or notifications.
- Primary touch controls target 44–48 CSS px and meet applicable WCAG minimums.
- Do not use colour, hover, drag, multipoint gesture, or animation as the only way to understand or complete an action.
- Support 200% text resizing, 320 CSS px reflow, both orientations, and an open virtual keyboard.
- Announce major job state/save/render updates without moving focus or announcing every frame.
- Test long translated labels even if localization is not in the initial scope.

## 11. Editorial report and PDF style

- Source Serif 4 for project/report title; Inter for schedule, products, measurements, and prices.
- Warm off-white page background where appropriate, with print-safe white/high-contrast alternatives.
- Cover: project name, version, date, hero exterior, preliminary-estimate label.
- Subsequent pages: exterior/interior gallery, opening schedule, product configuration, assumptions, estimate, and disclaimers.
- Use real table headers and readable print sizes; never shrink an entire desktop UI screenshot onto PDF pages.
- Shared/PDF output identifies the immutable scene/design version and excludes private source content unless explicitly included.

## 12. Design handoff and QA

### Required design frames

For both wide desktop and compact mobile:

- Projects and new-project guidance.
- Upload with per-file success/error states.
- Processing partial/failure states.
- Sheet review and geometry review.
- Design workspace with selected opening.
- Product inspector with eligible/unavailable/stale states.
- Interior view and environment controls.
- Estimate with priced/unpriced items and assumptions.
- Versions/compare/share.
- WebGL/offline/low-resource fallbacks.

Include long labels, large measurements, zero/one/many openings, and 200% text-zoom variants for critical screens.

### Visual regression matrix

- Wide, medium, compact, and 320 CSS px reflow.
- Keyboard focus and high-zoom behavior.
- Reduced motion and both orientations.
- Loading, empty, partial, stale, error, and no-eligible-product states.
- Long labels, large values, and mobile virtual keyboard open.
- Source/detection/render overlays on both bright and detailed imagery.

### Implementation acceptance

The design is not accepted from screenshots alone. It is accepted through the interaction, accessibility, device, and recovery checks in `ACCEPTANCE_TESTS.md`, with homeowner usability evidence from `UX_UI_SPEC.md`.
