import { describe, expect, it } from "vitest";
import { parsePlanRead } from "@/server/ai/plan-schema";

const level = {
  name: "Ground floor",
  page: 1,
  elevationMm: 0,
  wallHeightMm: 2_800,
  walls: [
    { startX: 0, startY: 0, endX: 1_000, endY: 0, thicknessMm: 240, exterior: true },
    { startX: 1_000, startY: 0, endX: 1_000, endY: 600, thicknessMm: 240, exterior: true },
    { startX: 1_000, startY: 600, endX: 0, endY: 600, thicknessMm: 240, exterior: true },
    { startX: 0, startY: 600, endX: 0, endY: 0, thicknessMm: 240, exterior: true },
  ],
  openings: [],
  outdoor: [],
  overallWidthMm: 18_000,
  overallDepthMm: 10_800,
  mmPerPixel: 0,
  confidence: 0.25,
};

describe("plan read parsing", () => {
  it("accepts a structured elevation-only draft", () => {
    const parsed = parsePlanRead({
      title: "A-3.0 Exterior Elevations",
      summary: "Two exterior elevations with no floor plan.",
      sourceKind: "elevations",
      roofStyle: "gable",
      levels: [level],
      confidence: 0.25,
      notes: ["No floor plan was visible; walls and openings were estimated from exterior elevations."],
    });

    expect(parsed.sourceKind).toBe("elevations");
    expect(parsed.levels).toHaveLength(1);
  });

  it("repairs common field aliases and infers a source kind when omitted", () => {
    const parsed = parsePlanRead({
      title: "Draft",
      summary: "Legacy shape.",
      roofStyle: "gable",
      confidence: 0.3,
      notes: [],
      levels: [
        {
          ...level,
          walls: [
            { x1: 0, y1: 0, x2: 1_000, y2: 0, thicknessMm: 240, exterior: true },
            { x1: 1_000, y1: 0, x2: 1_000, y2: 600, thicknessMm: 240, exterior: true },
            { x1: 1_000, y1: 600, x2: 0, y2: 600, thicknessMm: 240, exterior: true },
            { x1: 0, y1: 600, x2: 0, y2: 0, thicknessMm: 240, exterior: true },
          ],
          openings: [
            {
              centerX: 500,
              centerY: 600,
              widthMm: 1_200,
              heightMm: 1_500,
              sillMm: 0,
              kind: "window",
              type: "slider",
              label: "Rear window",
            },
          ],
        },
      ],
    });

    expect(parsed.sourceKind).toBe("floor-plan");
    expect(parsed.levels[0].walls).toHaveLength(4);
    expect(parsed.levels[0].walls[0]).toMatchObject({ startX: 0, startY: 0, endX: 1_000, endY: 0 });
    expect(parsed.levels[0].openings[0].sillHeightMm).toBe(0);
  });

  it("normalises source-kind aliases and keeps unreadable files empty", () => {
    const parsed = parsePlanRead({
      title: "Notes page",
      summary: "No drawing.",
      sourceKind: "unreadable",
      roofStyle: "none",
      levels: [],
      confidence: 0,
      notes: ["Only text notes were visible."],
    });

    expect(parsed.sourceKind).toBe("unreadable");
    expect(parsed.levels).toEqual([]);

    const alias = parsePlanRead({
      title: "Elevation sheet",
      summary: "Elevation only.",
      sourceKind: "elevation",
      roofStyle: "gable",
      levels: [level],
      confidence: 0.2,
      notes: [],
    });
    expect(alias.sourceKind).toBe("elevations");
  });
});
