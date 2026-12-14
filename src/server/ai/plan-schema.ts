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

export const planReadSchema = z.object({
  title: z.string().max(120),
  summary: z.string().max(600),
  roofStyle: z.enum(["gable", "flat", "none"]),
  levels: z.array(levelReadSchema).max(3),
  confidence: z.number().finite().min(0).max(1),
  notes: z.array(z.string().max(200)).max(12),
});

export type PlanRead = z.infer<typeof planReadSchema>;
export type PlanLevelRead = z.infer<typeof levelReadSchema>;
export type PlanWallRead = z.infer<typeof wallReadSchema>;
export type PlanOpeningRead = z.infer<typeof openingReadSchema>;
export type PlanOutdoorRead = z.infer<typeof outdoorReadSchema>;

export const PLAN_JSON_SCHEMA = z.toJSONSchema(planReadSchema, { io: "input" }) as Record<string, unknown>;

export const PLAN_SYSTEM_PROMPT = [
  "You are a careful architectural plan reader for a homeowner design studio.",
  "Convert visible residential floor plans into a simple, buildable wall model.",
  "Work only from the attached images. Never invent rooms, walls, or dimensions.",
  "Return only the JSON object required by the schema.",
].join(" ");

export function planUserPrompt(input: { filename: string; pages: number[] }): string {
  const pageList = input.pages.length ? input.pages.join(", ") : "1";
  return `Read the attached residential plan pages from "${input.filename}" (page images ${pageList}).

Each image has a labeled grid in normalized units. The label at the top-left states the exact range, usually x 0-1000 and y 0-1290. Use those grid units for every coordinate. x increases to the right; y increases downward. Do not use image pixels.

A page may contain an elevation drawing above or beside the floor plan. Trace ONLY the floor plan area. Ignore elevations, sections, site plans, dimension lines, hatching, furniture, cabinets, fixtures, text, and site boundaries.

Walls:
- Trace wall CENTERLINES, not both faces of a wall.
- One line per wall. Do not duplicate a wall or trace the same wall twice.
- Include every exterior and interior wall centerline: room partitions, bathroom walls, closets, hallway walls, and the garage walls. Do not return only the outside outline.
- Use long straight runs. Where two walls meet, end both at the shared corner. If a wall continues straight through, keep it as one line.
- Connect corners exactly and keep the exterior outline closed.
- thicknessMm: 240 for exterior walls, 120 for interior walls when the drawing does not state a thickness.
- exterior: true only for outside walls.
- Do not include garage doors as walls; they are openings.

Openings:
- Include every exterior window, exterior door, patio door, and garage door. Skip interior doors.
- centerX/centerY must lie on the wall centerline.
- Use the plan's printed sizes when readable. Otherwise: entry door 1000 x 2100, exterior door 900 x 2100, patio door 2400 x 2100, garage door 2700 x 2100, window 1200 x 1200 with a 900 sill.
- kind is window, door, or sliding-door. type is the closest product type (casement, double-hung, slider, fixed, awning, picture, bay, bow, entry, french, patio).
- Label each opening with the room or function, for example "Master bedroom window" or "Front entry".

Levels:
- Return one level per floor plan, ordered from ground to top. Never flatten multiple storeys into one level.
- Ground floor elevationMm is 0. An upper floor is 3000 unless a section or note gives another height.
- wallHeightMm is 2800 unless the plan says otherwise.
- If a page is not a floor plan, do not return it as a level. If only one floor plan is visible, return one level.

Outdoor areas:
- Return decks, porches, and terraces as rectangles in grid units. elevationMm is the walking surface height.

Dimensions and scale:
- overallWidthMm and overallDepthMm are the full outside dimensions of that level from printed dimensions. Use 0 if no dimension is readable.
- mmPerPixel is the drawing scale in millimetres per grid unit. Use 0 if it cannot be determined.
- title is a short house name taken from the plan title (for example "RNCH-0000"), not a sentence.
- notes list assumptions and anything the homeowner should check.

Be conservative. A reviewable draft with honest confidence is better than invented detail.`;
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

function coercePlanRead(data: unknown): PlanRead {
  const root = recordValue(data);
  const levels = Array.isArray(root.levels) ? root.levels : [];
  return {
    title: stringValue(root.title, "Imported house").slice(0, 120),
    summary: stringValue(root.summary).slice(0, 600),
    roofStyle: root.roofStyle === "flat" || root.roofStyle === "none" ? root.roofStyle : "gable",
    confidence: clamp(numberValue(root.confidence, 0.4), 0, 1),
    notes: (Array.isArray(root.notes) ? root.notes : [])
      .map((note) => stringValue(note).slice(0, 200))
      .filter(Boolean)
      .slice(0, 12),
    levels: levels.slice(0, 3).map((item, index) => {
      const level = recordValue(item);
      const walls = (Array.isArray(level.walls) ? level.walls : [])
        .map((wallItem) => {
          const wall = recordValue(wallItem);
          return {
            startX: numberValue(wall.startX, Number.NaN),
            startY: numberValue(wall.startY, Number.NaN),
            endX: numberValue(wall.endX, Number.NaN),
            endY: numberValue(wall.endY, Number.NaN),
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
            sillHeightMm: clamp(numberValue(opening.sillHeightMm, 900), 0, 2_400),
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
