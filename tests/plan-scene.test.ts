import { describe, expect, it } from "vitest";
import { buildSceneFromPlanRead } from "@/server/ai/plan-scene";
import type { PlanLevelRead, PlanRead } from "@/server/ai/plan-schema";

function rectangle(
  name: string,
  page: number,
  elevationMm: number,
  width: number,
  depth: number,
  options: { wallHeightMm?: number; openings?: PlanLevelRead["openings"]; overall?: boolean } = {},
): PlanLevelRead {
  return {
    name,
    page,
    elevationMm,
    wallHeightMm: options.wallHeightMm ?? 2_800,
    walls: [
      { startX: 0, startY: 0, endX: width, endY: 0, thicknessMm: 240, exterior: true },
      { startX: width, startY: 0, endX: width, endY: depth, thicknessMm: 240, exterior: true },
      { startX: width, startY: depth, endX: 0, endY: depth, thicknessMm: 240, exterior: true },
      { startX: 0, startY: depth, endX: 0, endY: 0, thicknessMm: 240, exterior: true },
      { startX: 0, startY: depth / 2, endX: width, endY: depth / 2, thicknessMm: 120, exterior: false },
    ],
    openings: options.openings ?? [],
    outdoor: [],
    overallWidthMm: options.overall === false ? 0 : 12_000,
    overallDepthMm: options.overall === false ? 0 : 9_000,
    mmPerPixel: 0,
    confidence: 0.6,
  };
}

function read(
  levels: PlanLevelRead[],
  roofStyle: PlanRead["roofStyle"] = "gable",
  sourceKind: PlanRead["sourceKind"] = "floor-plan",
): PlanRead {
  return {
    title: "Test House",
    summary: "A test plan.",
    sourceKind,
    roofStyle,
    levels,
    confidence: 0.6,
    notes: ["Read from a test fixture."],
  };
}

function footprint(
  name: string,
  page: number,
  elevationMm: number,
  openings: PlanLevelRead["openings"] = [],
): PlanLevelRead {
  return {
    name,
    page,
    elevationMm,
    wallHeightMm: 2_800,
    walls: [
      { startX: 0, startY: 0, endX: 1_000, endY: 0, thicknessMm: 240, exterior: true },
      { startX: 1_000, startY: 0, endX: 1_000, endY: 600, thicknessMm: 240, exterior: true },
      { startX: 1_000, startY: 600, endX: 0, endY: 600, thicknessMm: 240, exterior: true },
      { startX: 0, startY: 600, endX: 0, endY: 0, thicknessMm: 240, exterior: true },
    ],
    openings,
    outdoor: [],
    overallWidthMm: 18_000,
    overallDepthMm: 10_800,
    mmPerPixel: 0,
    confidence: 0.25,
  };
}

const baseInput = {
  uploadId: "upload-1",
  filename: "plan.pdf",
  model: "test-model",
  provider: "test-provider",
  revisionId: "revision-1",
  parentId: null,
  projectName: "",
  createdAt: "2026-12-14T00:00:00.000Z",
};

describe("plan scene compilation", () => {
  it("builds walls, a floor slab, and reviewable openings", () => {
    const built = buildSceneFromPlanRead({
      ...baseInput,
      read: read([
        rectangle("Ground floor", 1, 0, 1_000, 750, {
          openings: [
            {
              kind: "window",
              type: "casement",
              centerX: 500,
              centerY: 0,
              widthMm: 1_200,
              heightMm: 1_200,
              sillHeightMm: 900,
              label: "Living room window",
            },
          ],
        }),
      ]),
    });

    expect(built.stats.levels).toBe(1);
    expect(built.revision.walls.length).toBeGreaterThan(0);
    expect(built.revision.openings).toHaveLength(1);
    expect(built.revision.openings[0]).toMatchObject({
      kind: "window",
      measurementSource: "ai",
      reviewStatus: "needs_review",
    });
    expect(built.revision.slabs?.some((slab) => slab.kind === "floor")).toBe(true);
    expect(built.revision.roofStyle).toBe("gable");
    expect(built.revision.importMeta).toMatchObject({
      source: "ai",
      model: "test-model",
      provider: "test-provider",
      uploadId: "upload-1",
      filename: "plan.pdf",
    });
    // Printed overall width 12 m across 1000 grid units.
    expect(built.stats.scaleMmPerUnit).toBe(12);
  });

  it("keeps storeys separate with explicit floor slabs", () => {
    const built = buildSceneFromPlanRead({
      ...baseInput,
      read: read([
        rectangle("Ground floor", 1, 0, 1_000, 750, { wallHeightMm: 3_100 }),
        rectangle("Upper floor", 2, 0, 800, 600, { wallHeightMm: 3_000 }),
      ]),
    });

    expect(built.stats.levels).toBe(2);
    const groundWalls = built.revision.walls.filter((wall) => (wall.baseHeightMm ?? 0) === 0);
    const upperWalls = built.revision.walls.filter((wall) => (wall.baseHeightMm ?? 0) > 1_500);
    expect(groundWalls.length).toBeGreaterThan(0);
    expect(upperWalls.length).toBeGreaterThan(0);

    const slabElevations = (built.revision.slabs ?? []).map((slab) => slab.elevationMm);
    expect(new Set(slabElevations).size).toBeGreaterThan(1);
    expect(built.revision.importMeta?.pages).toEqual([1, 2]);
    expect(built.revision.roofStyle).toBe("gable");
  });

  it("turns a flat roof into an explicit roof slab", () => {
    const built = buildSceneFromPlanRead({
      ...baseInput,
      read: read([rectangle("Ground floor", 1, 0, 1_000, 750)], "flat"),
    });

    expect(built.revision.roofStyle).toBe("none");
    expect(built.revision.slabs?.some((slab) => slab.kind === "roof")).toBe(true);
  });

  it("falls back to a typical scale and says so when no dimensions were read", () => {
    const built = buildSceneFromPlanRead({
      ...baseInput,
      read: read([rectangle("Ground floor", 1, 0, 1_000, 750, { overall: false })]),
    });

    expect(built.stats.scaleMmPerUnit).toBe(20);
    expect(built.warnings.join(" ")).toContain("typical house scale");
    expect(built.revision.importMeta?.notes.join(" ")).toContain("typical house scale");
  });

  it("compiles an honest two-storey draft from exterior elevations", () => {
    const built = buildSceneFromPlanRead({
      ...baseInput,
      read: read(
        [
          footprint("Ground floor", 1, 0, [
            {
              kind: "sliding-door",
              type: "patio",
              centerX: 300,
              centerY: 600,
              widthMm: 2_400,
              heightMm: 2_100,
              sillHeightMm: 0,
              label: "South elevation patio door",
            },
            {
              kind: "window",
              type: "slider",
              centerX: 1_000,
              centerY: 300,
              widthMm: 1_200,
              heightMm: 1_500,
              sillHeightMm: 900,
              label: "East elevation window",
            },
          ]),
          footprint("Upper floor", 1, 3_000, [
            {
              kind: "window",
              type: "slider",
              centerX: 500,
              centerY: 600,
              widthMm: 1_200,
              heightMm: 1_500,
              sillHeightMm: 900,
              label: "South elevation upper window",
            },
          ]),
        ],
        "gable",
        "elevations",
      ),
    });

    expect(built.stats.levels).toBe(2);
    expect(built.stats.sourceKind).toBe("elevations");
    expect(built.revision.importMeta?.sourceKind).toBe("elevations");
    expect(built.revision.walls).toHaveLength(8);
    expect(built.revision.openings).toHaveLength(3);
    expect(built.revision.openings.every((opening) => opening.measurementSource === "ai")).toBe(true);
    expect(built.revision.openings.every((opening) => opening.reviewStatus === "needs_review")).toBe(true);
    expect(built.warnings.join(" ")).toContain("No floor plan was visible");
    expect(built.revision.importMeta?.notes.join(" ")).toContain("estimated from the exterior elevations");
  });
});
