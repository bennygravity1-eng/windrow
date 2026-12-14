import { describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import { DEMO_WALLS } from "@/data/demo-project";
import { openingIntervals, wallAngle, wallLength } from "@/lib/house-geometry";

describe("wall geometry helpers", () => {
  it("measures each canonical wall", () => {
    expect(wallLength(DEMO_WALLS[0])).toBe(8000);
    expect(wallLength(DEMO_WALLS[2])).toBe(6000);
    expect(wallAngle(DEMO_WALLS[0])).toBe(0);
  });

  it("removes openings from solid wall intervals", () => {
    const wall = DEMO_WALLS[0];
    const revision = createDemoRevision();
    const intervals = openingIntervals(wall, revision.openings);
    expect(intervals).toEqual([
      [0, 500],
      [2300, 3400],
      [4600, 5950],
      [7050, 8000],
    ]);
  });

  it("keeps a wall solid when no opening belongs to it", () => {
    const wall = { ...DEMO_WALLS[3], id: "unused" };
    const revision = createDemoRevision();
    const intervals = openingIntervals(wall, revision.openings);
    expect(intervals).toEqual([[0, 6000]]);
  });
});
