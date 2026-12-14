import type { Opening, SceneRevision, Wall } from "@/lib/scene";

export const DEMO_WALLS: Wall[] = [
  { id: "front", start: [-4000, 3000], end: [4000, 3000], outward: [0, 1], heightMm: 2800, thicknessMm: 200 },
  { id: "back", start: [4000, -3000], end: [-4000, -3000], outward: [0, -1], heightMm: 2800, thicknessMm: 200 },
  { id: "left", start: [-4000, -3000], end: [-4000, 3000], outward: [-1, 0], heightMm: 2800, thicknessMm: 200 },
  { id: "right", start: [4000, 3000], end: [4000, -3000], outward: [1, 0], heightMm: 2800, thicknessMm: 200 },
];

const openings: Opening[] = [
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1001", shortId: "W-01", label: "Living room", kind: "window", type: "casement", hostWallId: "front", positionAlongWallMm: 1400, widthMm: 1800, heightMm: 1500, sillHeightMm: 700, productId: "casement-studio", exteriorFinish: "ink", interiorFinish: "chalk", grid: "prairie", glass: "low-e", hardware: "black", measurementSource: "plan", reviewStatus: "confirmed" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1002", shortId: "W-02", label: "Kitchen", kind: "window", type: "slider", hostWallId: "front", positionAlongWallMm: 4000, widthMm: 1200, heightMm: 1200, sillHeightMm: 900, productId: "slider-essential", exteriorFinish: "bronze", interiorFinish: "chalk", grid: "none", glass: "clear", hardware: "standard", measurementSource: "ai", reviewStatus: "needs_review" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1003", shortId: "D-01", label: "Main entry", kind: "door", type: "entry", hostWallId: "front", positionAlongWallMm: 6500, widthMm: 1100, heightMm: 2200, sillHeightMm: 0, productId: "entry-heritage", exteriorFinish: "ink", interiorFinish: "oak", grid: "none", glass: "clear", hardware: "black", measurementSource: "plan", reviewStatus: "confirmed" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1004", shortId: "W-03", label: "Rear lounge", kind: "window", type: "fixed", hostWallId: "back", positionAlongWallMm: 2400, widthMm: 2400, heightMm: 1600, sillHeightMm: 600, productId: "fixed-studio", exteriorFinish: "ink", interiorFinish: "chalk", grid: "none", glass: "low-e", hardware: "standard", measurementSource: "plan", reviewStatus: "confirmed" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1005", shortId: "W-04", label: "Utility room", kind: "window", type: "awning", hostWallId: "back", positionAlongWallMm: 6100, widthMm: 1200, heightMm: 900, sillHeightMm: 1400, productId: "awning-essential", exteriorFinish: "linen", interiorFinish: "chalk", grid: "none", glass: "clear", hardware: "standard", measurementSource: "plan", reviewStatus: "confirmed" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1006", shortId: "W-05", label: "Bedroom", kind: "window", type: "double-hung", hostWallId: "left", positionAlongWallMm: 1900, widthMm: 1200, heightMm: 1600, sillHeightMm: 650, productId: "double-hung-heritage", exteriorFinish: "chalk", interiorFinish: "chalk", grid: "colonial", glass: "low-e", hardware: "satin", measurementSource: "ai", reviewStatus: "needs_review" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1007", shortId: "W-06", label: "Studio", kind: "window", type: "picture", hostWallId: "left", positionAlongWallMm: 4500, widthMm: 1800, heightMm: 1400, sillHeightMm: 700, productId: "picture-studio", exteriorFinish: "bronze", interiorFinish: "oak", grid: "none", glass: "low-e", hardware: "standard", measurementSource: "plan", reviewStatus: "confirmed" },
  { id: "5e6a8a62-9f25-4c0f-aeb0-91f4c56d1008", shortId: "D-02", label: "Garden patio", kind: "sliding-door", type: "patio", hostWallId: "right", positionAlongWallMm: 3000, widthMm: 2400, heightMm: 2200, sillHeightMm: 0, productId: "patio-studio", exteriorFinish: "ink", interiorFinish: "chalk", grid: "none", glass: "low-e", hardware: "black", measurementSource: "plan", reviewStatus: "confirmed" },
];

export function createDemoRevision(): SceneRevision {
  return {
    id: "demo-revision-001",
    parentId: null,
    projectName: "Courtyard House",
    walls: DEMO_WALLS.map((wall) => ({
      ...wall,
      start: [...wall.start],
      end: [...wall.end],
      outward: [...wall.outward],
    })),
    environment: { season: "summer", timeOfDay: "golden-hour" },
    openings: openings.map((opening) => ({ ...opening })),
  };
}
