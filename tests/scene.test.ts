import { describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import {
  addOpening,
  addWall,
  createDefaultWall,
  deleteOpening,
  deleteWall,
  dimensionToMm,
  formatDimension,
  formatOpeningSize,
  moveOpeningToWall,
  normalizeRevision,
  openingWorldPosition,
  reclassifyOpening,
  updateOpening,
  updateWall,
  wallLength,
} from "@/lib/scene";
import type { SceneRevision } from "@/lib/scene";
import { DEMO_WALLS } from "@/data/demo-project";

describe("scene revisions", () => {
  it("creates a new immutable revision when an opening changes", () => {
    const revision = createDemoRevision();
    const next = updateOpening(revision, revision.openings[0].id, { widthMm: 1600 });
    const before = revision.openings[0];
    const after = next.openings[0];

    expect(next.id).not.toBe(revision.id);
    expect(next.parentId).toBe(revision.id);
    expect(before.widthMm).toBe(1800);
    expect(after.widthMm).toBe(1600);
    expect(after.measurementSource).toBe("user");
  });

  it("keeps product-only edits as observations and confirms review", () => {
    const revision = createDemoRevision();
    const kitchen = revision.openings.find((opening) => opening.shortId === "W-02")!;
    const next = updateOpening(revision, kitchen.id, { productId: "slider-studio" });

    expect(next.openings.find((opening) => opening.shortId === "W-02")?.measurementSource).toBe("ai");
    expect(next.openings.find((opening) => opening.shortId === "W-02")?.reviewStatus).toBe("confirmed");
  });

  it("rejects impossible dimensions instead of silently clamping", () => {
    const revision = createDemoRevision();
    expect(() => updateOpening(revision, revision.openings[0].id, { widthMm: 20 })).toThrow("Width must be between 300 and 5,000 mm.");
  });
});

describe("manual wall geometry", () => {
  it("adds, resizes, moves, and deletes walls without mutating the parent revision", () => {
    const revision = createDemoRevision();
    const wall = createDefaultWall(revision);
    const added = addWall(revision, wall);

    expect(revision.walls).toHaveLength(4);
    expect(added.walls).toHaveLength(5);
    expect(added.parentId).toBe(revision.id);
    expect(wall.start[0]).toBe(4_000);
    expect(wall.outward).toEqual([0, -1]);
    expect(wallLength(added.walls[4])).toBeGreaterThanOrEqual(500);

    const resized = updateWall(added, wall.id, { end: [wall.start[0] + 6500, wall.start[1]] });
    expect(wallLength(resized.walls[4])).toBeCloseTo(6500, 1);

    const moved = updateWall(resized, wall.id, {
      start: [wall.start[0] - 500, wall.start[1] - 500],
      end: [wall.end[0] - 500, wall.end[1] - 500],
    });
    expect(moved.walls[4].start).toEqual([wall.start[0] - 500, wall.start[1] - 500]);
    expect(moved.walls[4].end).toEqual([wall.end[0] - 500, wall.end[1] - 500]);
    expect(added.walls[4].start).toEqual(wall.start);

    const deleted = deleteWall(moved, wall.id);
    expect(deleted.walls).toHaveLength(4);
    expect(deleted.openings).toEqual(moved.openings);
  });

  it("keeps openings inside their host wall and refuses an impossible resize", () => {
    const revision = createDemoRevision();
    const front = revision.walls.find((wall) => wall.id === "front")!;
    expect(() => updateWall(revision, front.id, { end: [-3900, 3000] })).toThrow();

    const widened = updateWall(revision, front.id, { end: [5000, 3000] });
    expect(wallLength(widened.walls[0])).toBe(9000);
    expect(widened.openings).toEqual(revision.openings);
  });

  it("adds, reclassifies, moves, and deletes an opening as immutable revisions", () => {
    const revision = createDemoRevision();
    const added = addOpening(revision, "back", "window");
    const created = added.opening;

    expect(revision.openings).toHaveLength(8);
    expect(added.revision.openings).toHaveLength(9);
    expect(created.hostWallId).toBe("back");
    expect(created.measurementSource).toBe("user");

    const reclassified = reclassifyOpening(added.revision, created.id, "entry");
    const door = reclassified.openings.find((opening) => opening.id === created.id)!;
    expect(door.kind).toBe("door");
    expect(door.type).toBe("entry");
    expect(door.productId).toBe("entry-studio");

    const extraWall = createDefaultWall(reclassified);
    const withWall = addWall(reclassified, extraWall);
    const moved = moveOpeningToWall(withWall, door.id, extraWall.id);
    expect(moved.openings.find((opening) => opening.id === door.id)?.hostWallId).toBe(extraWall.id);

    const deleted = deleteOpening(moved, door.id);
    expect(deleted.openings).toHaveLength(8);
  });

  it("removes hosted openings with their wall and normalizes legacy cached revisions", () => {
    const revision = createDemoRevision();
    const withoutRight = deleteWall(revision, "right");
    expect(withoutRight.openings.some((opening) => opening.hostWallId === "right")).toBe(false);

    let empty = revision;
    for (const wall of revision.walls) empty = deleteWall(empty, wall.id);
    expect(empty.walls).toEqual([]);
    expect(empty.openings).toEqual([]);

    const firstWall = createDefaultWall(empty);
    expect(firstWall.start).toEqual([-4_000, 0]);
    expect(addWall(empty, firstWall).walls).toHaveLength(1);

    const legacy = { ...revision } as Partial<SceneRevision>;
    delete legacy.walls;
    const normalized = normalizeRevision(legacy as SceneRevision, DEMO_WALLS);
    expect(normalized.walls.map((wall) => wall.id)).toEqual(DEMO_WALLS.map((wall) => wall.id));
    expect(normalized.openings).toEqual(revision.openings);
  });

  it("rejects overlapping openings instead of moving one on top of another", () => {
    const revision = createDemoRevision();
    const kitchen = revision.openings.find((opening) => opening.shortId === "W-02")!;
    expect(() => updateOpening(revision, kitchen.id, { positionAlongWallMm: 1400 })).toThrow(/overlaps/);
  });
});

describe("dimension formatting", () => {
  it("uses the active unit without changing the stored millimetre value", () => {
    expect(formatDimension(1524, "imperial")).toBe("60 in");
    expect(formatDimension(1524, "metric")).toBe("1,524 mm");
    expect(dimensionToMm(60, "imperial")).toBeCloseTo(1524, 2);
  });

  it("lists a compact opening size with one unit suffix", () => {
    expect(formatOpeningSize(1800, 1500, "imperial")).toBe("70.9 × 59.1 in");
    expect(formatOpeningSize(1800, 1500, "metric")).toBe("1,800 × 1,500 mm");
  });
});

describe("house geometry", () => {
  it("returns the expected world position on a host wall", () => {
    const wall = DEMO_WALLS[0];
    const opening = createDemoRevision().openings[0];
    const position = openingWorldPosition(wall, opening);
    expect(position.x).toBeCloseTo(-2600, 1);
    expect(position.z).toBe(3000);
  });
});
