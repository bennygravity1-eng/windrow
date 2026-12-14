import { z } from "zod";

function wallLength(wall: { start: [number, number]; end: [number, number] }): number {
  return Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
}

const openingTypeSchema = z.enum([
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

const coordinate = z.number().finite().min(-200_000).max(200_000);

const wallSchema = z.object({
  id: z.string().min(1).max(120),
  start: z.tuple([coordinate, coordinate]),
  end: z.tuple([coordinate, coordinate]),
  outward: z.tuple([
    z.number().finite().min(-1).max(1),
    z.number().finite().min(-1).max(1),
  ]),
  heightMm: z.number().finite().min(2_000).max(6_000),
  thicknessMm: z.number().finite().min(50).max(600),
  baseHeightMm: z.number().finite().min(0).max(9_000).optional(),
});

const slabSchema = z.object({
  id: z.string().min(1).max(120),
  x: z.number().finite().min(-200_000).max(200_000),
  y: z.number().finite().min(-200_000).max(200_000),
  widthMm: z.number().finite().min(500).max(50_000),
  depthMm: z.number().finite().min(500).max(50_000),
  elevationMm: z.number().finite().min(0).max(12_000),
  thicknessMm: z.number().finite().min(50).max(600),
  kind: z.enum(["floor", "roof", "terrace"]),
  railSides: z.array(z.enum(["north", "east", "south", "west"])).max(4).optional(),
});

const openingSchema = z.object({
  id: z.string().min(8).max(120),
  shortId: z.string().min(1).max(24),
  label: z.string().min(1).max(120),
  kind: z.enum(["window", "door", "sliding-door"]),
  type: openingTypeSchema,
  hostWallId: z.string().min(1).max(120),
  positionAlongWallMm: z.number().finite().min(0).max(100_000),
  widthMm: z.number().finite().min(300).max(5_000),
  heightMm: z.number().finite().min(300).max(3_000),
  sillHeightMm: z.number().finite().min(0).max(2_400),
  productId: z.string().min(1).max(120),
  exteriorFinish: z.string().min(1).max(40),
  interiorFinish: z.string().min(1).max(40),
  grid: z.string().min(1).max(40),
  glass: z.string().min(1).max(40),
  hardware: z.string().min(1).max(40),
  measurementSource: z.enum(["plan", "ai", "user"]),
  reviewStatus: z.enum(["confirmed", "needs_review"]),
});

const importMetaSchema = z.object({
  source: z.literal("ai"),
  model: z.string().min(1).max(120),
  provider: z.string().max(120).nullable(),
  uploadId: z.string().min(1).max(120),
  filename: z.string().min(1).max(180),
  pages: z.array(z.number().int().min(1).max(30)).max(8),
  confidence: z.number().finite().min(0).max(1),
  roofStyle: z.enum(["gable", "flat", "none"]),
  notes: z.array(z.string().max(200)).max(20),
  createdAt: z.string().min(1).max(40),
  sourceKind: z.enum(["floor-plan", "elevations", "photos", "mixed", "unreadable"]).optional(),
});

export const sceneRevisionSchema = z
  .object({
    id: z.string().min(1).max(120),
    parentId: z.string().min(1).max(120).nullable(),
    projectName: z.string().min(1).max(120),
    environment: z.object({
      season: z.enum(["summer", "autumn", "winter", "spring"]),
      timeOfDay: z.enum(["morning", "daylight", "golden-hour"]),
    }),
    walls: z.array(wallSchema).max(200),
    openings: z.array(openingSchema).max(500),
    roofStyle: z.enum(["gable", "flat", "none"]).optional(),
    slabs: z.array(slabSchema).max(80).optional(),
    importMeta: importMetaSchema.optional(),
  })
  .superRefine((scene, context) => {
    const wallIds = new Set<string>();
    const walls = new Map<string, (typeof scene.walls)[number]>();
    scene.walls.forEach((wall, index) => {
      if (wallIds.has(wall.id)) {
        context.addIssue({ code: "custom", message: `Duplicate wall id: ${wall.id}`, path: ["walls", index, "id"] });
      }
      wallIds.add(wall.id);
      walls.set(wall.id, wall);
      if (wallLength(wall) < 500) {
        context.addIssue({ code: "custom", message: "Walls must be at least 500 mm long.", path: ["walls", index] });
      }
      if ((wall.baseHeightMm ?? 0) + wall.heightMm > 12_000) {
        context.addIssue({ code: "custom", message: "Walls must sit within three storeys (12,000 mm).", path: ["walls", index] });
      }
    });

    const openingIds = new Set<string>();
    const byWall = new Map<string, Array<{ start: number; end: number; shortId: string; index: number }>>();
    scene.openings.forEach((opening, index) => {
      if (openingIds.has(opening.id)) {
        context.addIssue({ code: "custom", message: `Duplicate opening id: ${opening.id}`, path: ["openings", index, "id"] });
      }
      openingIds.add(opening.id);

      const wall = walls.get(opening.hostWallId);
      if (!wall) {
        context.addIssue({
          code: "custom",
          message: `Opening ${opening.shortId} refers to a wall that does not exist.`,
          path: ["openings", index, "hostWallId"],
        });
        return;
      }

      const length = wallLength(wall);
      if (
        opening.positionAlongWallMm - opening.widthMm / 2 < -0.5 ||
        opening.positionAlongWallMm + opening.widthMm / 2 > length + 0.5
      ) {
        context.addIssue({
          code: "custom",
          message: `Opening ${opening.shortId} extends beyond its wall.`,
          path: ["openings", index, "positionAlongWallMm"],
        });
      }
      if (opening.sillHeightMm + opening.heightMm > wall.heightMm + 0.5) {
        context.addIssue({
          code: "custom",
          message: `Opening ${opening.shortId} is taller than its wall.`,
          path: ["openings", index, "heightMm"],
        });
      }

      const hosted = byWall.get(wall.id) ?? [];
      hosted.push({
        start: opening.positionAlongWallMm - opening.widthMm / 2,
        end: opening.positionAlongWallMm + opening.widthMm / 2,
        shortId: opening.shortId,
        index,
      });
      byWall.set(wall.id, hosted);
    });

    for (const hosted of byWall.values()) {
      hosted.sort((a, b) => a.start - b.start);
      let previous: (typeof hosted)[number] | null = null;
      for (const current of hosted) {
        if (previous && current.start < previous.end - 0.5) {
          context.addIssue({
            code: "custom",
            message: `Opening ${current.shortId} overlaps ${previous.shortId}.`,
            path: ["openings", current.index, "positionAlongWallMm"],
          });
        }
        if (!previous || current.end > previous.end) previous = current;
      }
    }
  });

export type SceneRevisionInput = z.infer<typeof sceneRevisionSchema>;

export const revisionCreateSchema = z.object({
  baseRevisionId: z.string().min(1).max(120),
  revision: sceneRevisionSchema,
  source: z.enum(["edit", "undo", "redo", "restore", "confirm"]).optional(),
});

export const projectCreateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
});

export const projectPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    archived: z.boolean().optional(),
    currency: z.enum(["CAD", "USD"]).optional(),
    unit: z.enum(["imperial", "metric"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "No supported fields were provided." });

export const versionCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  revisionId: z.string().min(1).max(120),
});

export const magicLinkSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});
