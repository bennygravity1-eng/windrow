import { z } from "zod";
import { ApiError } from "@/server/http";

const openingTypeEnum = z.enum([
  "casement",
  "double-hung",
  "slider",
  "fixed",
  "awning",
  "picture",
  "bay",
  "bow",
  "entry",
  "french",
  "patio",
]);

const wallReadSchema = z.object({
  startX: z.number().finite(),
  startY: z.number().finite(),
  endX: z.number().finite(),
  endY: z.number().finite(),
  thicknessMm: z.number().finite().min(50).max(600),
  exterior: z.boolean(),
});

const openingReadSchema = z.object({
  kind: z.enum(["window", "door", "sliding-door"]),
  type: openingTypeEnum,
  centerX: z.number().finite(),
  centerY: z.number().finite(),
  widthMm: z.number().finite().min(300).max(5_000),
  heightMm: z.number().finite().min(300).max(3_000),
  sillHeightMm: z.number().finite().min(0).max(2_400),
  label: z.string().max(80),
});

const outdoorReadSchema = z.object({
  kind: z.enum(["terrace", "porch", "deck"]),
  x: z.number().finite(),
  y: z.number().finite(),
  widthPx: z.number().finite().min(1),
  depthPx: z.number().finite().min(1),
  elevationMm: z.number().finite().min(0).max(12_000),
});

const levelReadSchema = z.object({
  name: z.string().max(80),
  page: z.number().int().min(1).max(30),
  elevationMm: z.number().finite().min(0).max(12_000),
  wallHeightMm: z.number().finite().min(2_000).max(6_000),
  walls: z.array(wallReadSchema).min(1).max(200),
  openings: z.array(openingReadSchema).max(500),
  outdoor: z.array(outdoorReadSchema).max(20),
  overallWidthMm: z.number().finite().min(0).max(100_000),
  overallDepthMm: z.number().finite().min(0).max(100_000),
  mmPerPixel: z.number().finite().min(0).max(500),
  confidence: z.number().finite().min(0).max(1),
});

export const planSourceKindSchema = z.enum([
  "floor-plan",
  "elevations",
  "photos",
  "mixed",
  "unreadable",
]);

export const planReadSchema = z.object({
  title: z.string().max(120),
  summary: z.string().max(600),
  sourceKind: planSourceKindSchema,
  roofStyle: z.enum(["gable", "flat", "none"]),
  levels: z.array(levelReadSchema).max(3),
  confidence: z.number().finite().min(0).max(1),
  notes: z.array(z.string().max(200)).max(12),
});

export type PlanRead = z.infer<typeof planReadSchema>;
export type PlanSourceKind = z.infer<typeof planSourceKindSchema>;
export type PlanLevelRead = z.infer<typeof levelReadSchema>;
export type PlanWallRead = z.infer<typeof wallReadSchema>;
export type PlanOpeningRead = z.infer<typeof openingReadSchema>;
export type PlanOutdoorRead = z.infer<typeof outdoorReadSchema>;

export const PLAN_JSON_SCHEMA = z.toJSONSchema(planReadSchema, { io: "input" }) as Record<string, unknown>;

export const PLAN_SYSTEM_PROMPT = [
  "You are a careful architectural drawing reader for a homeowner design studio.",
  "You turn the visible residential drawings in each uploaded image into a simple, reviewable 3D house draft.",
  "Work only from what is visible in the attached images. Read printed titles, labels, and dimensions carefully, and convert feet and inches to millimetres (1 ft = 304.8 mm, 1 in = 25.4 mm).",
  "When a floor plan is visible, trace its walls and openings faithfully. When only exterior elevations or photographs are visible, build a conservative massing estimate with exterior walls and the visible openings, and label it clearly with low confidence and notes.",
  "Never invent interior rooms, and never present an estimate as if it were measured. Return only the JSON object required by the schema.",
].join(" ");

export function planUserPrompt(input: { filename: string; pages: number[] }): string {
  const pageList = input.pages.length ? input.pages.join(", ") : "1";
  return `Read the attached residential drawing pages from "${input.filename}" (page images ${pageList}).

Each image is a drawing sheet, elevation, or photograph with a labeled blue measurement grid drawn over it. The caption at the top-left states the exact grid range, for example "Grid x 0-1000 · y 0-<max>". Use that exact grid range for every image coordinate in your answer. x increases to the right; y increases downward. Do not use image pixels.

STEP 1 - WHAT EACH PAGE SHOWS
Inspect the ENTIRE sheet before deciding what it shows. A sheet often contains an exterior elevation above the floor plan, two elevations side by side, several floor plans, or a mix of drawings and notes.
- A floor plan is a top-down view with rooms, room names, walls, door swings, stairs, and window markers.
- An exterior elevation is a flat face-on view of the outside of the house with windows, doors, siding, and roof profile.
- An exterior photograph is a real-world view of the outside of the house.
Set sourceKind to "floor-plan" when a floor plan is visible without elevations or photos, "mixed" when floor plans and elevations or photos are both visible, "elevations" when ONLY exterior elevations are visible, "photos" when ONLY exterior photographs are visible, and "unreadable" when no usable residential drawing is visible.
If a floor plan is visible ANYWHERE in the images, you MUST trace it using the FLOOR-PLAN RULES. Never return an elevation-only draft when a floor plan is visible. Use elevations or photos only to confirm roof form, storey heights, and overall dimensions.

FLOOR-PLAN RULES (use whenever a floor plan is visible)
Walls:
- Trace wall CENTERLINES in image grid units, one line per wall. Never trace both faces of a wall and never duplicate a wall.
- Include every exterior and interior wall: room partitions, bathroom walls, closets, hallway walls, and garage walls. Do not return only the outside outline.
- Use long straight runs. Where walls meet, end both at the same shared corner with identical coordinates. If a wall continues straight through a junction, keep it as one line.
- Connect corners exactly and keep the exterior outline closed.
- thicknessMm: 240 for exterior walls, 120 for interior walls when the drawing does not state a thickness. exterior: true only for outside walls.
- Do not include garage doors as walls; they are openings.

Openings on floor plans:
- Include every exterior window, exterior door, patio or sliding door, and garage door. Skip interior doors.
- centerX/centerY must lie exactly on the host wall centerline: on a horizontal wall use the wall's y and the opening's x; on a vertical wall use the wall's x and the opening's y.
- Use the plan's printed sizes when readable. Otherwise: entry door 1000 x 2100, exterior door 900 x 2100, patio door 2400 x 2100, garage door 2700 x 2100, window 1200 x 1200 with a 900 sill.
- kind is window, door, or sliding-door. type is the closest product type: casement, double-hung, slider, fixed, awning, picture, bay, bow, entry, french, or patio. For a garage door use kind "door" and type "entry".
- Label each opening with the room or function, for example "Master bedroom window" or "Front entry".

Dimensions and scale on floor plans:
- overallWidthMm and overallDepthMm are the full outside width and depth of that level in millimetres, read from the printed overall dimension strings. On US sheets convert feet and inches (for example 66'-6" = 20,269 mm). Exclude decks, porches, and open patios. Use 0 only when no dimension is readable.
- mmPerPixel is millimetres per grid unit: overallWidthMm divided by the wall outline width in grid units. Use 0 if it cannot be determined.
- Always put overallWidthMm, overallDepthMm, and mmPerPixel inside each level object, never only at the top level.

ELEVATION / PHOTO FALLBACK (use ONLY when NO floor plan is visible anywhere)
If the images show only exterior elevations or exterior photographs, still build a simple, reviewable massing draft:
- Count the storeys above ground visible in the views (usually 1 or 2). Return one level per storey, ordered ground to top. Do not include basements or crawlspaces unless they contain full-height rooms.
- Determine the storey count from the drawing, not from guesswork: compare the eave or roof height with the door height, count stacked rows of windows, and read floor-level labels such as "2nd FLOOR", "UPPER FLOOR", "SECOND FLOOR", "TOP OF PLATE", or stacked storey markers. A wall clearly taller than one storey, two stacked rows of windows, or any two-storey label means two levels; a single row of windows under a low eave means one level.
- Assume a simple rectangular footprint. Width is the printed overall width of the front or rear elevation; depth is the printed overall width of a side elevation. If only one elevation or photo is shown, estimate depth as about 60% of the width and say so in notes. If printed dimensions are not readable, estimate plausible residential sizes and say so. Set overallWidthMm and overallDepthMm on every level.
- Draw the footprint in its OWN PLAN SPACE, NOT in the image grid coordinates: x runs from 0 to 1000; y runs from 0 to maxY = round(1000 * overallDepthMm / overallWidthMm). Put the four exterior walls on those edges: (0,0)-(1000,0), (1000,0)-(1000,maxY), (1000,maxY)-(0,maxY), (0,maxY)-(0,0). Set thicknessMm 240 and exterior true. Do not add interior walls.
- Map elevations to exterior walls: the front or entry elevation goes on the bottom wall (y = maxY); the right-side elevation on the right wall (x = 1000); the left-side elevation on the left wall (x = 0); the rear elevation on the top wall (y = 0). If only compass directions are given, treat the elevation showing the main entry or garage as the front; otherwise South = front (bottom), East = right, West = left, North = rear (top).
- For each storey, add every clearly visible window, entry door, patio or sliding door, and garage door from the elevations or photos to that storey's matching wall. Measure the opening's centre as a fraction f (0 to 1) of the elevation width from left to right. Then: bottom wall centerX = f * 1000, centerY = maxY; right wall centerX = 1000, centerY = f * maxY; left wall centerX = 0, centerY = f * maxY; top wall centerX = f * 1000, centerY = 0.
- Use printed opening sizes when readable; otherwise typical sizes: entry door 1000 x 2100 (sill 0), exterior door 900 x 2100 (sill 0), garage door 2700 x 2100 (kind "door", type "entry", sill 0), patio door 2400 x 2100 (kind "sliding-door", type "patio", sill 0), window 1200 x 1500 with a 900 sill. Ignore roof vents, shingles, and skylights unless clearly windows. Place only openings that are clearly visible.
- Set mmPerPixel to 0. Set wallHeightMm to 2800 per storey unless printed storey heights are readable. Set elevationMm to 0 for the ground level; upper levels 3000 unless a printed height says otherwise.
- roofStyle: "gable" for a pitched roof, "flat" for a flat roof, "none" if no roof is visible.
- Set confidence between 0.15 and 0.4. The first note must be "No floor plan was visible; walls and openings were estimated from exterior elevations." (use "exterior photographs" instead of "exterior elevations" when the source is photos). Add other assumptions as notes.

LEVELS (all drafts)
- Return one level per storey, ordered from ground to top. Never flatten several storeys into one level.
- Every level needs at least one wall and these exact fields: name, page, elevationMm, wallHeightMm, walls, openings, outdoor, overallWidthMm, overallDepthMm, mmPerPixel, confidence.
- page is the page number from the list above where that storey is shown.
- wallHeightMm is 2800 unless the drawing says otherwise; ground floor elevationMm is 0 and an upper floor is 3000 unless a section or note gives another height.
- outdoor: decks, porches, and terraces drawn as rectangles in image grid units on floor plans; otherwise [].
- If the images contain no usable residential drawing at all, return sourceKind "unreadable", levels [], confidence 0, and explain why in notes. Do not return levels [] when a floor plan, exterior elevation, or exterior photograph is visible.

EXACT JSON FIELD NAMES
- Walls must use startX, startY, endX, endY. Never use x1/y1/x2/y2 or other names.
- Openings must use centerX, centerY, widthMm, heightMm, sillHeightMm, kind, type, label. Never use sillMm.
- Outdoor areas must use kind, x, y, widthPx, depthPx, elevationMm.

OUTPUT FIELDS
- title: a short house name from the plan title, project address, or title block (for example "RNCH-0000" or "2092 Duncan Rd"). Never return a sentence.
- summary: one short sentence describing what was read.
- notes: list assumptions and anything the homeowner should check.
- Before answering, check that: sourceKind is set; levels are ordered bottom to top; every level has walls; every opening lies on a wall centerline; overallWidthMm and overallDepthMm are inside each level. Be conservative and honest. A reviewable draft with honest confidence is better than invented detail.`;
}

function numberValue(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sourceKindValue(value: unknown): PlanSourceKind | null {
  if (typeof value !== "string") return null;
  const normalised = value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/^elevation$/, "elevations")
    .replace(/^photo$/, "photos")
    .replace(/^floorplans?$/, "floor-plan")
    .replace(/^floor-plans$/, "floor-plan")
    .replace(/^floorplan$/, "floor-plan")
    .replace(/^exterior-elevations$/, "elevations")
    .replace(/^exterior-photos$/, "photos")
    .replace(/^exterior-photographs$/, "photos");
  const parsed = planSourceKindSchema.safeParse(normalised);
  return parsed.success ? parsed.data : null;
}

function coercePlanRead(data: unknown): PlanRead {
  const root = recordValue(data);
  const levels = Array.isArray(root.levels) ? root.levels.slice(0, 3) : [];
  const hasWalls = levels.some((item) => {
    const level = recordValue(item);
    return Array.isArray(level.walls) && level.walls.length > 0;
  });
  return {
    title: stringValue(root.title, "Imported house").slice(0, 120),
    summary: stringValue(root.summary).slice(0, 600),
    sourceKind: sourceKindValue(root.sourceKind) ?? (hasWalls ? "floor-plan" : "unreadable"),
    roofStyle: root.roofStyle === "flat" || root.roofStyle === "none" ? root.roofStyle : "gable",
    confidence: clamp(numberValue(root.confidence, 0.4), 0, 1),
    notes: (Array.isArray(root.notes) ? root.notes : [])
      .map((note) => stringValue(note).slice(0, 200))
      .filter(Boolean)
      .slice(0, 12),
    levels: levels.map((item, index) => {
      const level = recordValue(item);
      const walls = (Array.isArray(level.walls) ? level.walls : [])
        .map((wallItem) => {
          const wall = recordValue(wallItem);
          return {
            startX: numberValue(wall.startX ?? wall.x1, Number.NaN),
            startY: numberValue(wall.startY ?? wall.y1, Number.NaN),
            endX: numberValue(wall.endX ?? wall.x2, Number.NaN),
            endY: numberValue(wall.endY ?? wall.y2, Number.NaN),
            thicknessMm: clamp(numberValue(wall.thicknessMm, 200), 50, 600),
            exterior: wall.exterior !== false,
          };
        })
        .filter(
          (wall) =>
            Number.isFinite(wall.startX) &&
            Number.isFinite(wall.startY) &&
            Number.isFinite(wall.endX) &&
            Number.isFinite(wall.endY) &&
            Math.hypot(wall.endX - wall.startX, wall.endY - wall.startY) > 0.5,
        )
        .slice(0, 200);
      const openings = (Array.isArray(level.openings) ? level.openings : [])
        .map((openingItem) => {
          const opening = recordValue(openingItem);
          const kind =
            opening.kind === "door" || opening.kind === "sliding-door" ? opening.kind : "window";
          const type =
            typeof opening.type === "string" && openingTypeEnum.safeParse(opening.type).success
              ? (opening.type as PlanOpeningRead["type"])
              : kind === "window"
                ? "casement"
                : kind === "door"
                  ? "entry"
                  : "patio";
          return {
            kind,
            type,
            centerX: numberValue(opening.centerX, Number.NaN),
            centerY: numberValue(opening.centerY, Number.NaN),
            widthMm: clamp(numberValue(opening.widthMm, 1_200), 300, 5_000),
            heightMm: clamp(numberValue(opening.heightMm, 1_200), 300, 3_000),
            sillHeightMm: clamp(numberValue(opening.sillHeightMm ?? opening.sillMm ?? opening.sill, 900), 0, 2_400),
            label: stringValue(opening.label, "Window").slice(0, 80),
          };
        })
        .filter(
          (opening) => Number.isFinite(opening.centerX) && Number.isFinite(opening.centerY),
        )
        .slice(0, 500) as PlanOpeningRead[];
      const outdoor = (Array.isArray(level.outdoor) ? level.outdoor : [])
        .map((outdoorItem) => {
          const area = recordValue(outdoorItem);
          return {
            kind:
              area.kind === "deck" || area.kind === "porch" ? area.kind : "terrace",
            x: numberValue(area.x, Number.NaN),
            y: numberValue(area.y, Number.NaN),
            widthPx: numberValue(area.widthPx, Number.NaN),
            depthPx: numberValue(area.depthPx, Number.NaN),
            elevationMm: clamp(numberValue(area.elevationMm, 0), 0, 12_000),
          };
        })
        .filter(
          (area) =>
            Number.isFinite(area.x) &&
            Number.isFinite(area.y) &&
            Number.isFinite(area.widthPx) &&
            Number.isFinite(area.depthPx) &&
            area.widthPx > 0 &&
            area.depthPx > 0,
        )
        .slice(0, 20) as PlanOutdoorRead[];
      return {
        name: stringValue(level.name, index === 0 ? "Ground floor" : `Level ${index + 1}`).slice(0, 80),
        page: clamp(Math.round(numberValue(level.page, 1)), 1, 30),
        elevationMm: clamp(numberValue(level.elevationMm, index === 0 ? 0 : 3_000), 0, 12_000),
        wallHeightMm: clamp(numberValue(level.wallHeightMm, 2_800), 2_000, 6_000),
        walls,
        openings,
        outdoor,
        overallWidthMm: clamp(numberValue(level.overallWidthMm, 0), 0, 100_000),
        overallDepthMm: clamp(numberValue(level.overallDepthMm, 0), 0, 100_000),
        mmPerPixel: clamp(numberValue(level.mmPerPixel, 0), 0, 500),
        confidence: clamp(numberValue(level.confidence, 0.4), 0, 1),
      };
    }),
  };
}

export function parsePlanRead(data: unknown): PlanRead {
  const strict = planReadSchema.safeParse(data);
  if (strict.success) return strict.data;

  const coerced = coercePlanRead(data);
  const repaired = planReadSchema.safeParse(coerced);
  if (repaired.success) return repaired.data;

  throw new ApiError(
    502,
    "ai_bad_plan",
    "The plan reader returned a design we could not use. Your file is saved; try again.",
    { issues: repaired.error.issues.slice(0, 12) },
  );
}
