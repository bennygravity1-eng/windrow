import { describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import { sceneRevisionSchema } from "@/server/validation";
import type { SceneRevision } from "@/lib/scene";

function cloneDemo(): SceneRevision {
  return JSON.parse(JSON.stringify(createDemoRevision())) as SceneRevision;
}

describe("scene revision validation", () => {
  it("accepts the canonical demo with revision-owned walls", () => {
    const parsed = sceneRevisionSchema.parse(createDemoRevision());
    expect(parsed.walls).toHaveLength(4);
    expect(parsed.openings).toHaveLength(8);
  });

  it("requires an opening to reference a wall that exists", () => {
    const scene = cloneDemo();
    scene.openings[0].hostWallId = "missing-wall";
    expect(() => sceneRevisionSchema.parse(scene)).toThrow(/does not exist/);
  });

  it("rejects overlapping openings on the same wall", () => {
    const scene = cloneDemo();
    scene.openings[2].positionAlongWallMm = 1400;
    expect(() => sceneRevisionSchema.parse(scene)).toThrow(/overlaps/);
  });

  it("rejects walls below the minimum length and wall-free scenes", () => {
    const shortWall = cloneDemo();
    shortWall.walls[0].end = [shortWall.walls[0].start[0] + 100, shortWall.walls[0].start[1]];
    expect(() => sceneRevisionSchema.parse(shortWall)).toThrow(/at least 500/);

    const wallFree = cloneDemo() as Partial<SceneRevision>;
    delete wallFree.walls;
    expect(() => sceneRevisionSchema.parse(wallFree)).toThrow();
  });
});
