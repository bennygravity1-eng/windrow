import { describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import { estimateOpening, estimateProject, formatMoney } from "@/lib/pricing";

describe("pricing", () => {
  it("updates deterministically with product and dimensions", () => {
    const revision = createDemoRevision();
    const opening = revision.openings.find((candidate) => candidate.shortId === "W-01")!;
    const before = estimateOpening(opening, "USD")!;
    const smaller = { ...opening, widthMm: 1200, heightMm: 1200 };
    const after = estimateOpening(smaller, "USD")!;

    expect(before.high).toBeGreaterThan(before.low);
    expect(after.low).toBeLessThan(before.low);
    expect(after.high).toBeLessThan(before.high);
  });

  it("marks incompatible products as unpriced rather than inventing a value", () => {
    const revision = createDemoRevision();
    const opening = revision.openings.find((candidate) => candidate.shortId === "W-01")!;
    expect(estimateOpening({ ...opening, productId: "entry-heritage" }, "USD")).toBeNull();
  });

  it("totals every priced opening and reports unpriced openings", () => {
    const revision = createDemoRevision();
    const estimate = estimateProject(revision, "CAD");
    expect(estimate.lines).toHaveLength(revision.openings.length);
    expect(estimate.unpriced).toHaveLength(0);
    expect(estimate.total.low).toBeGreaterThan(0);
    expect(estimate.total.high).toBeGreaterThan(estimate.total.low);
  });

  it("formats currencies for the accepted launch markets", () => {
    expect(formatMoney(1250, "USD")).toContain("$");
    expect(formatMoney(1250, "CAD")).toContain("$");
  });
});
